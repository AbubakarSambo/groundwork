import { theLeadIsNeeded } from './a-difference-is-two-people-disagreeing';
import { notABlockerTheyRaised } from '../board/not-a-blocker-they-raised';
import { thePersonJudgementsAreOn, thePersonJudgementsAreOnFor } from '../organisation/person-judgements';
import { dedupeDependencies } from '../board/reads';
import { theFirstNameOfAParticipant } from '../reports/a-title-is-not-a-first-name';
import { theDifferenceInOneSentence } from '../board/a-difference-said-once';
import { theDifferencesThatAreOnlyATargetSaidAgain } from '../board/a-target-said-again-is-that-target';
import { theCorrectionsOnTheCheckIn, isOnlyACorrection, whoIsBehindALabel } from './a-correction-is-their-latest-word';
import { isASalesKind } from '../board/the-kind-of-work';
import { theReleaseOneSalesBoardIsOn } from '../board/release-one-sales-board';
import { theSameThing } from '../board/a-thing-is-not-somebody';
import { plainWordsByPerson, atTheStart, labelsForParties, namesVisibleTo, withNames, eachSideGetsSomebody } from './party-labels';
import { targetsFor } from '../board/whose-number-is-whose-business';
import { withoutWhatTheLeadHasNotToldThemAbout, theyRunThisCheckIn } from '../board/an-untold-goal-is-not-a-board-objective';
import { notToldYet, theLeadIsNudgedToTell, aWeekHasPassedSinceNotTold, aGoalTheLeadSetAndHasNotTold } from '../grounds/a-goal-not-told-stays-with-the-lead';
import { areaOfGoalOrFallback } from '../grounds/the-area-of-a-goal-is-worded-once';
import { aCountThatMovedSaid } from './a-count-that-moved-is-one-sentence';
import { whatMovedInTheRound } from './what-this-session-holds';
import { yourOwnWhereYouAreTheSubject, anAimTheHolderSet } from '../board/an-aim-is-a-sentence-about-somebody';
import { asADirection } from '../board/an-aim-or-a-limit';
import { theNewestRecordOfEachPerson, theIdOfAPatternAcrossTime } from '../patterns/what-the-record-shows-the-lead';
import { theInstancesAsSentences } from '../patterns/the-next-step-for-each-pattern';
import { aHolderSaidWithWhose } from '../board/a-holder-in-their-own-words';
import { everyLineTheFinalCheckPasses, type WhatTheRecordHolds } from '../conversation/the-final-check';
import { whatTheRecordHolds } from '../conversation/what-the-record-holds';
import { inASentence } from '../board/a-phrase-inside-a-sentence';

/** A phrase put inside a sentence, as the board does it (board.service's inASentence, kept here so
 *  the report does not import the board's service). */

/**
 * WHAT TODAY READS FROM THE LATEST REPORT THAT ONLY THE ENGINE CAN WRITE (week 16, screens request 3,
 * parts a and b).
 *
 * (a) `sinceLast`: what moved since the round before, in plain sentences. Every reader of the report
 *     gets it, each only about what they may already see: the lead, and an admin who reads the
 *     report, read the whole check-in; a participant reads the check-in's shared counts and their own
 *     work, never a colleague's.
 * (b) `forTheLead`: what only the person who runs the check-in can settle. Somebody waiting on them,
 *     something somebody cannot move past until it is decided, and what they wrote down themselves as
 *     still to decide. Only the person who runs the check-in: a participant and an admin who only
 *     reads get no field at all.
 *
 * BUILT FROM THE STORED ROWS WHEN THE REPORT IS OPENED: counts, handoffs and notes, as the record
 * has them. No model is asked and nothing is written, so opening a report never rebuilds anything
 * (decision 7). Nothing here reads a rating, and nothing is a label on a person: each sentence says
 * what happened.
 *
 * AND WHERE PEOPLE SAID DIFFERENT THINGS. Each open difference on the stored report is one item: what
 * would settle it, who said different things, and what happens to the work while it holds. Read from
 * the report's stored `divergences` as they are, with names put in through `withNames`, the same
 * wrapper every reader's report goes through. Nothing is asked of a model.
 *
 * THE BOARD'S BLOCKERS, THE SAME WAY. Everything waiting on the lead that the board shows as a
 * blocker is here too, so Today never says nothing needs the lead while their board shows
 * something waiting on them.
 */

export interface SinceLast {
  says: string;
  also?: string;
}

export interface ForTheLead {
  id: string;
  decide: string;
  why: string;
  changes?: string;
  /**
   * The ids of the records it is about, where it is about one on record: a wait's id, or the board item a point still open is about,
   * checked against the items on the check-in. Today says each thing once by these (what-needs-you-said-once.ts), so a thing to do
   * next week about the cold room is not said again beside the cold room's risk.
   */
  aboutIds?: string[];
  /**
   * A difference on a sales check-in that is only a target said again (point 9). Set only where the caller asked to keep them
   * marked (the weekly report, which decides at its read by Release 1's switch); otherwise such a difference is left out where
   * the switch is on, and never served with this mark.
   */
  onlyATargetSaidAgain?: true;
}

