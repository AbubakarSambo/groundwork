import { ConversationService } from './conversation.service';
import { theOpeningWasToldThem, WHAT_WOULD_YOU_LIKE_TO_ADD } from './add-something';
import { rememberTheWords } from '../engagement/never-the-same-words-twice';
import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';

/**
 * A REPLY ANSWERS THE OPENING IT WAS SENT (the 20 December demo run, F2.5 and F5.E4).
 *
 * Tunde's opening reached him outside the check-in, by WhatsApp as a template and by email: "Tunde, the reply on the Import Duty Exemption
 * Certificate for the packaging machinery was due on Tuesday 5 January. Has anything come back from the Ministry of Finance on it since
 * Monday?". He answered "Done.". His words opened the session as something added, with nothing of ours in front of them, so the model read
 * "Done" with no question before it, tied it to the spare parts, and the reminders about the packaging machinery kept coming.
 *
 * Now, on every door, a session opened by what somebody wrote starts with the opening they were sent, as it was sent, where it was told to
 * them; their words are the answer to it. Where nothing was told, their words are still the first turn (D-01-R1-01).
 */
const LINE = 'Tunde, the reply on the Import Duty Exemption Certificate for the packaging machinery was due on Tuesday 5 January.';
const ASKS = 'Has anything come back from the Ministry of Finance on it since Monday?';

/**
 * Changed 27 December 2026 (recording 21, F4.D4): told is read from the words that were sent to them, never from the kind of message that went,
 * because the invitation went as the same kind as an opening and Tunde's "yes" to it was answered as if he had read a question he never got.
 */
function theWordsKept() {
  const rows = new Map<string, any>();
  return {
    findUnique: jest.fn(async ({ where }: any) => rows.get(where.key) ?? null),
    create: jest.fn(async ({ data }: any) => { if (rows.has(data.key)) throw new Error('already there'); rows.set(data.key, { ...data }); }),
    update: jest.fn(async ({ where, data }: any) => { rows.set(where.key, { ...rows.get(where.key), ...data }); }),
  };
}
const INVITED = 'Your first check-in is open now, so reply here whenever you are ready.';
const REMINDED = 'A reminder about your check-in for Federal requests.';

