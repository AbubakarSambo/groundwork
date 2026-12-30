import { aNumber, answeredAndNotYet, button, circles, headline, sayAll, type AWrittenEmail } from '../email/the-email-parts';

/** "Your Freezer sales check-in", said once where its name already ends that way. */
const yours = (label: string) => `Your ${label}${/\bcheck-?in$/i.test(label) ? '' : ' check-in'}`;

/**
 * A CHECK-IN HAS REACHED ITS END DATE. Whoever runs it reads how many answered and can give it more time; everybody else in it reads that what
 * they said is kept, and who can open it again.
 */
export function theCheckInClosed(label: string, url: string, forTheLead: { answered: number; of: number } | null, leadFirstName: string | null): AWrittenEmail {
  if (!forTheLead) {
    return {
      subject: `${label} has closed`,
      html: headline(`${label} has closed`)
        + sayAll('It reached its end date, so nobody can add anything now. What you said is saved.', `${leadFirstName ?? 'Whoever runs it'} can give it more time. If they do, it carries on from where it stopped.`)
        + button(url, 'See the check-in'),
    };
  }
  const { answered, of } = forTheLead;
  const left = of - answered;
  const everybody = of > 0 && left <= 0;
  const what = everybody ? 'Everybody answered.'
    : answered <= 0 ? 'Nobody has answered yet. Give them more time and it opens again.'
      : `${answered === 1 ? 'The answer you have is' : 'The answers you have are'} saved. Want the other ${left === 1 ? 'one' : left}? Give them more time.`;
  return {
    subject: `${yours(label)} closed${of > 0 ? `. ${everybody ? 'Everybody' : answered <= 0 ? 'Nobody' : `${answered} of ${of} people`} answered` : ''}`,
    html: headline(`${yours(label)} has closed`, of > 0)
      + (of > 0 ? aNumber({ colour: 'green', n: answered, after: `of ${of} answered`, picture: answered === 1 && of === 2 ? answeredAndNotYet() : circles(answered, of) }) : '')
      + sayAll(what)
      + button(url, everybody ? 'See what they said' : 'Give more time'),
  };
}
