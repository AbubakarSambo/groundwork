import { ConversationService } from './conversation.service';
import { theFrameFrom } from './what-a-complete-answer-holds';
import { READ_THIS_TURN } from './reading-what-they-just-said';
import { acrossTheirSessions, nothingYet, whatIsMissing, withThisTurn, type WhatWeHave } from './what-we-have-so-far';
import { ENOUGH_TIMES_TO_ASK } from './the-field-this-answer-is-missing';
import type { ASubject } from './the-ground-the-brief-asks-us-to-cover';
import { aCheckIn } from './__fixtures__/a-check-in-with-a-stand-in-model';

/**
 * A QUESTION THE RECORD ALREADY ANSWERS IS NEVER ASKED (M23, round 3b; M16 in round 2).
 *
 * Msingi Foods, the stock check-in: Lerato was asked three times which depots she covers, and never for the count sheet that
 * would show the Kisumu count was done. She had said which depots she covers in her first session. The turn plan read only
 * the session in front of it: each new session started its notes from nothing, so who she is, the fields she had given, the
 * subjects she had covered and the count of asks were forgotten the day a new session opened.
 *
 * These drive the real turn plan (whichHoleToPush) through the one view it now decides from (whatTheRecordHoldsForThem), and
 * the real note written after each answer (noteWhatTheySaidNow), across three sessions. The model that reads her answers is a
 * stand-in returning what a reading would return; the model that writes the reply is a stand-in that asks, in one sentence,
 * the question the turn plan hands it, which is what she reads.
 */

const FRAME = theFrameFrom({
  fields: [
    { id: 'depots', asks: 'Which depots do you cover?', shape: 'PLACE', matters: 'see whose depot each count is' },
    { id: 'count-sheet', asks: 'Can you send the count sheet for the Kisumu count, or tell me who checked the load against it?', shape: 'THING', matters: 'show the count was done' },
    { id: 'variance', asks: 'What was the variance on the last count?', shape: 'QUANTITY', matters: 'see how far the stock is off' },
  ],
});

const SUBJECTS: ASubject[] = [
  { id: 'depots', subject: 'which depots each person covers', ask: 'Which depots do you cover?', words: ['depot', 'depots'] },
];

type Row = { id: string; participantId: string; groundId: string; sessionNumber: number; whatWeHave: WhatWeHave | null; completedAt: Date | null; participant: any; ground: any };

