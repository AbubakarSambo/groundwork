import { ABOUT_HOW_LONG } from '../../common/how-long-a-check-in-takes';
import { namesWithTheRestCounted } from '../engagement/a-name-to-call-them';
import { aNumberInWords } from '../engagement/a-number-in-words';

/**
 * ONE LINE, ONE LINK, ONE REPORT: THE TWO EMAILS THAT ARE THE WHOLE PRODUCT FOR THIS CARD.
 *
 * "Get updates from your team" promises a two-minute setup and a same-week payoff, and both halves
 * of that promise are emails rather than screens. Hafsah, 18 September 2026:
 *
 *   What the team gets    "Hafsah asked you for a quick update. [the one line] Takes two minutes.
 *                          Reply by Friday." -> Your link
 *   What you get          "An email the moment everyone's in: Your team has all checked in. One
 *                          report - what each person said, where they line up, where they don't,
 *                          what nobody's holding. That's the thing you take into your next team
 *                          meeting."
 *
 * WHY THESE ARE NOT THE ORDINARY TWO. The ordinary invite explains what a check-in is, that nobody
 * on the team sees the words, and that it takes about ten minutes - all true, all necessary when
 * somebody is being asked to be honest about a colleague. None of it fits being asked one question
 * by your own manager. And the ordinary report mail leads with "the shared picture is ready", which
 * is the product's name for the thing rather than the sentence the lead is waiting for.
 *
 * THE WORD DOING THE WORK IS "ONE". One line, one link, one report. Everything else - the cadence,
 * the links, the reports - is how it works rather than what it is, so it is mentioned once and
 * never led with.
 */

/** What the person answering sees, in the subject line, before they open anything. */
export function theSubjectTheTeamSees(leadName: string): string {
  return `${leadName} asked you for a quick update`;
}

/**
 * The lead's own line is the body. It is quoted rather than paraphrased, because it is the question
 * they are being asked and the product has no better version of it.
 */
export function whatTheTeamGets(opts: {
  leadName: string;
  theOneLine: string;
  by: string | null;
  /** Said plainly rather than hidden - see BEING STRAIGHT ABOUT A TRIAL below. */
  aTrial?: boolean;
  /** How often and for how long, in the invitation page's sentence (D-104). It says how long a check-in takes, so it replaces that line. */
  schedule?: string | null;
}): { subject: string; lines: string[] } {
  const by = opts.by?.trim();
  /*
   * BEING STRAIGHT ABOUT A TRIAL RAISES REPLIES AND IT IS ALSO THE DECENT THING.
   *
   * Her call: "If it's a trial, say it in the invite rather than hiding it. Being straight about it
   * raises response rates, and it makes the team a participant in the evaluation instead of a test
   * subject." Written in the first person plural on purpose - it is the lead's trial, not ours.
   */
  const trial = opts.aTrial
    ? 'We are trying this out to see if this new tool can help us be aligned, and your answers go into one summary that gives us a shared picture.'
    : null;
  return {
    subject: theSubjectTheTeamSees(opts.leadName),
    lines: [
      `${opts.leadName} asked you for a quick update.`,
      opts.theOneLine.trim(),
      /*
       * FIVE MINUTES, AND WHAT COMES BACK.
       *
       * "Takes two minutes" was never true of a conversation that asks five or six questions -
       * measured across a hundred real ones, the median was six answers. Hafsah, 23 September 2026:
       * "should we tell people it takes 5mins and not 2?" And the reason to spend them is what
       * arrives at the end, which this never mentioned. What comes back is said once, at the foot of the mail, where the person who asked
       * and the report everybody receives are said together (D-134).
       */
      `${opts.schedule?.trim() || `It takes ${ABOUT_HOW_LONG}.`}${by ? ` Reply by ${by}.` : ''}`,
      ...(trial ? [trial] : []),
    ],
  };
}

/**
 * The moment of value, and the reason a two-minute setup is worth anybody's time. Each reader gets their own words (round 8 review): one body
 * went to everybody, so Fatuma read "Fatuma Bello has answered" about herself and the lead's "That is the thing to take into your next team
 * meeting". Whoever runs it reads who answered, by name where she may read their names (Msingi round 8, U4). A person who was asked reads
 * that their answers are in the report and how many people answered, never their own name said about them and never the lead's line.
 */
export function whatTheLeadGets(opts: { theOneLine: string; whoAnswered: readonly (string | null)[]; runsIt?: boolean; label?: string | null; /** The report's own first line on what came in, as this reader is served it. */ whatCameIn?: string | null }): {
  subject: string;
  lines: string[];
} {
  if (!opts.runsIt) return whatAPersonAskedGets(opts.theOneLine, opts.whoAnswered.length);
  const named = namesWithTheRestCounted(opts.whoAnswered.map((n) => n ?? ''), aNumberInWords);
  const who = named.length < 2 ? named.join('') : `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}`;
  const one = opts.whoAnswered.length === 1;
  return {
    /* Which check-in, in the subject (the 21 December demo run, F2.6 and F5.E5): Fatima runs two daily check-ins and read four mails all
       called "Your team has all checked in", one for each round of each, that looked like the same mail sent again. */
    subject: opts.label?.trim() ? `Your team has all checked in on "${opts.label.trim()}"` : 'Your team has all checked in',
    lines: [
      `${who.charAt(0).toUpperCase()}${who.slice(1)} ${one ? 'has' : 'have'} answered. Here is one report.`,
      opts.theOneLine.trim(),
      /* What came in, in the report's own first line, where it has one: "It shows what they said" told Fatima nothing that was reported
         (recording 21, F2.1A). One person cannot line up with anybody (Msingi round 9, mail 45). */
      opts.whatCameIn?.trim() ? (/[.!?]$/.test(opts.whatCameIn.trim()) ? opts.whatCameIn.trim() : `${opts.whatCameIn.trim()}.`)
        : one ? 'It shows what they said, and what nobody is holding.' : 'It shows what each person said, where they line up, where they do not, and what nobody is holding.',
      one ? 'That is the thing to take into your next conversation with them.' : 'That is the thing to take into your next team meeting.',
    ],
  };
}

/** To a person who was asked: their answers are in, and how many answered, with nothing about who. */
function whatAPersonAskedGets(theOneLine: string, howMany: number): { subject: string; lines: string[] } {
  return {
    subject: 'The report you answered for is ready',
    lines: [
      'Your answers are in the report, which is ready to read.',
      theOneLine.trim(),
      howMany > 1 ? `All ${aNumberInWords(howMany)} people who were asked have answered.` : 'You were the only person asked.',
    ],
  };
}

/** The button, on both. It says what is on the other side of it and nothing else. */
export const THE_TEAM_BUTTON = 'Join the check-in';
export const THE_LEAD_BUTTON = 'Read the report';
