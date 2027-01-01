import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { WhatsAppForAnOrganisationService } from './whatsapp-for-an-organisation.service';
import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';
import { whatTheMessageIs, WHAT_A_MESSAGE_IS_PROMPT } from '../assistant/who-a-message-is-for';
import { whatAFileIsFor } from '../assistant/what-a-file-is-for';
import { aCheckInCarriesWith } from '../assistant/a-message-is-carried';
import { ConversationService } from '../conversation/conversation.service';

/**
 * WHAT SOMEBODY ON A CHECK-IN TELLS GROUNDWORK BETWEEN SESSIONS REACHES THAT CHECK-IN'S RECORD (round 8, R8-1 and R8-2; fix plan round 9, group A).
 *
 * Tobi answers the Msingi stock check-in by email. On Monday 16 November, with no session open, he wrote "Baraka, Nakuru cold room compressor
 * failed overnight, room is at 14. I am on my way. Kito is moving the dairy into a Kifaru reefer." He was answered "I will send Baraka your
 * message today ... Shall I send it?", the words never reached the record, and Baraka was told Tobi did not check in that week. His 25 November
 * answer was read once at the mail door as his answer, then read a second time inside the check-in, and held behind the same question.
 *
 * Kito sent a photo of the county's inspection report on 24 November, with "County inspection done, we passed." It was kept with the company's
 * history ("I will use it when you ask about the past"), his words were not answered, and the inspection stayed open everywhere.
 *
 * The model here is a stand-in that reads only what it is handed and answers as the real one is told to: a message that greets somebody by name
 * is passed on, unless the words it reads say news written to the person who runs the check-in is an answer there, and it can see who runs
 * it. A file is history unless the words say a document about the check-in's work goes on the check-in. Checked: where the words land, and
 * what Tobi and Kito read.
 */

const TOBIS_EMAIL = 'Baraka,\n\nNakuru cold room compressor failed overnight, room is at 14. I am on my way. Kito is moving the dairy into a Kifaru reefer.\n\nTobi';
const STOCK = 'Ledgerline stock system move';
const BRIEF = 'Move the four depots, Nairobi, Nakuru, Kisumu and Mombasa, from StockPro to Ledgerline: stock counts, scanners, printers and cold rooms.';

/** The one reading's stand-in, answering as the words it is given tell it to. */
function aReader() {
  const asked: { system: string; content: string }[] = [];
  const engine = {
    extract: async (system: string, messages: any[]) => {
      const content = String(messages?.[0]?.content ?? '');
      asked.push({ system, content });
      const message = content.split('Their message: ')[1] ?? '';
      const first = /^1\. (.*)$/m.exec(content)?.[1] ?? null;
      const asksSomebody = /\b(?:please|can you|tell)\b/i.test(message);
      const greets = /^\s*(?:hi |hello )?([A-Z][a-z]+),/.exec(message)?.[1] ?? null;
      const theyRunIt = !!first && !!greets && first.includes(`Run by ${greets}`);
      const newsIsAnAnswer = system.includes('News about their own work is not carry');
      if (asksSomebody || (greets && !(newsIsAnAnswer && theyRunIt))) return { is: 'carry', ...(first ? { check_in: 1 } : {}) };
      return first ? { is: 'answer', check_in: 1 } : { is: 'note' };
    },
  };
  return { engine, asked };
}