function aWorld(opts: { frame?: typeof FRAME; subjects?: ASubject[]; participant?: any; items?: any[] } = {}) {
  const lerato = opts.participant ?? { partyType: 'PARTICIPANT', roleAsDescribed: 'Logistics officer (Kisumu and Nakuru)', organisationGiven: null };
  const rows: Record<string, Row> = {};
  for (const n of [1, 2, 3]) {
    rows[`s${n}`] = { id: `s${n}`, participantId: 'lerato', groundId: 'msingi-stock', sessionNumber: n, whatWeHave: null, completedAt: null, participant: lerato, ground: { startedFrom: null, scenario: 'NEW_PROJECT' } };
  }
  const turns: { checkInId: string; role: string; content: string; at: number }[] = [];
  let clock = 0;
  let reading: any = {};
  const prisma: any = {
    ground: {
      findUnique: async () => (opts.items ? { id: 'msingi-stock', whatACompleteAnswerHolds: opts.frame ?? null, scenario: 'CUSTOM', initiatorId: 'u-lead', organizationId: 'o-1', kindOfWork: null, workStages: null, peersVisibleToEachOther: true, whoSeesTargets: 'EVERYBODY', objectives: [], participants: [{ id: 'lerato', userId: 'u-tunde', nameGiven: 'Tunde', user: { firstName: 'Tunde' } }] } : null),
    },
    workItem: { findMany: async () => opts.items ?? [] },
    checkIn: {
      findUnique: async ({ where }: any) => rows[where.id] ?? null,
      findMany: async ({ where }: any) => Object.values(rows)
        .filter((r) => r.participantId === where.participantId && r.sessionNumber < where.sessionNumber.lt)
        .sort((a, b) => a.sessionNumber - b.sessionNumber),
      update: async ({ where, data }: any) => { rows[where.id] = { ...rows[where.id], ...data }; return rows[where.id]; },
    },
    conversationTurn: {
      findMany: async ({ where }: any) => {
        const ids: string[] = typeof where.checkInId === 'string' ? [where.checkInId] : where.checkInId.in;
        return turns.filter((t) => ids.includes(t.checkInId) && (!where.role || t.role === where.role)).sort((a, b) => a.at - b.at);
      },
    },
  };
  const svc: any = Object.create(ConversationService.prototype);
  svc.prisma = prisma;
  svc.logger = { log: () => undefined, warn: () => undefined };
  const given: string[] = [];
  svc.anthropic = { extract: async (_system: string, messages: any[]) => { given.push(String(messages?.[0]?.content ?? '')); return reading; } };
  svc.theFrameFor = async () => opts.frame ?? [];
  svc.theSubjectsToCover = async () => opts.subjects ?? [];

  /** The question the turn plan hands the model for this session's next turn, as the stand-in model asks it. */
  const theNextQuestion = async (session: string): Promise<{ block: string; sheReads: string }> => {
    const { whole, theirAnswers } = await svc.whatTheRecordHoldsForThem(session);
    const block: string = svc.whichHoleToPush(whole, opts.subjects ?? [], theirAnswers, opts.frame ?? []).text;
    const field = /THE THING THIS TURN IS FOR: (.+)/.exec(block)?.[1];
    const subject = /Ask it like this, or closer to how they have been talking: "(.+)"/.exec(block)?.[1];
    const who = /Nobody has said what this person does/.test(block) ? 'What is your job, and which depots do you cover?' : null;
    return { block, sheReads: field ?? subject ?? who ?? 'Thank you, Lerato. That is clear.' };
  };
  /** She answers; the reading (a stand-in) says what the answer gave; the note is written before the next question is chosen, as it is live. */
  const sheSays = async (session: string, words: string, read: any, question = '(the question)') => {
    turns.push({ checkInId: session, role: 'AI', content: question, at: clock++ });
    turns.push({ checkInId: session, role: 'PERSON', content: words, at: clock++ });
    reading = read;
    await svc.noteWhatTheySaidNow(session, words);
  };
  /** And a second message, sent before our reply to the first. */
  const andSends = async (session: string, words: string, read: any) => {
    turns.push({ checkInId: session, role: 'PERSON', content: words, at: clock++ });
    reading = read;
    await svc.noteWhatTheySaidNow(session, words);
  };
  return { rows, svc, theNextQuestion, sheSays, andSends, given };
}

