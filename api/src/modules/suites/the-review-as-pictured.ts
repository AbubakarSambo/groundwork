/**
 * RELEASE 7: A REVIEW BUILT FROM CHECK-INS (release plan, Release 7; the Check-in Reports file's "A review built from check-ins").
 * The review a manager decides, drawn from the person's record over the whole period, judged against the direction in force at each
 * point (Release 6). Three readings side by side (outcome, adaptation, alignment), what they committed to and what became of it,
 * "Blocked, or dropped it?", their own view, and who decides. It is a draft; nothing here decides. It reads only the lines this reader
 * may already read (mayReadTheLine), never hours or leave, and says a pattern as a signal, never a label on the person. Where the record
 * cannot say, it says so and names who to ask.
 */
import type { ARecordLine } from './the-record-read-for-a-review';
import { theVaguePromiseIn, whatItWasSaid } from '../conversation/a-vague-promise-says-what-it-is';

export interface AGoalVersionRead { name: string; target: number | null; outcome: string; newName: string | null; newTarget: number | null; decidedAt: string; decidedBy: string }
export interface ADirectionChange { setAt: string; stops: { what: string; whoParticipantId?: string | null }[] }
export interface ALiveGoalRead { name: string; count: number; target: number | null }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayAndMonth = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const n = (x: number) => x.toLocaleString('en-GB');
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3).map((w) => w.replace(/s$/, '')));
const touches = (a: string, b: string) => { const A = words(a), B = words(b); return [...A].some((w) => B.has(w)); };
const alike = (a: string, b: string) => { const A = words(a), B = words(b); return [...A].filter((w) => B.has(w)).length >= 2; };
const clean = (w: string) => w.replace(/^[“"]|[”"]$/g, '').replace(/[.]+$/, '');

