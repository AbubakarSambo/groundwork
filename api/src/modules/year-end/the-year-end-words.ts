/**
 * WHAT A PERSON READS ABOUT THE YEAR-END WORK (Ebele, increment 4). The words are the product's, never a model's, so a name, a number or
 * a month cannot change on the way. The draft-ready WhatsApp line and the draft-ready email are Hafsah's wording from the brief
 * (plan 14.1 and 14.2); the rest follows the same voice.
 *
 * Each says only what is true when it is sent. The WhatsApp line says "I've emailed both to you" and is sent only after the email has
 * been sent (the-year-end-owner.ts holds that), so it is never a promise about a mail that is still held.
 */
import { aNumber, facts, headline, quoted, say, sayAll } from '../email/the-email-parts';
import { MONTHS, type YearEndContent } from './the-year-end-content';
import { theYearInWords } from './the-year-end-files';

export interface AMessage { subject: string; text: string; /** The email's own layout, where its words are more than paragraphs. */ html?: string }

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
export const monthNames = (keys: string[]) => list(keys.map((k) => MONTHS[Number(k.slice(5)) - 1]));

export const DRAFT_READY_WHATSAPP = (first: string, version: number): string =>
  version <= 1
    ? `${first}, I've put together the first draft of your year-end report and presentation from the information you and the team shared. I've emailed both to you for review. I'm still following up on a few gaps, which I've flagged clearly. You can reply here, send a voice note or email me any changes. When you're happy with it, I'll send the final versions.`
    : `${first}, I've updated your year-end report and presentation with your changes. This is version ${version}, and I've emailed both to you for review. You can reply here, send a voice note or email me any more changes. When you're happy with it, I'll send the final versions.`;

export function draftReadyEmail(c: YearEndContent, version: number): AMessage {
  const { open, noOwner } = whatIsNotFinished(c);
  const year = theYearInWords(c).join(' ');
  const first = version <= 1;
  const attached = `The report and presentation are attached, with the records behind them. I’ve marked what still needs checking.${first ? '' : ` This is version ${version}, and the earlier ones are kept.`}`;
  const changes = 'Want changes? Reply, or send a WhatsApp message or voice note. When you say yes, I’ll send the final version.';
  const top = first ? 'Your draft is ready' : 'Your draft is updated';
  return {
    subject: first ? 'Your year-end report is ready to check' : `Version ${version} of your year-end report is ready to check`,
    text: [top, year, ...(open ? [`${open} ${open === 1 ? 'thing is' : 'things are'} not finished yet.${noOwner ? ` ${noOwner} of them ${noOwner === 1 ? 'has' : 'have'} nobody named to do ${noOwner === 1 ? 'it' : 'them'}.` : ''}`] : []), attached, changes].filter(Boolean).join('\n\n'),
    html: headline(top) + (year ? quoted(year, 'Your year in short') : '')
      + (open ? facts([['Not finished yet', String(open)], ['Of those, nobody named to do them', String(noOwner)]]) : '')
      + sayAll(attached, changes),
  };
}

const whatIsNotFinished = (c: YearEndContent): { open: number; noOwner: number } => {
  const open = c.register.filter((r) => r.status !== 'completed' && r.status !== 'cancelled');
  return { open: open.length, noOwner: open.filter((r) => r.owner === 'unconfirmed').length };
};

export function theUnfinishedListEmail(c: YearEndContent): AMessage {
  const { open, noOwner } = whatIsNotFinished(c);
  const nobody = noOwner ? `${noOwner} ${noOwner === 1 ? 'has' : 'have'} nobody named to do ${noOwner === 1 ? 'it' : 'them'}.` : 'Every one has somebody named to do it.';
  const said = 'The full list is attached.';
  return {
    subject: 'Your list of unfinished work',
    text: ['Your list of unfinished work', `${open} ${open === 1 ? 'thing' : 'things'} not finished. ${open ? nobody : ''}`.trim(), said].join('\n\n'),
    html: headline('Your list of unfinished work') + aNumber({ colour: 'amber', n: open, after: `${open === 1 ? 'thing' : 'things'} not finished`, ...(open ? { below: nobody } : {}) }) + say(said),
  };
}

export function finalEmail(c: YearEndContent, version: number): AMessage {
  return {
    subject: `Your final ${c.year} report and presentation`,
    text: [
      'Your final report is here',
      `You approved version ${version}. Nothing has changed since.`,
      'Attached\n- The report, in Word and PDF\n- The presentation, which you can still edit\n- The list of unfinished work, as a spreadsheet with a short summary\n- The list of records behind the report',
      'Need a change later? Tell me and I’ll make a new version. This one stays as it is.',
    ].join('\n\n'),
  };
}

export const FINAL_WHATSAPP = (first: string) => `${first}, the final versions of your year-end report and presentation are in your email now.`;

/* ------------------------------------------------------------------ meaningful progress */

export type ASignal =
  | { kind: 'coverage'; newRecords: number; first: boolean; months: string[]; gaps: string[] }
  | { kind: 'gap'; gaps: string[]; askedOf: string | null }
  | { kind: 'decision'; questions: string[] }
  | { kind: 'newer'; version: number };