describe('Lerato, Msingi Foods: what she said in session 1 is never asked again', () => {
  it('she says in session 1 that she covers Kisumu and Nakuru, and sessions 2 and 3 never ask which depots she covers', async () => {
    const w = aWorld({ frame: FRAME, subjects: SUBJECTS });

    const first = await w.theNextQuestion('s1');
    expect(first.sheReads).toBe('Which depots do you cover?');
    await w.sheSays('s1', 'I cover Kisumu and Nakuru. The Kisumu stock count is done and loaded.', {
      fills: ['depots'], covered: ['depots'], who: { role: 'logistics officer for Kisumu and Nakuru' },
    });

    for (const session of ['s2', 's3']) {
      const next = await w.theNextQuestion(session);
      expect(next.sheReads).not.toMatch(/which depots/i);
      expect(next.block).not.toMatch(/Which depots do you cover/);
      expect(next.block).not.toMatch(/Nobody has said what this person does/);
      if (session === 's2') {
        /* The next thing asked is the thing still missing: the count sheet. */
        expect(next.sheReads).toBe('Can you send the count sheet for the Kisumu count, or tell me who checked the load against it?');
        await w.sheSays('s2', 'The count went in on Monday.', {});
      }
    }
  });

  it('her answer is read with the message it answers, so "I don\'t know" is about that one thing', async () => {
    const w = aWorld({ frame: FRAME });
    await w.sheSays('s1', "I don't know", { askedFor: ['variance'], cannotSay: ['variance'] }, 'What was the variance on the last count?');
    expect(w.given[0]).toContain('THE MESSAGE THEY WERE ANSWERING:\nWhat was the variance on the last count?');
    expect((await w.theNextQuestion('s1')).sheReads).toBe('Which depots do you cover?');
  });

  it('what counts as asked is what the message asked for, not what the plan had next', async () => {
    const w = aWorld({ frame: FRAME });
    /* The plan had the depots next; the message asked about the variance, both times. */
    for (const words of ['We were busy.', 'Still busy.']) await w.sheSays('s1', words, { askedFor: ['variance'] }, 'What was the variance on the last count?');
    expect(w.rows.s1.whatWeHave?.askedFields).toEqual(['variance', 'variance']);
    expect((await w.theNextQuestion('s1')).sheReads).toBe('Which depots do you cover?');
  });

  it('and the count sheet, asked and not answered, is asked at most twice across her sessions', async () => {
    const w = aWorld({ frame: FRAME });
    const sheRead: string[] = [];
    sheRead.push((await w.theNextQuestion('s1')).sheReads);
    await w.sheSays('s1', 'I cover Kisumu and Nakuru.', { fills: ['depots'], who: { role: 'logistics officer' } });
    for (const session of ['s1', 's2', 's2', 's3', 's3']) {
      sheRead.push((await w.theNextQuestion(session)).sheReads);
      await w.sheSays(session, 'We were busy with the Mombasa move.', {});
    }
    expect(sheRead.filter((q) => /which depots/i.test(q))).toHaveLength(1);
    expect(sheRead.filter((q) => /count sheet/.test(q))).toHaveLength(ENOUGH_TIMES_TO_ASK);
    expect(sheRead.filter((q) => /variance/.test(q))).toHaveLength(ENOUGH_TIMES_TO_ASK);
    /* The count is kept on each session's own row and read across them. */
    const asked = Object.values(w.rows).flatMap((r) => r.whatWeHave?.askedFields ?? []).filter((x) => x === 'count-sheet');
    expect(asked).toHaveLength(ENOUGH_TIMES_TO_ASK);
    expect(sheRead.slice(0, 3)).toEqual([
      'Which depots do you cover?',
      'Can you send the count sheet for the Kisumu count, or tell me who checked the load against it?',
      'What was the variance on the last count?',
    ]);
  });

  it('a check-in with no frame: what she does, said in session 1, is not asked again in sessions 2 and 3', async () => {
    const w = aWorld();
    await w.sheSays('s1', 'I cover Kisumu and Nakuru.', { opens: [{ id: 'a', kind: 'FACT', said: 'covers Kisumu and Nakuru' }], who: { role: 'logistics officer for Kisumu and Nakuru' } });
    await w.sheSays('s1', 'The Kisumu count is done.', { opens: [{ id: 'b', kind: 'FACT', said: 'Kisumu count done' }] });
    for (const session of ['s2', 's3']) {
      await w.sheSays(session, 'Nakuru is fine this week.', { opens: [{ id: 'a', kind: 'FACT', said: 'Nakuru fine' }] });
      await w.sheSays(session, 'Kisumu is loaded.', { opens: [{ id: 'b', kind: 'FACT', said: 'Kisumu loaded' }] });
      const next = await w.theNextQuestion(session);
      expect(next.block).not.toMatch(/Nobody has said what this person does/);
      expect(next.sheReads).not.toMatch(/which depots/i);
    }
  });

  it('and where the reading never catches what she does, she is asked it at most twice, not in every session', async () => {
    const w = aWorld();
    const read = (id: string) => ({ opens: [{ id, kind: 'FACT', said: 'a line about the count' }] });
    const asks: string[] = [];
    for (const session of ['s1', 's2', 's3']) {
      for (const n of [1, 2, 3]) {
        await w.sheSays(session, 'The count is moving.', read(`c${n}`));
        asks.push((await w.theNextQuestion(session)).sheReads);
      }
    }
    expect(asks.filter((q) => /which depots/i.test(q))).toHaveLength(ENOUGH_TIMES_TO_ASK);
  });

  /* The lead's words about her are not hers: "Logistics officer (Kisumu and Nakuru)" on her row is Baraka's sentence (decision 30). */
  it('the lead’s description of her does not count as her answer; a lead’s own description of himself does', async () => {
    const her = aWorld();
    expect((await her.svc.whatTheRecordHoldsForThem('s2')).whole.who).toBeUndefined();
    const baraka = aWorld({ participant: { partyType: 'INITIATOR', roleAsDescribed: 'Head of operations, all four depots', organisationGiven: null } });
    expect((await baraka.svc.whatTheRecordHoldsForThem('s2')).whole.who).toEqual({ role: 'Head of operations, all four depots' });
    expect((await baraka.theNextQuestion('s2')).block).not.toMatch(/Nobody has said what this person does/);
  });
});

