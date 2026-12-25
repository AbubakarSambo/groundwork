import { theCheckInsWallFor, theyMayReadThisRecord, whoseRecordItIs } from '../board/who-may-read-a-record';
import { aDaySaidInFull } from '../board/a-day-said-in-full';
import { STAGE_DONE, STAGE_IN_PROGRESS, STAGE_WAITING } from '../board/an-offices-open-items';
import { targetsFor, UNLESS_SOMEBODY_SAYS } from '../board/whose-number-is-whose-business';
import { theAimsCountedNow } from '../board/an-aim-is-counted-now';
import { theAimOnAnItem, theCountThisReaderReads, type ACountFromTheItems } from '../board/an-aim-counted-from-its-items';
import { theDifferencesOf, theDifferencesPutTo } from '../alignment/the-reconciliation-runs';
import { isADocumentsOwnCheck, stillOpen, theDifferenceSaid } from '../alignment/a-statement-and-a-cash-book-are-reconciled';

/**
 * WHERE THE CHECK-IN'S WORK STANDS, FOR THE PERSON IN IT (Msingi round 7, R7-5).
 *
 * On 9 November Lerato wrote "Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today." and Groundwork answered
 * "That moves the first of the four depots onto Ledgerline." Nairobi and Nakuru had been live for a week, and the board said so. The reply
 * was written from her own words and the brief alone: the check-in's aims and items, which every board and morning reads, never reached it.
 *
 * Now the conversation is handed what the board says, read the board's way, for this reader:
 *   - each aim this reader may read (`targetsFor`, the one rule for whose number is whose), counted now from its items as the board
 *     counts it (`theAimsCountedNow`), with each person's share as this reader reads the shares (`theSharesThisReaderReads`): "Three of the
 *     four depots are said to be live (Nairobi, Nakuru and Kisumu)", "Kito holds the Nakuru depot, which is said to be live";
 *   - every other item they may read (who-may-read-a-record.ts), with where it stands in plain words, never the name of a stage, and its day;
 *   - what the check of a document they sent found that does not hold and is still open (Msingi round 7, R7-g): the week 2 sheet whose total
 *     left out the forklift line was found after the file's own reply had gone, and her check-in never raised it. It is open work of
 *     theirs like any item, so the model asks about it in its own words, as it asks what any piece still needs.
 * It is knowledge for the model, never a script: it says back what changed against what was already there, and asks what the item still needs.
 *
 * WHO READS WHAT. An item's owner is never named here: whose a piece of work is reaches the reader only through the shares, as the board
 * gives them. Where people in the check-in do not see each other, a person is handed their own items only, so a colleague's work never
 * reaches them through an item's name.
 */

interface AnItemOnRecord {
  id: string;
  name: string;
  stage: string | null;
  dueAt: Date | null;
  fields: unknown;
  ownerParticipantId: string | null;
  sourceEntryId: string | null;
}

/** The most items handed to one turn: enough for a check-in's real work, and never a whole register. */
const AT_MOST = 40;

