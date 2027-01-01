/**
 * A CORRECTION IS APPLIED WHERE IT BELONGS (the 19 December demo recording, F1.10, F4.D5 and F4.I3; the first principle).
 *
 * Tunde said "the ministry's letter is dated 14 October 2026, not 4 January" in his WhatsApp check-in. It went in as an answer, was met
 * with "Understood" and the next question, and the date stayed wrong everywhere. A correction now never goes into a check-in as an answer;
 * the one check of a correction can name the file whose reading it puts right, and that is kept on the file, which every reader reads first.
 */
import { itIsForACheckIn, type TheReading } from './who-a-message-is-for';
import { theVerdictMadeSafe, theCorrectionAsked, checkTheCorrection, CORRECTION_PROMPT, CORRECTION_SCHEMA, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';
import { ConversationService } from '../conversation/conversation.service';
import { theWordsToRead, keepACorrectionOnTheDocument } from '../documents/what-a-document-says';
import { aTimeOfDay } from '../entry/what-setup-knows';
import { AssistantService } from './assistant.service';

const read = (is: string, kind?: string) => ({ is, checkInId: 'ci-1', stops: false, ...(kind ? { means: { kind } } : {}) }) as unknown as TheReading;

describe('a correction is applied where it belongs', () => {
  /* Changed 31 December 2026: putting right what the check-in itself just said is an answer in it, by the reading; one of the record is a note, and is checked. */
  it('a correction of the record is never put into a check-in, and an answer or a note still is', () => {
    expect(itIsForACheckIn(read('answer', 'correction'))).toBe(true);
    expect(itIsForACheckIn(read('note', 'correction'))).toBe(false);
    expect(itIsForACheckIn(read('answer', 'update'))).toBe(true);
    expect(itIsForACheckIn(read('note', 'update'))).toBe(true);
    expect(itIsForACheckIn({ is: 'unread' } as TheReading)).toBe(true);
    /* Nor is an agreement to the company's direction, whatever check-in is open: it is kept with the direction (Busara demo, B8.2). */
    expect(itIsForACheckIn({ ...read('answer', 'wants'), means: { kind: 'wants', guide: 'agree_to_the_direction' } } as unknown as TheReading)).toBe(false);
  });

  const record: WhatTheRecordHolds = {
    promises: [], lines: [], numbers: [], firstName: 'Tunde',
    documents: [
      { id: 'file-doc-1', name: 'the file letter.jpg', on: 'Monday 4 January at 9:00 in the morning', says: 'Ministry of Finance. 14 October 2026. Re: IDEC for sugar refinery spare parts.' },
      { name: 'an email with the subject "Hello"', on: 'Monday 4 January at 9:10 in the morning' },
    ],
  };

  it('the check is handed each file by its id, and only a backed verdict names a file to put right', () => {
    expect(theCorrectionAsked('The letter is dated 14 October 2026.', record)).toContain('- file-doc-1: the file letter.jpg');
    const backed = theVerdictMadeSafe({ verdict: 'backed', found: 'Your letter is dated 14 October 2026.', documents: [{ id: 'file-doc-1', nowSays: 'The letter is dated 14 October 2026.' }, { id: 'file-nope', nowSays: 'x' }] }, record)!;
    expect(backed.documents).toEqual([{ id: 'file-doc-1', nowSays: 'The letter is dated 14 October 2026.' }]);
    const asked = theVerdictMadeSafe({ verdict: 'needs_proof', found: 'Send the letter.', documents: [{ id: 'file-doc-1', nowSays: 'x' }] }, record)!;
    expect(asked.documents).toEqual([]);
  });

  it('what was corrected is kept on the file and read first by every reader of it', async () => {
    const rows: Record<string, any> = { 'doc-1': { holds: { sentOn: '2027-01-04' } } };
    const prisma = {
      groundDocument: {
        findUnique: async ({ where }: any) => rows[where.id] ?? null,
        update: async ({ where, data }: any) => { rows[where.id] = { ...rows[where.id], ...data }; return rows[where.id]; },
      },
    };
    expect(await keepACorrectionOnTheDocument(prisma, { documentId: 'doc-1', says: 'The letter is dated 14 October 2026.', by: 'u-1', on: new Date('2027-01-05T10:00:00Z') })).toBe(true);
    expect(rows['doc-1'].holds.sentOn).toBe('2027-01-04');
    const words = theWordsToRead({ content: 'Ministry of Finance letter.', holds: rows['doc-1'].holds });
    expect(words.startsWith('[Corrected by the person who sent it')).toBe(true);
    expect(words).toContain('The letter is dated 14 October 2026.');
    expect(words).toContain('Ministry of Finance letter.');
    expect(theWordsToRead({ content: 'Nothing corrected.' })).toBe('Nothing corrected.');
  });

  it('the check is handed each file by the name every other reader gives it, never the name it was stored under (the 21 December demo run, F1.10)', async () => {
    /* Tunde was told "I checked photo sent on 4 January.jpeg": the file went to the check by its stored name. */
    const prisma: any = {
      organization: { findUnique: async () => ({ timezone: 'Africa/Lagos' }) },
      groundDocument: { findMany: async () => [
        { id: 'doc-1', participantId: 'p-tunde', fileName: 'photo sent on 4 January.jpeg', createdAt: new Date('2027-01-04T09:26:00Z'), content: 'Ministry of Finance. 14 October 2026.', holds: { called: "photo of the ministry's letter about the spare parts" } },
        { id: 'doc-2', participantId: 'p-tunde', fileName: 'packaging-application.pdf', createdAt: new Date('2027-01-04T09:20:00Z'), content: 'Application.', holds: null },
      ] },
      inboundForward: { findMany: async () => [] },
    };
    const svc = Object.create(AssistantService.prototype) as any;
    svc.prisma = prisma;
    const sent = await svc.whatTheySentGroundwork('org-1', 'u-tunde', ['p-tunde']);
    expect(sent.map((d: any) => d.name)).toEqual(["your photo of the ministry's letter about the spare parts, 4 January", 'packaging-application.pdf']);
    expect(theCorrectionAsked('The letter is dated 14 October 2026.', { ...record, documents: sent })).not.toMatch(/\.jpeg|the file /);
  });

  it('the time of day setup agreed is kept as HH:MM, and anything else is none', () => {
    expect(aTimeOfDay('7:30')).toBe('07:30');
    expect(aTimeOfDay('14:00')).toBe('14:00');
    expect(aTimeOfDay('morning')).toBeNull();
    expect(aTimeOfDay('25:00')).toBeNull();
    expect(aTimeOfDay(undefined)).toBeNull();
  });
});

/*
 * A CORRECTION THAT CHANGES NOTHING IS NOT TOLD IT CHANGED SOMETHING (the 21 December demo run, F1.10, F4.D5 and F5.D5).
 *
 * Tunde wrote "the ministry's letter is dated 14 October 2026, not 4 January". What Groundwork read from the letter already said 14 October;
 * only the day the photo came was 4 January. He read "You're right, Tunde ... I have changed the date on that file from 4 January to
 * 14 October 2026", and the same date was written onto the file again. The check now has a verdict for what the record already holds: it
 * writes nothing anywhere, and the reply he reads says what is held, never that he is right or that anything changed.
 */
describe('a correction the record already holds', () => {
  const tunde: WhatTheRecordHolds = {
    promises: [], numbers: [], firstName: 'Tunde',
    lines: [{ id: 'line-1', text: 'The spare parts letter came from the Ministry of Finance.', checkIn: 'Federal requests', on: 'Monday 4 January', proof: true }],
    facts: [{ id: 'ci-1#item-1', says: 'The ministry acknowledged the spare parts application of 14 October 2026.', who: 'Tunde', on: 'Monday 4 January' }],
    items: [{ id: 'item-1', name: 'Sugar refinery spare parts', stage: 'Waiting on the ministry', stages: ['Waiting on the ministry', 'Approved'], checkIn: 'Federal requests' }],
    documents: [{ id: 'file-doc-1', name: "your photo of the ministry's letter about the spare parts, 4 January", on: 'Monday 4 January at 10:28 in the morning', says: 'Ministry of Finance. 14 October 2026. Re: IDEC for sugar refinery spare parts.' }],
  };
  const HELD = 'Your letter from the Ministry of Finance is dated 14 October 2026, and that is the date I have for it.';
  const everything = { found: HELD, documents: [{ id: 'file-doc-1', nowSays: 'The letter is dated 14 October 2026.' }], lines: [{ id: 'ci-1#item-1', nowSays: 'x' }], linesOff: ['line-1'], items: [{ id: 'item-1', stage: 'Approved' }] };

  it('the check is told what a correction of something already held is, and that the day a file came is not a date it holds', () => {
    expect(CORRECTION_SCHEMA.input_schema.properties.verdict.enum).toContain('already_held');
    expect(CORRECTION_PROMPT).toContain('- already_held: what Groundwork holds already says what they say');
    /* The check says only what the record shows; the reply is written from what was written (the-reply-to-a-correction.ts). */
    expect(CORRECTION_PROMPT).toContain('never that anything was or will be changed, noted, marked, settled, ended or kept');
    expect(CORRECTION_PROMPT).toContain('the day the file came or a day in the file\'s name');
    /* The old special case is gone: the general verdict replaces it. */
    expect(CORRECTION_PROMPT).not.toContain('I have kept the letter\'s date as 14 October 2026');
  });

  it('already held writes nothing: no file, no line, no item, not even a line kept as unproven', () => {
    const held = theVerdictMadeSafe({ verdict: 'already_held', ...everything }, tunde)!;
    expect(held).toMatchObject({ verdict: 'already_held', found: HELD, documents: [], lines: [], linesOff: [], items: [], promises: [], news: [], settled: [], received: [] });
    /* The same answer called backed would still write, so the verdict is what decides. */
    expect(theVerdictMadeSafe({ verdict: 'backed', ...everything }, tunde)!.documents).toHaveLength(1);
  });

  it('what Tunde reads in Ask is what the record holds, and his record is not touched', async () => {
    const engine = { extract: async () => ({ verdict: 'already_held', ...everything }) };
    const checked = (await checkTheCorrection(engine, null, "One correction. The ministry's letter about the spare parts is dated 14 October 2026, not 4 January.", tunde))!;
    /* The check says what it found; the reply is written after the writes, from what they changed (the-reply-to-a-correction.ts). */
    expect(checked.found).toBe(HELD);
    expect(checked.found).not.toMatch(/right|changed|corrected/i);
    const touched: string[] = [];
    const svc = Object.create(AssistantService.prototype) as any;
    svc.prisma = new Proxy({}, { get: (_t, table) => new Proxy({}, { get: (_u, op) => async () => { touched.push(`${String(table)}.${String(op)}`); return null; } }) });
    await svc.putTheCorrectionOnRecord(tunde, checked, 'u-tunde');
    expect(touched).toEqual([]);
  });

  it('in a check-in read-back, a correction the record already holds closes it, as a backed one does', async () => {
    const svc = Object.create(ConversationService.prototype) as any;
    svc.prisma = {
      checkIn: { findUnique: async () => ({ closeHeldAt: new Date(), sessionReport: { readBack: [{ id: 'ci-1#item-1', says: 'The letter is dated 14 October 2026.' }] } }), update: async () => { throw new Error('nothing is written'); } },
      conversationTurn: { findFirst: async () => ({ content: 'Is anything wrong?' }) },
    };
    svc.whatTheyMean = async () => ({ kind: 'correction' });
    /* The check finds it held; the reply, written after the writes, is handed what it found and no change. */
    const asked: string[] = [];
    svc.anthropic = { extract: async (prompt: string, h: { content: string }[]) => { asked.push(h[0].content); return prompt === CORRECTION_PROMPT ? { verdict: 'already_held', found: HELD, lines: [{ id: 'ci-1#item-1', nowSays: 'x' }] } : { reply: HELD }; } };
    svc.prompts = null;
    const said = await svc.aCorrectionOfTheReadBack({ id: 'ci-1', participant: { user: { firstName: 'Tunde' } } }, 'turn-1', 'The letter is dated 14 October 2026.');
    expect(said.startsWith(HELD)).toBe(true);
    expect(said).toContain('[[SESSION_COMPLETE]]');
    expect(asked[1]).toContain(HELD);
    expect(asked[1]).toContain('- None. Nothing was changed.');
  });
});

/*
 * A FILE PUT RIGHT IS A CHANGE WRITTEN, SO THE REPLY SAYS IT (recording 18, F4.D5). Tunde wrote "The ministry's letter is dated 14 October
 * 2026, not today." The check found the letter dated 14 October 2026 and named the file, and the date was written onto the file; but the
 * write was never handed to the reply, which read "I have not changed anything, so what I have down for it still says 7 January."
 */
describe('a file put right by a correction', () => {
  it('is one of the changes written, named by the file, and the reply is handed it', async () => {
    const { theReplyAsked } = await import('./the-reply-to-a-correction');
    const tunde: WhatTheRecordHolds = {
      promises: [], numbers: [], firstName: 'Tunde', lines: [], facts: [], items: [],
      documents: [{ id: 'file-doc-1', name: "your photo of the ministry's letter about the spare parts, 7 January", on: 'Thursday 7 January at 8:33 in the morning', says: 'Ministry of Finance. 14 October 2026. Re: IDEC for sugar refinery spare parts.' }],
    };
    const NOW_SAYS = 'Your letter from the Ministry of Finance about the sugar refinery spare parts is dated 14 October 2026.';
    const checked = theVerdictMadeSafe({ verdict: 'backed', found: 'Your letter from the Ministry of Finance is dated 14 October 2026.', documents: [{ id: 'file-doc-1', nowSays: NOW_SAYS }] }, tunde)!;
    const kept: string[] = [];
    const svc = Object.create(AssistantService.prototype) as any;
    svc.prisma = new Proxy({
      groundDocument: { findUnique: async () => ({ holds: {} }), update: async ({ where, data }: any) => { kept.push(`${where.id}: ${data.holds.corrections[0].says}`); return {}; } },
    } as any, { get: (t, table: string) => t[table] ?? new Proxy({}, { get: () => async () => null }) });
    const written = await svc.putTheCorrectionOnRecord(tunde, checked, 'u-tunde');
    expect(kept).toEqual([`doc-1: ${NOW_SAYS}`]);
    expect(written).toEqual([{ id: 'file-doc-1', what: `What I read from "your photo of the ministry's letter about the spare parts, 7 January"`, before: null, now: NOW_SAYS, said: `I have put right what I read from "your photo of the ministry's letter about the spare parts, 7 January". ${NOW_SAYS}` }]);
    const asked = theReplyAsked({ firstName: 'Tunde', message: "The ministry's letter is dated 14 October 2026, not today.", verdict: 'backed', found: checked.found, written, notWritten: [] });
    console.log(`WHAT THE REPLY IS HANDED\n${asked}`);
    expect(asked).toContain(`Now it says "${NOW_SAYS}"`);
    expect(asked).not.toContain('Nothing was changed');
  });
});

/*
 * A NEW AIM IN PLACE OF A PROMISE CALLED OFF IS WRITTEN TOO (retest 32, D-03-R32-01). Moses wrote in Chat "That plan is finished ... the real
 * aim now is the last five by mid March. Please take the old one off." His promise was called off, and he read that his new aim "did not go
 * through": the news is written after the promise is called off in the same turn, and the news writer looked the promise up only among those
 * that still stand. Every channel's correction comes here (Chat, Ask, WhatsApp, email), so this is what each of them reads.
 */
describe('a correction that replaces a promise', () => {
  it('calls the old promise off and writes the new aim, and Moses reads both', async () => {
    const { theReplyWithoutTheModel, whatTheCheckFoundAndDidNotWrite } = await import('./the-reply-to-a-correction');
    const OLD = 'Do three a week from now, so the other nine are finished by 26 February.';
    const moses: WhatTheRecordHolds = {
      numbers: [], firstName: 'Moses', lines: [], facts: [], items: [], documents: [],
      promises: [{ id: 'pr-tanks', table: 'commitment', text: OLD, status: 'UNKNOWN', checkIn: 'Kakumiro water tank repairs', madeOn: 'Saturday 16 January' }],
    };
    const NEW_AIM = 'Moses says his aim now is to finish the last five rainwater tanks by mid-March.';
    const checked = theVerdictMadeSafe({ verdict: 'backed', found: 'Your plan to do three a week is open on your record.', promises: [{ id: 'pr-tanks', is: 'DROPPED' }], news: [{ about: 'pr-tanks', says: NEW_AIM, kind: 'COMMITMENT' }] }, moses)!;
    const promise: any = { id: 'pr-tanks', groundId: 'g-kakumiro', participantId: 'gp-moses', status: 'UNKNOWN' };
    const lines: any[] = [];
    const svc = Object.create(AssistantService.prototype) as any;
    svc.prisma = new Proxy({
      /* As the database does: only the rows in the states asked for. */
      groundCommitment: {
        findMany: async ({ where }: any) => (where.id === promise.id && (where.status?.in ?? [where.status]).includes(promise.status) ? [{ ...promise }] : []),
        update: async ({ data }: any) => Object.assign(promise, data),
      },
      groundParticipant: { findFirst: async () => ({ id: 'gp-moses', ground: { label: 'Kakumiro water tank repairs' } }), findMany: async () => [] },
      recordEntry: { findUnique: async () => null, create: async ({ data }: any) => { lines.push(data); return { id: 'l-new-aim' }; } },
    } as any, { get: (t, table: string) => t[table] ?? new Proxy({}, { get: () => async () => null }) });
    const written = await svc.putTheCorrectionOnRecord(moses, checked, 'u-moses', 'That plan is finished. The real aim now is the last five by mid March. Please take the old one off.');
    expect(promise.status).toBe('DROPPED');
    expect(lines).toEqual([expect.objectContaining({ participantId: 'gp-moses', checkInId: null, type: 'COMMITMENT', text: NEW_AIM })]);
    const notWritten = whatTheCheckFoundAndDidNotWrite(checked, written, moses);
    const reads = theReplyWithoutTheModel({ verdict: 'backed', written, notWritten });
    console.log(`WHAT MOSES READS\n${reads}`);
    expect(reads).toBe(`Your promise "${OLD}" in Kakumiro water tank repairs is now marked called off. I have added a new line to your record in Kakumiro water tank repairs. It says "${NEW_AIM}"`);
    expect(notWritten).toEqual([]);
  });
});
