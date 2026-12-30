import { b, button, headline, quoted, rows, say, sayAll, t, type AWrittenEmail } from '../email/the-email-parts';
import { ABOUT_HOW_LONG } from '../../common/how-long-a-check-in-takes';
import { namesWithTheRestCounted } from '../engagement/a-name-to-call-them';
import { aNumberInWords } from '../engagement/a-number-in-words';
/**
 * THE CHASING BELONGS TO WHOEVER SET THE WORK UP.
 *
 * Day 3, day 7, day 14 was a constant in the reminder service, so every ground in
 * every organisation chased alike: a week-long handover nudged on the same days as
 * a quarter-long delivery, and a lead who wanted it to stop had nowhere to say so.
 * The schedule is now the ground's, and this file is the whole of the decision.
 *
 * TWO RULES, AND THEY ARE WHY THIS IS A FILE RATHER THAN AN `if`.
 *
 *   A LEAD WHO TURNED IT OFF GETS NOTHING. Not fewer emails — none. Somebody who
 *   said stop and was emailed anyway does not say it a second time; they stop
 *   opening the emails, and then the round that mattered is the one they skipped.
 *
 *   THE CHASING ENDS, AND THEN A PERSON HEARS. Nudging somebody who is not going
 *   to start is a chase; nudging them three times and then telling nobody is a
 *   chase that also failed silently. After the last day the lead hears WHO has not
 *   started, by name — see `theEmailForTheLead` for why never a count.
 */

/** What every ground gets when nobody has said otherwise. Days since the check-in opened. */
export const CHASE_AFTER_DAYS = [3, 7, 14];

/** Nobody is nudged twice in a day, whatever the schedule says. */
export const NOT_TWICE_WITHIN_HOURS = 24;

export interface ChasingPolicy {
  days: number[];
  stopped: boolean;
  tellTheLead: boolean;
}

export type WhatToDo =
  | { do: 'nudge them' }
  | { do: 'tell the lead' }
  | { do: 'nothing'; because: string };

/**
 * Pure, and it decides for ONE person on ONE day. Everything the caller knows is
 * an argument, so the reason a nudge did not go out can be read rather than
 * reconstructed from a schedule and a clock.
 */
/** How long after a chase day a missed reminder is still worth sending. */
export const A_MISSED_DAY_IS_STILL_DUE_FOR_DAYS = 3;

export function whatToDoToday(input: {
  policy: ChasingPolicy;
  daysOpen: number;
  hoursSinceLastNudge: number | null;
  leadAlreadyTold: boolean;
}): WhatToDo {
  const { policy, daysOpen } = input;

  if (policy.stopped) return { do: 'nothing', because: 'the lead turned chasing off' };
  if (policy.days.length === 0) return { do: 'nothing', because: 'the lead asked for no reminders' };

  const last = Math.max(...policy.days);

  /*
   * A CHASE DAY THAT HAS PASSED IS STILL DUE.
   *
   * This asked `policy.days.includes(daysOpen)` — exact equality with today. So a chase day was a
   * single cron pass: a deploy that morning, an outage, a queue that ran late, and the day-3 nudge
   * simply never happened. Nothing retried it and nothing recorded that it had been skipped, so
   * the person waiting to be reminded was never reminded and the schedule looked like it had run.
   *
   * The question is now "is there a chase day between the last time we spoke to them and today",
   * which is the same on a normal day and correct on the day after a bad one. `hoursSinceLastNudge`
   * carries where they were up to; nobody is nudged twice for the same day because a served day is
   * behind that mark.
   */
  /*
   * AND ONLY FOR A FEW DAYS. Without a bound, "a passed chase day is still due" means a ground
   * opened forty days ago and never chased sends its day-14 nudge today, and the state where the
   * chasing is finished and the lead is told never arrives. Three days is the width of a bad
   * weekend, which is what this is for — a missed morning, not a forgotten month.
   */
  const dayAtLastNudge =
    input.hoursSinceLastNudge === null ? -1 : daysOpen - Math.floor(input.hoursSinceLastNudge / 24);
  const dueDays = policy.days.filter(
    (d) => d <= daysOpen && d > dayAtLastNudge && daysOpen - d <= A_MISSED_DAY_IS_STILL_DUE_FOR_DAYS,
  );
  if (dueDays.length) {
    if (input.hoursSinceLastNudge !== null && input.hoursSinceLastNudge < NOT_TWICE_WITHIN_HOURS) {
      return { do: 'nothing', because: 'they were nudged in the last day' };
    }
    return { do: 'nudge them' };
  }

  /* Past the last day, and the chasing is done with them. The lead hears once —
     `leadAlreadyTold` is the caller's record of that, because telling a lead the
     same thing every morning is the chase moved one person along. */
  if (daysOpen > last && policy.tellTheLead && !input.leadAlreadyTold) {
    return { do: 'tell the lead' };
  }

  if (daysOpen > last) return { do: 'nothing', because: 'the chasing is done and the lead has been told' };
  /*
   * TWO DIFFERENT SILENCES, said differently. "Not a day this ground chases on" was returned both
   * for day two of a [3,7,14] ground and for the evening of day three after the morning's nudge —
   * and only one of those means the schedule has done its job. The reason is read in logs when
   * somebody is asking why a person was never reminded, so it has to be the true one.
   */
  if (policy.days.some((d) => d <= daysOpen)) {
    return { do: 'nothing', because: 'they have had every reminder due so far' };
  }
  return { do: 'nothing', because: 'not a day this ground chases on' };
}

