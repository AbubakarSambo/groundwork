import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';
import { A_PRIVATE_NOTE_KEPT } from '../assistant/what-the-assistant-can-do';
import { AssistantService } from '../assistant/assistant.service';
import { itIsForACheckIn, whereItGoes } from '../assistant/who-a-message-is-for';
import { whatWasMeantForThemOnly, takeItOutOfTheCheckIn, takenBackSaid, stillWhereOthersRead, NOT_FOUND_TO_TAKE_BACK } from '../conversation/what-was-meant-for-them-only';

/**
 * A PRIVATE NOTE IS PRIVATE TO ITS WRITER, WHATEVER CHECK-INS THEY ARE IN (20-day run day 01, D-088, release blocker; D-056).
 *
 * Tomas is in the Office move check-in with Brian and Wanjiru. On WhatsApp he wrote "Something private for my own notes: Aisha has been late
 * with receipts twice this month". The model read it as a private note, and the router put it in his Office move session for the period, where
 * Brian and Wanjiru read it. He wrote "That was meant for me only, not for the check-in. Please keep it as my own private note", read "You are
 * back in your check-in", and nothing was taken out. These read where his words go and what he reads, through the WhatsApp door.
 */

const OFFICE_MOVE = 'Office move';
const PRIVATE = 'Just for me: remind me to raise my pay with Wanjiru next month.';
const MEANT_FOR_ME = "That was meant for me only, not for the check-in. Please keep it as my own private note: Aisha's receipts are often late.";
const A_PRIVATE_NOTE_READ = { is: 'note', checkInId: null, stops: false, means: { kind: 'wants', guide: 'a_private_note', about: null, parts: 1 } } as const;

function tomas(o: { openNow?: boolean } = {}) {
  const session = { id: 's-office-move', status: 'IN_PROGRESS' as const, sessionNumber: 1, label: OFFICE_MOVE };
  const h = anInboundHarness({ open: o.openNow ? [{ id: session.id, label: OFFICE_MOVE }] as any : [] });
  h.prisma.checkIn.updateMany = jest.fn(async () => ({ count: 1 }));
  h.prisma.checkIn.update = jest.fn(async () => ({}));
  (h.service as any).theirSessionsNow = jest.fn(async () => [session]);
  h.assistant.respond = jest.fn(async () => ({ blocks: [{ type: 'text', body: A_PRIVATE_NOTE_KEPT }] }));
  return h;
}

describe('a private note from somebody in a check-in goes to their own notes, never into the check-in', () => {
  it.each([
    ['in his session for the period, with nothing open this minute', false, A_PRIVATE_NOTE_READ],
    ['with his check-in open, read as an answer there that is private', true, { ...A_PRIVATE_NOTE_READ, is: 'answer', checkInId: 's-office-move' }],
  ])('%s', async (_case, openNow, reading) => {
    const h = tomas({ openNow });
    h.assistant.whatTheMessageIs = jest.fn(async () => reading);
    await h.service.handle('org-kodi', h.message(PRIVATE), 'ours');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.conversation.open).not.toHaveBeenCalled();
    expect(h.assistant.respondOnWhatsApp).toHaveBeenCalledWith('org-kodi', expect.anything(), PRIVATE, reading);
    console.log(`WHAT TOMAS READS\n${h.said.join('\n')}`);
    /* With his check-in open, the once-a-day line that it is still open follows, as after any answer from Ask. */
    expect(h.said).toHaveLength(1);
    expect(h.said[0].split('\n\n')[0]).toBe('I have kept that as a private note for you. It stays here in your conversation with me, and nobody else can read it.');
  });

  it('an ordinary answer still goes into his check-in', async () => {
    const h = tomas({ openNow: true });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'answer', checkInId: 's-office-move', stops: false, means: { kind: 'update', about: null, parts: 1 } }));
    await h.service.handle('org-kodi', h.message('The movers confirmed Saturday, and the new desks arrive on Friday.'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s-office-move', expect.anything(), 'The movers confirmed Saturday, and the new desks arrive on Friday.', expect.objectContaining({ door: 'whatsapp' }));
  });

  it('"that was meant for me only" is not taken as going back to the check-in; it goes to his own notes', async () => {
    const h = tomas();
    h.assistant.whatTheMessageIs = jest.fn(async () => A_PRIVATE_NOTE_READ);
    await h.service.handle('org-kodi', h.message(MEANT_FOR_ME), 'ours');
    expect(h.said.join('\n')).not.toMatch(/You are back in your check-in/);
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.assistant.respondOnWhatsApp).toHaveBeenCalledWith('org-kodi', expect.anything(), MEANT_FOR_ME, A_PRIVATE_NOTE_READ);
  });

  it('the one rule, on every door: a private note, a member\'s or a lead\'s, never goes into a check-in, and the log line says where it goes', () => {
    expect(itIsForACheckIn(A_PRIVATE_NOTE_READ as any)).toBe(false);
    expect(itIsForACheckIn({ ...A_PRIVATE_NOTE_READ, is: 'answer', means: { kind: 'wants', guide: 'a_lead_note' } } as any)).toBe(false);
    expect(itIsForACheckIn({ is: 'note', checkInId: null, stops: false, means: { kind: 'update' } } as any)).toBe(true);
    expect(itIsForACheckIn({ is: 'unread' })).toBe(true);
    expect(whereItGoes(A_PRIVATE_NOTE_READ as any)).toBe('to their own notes in Ask, which nobody else reads');
  });
});