export function theReviewAsPictured(input: {
  lines: ARecordLine[]
  /** "you" for the person, else the person's first name. */
  who: string
  personFirst: string
  isThePerson: boolean
  deciderFirst: string | null
  /** Whether this reader is the one who decides it, so they read "you". */
  readerDecides?: boolean
  /**
   * WHERE THE REVIEW STANDS, from the review's own row (D-16-04, 20-day run: Lilian read "You decided it on 14 January" above "The
   * review is a draft. Lilian decides."). Null while nobody has decided it. `byFirst` is whoever has decided it now ("you" for the reader).
   */
  decided?: { byFirst: string | null; on: string; appealed: boolean } | null
  theirView: string | null
  /** The day a view given after the decision was added; and whether the person may still add one. */
  theirViewCameLater?: string | null
  mayAddTheirView?: boolean
  goalVersions: AGoalVersionRead[]
  directionChanges: ADirectionChange[]
  personParticipantIds: string[]
  liveGoals: ALiveGoalRead[]
}) {
  const { lines, who, personFirst, isThePerson } = input;
  const Who = who.charAt(0).toUpperCase() + who.slice(1);
  const their = isThePerson ? 'your' : 'their';
  const goals = lines.filter((l): l is Extract<ARecordLine, { kind: 'goal' }> => l.kind === 'goal');
  const commitments = lines.filter((l): l is Extract<ARecordLine, { kind: 'commitment' }> => l.kind === 'commitment');
  const blockers = lines.filter((l): l is Extract<ARecordLine, { kind: 'blocker' }> => l.kind === 'blocker');

  /* OUTCOME: did the work produce what was intended? Each goal against its target, with the target it had before the direction changed it. */
  const outcomeLines = goals.map((g) => {
    const was = input.goalVersions.find((v) => (v.newName && alike(v.newName, g.name)) || alike(v.name, g.name));
    const against = g.target !== null
      ? was && was.target !== null && was.target !== g.target ? `against a first target of ${n(was.target)} and a later one of ${n(g.target)}` : `against a target of ${n(g.target)}`
      : 'with no number set for it';
    return `${n(g.count)} on “${clean(g.name)}”, ${against}.`;
  });
  /*
   * EVERY COMMITMENT IS COUNTED, FROM THE TOTALS. The single lines are a few of them, the late ones first, so counting those told somebody who kept
   * most of what they said that they did a few of a dozen, and said there was none when one was open (the 27 December Busara recording).
   */
  const totals = lines.filter((l): l is Extract<ARecordLine, { kind: 'commitments' }> => l.kind === 'commitments');
  const of = (k: 'made' | 'done' | 'open', s?: 'DONE' | 'OPEN') => (totals.length ? totals.reduce((t, l) => t + l[k], 0) : commitments.filter((c) => !s || c.status === s).length);
  const made = of('made'), done = of('done', 'DONE'), open = of('open', 'OPEN');
  const outcome = outcomeLines.length ? outcomeLines.join(' ')
    : made && made === open ? `Nothing ${isThePerson ? 'you' : 'they'} said ${isThePerson ? 'you' : 'they'} would do is settled yet, so the outcome cannot be read from it.`
    : made ? `${Who} did ${n(done)} of the ${n(made)} things ${isThePerson ? 'you' : 'they'} said ${isThePerson ? 'you' : 'they'} would do.${open ? ` ${n(open)} ${open === 1 ? 'is' : 'are'} still open.` : ''}`
      : 'The record holds no goal and no commitment for this period, so the outcome cannot be read from it.';

  /* ADAPTATION: when the direction changed, did they notice and adjust? Read from what became of their goals, and how soon. */
  const change = input.directionChanges.slice().sort((a, b) => a.setAt.localeCompare(b.setAt)).pop() ?? null;
  let adaptation: string;
  if (!change) adaptation = 'The direction did not change in this period, so there was nothing new to adjust to.';
  else {
    const after = input.goalVersions.filter((v) => v.decidedAt >= change.setAt);
    const byThem = after.filter((v) => v.decidedBy === 'person' && v.outcome !== 'continued');
    if (byThem.length) {
      const days = Math.max(0, Math.round((Date.parse(byThem.map((v) => v.decidedAt).sort()[0]) - Date.parse(change.setAt)) / 86_400_000));
      adaptation = `When the direction changed on ${dayAndMonth(change.setAt.slice(0, 10))}, ${who} ${byThem.length === 1 ? `changed or stopped ${their} goal` : `changed or stopped ${byThem.length} of ${their} goals`} ${days === 0 ? 'the same day' : days === 1 ? 'the next day' : `within ${days} days`}.`;
    } else if (after.length) adaptation = `When the direction changed on ${dayAndMonth(change.setAt.slice(0, 10))}, ${who} kept ${their} goals as they were${after.some((v) => v.decidedBy === 'lead') ? ', and the lead changed some of them' : ''}.`;
    else adaptation = `The direction changed on ${dayAndMonth(change.setAt.slice(0, 10))}, and ${who} ${isThePerson ? 'have' : 'has'} not yet continued, changed or stopped ${their} goals.`;
  }

  /* ALIGNMENT: does the work now serve the current direction? A goal the brief stops, still on the board, says partly. */
  let alignment: string;
  if (!change) alignment = 'There is no company direction on record to check the work against.';
  else {
    const stillAgainst = input.liveGoals.filter((g) => change.stops.some((s) => alike(s.what, g.name) && (!s.whoParticipantId || input.personParticipantIds.includes(s.whoParticipantId))));
    alignment = stillAgainst.length
      ? `Partly. ${stillAgainst.map((g) => `“${clean(g.name)}”`).join(' and ')} ${stillAgainst.length === 1 ? 'is' : 'are'} still on the board, though the team's brief stops ${stillAgainst.length === 1 ? 'it' : 'them'}.`
      : 'Yes, as far as the record shows. Nothing the team’s brief stops is still among the goals.';
  }

  /* WHAT THEY COMMITTED TO, AND WHAT THEY DID: each commitment and what became of it, the clearest first. */
  const toneOf = { DONE: 'rec', NOT_DONE: 'con', DROPPED: 'att', OPEN: 'act' } as const;
  /* What "it" was, in their own words, where the check-in asked (a-vague-promise-says-what-it-is). Their promise is never reworded. */
  const itWas = (c: any) => { const w = whatItWasSaid(Who, theVaguePromiseIn(c.words)?.pronoun ?? 'it', c.whatItIs); return w ? `${w} ` : ''; };
  const committed = commitments.slice(0, 10).map((c) => ({
    title: clean(c.words).charAt(0).toUpperCase() + clean(c.words).slice(1),
    says: itWas(c) + (c.status === 'DONE' ? `Done${c.settledOn ? ` on ${dayAndMonth(c.settledOn)}` : ''}.` : c.status === 'NOT_DONE' ? `Not done${c.settledOn ? `, marked on ${dayAndMonth(c.settledOn)}` : ''}.` : c.status === 'DROPPED' ? 'Dropped later.' : 'Still open when the review started.'),
    tone: toneOf[c.status],
  }));

  /* BLOCKED, OR DROPPED IT? The situation where the record shows one (a wait on somebody else, or the direction changing the goal); otherwise not known, and who to ask. Never a judgement of character. */
  const blockedOrDropped = commitments.filter((c) => c.status === 'NOT_DONE' || c.status === 'DROPPED').slice(0, 6).map((c) => {
    const wait = blockers.find((b) => b.groundId === c.groundId && touches(b.what, c.words) && b.saidOn <= (c.settledOn ?? '9999') && (!b.clearedOn || b.clearedOn >= c.madeOn));
    const changedByDirection = change && input.goalVersions.some((v) => v.outcome !== 'continued' && alike(v.name, c.words));
    return {
      title: clean(c.words).charAt(0).toUpperCase() + clean(c.words).slice(1),
      says: wait ? `The situation, mostly. ${Who} ${isThePerson ? 'were' : 'was'} waiting on ${wait.onFirst ?? wait.onLabel ?? 'somebody else'} for ${clean(wait.what)}.`
        : changedByDirection ? 'The situation. The direction changed, and the goal it served was changed or stopped with it.'
          : isThePerson ? 'Not known from the record. Say what happened in your own view.' : `Not known from the record. Ask ${personFirst}.`,
      tone: wait || changedByDirection ? 'att' : 'act',
    };
  });

  /* THE EVIDENCE FOR EACH READING (Hafsah, 25 October: each shown separately, with its evidence, and no combined score). Lines from the record only. */
  const outcomeEvidence = [
    ...commitments.filter((c) => c.status === 'DONE').slice(0, 3).map((c) => `“${clean(c.words)}”, done${c.settledOn ? ` on ${dayAndMonth(c.settledOn)}` : ''}.`),
    ...commitments.filter((c) => c.status === 'NOT_DONE').slice(0, 2).map((c) => `“${clean(c.words)}”, not done.`),
  ];
  const adaptationEvidence = change
    ? input.goalVersions.filter((v) => v.decidedAt >= change.setAt).slice(0, 4).map((v) => `“${clean(v.name)}” was ${v.outcome === 'continued' ? 'kept' : v.outcome === 'changed' ? `changed${v.newName ? ` to “${clean(v.newName)}”` : ''}` : 'stopped'} on ${dayAndMonth(v.decidedAt.slice(0, 10))}, by ${v.decidedBy === 'person' ? (isThePerson ? 'you' : personFirst) : 'the lead'}.`)
    : [];
  const alignmentEvidence = change ? change.stops.slice(0, 3).map((x) => `The team’s brief stops “${clean(x.what)}”.`) : [];

  return {
    readings: [
      { label: 'Outcome', question: 'Did the work produce what was intended?', says: outcome, evidence: outcomeEvidence },
      { label: 'Adaptation', question: `Did ${who} notice new information and adjust well?`, says: adaptation, evidence: adaptationEvidence },
      { label: 'Alignment', question: `Does ${isThePerson ? 'your' : `${personFirst}’s`} work now serve the current direction?`, says: alignment, evidence: alignmentEvidence },
    ],
    committedHeading: isThePerson ? 'What you committed to, and what you did' : `What ${personFirst} committed to, and what ${personFirst} did`,
    committed,
    blockedOrDropped,
    ownViewHeading: isThePerson ? 'Your own view' : `${personFirst}’s own view`,
    /* Said from the review's state: once it is decided, a view not added is not still to come (D-16-04). A person's gender is never known, so never "their view". */
    ownView: input.theirView?.trim() ? `“${clean(input.theirView.trim())}.”${input.theirViewCameLater ? ` This was added on ${dayAndMonth(input.theirViewCameLater)}, after the decision.` : ''}`
      : input.decided ? (isThePerson ? `You did not add your own view before the decision.${input.mayAddTheirView ? ' You can still add it.' : ''}` : `${personFirst}’s own view was not added before the decision.`)
        : isThePerson ? 'You have not added your own view yet.' : `${personFirst}’s own view is not in yet.`,
    ...theStageSaid(input),
  };
}