export async function whereTheCheckInsWorkStands(
  db: any,
  checkIn: { groundId: string; participantId: string },
  runsIt: boolean,
): Promise<string> {
  const ground = await Promise.resolve(db?.ground?.findUnique?.({
    where: { id: checkIn.groundId },
    select: {
      id: true, scenario: true, initiatorId: true, organizationId: true, kindOfWork: true, workStages: true, peersVisibleToEachOther: true, whoSeesTargets: true,
      objectives: { select: { id: true, name: true, target: true, ownerParticipantId: true, isADecisionAboutAPerson: true } },
      participants: { select: { id: true, userId: true, nameGiven: true, user: { select: { firstName: true } } } },
    },
  })).catch(() => null);
  if (!ground) return '';
  const items: AnItemOnRecord[] = ((await Promise.resolve(db?.workItem?.findMany?.({
    where: { groundId: checkIn.groundId },
    select: { id: true, name: true, stage: true, dueAt: true, fields: true, ownerParticipantId: true, sourceEntryId: true },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? []) as AnItemOnRecord[];

  const reader = { participantId: checkIn.participantId, isLead: runsIt };
  const people = (ground.participants ?? []) as any[];
  const firstName = (pid: string | null) => {
    const p = people.find((x) => x.id === pid);
    return String(p?.user?.firstName ?? p?.nameGiven ?? '').trim().split(/\s+/)[0] || null;
  };

  /* THE AIMS, AS THE BOARD SERVES THEM TO THIS READER. */
  const aims = targetsFor(
    (ground.objectives ?? []) as any[],
    checkIn.participantId,
    ground.whoSeesTargets === 'EVERYBODY' ? 'everybody' : UNLESS_SOMEBODY_SAYS,
    { isLead: runsIt },
  ).shown as { id: string; name: string; target: number | null }[];
  const counted = aims.length ? await theAimsCountedNow(db, ground, aims as any[]).catch(() => new Map()) : new Map();
  /* Which ones are said done reaches this reader only where the wall lets them read their colleagues' work (theCountThisReaderReads). */
  const wall = theCheckInsWallFor(ground, reader);
  const aimLines: string[] = [];
  const counts = new Set<string>();
  for (const a of aims) {
    const c = counted.get(a.id) as unknown as ACountFromTheItems | undefined;
    if (!c || c.counts !== 'items') continue;
    counts.add(a.id);
    const read = theCountThisReaderReads(c, { runsIt, participantId: checkIn.participantId, peersSeeEachOther: wall.peersSeeEachOther }, firstName);
    aimLines.push(`- ${String(a.name ?? '').trim()}. ${read.says}${read.shares.length ? ` ${read.shares.join(' ')}` : ''}`);
  }

  /* EVERY OTHER ITEM THEY MAY READ. Whose an item is goes through the one rule every reader of an item goes through; a line since disputed is nobody's record. */
  const sources = [...new Set(items.map((i) => i.sourceEntryId).filter((x): x is string => !!x))];
  const lines: any[] = sources.length
    ? ((await Promise.resolve(db?.recordEntry?.findMany?.({ where: { id: { in: sources } }, select: { id: true, participantId: true, disputedAt: true } })).catch(() => [])) ?? [])
    : [];
  const lineOf = new Map(lines.map((l) => [String(l.id), l]));
  const itemLines = items
    .filter((i) => !counts.has(String(theAimOnAnItem(i.fields)?.objectiveId ?? '')))
    .map((i) => {
      const line = i.sourceEntryId ? lineOf.get(String(i.sourceEntryId)) : null;
      if (line?.disputedAt) return null;
      const whose = whoseRecordItIs({ saidByParticipantId: line?.participantId ?? null, ownerParticipantId: i.ownerParticipantId });
      if (!theyMayReadThisRecord(reader, { participantId: whose }, wall)) return null;
      if (!runsIt && !wall.peersSeeEachOther && whose !== checkIn.participantId) return null;
      return [
        `- ${String(i.name ?? '').replace(/\s+/g, ' ').trim()}.`,
        i.ownerParticipantId === checkIn.participantId ? 'It is theirs.' : null,
        `It is ${whereItStandsInWords(i.stage)}.`,
        i.dueAt ? `It is due ${aDaySaidInFull(new Date(i.dueAt))}.` : 'No date was given for it.',
      ].filter(Boolean).join(' ');
    })
    .filter((x): x is string => !!x)
    .slice(0, AT_MOST);

  /* WHAT A DOCUMENT THEY SENT DOES NOT HOLD, still open: put to whoever sent it and to nobody else (theDifferencesPutTo). */
  const differenceLines = theDifferencesPutTo((await theDifferencesOf(db, checkIn.groundId).catch(() => [])).filter(stillOpen), checkIn.participantId)
    .filter(isADocumentsOwnCheck)
    .map((d) => {
      const said = theDifferenceSaid(d);
      const asked = d.lastAskedAt ? ` It was put to them on ${aDaySaidInFull(new Date(d.lastAskedAt))}, and nothing since has corrected it.` : ' Nobody has asked them about it yet.';
      return `- In a document they sent, something does not hold and is still open. ${said.title} ${said.says}${asked}`;
    });

  if (!aimLines.length && !itemLines.length && !differenceLines.length) return '';
  return [
    "WHERE THIS CHECK-IN'S WORK STANDS ON RECORD, BEFORE WHAT THEY JUST SAID, as their board says it to them (where it says \"you\", it means them). Read what they say against this. When they say something moved, say back what it changes against what was already there (which piece it was, what is now done and what is left), never as if nothing had moved before. Ask what the piece still needs, such as the proof the record does not hold yet, or the correction a document they sent still needs. These are notes for you, not words to read out: never list them.",
    ...aimLines,
    ...itemLines,
    ...differenceLines,
  ].join('\n');
}

/**
 * WHERE AN ITEM STANDS, IN PLAIN WORDS (Msingi round 7, R7-9 and R7-5). The board keeps an item's stage under the names of its columns,
 * and the model, handed "where it stands: Logged", could say "Logged" back to Lerato. It is handed what the stage means instead, as somebody
 * said it: a stage is only a reading of what people said. Groundwork's own four stages (an-offices-open-items.ts and "Logged", the stage
 * an item is written down at) are said in words; any other kind's stage is already a word people use ("Quoted", "Delivered").
 */
export function whereItStandsInWords(stage: string | null | undefined): string {
  const s = String(stage ?? '').trim();
  if (!s || s === 'Logged') return 'written down, with nothing said since about it moving';
  if (s === STAGE_DONE) return 'said to be done';
  if (s === STAGE_IN_PROGRESS) return 'said to be under way';
  if (s === STAGE_WAITING) return 'said to be waiting on somebody else to act';
  return `last said to be ${s.toLowerCase()}`;
}