export interface Reader {
  userId: string;
  /** An admin of the organisation who is not in this check-in. Reads the report; runs nothing. */
  isAdmin: boolean;
}

const norm = (t: string) =>
  (t ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(the|a|an|my|our|his|her|their|this|that|some|more|any|for|to)\b/g, ' ').replace(/\s+/g, ' ').trim();

const sentence = (t: string) => {
  const s = (t ?? '').trim();
  if (!s) return s;
  const up = s.charAt(0).toUpperCase() + s.slice(1);
  return /[.!?]$/.test(up) ? up : `${up}.`;
};

/** "Brian", "Brian and Miriam", "Brian, Miriam and Aisha". */
export const andList = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

const QUESTION_WORD = /^(whether|how|what|which|who|when|where|if)\b/i;

/**
 * The rows both parts read, loaded once. Nothing is written.
 */
async function load(prisma: any, groundId: string) {
  const ground = await prisma.ground?.findUnique?.({
    where: { id: groundId },
    select: {
      initiatorId: true,
      createdByUserId: true,
      organizationId: true,
      kindOfWork: true,
      whoSeesTargets: true,
      peersVisibleToEachOther: true,
      cadence: true, cadenceDays: true,
      participants: {
        select: {
          id: true, email: true, userId: true, partyType: true, createdAt: true, roleAsDescribed: true,
          nameGiven: true, organisationGiven: true, managingOnly: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
      dependencies: { orderBy: { createdAt: 'asc' } },
      objectives: { select: { id: true, name: true, target: true, count: true, prevCount: true, ownerParticipantId: true, setByParticipantId: true, direction: true, sortOrder: true, isADecisionAboutAPerson: true } },
      /* Decision 56, item 1 - a goal the lead has not told its person about, so Today can nudge them. */
      personObjectives: { select: { id: true, participantId: true, text: true, authoredBy: true, awareness: true, kind: true } },
    },
  })?.catch?.(() => null);
  if (!ground) return null;
  const checkIns = ((await prisma.checkIn?.findMany?.({
    where: { groundId },
    select: { id: true, participantId: true, sessionNumber: true, status: true, completedAt: true, isSetup: true },
    orderBy: { sessionNumber: 'asc' },
  })?.catch?.(() => [])) ?? []) as any[];
  const participants = (ground.participants ?? []) as any[];
  const noName = plainWordsByPerson(participants as any);
  const aColleague = (pid: string | null | undefined) => atTheStart((pid ? noName.get(pid) : null) ?? 'a colleague');
  const fullName = (p: any) => [p?.user?.firstName, p?.user?.lastName].filter(Boolean).join(' ').trim() || (p?.nameGiven ?? '').trim();
  /* The first name, as the prototype says it ("Brian and Miriam both raised it"), unless two people share it. */
  const firstNames = participants.map((p) => (theFirstNameOfAParticipant(p) ?? '')).filter(Boolean);
  const nameOf = (pid: string | null | undefined): string => {
    const p = participants.find((x) => x.id === pid);
    if (!p) return aColleague(pid);
    const first = theFirstNameOfAParticipant(p) ?? '';
    if (first && firstNames.filter((f) => f === first).length === 1) return first;
    return fullName(p) || aColleague(pid);
  };
  return { ground, participants, checkIns, nameOf };
}

type Loaded = NonNullable<Awaited<ReturnType<typeof load>>>;

/** The rows that are one thing waited on: the newest row of each, by who waits, on whom, for what. */
function oneRowPerThing(rows: any[]): any[] {
  const byKey = new Map<string, any>();
  for (const d of rows) {
    const key = `${d.fromParticipantId}::${d.onParticipantId ?? (d.onLabel ?? '').toLowerCase()}::${norm(d.what)}`;
    byKey.set(key, d);
  }
  return [...byKey.values()];
}

/**
 * (a) WHAT MOVED SINCE THE ROUND BEFORE. Nothing until there has been a round before: a first report
 * has nothing to compare with.
 */
export async function sinceLastFrom(prisma: any, groundId: string, l: Loaded, reader: Reader): Promise<SinceLast | null> {
  const { ground, participants, checkIns, nameOf } = l;
  const runsIt = ground.initiatorId === reader.userId;
  const me = participants.find((p) => p.userId === reader.userId) ?? null;
  const readsTheWhole = runsIt || (reader.isAdmin && !me);
  if (!readsTheWhole && !me) return null;
  const done = checkIns.filter((c) => c.status === 'COMPLETED' && c.isSetup !== true && c.completedAt);
  if (!done.length) return null;
  const latest = Math.max(...done.map((c) => c.sessionNumber));
  const before = done.filter((c) => c.sessionNumber < latest);
  if (!before.length) return null;
  const cutoff = Math.max(...before.map((c) => new Date(c.completedAt).getTime()));
  const after = (d: any) => !!d && new Date(d).getTime() > cutoff;

  const lines: string[] = [];
  /* The counts. A participant reads the check-in's shared counts and their own, never a colleague's. */
  /* Whose number is whose goes through the one rule, as on the board: the lead reads every share;
     anybody else, an admin who only reads included, the team's counts and their own. */
  /* And none that is a goal the lead has not told its person about (decisions 48 and 56), as on the board. */
  const objectives = withoutWhatTheLeadHasNotToldThemAbout(targetsFor(
    (ground.objectives ?? []) as any[],
    me?.id ?? null,
    ground.whoSeesTargets === 'EVERYBODY' ? 'everybody' : 'their own',
    { isLead: runsIt },
  ).shown as any[], (ground.personObjectives ?? []) as any[], participants as any[], theyRunThisCheckIn(reader.userId, ground) || (!!reader.isAdmin && !me)).kept as any[];
  /*
   * WHAT MOVED IS READ ONE WAY, FOR EVERY SURFACE (review of 1 October 2026, re-d, sales, session 2).
   * This read `count` against `prevCount`, and the Movement tile on the same page read the snapshots:
   * one said 31 million naira moved, the other "No target moved this session.". Both now read
   * whatMovedInTheRound, for the same round and the same targets this reader may read.
   */
  const moves = await whatMovedInTheRound(prisma, groundId, latest, objectives);
  const moved = objectives
    .filter((o) => moves.has(o.id) && moves.get(o.id)!.from !== moves.get(o.id)!.to)
    .map((o) => ({ ...o, prevCount: moves.get(o.id)!.from, count: moves.get(o.id)!.to }))
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  /* Each count that moved, in plain sentences with numbers a person can read. See a-count-that-moved-is-one-sentence. */
  const labels = labelsForParties(participants as any);
  const visible = namesVisibleTo(me?.id ?? null, participants as any, ground.peersVisibleToEachOther ?? undefined);
  /* The first name, as every other line here says it ("Miriam"), for each person this reader may name. */
  for (const [pid, label] of labels) if (visible.has(label)) visible.set(label, nameOf(pid));
  const readerLabel = me ? labels.get(me.id) ?? null : null;
  const othersNames = participants.filter((p) => p.id !== me?.id)
    .flatMap((p) => [p.user?.firstName, p.user?.lastName, p.nameGiven].filter(Boolean) as string[]);
  const theLeadsRow = participants.find((p) => p.userId === ground.initiatorId)?.id ?? null;
  for (const o of moved) {
    const setBy = o.setByParticipantId ?? o.ownerParticipantId ?? theLeadsRow;
    const said = aCountThatMovedSaid(
      { name: String(o.name ?? ''), target: typeof o.target === 'number' ? o.target : null, count: o.count, prevCount: o.prevCount, direction: asADirection(o.direction) },
      {
        whose: !o.ownerParticipantId ? 'team' : o.ownerParticipantId === me?.id ? 'you' : { name: nameOf(o.ownerParticipantId) },
        /* The number aimed for only to the person who runs the check-in; a hidden target stays hidden. */
        againstTheAim: runsIt,
        about: {
          speaker: setBy ? labels.get(setBy) ?? null : null,
          holder: o.ownerParticipantId ? labels.get(o.ownerParticipantId) ?? null : null,
          setByTheHolder: anAimTheHolderSet(o, theLeadsRow),
        },
        aimAsTheReaderReadsIt: (inLabels) => yourOwnWhereYouAreTheSubject(withNames(inLabels, visible, labels.values(), { viewerLabel: readerLabel }), othersNames),
      },
    );
    if (said) lines.push(said);
  }

  /* What stopped being in the way, and what started to. A participant, only their own. */
  const rows = ((ground.dependencies ?? []) as any[])
    .filter((d) => readsTheWhole || d.fromParticipantId === me?.id)
    .filter((d) => d.fromParticipantId !== ground.initiatorId && (d.what ?? '').trim());
  const forWhat = (what: string) => (QUESTION_WORD.test(inASentence(what)) ? `for a decision on ${inASentence(what)}` : `for ${inASentence(what)}`);
  const onWhom = (d: any) =>
    d.onParticipantId && d.onParticipantId === me?.id ? ' on you'
      : d.onParticipantId ? ` on ${nameOf(d.onParticipantId)}`
        : (d.onLabel ?? '').trim() ? ` on ${aHolderSaidWithWhose((d.onLabel ?? '').trim(), d.fromParticipantId === me?.id ? null : nameOf(d.fromParticipantId), d.fromParticipantId === me?.id)}` : '';
  /* One sentence per thing, with everybody it is about: "Brian and Miriam are now waiting on you for …". */
  const said = (list: any[], now: 'no longer' | 'now') => {
    const groups = new Map<string, any[]>();
    for (const d of oneRowPerThing(list)) {
      const key = `${d.onParticipantId ?? (d.onLabel ?? '').toLowerCase()}::${norm(d.what)}`;
      groups.set(key, [...(groups.get(key) ?? []), d]);
    }
    for (const g of groups.values()) {
      const pids = [...new Set(g.map((d) => d.fromParticipantId))];
      const who = pids.length === 1 && pids[0] === me?.id ? 'You are'
        : `${andList(pids.map((pid) => (pid === me?.id ? 'you' : nameOf(pid))))} ${pids.length === 1 ? 'is' : 'are'}`;
      lines.push(`${who} ${now} waiting${onWhom(g[0])} ${forWhat(g[0].what)}.`);
    }
  };
  said(rows.filter((x) => x.status === 'CLEARED' && after(x.clearedAt)), 'no longer');
  const earlier = rows.filter((x) => !after(x.createdAt));
  said(rows.filter((x) => x.status !== 'CLEARED' && after(x.createdAt))
    .filter((d) => !earlier.some((x) => x.fromParticipantId === d.fromParticipantId && norm(x.what) === norm(d.what))), 'now');
  if (!lines.length) return null;
  const says = lines.slice(0, 2).join(' ');
  const also = lines.slice(2, 4).join(' ');
  return also ? { says, also } : { says };
}

/**
 * (b) WHAT ONLY THE PERSON WHO RUNS THE CHECK-IN CAN SETTLE. Null for anybody else.
 */
/** `upTo` is how many Today shows (eight); the weekly report asks for up to sixteen, so it can take one from each place (screen match). */
export async function forTheLeadFrom(prisma: any, groundId: string, l: Loaded, reader: Reader, upTo = 8, opts: { markTargetsSaidAgain?: boolean } = {}): Promise<ForTheLead[] | null> {
  const { ground, participants, nameOf } = l;
  if (ground.initiatorId !== reader.userId) return null;
  const lead = participants.find((p) => p.userId === reader.userId) ?? null;
  /* What Release 1 changes here (one wait said once, what changes said as the waiting person's, a side that said nothing left out) is read only where its switch is on. */
  const releaseOne = await theReleaseOneSalesBoardIsOn(prisma, (ground as any).organizationId).catch(() => false);
  /* A customer's own budget or approval is where a deal stands, not something for her to decide (final real-model check, item 2). */
  const salesHere = isASalesKind((ground as any).kindOfWork);
  const open = ((ground.dependencies ?? []) as any[])
    .filter((d) => d.status !== 'CLEARED' && (d.what ?? '').trim() && d.fromParticipantId !== lead?.id)
    .filter((d) => !notABlockerTheyRaised(d, { sales: salesHere, keepTheAsks: true, keepWhatCleared: true }));
  /* Newest row of each thing wins: a handoff somebody stopped calling blocking is not blocking. */
  const current = oneRowPerThing(open);
  const onTheLead = (d: any) => !!lead && d.onParticipantId === lead.id;
  const isADecision = (d: any) => d.blockerKind === 'DECISION';
  /* A decision waiting on a colleague is theirs to make; one waiting on nobody here is the lead's. */
  /* The same wait said again in other words ("a decision on the KES 4,500 price for Juja Hardware", "approval on the KES 4,500 price for 5 units",
     "an answer about the KES 4,500 price") is one thing to settle, said once (Drop Access run 1, item 19). */
  const theLeadsToSettle = current.filter((d) => onTheLead(d) || d.status === 'BLOCKING' || (isADecision(d) && !d.onParticipantId));
  const mine = releaseOne ? dedupeDependencies(theLeadsToSettle as any[]) as any[] : theLeadsToSettle;

  /* One item per thing, with everybody who is waiting for it. */
  const groups = new Map<string, any[]>();
  for (const d of mine) {
    const key = `${d.onParticipantId ?? (d.onLabel ?? '').toLowerCase()}::${norm(d.what)}`;
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  const out: (ForTheLead & { order: number })[] = [];
  for (const rows of groups.values()) {
    const d = rows[0];
    const waiting = [...new Set(rows.map((r) => r.fromParticipantId))].map((pid) => nameOf(pid));
    /* "my reminder" is the waiting person's, said to the lead as theirs: "a response to Aisha Kamau's reminder" (messages test, fourth run:
       Wanjiru's letter said "Decide what to do about a response to my reminder."). */
    const what = waiting.length === 1 && waiting[0] ? inASentence(String(d.what ?? '').replace(/\b(?:my|mine)\b/gi, `${waiting[0]}’s`)) : inASentence(d.what);
    const are = waiting.length === 1 ? 'is' : 'are both';
    const are3 = waiting.length > 2 ? 'are all' : are;
    let decide: string;
    let why: string;
    if (onTheLead(d)) {
      decide = isADecision(d) || QUESTION_WORD.test(what) ? `Decide ${QUESTION_WORD.test(what) ? what : `on ${what}`}.` : sentence(`Sort out ${what}`);
      why = `${andList(waiting)} ${are3} waiting on you for it.`;
    } else {
      decide = QUESTION_WORD.test(what) ? `Decide ${what}.` : `Decide what to do about ${what}.`;
      /* A thing the same as what is waited for is not said twice (request 107 b). */
      /* "my supervisor" is the waiting person's, named: "David Mwangi’s supervisor" (Hafsah, 19 October, point 6). */
      const onWho = d.onParticipantId ? nameOf(d.onParticipantId) : (theSameThing(d.onLabel, d.what) ? '' : aHolderSaidWithWhose((d.onLabel ?? '').trim(), waiting.length === 1 ? waiting[0] : null));
      why = `${andList(waiting)} cannot move until it is settled${onWho ? `, and it is waiting on ${onWho}` : ''}.`;
    }
    const thenAsSaid = rows.map((r) => (r.then ?? '').trim()).find(Boolean);
    const asTheirs = releaseOne ? whatChangesSaidAsTheirs(thenAsSaid ?? '', waiting.length === 1 ? waiting[0] : null) : thenAsSaid;
    /* Only a whole clause, with who and what happens: "it to close this week for sure" is not one (final real-model check, item 14). */
    const then = asTheirs && aWholeClause(asTheirs) ? asTheirs : null;
    out.push({
      id: `handoff-${d.id}`,
      decide,
      aboutIds: [d.id],
      why,
      ...(then ? { changes: `Once it is settled, ${inASentence(then).replace(/[.!?]+$/, '')}.` } : {}),
      order: onTheLead(d) ? 0 : 1,
    });
  }

  /* Where people said different things, one item per open difference on the stored report. */
  /*
   * A DIFFERENCE THAT IS ONLY A TARGET SAID AGAIN IS NOT ONE (point 9), on a sales check-in, as the board reads it: Grace's 40
   * each against the reps naming the team's 120 was "Confirm the individual sales target for each person" here and on the weekly
   * report after the board had dropped it. Left out where Release 1's switch is on; the weekly report keeps it marked and decides
   * at its read, so a week kept while the switch was on reads as before once it is off.
   */
  const sales = isASalesKind((ground as any).kindOfWork) ? { objectives: ((ground as any).objectives ?? []) as any[], leadRowId: lead?.id ?? null } : null;
  const differences = await whereWhatPeopleSaidDiffers(prisma, groundId, participants, lead, sales, { releaseOne });
  const leaveOut = !opts.markTargetsSaidAgain && differences.some((d) => d.onlyATargetSaidAgain) && releaseOne;
  out.push(...differences
    .filter((d) => !(leaveOut && d.onlyATargetSaidAgain))
    .map(({ onlyATargetSaidAgain, ...x }) => ({ ...x, ...(opts.markTargetsSaidAgain && onlyATargetSaidAgain ? { onlyATargetSaidAgain } : {}), order: 1 })));
  /* What the report keeps as still open without a disagreement, said as what it is (L8). */
  out.push(...(await whatTheReportKeepsStillOpen(prisma, groundId, participants, lead)).map((x) => ({ ...x, order: 1 })));

  /*
   * DECISION 57, ITEM 3, FROM LAYER 3 (F2, 2 November 2026). "After a pattern reaches the lead, they are nudged once to have the
   * conversation." The lead reads what the record shows about each person from layer 2, and the step that is hers to take is
   * layer 3's (praise, a conversation, a deadline, a plan, or firing when there are grounds), so that step is the nudge, with
   * the days and words it rests on. It goes away once she marks it talked through. Only where judgements of a person are on.
   */
  if (lead && (await thePersonJudgementsAreOn(prisma, (ground as any).organizationId ?? null))) {
    for (const person of await theNewestRecordOfEachPerson(prisma, groundId)) {
      if (person.participantId === lead.id) continue;
      for (const p of person.record.patterns.filter((x) => x.state === 'holds')) {
        const id = theIdOfAPatternAcrossTime(person.participantId, p.key);
        if (person.marks[id]?.talkedAboutAt) continue; // the nudge goes away once marked
        const step = person.interventions.find((i) => i.key === p.key && i.participantId === p.participantId && i.forWhom === 'the lead' && (i.state === 'open' || i.state === 'waiting for the lead'));
        if (step) out.push({ id: `pattern-talk-${id}`, decide: step.says, why: theInstancesAsSentences(p), order: 0 });
      }
    }
  }

  /*
   * DECISION 56, ITEM 1. A goal the lead wrote and has not told its person about yet, flagged here as
   * needing their attention: "Tell Tobi about the goal you set for the scheduling and the stock
   * counts. You have not told Tobi yet." - the person's name throughout, never a pronoun, and the
   * worded area (the-area-of-a-goal-is-worded-once.ts), never the raw sentence with its number.
   * Ordered with the other things only the lead can settle - first, since telling somebody a goal
   * exists is rarely something to leave for later.
   */
  /* Only goals the lead actually set, from the record: never a promise or a to-do (pilots after fixes, A2). */
  const untold = ((ground.personObjectives ?? []) as any[]).filter(aGoalTheLeadSetAndHasNotTold);
  for (const o of untold) {
    const name = nameOf(o.participantId);
    const area = await areaOfGoalOrFallback(prisma, o.text ?? '');
    const nudge = theLeadIsNudgedToTell(name, area, { releaseOne });
    /*
     * A WEEK ON, THE REMINDER IS STRONGER, ONCE, IN FULL SENTENCES. Item 4: once a week has passed
     * not told, the person has already been told plainly on their own board that a goal exists, with
     * no number - so the lead reads that this has now happened, and is reminded once to have the
     * actual conversation.
     */
    const why = aWeekHasPassedSinceNotTold(o)
      ? `${nudge.why} It has been a week, so ${name} has now been told that a goal exists, without any number. Talk it through with ${name} yourself.`
      : nudge.why;
    out.push({ id: `not-told-${o.id}`, decide: nudge.decide, why, order: 0 });
  }

  /* What the lead wrote down as still to decide. Their own note, read back only to them. */
  const notes = ((await prisma.groundContextItem?.findMany?.({
    where: { groundId, kind: 'DECISION', closedAt: null },
    select: { id: true, text: true },
    orderBy: { createdAt: 'asc' },
    take: 8,
  })?.catch?.(() => [])) ?? []) as { id: string; text: string }[];
  for (const n of notes) {
    const text = (n.text ?? '').trim();
    if (!text) continue;
    out.push({ id: `note-${n.id}`, decide: sentence(text), why: 'You wrote this down as still to decide.', order: 2 });
  }
  return out.sort((a, b) => a.order - b.order).slice(0, upTo).map(({ order: _o, ...rest }) => rest);
}

/**
 * THE OPEN DIFFERENCES, FOR THE LEAD. Built from the stored report's `divergences`: the report is
 * rewritten when something new comes in, so what is on it now is what is still open. Names go in
 * through `withNames`, as the lead's own report has them, and the lead's own side is "you".
 */
export async function whereWhatPeopleSaidDiffers(
  prisma: any, groundId: string, participants: any[], lead: any | null,
  /** On a sales check-in: the targets on record, so a difference that is only one of them said again is marked (point 9). */
  sales: { objectives: { target?: number | null; ownerParticipantId?: string | null }[]; leadRowId: string | null } | null = null,
  /** Release 1's switch is on for the check-in's organisation: a side that said nothing is left out. */
  opts: { releaseOne?: boolean } = {},
): Promise<ForTheLead[]> {
  const report = await prisma.report?.findUnique?.({ where: { groundId }, select: { divergences: true } })?.catch?.(() => null);
  const divs = (Array.isArray(report?.divergences) ? report.divergences : []) as any[];
  if (!divs.length) return [];
  /*
   * NO DIFFERENCE UNTIL TWO PEOPLE WHO CHECK IN HAVE ANSWERED (B-098), as the board says: "Groundwork needs to hear from at least two people before it
   * can show where they differ." Today said "Settle the difference between what you and Halima Yusuf said" when only Halima had answered, and the
   * board beside it had nothing to show. A lead who only manages, and her set-up conversation, are not two people answering.
   */
  const answered = await prisma.checkIn?.findMany?.({ where: { groundId, isSetup: false, status: 'COMPLETED' }, select: { participantId: true } })?.catch?.(() => null);
  if (Array.isArray(answered)) {
    const checkIn = new Set((participants as any[]).filter((p) => !p.managingOnly).map((p) => p.id));
    if (new Set(answered.map((a: any) => a.participantId).filter((id: string) => checkIn.has(id))).size < 2) return [];
  }
  const labels = labelsForParties(participants as any);
  const visible = namesVisibleTo(lead?.id ?? null, participants as any);
  const leadLabel = lead ? labels.get(lead.id) ?? null : null;
  const named = (t: unknown) => withNames(String(t ?? '').trim(), visible, labels.values(), { viewerLabel: leadLabel });
  const byLabel = new Map([...labels.entries()].map(([pid, label]) => [label.toLowerCase(), pid]));
  const sameTarget = sales
    ? theDifferencesThatAreOnlyATargetSaidAgain(divs, sales.objectives, sales.leadRowId, (label) => byLabel.get(label.trim().toLowerCase()) ?? null)
    : new Set<any>();
  /* A person correcting themselves is their latest word, not a difference (Drop Access short run, item 1; a-correction-is-their-latest-word). Release 1's sales check-in, as the board. */
  if (sales) {
    const corrections = await theCorrectionsOnTheCheckIn(prisma, groundId).catch(() => []);
    const whoIs = (label: string) => byLabel.get(label.trim().toLowerCase()) ?? whoIsBehindALabel(participants as any[], labels)(label);
    for (const d of divs) if (corrections.length && isOnlyACorrection(d, corrections, whoIs)) sameTarget.add(d);
  }
  const out: ForTheLead[] = [];
  divs.slice(0, 4).forEach((d, i) => {
    /* A side that said nothing is not one of the people who said different things (Mercy's empty side on the Drop Access bed). */
    const said = ((Array.isArray(d?.positions) ? d.positions : Array.isArray(d?.perspectives) ? d.perspectives : []) as any[])
      .filter((side) => !(opts.releaseOne && typeof side?.view === 'string' && !side.view.trim()));
    const sides = eachSideGetsSomebody(said, visible.keys());
    const who = [...new Set(sides.map((side) => {
      const l = String(side?.participantLabel ?? '').trim();
      if (leadLabel && l.toLowerCase() === leadLabel.toLowerCase()) return 'you';
      return visible.get(l) ?? '';
    }))];
    const knowsWho = sides.length >= 2 && who.length >= 2 && who.every(Boolean);
    const whoSaid = knowsWho ? atTheStart(andList(who)) : 'People in this check-in';
    const topic = named(d?.topic);
    const settledBy = named(d?.settledBy);
    const atStake = named(d?.atStake);
    /* The difference said the way the board says it, from the one writer (board/a-difference-said-once): each name with what that person
       said, where the lead may read every name; otherwise who saw it differently and about what. What would settle it is the thing to do. */
    const nameFor = (l: string) => (leadLabel && l.trim().toLowerCase() === leadLabel.toLowerCase() ? 'you' : visible.get(l.trim()));
    const theDifference = theDifferenceInOneSentence(
      { topic, positions: sides.map((side: any) => ({ participantLabel: side?.participantLabel, view: named(side?.view ?? side?.position) })) },
      whoSaid,
      nameFor,
    );
    out.push({
      id: `difference-${i + 1}`,
      /* The one sentence the board says for a difference (Hafsah, 30 October 2026: "Settle the difference between what you and
         Kwame said" sat beside the board's own sentence for the same thing). */
      decide: settledBy ? sentence(settledBy) : theDifference,
      why: settledBy ? theDifference : 'Nobody has said yet what would settle it.',
      ...(atStake ? { changes: sentence(atStake) } : {}),
      ...(sameTarget.has(d) ? { onlyATargetSaidAgain: true as const } : {}),
    });
  });
  return out;
}

/**
 * WHAT IS STILL OPEN WITHOUT A DISAGREEMENT, FOR THE LEAD (Msingi Foods round 2, L8). Baraka read "People said different things about
 * no individual depot target has been assigned" here and in his summary, when nobody had disagreed. The report now keeps such a thing
 * in `stillOpen`, in its own sentence, and it is said here as that sentence, with names in as the lead's report has them. Only the
 * ones the report says need the lead (round 6, A8): the rest stay on the board's own list.
 */
export async function whatTheReportKeepsStillOpen(prisma: any, groundId: string, participants: any[], lead: any | null): Promise<ForTheLead[]> {
  const report = await prisma.report?.findUnique?.({ where: { groundId }, select: { stillOpen: true } })?.catch?.(() => null);
  const open = ((Array.isArray(report?.stillOpen) ? report.stillOpen : []) as any[]).filter(theLeadIsNeeded);
  if (!open.length) return [];
  const labels = labelsForParties(participants as any);
  const visible = namesVisibleTo(lead?.id ?? null, participants as any);
  const leadLabel = lead ? labels.get(lead.id) ?? null : null;
  const named = (t: unknown) => withNames(String(t ?? '').trim(), visible, labels.values(), { viewerLabel: leadLabel });
  /* The item each point is about, only where it is still an item on this check-in (a folded or removed one is on no list). */
  const onRecord = [...new Set(open.slice(0, 4).map((o) => String(o?.about ?? '').trim()).filter(Boolean))];
  const items = new Set<string>(onRecord.length
    ? ((await Promise.resolve(prisma.workItem?.findMany?.({ where: { groundId, id: { in: onRecord } }, select: { id: true } })).catch(() => [])) ?? []).map((w: any) => w.id)
    : []);
  const out: ForTheLead[] = [];
  open.slice(0, 4).forEach((o, i) => {
    const says = named(o?.says);
    if (!says) return;
    const settledBy = named(o?.settledBy);
    const about = String(o?.about ?? '').trim();
    out.push({
      id: `still-open-${i + 1}`,
      decide: settledBy ? sentence(settledBy) : sentence(says),
      why: settledBy ? sentence(says) : 'Nobody has disagreed about this. It is still open.',
      ...(items.has(about) ? { aboutIds: [about] } : {}),
    });
  });
  return out;
}

/**
 * BOTH, FOR ONE READER OF THE LATEST REPORT. The fields are left out, not sent empty, where there is
 * nothing to say or the reader may not read them.
 */
export async function whatTodayReads(prisma: any, groundId: string, reader: Reader, opts: { everyThingForTheLead?: boolean; markTargetsSaidAgain?: boolean } = {}): Promise<{ sinceLast?: SinceLast; forTheLead?: ForTheLead[] }> {
  const l = await load(prisma, groundId);
  if (!l) return {};
  const sinceLast = await sinceLastFrom(prisma, groundId, l, reader);
  const forTheLead = await forTheLeadFrom(prisma, groundId, l, reader, opts.everyThingForTheLead ? 16 : 8, { markTargetsSaidAgain: opts.markTargetsSaidAgain });
  const today = await todayHeldToTheRecord(prisma, groundId, {
    ...(sinceLast ? { sinceLast } : {}),
    ...(forTheLead && forTheLead.length ? { forTheLead } : {}),
  });
  if (today.forTheLead) today.forTheLead = today.forTheLead.filter((f) => String(f?.decide ?? '').trim());
  if (!today.forTheLead?.length) delete today.forTheLead;
  return today;
}

/**
 * TODAY GOES THROUGH THE CREDIT, BLAME AND LABEL CHECK (Hafsah, 12 October, step 3: "Never invent credit or blame nobody gave"). Today's
 * lines are the code's own, built from the record, so its counts and dates are not read again here. What is read: a credit stands only
 * where a colleague's own words hold it, blame only as the speaker's account, and no label goes on a person. A lookup that fails serves
 * Today as it was.
 */
export async function todayHeldToTheRecord<T extends { sinceLast?: SinceLast; forTheLead?: ForTheLead[] }>(prisma: any, groundId: string, today: T): Promise<T> {
  if (!today || !Object.keys(today).length) return today;
  try {
    const full = await whatTheRecordHolds(prisma, { groundId, value: today });
    if (!full.people?.length) return today;
    /* No `people` and no `texts`: a place or a supplier Today names from the record is not read as a stranger, and its counts and
       dates are the code's own. Who the people are comes from their own words, for the label check. */
    const held: WhatTheRecordHolds = {
      blame: full.blame,
      theirOwnWords: (full.theirOwnWords ?? []).filter((w) => w.name !== 'the record'),
      reader: full.reader,
    };
    return everyLineTheFinalCheckPasses(today, held, { where: `Today for ground ${groundId}` }).value;
  } catch {
    return today;
  }
}

/**
 * A WHOLE CLAUSE: somebody or something, then what happens to it ("the school lead will convert", "it will count as 20 units sold", "The
 * reply can be filed."). Joseph's "I expect it to close this week for sure." was kept as "it to close this week for sure", and Grace's weekly
 * report read "Once it is settled, it to close this week for sure." A piece that starts with a bare verb ("file the affidavit", "reviewing
 * the draft") or has no verb after its subject ("it to close") is not said after "Once it is settled".
 */
export function aWholeClause(t: string): boolean {
  return /^(?:(?:the|a|an|this|that|their|his|her|its|our|my)\s+)?[\p{L}\d'’-]+(?:\s+(?:for|of|at|in|on)?\s*[\p{L}\d'’.,-]+){0,6}?\s+(?:will|would|can|could|is|are|was|were|has|have|had|should|may|might|must|counts?|goes|comes?|gets?|becomes?|starts?|moves?)\b/iu.test(String(t ?? '').trim())
    && !/^[\p{L}'’-]+\s+to\s+[\p{L}]+/iu.test(String(t ?? '').trim());
}

/**
 * WHAT CHANGES ONCE IT IS SETTLED, SAID AS THE WAITING PERSON'S (Drop Access short run, item 13). Joseph said "I'll ask Grace first
 * about the price, then I'll call him back.", and Grace's weekly report read "Once it is settled, I'll call him back.", Joseph's
 * own words in Groundwork's mouth, about somebody it never names. Their "I" is said as their name ("Joseph Kariuki will ..."); a
 * line that still leans on a "him", "her" or "them" nobody named, or that has no one person to say it as, is left out.
 */
export function whatChangesSaidAsTheirs(then: string, who: string | null): string | null {
  const t = String(then ?? '').trim();
  if (!t) return null;
  const FIRST = /(?<![\p{L}'’])(?:I|I['’](?:ll|m|d|ve)|my|me|we|our|us)(?![\p{L}'’])/u;
  const firstLower = /(?<![\p{L}'’])(?:my|me|we|our|us)(?![\p{L}'’])/iu;
  if (!FIRST.test(t) && !firstLower.test(t)) return t;
  if (!who) return null;
  const said = t
    .replace(/^I['’]ll\b/, `${who} will`).replace(/^I will\b/, `${who} will`).replace(/^I can\b/, `${who} can`)
    .replace(/^I['’]m\b/, `${who} is`).replace(/^I am\b/, `${who} is`).replace(/^I\b/, who)
    .replace(/(?<![\p{L}'’])my(?![\p{L}'’])/giu, 'their').replace(/(?<![\p{L}'’])me(?![\p{L}'’])/giu, 'them');
  /* Still somebody's "I" or "we" in the middle, or a "him" or "her" nobody named: it cannot stand on its own. */
  if (FIRST.test(said) || /(?<![\p{L}'’])(?:we|our|us)(?![\p{L}'’])/iu.test(said)) return null;
  if (/(?<![\p{L}'’])(?:him|her|he|she)(?![\p{L}'’])/iu.test(said)) return null;
  return said;
}
