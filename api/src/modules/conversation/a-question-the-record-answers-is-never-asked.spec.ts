import { ConversationService } from './conversation.service';
import { theFrameFrom } from './what-a-complete-answer-holds';
import { acrossTheirSessions, nothingYet, whatIsMissing, withThisTurn, type WhatWeHave } from './what-we-have-so-far';
import { ENOUGH_TIMES_TO_ASK } from './the-field-this-answer-is-missing';
import type { ASubject } from './the-ground-the-brief-asks-us-to-cover';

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

function aWorld(opts: { frame?: typeof FRAME; subjects?: ASubject[]; participant?: any } = {}) {
  const lerato = opts.participant ?? { partyType: 'PARTICIPANT', roleAsDescribed: 'Logistics officer (Kisumu and Nakuru)', organisationGiven: null };
  const rows: Record<string, Row> = {};
  for (const n of [1, 2, 3]) {
    rows[`s${n}`] = { id: `s${n}`, participantId: 'lerato', groundId: 'msingi-stock', sessionNumber: n, whatWeHave: null, completedAt: null, participant: lerato, ground: { startedFrom: null, scenario: 'NEW_PROJECT' } };
  }
  const turns: { checkInId: string; role: string; content: string; at: number }[] = [];
  let clock = 0;
  let reading: any = {};
  const prisma: any = {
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
  svc.anthropic = { extract: async () => reading };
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
  /** She answers; the reading (a stand-in) says what the answer gave; the note is written after the reply, as it is live. */
  const sheSays = async (session: string, words: string, read: any) => {
    turns.push({ checkInId: session, role: 'AI', content: '(the question)', at: clock++ });
    turns.push({ checkInId: session, role: 'PERSON', content: words, at: clock++ });
    reading = read;
    await svc.noteWhatTheySaidNow(session, words);
  };
  return { rows, svc, theNextQuestion, sheSays };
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
