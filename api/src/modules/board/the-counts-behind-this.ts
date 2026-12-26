import { theThingsWithProof } from '../reports/the-weekly-report';
import { theAccountOf, type TheAccount } from '../account/the-account';

/**
 * THE COUNTS BEHIND THIS (decision 141 (2), Hafsah, 12 October 2026).
 *
 * "'The counts behind this' under the judgement on the lead's report: bring it back, filled from the
 * record by code."
 *
 * The old table was the engine's own counting sheet (slot names, dotted counts, and a standing on how
 * each person's answers were rated), and it was taken away from every reader in `aba063cd`. What comes
 * back is not that sheet. It is a handful of plain sentences, every number counted here, by code, from
 * the record: sessions answered and missed, commitments made, kept, not kept and still open, waits still
 * open and cleared, and how many of the things people said are proved, said the one way the week and the quick read say it. The model writes none of it and
 * nothing here rates a person.
 *
 * It travels inside `theJudgement`, so it reaches exactly the readers the judgement reaches and is taken
 * away wherever the judgement is (a participant, an admin who only reads).
 */

export interface TheRecordToCount {
  /** Each person's check-ins, as the account counts them (the one count; fix round 27, AA). */
  checkIns: TheAccount['people'][number]['checkIns'][];
  commitments: { status: string }[];
  waits: { open: boolean }[];
  /** The lines said and the things proved among them, from the one count (the-lines-said.ts; fix plan 16, V2). */
  proof: { said: number; proved: number };
}

export interface TheCountsBehindThis {
  answered: number;
  missed: number;
  started: number;
  commitmentsMade: number;
  commitmentsKept: number;
  commitmentsNotKept: number;
  commitmentsOpen: number;
  /** Called off (DROPPED): nobody failed it, so it is neither kept nor not kept. */
  commitmentsCalledOff: number;
  waitsOpen: number;
  waitsCleared: number;
  /** The lines said, and the things proved among them. */
  lines: number;
  backedLines: number;
  /** The same numbers, as sentences a person reads. */
  says: string[];
}

const OPEN_COMMITMENT = new Set(['OPEN', 'UNKNOWN']);

const a = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const was = (n: number) => (n === 1 ? 'was' : 'were');
const is = (n: number) => (n === 1 ? 'is' : 'are');

/** Counts the record. Pure, so the numbers can be checked against a fixture. */
export function countTheRecord(r: TheRecordToCount): TheCountsBehindThis {
  /* By the one count each person's record, My work and the morning read (D-04-R27-01: these said "0 answered and 0 missed" beside a
     morning that said Daniel answered 1 of 1 and his record that he had started one and missed Monday's). */
  const sum = (f: (c: TheRecordToCount['checkIns'][number]) => number) => (r.checkIns ?? []).reduce((n, c) => n + f(c), 0);
  const answered = sum((c) => c.made);
  const started = sum((c) => c.started);
  const missed = sum((c) => c.missed);
  const commitments = r.commitments ?? [];
  const commitmentsKept = commitments.filter((c) => c.status === 'DONE').length;
  const commitmentsNotKept = commitments.filter((c) => c.status === 'NOT_DONE' || c.status === 'MISSED').length;
  const commitmentsOpen = commitments.filter((c) => OPEN_COMMITMENT.has(c.status)).length;
  /* A promise called off is said so, as the board's own card and Ask say it (retest 24, D-12-R23-04), never as not kept. */
  const commitmentsCalledOff = commitments.filter((c) => c.status === 'DROPPED').length;
  const waitsOpen = (r.waits ?? []).filter((w) => w.open).length;
  const waitsCleared = (r.waits ?? []).length - waitsOpen;
  const { said, proved } = r.proof ?? { said: 0, proved: 0 };

  const says: string[] = [];
  says.push(`${a(answered, 'check-in was', 'check-ins were')} answered and ${missed} ${was(missed)} missed.${started ? ` ${a(started, 'more was', 'more were')} started and not finished yet.` : ''}`);
  if (commitments.length === 0) {
    says.push('Nobody has made a commitment on the record yet.');
  } else if (commitments.length === 1) {
    /* One commitment is said with where it stands, never as "Of it, 0 were kept" (fix plan 15, U4). */
    const where = commitmentsKept ? 'it was kept' : commitmentsNotKept ? 'it was not kept' : commitmentsCalledOff ? 'it was called off' : 'it is still open';
    says.push(`1 commitment was made, and ${where}.`);
  } else {
    const parts = [
      commitmentsKept ? `${commitmentsKept} ${was(commitmentsKept)} kept` : null,
      commitmentsNotKept ? `${commitmentsNotKept} ${was(commitmentsNotKept)} not kept` : null,
      commitmentsCalledOff ? `${commitmentsCalledOff} ${was(commitmentsCalledOff)} called off` : null,
      commitmentsOpen ? `${commitmentsOpen} ${is(commitmentsOpen)} still open` : null,
    ].filter((p): p is string => !!p);
    const joined = parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
    says.push(`${commitments.length} commitments were made.${joined ? ` ${joined.charAt(0).toUpperCase()}${joined.slice(1)}.` : ''}`);
  }
  if (waitsOpen + waitsCleared === 0) {
    says.push('Nobody has said they are waiting on anyone.');
  } else {
    says.push(`${a(waitsOpen, 'wait is', 'waits are')} still open and ${waitsCleared} ${waitsCleared === 1 ? 'has' : 'have'} been cleared.`);
  }
  says.push(theThingsWithProof(said, proved, false, '')?.says ?? 'Nothing is on the record yet.');

  return { answered, missed, started, commitmentsMade: commitments.length, commitmentsKept, commitmentsNotKept, commitmentsOpen, commitmentsCalledOff, waitsOpen, waitsCleared, lines: said, backedLines: proved, says };
}

/** Counts one check-in's account. */
export async function theCountsBehindThis(prisma: any, groundId: string): Promise<TheCountsBehindThis | null> {
  try {
    const a = await theAccountOf(prisma, groundId);
    return countTheRecord({ checkIns: a.people.map((p) => p.checkIns), commitments: a.promises, waits: a.waits, proof: { said: a.checkIn.counts.linesSaid, proved: a.checkIn.counts.linesShown } });
  } catch {
    return null;
  }
}

/**
 * The judgement as the board serves it, with the counts under it. Added only when the reader already has
 * the judgement, so the counts reach nobody the judgement does not reach (decision 141 (2)).
 */
export async function withTheCountsBehindIt<T extends { theJudgement: unknown }>(prisma: any, groundId: string, served: T): Promise<T> {
  const j = served?.theJudgement;
  if (!j || typeof j !== 'object') return served;
  const counts = await theCountsBehindThis(prisma, groundId);
  if (!counts) return served;
  return { ...served, theJudgement: { ...(j as Record<string, unknown>), theCountsBehindThis: counts } };
}
