/**
 * CONFIRMED BY THE PERSON WHO RECEIVED IT (week 6 of docs/weekly-plan.md).
 *
 * The prototype marks each line a lead reads with how it is known, and one of the four marks is
 * "Confirmed by the person who received it" (docs/prototype/screens/B4-reports-and-sharing/
 * one-session.txt and team-report.txt). The prototype does not say how a line gets there. Hafsah's
 * rule, 29 September 2026: a line is confirmed when the colleague who was waiting for that work says,
 * in their own check-in, that it is no longer in their way.
 *
 * The engine already keeps who waits on whom for what (GroundDependency), and the waiter's own newest
 * account is what clears a wait. So when a wait on a colleague in the same check-in goes from waiting
 * to cleared in the waiter's own check-in, the colleague's record is read for the one line that says
 * they delivered that thing, and that line is marked. Nothing else counts: not the person themselves,
 * not a departure (departure.service clears waits too), and not a wait on somebody outside the
 * check-in. At most one line per cleared wait, and a line already confirmed stays as it was.
 *
 * Understanding which line says it was delivered is the model's job; which rows it may pick from, and
 * that it picks at most one, is code's.
 */

import { theAssessmentIn, theColumnWith, everyItemIn, type TheAssessment, type AnItem } from './the-assessment';
import { theRecordChanged } from '../account/the-record-changed';

export const WHICH_LINE_WAS_DELIVERED_PROMPT = `A colleague was waiting on this person for something, and has now said, in their own check-in, that it is no longer in their way.

You are given what the colleague was waiting for, and this person's own record lines, numbered.

Say which ONE line, if any, is this person saying they delivered, sent, handed over or finished that very thing. Only a line about that same thing counts. A line that only plans it, promises it, or talks about something else does not count. If no line clearly says it was delivered, answer with no line.`;

export const WHICH_LINE_WAS_DELIVERED_SCHEMA = {
  name: 'emit_delivered_line',
  description: 'The one record line that says this person delivered what the colleague was waiting for, or none.',
  input_schema: {
    type: 'object',
    properties: {
      line: { type: ['integer', 'null'], description: 'Zero-based index of the line, or null when no line says it was delivered.' },
    },
    required: ['line'],
  },
};

export interface AWaitThatCleared {
  status: string;
  previousStatus: string | null;
  fromParticipantId: string;
  onParticipantId: string | null;
}

/**
 * Whether this change to a wait is one that can confirm somebody's line: it was waiting and is now
 * cleared, it was on a colleague in this check-in, and that colleague is not the waiter.
 */
export function aWaitThatConfirms(w: AWaitThatCleared): boolean {
  return w.status === 'CLEARED'
    && !!w.previousStatus && w.previousStatus !== 'CLEARED'
    && !!w.onParticipantId
    && w.onParticipantId !== w.fromParticipantId;
}