/**
 * WHO DECIDES, AND WHERE IT STANDS, said from the review's state and nothing else (D-16-04). Before the decision: who decides, and
 * whether the person's own view is in yet, so it is asked for before anyone decides. After it: who decided and on which day.
 */
function theStageSaid(input: Parameters<typeof theReviewAsPictured>[0]): { decidesHeading: string; decides: string } {
  const { personFirst, isThePerson } = input;
  const d = input.decided ?? null;
  if (d) {
    const by = d.byFirst?.trim() || null;
    const By = by === 'you' ? 'You' : by;
    const after = isThePerson
      ? (d.appealed ? 'You have appealed it.' : 'You can read the decision and the reasons, and you can appeal.')
      : `${personFirst} reads the decision and the reasons${d.appealed ? ', and has appealed it.' : ', and can appeal.'}`;
    return {
      decidesHeading: By ? `${By} decided` : 'Decided',
      decides: `${By ? `${By} decided this review` : 'This review was decided'} on ${dayAndMonth(d.on)}. ${after}`,
    };
  }
  const decider = input.readerDecides ? 'you' : input.deciderFirst?.trim() || null;
  const Decider = decider === 'you' ? 'You' : decider ?? 'Whoever writes it';
  const hasView = !!input.theirView?.trim();
  const view = isThePerson
    ? (hasView ? 'You have added your own view.' : `Add your own view before ${decider ?? 'the decision'}${decider ? ' decides' : ''}.`)
    : hasView ? `${personFirst}’s own view is in.`
      : `${personFirst}’s own view is not in yet, so ${decider === 'you' ? 'ask for it before you decide' : 'it should be asked for before the decision'}.`;
  const then = isThePerson ? 'You then read the decision and the reasons, and you can appeal.' : `${personFirst} then reads the decision and the reasons, and can appeal.`;
  return {
    decidesHeading: `${Decider} ${decider === 'you' ? 'decide' : 'decides'}`,
    decides: `Nobody has decided this review yet. ${Decider} ${decider === 'you' ? 'decide' : 'decides'} and ${decider === 'you' ? 'give' : 'gives'} the reasons. ${view} ${then}`,
  };
}
