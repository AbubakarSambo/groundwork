import { theDayItEnded } from '../conversation/what-happened-to-what-they-said';
import { theDayOfAWait } from '../grounds/when-a-wait-began';
import { theAccountOf } from '../account/the-account';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import { whatTheyReportedBesideTheTarget } from './what-people-said-against-a-target';
import { isAnAccountGiven } from '../grounds/an-answer-includes-a-refusal';
import { theRoundOn } from '../grounds/this-sessions-count';
import { theAnswersStillBeingRead } from '../conversation/the-read-is-owed';
import { Prisma } from '@prisma/client';
import { howATargetStands, isALimit } from './how-a-target-stands';
import { A_CHECK_IN_OF_THEIRS } from '../grounds/the-sessions-done';
import { theCheckInsWhoseReportIsReady } from '../conversation/where-a-sessions-report-stands';
import { theCheckInsSaid } from './a-day-they-checked-in';
import { theQuietHoursNow } from '../../common/the-clock';
import { theirWordsAsSaid, theWordsAlone, mayBeQuoted } from '../conversation/their-words-as-said';
import { theOrganisationsZone } from '../../common/the-organisations-own-day';
import { aWaitSomebodyElseChases } from './a-wait-somebody-else-chases';
import { notABlockerTheyRaised } from './not-a-blocker-they-raised';
import { saidWhatTheyTried } from '../grounds/a-wait-is-the-speakers-account';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { theReferencesTemplateFor } from '../grounds/the-references-template';
import { theDayTheyMeant } from '../grounds/when-a-handoff-is-due';
import { whenItWasFor } from '../grounds/a-day-said-is-read-on-the-day-it-was-said';
import { asAnAction } from '../grounds/a-promise-as-an-action';
import { targetsFor } from './whose-number-is-whose-business';
import { theUnitsOf } from './a-sales-aim-is-counted-from-the-deals';
import { peersAreNamedOn, theReaderBySignIn } from '../reports/peers-are-named';
import { isASalesKind, oneOfTheKinds, RECORDS_FOR_EACH_KIND, type AServedRecord } from './the-kind-of-work';
import { plainNameOf } from '../patterns/plain-pattern-names';
import { THE_SEVEN_BEHAVIOURS, theBehaviour, type ABehaviourKey } from '../patterns/the-seven-behaviours';
import { thePersonJudgementsAreOn, NOT_SHOWN_IN_THIS_ORGANISATION } from '../organisation/person-judgements';
import { readThePersonsRecord, readTheirOtherRecords } from './the-persons-record-store';
import { theReader, THE_LEAD } from '../conversation/who-may-read-a-line';
import { theRecordInWords, acrossTheirCheckIns, type TheRecordInWords } from './the-persons-record-in-words';
import { thePraiseFromYourLead } from './the-praise-from-your-lead';
import { theTargetsNow } from './where-each-thing-stands-now';
import { thePromisesOf, thePromisesCounted } from '../grounds/the-promises-counted-once';
import { theDirectReportsOf } from '../suites/who-may-decide';
import { theCheckInsCounted } from './a-day-they-checked-in';
import { aRoundIsCounted, whenACheckInBegan } from '../grounds/a-round-that-could-be-answered';
import { whenTheseOrganisationsPaused } from '../billing/the-trial-grace';
import { theFactsOnRecord, type AFact } from '../conversation/the-facts-on-record';
import { aWaitIsStillWaitedFor } from '../account/a-wait-is-open';

/**
 * MY WORK, AS EACH READER IS SERVED IT (Release 1B, pull request 3 of 3; Hafsah's references-and-my-work.md of 17 October 2026,
 * "2. My work", and her brief of 18 October: "My work is rebuilt with the seven behaviours" and "One template for every scenario
 * on each of the three tabs. Only the words and data change, taken from the scenario's template"). The wording is the B7
 * pictures' (docs/prototype/screens/B7-my-work/*.txt), except where a picture joins two pieces with a colon or a dot.
 *
 * ONE PAGE FOR EACH PERSON IN EACH CHECK-IN, IN THIS ORDER, FOR EVERY SCENARIO: their name and three numbers, their focus this
 * week, To do, What you achieved, How you're performing (the seven behaviours, always in the library's order), Coaching, Your
 * check-ins and Your reports, and their items. Only the words and the data change, from the kind of work's template (what an
 * item is called, and what its last stage is).
 *
 * WHO READS WHOSE, DECIDED HERE AND NOWHERE ELSE (the privacy rules are kept in the payload, never on the screen):
 *  - a person in the check-in reads their own page and nobody else's. Asking for anybody else's is refused here, before any of
 *    that person's record is read, so a team member never receives another person's behaviours, coaching or work.
 *  - the lead (the person who runs it) reads any person's page, as a manager would in a normal staff assessment (CLAUDE.md):
 *    what happened, with numbers, and the library's lines. Never a score or a label on the person; each verdict is about one
 *    behaviour and says what happened and what would change it. She never reads the person's own reports (private, always):
 *    that section is not in her payload, only the sentence saying they are the person's own.
 *  - anybody else (an admin who does not run it, somebody outside it) is refused.
 * Only this check-in is read. Nothing here adds up a person's load across check-ins.
 *
 * THE LEAD'S NOTE FOR ONE PERSON. The spec puts "the lead's note for this person (from People)" under Coaching on the person's
 * own page, and References and resources says People is never shown to the person. A privacy rule changes only on Hafsah's word,
 * so the note reaches the lead's view of the page alone, and `THE_LEADS_NOTE_SHOWS_ON_THEIR_OWN_MY_WORK` (off) holds it back
 * from the person until she says yes (docs/release-questions.md).
 *
 * NOTHING INVENTED. Every number is counted from the record: the board's own rows as this reader is served them, the person's
 * commitments, the handoffs, the credit colleagues gave them in their own check-ins, their check-ins, and their patterns as the
 * pattern rules serve them. Where the record is thin a behaviour reads "Not enough yet", never a guess.
 *
 * THIS ONLY READS. Opening it writes nothing of its own. With Release 1B's switch off it serves `{ on: false }`, and My work reads
 * exactly as it did.
 */

/** Off until Hafsah says yes: the lead's People note for a person reaches that person's own My work. */
export const THE_LEADS_NOTE_SHOWS_ON_THEIR_OWN_MY_WORK = false;

export type AVerdict = 'Strength' | 'Needs work' | 'Not enough yet';

export interface ABehaviourRead {
  key: ABehaviourKey;
  name: string;
  verdict: AVerdict;
  /** What happened, with numbers. */
  happened: string;
  /** What it means, from the library. Null for Not enough yet. */
  means: string | null;
  /** How to improve, from the library, for Needs work only. */
  toImprove: string | null;
  /** What it is based on. Null for Not enough yet. */
  basedOn: string | null;
}

export interface ACoachingLine { text: string; from: string }

export interface MyWorkServed {
  on: true;
  /**
   * False where the organisation's switch keeps judgements of a person off (organisation/person-judgements.ts): no behaviours, no focus,
   * no coaching about the person, no strengths, and no on-time or specific counts are in the payload. Absent everywhere else.
   */
  judgements?: false;
  /** 'self': the person reads their own page. 'lead': the lead reads one person's page. */
  view: 'self' | 'lead';
  checkInName: string;
  person: { participantId: string; name: string; firstName: string };
  /** The people whose page the lead may open, herself included where she takes part. The lead's payload only. */
  people?: { participantId: string; name: string }[];
  heading: string;
  topLine: string;
  numbers: { value: string; label: string }[];
  focus: { line: string; why: string } | null;
  /** What is open for them, to-dos and blockers alike, in one sentence. Not a judgement, so served whether judgements are on or off. */
  open: string;
  /** How many of their check-ins they answered, a line of its own: a check-in answered is not work done. Null while none was due. */
  answered: string | null;
  /** What they last reported of their target, in their words, while it is not the count (the board's sentence). Null when there is nothing. */
  reported: string | null;
  toDo: {
    othersNeed: { id: string; text: string; when: string }[];
    own: { id: string; text: string; when: string | null; done: boolean; late: boolean; whose: string | null }[];
    emptySays: string;
  };
  achieved: { items: { text: string; proof: string }[]; note: string; emptySays: string };
  performing: { note: string; behaviours: ABehaviourRead[]; libraryNote: string };
  coaching: { better: ACoachingLine[]; keep: string[]; betterEmpty: string; keepEmpty: string };
  checkIns: { due: number; done: number; onTime: number; specific: number; specificOf: number; heading: string; emptySays: string | null };
  reports: { heading: string; items: { checkInId: string; when: string; line: string }[]; emptySays: string; private?: boolean } ;
  items: {
    heading: string;
    note: string;
    itemWord: string;
    rows: { id: string; name: string; stage: string | null; next: string; nextBooked: boolean; proof: string; proven: boolean }[];
    emptySays: string;
  };
  /**
   * THE PERSON'S RECORD AND THE COACHING GROUNDWORK GAVE THEM (Groundwork does the managing, part 1), as last built from the record
   * (the-persons-record-store.ts), in plain words with its evidence. Only where the direct morning and judgements of a person are both
   * on; absent everywhere else, so the page reads as before. `acrossYourCheckIns` is in the person's own payload alone.
   */
  record?: TheRecordInWords & { acrossYourCheckIns?: { heading: string; lines: string[] } };
}