/* The note was written after the reply, so each question was chosen without the answer just given: every field was asked twice, and one the first
   message had already given was asked anyway (1 January 2027). */
describe('the next question is chosen knowing the message just sent', () => {
  const askedOver = async (first: string[], read: (field: string) => any) => {
    const w = aWorld({ frame: FRAME });
    const asked: string[] = [];
    await w.sheSays('s1', 'The first message.', { fills: first }, 'What would you like to add?');
    for (let n = 0; n < FRAME.length + 1; n++) {
      const { sheReads } = await w.theNextQuestion('s1');
      const field = FRAME.find((f) => f.asks === sheReads);
      if (!field) break;
      asked.push(field.id);
      await w.sheSays('s1', `Answer ${n}.`, { askedFor: [field.id], ...read(field.id) }, sheReads);
    }
    return asked;
  };

  it('each thing is asked once when every question is answered', async () => {
    expect(await askedOver([], (f) => ({ fills: [f] }))).toEqual(['count-sheet', 'variance', 'depots']);
  });
  it('and once when they say they do not know', async () => {
    expect(await askedOver([], (f) => ({ cannotSay: [f] }))).toEqual(['count-sheet', 'variance', 'depots']);
  });
  it('and what the first message gave is not asked at all', async () => {
    expect(await askedOver(['depots', 'count-sheet'], (f) => ({ fills: [f] }))).toEqual(['variance']);
  });

  /* People split an answer on WhatsApp. The second message's note took the next subject as the one they were answering, and it was never asked. */
  it('two messages sent before our reply answer one question: no subject is covered without being asked', async () => {
    const NAMES = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
    const w = aWorld({ subjects: NAMES.map((id) => ({ id, subject: id, ask: `What about ${id}?`, words: [id] })) });
    await w.sheSays('s1', 'Good morning.', { who: { role: 'logistics officer' } }, 'What about alpha?');
    const asked = ['alpha'];
    for (let n = 0; n < NAMES.length + 2; n++) {
      const { sheReads } = await w.theNextQuestion('s1');
      const subject = NAMES.find((id) => sheReads === `What about ${id}?`);
      if (!subject) break;
      asked.push(subject);
      await w.sheSays('s1', `First part ${n}.`, {}, sheReads);
      await w.andSends('s1', `Second part ${n}.`, {});
      expect((w.rows.s1.whatWeHave?.covered ?? []).filter((id) => !asked.includes(id))).toEqual([]);
    }
    expect(asked).toEqual(NAMES);
  });
  it('and a field asked for once is counted once, so it may still be asked again', async () => {
    const w = aWorld({ frame: FRAME });
    await w.sheSays('s1', 'Good morning.', { askedFor: ['variance'] }, 'What was the variance on the last count?');
    await w.andSends('s1', 'One moment.', { askedFor: ['variance'] });
    expect(w.rows.s1.whatWeHave?.askedFields).toEqual(['variance']);
  });
  it('and one challenge is remembered as put, not two', async () => {
    const w = aWorld();
const opens = ['a', 'b', 'c'].map((id) => ({ id, kind: 'TARGET', said: `raise the income of group ${id}`, measure: 'income' }));
    await w.sheSays('s1', 'The results.', { opens });
    await w.sheSays('s1', 'They are right.', {});
    await w.andSends('s1', 'All of them.', {});
    expect(w.rows.s1.whatWeHave?.challenged).toHaveLength(1);
  });

  it('and what is said after the conversation closed counts nothing as asked', async () => {
    const w = aWorld({ frame: FRAME, subjects: SUBJECTS });
    await w.sheSays('s1', 'The results.', { opens: [{ id: 'a', kind: 'TARGET', said: 'raise the income of the group', measure: 'income' }] }, 'Good morning.');
    const before = structuredClone(w.rows.s1.whatWeHave);
    w.rows.s1.completedAt = new Date();
    await w.sheSays('s1', 'Thank you.', { askedFor: ['variance'] }, 'Your check-in is finished.');
    for (const kept of ['covered', 'askedFields', 'challenged'] as const) expect(w.rows.s1.whatWeHave?.[kept]).toEqual(before?.[kept]);
  });

  it('the note on their message has landed before the reply to it is written', async () => {
    const { service } = aCheckIn(['Thank you. What is next?']);
    const order: string[] = [];
    (service as any).noteWhatTheySaidNow = async (_id: string, words: string) => { await new Promise((r) => setTimeout(r, 50)); order.push(`noted: ${words}`); };
    const respond = (service as any).anthropic.respond;
    (service as any).anthropic.respond = async (...a: any[]) => { order.push('replied'); return respond(...a); };
    await service.sendMessage('ci1', 'user-1', 'The Kisumu count is done.');
    expect(order[0]).toBe('noted: The Kisumu count is done.');
    expect(order.filter((o) => o.startsWith('noted'))).toHaveLength(1);
    expect(order).toContain('replied');
  });
});

