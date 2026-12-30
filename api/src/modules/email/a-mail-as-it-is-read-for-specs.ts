import { plainTextOf } from './email.service';

/** Test-only: what somebody reads in an email, line by line, with each link's address after its words. The cells that only draw say nothing. */
export const theLinesOf = (mail: { html: string } | string): string[] =>
  plainTextOf(typeof mail === 'string' ? mail : mail.html).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

/** The same as one run of words. */
export const theWordsOf = (mail: { html: string } | string): string => theLinesOf(mail).join(' ');