export type MyWork = { on: false } | MyWorkServed;

/* ------------------------------------------------------------------------------------------------ the record, plain */

export interface ACheckInRow {
  id: string;
  sessionNumber: number;
  status: string;
  availableFrom?: Date | string | null;
  createdAt?: Date | string | null;
  completedAt?: Date | string | null;
  specificityLevel?: string | null;
  specificityDimensions?: unknown;
  closedReason?: string | null;
  /** How many answers of theirs it holds, and when the first came, where read (a-day-they-checked-in.ts). */
  answers?: number | null;
  firstAnsweredAt?: Date | string | null;
}

export interface ACommitmentRow {
  id: string;
  text: string;
  /** What is shown: the clear action where there is one, else their words as an action (onePromiseOneState). */
  shown?: string;
  whenSaid?: string | null;
  status?: string | null;
  explicit?: boolean | null;
  settledAt?: Date | string | null;
  createdAt?: Date | string | null;
}

export interface AHandoffRow {
  id: string;
  fromParticipantId: string;
  onParticipantId: string | null;
  what: string;
  status: string;
  triedSaid?: string | null;
  dueSaid?: string | null;
  createdAt: Date | string;
  /** Who is waiting, as this reader may name them, or null. */
  fromName?: string | null;
}

export interface TheRecordForOnePerson {
  /** False where the organisation keeps judgements of a person off. Absent or true: as before. */
  judgements?: boolean;
  reader: 'self' | 'lead';
  person: { participantId: string; name: string; firstName: string };
  leadFirst: string;
  /**
   * True where the person whose page it is runs the check-in and reads it as their own (Grace on "Grace’s work"). She is "you"
   * on it: "Grace sees this page too" and "Grace’s coaching for the team" were said to Grace about Grace (night run, 20 October).
   */
  readerRunsIt?: boolean;
  kindOfWork: string | null;
  /** The board's rows this reader is served, owned by this person. */
  items: (AServedRecord & { evidence?: { readAs: string; countsAsProof: boolean }[] })[];
  /** The check-ins of theirs Groundwork is still reading, by id: from the read's one owner (theAnswersStillBeingRead), never from a missing grade. */
  beingRead: ReadonlySet<string>;
  commitments: ACommitmentRow[];
  /** Open handoffs where somebody waits on this person. */
  waitsOnThem: AHandoffRow[];
  /** Every handoff this person raised. */
  raised: AHandoffRow[];
  /**
   * What colleagues in this check-in chase or promise themselves: their own waits and promises, read only to tell which of this
   * person's waits are somebody else's to chase (a-wait-somebody-else-chases). Never shown.
   */
  othersChase?: string[];
  /** Colleagues who credited this person in their own check-ins, one entry per check-in, named where this reader may. */
  credits: { fromName: string | null; checkInId: string | null }[];
  checkIns: ACheckInRow[];
  /** The person's own first line in each finished check-in. Read for the person alone. */
  ownLines: { checkInId: string; text: string; saidWordForWord?: boolean }[];
  /**
   * Her own reports from check-ins the sessions count leaves out (the set-up, or one of hers that was optional), once written: the report
   * the chat promises is in My work (D-191). For the person alone.
   */
  moreReports?: { checkInId: string; completedAt: Date | string | null; sessionNumber: number; isSetup: boolean }[];
  /** How many of their check-ins Your check-ins lists under it (their transcript), optional ones included (D-325W). */
  listed?: number;
  /** Their finished check-ins whose own report is ready, by the one state (theCheckInsWhoseReportIsReady); absent lists every one (D-255A). */
  reportReady?: Set<string>;
  /** The person's patterns as the pattern rules serve them to this reader. */
  patterns: { heading: string; kind: string; oneStep?: string | null; yours?: boolean }[];
  teamCoaching: string[];
  /** The lead's "help them with" line for this person: only where this reader may read it. */
  helpWith: string | null;
  /** With the deals' own count where the deals count it (an-aim-is-counted-now.ts): what the sold tile says too. */
  target: { count: number; target: number; direction?: string | null; reported?: boolean; saidBeside?: string | null; fromTheDeals?: { count: number; proven: number; shown: number; deposit: number; thing: string } } | null;
  now: Date;
  timeZone: string;
  /** Everybody's names in this check-in, to tell a wait on people here. */
  namesHere?: string[][];
  /** The person whose page it is runs the check-in. */
  personRunsIt?: boolean;
}