/** The turns and the check-in as the database holds them, enough for the take-back. */
function aRecord() {
  const turns = [
    { id: 't-q', checkInId: 's-office-move', role: 'AI', content: 'What would you like to add?', createdAt: new Date('2027-01-11T08:28:15Z') },
    { id: 't-note', checkInId: 's-office-move', role: 'PERSON', content: 'Something private for my own notes: Aisha has been late with receipts twice this month.', createdAt: new Date('2027-01-11T08:28:46Z') },
    { id: 't-reply', checkInId: 's-office-move', role: 'AI', content: 'Aisha also owed two receipts from December. What are those late receipts holding up right now?', createdAt: new Date('2027-01-11T08:29:00Z') },
  ];
  const checkIn: any = { id: 's-office-move', whatWeHave: { claims: [{ id: 'c1', said: 'Aisha has been late with receipts twice this month', session: 1 }, { id: 'c2', said: 'The movers come on Saturday', session: 1 }], contradictions: [], remarks: 0, answers: 2 }, sessionReport: null };
  const prisma: any = {
    conversationTurn: {
      findMany: jest.fn(async (q: any) => {
        const rows = turns.filter((t) => (q.where.checkInId ? t.checkInId === q.where.checkInId : t.role === q.where.role) && (!q.where.createdAt?.gte || t.createdAt >= q.where.createdAt.gte)).sort((a, b) => +a.createdAt - +b.createdAt);
        const out = q.orderBy?.createdAt === 'desc' ? [...rows].reverse() : rows;
        return out.map((t) => ({ ...t, checkIn: { ground: { label: OFFICE_MOVE } } }));
      }),
      count: jest.fn(async (q: any) => turns.filter((t) => t.role === q.where.role && t.content.includes(q.where.content.contains)).length),
      update: jest.fn(async (q: any) => Object.assign(turns.find((t) => t.id === q.where.id)!, q.data)),
      deleteMany: jest.fn(async (q: any) => { for (const id of q.where.id.in) turns.splice(turns.findIndex((t) => t.id === id), 1); return { count: q.where.id.in.length }; }),
    },
    checkIn: { findUnique: jest.fn(async () => checkIn), update: jest.fn(async (q: any) => Object.assign(checkIn, q.data)) },
  };
  return { prisma, turns, checkIn };
}