const NOT_A_THING = new Set(['about', 'after', 'again', 'from', 'have', 'into', 'just', 'more', 'need', 'needs', 'some', 'that', 'their', 'them', 'they', 'this', 'with', 'what', 'when', 'will', 'your', 'being', 'clarity', 'confirmation', 'decision', 'answer', 'update', 'thing', 'things', 'someone', 'something']);
const thingsIn = (t: string) => new Set((t ?? '').toLowerCase().replace(/['’]s\b/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !NOT_A_THING.has(w)));

/**
 * AND THE LINE HAS TO NAME THE SAME THING. Read on the local corpus: a wait for "clarity on Wanjiru's
 * project" was matched to "We received the letter outlining the nine to eleven-month process". The
 * model is asked which line; code checks it shares at least one real word with what was waited for.
 * A line in other words for the same thing is missed, which is the safe way to be wrong: a missed
 * confirmation leaves a line as their word, a wrong one tells a lead something nobody said.
 */
export function namesTheSameThing(what: string, line: string): boolean {
  const wanted = thingsIn(what);
  if (!wanted.size) return false;
  for (const w of thingsIn(line)) if (wanted.has(w)) return true;
  return false;
}

/** The line the model picked, if it is a real, unconfirmed, undisputed one about the same thing. */
export function theLineToConfirm<T extends { id: string; text: string; confirmedAt?: Date | null; disputedAt?: Date | null }>(
  lines: readonly T[],
  picked: number | null | undefined,
  what: string,
): T | null {
  if (!Number.isInteger(picked)) return null;
  const line = lines[picked as number];
  if (!line || line.confirmedAt || line.disputedAt) return null;
  return namesTheSameThing(what, line.text) ? line : null;
}

/** How the words of the wait and a line are put to the model. */
export function thePrompt(what: string, lines: readonly { text: string }[]): string {
  return `WHAT THE COLLEAGUE WAS WAITING FOR:\n${what}\n\nTHIS PERSON'S RECORD LINES:\n${lines.map((l, i) => `[${i}] ${l.text}`).join('\n')}`;
}

/**
 * A CONFIRMATION SETS HOW THE LINE STANDS, IN THE ONE PLACE IT IS READ (20-day run, retest 3, D-04-R3-01). Harriet confirmed Daniel's yield
 * sheet; the line was stamped confirmed, but how it stands is read from the item of his assessment (theStandingOf) and from the line's own
 * standing, and neither changed. So Ask said she had backed up two of his lines, and in the same answer that one of them "still shows as only
 * his word". Every confirmation now goes through here: the line is stamped and stands proved, and every item of that check-in's assessment
 * with the line's words is proved by her confirmation, so the board, the reports, the record writer and Ask read it confirmed from one owner.
 */
export const CONFIRMED_BY_WHO_RECEIVED_IT = 'confirmed by the person who received it';

export async function confirmTheLine(
  prisma: any,
  c: { lineId: string; byParticipantId?: string | null; on?: Date; byDocument?: { id: string; passage?: string | null; origin?: string | null } | null },
): Promise<void> {
  /*
   * OR A DOCUMENT THAT STATES IT (20-day run, retest 6, D-12-R6-01). Mercy sent the bank's account-opening letter by email; Ask and WhatsApp
   * read it as settling the account, and her lines stayed "said", so the board said no copy had been sent. A line a document backs is proved
   * here too, by the same owner, so the line, its standing and its check-in's assessment say it at once. Nobody received it, so it carries the
   * document and no confirmer.
   */
  const d = c.byDocument ?? null;
  const line = await prisma.recordEntry.update({
    where: { id: c.lineId },
    data: d
      ? { recallBased: false, anchoredDocumentId: d.id, anchoredPassage: (d.passage ?? '').slice(0, 400) || null, anchoredOrigin: d.origin ?? null, standing: 'proved' }
      : { confirmedAt: c.on ?? new Date(), confirmedByParticipantId: c.byParticipantId, standing: 'proved' },
    select: { text: true, checkInId: true, participant: { select: { groundId: true } }, checkIn: { select: { sessionNumber: true } } },
  });
  if (line?.checkInId) {
    const row = await prisma.checkIn.findUnique({ where: { id: line.checkInId }, select: { sessionReport: true } }).catch(() => null);
    const a = theAssessmentIn(row?.sessionReport);
    const copy = a ? withTheConfirmationsKept(a, [{ text: line.text, byDocument: !!d }]) : null;
    if (copy) await prisma.checkIn.update({ where: { id: line.checkInId }, data: { sessionReport: { ...(row?.sessionReport as object), ...theColumnWith(copy, row?.sessionReport) } as any } });
  }
  /*
   * A LINE PROVED IS SOMETHING NEW, SO THE REPORT AND WHAT NEEDS YOU ARE WRITTEN AGAIN (20-day run, retest 7, D-12-R6-01). Mercy's stamped
   * letter proved her line at once, and Lilian's board kept "no copy of that letter has been sent yet" and the report "cannot be treated as
   * open until Mercy Jeptoo sends the account opening letter" until a manual rebuild: nothing asked for them again. Every road to proof (a
   * document, the person who received it, a correction in Ask) comes through here, so it is said once here, on the path a figure landing
   * takes: the record changed (account/the-record-changed.ts).
   *
   * SAID, AND NOT WAITED FOR (recording 18, F2.6 and F2.8). The proof is on the line once the writes above land; what the change sets off
   * runs after. Waited for here, it was a circle: Ngozi's bills list proved her line inside the read of her lines against it, and that read
   * waited for the follower, which waits for every document read of the check-in to finish, her own included. Neither ever finished, so
   * from Monday Ask and the snapshot said what she sent "is still being read", and every later change to National Assembly queued behind
   * it. The follower still runs after the read, so What needs you is written with the line proved (R11-18).
   */
  void theRecordChanged(line?.participant?.groundId);
}

/** How a line a document backs is said to be known, on its items: the document, not a person who received it. */
export const SHOWN_BY_A_DOCUMENT = 'shown by a document they sent';

/**
 * A CONFIRMATION SURVIVES A READ AGAIN (20-day run, D-04-R3-01, follow-up). A check-in read again writes a new assessment, which marked
 * Daniel's confirmed line "said" again, and the record's writer then set the line back to "said" from it. The stamp on the line is the owner:
 * every read of the check-in proves the items with a confirmed line's words, here, as the confirmation itself does. Returns a proved copy,
 * or null when nothing needed proving.
 */
export function withTheConfirmationsKept(a: TheAssessment, confirmedLines: readonly (string | { text: string; byDocument?: boolean })[]): TheAssessment | null {
  const same = (t: unknown) => String(t ?? '').toLowerCase().replace(/[.!?\s]+$/, '').replace(/\s+/g, ' ').trim();
  const how = new Map(confirmedLines.map((l) => (typeof l === 'string' ? [same(l), false] : [same(l.text), !!l.byDocument]) as [string, boolean]));
  const copy = JSON.parse(JSON.stringify(a)) as TheAssessment;
  /* A note that the proof "did not reach the record" is what the line said before it was proved; once proved, it is not said again (D-12-R6-01). */
  /* A document proves a claim, never a request, a wait or a plan read from the same words (fix plan 13, Q2; D-12-R13-02: Mercy's request
     for the transfer form stood proved by the training register). What a person confirms they received is theirs to confirm, as before. */
  const claims = new Set<AnItem>(copy.claims ?? []);
  const items = everyItemIn(copy).filter((i) => how.has(same(i.words)) && (!how.get(same(i.words)) || claims.has(i)) && (i.proof !== 'proved' || (i as any).proofNotOnRecord));
  if (!items.length) return null;
  for (const i of items) {
    Object.assign(i, { proof: 'proved', proofIs: how.get(same(i.words)) ? SHOWN_BY_A_DOCUMENT : CONFIRMED_BY_WHO_RECEIVED_IT });
    delete (i as any).proofNotOnRecord;
  }
  return copy;
}
