import { theCheckInsSaid } from './a-day-they-checked-in';
import { CHECK_INS_BEFORE_A_PATTERN } from '../patterns/patterns-across-the-assessments';
import type { AStoredPersonsRecord } from './the-persons-record-store';
import { WHAT_SHOWS_A_PROVED_LINE, type HowALineWasProved } from './the-proof-on-each-item';
import { theOneThingToCoach, theCoachingLine, type ACoaching, type AThingToCoach, type AClaim } from './the-persons-record';
import { theRecordInWords, theCoachingInWords, whatTheirCheckInsNeed, aClaimSaidFor, type TheRecordInWords, type APartOfTheRecord } from './the-persons-record-in-words';

/**
 * WHAT THE LEAD READS ABOUT EACH PERSON (Groundwork does the managing, part 2; Hafsah, 21 October 2026: "The lead reads the morning
 * summary and the weekly report, acts on what needs him, and about once a month looks properly at the board to make tough decisions
 * about his team. He needs to see who is really delivering and who isn't being honest.").
 *
 * Read only from each person's stored record (the-persons-record-store.ts) and what the lead's board already serves her. Nothing here
 * is rebuilt on opening a page, and nothing is a score or a label on a person: every sentence says what happened, with the days and
 * their own words beside it.
 *
 * THREE READINGS, EACH FOR THE LEAD ALONE (the callers serve them only to the person who runs the check-in):
 *  - WHO GROUNDWORK COULD NOT MOVE (the morning summary and the weekly letter). Only where Groundwork already coached the person in
 *    their check-ins, read it again after a check-in since, and found it the same or worse. Then the lead is told what happened, what
 *    Groundwork already tried, and the one move ("so call Joseph"). Before that, it is Groundwork's to manage and the lead is not told.
 *  - WHAT THEY DELIVERED, WITH PROOF (the board): deals won, with what shows each one, and what they said was done that nothing shows.
 *  - WHERE THEY STAND (the board): what happened, from their record, then what would change it and what Groundwork already did. Never
 *    a label on the person. A plan or an exit is the lead's decision, never Groundwork's, so neither is ever suggested. Built only
 *    where the organisation keeps judgements of a person on (person-judgements.ts): the callers do not call it otherwise.
 */

export type AKindOfCheckIn = 'sales' | 'collections' | 'matter';

/**
 * THE COACHING GROUNDWORK GAVE THAT HAS NOT WORKED, the point where the lead is told: read again after their check-ins since, and the same
 * or worse. On what they said (proof, a figure that changed), one check-in since is enough, because the lead's numbers rest on it; on
 * anything else, two, because one late or vague check-in is still Groundwork's to coach.
 */