const DAY = 86_400_000;
const firstOf = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] || '';
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/* The head noun takes the plural: "piece of work" is "pieces of work", never "piece of works" (day 1 retest 4, D-107). */
const pluralOf = (word: string) => {
  const [head, ...rest] = word.split(' of ');
  return [/[^aeiou]y$/.test(head) ? `${head.slice(0, -1)}ies` : `${head}s`, ...rest].join(' of ');
};
const cap = (s: string) => (s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}` : s);
const stop = (s: string) => (/[.!?”]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

function aDay(d: Date | string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone }).format(new Date(d));
}
function aDayWithItsName(d: Date | string, timeZone: string, now: Date): string {
  const sameDay = aDay(d, timeZone) === aDay(now, timeZone);
  if (sameDay) return 'Today';
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone }).format(new Date(d));
}

/** What the kind of work calls an item, and what its last stage says about a finished one. */
export function theWordsForTheWork(kindOfWork: string | null) {
  const template = theReferencesTemplateFor(kindOfWork);
  const kind = oneOfTheKinds(kindOfWork);
  const sales = !!kind && isASalesKind(kind);
  const stages = template.stages;
  const lastStage = stages.length ? stages[stages.length - 1] : null;
  /* "sold" for a sales team; otherwise the last stage itself ("deployed", "repaid", "completed"), or "done". */
  const doneWord = sales ? 'sold' : (lastStage ? lastStage.toLowerCase() : 'done');
  const keepsItems = !!kind && RECORDS_FOR_EACH_KIND[kind].some((s) => s.itemKinds.length > 0);
  return { itemWord: template.itemWord, itemsWord: pluralOf(template.itemWord), sales, lastStage, doneWord, keepsItems };
}

const isFinished = (r: AServedRecord, lastStage: string | null) =>
  !r.lost && (r.group === 'won' || (!!lastStage && String(r.stage ?? '').toLowerCase() === lastStage.toLowerCase()));

function theProofOf(r: TheRecordForOnePerson['items'][number]): { proven: boolean; says: string } {
  /* A deposit only is sold, and not paid with proof: "Deposit paid, KES 15,000 of KES 30,000." (final real-model check, item 10). */
  /* Backed, by a payment: but never said as paid (the page's numbers say it apart). */
  const deposit = (r as any).deposit as { says?: string } | undefined;
  if (deposit?.says && !r.signedOrder) return { proven: true, says: deposit.says.replace(/\.$/, '') };
  const proof = (r.evidence ?? []).find((e) => e.countsAsProof);
  if (proof) return { proven: true, says: proof.readAs };
  if (r.signedOrder) return { proven: true, says: 'A signed order' };
  if (r.paymentRecord) return { proven: true, says: 'A payment record' };
  if (r.mark === 'proven' || r.mark === 'confirmed') return { proven: true, says: r.mark === 'confirmed' ? 'Confirmed by a colleague' : 'Proof added' };
  const any = (r.evidence ?? [])[0];
  if (any) return { proven: false, says: any.readAs };
  return { proven: false, says: 'None yet' };
}

/* What the record says when a customer cannot buy now (the person's record reads it the same way). */
const CANNOT_BUY_NOW = /\b(?:no budget|can['’]?t afford|cannot afford|not affordable|until (?:january|february|march|april|may|june|july|august|september|october|november|december|next (?:year|month|quarter))|next year|said no|not interested)\b/i;

/**
 * Whether it has a next step with a day: the step the list under it shows ("Nothing booked" where there is none), with its due day or a
 * day in its words. A due day with no step is not a step booked (fix round 25, cause G: D-03-R25-02; Moses read "Every open milestone you
 * have has a next step and a day" above two milestones that said "Nothing booked").
 */
function hasANextStepWithADay(r: AServedRecord, now: Date): boolean {
  const words = String(r.nextStep ?? r.next ?? '').trim();
  return !!words && (!!r.due || !!theDayTheyMeant(words, now));
}

/** A check-in that was due by now, which the person was asked to answer. */
function wasDue(c: ACheckInRow, now: Date): boolean {
  if (isAnAccountGiven(c)) return true;
  const opened = c.availableFrom ?? c.createdAt ?? null;
  /* Open for more than a day and not done: it was due, and it was missed. One opened today is not counted yet. */
  return !!opened && new Date(opened).getTime() + DAY <= now.getTime();
}


const NOT_ENOUGH = 'Not enough check-ins show this yet.';

/* ------------------------------------------------------------------------------------------------ the page, pure */

export function myWorkFrom(r: TheRecordForOnePerson, checkInName: string): Omit<MyWorkServed, 'people'> {
  const self = r.reader === 'self';
  const first = r.person.firstName || 'This person';
  const leadFirst = r.leadFirst || 'the person who runs it';
  /* The lead on her own page: nobody else to name, and her own coaching is "your" coaching. */
  const herOwn = self && r.readerRunsIt === true;
  const theLeads = herOwn ? 'Your' : `${leadFirst}’s`;
  /** "you"/"your" to the person, the person's name to the lead. */
  const You = self ? 'You' : first;
  const your = self ? 'your' : `${first}’s`;
  const Your = self ? 'Your' : `${first}’s`;
  const words = theWordsForTheWork(r.kindOfWork);

  /* ------------------------------------------------------------------ what the record holds, counted once */
  const items = r.items.filter((i) => !i.lost);
  const finished = items.filter((i) => isFinished(i, words.lastStage));
  const open = items.filter((i) => !isFinished(i, words.lastStage));
  const proven = finished.filter((i) => theProofOf(i).proven);
  /* The one count of promises (grounds/the-promises-counted-once.ts): what the You page and the self-review say too. */
  const promisesCounted = thePromisesCounted(r.commitments.map((c) => ({ status: String(c.status ?? ''), explicit: c.explicit })));
  const settledN = promisesCounted.kept + promisesCounted.notDone;
  const keptN = promisesCounted.kept;
  /*
   * The account's one count, as the person's record counts it (a-day-they-checked-in.ts theCheckInsCounted; fix round 27, AA): a quiet
   * session on a day they answered another is left out, and on time is answered before the next one opened (Hafsah, 25 December 2026).
   */
  const counted = theCheckInsCounted(r.checkIns as any[], {
    now: r.now, zone: r.timeZone, due: (c) => wasDue(c as ACheckInRow, r.now), beingRead: r.beingRead,
  });
  const rowOf = new Map(r.checkIns.map((c) => [c.id, c]));
  const asRow = (x: (typeof counted)[number]): ACheckInRow => ({ ...(rowOf.get(x.checkInId ?? '') ?? { id: x.checkInId ?? '', sessionNumber: x.sessionNumber ?? 0, status: 'NOT_STARTED' }), status: x.done ? 'COMPLETED' : 'NOT_STARTED' });
  const due = counted.map(asRow);
  const done = counted.filter((x) => x.done).map(asRow);
  const onTime = counted.filter((x) => x.onTime);
  /*
   * SPECIFIC BY THE BOARD'S OWN RULE (engine test, Drop Access). Kevin gave the M-Pesa code QJK4TL2MX9, "Jane wants 6 units, so I sent
   * a quote for 30k", names, days and amounts, and his My work said "0 of 6 were specific", while the board read the same rounds as
   * checkable. A check-in is specific where its own read says so, or where at least one thing in it could be checked (aCheckInWasSpecific).
   * Out of the finished check-ins whose read is in: while a check-in is not read yet nothing is said of it, never "Specific 0 of 1" or
   * "Most of this is general" before anybody has read it (D-302A).
   */
  const readYet = counted.filter((x) => x.done && !x.notReadYet);
  /* Counted as specific only once read, so the count is never more than those read (a-day-they-checked-in.ts aCheckInWasSpecific). */
  const specific = readYet.filter((x) => x.specific);
  /* Not a blocker of theirs to have tried on: a wait a colleague here is chasing or has promised (a-wait-somebody-else-chases). */
  /* Nor a customer's own budget or approval, asking for a view, or waiting for a check-in (final check, item 2). */
  const raised = (r.raised.filter((d) => d.onParticipantId !== r.person.participantId && !aWaitSomebodyElseChases(String((d as any).what ?? ''), r.othersChase ?? []) && !notABlockerTheyRaised(d as any, { sales: words.sales, namesHere: r.namesHere, theLeadOnHerTeam: r.personRunsIt })) as any[]) as AHandoffRow[];
  /* What they said they tried: Peter's "I haven't done anything about that yet" is not something tried (Drop Access, second night run). */
  const tried = raised.filter((d) => saidWhatTheyTried(d.triedSaid));
  const cleared = raised.filter((d) => !aWaitIsStillWaitedFor(d));
  const creditors = [...new Set(r.credits.map((c) => c.fromName ?? 'A colleague'))];
  const creditCheckIns = new Set(r.credits.map((c, i) => c.checkInId ?? `credit-${i}`)).size;
  const attention = r.patterns.filter((p) => p.kind === 'attention');
  const RIGHT_THINGS = new Set(['K4', 'K5', 'B6'].map((c) => plainNameOf(c)?.name).filter(Boolean) as string[]);
  const offPlan = attention.filter((p) => RIGHT_THINGS.has(p.heading));
  const MAKES_OTHERS_FASTER = plainNameOf('M2')?.name;
  const quietButChased = open.filter((i) => {
    if (!i.notAnsweringSince) return false;
    const quietDays = (r.now.getTime() - new Date(i.notAnsweringSince).getTime()) / DAY;
    const since = (i.contactHistory ?? []).filter((c) => String(c.on) > String(i.notAnsweringSince)).length;
    return quietDays >= 14 && since >= 2;
  });

  /* ------------------------------------------------------------------ the seven behaviours, in the library's order */
  const read = (key: ABehaviourKey, verdict: AVerdict, happened: string, basedOn: string | null): ABehaviourRead => {
    const b = theBehaviour(key);
    if (verdict === 'Not enough yet') return { key, name: b.name, verdict, happened: NOT_ENOUGH, means: null, toImprove: null, basedOn: null };
    return { key, name: b.name, verdict, happened, means: verdict === 'Strength' ? b.strength : b.needsWork, toImprove: verdict === 'Needs work' ? b.toImprove : null, basedOn };
  };
  const behaviours: ABehaviourRead[] = THE_SEVEN_BEHAVIOURS.map((b): ABehaviourRead => {
    switch (b.key) {
      case 'keeping-promises': {
        if (settledN < 3) return read(b.key, 'Not enough yet', '', null);
        const strong = keptN / settledN >= 0.75;
        return read(b.key, strong ? 'Strength' : 'Needs work', `${You} kept ${keptN} of ${settledN} promises.`, `${Your} check-ins`);
      }
      case 'planning-ahead': {
        /* A deal the record says cannot buy now ("no budget this year", "until January") has nothing to book yet: not counted here. */
        /* Off a sales team, a record the check-in holds neither a day nor a step for ("have them back", "what is due in court", read from a sentence)
           says nothing about planning: only the ones with a day or a step are read (rebuild of the final check: Aisha and Brian on the litigation daily). */
        const toPlan = open.filter((i) => !CANNOT_BUY_NOW.test(String(((i as any).fields ?? {})['Budget stated'] ?? '')))
          .filter((i) => words.sales || !!i.due || !!String(i.nextStep ?? i.next ?? '').trim());
        if (!words.keepsItems || toPlan.length < 2) return read(b.key, 'Not enough yet', '', null);
        const without = toPlan.filter((i) => !hasANextStepWithADay(i, r.now)).length;
        const strong = without === 0 || (without === 1 && toPlan.length >= 5);
        const happened = without === 0
          ? `Every open ${words.itemWord} ${self ? 'you have' : `${first} has`} has a next step and a day.`
          : `${without} of ${your} ${toPlan.length} open ${words.itemsWord} ${without === 1 ? 'has' : 'have'} no next step with a day.`;
        return read(b.key, strong ? 'Strength' : 'Needs work', happened, `${Your} ${words.itemsWord} today`);
      }
      case 'handling-blockers': {
        /*
         * A STRENGTH WHERE THEY SAID WHAT THEY TRIED, NEVER "NEEDS WORK" FOR SAYING NOTHING (Msingi round 8, R8-6). Imani, waiting on a
         * colleague's count file, read that she raised blockers without trying anything. Layer 2, the one owner of what is said about how a
         * person works, counts what they said they had tried as ownership and never counts silence against them; this reads it the same way.
         */
        if (raised.length < 2 || tried.length / raised.length < 0.5) return read(b.key, 'Not enough yet', '', null);
        const days = raised.map((d) => new Date(d.createdAt).getTime()).sort((a, b2) => a - b2);
        const from = aDay(new Date(days[0]), r.timeZone);
        const to = aDay(new Date(days[days.length - 1]), r.timeZone);
        const sameMonth = from.split(' ')[1] === to.split(' ')[1];
        const span = from === to ? `raised on ${from}` : `raised between ${sameMonth ? from.split(' ')[0] : from} and ${to}`;
        const happened = `${You} raised ${plural(raised.length, 'blocker')} and said what ${self ? 'you' : first} had tried on ${tried.length === raised.length ? 'all of them' : `${tried.length} of them`}.${cleared.length ? ` ${cleared.length} of them ${cleared.length === 1 ? 'is' : 'are'} cleared now.` : ''}`;
        return read(b.key, 'Strength', happened, `${plural(raised.length, 'blocker')} ${span}`);
      }
      case 'working-on-the-right-things': {
        if (quietButChased.length) {
          const names = quietButChased.map((i) => i.name);
          const one = quietButChased[0];
          const happened = quietButChased.length === 1
            ? `${one.name} has not answered since ${aDay(one.notAnsweringSince!, r.timeZone)}, and ${self ? 'you are' : `${first} is`} still following it up.`
            : `${quietButChased.length} of ${your} open ${words.itemsWord} have not answered for two weeks or more, and ${self ? 'you are' : `${first} is`} still following them up. They are ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`;
          return read(b.key, 'Needs work', happened, `${Your} check-ins about ${quietButChased.length === 1 ? one.name : `these ${words.itemsWord}`}`);
        }
        if (offPlan.length) return read(b.key, 'Needs work', stop(offPlan[0].heading), `${Your} last ${plural(done.length, 'check-in')}`);
        return read(b.key, 'Not enough yet', '', null);
      }
      case 'backing-claims-with-proof': {
        if (!words.keepsItems || finished.length < 2) return read(b.key, 'Not enough yet', '', null);
        const strong = proven.length / finished.length >= 0.75;
        const what = words.sales ? 'sales' : `${words.doneWord} ${words.itemsWord}`;
        const happened = proven.length === finished.length
          ? `Every one of ${your} ${finished.length} ${what} has proof.`
          : `${proven.length} of ${your} ${finished.length} ${what} have proof.`;
        return read(b.key, strong ? 'Strength' : 'Needs work', happened, `${Your} ${words.itemsWord}`);
      }
      case 'helping-your-team': {
        if (creditors.length) {
          const who = creditors.length === 1 ? creditors[0] : `${creditors.slice(0, -1).join(', ')} and ${creditors[creditors.length - 1]}`;
          return read(b.key, 'Strength', `${who} mentioned ${your} help in ${plural(creditCheckIns, 'check-in')}.`, creditors.length === 1 && creditors[0] !== 'A colleague' ? `${creditors[0]}’s check-ins` : 'Their check-ins');
        }
        const faster = r.patterns.find((p) => p.kind === 'good' && p.heading === MAKES_OTHERS_FASTER);
        if (faster) return read(b.key, 'Strength', stop(faster.heading), `${Your} check-ins`);
        return read(b.key, 'Not enough yet', '', null);
      }
      case 'check-in-quality': {
        if (due.length < 3) return read(b.key, 'Not enough yet', '', null);
        /* Needs work by the same bar their record is coached on: at least two that fell short, missed, late or vague (final check, item 3).
           One missed check-in in four is not "Needs work" here while their record does not coach on it. */
        const fellShort = due.length - counted.filter((x) => x.done && x.onTime && x.specific).length;
        const strong = fellShort < 2 || (done.length / due.length >= 0.8 && onTime.length / due.length >= 0.7 && (done.length ? specific.length / done.length : 0) >= 0.7);
        const happened = theCheckInsSaid(You, { done: done.length, due: due.length, onTime: onTime.length, specific: specific.length, notReadYet: counted.filter((x) => x.notReadYet).length, beingRead: counted.filter((x) => x.beingRead).length, started: counted.filter((x) => x.started).length });
        return read(b.key, strong ? 'Strength' : 'Needs work', happened, plural(due.length, 'check-in'));
      }
    }
  });

  /* ------------------------------------------------------------------ the top: three numbers, and the focus */
  const numbers: { value: string; label: string }[] = [];
  /*
   * THE NUMBERS AGREE WITH EACH OTHER, AND NONE SAYS MORE THAN THE TARGET HOLDS (night run 2, 20 October). Kevin's page read "3, sold, 2 with
   * proof" beside "49 of 30, your target": the first counted his deals and the second his units, and "49 of 30" read as 49 out of 30. Where
   * the target counts units and his sold deals' units are exactly the target's count, the first number counts the same units (49 sold,
   * 46 with proof, as his share says it); a target passed says by how much, beside the target itself.
   */
  const unitsIn = (xs: typeof items): number | null => {
    let n = 0;
    for (const i of xs) { const u = theUnitsOf((i as any).fields ?? null); if (u === null) return null; n += u; }
    return n;
  };
  const soldUnits = words.sales && r.target ? unitsIn(finished) : null;
  const inUnits = soldUnits !== null && soldUnits > 0 && soldUnits === r.target?.count && soldUnits !== finished.length;
  /* Sold on a deposit is said apart from paid, never as "with proof" of payment (final real-model check, item 10: "46 with proof"). */
  const onADeposit = proven.filter((i) => !!(i as any).deposit && !i.signedOrder);
  const paidInFull = proven.filter((i) => !onADeposit.includes(i));
  const fromTheDeals = r.target?.fromTheDeals ?? null;
  if (fromTheDeals && words.keepsItems) {
    /*
     * The sold tile and the target say one count: the deals', under the lead's rule for proof (an-aim-is-counted-now.ts). Proof is the
     * board's: a payment or a signed order (Hafsah, 22 November 2026: "1 sold, 0 with proof" was read where the board counted the signed
     * order as proof). A signed order not yet paid is said apart, as a deposit is.
     */
    const paidN = fromTheDeals.proven;
    const onAnOrder = Math.max(0, fromTheDeals.shown - fromTheDeals.deposit);
    const signedApart = onAnOrder ? `${onAnOrder} on a signed order and not yet paid` : '';
    numbers.push({ value: String(fromTheDeals.count), label: fromTheDeals.deposit
      ? [`${words.doneWord}`, `${paidN} paid with proof`, `${fromTheDeals.deposit} on a deposit`, signedApart].filter(Boolean).join(', ')
      : onAnOrder ? `${words.doneWord}, ${paidN + onAnOrder} with proof, ${onAnOrder} not yet paid` : `${words.doneWord}, ${paidN} with proof` });
  } else if (words.keepsItems && items.length) {
    numbers.push(inUnits
      ? { value: String(soldUnits), label: onADeposit.length ? `${words.doneWord}, ${unitsIn(paidInFull) ?? 0} paid with proof, ${unitsIn(onADeposit) ?? 0} on a deposit` : `${words.doneWord}, ${unitsIn(proven) ?? 0} with proof` }
      : { value: String(finished.length), label: onADeposit.length ? `${words.doneWord}, ${paidInFull.length} paid with proof, ${onADeposit.length} on a deposit` : `${words.doneWord}, ${proven.length} with proof` });
  }
  if (r.target) {
    /* A limit is said as a limit, in the one sentence every board says (how-a-target-stands.ts, D-247W); an aim is the tile's figure, "4 of 40". */
    numbers.push(isALimit(r.target)
      ? { value: howATargetStands(r.target), label: `${your} limit` }
      /* Nothing reported is said so, never "0 of 30" (D-322W). */
      : r.target.reported === false && !r.target.fromTheDeals
      ? { value: howATargetStands(r.target), label: `${your} target` }
      : r.target.count > r.target.target
      ? { value: `${(r.target.count - r.target.target).toLocaleString('en-GB')} over`, label: `${your} target of ${r.target.target.toLocaleString('en-GB')}` }
      : { value: `${r.target.count.toLocaleString('en-GB')} of ${r.target.target.toLocaleString('en-GB')}`, label: `${your} target` });
  }
  if (settledN) numbers.push({ value: `${keptN} of ${settledN}`, label: 'promises kept' });
  /* The check-ins answered are a line of their own, never a tile beside the work: Halima's "1 of 1" sat over "Nothing needs work yet". */
  const answered = due.length ? `${self ? 'You have' : `${first} has`} answered ${done.length} of ${due.length} check-ins.` : null;

  const needsWork = behaviours.find((b) => b.verdict === 'Needs work');
  const focus = needsWork ? { line: needsWork.toImprove!, why: needsWork.happened } : null;

  /* ------------------------------------------------------------------ to do */
  const othersNeed = r.waitsOnThem
    .filter((d) => aWaitIsStillWaitedFor(d) && d.fromParticipantId !== r.person.participantId)
    .map((d) => {
      const who = d.fromName || 'A colleague';
      const by = String(d.dueSaid ?? '').trim().replace(/^by\s+/i, '');
      const { since, saidOn } = theDayOfAWait(d as any, (x) => aDay(x, r.timeZone));
      return {
        id: d.id,
        /* "Wanjiru is waiting on you to see the payment for FN-004 in the bank", never "for to see" (Muchemi & Co, second night run). */
        text: `${who} ${who === 'You' ? 'are' : 'is'} waiting on ${self ? 'you' : first} ${/^to\b/i.test(String(d.what).trim()) ? '' : 'for '}${String(d.what).trim().replace(/[.\s]+$/, '')}.`,
        when: by ? `By ${by}` : since ? `Since ${since}` : `Said on ${saidOn}`,
      };
    });
  const recentlyDone = (c: ACommitmentRow) => c.status === 'DONE' && !!c.settledAt && r.now.getTime() - new Date(c.settledAt).getTime() <= 14 * DAY;
  const own = r.commitments
    .filter((c) => c.status === 'UNKNOWN' || !c.status || recentlyDone(c))
    .map((c) => {
      const isDone = c.status === 'DONE';
      const when = isDone ? ((d) => (d ? `Done on ${aDay(d, r.timeZone)}.` : `Marked done on ${aDay(c.settledAt!, r.timeZone)}.`))(theDayItEnded(c.settledAt)) : whenItWasFor(c.whenSaid, c.createdAt ?? null, r.now);
      const late = !isDone && !!when && /^It was due on /.test(when);
      return {
        id: c.id,
        text: c.shown ?? asAnAction(c.text),
        when: when ? (isDone || late ? when : cap(when)) : null,
        done: isDone,
        late,
        whose: c.explicit === false ? (self && !herOwn ? `${leadFirst} asked for this.` : 'You asked for this.') : null,
      };
    })
    .sort((a, b) => Number(a.done) - Number(b.done) || Number(b.late) - Number(a.late));

  /*
   * WHAT IS OPEN, IN ONE SENTENCE, FROM THE TO-DOS AND THE BLOCKERS TOGETHER. Halima's page said "Nothing needs work yet" above her open
   * blocker, the signed office cleaning agreement, because the line was written without the blockers.
   */
  const openWaits = raised.filter((d) => aWaitIsStillWaitedFor(d));
  const openToDos = othersNeed.length + own.filter((t) => !t.done).length;
  const waitingFor = openWaits.length === 1
    ? `waiting ${/^to\b/i.test(String(openWaits[0].what).trim()) ? '' : 'for '}${String(openWaits[0].what).trim().replace(/[.\s]+$/, '').replace(/^./, (c) => c.toLowerCase())}`
    : `waiting on ${plural(openWaits.length, 'thing')} from somebody else`;
  const isOrAre = self ? 'are' : 'is';
  const openSays = openToDos && openWaits.length
    ? `${You} ${self ? 'have' : 'has'} ${plural(openToDos, 'thing')} to do, and ${isOrAre} ${waitingFor}.`
    : openWaits.length
    ? `${You} ${isOrAre} ${waitingFor}. Nothing else is open.`
    : openToDos
    ? `${You} ${self ? 'have' : 'has'} ${plural(openToDos, 'thing')} to do.`
    : `Nothing is open for ${self ? 'you' : first} right now.`;

  /* ------------------------------------------------------------------ what you achieved */
  const achieved: { text: string; proof: string }[] = [
    ...finished.map((i) => ({
      text: `${i.name} was ${words.sales ? 'won' : words.doneWord}${i.value ? `, for ${i.value}` : ''}.`,
      proof: theProofOf(i).proven ? theProofOf(i).says : 'Said in a check-in',
    })),
    ...(creditors.length ? [{
      text: `${creditors.length === 1 ? creditors[0] : 'Colleagues'} mentioned ${your} help in ${plural(creditCheckIns, 'check-in')}.`,
      proof: creditors.length === 1 && creditors[0] !== 'A colleague' ? `${creditors[0]}’s check-ins` : 'Their check-ins',
    }] : []),
    ...(settledN ? [{ text: `${You} kept ${keptN} of ${settledN} promises.`, proof: `${Your} check-ins` }] : []),
  ];

  /* ------------------------------------------------------------------ coaching */
  const better: ACoachingLine[] = [
    ...r.teamCoaching.map((t) => ({ text: stop(t), from: self ? `${theLeads} coaching for the team` : 'Your coaching for the team' })),
    ...(r.helpWith ? [{ text: stop(r.helpWith), from: self ? (herOwn ? 'Your own note' : `${leadFirst}’s note for you`) : `Your note for ${first}` }] : []),
    ...attention.map((p) => ({ text: !self && p.oneStep ? p.oneStep : stop(p.heading), from: self ? 'From your pattern' : `From ${first}’s pattern` })),
  ];
  const keep = behaviours.filter((b) => b.verdict === 'Strength').map((b) => theBehaviour(b.key).keepDoing);

  /* ------------------------------------------------------------------ your reports: the person's own, for the person alone */
  const capTheFirst = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
  const lineOf = new Map(r.ownLines.map((l) => [l.checkInId, l]));
  const reports: MyWorkServed['reports'] = self
    ? {
        heading: 'Your reports',
        items: [
          /* Only a check-in whose own report is ready, as the board and the end of the check-in say (D-255A). */
          ...done.filter((c) => !r.reportReady || r.reportReady.has(c.id)).map((c) => ({ c, at: c.completedAt ?? c.availableFrom ?? null, setUp: false, extra: !!(c as any).optional })),
          /* And her reports from the check-ins the sessions count leaves out: the set-up, or an optional one of hers (D-191). */
          ...(r.moreReports ?? []).filter((m) => !done.some((c) => c.id === m.checkInId)).map((m) => ({ c: { id: m.checkInId, sessionNumber: m.sessionNumber } as any, at: m.completedAt, setUp: m.isSetup, extra: !m.isSetup })),
        ].sort((x, y) => new Date(y.at ?? 0).getTime() - new Date(x.at ?? 0).getTime()).slice(0, 3).map(({ c, at, setUp, extra }: { c: any; at: any; setUp: boolean; extra?: boolean }) => ({
          checkInId: c.id,
          when: aDayWithItsName(at ?? r.now, r.timeZone, r.now),
          /* What they said, worded as said: their word, not a fact the page states. */
          /* In quotation marks only when they typed it word for word (their-words-as-said.ts); otherwise said plainly. */
          line: setUp ? 'Your report from setting up this check-in.'
            : lineOf.get(c.id) ? (mayBeQuoted(lineOf.get(c.id)!.saidWordForWord) ? `You said ${theirWordsAsSaid(lineOf.get(c.id)!.text, true)}.` : `${capTheFirst(theWordsAlone(lineOf.get(c.id)!.text))}.`)
              /* An extra check-in of hers is not a session, so it is never called by a session's number (D-335W). */
              : extra ? 'Your report from a check-in you added.' : `Check-in ${c.sessionNumber}.`,
        })),
        emptySays: 'You have no report of your own yet.',
      }
    : {
        heading: `${first}’s reports`,
        items: [],
        emptySays: '',
        /* A person's own reports are theirs: the panel is not drawn for anybody else, and nothing says why (no privacy notes on a screen). */
        private: true,
      };

  /* ------------------------------------------------------------------ their items */
  const rows = [...open, ...finished].map((i) => {
    const step = String(i.nextStep ?? i.next ?? '').trim();
    const proof = theProofOf(i);
    return {
      id: i.id,
      name: i.name,
      stage: i.stage ?? null,
      next: step ? cap(step.replace(/[.\s]+$/, '')) : 'Nothing booked',
      nextBooked: !!step,
      proof: proof.says,
      proven: proof.proven,
    };
  });

  /* JUDGEMENTS OF A PERSON OFF FOR THIS ORGANISATION: none of them is built, and the page says so plainly. */
  if (r.judgements === false) {
    return {
      on: true,
      judgements: false,
      view: r.reader,
      checkInName,
      person: r.person,
      heading: `${first}’s work`,
      topLine: self
        ? 'What you need to do and what you’ve done.'
        : `What ${first} needs to do and what ${first} has done.`,
      numbers: numbers.slice(0, 3),
      focus: null,
      open: openSays,
      answered,
      reported: r.target?.saidBeside ?? null,
      toDo: {
        othersNeed,
        own,
        emptySays: self ? 'Nothing to do yet. What you say you will do in a check-in shows here.' : `${first} has nothing to do yet. What ${first} says in a check-in shows here.`,
      },
      achieved: {
        items: achieved,
        note: 'In this check-in',
        emptySays: self ? 'Nothing yet. What you finish, with its proof, shows here.' : `Nothing yet. What ${first} finishes, with its proof, shows here.`,
      },
      performing: { note: NOT_SHOWN_IN_THIS_ORGANISATION, behaviours: [], libraryNote: '' },
      coaching: {
        /* Only the lead's coaching for the whole team, which is about nobody in particular. */
        better: r.teamCoaching.map((t) => ({ text: stop(t), from: self ? `${theLeads} coaching for the team` : 'Your coaching for the team' })),
        keep: [],
        betterEmpty: NOT_SHOWN_IN_THIS_ORGANISATION,
        keepEmpty: NOT_SHOWN_IN_THIS_ORGANISATION,
      },
      checkIns: {
        heading: `${Your} check-ins`,
        due: due.length,
        done: done.length,
        onTime: 0,
        specific: 0,
        specificOf: 0,
        /* Said only where no check-in is listed at all: "No check-in has been due yet." sat above Achieng's own check-ins 2 and 3 (D-325W). */
        emptySays: due.length || r.checkIns.length || r.listed ? null : (self ? 'No check-in has been due yet.' : `No check-in has been due for ${first} yet.`),
      },
      reports,
      items: {
        /* A check-in that keeps no items (an agreement, a new hire's, an evaluation) draws no items section at all (D-319A). */
        heading: rows.length || words.keepsItems ? `${Your} ${words.itemsWord}` : '',
        note: `${open.length} open`,
        itemWord: words.itemWord,
        rows,
        /* Said only where there are none: "You have no deals on the board yet." was served beside Kevin's four deals (polish round 15, U8). */
        emptySays: rows.length ? '' : words.keepsItems
          ? (self ? `You have no ${words.itemsWord} on the board yet.` : `${first} has no ${words.itemsWord} on the board yet.`)
          : '',
      },
    };
  }
  return {
    on: true,
    view: r.reader,
    checkInName,
    person: r.person,
    heading: `${first}’s work`,
    topLine: self
      ? 'What you need to do, what you’ve done, and how to get better.'
      : `What ${first} needs to do, what ${first} has done, and how ${first} can get better.`,
    numbers: numbers.slice(0, 3),
    focus,
    open: openSays,
    answered,
    reported: r.target?.saidBeside ?? null,
    toDo: {
      othersNeed,
      own,
      emptySays: self ? 'Nothing to do yet. What you say you will do in a check-in shows here.' : `${first} has nothing to do yet. What ${first} says in a check-in shows here.`,
    },
    achieved: {
      items: achieved,
      note: 'In this check-in',
      emptySays: self ? 'Nothing yet. What you finish, with its proof, shows here.' : `Nothing yet. What ${first} finishes, with its proof, shows here.`,
    },
    performing: {
      note: done.length
        ? `The same seven behaviours in every check-in, read from ${your} last ${plural(done.length, 'check-in')}.`
        : 'The same seven behaviours in every check-in.',
      behaviours,
      libraryNote: '',
    },
    coaching: {
      better,
      keep,
      betterEmpty: self
        ? `Nothing yet. Lines show here from ${herOwn ? 'your' : `${leadFirst}’s`} coaching for the team and from what keeps coming up in your check-ins.`
        : `Nothing yet. Lines show here from your coaching for the team and from what keeps coming up in ${first}’s check-ins.`,
      keepEmpty: self ? 'You have no strengths on record yet.' : `${first} has no strengths on record yet.`,
    },
    checkIns: {
      heading: `${Your} check-ins`,
      due: due.length,
      done: done.length,
      onTime: onTime.length,
      specific: specific.length,
      specificOf: readYet.length,
      emptySays: due.length || r.checkIns.length || r.listed ? null : (self ? 'No check-in has been due yet.' : `No check-in has been due for ${first} yet.`),
    },
    reports,
    items: {
      /* A check-in that keeps no items (an agreement, a new hire's, an evaluation) draws no items section at all (D-319A). */
        heading: rows.length || words.keepsItems ? `${Your} ${words.itemsWord}` : '',
      note: `${open.length} open`,
      itemWord: words.itemWord,
      rows,
      /* Said only where there are none: "You have no deals on the board yet." was served beside Kevin's four deals (polish round 15, U8). */
      emptySays: rows.length ? '' : words.keepsItems
        ? (self ? `You have no ${words.itemsWord} on the board yet.` : `${first} has no ${words.itemsWord} on the board yet.`)
        : '',
    },
  };
}

/* ------------------------------------------------------------------------------------------------ the read */

export interface ABoardReader {
  get: (groundId: string, userId: string) => Promise<any>;
}

const GROUND_SELECT = {
  id: true, label: true, organizationId: true, initiatorId: true, scenario: true, kindOfWork: true, peersVisibleToEachOther: true,
  initiator: { select: { firstName: true, lastName: true } },
  organization: { select: { timeZone: true } },
  cadence: true, cadenceDays: true, workingDays: true, workStages: true,
  participants: {
    select: {
      id: true, userId: true, email: true, nameGiven: true, partyType: true, managingOnly: true, createdAt: true, joinedAt: true,
      user: { select: { firstName: true, lastName: true } },
      /* Whether they have finished a check-in of their own, so a lead who only manages still has My work once she has (D-191). */
      checkIns: { where: { status: 'COMPLETED' }, select: { id: true }, take: 1 },
    },
  },
};

const fullName = (p: any) => [p?.user?.firstName, p?.user?.lastName].filter(Boolean).join(' ').trim() || String(p?.nameGiven ?? '').trim() || String(p?.email ?? '').trim();

export async function readMyWork(
  prisma: any,
  board: ABoardReader | null,
  /**
   * `asTheirManager`: read by Ask, for somebody who reports to the reader on the role map (decision O-15, Hafsah, 21 November 2026). Checked here
   * against the role map, never taken on trust; the My work screen never asks it, so the screen is read as before.
   */
  input: { groundId: string; userId: string; personId?: string | null; asTheirManager?: boolean },
  now: Date = theQuietHoursNow(),
): Promise<MyWork> {
  const ground = await prisma.ground.findFirst({ where: { id: input.groundId }, select: GROUND_SELECT });
  if (!ground) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');

  const participants: any[] = ground.participants ?? [];
  const mine = participants.find((p) => p.userId === input.userId) ?? null;
  /* Their manager reads the one person who reports to them as the lead reads them, without the lead's own note (below). */
  const managed = input.asTheirManager && input.personId && ground.initiatorId !== input.userId
    ? participants.find((p) => p.id === input.personId && p.userId && p.id !== mine?.id) ?? null
    : null;
  const asTheirManager = !!managed && (await theDirectReportsOf(prisma, { organizationId: ground.organizationId, userId: input.userId }).catch(() => ({ userIds: [] as string[] }))).userIds.includes(managed.userId);
  const isLead = ground.initiatorId === input.userId;
  if (!isLead && !mine && !asTheirManager) throw new ForbiddenException('My work is for each person in this check-in and the person who runs it.');

  /* Whose page: a person only ever their own; the lead anybody's who takes part. Refused before anything about them is read. */
  /* Somebody who checks in, or a lead who only manages and has finished a check-in of her own: her report is hers (D-191). */
  const checksIn = (p: any) => !p.managingOnly || (p.checkIns?.length ?? 0) > 0;
  const people = participants.filter((p) => checksIn(p) && (p.userId !== ground.initiatorId || p.id === mine?.id));
  let person: any;
  if (asTheirManager) {
    person = managed;
  } else if (!isLead) {
    if (input.personId && input.personId !== mine.id) throw new ForbiddenException('You can open your own My work, and nobody else’s.');
    person = mine;
  } else {
    person = input.personId ? participants.find((p) => p.id === input.personId) : (mine && checksIn(mine) ? mine : people.find((p) => p.userId !== input.userId));
    if (input.personId && !person) throw new NotFoundException('That person is not in this check-in.');
  }
  const leadFirst = firstOf([ground.initiator?.firstName, ground.initiator?.lastName].filter(Boolean).join(' '));
  const peopleList = isLead ? people.map((p) => ({ participantId: p.id, name: p.id === mine?.id ? 'You' : (fullName(p) || 'Somebody invited by email') })) : undefined;
  if (!person) {
    /* The lead with nobody yet who checks in. */
    return {
      on: true, view: 'lead', person: { participantId: '', name: '', firstName: '' }, people: peopleList,
      ...emptyFor(ground.label),
    } as any;
  }

  const reader: 'self' | 'lead' = person.id === mine?.id ? 'self' : 'lead';
  const timeZone = ground.organization?.timeZone || (await theOrganisationsZone(prisma, ground.organizationId).catch(() => null)) || 'Africa/Lagos';
  const name = fullName(person) || 'Somebody invited by email';
  const pid = person.id as string;
  const mayNamePeers = isLead || peersAreNamedOn(ground, theReaderBySignIn(ground, input.userId));
  const nameOf = (id: string | null | undefined) => {
    if (!id) return null;
    if (id === mine?.id) return 'You';
    const p = participants.find((x) => x.id === id);
    return p && mayNamePeers ? firstOf(fullName(p)) || null : null;
  };

  /* The board, as this reader is served it: the same rows, stages, next steps and proof, and the patterns under the pattern rules. */
  let served: any = null;
  try { served = board ? await board.get(ground.id, input.userId) : null; } catch { served = null; }
  const boardRows = ((served?.workRecords ?? []) as any[]).flatMap((s: any) => (Array.isArray(s?.rows) ? s.rows : []));
  const items = boardRows.filter((row: any) => row?.ownerParticipantId === pid);
  const patterns = ((served?.patterns ?? []) as any[]).filter((p: any) => p?.participantId === pid);

  /* The check-in's account (one-source plan, step 1): the waits they raised and the waits on them, each with whether it is open, as every
     page reads them, cut for this reader by the one filter. */
  const account = await theAccountOf(prisma, ground.id, now);
  const deps = theAccountForThisReader(account, { participantId: mine?.id ?? null, runsIt: isLead }).waits
    .filter((d) => d.fromParticipantId === pid || d.onParticipantId === pid);
  const [promises, mentions, allTheirCheckIns, lines, objectives] = await Promise.all([
    /* Their promises, read once for every page (grounds/the-promises-counted-once.ts). */
    thePromisesOf(prisma, [pid], () => ground.label ?? '', { groundId: ground.id, now }),
    prisma.workMention?.findMany?.({ where: { groundId: ground.id, aboutParticipantId: pid, kind: 'CREDIT' }, select: { sourceParticipantId: true, checkInId: true } }).catch(() => []) ?? [],
    prisma.checkIn?.findMany?.({
      /* Her check-ins, the one owner of whether and how often she checked in (A_CHECK_IN_OF_THEIRS): a lead's own extra ones are hers, so
         "None of your check-ins has been due yet" never sits above the check-ins she did (D-325W, retest 10). */
      where: { participantId: pid, groundId: ground.id, ...A_CHECK_IN_OF_THEIRS },
      select: {
        optional: true,
        id: true, sessionNumber: true, status: true, availableFrom: true, createdAt: true, completedAt: true, specificityLevel: true, specificityDimensions: true, closedReason: true,
        /* Their own answers in it, to count what actually happened (a-day-they-checked-in.ts). */
        turns: { where: { role: 'PERSON' }, select: { createdAt: true }, orderBy: { createdAt: 'asc' } },
      },
      orderBy: { sessionNumber: 'asc' },
    }).then((rows: any[]) => (rows ?? []).map(({ turns, ...c }: any) => ({ ...c, ...(Array.isArray(turns) ? { answers: turns.length, firstAnsweredAt: turns[0]?.createdAt ?? null } : {}) }))).catch(() => []) ?? [],
    prisma.groundContextItem?.findMany?.({
      where: { groundId: ground.id, closedAt: null, OR: [{ kind: 'COACHING', audience: 'EVERYONE', aboutParticipantId: null }, { kind: 'HELP_WITH', aboutParticipantId: pid }] },
      select: { kind: true, text: true, audience: true, aboutParticipantId: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    }).catch(() => []) ?? [],
    /* Each target's number as it is counted now, as the board and the You page count it (where-each-thing-stands-now.ts), never a number stored earlier. */
    theTargetsNow(prisma, { groundId: ground.id, ownerParticipantId: pid }, { select: { id: true, name: true, target: true, count: true, direction: true, ownerParticipantId: true, isADecisionAboutAPerson: true }, /* The same order as the You page lists them, so both lead with one target (two-week check, Joseph). */ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }, now),
  ]);

  /*
   * A ROUND THAT COULD NOT HAVE BEEN ANSWERED IS NOT A ROUND THEY DID NOT DO (run 9): the board's "did two of nine" asks the one owner, and this page
   * counted the round the pause opened, so it said "2 of 12" beside it. The same owner, asked the same way as the person's record asks it.
   */
  const pausedFrom = (await whenTheseOrganisationsPaused(prisma, [ground.organizationId], now).catch(() => new Map<string, Date>())).get(ground.organizationId) ?? null;
  const firstWord = await Promise.resolve(prisma.conversationTurn?.findFirst?.({ where: { role: 'PERSON', checkIn: { groundId: ground.id, isSetup: false } }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } })).catch(() => null);
  const checkInBeganAt = whenACheckInBegan(firstWord?.createdAt ? [{ turns: [{ createdAt: firstWord.createdAt }] }] : []);
  const checkIns = (allTheirCheckIns as any[]).filter((c) => aRoundIsCounted({ ...c, personTurns: typeof c.answers === 'number' ? c.answers : null }, { pausedFrom, joinedAt: (person as any).joinedAt ?? null, checkInBeganAt }, true));

  /*
   * ONE PROMISE, ONE STATE (browser test, 21 October, Kevin). My work read the commitments alone, so a promise Kevin had kept read Late
   * here and Kept on his own page. It now reads the promises the way the You board does: what the record says is done is done, and a
   * commitment and his own to-do for the same promise are one promise, kept where either is kept.
   */
  const commitments: ACommitmentRow[] = promises
    .map((p) => ({
      id: p.id, text: p.raw, shown: p.text, whenSaid: p.whenSaid, status: p.status, settledAt: p.settledAt, createdAt: p.createdAt,
      ...(p.explicit !== undefined ? { explicit: p.explicit } : {}),
    }));

  /* Colleagues' own waits and promises here, from the whole account, to tell which waits are theirs to chase. Never served. */
  const othersDeps = account.waits.filter((d) => d.fromParticipantId !== pid);
  const othersCommitments = account.promises.filter((c) => c.participantId !== pid);

  /*
   * Their own first line in each finished check-in, for the person alone: a person's own report is private, always. Read through the one
   * reader of the assessments, as the person reads their own, so how each thing stands comes with it: what the read says cannot be true
   * as said is never offered back to them (Hafsah, 4 November 2026; theStandingOf in the-assessment.ts).
   */
  const done = (checkIns as any[]).filter((c) => isAnAccountGiven(c));
  const doneIds = new Set(done.map((c) => c.id));
  const ownLines = reader === 'self' && done.length
    ? ((await theFactsOnRecord(prisma, { groundId: ground.id, reader: { kind: 'the person', participantId: pid } }).catch(() => [] as AFact[]))
      .reduce((acc: { checkInId: string; text: string; saidWordForWord?: boolean }[], f) => {
        if (doneIds.has(f.checkInId) && !f.inSetup && !acc.some((x) => x.checkInId === f.checkInId) && f.words.trim()) acc.push({ checkInId: f.checkInId, text: f.words.trim(), saidWordForWord: f.saidWordForWord });
        return acc;
      }, []))
    : [];

  /* Her own reports from finished check-ins the sessions count leaves out (A_SESSION_OF_THEIRS): the set-up, or an optional one of hers. Each is
     hers, and the chat says it will be in My work (D-191). */
  const moreReports = reader === 'self'
    ? (((await Promise.resolve(prisma.checkIn?.findMany?.({ where: { participantId: pid, groundId: ground.id, status: 'COMPLETED', sessionReport: { not: Prisma.DbNull }, OR: [{ isSetup: true }, { optional: true }] }, select: { id: true, completedAt: true, sessionNumber: true, isSetup: true } })).catch(() => [])) ?? []) as any[])
    : [];

  /* The rounds that have been due to them, by the one count of the round (one-source audit, R4), so "No check-in has been due yet." is said only when none has (D-325W). */
  const theRound = await theRoundOn(prisma, ground.id, { now }).catch(() => null);
  const listed = Object.values(theRound?.bySession ?? {}).filter((s) => s.onTheCheckIn.includes(pid) || s.answered.includes(pid)).length;

  const helpWith = !asTheirManager && (reader === 'lead' || THE_LEADS_NOTE_SHOWS_ON_THEIR_OWN_MY_WORK)
    ? [...(lines as any[])].reverse().find((l) => l.kind === 'HELP_WITH' && l.aboutParticipantId === pid && String(l.text ?? '').trim())?.text ?? null
    : null;
  /* The person's own target, through the one rule for whose number is whose: the lead reads every one, a person their own. */
  const objectivesNow = (objectives as any[]) ?? [];
  const mayRead = targetsFor(objectivesNow as any[], mine?.id ?? null, 'their own', { isLead }).shown as any[];
  const target = mayRead.find((o) => o.ownerParticipantId === pid && !o.isADecisionAboutAPerson && typeof o.target === 'number' && o.target > 0) ?? null;

  /* Judgements of a person off for this organisation: no pattern, note or coaching about the person is read into the page. */
  const judgements = await thePersonJudgementsAreOn(prisma, ground.organizationId);
  const record: TheRecordForOnePerson = {
    ...(judgements ? {} : { judgements: false }),
    reader,
    person: { participantId: pid, name, firstName: firstOf(name) },
    leadFirst,
    ...(reader === 'self' && isLead ? { readerRunsIt: true } : {}),
    kindOfWork: ground.kindOfWork ?? null,
    items,
    commitments,
    waitsOnThem: (deps as any[]).filter((d) => d.onParticipantId === pid).map((d) => ({ ...d, fromName: nameOf(d.fromParticipantId) })),
    raised: (deps as any[]).filter((d) => d.fromParticipantId === pid),
    othersChase: [
      ...((othersDeps as any[]) ?? []).map((d) => String(d.what ?? '')),
      ...((othersCommitments as any[]) ?? []).map((c) => String(c.text ?? '')),
    ].filter((t) => t.trim()),
    credits: (mentions as any[]).filter((m) => m.sourceParticipantId !== pid).map((m) => ({ fromName: nameOf(m.sourceParticipantId), checkInId: m.checkInId ?? null })),
    checkIns: checkIns as any[],
    beingRead: new Set((await theAnswersStillBeingRead(prisma, ground.id, pid, now)).map((x) => x.checkInId).filter((id): id is string => !!id)),
    ownLines,
    listed,
    reportReady: reader === 'self' ? await theCheckInsWhoseReportIsReady(prisma, (checkIns as any[]).filter((c) => c.status === 'COMPLETED').map((c) => c.id).filter(Boolean)) : undefined,
    moreReports: moreReports.map((m) => ({ checkInId: m.id, completedAt: m.completedAt ?? null, sessionNumber: m.sessionNumber ?? 0, isSetup: !!m.isSetup })),
    patterns: judgements ? patterns.map((p: any) => ({ heading: String(p.heading ?? ''), kind: String(p.kind ?? ''), oneStep: p.oneStep ?? null, yours: p.yours })) : [],
    teamCoaching: (lines as any[]).filter((l) => l.kind === 'COACHING').map((l) => String(l.text ?? '').trim()).filter(Boolean),
    helpWith: judgements ? helpWith : null,
    target: target ? { count: target.count ?? 0, target: target.target, direction: target.direction ?? null, ...(() => {
      /* What they last reported of it, the board's sentence from the account's line (fix round 27, AA: D-03-R27-01). */
      const x = account.targets.find((t) => t.id === target.id)?.reported?.find((y) => y.participantId === pid);
      return { reported: !!x || !!target.count, saidBeside: x ? whatTheyReportedBesideTheTarget(x, { name, isYou: reader === 'self' }, target.count ?? 0, now) : null };
    })(), ...(target.fromTheDeals ? { fromTheDeals: { count: target.fromTheDeals.count, proven: target.fromTheDeals.proven ?? 0, shown: target.fromTheDeals.shown ?? 0, deposit: target.fromTheDeals.deposit ?? 0, thing: target.fromTheDeals.thing } } : {}) } : null,
    now,
    timeZone,
    namesHere: participants.map((p: any) => [p.user?.firstName ?? '', p.user?.lastName ?? ''].filter(Boolean)),
    personRunsIt: !!person.userId && person.userId === ground.initiatorId,
  };
  const built = myWorkFrom(record, ground.label || 'This check-in');
  /*
   * THE BOARD IS WITHHELD UNTIL THEY CHECK IN, AND THEIR ITEMS ARE READ FROM IT (browser test, 21 October 2026). Kevin, with session 7
   * open and not answered, read "You have no deals on the board yet." beside the five deals the board holds for him. Until he checks in,
   * the page says so in the same words the board uses, instead of saying something untrue.
   */
  const page: typeof built = served?.withheldUntilYouCheckIn && (built as any).items && !((built as any).items.rows ?? []).length
    ? { ...(built as any), items: { ...(built as any).items, note: '', emptySays: `${reader === 'self' ? 'Your' : `${firstOf(name)}’s`} ${(built as any).items.heading?.replace(/^(Your|\S+’s) /, '') || 'items'} show here again once ${reader === 'self' ? 'you have' : `${firstOf(name)} has`} checked in for this check-in.` } } as any
    : built;
  /* The person's record, read from where it is kept and never rebuilt here: the person's own, or, for the lead, the person's in this check-in. */
  const theirRecord = judgements && page.on === true && !(page as any).judgements
    ? await theRecordOnTheirPage(prisma, { groundId: ground.id, organizationId: ground.organizationId, label: ground.label || 'this check-in', pid, firstName: firstOf(name), self: reader === 'self', runsIt: isLead, userId: person.userId ?? null, leadFirst, timeZone })
    : null;
  return { ...page, ...(theirRecord ? { record: theirRecord } : {}), ...(peopleList ? { people: peopleList } : {}) };
}

/** The record part of the page, for the person or the lead. Across their other check-ins only for the person themself. */
async function theRecordOnTheirPage(prisma: any, o: { groundId: string; organizationId: string | null; label: string; pid: string; firstName: string; self: boolean; runsIt: boolean; userId: string | null; leadFirst?: string; timeZone?: string }): Promise<MyWorkServed['record'] | null> {
  /* The person reads their own record as the owner of who may read a line lets them; the lead (and their manager, as the lead) reads it whole. */
  const stored = await readThePersonsRecord(prisma, o.pid, o.self ? theReader(o.runsIt, o.pid) : THE_LEAD);
  if (!stored) return null;
  const words = theRecordInWords(stored.record, stored.coaching, { self: o.self, firstName: o.firstName }, o.label);
  if (!o.self) return words;
  /* What the lead praised them for, from her board (Groundwork does the managing, part 2): theirs to read, in their own record. */
  const praise = await thePraiseFromYourLead(prisma, o.pid, o.leadFirst ?? '', o.timeZone || 'Africa/Nairobi');
  const others = await readTheirOtherRecords(prisma, o.userId, o.organizationId, o.groundId);
  const lines = acrossTheirCheckIns(others.map((x) => ({ label: x.label, record: x.stored.record })));
  return { ...words, ...(praise ? { fromYourLead: praise } : {}), ...(lines.length ? { acrossYourCheckIns: { heading: 'In your other check-ins', lines } } : {}) };
}

/** The page with nobody on it yet: the lead runs a check-in nobody checks in to yet. */
function emptyFor(label: string | null) {
  return {
    heading: 'My work',
    topLine: 'Nobody is on this check-in yet.',
    numbers: [], focus: null, open: '', answered: null,
    toDo: { othersNeed: [], own: [], emptySays: '' },
    achieved: { items: [], note: '', emptySays: '' },
    performing: { note: '', behaviours: [], libraryNote: '' },
    coaching: { better: [], keep: [], betterEmpty: '', keepEmpty: '' },
    checkIns: { heading: '', due: 0, done: 0, onTime: 0, specific: 0, specificOf: 0, emptySays: null },
    reports: { heading: '', items: [], emptySays: '' },
    items: { heading: '', note: '', itemWord: '', rows: [], emptySays: '' },
    checkInName: label || 'This check-in',
  };
}