describe('"that was meant for me only" takes his note out of the check-in, and he is told what changed', () => {
  it('his note and the reply to it leave the check-in, with what was noted from it, and he reads where it went', async () => {
    const { prisma, turns, checkIn } = aRecord();
    const engine = { extract: jest.fn(async () => ({ takes_back: true, which: 1 })) };
    const meant: any = await whatWasMeantForThemOnly(prisma, engine, null, 'u-tomas', MEANT_FOR_ME);
    expect(String((engine.extract.mock.calls[0] as any[])[1][0].content)).toContain(`1. On Monday 11 January, in the check-in "${OFFICE_MOVE}": Something private for my own notes`);
    const found = meant.found;
    expect(found).toMatchObject({ turnId: 't-note', checkInId: 's-office-move' });
    expect(await takeItOutOfTheCheckIn(prisma, found!)).toEqual({ itHadBeenRead: false });
    expect(turns.map((t) => t.id)).toEqual(['t-q']);
    expect(checkIn.whatWeHave.claims.map((c: any) => c.id)).toEqual(['c2']);
    const said = takenBackSaid(found!);
    console.log(`WHAT TOMAS READS\n${said}`);
    expect(said).toBe('I have taken your message "Something private for my own notes: Aisha has been late with receipts twice this month" out of the Office move check-in, so nobody else in it can read it now. I have kept it here as a private note for you instead, and nobody else can read it.');
  });

  it('only the part he names leaves; the update in the same message stays in the check-in and is read again (D-143)', async () => {
    const { prisma, turns, checkIn } = aRecord();
    const MIXED = 'Movers confirmed for the 20th, deposit is 40,000. Between us, I think Brian overspent on the new chairs.';
    turns[1].content = MIXED;
    checkIn.whatWeHave.claims = [{ id: 'c1', said: 'I think Brian overspent on the new chairs', session: 1 }, { id: 'c2', said: 'Movers confirmed for the 20th', session: 1 }];
    checkIn.sessionReport = { messages: [{ turnId: 't-note', said: MIXED }], about: {} };
    const engine = { extract: jest.fn(async () => ({ takes_back: true, which: 1, private_part: 'Between us, I think Brian overspent on the new chairs.' })) };
    const meant: any = await whatWasMeantForThemOnly(prisma, engine, null, 'u-tomas', 'Actually, take that bit about Brian and the chairs out of the check-in please. That was meant just for me.');
    expect(meant.found).toMatchObject({ turnId: 't-note', words: 'Between us, I think Brian overspent on the new chairs.', kept: 'Movers confirmed for the 20th, deposit is 40,000.' });
    expect(await takeItOutOfTheCheckIn(prisma, meant.found)).toEqual({ itHadBeenRead: true });
    expect(turns.map((t) => [t.id, t.content])).toEqual([['t-q', 'What would you like to add?'], ['t-note', 'Movers confirmed for the 20th, deposit is 40,000.']]);
    expect(checkIn.whatWeHave.claims.map((c: any) => c.id)).toEqual(['c2']);
    expect(checkIn.sessionReport.messages).toEqual([]);
    expect(await stillWhereOthersRead(prisma, 'u-tomas', meant.found.words)).toBe(false);
    const said = takenBackSaid(meant.found);
    console.log(`WHAT TOMAS READS\n${said}`);
    expect(said).toBe('I have taken "Between us, I think Brian overspent on the new chairs" out of the Office move check-in, so nobody else in it can read it now. I have kept it here as a private note for you instead, and nobody else can read it.\n\nThe rest of that message stays in the check-in for the team: "Movers confirmed for the 20th, deposit is 40,000".');
  });

  it('a note that runs past the part he names leaves too, and so does the list one call keeps, which may say it in its own words', async () => {
    const { prisma, turns, checkIn } = aRecord();
    const PART = 'Between us, I think Brian overspent on the new chairs.';
    turns[1].content = `Movers confirmed for the 20th. ${PART}`;
    checkIn.whatWeHave.claims = [{ id: 'i1-1', item: 'i1', said: `Movers confirmed for the 20th. ${PART}`, session: 1 }, { id: 'i2-1', item: 'i2', said: 'The keys are with Wanjiru', session: 1 }];
    checkIn.whatWeHave.items = [{ id: 'i1', item: 'Brian spending too much on chairs', notKnown: [], stillOpen: [] }];
    checkIn.whatWeHave.put = [{ item: 'i1', asks: 'amount' }];
    await takeItOutOfTheCheckIn(prisma, { turnId: 't-note', checkInId: 's-office-move', words: PART, kept: 'Movers confirmed for the 20th.' });
    expect(JSON.stringify(checkIn.whatWeHave)).not.toMatch(/Brian|chairs/);
    expect(checkIn.whatWeHave.claims.map((c: any) => c.id)).toEqual(['i2-1']);
  });

  it('a part the model did not copy from the message as written means the whole message', async () => {
    const { prisma } = aRecord();
    const engine = { extract: jest.fn(async () => ({ takes_back: true, which: 1, private_part: 'something about receipts' })) };
    const meant: any = await whatWasMeantForThemOnly(prisma, engine, null, 'u-tomas', MEANT_FOR_ME);
    expect(meant.found).toMatchObject({ words: 'Something private for my own notes: Aisha has been late with receipts twice this month.', kept: '' });
  });

  it('a new private note takes nothing back', async () => {
    const { prisma, turns } = aRecord();
    const engine = { extract: jest.fn(async () => ({ takes_back: false, which: 0 })) };
    expect(await whatWasMeantForThemOnly(prisma, engine, null, 'u-tomas', PRIVATE)).toBeNull();
    expect(turns).toHaveLength(3);
  });

  it('Ask says what changed when something was taken back, and only that it was kept otherwise', async () => {
    const ask: any = Object.create(AssistantService.prototype);
    ask.conversation = { takeBackWhatWasMeantForThem: jest.fn(async () => ({ taken: { checkInId: 's-office-move', checkInLabel: OFFICE_MOVE, kept: '', words: 'Something private for my own notes: Aisha has been late with receipts twice this month.' } })) };
    const moved = await ask.doItForYou('org-kodi', 'p-tomas', 'tomas', 'u-tomas', 'a_private_note', MEANT_FOR_ME);
    expect(moved.blocks[0].body).toBe('I have taken your message "Something private for my own notes: Aisha has been late with receipts twice this month" out of the Office move check-in, so nobody else in it can read it now. I have kept it here as a private note for you instead, and nobody else can read it.');
    ask.conversation.takeBackWhatWasMeantForThem = jest.fn(async () => null);
    const kept = await ask.doItForYou('org-kodi', 'p-tomas', 'tomas', 'u-tomas', 'a_private_note', PRIVATE);
    expect(kept.blocks[0].body).toBe(A_PRIVATE_NOTE_KEPT);
  });
});