function msingi() {
  const w = aWorldForMail({
    org: { id: 'org-msingi', name: 'Msingi Foods', slug: 'msingi' },
    users: [
      { id: 'u-baraka', organizationId: 'org-msingi', email: 'baraka@msingi.test', firstName: 'Baraka', lastName: 'Mutua', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
      { id: 'u-tobi', organizationId: 'org-msingi', email: 'tobi@msingi.test', firstName: 'Tobi', lastName: 'Adeyemi', deletedAt: null, isEmailVerified: true },
    ],
    checkIns: [{ id: 'g-stock', label: STOCK, brief: BRIEF, lead: 'u-baraka', on: [{ participantId: 'gp-tobi', email: 'tobi@msingi.test', userId: 'u-tobi' }] }],
    sessions: [
      { id: 'tobi-2', participantId: 'gp-tobi', sessionNumber: 2, status: 'COMPLETED', availableFrom: new Date('2026-11-11T05:00:00Z') },
      { id: 'tobi-3', participantId: 'gp-tobi', sessionNumber: 3, status: 'NOT_STARTED', availableFrom: new Date('2026-11-18T05:00:00Z') },
    ],
  });
  /* Nothing is open on Monday 16 November: his session for this period is week 2, which he finished on 11 November. */
  w.whatsapp.theirSessionsNow = async () => [{ id: 'tobi-2', label: STOCK, status: 'COMPLETED', sessionNumber: 2 }];
  /* The real one reading of the WhatsApp door, which the mail door shares, with the stand-in model behind it. */
  const reader = aReader();
  const door: any = Object.create(WhatsAppForAnOrganisationService.prototype);
  Object.assign(door, {
    prisma: w.prisma,
    assistant: { whatTheMessageIs: (_o: string, _p: any, input: any) => whatTheMessageIs(reader.engine, null, input) },
    theQuestionStillWaiting: async () => null, theCheckInARepliedMessageWasAbout: async () => null, theLastMessageWeSentAbout: async () => null, theCheckInsTheyRun: async () => [],
  });
  w.whatsapp.whatAMessageIs = (...a: any[]) => door.whatAMessageIs(...a);
  return { w, reader };
}

describe('Tobi emails Baraka about the cold room with no session open', () => {
  it('his words go into his session for this period, which takes them again, and he is not asked "Shall I send it?"', async () => {
    const { w, reader } = msingi();
    w.at('2026-11-16T04:40:00Z');
    expect(await w.mail('Tobi Adeyemi <tobi@msingi.test>', { subject: 'Nakuru cold room down', text: TOBIS_EMAIL })).toBe('kept');

    /* The one reading was told who runs the check-in, read the words that run, and read it as his answer there. */
    expect(reader.asked[0].system).toBe(WHAT_A_MESSAGE_IS_PROMPT);
    expect(reader.asked[0].content).toContain(`1. ${STOCK}. Run by Baraka Mutua. What it is about: "${BRIEF}"`);

    /* His words go into week 2, which takes words for the rest of its period. Changed 31 December 2026: the check-in itself opens it again, once
       it has read that they add to it (nothing-typed-after-the-close-is-lost.spec.ts), and here the check-in is a stand-in. */
    expect(w.answers).toEqual([{ checkInId: 'tobi-2', userId: 'u-tobi', words: TOBIS_EMAIL }]);
    expect(w.turns.map((t) => ({ checkInId: t.checkInId, content: t.content }))).toEqual([{ checkInId: 'tobi-2', content: TOBIS_EMAIL }]);
    expect(w.forwards.map((f) => ({ status: f.status, checkInId: f.checkInId }))).toEqual([{ status: 'KEPT', checkInId: 'tobi-2' }]);

    const reply = w.sent.find((x) => x.to === 'tobi@msingi.test')!;
    console.log(`WHAT TOBI READS\n${reply.text}`);
    expect(reply.text).toBe('Hello Tobi,\n\nThank you for this. What happens next?\n\nYou can just reply to this email.');
    expect(reply.text).not.toMatch(/Shall I send it|I will send Baraka/);
    /* Nothing new goes to Baraka from here: his words reach him by the record's own routes. */
    expect(w.sent.filter((x) => x.to === 'baraka@msingi.test')).toEqual([]);
  });

  it('a plea that asks the person who runs it to do something is still passed on', async () => {
    const { w } = msingi();
    w.at('2026-11-16T04:40:00Z');
    let carried: any = null;
    (w.service as any).executive = { receiveForward: async () => null, theReplyToTheOfferWaiting: async () => null, aCarry: async (a: any) => { carried = a; return 'Tobi, I will send Baraka your message today, as you wrote it. Shall I send it?'; } };
    await w.mail('tobi@msingi.test', { subject: 'Reefer', text: 'Baraka, please can you call Kifaru and approve the reefer today?' });
    expect(carried).toMatchObject({ userId: 'u-tobi', checkInId: 'tobi-2' });
    expect(w.answers).toEqual([]);
  });
});

describe('words the mail door has read are not read a second time inside the check-in', () => {
  afterEach(() => aCheckInCarriesWith(null));

  it('Tobi\'s emailed answer goes on into the check-in; only words typed in the app are read there for a carry', async () => {
    let read = 0;
    aCheckInCarriesWith(async () => { read += 1; return 'Tobi, I will send Baraka your message today, as you wrote it. Shall I send it?'; });
    const conversation: any = Object.create(ConversationService.prototype);
    conversation.aSessionUnderway = async () => ({ id: 'tobi-4' });
    conversation.theSameAnswerAgain = async () => ({ kind: 'a new answer' });
    conversation.prisma = { conversationTurn: { count: async () => 0, create: async ({ data }: any) => data } };
    conversation.composeSystemPrompt = async () => { throw new Error('reached the check-in'); };
    const words = 'Hi Baraka,\n\nMombasa scanners installed 24 Nov. Cutover 4 Dec confirmed with Owen.\n\nTobi';
    await expect(conversation.sendMessage('tobi-4', 'u-tobi', words, { alreadyJoined: true, door: 'email' })).rejects.toThrow('reached the check-in');
    expect(read).toBe(0);
    /* Typed in the app, it is read for a carry there, as before. */
    const back = await conversation.sendMessage('tobi-4', 'u-tobi', words, { alreadyJoined: true });
    expect(read).toBe(1);
    expect(back.reply).toMatch(/Shall I send it/);
  });
});

describe('Kito sends the county inspection report on WhatsApp with no session open', () => {
  const CAPTION = 'County inspection done, we passed. They want the temperature written twice a day from now.';
  const WORDS = 'COUNTY GOVERNMENT OF NAKURU. FOOD PREMISES INSPECTION REPORT. Premises: Msingi Foods, Nakuru depot. Date of inspection: 24/11/2026. Overall result: SATISFACTORY. Record cold room temperatures twice daily.';

  function kito() {
    const h = anInboundHarness({ open: [], who: { personId: 'person-kito', userId: 'u-kito' } });
    /* Week 3 is his session for this period, finished; it takes what he sends for the rest of its period. */
    (h.service as any).theirSessionsNow = jest.fn(async () => [{ id: 'kito-3', label: STOCK, status: 'COMPLETED', sessionNumber: 3 }]);
    h.prisma.checkIn.findUnique = jest.fn(async () => ({ groundId: 'g-stock', participantId: 'gp-kito', participant: { language: 'en' }, ground: { brief: BRIEF, initiator: { firstName: 'Baraka', lastName: 'Mutua' } } }));
    h.prisma.checkIn.updateMany = jest.fn(async () => ({ count: 1 }));
    (h.service as any).invitationWaitingFor = jest.fn(async () => null);
    h.whatsapp.fetchMediaOn.mockResolvedValue({ buffer: Buffer.from('jpeg'), mimeType: 'image/jpeg' });
    const uploads: any[] = [];
    (h.service as any).documents = {
      textOutOf: jest.fn(async () => WORDS),
      upload: jest.fn(async (groundId: string, _u: string, file: any, _c: boolean, note: string | undefined, o: any) => { uploads.push({ groundId, name: file.originalname, note, shared: !!o?.sharedWithTheCheckIn }); return { id: 'doc-inspection' }; }),
    };
    h.conversation.documentReceived = jest.fn(async () => ({ reply: 'The county passed the Nakuru depot on 24 November. Who is writing the temperature twice a day now?' }));
    /* The real decision of what a file is for, with the stand-in model behind it, between the check-in and the history. */
    const asked: { system: string; content: string }[] = [];
    const extract = async (system: string, messages: any[]) => {
      const content = String(messages?.[0]?.content ?? '');
      asked.push({ system, content });
      return { for: system.includes('however official it is') && content.includes(`check-in (on your check-in "${STOCK}", which is about`) ? 'check-in' : 'history' };
    };
    h.assistant.aFileArrived = jest.fn(async (_o: string, _p: string, _u: string, f: any, where: any) => {
      const purpose = await whatAFileIsFor(extract as any, { checkIn: where.checkIn, receipt: null, report: false, desk: null, spending: false, history: { organisation: 'Msingi Foods' } }, f);
      return purpose === 'check-in' ? { for: 'check-in', reply: null } : { for: purpose, reply: { blocks: [{ type: 'text', body: 'I have kept the inspection report with the history of Msingi Foods. I will use it when you ask about the past.' }] } };
    });
    const photo = { entry: [{ changes: [{ value: { messages: [{ id: `wamid.${Math.random()}`, from: '2348012345678', type: 'image', image: { id: 'm-inspection', mime_type: 'image/jpeg', caption: CAPTION } }] } }] }] };
    return { h, uploads, asked, send: () => h.service.handle('org-1', photo, 'ours') };
  }

  it('the report goes on his check-in with his words as what he said there, and he is answered about what he wrote', async () => {
    const { h, uploads, asked, send } = kito();
    await send();
    expect(asked[0].content).toContain(`check-in (on your check-in "${STOCK}", which is about ${BRIEF.replace(/\.$/, '')})`);
    expect(asked[0].content).toContain(`"${CAPTION}"`);
    expect(h.prisma.checkIn.updateMany).toHaveBeenCalledWith({ where: { id: 'kito-3', status: 'COMPLETED' }, data: { status: 'IN_PROGRESS', closedReason: null } });
    expect(uploads).toEqual([{ groundId: 'g-stock', name: expect.any(String), note: CAPTION, shared: true }]);
    expect(h.prisma.conversationTurn.create).toHaveBeenCalledWith({ data: { checkInId: 'kito-3', role: 'PERSON', content: CAPTION, door: 'whatsapp', createdAt: expect.any(Date) } });
    console.log(`WHAT KITO READS\n${h.said.join('\n---\n')}`);
    expect(h.said).toEqual([`Your photo is on your check-in, with your note "County inspection done, we passed. They want the temperature written twice a day from now".\n\nThe county passed the Nakuru depot on 24 November. Who is writing the temperature twice a day now?`]);
    expect(h.said.join('\n')).not.toMatch(/history|about the past/);
  });
});