describe('the one view the turn plan decides from', () => {
  it('keeps who she is, every field given, every subject covered and every ask, from each session', () => {
    const s1: WhatWeHave = { ...nothingYet(), answers: 3, who: { role: 'logistics officer' }, filled: ['depots'], covered: ['depots'], askedFields: ['depots', 'count-sheet'] };
    const s2: WhatWeHave = { ...nothingYet(), answers: 1, cannotSay: ['variance'], askedFields: ['count-sheet'] };
    const whole = acrossTheirSessions([s1], s2);
    expect(whole.who).toEqual({ role: 'logistics officer' });
    expect(whole.filled).toEqual(['depots']);
    expect(whole.covered).toEqual(['depots']);
    expect(whole.cannotSay).toEqual(['variance']);
    expect(whole.askedFields).toEqual(['depots', 'count-sheet', 'count-sheet']);
    expect(whole.answers).toBe(4);
  });

  it('a value given in a later session beats having said she could not give it', () => {
    const whole = acrossTheirSessions([{ ...nothingYet(), cannotSay: ['variance'] }], { ...nothingYet(), filled: ['variance'] });
    expect(whole.filled).toEqual(['variance']);
    expect(whole.cannotSay).toBeUndefined();
  });

  it('holes keep their own count, so the same hole is let go after two asks', () => {
    let s = withThisTurn(nothingYet(), [{ id: 'a', kind: 'FACT', said: 'x', session: 1 }], false);
    s = withThisTurn(s, [{ id: 'b', kind: 'FACT', said: 'y', session: 1 }], false);
    const hole = whatIsMissing(s).find((g) => g.kind === 'nobody-said-who-they-are')!;
    expect(hole.key).toBe('hole:nobody-said-who-they-are');
    expect(whatIsMissing({ ...s, askedFields: [hole.key] }).some((g) => g.key === hole.key)).toBe(true);
    expect(whatIsMissing({ ...s, askedFields: [hole.key, hole.key] }).some((g) => g.key === hole.key)).toBe(false);
  });
});

/*
 * A COUNT THE ITEMS ON RECORD ANSWER IS READ FROM THEM, NEVER ASKED (the 21 December demo run, F2.4). Tunde gave ₦40,000,000 for the boiler parts
 * and was then asked "How many federal requests are active in total today?": the set-up's frame held a COUNT field, and the turn plan asked for
 * every field nobody had marked given, though the record already listed every active request. The reading after each answer now reads where the
 * work stands as Tunde may read it, and marks given what that record answers, so the turn plan never chooses it. The same holds for a total of
 * the items' values and for any check-in whose fields count what it keeps on record.
 */
