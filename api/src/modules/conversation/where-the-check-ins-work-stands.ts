import { theCheckInsWallFor } from '../board/who-may-read-a-record';
import { aDaySaidInFull } from '../board/a-day-said-in-full';
import { targetsFor, UNLESS_SOMEBODY_SAYS } from '../board/whose-number-is-whose-business';
import { theTargetsNow } from '../board/where-each-thing-stands-now';
import { theAimOnAnItem, theCountThisReaderReads, type ACountFromTheItems } from '../board/an-aim-counted-from-its-items';
import { theDifferencesOf, theDifferencesPutTo } from '../alignment/the-reconciliation-runs';
import { isADocumentsOwnCheck, stillOpen, theDifferenceSaid } from '../alignment/a-statement-and-a-cash-book-are-reconciled';
import { whereItStandsInWords } from '../board/the-work-on-record';
import { theAccountOf } from '../account/the-account';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import { whatHasNoProofSaid, theFactsFilledIn, type APart } from '../account/the-facts-said';
import { peersAreNamedOn } from '../reports/peers-are-named';
import { SAID_AND_NOT_READ_YET } from './who-may-read-a-line';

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
 *   - every other item of theirs (who-may-read-a-record.ts, and isTheirs below), with where it stands in plain words, never the name of a stage, and its day;
 *   - what the record holds on each of those items, read through the one reader Ask and the report read it through (the-work-on-record.ts):
 *     its value, its dates and what is asked, and what is filed on it, the filings by the board's rule (whoever runs it reads every one,
 *     anybody else what they added). The 21 December demo run (F5.E3, F4.E1, F5.E1): the check-in was handed each item's name, stage and due
 *     day only, so it asked Tunde the value of the spare parts request, which the record held as ₦185,000,000, never asked what the boiler
 *     parts request was worth, the one with no value, and read his acknowledgement letter back as new when it was already filed;
 *   - what the check of a document they sent found that does not hold and is still open (Msingi round 7, R7-g): the week 2 sheet whose total
 *     left out the forklift line was found after the file's own reply had gone, and her check-in never raised it. It is open work of
 *     theirs like any item, so the model asks about it in its own words, as it asks what any piece still needs.
 * It is knowledge for the model, never a script: it says back what changed against what was already there, and asks what the item still needs.
 *
 * WHAT GROUNDWORK SAID AND THEY LET STAND IS HELD TOO (the 21 December demo run, F1.10 and F1.9). Tunde was read back his letter and his
 * application with their values and dates, answered "Yes, the rest is right", and was asked "What is the current status and value of each of
 * those requests?". Ngozi's opening named her three bills, and the next question was "How many bills are you following?". What they said
 * counted as held, but what Groundwork said to them and they confirmed did not, so both were asked again.
 *
 * A PERSON IS HANDED THEIR OWN WORK, AND A COLLEAGUE'S ONLY ONCE THEY SPEAK OF IT (production, 31 December 2026). Every item in the check-in was
 * handed to everybody, with the reader's own marked and nothing said of the rest. An officer who handles letters was asked about each of a
 * colleague's three duty exemptions, guessed, and agreed that all three waited for the boss, which went on record against what the colleague
 * had said a minute before. Whoever runs the check-in is still handed all of it.
 *
 * WHO READS WHAT. An item's owner is never named here: whose a piece of work is reaches the reader only through the shares, as the board
 * gives them. Where people in the check-in do not see each other, a person is handed their own items only, so a colleague's work never
 * reaches them through an item's name.
 */

/** The most items handed to one turn: enough for a check-in's real work, and never a whole register. */
const AT_MOST = 40;