export function theCoachingThatDidNotWork(coaching: readonly ACoaching[]): ACoaching | null {
  return [...coaching].reverse().find((c) => !c.done && !!c.since && (c.outcome === 'the same' || c.outcome === 'worse')
    && (c.about === 'proof' || c.about === 'changes' || (c.since.sessions?.length ?? 0) >= 2)) ?? null;
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** What they said was sold, paid or signed, in the words that fit the kind: "a client had paid" on fee notes. */
function whatTheySaid(claims: readonly AClaim[], kind: AKindOfCheckIn): string {
  const kinds = new Set(claims.map((c) => c.kind));
  if (kinds.size === 1 && kinds.has('payment')) return kind === 'sales' ? 'a customer had paid' : 'a client had paid';
  if (kinds.has('payment')) return 'something was sold or paid';
  return 'something was sold or signed';
}

/**
 * ONE LINE FOR THE LEAD'S MORNING ABOUT ONE PERSON GROUNDWORK COULD NOT MOVE, or null. "Joseph said 3 times that something was sold or
 * paid, with nothing on file to show it, and took 2 of those back later. Groundwork asked for the proof and has coached Joseph on it
 * since Monday 12 October, and nothing has changed, so call Joseph."
 */
export function whoGroundworkCouldNotMove(stored: AStoredPersonsRecord | null | undefined, name: string, kind: AKindOfCheckIn): string | null {
  if (!stored || !name) return null;
  const c = theCoachingThatDidNotWork(stored.coaching ?? []);
  if (!c) return null;
  const r = stored.record;
  const s = r.summary;
  const since = `since ${c.givenOn}`;
  const after = c.outcome === 'worse' ? 'it has got worse' : 'nothing has changed';
  const coached = `Groundwork has coached ${name} on it ${since}, and ${after}, so call ${name}.`;
  switch (c.about) {
    case 'proof': {
      const unproven = r.claims.filter((x) => !x.proven);
      if (!unproven.length) return null;
      const back = unproven.filter((x) => !!x.takenBack).length;
      const asked = unproven.some((x) => x.askedForProof);
      /* Run 8: "so call Asha" was said of somebody who answered every round and never took anything back. Without a claim taken back, this is a gap in
       * the proof, so it says what is missing and what would settle it. Only a claim the person took back is about the person. */
      if (!back) {
        return `${name} said ${times(unproven.length)} that ${whatTheySaid(unproven, kind)}, and nothing on file shows it. Groundwork ${asked ? 'asked for the proof and has coached' : 'has coached'} ${name} ${since}, and it has not come. A slip, a bank or M-Pesa message or a signed order for ${unproven.length === 1 ? 'it' : 'any of them'} would settle it.`;
      }
      return `${name} said ${times(unproven.length)} that ${whatTheySaid(unproven, kind)} with nothing on file, and took ${back} back later. Groundwork ${asked ? 'asked for the proof and has coached' : 'has coached'} ${name} ${since}, and ${after}, so call ${name}.`;
    }
    case 'changes': {
      const one = r.changes.filter((x) => !x.putRight && x.what === 'units').pop();
      if (!one) return null;
      return `${name}'s figure for ${one.about} went from ${one.from} units on ${one.fromOn} to ${one.to} units on ${one.toOn}, with nothing said about why. ${coached}`;
    }
    case 'promises': {
      const due = s.keptOnTime + s.keptLate + s.notDone + s.late;
      return `${name} has not kept ${s.notDone + s.late} of the ${due} promises that came due. ${coached}`;
    }
    case 'focus': {
      const one = r.focus.filter((f) => f.canBuy === 'not now').sort((a, b) => b.sessions.length - a.sessions.length)[0];
      if (!one) return null;
      return `${name} has spent ${one.sessions.length} check-ins on ${one.deal}, which cannot buy now. ${coached}`;
    }
    case 'check-ins':
      return `${theCheckInsSaid(name, { done: s.checkInsDone, due: s.checkInsDue, onTime: s.checkInsOnTime, specific: s.checkInsSpecific, notReadYet: s.checkInsNotReadYet, beingRead: s.checkInsBeingRead, started: s.checkInsStarted })} ${coached}`;
  }
  return null;
}

/* ------------------------------------------------------------------------------------------------ where they stand */

export type AStanding = 'doing well' | 'improving' | 'needs coaching' | 'needs a hard conversation' | 'too early to say';

/** What a plan to help them would start from, said as something to get better at. */
const THE_SKILL: Record<AThingToCoach, string> = {
  proof: 'adding proof when saying something is done',
  changes: 'saying so when a figure changes',
  promises: 'keeping promises, and saying early when a date will move',
  focus: 'spending time on deals that can buy',
  'check-ins': 'checking in on time and naming the item, what changed and the day',
};
/** Which part of the record in words holds the evidence for one thing. */
const THE_PART: Record<AThingToCoach, RegExp> = {
  proof: /^What .+ said and what shows it$/,
  changes: /^Figures that changed$/,
  promises: /^Promises$/,
  focus: /^Where .+ time went$/,
  'check-ins': /check-ins$/,
};

export interface WhereTheyStand {
  /** Which reading it is, for the page and the suggestions beside it. Never shown to anybody: what is shown is `says`. */
  standing: AStanding;
  /** What happened, from their record, in one full sentence or two: "Kito did four of four check-ins, three of them on time. Two of them
   *  named the item, what changed and the day." Never a label on the person. */
  says: string;
  /** What would change it, and what Groundwork already did about it, one full sentence each. */
  evidence: string[];
  /** The one thing it is about, where it needs work. */
  about?: AThingToCoach;
  /** What to coach them towards and the one small step, as the model wrote them from their record (the-coaching-in-our-own-words.ts). */
  coach?: { towards: string; step: string };
}

/**
 * What a plan to help them would start from: what to coach them towards as the model wrote it from their record, where it did, or "Help Joseph
 * with adding proof when saying something is done." On check-ins, only the part that fell short (R12-19: "checking in on time" was said of
 * Joseph, who was on time every week).
 */
export function aPlanToHelpWith(name: string, about: AThingToCoach, stand?: Pick<WhereTheyStand, 'coach'> | null, summary?: AStoredPersonsRecord['record']['summary'] | null): string {
  if (stand?.coach?.towards) return stand.coach.towards;
  const need = about === 'check-ins' && summary ? whatTheirCheckInsNeed(summary) : [];
  const skill = need.length ? (need.length > 1 ? `${need.slice(0, -1).join(', ')} and ${need[need.length - 1]}` : need[0]) : THE_SKILL[about];
  return `Help ${name} with ${skill}.`;
}

/**
 * WHAT HAPPENED, AT THE TOP OF A PERSON'S PART OF THE BOARD, or null where nothing is on record yet. No labels on people (CLAUDE.md;
 * Msingi round 3, L7: "Kito needs coaching on naming the item, what changed and the day" and "Tobi needs coaching on checking in every
 * time"): the line says what happened, from their record, then what would change it and what Groundwork already did. Which reading it is
 * (`standing`) is kept for the page and for whether praise is suggested, never said. In this order:
 *  - where Groundwork coached them and it did not work, on what they said (proof, a figure that changed), or on anything else after two
 *    of their check-ins since: that part of their record, what would change it, the coaching and how it went;
 *  - where Groundwork is coaching them on one thing now, or the record says it needs work and nothing was coached yet: the same;
 *  - where something falls short but not yet enough to coach on, or after a single check-in: it is too early to say, with the facts;
 *  - otherwise what went well, and the coaching that worked.
 */
export function whereTheyStand(stored: AStoredPersonsRecord | null | undefined, name: string, label: string): WhereTheyStand | null {
  if (!stored || !name) return null;
  const r = stored.record;
  const s = r.summary;
  if (!s.claims && !s.checkInsDue && !s.promisesDue && !s.blockersRaised) return null;
  const words = theRecordInWords(r, stored.coaching, { self: false, firstName: name }, label);
  const partOf = (about: AThingToCoach) => words.parts.find((p) => THE_PART[about].test(p.heading)) ?? null;
  const partSays = (about: AThingToCoach) => partOf(about)?.says ?? null;
  const coachingSaid = (c: ACoaching) => { const w = theCoachingInWords(c, { self: false, firstName: name }); return [w.said, w.since]; };
  const coaching = stored.coaching ?? [];
  const open = [...coaching].reverse().find((c) => !c.done) ?? null;
  const failed = theCoachingThatDidNotWork(coaching);
  const tooEarly = `It is too early to say how ${name} is doing.`;
  /* The first fact is the line; the rest sit beside it. */
  const fromTheRecord = (standing: AStanding, facts: (string | null | undefined)[], about?: AThingToCoach): WhereTheyStand => {
    const [says, ...evidence] = facts.filter((x): x is string => !!x);
    return { standing, says: says ?? tooEarly, evidence, ...(about ? { about } : {}) };
  };
  /* Where the model wrote the coaching from their record, its sentences are the line: what happened, what to coach them towards and the step. */
  const whatNeedsWork = (standing: AStanding, about: AThingToCoach, c: ACoaching | null) => c?.worded
    ? { ...fromTheRecord(standing, [c.worded.happened, c.worded.towards, c.worded.step, ...(c.outcome ? coachingSaid(c) : [])], about), coach: { towards: c.worded.towards, step: c.worded.step } }
    : fromTheRecord(standing, [partSays(about), partOf(about)?.toChange, ...(c ? coachingSaid(c) : [])], about);

  if (failed) return whatNeedsWork('needs a hard conversation', failed.about, failed);
  if (open) return whatNeedsWork('needs coaching', open.about, open);
  const next = theOneThingToCoach(r);
  if (next) return whatNeedsWork('needs coaching', next, null);
  const worked = [...coaching].reverse().find((c) => c.outcome === 'better') ?? null;
  const theGood = (['proof', 'promises', 'check-ins'] as AThingToCoach[]).map(partSays).filter((x): x is string => !!x);
  /*
   * NOTHING GOOD IS SAID WHERE SOMETHING FALLS SHORT (final real-model check, item 5). Peter answered on Monday and none of the days after,
   * and his board said he was doing well beside "Peter did one of two check-ins". Brian's said it beside a promise past its day. Where the
   * record holds something that fell short but not yet enough to coach on, it is too early to say, and the facts are given as they are.
   */
  const kept = s.keptOnTime + s.keptLate;
  const shortOf = (['proof', 'promises', 'changes', 'check-ins'] as AThingToCoach[]).filter((a) =>
    a === 'proof' ? s.claims > 0 && s.proven / s.claims < 0.5
      : a === 'promises' ? s.late + s.notDone > kept
      : a === 'changes' ? s.changed > 0
      : s.checkInsDue > 0 && (s.checkInsDue - s.checkInsDone >= 2 || s.checkInsDone / s.checkInsDue < 0.75));
  if (shortOf.length) {
    const facts = (['proof', 'promises', 'changes', 'check-ins'] as AThingToCoach[]).map(partSays).filter((x): x is string => !!x);
    return { standing: 'too early to say', says: tooEarly, evidence: [...(worked ? coachingSaid(worked) : []), ...facts].slice(0, 4) };
  }
  if (worked) return fromTheRecord('improving', [...coachingSaid(worked), ...theGood].slice(0, 4));
  /* Nothing is read into a person after one check-in (batch 2, group 2; staging S4, "Remy is doing well" after his first): a reading needs
     instances over time, the same number of check-ins the pattern layer needs before it names a pattern. */
  if (s.checkInsDone < CHECK_INS_BEFORE_A_PATTERN) return { standing: 'too early to say', says: tooEarly, evidence: theGood.slice(0, 3) };
  return fromTheRecord('doing well', theGood.slice(0, 3));
}

/**
 * WHAT TO COACH THEM TOWARDS, AND ONE SMALL STEP, AS THE LEAD READS IT IN CHAT (channels month, run 12, R12-19; decisions 55, 57 and 67).
 * Joseph answered "All good on our side" and "Fine" week after week, and Amani's weekly summary and Ask named it without ever saying what to
 * coach him towards or one small step: the coaching lived on the board alone. This is the board's own reading (whereTheyStand above, and the
 * coaching Groundwork gave, from the person's stored record), said whole: what happened, the coaching Groundwork already gave and how it went, what to coach the person
 * towards in one sentence, and the one small step, in the same words Groundwork coaches them with. Null where nothing needs coaching.
 * For whoever runs the check-in alone: the callers serve it to nobody else.
 */
export function whatToCoachThemTowards(stored: AStoredPersonsRecord | null | undefined, name: string, label: string, sales = true): string | null {
  const stand = whereTheyStand(stored, name, label);
  if (!stored || !stand?.about || (stand.standing !== 'needs coaching' && stand.standing !== 'needs a hard conversation')) return null;
  /* The model's sentences, the same ones the board shows, where it wrote them. */
  if (stand.coach) return [stand.says, ...stand.evidence].join(' ');
  const given = [...(stored.coaching ?? [])].reverse().find((c) => !c.done && c.about === stand.about);
  const step = given?.said?.trim() || theCoachingLine(stored.record, stand.about, sales);
  /* What happened, and the coaching Groundwork already gave with how it went; what would change it is the step itself, so it is said once. */
  const coached = given ? theCoachingInWords(given, { self: false, firstName: name }) : null;
  return [stand.says, ...(coached ? [coached.said, coached.since] : []), `${aPlanToHelpWith(name, stand.about, null, stored.record.summary).replace(/^Help (\S+) with /, 'Coach $1 towards ')}`, `One small step ${name} could take is this. ${step}`].join(' ');
}

/* ------------------------------------------------------------------------------------------------ what they delivered, with proof */

export interface WhatTheyDelivered {
  heading: string;
  /** What is won or done with something on file that shows it, one sentence each. */
  proven: string[];
  /** What they said was won or done that nothing on file shows yet, one sentence each. */
  onlySaid: string[];
  empty: string | null;
}

const A_DEPOSIT = /\bdeposit\b/i;
const amountOf = (r: any): string | null => {
  const f = r?.fields ?? {};
  const v = String(r?.value ?? f.Value ?? '').trim();
  if (v && /\d/.test(v) && !A_DEPOSIT.test(v)) return v;
  const q = String(f.Quoted ?? '').trim();
  return q && /\d/.test(q) ? q : null;
};
const unitsOf = (r: any): number | null => { const n = Number(String(r?.fields?.Units ?? '').replace(/[^\d]/g, '')); return n > 0 ? n : null; };

/** What shows a won deal, from the board's own row, or the latest proven claim about it: "the M-Pesa code RCD8M1LS4W", "a payment record". */
function whatShowsIt(row: any, claims: readonly AClaim[], name: string): string | null {
  const said = [...claims].reverse().find((c) => c.proven && c.about && String(c.about).toLowerCase() === String(row?.name ?? '').toLowerCase());
  if (said?.proofSays) return said.proofSays.replace(/^A document you added$/, `a document ${name} added`).replace(/^A reference you typed$/, `a reference ${name} typed`).replace(/^A colleague confirmed it$/, 'a colleague’s confirmation').replace(/^The /, 'the ').replace(/^A /, 'a ');
  if (row?.mpesaCode) return `the M-Pesa code ${row.mpesaCode}`;
  if (row?.paymentRecord) return 'a payment record';
  if (row?.signedOrder) return 'a signed order';
  return null;
}

/**
 * WHAT ONE PERSON DELIVERED, WITH PROOF. On a sales check-in, the deals the lead's board serves as theirs: each one won, with its amount
 * and what shows it, and each one said to be won that nothing shows. On any other check-in, what they said was paid, signed or done,
 * with what shows it, from their record. The heading says it by their role: "What Njeri recorded as paid, with proof".
 */
/** A line of theirs the record holds as proved (its standing), with what proves it: a document they sent, or the person who received it. */
/** One thing the record holds as proved (the-proof-on-each-item.ts, theThingsProved): said by `lineId`, with every line resting on the same proof. */
export interface ALineTheRecordProves { lineId: string; said: string; on: string; proved: HowALineWasProved; lineIds?: string[] }

export function whatTheyDelivered(o: { participantId: string; name: string; role: string | null; kind: AKindOfCheckIn; board: any; stored: AStoredPersonsRecord | null; proved?: readonly ALineTheRecordProves[] }): WhatTheyDelivered {
  const claims = o.stored?.record.claims ?? [];
  if (o.kind === 'sales') {
    const rows: any[] = ((o.board?.workRecords ?? []) as any[]).filter((s) => s?.section === 'Deal grid').flatMap((s) => (s.rows ?? []) as any[])
      .filter((r) => (r.kind ?? 'deal') === 'deal' && r.ownerParticipantId === o.participantId);
    const proven = rows.filter((r) => r.group === 'won').map((r) => {
      /* What was sold, as its payment shows it (polish round 15, U14: Juja Hardware's 2 units, not the 5 Joseph asked a price for). */
      const sold = r.soldFields ? { ...r, value: null, fields: r.soldFields } : r;
      const amount = amountOf(sold);
      const units = unitsOf(sold);
      /* A deposit only is said as a deposit, with the code that shows it, never "a payment record" (final real-model check, item 10). */
      if (r.deposit?.says) {
        const code = r.mpesaCode ? `, and the M-Pesa code ${r.mpesaCode} shows it` : '';
        return `${r.name} is won${units ? ` for ${units} ${units === 1 ? 'unit' : 'units'}` : ''} on a deposit${code}. ${r.deposit.says}`;
      }
      const shows = whatShowsIt(r, claims, o.name);
      return `${r.name} is won${units ? ` for ${units} ${units === 1 ? 'unit' : 'units'}` : ''}${amount ? `${units ? ' at' : ' for'} ${amount}` : ''}${shows ? `, and ${shows} shows it` : ''}.`;
    });
    const onlySaid = rows.filter((r) => r.group === 'said-won').map((r) => {
      const amount = amountOf(r);
      return `${o.name} said ${r.name} is won${amount ? ` for ${amount}` : ''}, and nothing on file shows it yet.`;
    });
    return { heading: `What ${o.name} won, with proof`, proven, onlySaid, empty: proven.length || onlySaid.length ? null : `${o.name} has no deal won on record yet.` };
  }
  const who = { self: false, firstName: o.name };
  const role = String(o.role ?? '');
  const ofOneKind = /account/i.test(role) ? `What ${o.name} recorded as paid, with proof`
    : /paralegal/i.test(role) ? `What ${o.name} filed and followed up, with proof`
    /* A borrower repays a loan; they do not collect it (browser test: "What Achieng collected, with proof"). */
    : /borrower/i.test(role) ? `What ${o.name} repaid, with proof`
    : o.kind === 'collections' ? `What ${o.name} collected, with proof`
    : null;
  const heading = ofOneKind ?? `What ${o.name} delivered, with proof`;
  /*
   * WHAT THEY DELIVERED IS EVERY LINE THE RECORD HOLDS AS PROVED (20-day run, retest 7, D-12-R3-02). Mercy's stamped bank letter proved "the
   * committee opened its account at the Kabarnet branch", and her part said "Nothing Mercy said was paid, signed or done is on record yet":
   * only a line worded as a sale or a payment was read. A line's standing is the one owner of whether it is proved. A heading that names one
   * kind of work (what Njeri recorded as paid) keeps to that kind.
   */
  /*
   * EACH THING ONCE, AND A THING THE OWNER PROVED IS PROVED (fix plan 14, T4; fix plan 15, U4). What they proved is the things the one owner
   * of proof counts (theThingsEachPersonProved), however many lines rest on each: Mercy's bank letter, sent again eight times, is one. A
   * claim in their stored record is said in its own words, proved where its record says so (a payment filed on its item, a code they typed)
   * or where its line is one of the owner's things. A thing whose line was a claim marked not proved was dropped, and the claim said as only
   * said, so Peter's part said 1 delivered with proof while the owner, the weekly report and Ask counted 2 (D-12-R14-05).
   */
  const thingOf = new Map<string, ALineTheRecordProves>();
  for (const l of o.proved ?? []) for (const id of l.lineIds ?? [l.lineId]) thingOf.set(id, l);
  const seen = new Set<string>();
  const once = (key: string) => (seen.has(key) ? false : (seen.add(key), true));
  const ofTheOwner = (c: AClaim) => thingOf.get(c.lineId);
  const asProved = claims.filter((c) => c.proven || ofTheOwner(c))
    .map((c) => (c.proven ? c : ({ ...c, proven: true, proofSays: WHAT_SHOWS_A_PROVED_LINE[ofTheOwner(c)!.proved] } as AClaim)));
  const provenClaims = asProved.filter((c) => once(ofTheOwner(c)?.lineId ?? c.lineId));
  const provedToo = ofOneKind ? [] : (o.proved ?? []).filter((l) => once(l.lineId))
    .map((l) => aClaimSaidFor({ on: l.on, said: l.said, proven: true, proofSays: WHAT_SHOWS_A_PROVED_LINE[l.proved], takenBack: null } as unknown as AClaim, who));
  const proven = [...provenClaims.map((c) => aClaimSaidFor(c, who)), ...provedToo];
  const onlySaid = claims.filter((c) => !c.proven && !ofTheOwner(c)).map((c) => aClaimSaidFor(c, who));
  return { heading, proven, onlySaid, empty: proven.length || onlySaid.length ? null : `${o.name} has not said that anything was paid, signed or done yet.` };
}

/* ------------------------------------------------------------------------------------------------ the weekly letter */

/**
 * What moved this week with proof, at most `atMost`, the latest kept, said in the order it happened: what they said, in their words and
 * with the day, and what shows it. The same customer said twice on one day by one person is said once, in the fuller words.
 */
export function whatMovedWithProof(people: { name: string; stored: AStoredPersonsRecord | null }[], since: Date, until: Date, atMost = 5): string[] {
  const out = new Map<string, { at: number; c: AClaim; name: string }>();
  for (const p of people) {
    for (const c of p.stored?.record.claims ?? []) {
      const at = new Date(c.at).getTime();
      if (!c.proven || at < since.getTime() || at > until.getTime()) continue;
      /* One thing said once a day: Kevin's "Jane paid a deposit of KES 15,000 yesterday", kept from two check-ins on Thursday, names no deal and read twice. */
      const key = c.about ? `${p.name}|${c.about}|${c.on}` : `${p.name}|${String(c.said ?? '').trim().toLowerCase()}|${c.on}`;
      const had = out.get(key);
      if (!had || c.said.length > had.c.said.length) out.set(key, { at, c, name: p.name });
    }
  }
  return [...out.values()].sort((a, b) => a.at - b.at).slice(-atMost).map((x) => aClaimSaidFor(x.c, { self: false, firstName: x.name }));
}

/** The evidence behind what they said with nothing on file: their latest claims in their words with the day, what they took back, once each, and a figure that changed. */
function theProofEvidence(stored: AStoredPersonsRecord, name: string, words: TheRecordInWords, atMost = 4): string[] {
  const q = (t: string) => `“${String(t ?? '').trim().replace(/^[“"]|[”"]$/g, '')}”`;
  const out: string[] = [];
  const said = new Set<string>();
  for (const c of [...stored.record.claims].filter((x) => !x.proven).reverse()) {
    out.push(`On ${c.on} ${name} said ${q(c.said)}${c.takenBack ? '' : ' Nothing on file shows it yet.'}`);
    if (c.takenBack && !said.has(c.takenBack.lineId)) { said.add(c.takenBack.lineId); out.push(`On ${c.takenBack.on} ${name} said ${q(c.takenBack.said)}`); }
  }
  const figure = (words.parts.find((x) => /^Figures that changed$/.test(x.heading))?.evidence ?? []).find((e) => !/put the figure/.test(e));
  return [...out.slice(0, figure ? atMost - 1 : atMost), ...(figure ? [figure] : [])];
}

/**
 * WHO NEEDS THE LEAD THIS WEEK, WITH THE EVIDENCE: the person Groundwork could not move, then the lines behind it, with the days and
 * their words (at most three), so the lead can see what was said against what was proved.
 */
export function whoNeedsYouThisWeek(people: { name: string; stored: AStoredPersonsRecord | null }[], kind: AKindOfCheckIn, label: string): { says: string; evidence: string[] }[] {
  const out: { says: string; evidence: string[] }[] = [];
  for (const p of people) {
    const says = whoGroundworkCouldNotMove(p.stored, p.name, kind);
    if (!says || !p.stored) continue;
    const c = theCoachingThatDidNotWork(p.stored.coaching)!;
    const words: TheRecordInWords = theRecordInWords(p.stored.record, p.stored.coaching, { self: false, firstName: p.name }, label);
    const part: APartOfTheRecord | undefined = words.parts.find((x) => THE_PART[c.about].test(x.heading));
    out.push({ says, evidence: c.about === 'proof' ? theProofEvidence(p.stored, p.name, words) : (part?.evidence ?? []).filter((e) => !/ shows it\.$/.test(e)).slice(0, 3) });
  }
  return out;
}