describe('Tunde, Federal requests: a count the record holds is never asked', () => {
  const FEDERAL = theFrameFrom({
    fields: [
      { id: 'federal-requests-status', asks: 'What is the current status of the active federal requests?', shape: 'CHOICE', oneOf: ['all moving', 'some waiting', 'one or more stalled'], matters: 'decide on escalation' },
      { id: 'federal-requests-value', asks: 'What is the total value of the active federal requests?', shape: 'MONEY', matters: 'track the value at stake' },
      { id: 'active-federal-requests', asks: 'How many federal requests are active today?', shape: 'COUNT', matters: 'gauge the daily volume' },
    ],
  });
  const ITEMS = [
    { id: 'i-spare', name: 'Sugar refinery spare parts IDEC', stage: 'Done', dueAt: null, ownerParticipantId: 'lerato', fields: { 'Amount at stake': '₦185,000,000' }, sourceEntryId: null, createdAt: new Date('2027-01-04T09:00:00Z') },
    { id: 'i-pack', name: 'Packaging machinery IDEC', stage: 'Waiting on someone else', dueAt: null, ownerParticipantId: 'lerato', fields: { 'Amount at stake': '₦92,500,000' }, sourceEntryId: null, createdAt: new Date('2027-01-04T09:00:00Z') },
    { id: 'i-boiler', name: 'Boiler parts IDEC', stage: 'Waiting on someone else', dueAt: null, ownerParticipantId: 'lerato', fields: { 'Amount at stake': '₦40,000,000' }, sourceEntryId: null, createdAt: new Date('2027-01-05T07:30:00Z') },
  ];

  it('the reading after his answer is handed the requests on record and told a field they answer is given', async () => {
    const w = aWorld({ frame: FEDERAL, items: ITEMS, participant: { partyType: 'PARTICIPANT', roleAsDescribed: null, organisationGiven: null } });
    await w.sheSays('s1', '₦40,000,000.', { fills: ['federal-requests-value', 'active-federal-requests'] });
    const read = w.given[w.given.length - 1];
    /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): the block's header names what it is now: the account, as their board says it, with what they said since. */
    expect(read).toContain("WHERE THIS CHECK-IN'S WORK STANDS, as their board says it to them");
    for (const name of ['Sugar refinery spare parts IDEC', 'Packaging machinery IDEC', 'Boiler parts IDEC']) expect(read).toContain(name);
    expect(read).toContain('- active-federal-requests: How many federal requests are active today?');
    expect(READ_THIS_TURN).toContain('how many of something there are, or what they are worth together');
    expect(READ_THIS_TURN).toContain('the answer is read from those items');
  });

  it('once the record has answered them, he is asked the status and never how many requests are active or what they total', async () => {
    const w = aWorld({ frame: FEDERAL, items: ITEMS, participant: { partyType: 'PARTICIPANT', roleAsDescribed: null, organisationGiven: null } });
    await w.sheSays('s1', 'We also sent a new IDEC application to the ministry today, for the boiler parts.', { fills: ['federal-requests-value', 'active-federal-requests'] });
    const asked: string[] = [];
    for (let n = 0; n < 4; n++) {
      asked.push((await w.theNextQuestion('s1')).sheReads);
      await w.sheSays('s1', 'Nothing else moved.', {});
    }
    console.log(`WHAT TUNDE IS ASKED\n${asked.join('\n')}`);
    expect(asked[0]).toBe('What is the current status of the active federal requests?');
    expect(asked.join(' ')).not.toMatch(/How many federal requests|total value/);
  });

  /*
   * AND AT THE FIRST ANSWER TOO (recording 18, F1.9). Ngozi's opening named her three bills from the record, and her first answer's turn was
   * told "which bills" was missing, because the record was only ever read against the fields after an answer. It is read once when the
   * check-in opens, by the same reading, handed the record and no answer, so the first turn already knows what the record gives.
   */
  it('before he has answered anything, the record is read against the fields at the open, and his first turn never asks what it gives', async () => {
    const w = aWorld({ frame: FEDERAL, items: ITEMS, participant: { partyType: 'PARTICIPANT', roleAsDescribed: null, organisationGiven: null } });
    expect(w.rows.s1.whatWeHave).toBeNull();
    (w.svc as any).notesInFlight = new Map();
    w.svc.anthropic.extract = async (_s: string, messages: any[]) => { w.given.push(String(messages?.[0]?.content ?? '')); return { fills: ['federal-requests-value', 'active-federal-requests'], opens: [{ id: 'x', kind: 'PLAN', said: 'never kept' }] }; };
    await w.svc.noteWhatTheRecordGives('s1');
    const read = w.given[w.given.length - 1];
    for (const name of ['Sugar refinery spare parts IDEC', 'Packaging machinery IDEC', 'Boiler parts IDEC']) expect(read).toContain(name);
    expect(read).toContain('they have not answered');
    /* Only the fields are kept: nothing the record holds becomes something he said. */
    expect(w.rows.s1.whatWeHave?.filled).toEqual(['federal-requests-value', 'active-federal-requests']);
    expect((w.rows.s1.whatWeHave as any)?.claims ?? []).toEqual([]);
    expect((await w.theNextQuestion('s1')).sheReads).toBe('What is the current status of the active federal requests?');
  });
});