/** Short, for WhatsApp. */
export function progressShort(first: string, s: ASignal): string {
  switch (s.kind) {
    case 'coverage':
      return `${first}, I now have ${s.newRecords}${s.first ? '' : ' more'} ${s.newRecords === 1 ? 'record' : 'records'} for your year-end work, covering ${monthNames(s.months) || 'the year so far'}.${s.gaps.length ? ` I still have nothing from ${monthNames(s.gaps)}.` : ''} I'll send you the draft when it's ready.`;
    case 'gap':
      return `${first}, I don't have anything yet from ${monthNames(s.gaps)} for your year-end work. ${s.askedOf ? `I've asked ${s.askedOf} for it, so you don't need to chase it.` : `I'll ask the team for it.`}`;
    case 'decision':
      return s.questions.length === 1
        ? `${first}, one thing for your year-end work needs your decision. ${s.questions[0]}`
        : `${first}, ${s.questions.length} things for your year-end work need your decision. Here is the first. ${s.questions[0]}`;
    case 'newer':
      return `${first}, new records have arrived since version ${s.version} of your draft. Say "update the draft" and I'll make a new version. Nothing changes until you do.`;
  }
}

/** Fuller, for email, where there is no WhatsApp number to use. */
export function progressFull(_first: string, s: ASignal): AMessage {
  const said = (subject: string, top: string, ...rest: string[]): AMessage => ({ subject: `Your year-end report: ${subject}`, text: [top, ...rest].join('\n\n') });
  switch (s.kind) {
    case 'coverage': {
      const n = s.newRecords;
      const top = `${n}${s.first ? '' : ' more'} ${n === 1 ? 'record is' : 'records are'} in`;
      const have = monthNames(s.months) || 'the year so far';
      const later = 'I’m still collecting. I’ll email you the draft report and presentation when they’re ready.';
      return {
        ...said(`${n}${s.first ? '' : ' more'} ${n === 1 ? 'record' : 'records'}`, top, `I have records from ${have}.${s.gaps.length ? ` Still missing: ${monthNames(s.gaps)}.` : ''}`, later),
        html: headline(top) + facts([['I have records from', have], s.gaps.length ? ['Still missing', monthNames(s.gaps)] : null]) + say(later),
      };
    }
    case 'gap': {
      const months = monthNames(s.gaps);
      return said(`nothing from ${months} yet`, `I have nothing from ${months} yet`, s.askedOf ? `I’ve asked ${s.askedOf} for it, so you don’t need to chase anybody.` : 'I’ll ask the team for it.',
        `I haven’t guessed anything. Until a record comes in, the draft marks ${months} as “not confirmed”.`);
    }
    case 'decision': {
      const n = s.questions.length;
      return said(`${n} ${n === 1 ? 'thing' : 'things'} to decide`, `${n} ${n === 1 ? 'thing needs' : 'things need'} your decision`,
        n === 1 ? s.questions[0] : s.questions.slice(0, 5).map((q, i) => `${i + 1}. ${q}`).join('\n'), ...(n > 5 ? [`There ${n - 5 === 1 ? 'is 1 more' : `are ${n - 5} more`} after these.`] : []), `Just reply with your ${n === 1 ? 'answer' : 'answers'}.`);
    }
    case 'newer':
      return said('new records came in', 'New records came in after your draft', 'Do you want them in? Reply “update the draft” and I’ll make a new version.', `Nothing changes until you do. Version ${s.version} is kept as it is.`);
  }
}

/**
 * EVERYTHING ONE PERSON IS ASKED IN ONE PASS, IN ONE MESSAGE (Halden stress test, D4). Several questions are numbered in one message, with how
 * many more are waiting, so nobody is sent one mail for each question.
 */
export function THE_QUESTIONS_FOR_ONE_PERSON(_name: string, principalFirst: string, a: { questions: string[]; months: string[]; more: number }): AMessage {
  const report = `${principalFirst}’s year-end report`;
  const months = a.months.length ? monthNames(a.months) : null;
  const later = a.more > 0 ? ` I have ${a.more.toLocaleString('en-GB')} more, and I’ll send ${a.more === 1 ? 'it' : 'them'} after ${a.questions.length + (months ? 1 : 0) === 1 ? 'this one' : 'these'}.` : '';
  if (!a.questions.length) {
    const top = `Anything from ${a.months.length === 2 ? monthNames(a.months).replace(' and ', ' or ') : months}?`;
    return { subject: top, text: [top, `I’m writing ${report} and have nothing from ${a.months.length === 1 ? 'that month' : 'those months'} yet. If you have emails, documents or notes, forward them here.${later} Thank you.`].join('\n\n') };
  }
  const items = [...(months ? [`Do you have any emails, documents or notes from ${months}? I have nothing from then yet.`] : []), ...a.questions];
  const many = items.length === 1 ? 'One question' : `${items.length} questions`;
  return {
    subject: `${many} for ${report}`,
    text: [`${many} for ${principalFirst}’s report`, items.length === 1 ? items[0] : items.map((q, i) => `${i + 1}. ${q}`).join('\n'), `Reply with what you know.${later} Thank you.`].join('\n\n'),
  };
}