export async function whereTheCheckInsWorkStands(
  db: any,
  checkIn: { groundId: string; participantId: string; id?: string | null },
  /** Whether this reader runs the check-in. Read from the check-in itself where it is not given. */
  runsItGiven?: boolean,
  /**
   * THE RECORD AS IT STOOD BEFORE WHAT THEY JUST SENT (the 21 December demo run, F1.9). A file is read into the record, and filed on its item, before
   * its own reply is written, so the reply read Tunde's letter, sent a minute before, as "already on record". Given the moment they sent it, only
   * what was on record before then is handed over: the items made since, and what was filed since, are what they just sent.
   */
  before?: Date,
  now: Date = new Date(),
): Promise<string> {
  const ground = await Promise.resolve(db?.ground?.findUnique?.({
    where: { id: checkIn.groundId },
    select: {
      id: true, scenario: true, initiatorId: true, organizationId: true, kindOfWork: true, workStages: true, peersVisibleToEachOther: true, whoSeesTargets: true,
      participants: { select: { id: true, userId: true, nameGiven: true, user: { select: { firstName: true } } } },
    },
  })).catch(() => null);
  if (!ground) return '';
  const runsIt = runsItGiven ?? ((ground.participants ?? []) as any[]).some((p) => p.id === checkIn.participantId && !!p.userId && p.userId === ground.initiatorId);
  /* The check-in's account as this reader may read it, with what they have said and no read holds yet as said since (one-source plan, step 4). */
  const account = theAccountForThisReader(await theAccountOf(db, checkIn.groundId, now), { participantId: checkIn.participantId, runsIt });
  /* The record as it stood before what they just sent: an item made since, and a file filed since, are what they just sent. */
  const sentSince = (d: Date | string | null | undefined) => !!before && !!d && new Date(d) >= before;
  /* Whoever runs it is handed every filing; anybody else only what they added, as before the account (a filing's name reaches the rest of the
     check-in on its board; whether this conversation should hand it too is a question for Hafsah, so nothing more is handed here). */
  const items = account.items.filter((i) => !sentSince(i.record?.createdAt)).map((i) => ({ ...i, files: i.files.filter((f) => !sentSince(f.on)) }));
  /* Every fact on an item, where it stands included, is said from this one cut, so a filing not handed here is never named in it either. */
  const cut = { ...account, items: items.map((i) => ({ ...i, files: i.files.filter((f) => runsIt || f.filedBy === checkIn.participantId) })) };

  const reader = { participantId: checkIn.participantId, isLead: runsIt };
  const people = (ground.participants ?? []) as any[];
  /* Who is who as this reader may name them: they are "you", the lead and colleagues by first name where the check-in names people to each other. */
  const named = runsIt || peersAreNamedOn(ground, { participantId: checkIn.participantId });
  const who = new Map(people.map((p) => [String(p.id), p.id === checkIn.participantId ? 'you' : (named || p.userId === ground.initiatorId ? firstNameOf(p) : null) ?? 'a colleague']));
  const firstName = (pid: string | null) => firstNameOf(people.find((x) => x.id === pid));

  /* THE AIMS, AS THE BOARD SERVES THEM TO THIS READER. */
  /* Of those, only the ones the account holds for them: a target their lead has not told them about is in neither. */
  const theirs = new Set(account.targets.map((t) => t.id));
  const aims = (targetsFor(
    await theTargetsNow(db, { groundId: checkIn.groundId }, { select: { id: true, name: true, target: true, count: true, ownerParticipantId: true, isADecisionAboutAPerson: true } }),
    checkIn.participantId,
    ground.whoSeesTargets === 'EVERYBODY' ? 'everybody' : UNLESS_SOMEBODY_SAYS,
    { isLead: runsIt },
  ).shown as { id: string; name: string; target: number | null; fromTheDeals?: unknown }[]).filter((a) => runsIt || theirs.has(a.id));
  const counted = new Map(aims.filter((a) => a.fromTheDeals).map((a) => [a.id, a.fromTheDeals]));
  /* Which ones are said done reaches this reader only where the wall lets them read their colleagues' work (theCountThisReaderReads). */
  const wall = theCheckInsWallFor(ground, reader);
  const aimLines: string[] = [];
  const counts = new Set<string>();
  for (const a of aims) {
    const c = counted.get(a.id) as unknown as ACountFromTheItems | undefined;
    if (!c || c.counts !== 'items') continue;
    counts.add(a.id);
    const read = theCountThisReaderReads(c, { runsIt, participantId: checkIn.participantId, peersSeeEachOther: wall.peersSeeEachOther }, firstName);
    aimLines.push([`- ${String(a.name ?? '').trim()}.`, read.says, ...read.shares].filter(Boolean).join(' '));
  }

  /* EVERY OTHER ITEM THAT IS THEIRS, or that they have spoken of in this conversation, each fact said by the one renderer from the account cut for them: where it stands and on whose word, its
     due day, what the record holds on it, what is filed on it, its waits, and what was said of it since, this conversation included. */
  const me = checkIn.participantId;
  const isTheirs = (i: (typeof items)[number]) => runsIt || !i.ownerParticipantId || i.ownerParticipantId === me
    || i.waits.some((w) => w.open && w.onParticipantId === me) || (!!checkIn.id && i.saidSince.some((l) => l.checkInId === checkIn.id));
  const shown = items
    .filter(isTheirs)
    .filter((i) => !counts.has(String(theAimOnAnItem(i.record?.fields)?.objectiveId ?? '')))
    .slice(0, AT_MOST);
  const itemLines = shown
    .map((i) => {
      const theirs: APart[] = i.ownerParticipantId === checkIn.participantId ? [{ text: 'It is theirs. ' }] : [];
      const parts: APart[] = [
        { text: '- ' }, { fact: 'name', ref: i.id }, { text: '. ' }, ...theirs,
        { text: 'It is ' }, { fact: 'stands', ref: i.id }, { text: '. ' }, { fact: 'due', ref: i.id }, { text: '. ' },
        ...i.details.flatMap((d): APart[] => [{ text: `The record holds ${d.label}, ` }, { fact: 'detail', ref: i.id, label: d.label }, { text: '. ' }]),
        ...i.waits.flatMap((w): APart[] => [{ fact: 'wait', ref: w.id }, { text: '. ' }]),
      ];
      /* That nothing at all is filed is said once, after them all; a participant is told when nothing of theirs is, beside somebody else's. */
      const mine = cut.items.find((x) => x.id === i.id)!.files;
      const filed = mine.length ? theFactsFilledIn(filedOn({ id: i.id, files: mine }), cut, who) : i.files.length ? 'Nothing they sent is filed on it.' : '';
      const since = i.saidSince.map((l) => `Said since${l.type === SAID_AND_NOT_READ_YET && l.checkInId === checkIn.id ? ', in this conversation' : ''}: "${String(l.text).replace(/\s+/g, ' ').trim()}"`);
      return [theFactsFilledIn(parts, cut, who).trim(), filed.trim(), ...since].filter(Boolean).join(' ');
    })
    .filter((x) => !!x);
  const noProof = whatHasNoProofSaid(shown);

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
    "WHERE THIS CHECK-IN'S WORK STANDS, as their board says it to them, with what they have said since, this conversation included (where it says \"you\", it means them). Read what they say against this. When they say something moved, say back what it changes against what was already there (which piece it was, what is now done and what is left), never as if nothing had moved before. Ask what the piece still needs, such as a value or a date neither the record nor this conversation holds, the proof it does not hold yet, or the correction a document they sent still needs; never ask for something the record holds (a count of the work your opening listed is one). These are notes for you, not words to read out: never list them.",
    ...aimLines,
    ...itemLines,
    ...(noProof ? [`- ${noProof}.`] : []),
    ...differenceLines,
  ].join('\n');
}

/* Where an item stands, in plain words: the one wording, read by Ask and the report on request too (board/the-work-on-record.ts). */
export { whereItStandsInWords };

const firstNameOf = (p: any): string | null => String(p?.user?.firstName ?? p?.nameGiven ?? '').trim().split(/\s+/)[0] || null;

/* What is filed on an item, by its one name, and what it shows where this reader may read that. */
const filedOn = (i: { id: string; files: { shows: string | null }[] }): APart[] => [
  { text: 'Filed on it: ' }, { fact: 'files', ref: i.id }, { text: '. ' },
  ...(i.files.some((f) => f.shows) ? [{ fact: 'files', ref: i.id, label: 'shows' } as APart, { text: ' ' }] : []),
];