export type TheLeadsEmail = AWrittenEmail;

/** One check-in's part of what the lead is told. */
export interface WhoHasNotStartedOn {
  groundLabel: string;
  whoHasNotStarted: string[];
  chasedOn: number[];
  /** The people Groundwork really did send a reminder to, and the day of the last one, from the record of what was sent. When absent, the schedule is said instead. */
  remindedNames?: string[];
  lastRemindedOn?: string | null;
  /** The lead's own check-in is still open too: said as her own line, and she is never in the list of others. */
  leadIsOpenToo?: boolean;
}

const listOf = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const upFirst = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;

/** What is said of one check-in: who has not started it, what Groundwork did, and that the reminders have stopped. Said once, never twice. */
function whatIsSaidOf(g: WhoHasNotStartedOn): { who: string; did: string; have: 'has' | 'have' } {
  const names = namesWithTheRestCounted(g.whoHasNotStarted, aNumberInWords);
  const one = g.whoHasNotStarted.length === 1;
  const really = g.remindedNames ?? g.whoHasNotStarted;
  const last = g.lastRemindedOn ? `, the last one on ${g.lastRemindedOn}` : '';
  const did = !really.length ? 'I won’t send any reminders.'
    : really.length === g.whoHasNotStarted.length ? `I’ve sent ${one ? '' : 'them '}reminders${last}, and I won’t send more.`
      : `I’ve reminded ${listOf(namesWithTheRestCounted(really, aNumberInWords))}${last}, and I won’t send more.`;
  return { who: listOf(names), did, have: one && names[0] !== 'you' ? 'has' : 'have' };
}

/**
 * NEVER A COUNT.
 *
 * "3 people have not started" is a number somebody can do nothing with: they have
 * to go and find out who, and the finding out is the work the email was supposed
 * to save. Names, and what each of them is sitting on.
 *
 * ONE MAIL A LEAD A DAY, HOWEVER MANY CHECK-INS SHE HAS (8 October). A lead with four check-ins that all ran out of reminders on the same morning was sent four
 * mails; this is one, with a part for each check-in. It is a message Groundwork decided to send, so it counts as the day's one routine message.
 */
export function theOneEmailForTheLead(input: { leadName: string | null; grounds: WhoHasNotStartedOn[]; link: string }): TheLeadsEmail | null {
  const grounds = input.grounds.filter((g) => g.whoHasNotStarted.length > 0);
  if (grounds.length === 0) return null;
  const several = grounds.length > 1;
  const yours = (about: string) => quoted(`I’d like to know what you think${about}. It takes ${ABOUT_HOW_LONG}. Reply and I’ll send you a new link.`, 'You could send this');
  if (!several) {
    const g = grounds[0];
    const s = whatIsSaidOf(g);
    return {
      subject: `${s.who} ${s.have}n’t started: ${g.groundLabel}`,
      html: headline(`${upFirst(s.who)} ${s.have}n’t started`)
        + sayAll(t`${s.did} The check-in is ${b(g.groundLabel)}. A short note from you is the best next step.`, g.leadIsOpenToo && 'Your own check-in is still open too.')
        + yours(` about ${g.groundLabel}`) + button(input.link, 'Send a new link'),
    };
  }
  return {
    subject: 'Some people haven’t started their check-ins',
    html: headline('Some people haven’t started')
      + rows(grounds.map((g) => { const s = whatIsSaidOf(g); return { title: g.groundLabel, line: `${upFirst(s.who)} ${s.have}n’t started. ${s.did}${g.leadIsOpenToo ? ' Your own is still open too.' : ''}` }; }))
      + say('A short note from you is the best next step.') + yours('') + button(input.link, 'Send a new link'),
  };
}

/** One check-in's mail to the lead (the same words as the one mail, for a single check-in). */
export function theEmailForTheLead(input: { leadName: string | null } & WhoHasNotStartedOn & { link: string }): TheLeadsEmail | null {
  return theOneEmailForTheLead({ leadName: input.leadName, grounds: [input], link: input.link });
}