/*
 * D-124 (retest 4, release blocker). Tomas's note was 25 hours old when he asked for it to be taken out. Only the last 24 hours were looked at,
 * so it was not found, he read "I have kept that as a private note for you", and it stayed in the Office move session Brian and Wanjiru read.
 */
describe('a note of his is taken back however old it is, and he is never told it is private while others can still read it (D-124)', () => {
  const A_DAY_AND_AN_HOUR_LATER = '2027-01-12T09:33:00Z';

  it('his note from the day before, 25 hours old, is found and taken out of the shared check-in', async () => {
    jest.useFakeTimers({ now: new Date(A_DAY_AND_AN_HOUR_LATER), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] });
    try {
      const { prisma, turns } = aRecord();
      const engine = { extract: jest.fn(async () => ({ takes_back: true, which: 1 })) };
      const words = "The one about Aisha's receipts that I sent yesterday ended up in the Office move check-in. That was meant for me only, please take it out.";
      const meant: any = await whatWasMeantForThemOnly(prisma, engine, null, 'u-tomas', words);
      expect(meant?.found).toMatchObject({ turnId: 't-note' });
      await takeItOutOfTheCheckIn(prisma, meant.found);
      expect(turns.map((t) => t.content).join(' ')).not.toMatch(/late with receipts/);
      expect(await stillWhereOthersRead(prisma, 'u-tomas', meant.found.words)).toBe(false);
    } finally { jest.useRealTimers(); }
  });

  it('when the message he means is not found, he reads that nothing was taken out, never that it is kept private', async () => {
    const { prisma } = aRecord();
    const engine = { extract: jest.fn(async () => ({ takes_back: true, which: 0 })) };
    expect(await whatWasMeantForThemOnly(prisma, engine, null, 'u-tomas', 'The note about the van I sent last month was meant for me only.')).toEqual({ notFound: true });
    const ask: any = Object.create(AssistantService.prototype);
    ask.conversation = { takeBackWhatWasMeantForThem: jest.fn(async () => ({ notFound: true })) };
    const said = (await ask.doItForYou('org-kodi', 'p-tomas', 'tomas', 'u-tomas', 'a_private_note', 'The note about the van was meant for me only.')).blocks[0].body;
    console.log(`WHAT TOMAS READS\n${said}`);
    expect(said).toBe(NOT_FOUND_TO_TAKE_BACK);
    expect(said).not.toMatch(/kept|private note|account/i);
    ask.conversation.takeBackWhatWasMeantForThem = jest.fn(async () => { throw new Error('down'); });
    expect((await ask.doItForYou('org-kodi', 'p-tomas', 'tomas', 'u-tomas', 'a_private_note', 'The note about the van was meant for me only.')).blocks[0].body).toBe(NOT_FOUND_TO_TAKE_BACK);
  });

  it('a take-back is the private note in the reading, never a correction of the record', async () => {
    const { WHAT_THEY_MEAN_PART } = await import('../assistant/ask-understands-with-the-model');
    const { GUIDE_BY_KEY } = await import('../assistant/what-the-assistant-can-do');
    expect(WHAT_THEY_MEAN_PART).toContain('Asking to take something they sent back out of where it went is wants, not this.');
    expect(GUIDE_BY_KEY.get('a_private_note')?.does).toContain('take something you sent into a check-in back out of it');
  });
});