async function aSession(opts: { sent?: string; reminded?: string; opening: any }) {
  const turns: any[] = [];
  const checkIn: any = {
    id: 'ci-4', groundId: 'g-federal', sessionNumber: 4, status: 'NOT_STARTED', isSelfCorrection: false, isFinal: false, isSetup: false,
    sessionReadyNotifiedAt: new Date(), participant: { userId: 'u-tunde', partyType: 'PARTICIPANT' }, participantId: 'p-tunde',
  };
  const prisma: any = {
    groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-tunde' }]) },
    checkIn: { findUnique: jest.fn(async () => ({ ...checkIn })), update: jest.fn(async ({ data }: any) => { Object.assign(checkIn, data ?? {}); return checkIn; }) },
    ground: {
      findUnique: jest.fn(async () => ({ status: 'ACTIVE', organizationId: 'org1', scenario: 'CUSTOM', brief: 'Federal requests.', subjectsToCover: null, whatACompleteAnswerHolds: null })),
      update: jest.fn(async () => ({})),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    recordEntry: { findMany: jest.fn(async () => []), count: jest.fn(async () => 1) },
    platformSetting: theWordsKept(),
    conversationTurn: {
      findFirst: jest.fn(async () => turns[0] ?? null),
      findMany: jest.fn(async () => turns),
      count: jest.fn(async () => 1),
      create: jest.fn(async ({ data }: any) => { const t = { id: `t${turns.length + 1}`, createdAt: new Date(), ...data }; turns.push(t); return t; }),
    },
  };
  if (opts.sent) await rememberTheWords(prisma, 'g-federal', 'p-tunde', opts.sent, new Date(), 'opening');
  if (opts.reminded) await rememberTheWords(prisma, 'g-federal', 'p-tunde', opts.reminded);
  const anthropic: any = { respond: jest.fn(async () => 'A question the model wrote?'), extract: jest.fn(async () => ({})) };
  const service = new ConversationService(
    prisma, {} as any, anthropic, {} as any, { emit: jest.fn() } as any, {} as any,
    { canStartSession: jest.fn(async () => ({ allowed: true })) } as any, {} as any, { emit: jest.fn(() => Promise.resolve()) } as any, {} as any,
  );
  jest.spyOn(service as any, 'composeSystemPrompt').mockResolvedValue('SYSTEM');
  jest.spyOn(service as any, 'theOpeningFromTheRecord').mockResolvedValue(opts.opening);
  return { service, anthropic, turns, checkIn };
}

const fresh = { kind: 'fresh', line: LINE, asks: ASKS };
const prepared = { kind: 'prepared', text: `${LINE} ${ASKS}`, line: LINE };

describe('a reply answers the opening it was sent', () => {
  it('on WhatsApp, an opening that went as a template is the first turn, word for word, and "Done" is read after it', async () => {
    const { service, anthropic, turns } = await aSession({ sent: `${LINE} ${ASKS}`, opening: fresh });
    const opened: any = await service.open('ci-4', 'u-tunde', WHAT_WOULD_YOU_LIKE_TO_ADD);
    const ours = turns.filter((t) => t.role === 'AI');
    expect(ours).toHaveLength(1);
    expect(ours[0].content).toContain(`${LINE} ${ASKS}`);
    expect(ours[0].content).not.toContain(WHAT_WOULD_YOU_LIKE_TO_ADD);
    /* The words that were sent, with no model call to write a different question. */
    expect(anthropic.respond).not.toHaveBeenCalled();
    expect(opened.personalOpening).toBe(true);
  });

  it('by email, an opening the session-ready email carried is the first turn', async () => {
    const { service, turns } = await aSession({ sent: `${LINE} ${ASKS}`, opening: prepared });
    await service.open('ci-4', 'u-tunde', WHAT_WOULD_YOU_LIKE_TO_ADD);
    expect(turns.filter((t) => t.role === 'AI').map((t) => t.content).join('\n')).toContain(`${LINE} ${ASKS}`);
  });

  it('with nothing told, what they wrote is still the first turn, and nothing of ours is stored before it (D-01-R1-01)', async () => {
    const { service, turns, checkIn } = await aSession({ opening: fresh });
    const opened: any = await service.open('ci-4', 'u-tunde', WHAT_WOULD_YOU_LIKE_TO_ADD);
    expect(turns).toHaveLength(0);
    expect(opened.reply).toBe('');
    expect(checkIn.status).toBe('IN_PROGRESS');
  });

  it('an opening told with no question of the record in it is not put in front of their words', async () => {
    const { service, turns } = await aSession({ sent: 'Hi Tunde.', opening: { kind: 'fresh', line: 'Hi Tunde.', asks: null } });
    await service.open('ci-4', 'u-tunde', WHAT_WOULD_YOU_LIKE_TO_ADD);
    expect(turns).toHaveLength(0);
  });

  it('a reminder sent after the opening never makes the opening one they were not sent', async () => {
    const { service, turns } = await aSession({ sent: `${LINE} ${ASKS}`, reminded: REMINDED, opening: fresh });
    await service.open('ci-4', 'u-tunde', WHAT_WOULD_YOU_LIKE_TO_ADD);
    expect(turns.filter((t) => t.role === 'AI').map((t) => t.content).join('\n')).toContain(`${LINE} ${ASKS}`);
  });

  it('an invitation that asked nothing is not the opening, though it went as an opening: what they wrote is the first turn', async () => {
    const { service, turns } = await aSession({ sent: INVITED, opening: prepared });
    await service.open('ci-4', 'u-tunde', WHAT_WOULD_YOU_LIKE_TO_ADD);
    expect(turns).toHaveLength(0);
  });

  it('told means the opening\'s own words were sent to this person, whatever message carried them', async () => {
    const prisma = { platformSetting: theWordsKept() };
    const told = (participantId: string) => theOpeningWasToldThem(prisma, { participantId }, LINE);
    expect(await told('p-tunde')).toBe(false);
    await rememberTheWords(prisma, 'g', 'p-tunde', INVITED, new Date(), 'opening');
    expect(await told('p-tunde')).toBe(false);
    await rememberTheWords(prisma, 'g', 'p-tunde', `${LINE}\n${ASKS}`, new Date(), 'opening');
    await rememberTheWords(prisma, 'g', 'p-tunde', REMINDED);
    expect(await told('p-tunde')).toBe(true);
    expect(await told('p-ngozi')).toBe(false);
  });
});

describe('on the phone, Tunde reads only the reply to "Done", never the opening again', () => {
  it('the opening he answered is on the record, and what comes back is the reply to his answer', async () => {
    const h = anInboundHarness({ open: [{ id: 'ci-4', label: 'Federal requests', status: 'NOT_STARTED' }] });
    h.prisma.checkIn.update = jest.fn(async () => ({}));
    h.conversation.open = jest.fn(async () => ({ reply: `${LINE} ${ASKS}`, personalOpening: true }));
    h.conversation.sendMessage = jest.fn(async () => ({ reply: 'Thank you. I have marked the packaging machinery reply as received.', sessionComplete: false }));
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'answer', checkInId: 'ci-4', stops: false }));
    await h.service.handle('org-1', h.message('Done.'), 'ours');
    expect(h.conversation.open).toHaveBeenCalledWith('ci-4', expect.any(String), WHAT_WOULD_YOU_LIKE_TO_ADD);
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('ci-4', expect.any(String), 'Done.', expect.objectContaining({ door: 'whatsapp' }));
    const read = h.said.join('\n');
    expect(read).toContain('Thank you. I have marked the packaging machinery reply as received.');
    expect(read).not.toContain(ASKS);
  });
});
