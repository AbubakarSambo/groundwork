import type { Person } from './a-total-splits-by-what-people-did';

/**
 * THE EXPORT THEY ALREADY HAVE, RATHER THAN A CONNECTOR THEY DO NOT.
 *
 * "I should be able to read the CRM and do whatever the fuck is needed to help me set targets per
 * person. I am not an API user."
 *
 * The right answer is not a CRM integration. It is the file every CRM already exports, dropped in,
 * read in front of the person, and turned into rows they can correct before anything is proposed.
 * A connector would be slower to build, slower to sell, and worse: with a file, what the product
 * read is on the screen and wrong columns are obvious in a second.
 *
 * WHAT IT DOES NOT DO. It does not guess at a column it cannot find. A file with no tenure in it
 * produces people with no tenure, and the split says so, rather than assuming everybody is new or
 * everybody is established - either of which quietly moves every number on the page.
 */

/**
 * WHICH COLUMN IS WHICH, BY WHERE IT STANDS: the name first, the figure for the last period second, how long they have been doing the job
 * third, as the panel asks. A list of header words ("closed", "units", "deals") read a sales team's export and nothing else: a tax
 * team's "Billable hours" column was not found (20-day run, D-159). A third column is read only where the file has one.
 */
export function whichColumns(header: string[]): Record<'key' | 'lastPeriod' | 'months', number | null> {
  return { key: header.length > 0 ? 0 : null, lastPeriod: header.length > 1 ? 1 : null, months: header.length > 2 ? 2 : null };
}

/**
 * A YEAR AND A HALF IS EIGHTEEN MONTHS, AND SO IS "18".
 *
 * Tenure arrives as whatever somebody typed: 18, "18 months", "1.5 years", "1 yr 6 mo". Read what
 * is there; anything unreadable is nothing rather than a guess, because a guessed tenure moves the
 * person's number without anybody choosing to.
 */
export function monthsFrom(raw: string | number | null | undefined): number | null {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : null;
  const t = String(raw).toLowerCase().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const years = t.match(/([\d.]+)\s*(?:years?|yrs?|y)\b/);
  const months = t.match(/([\d.]+)\s*(?:months?|mos?|m)\b/);
  if (years || months) {
    const y = years ? parseFloat(years[1]) : 0;
    const m = months ? parseFloat(months[1]) : 0;
    const total = y * 12 + m;
    return Number.isFinite(total) && total > 0 ? Math.round(total) : null;
  }
  const bare = parseFloat(t.replace(/[^\d.]/g, ''));
  return Number.isFinite(bare) && bare > 0 ? Math.round(bare) : null;
}

const numberFrom = (raw: string | number | null | undefined): number | null => {
  if (raw == null || raw === '') return null;
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw).replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
};

export interface WhatWeRead {
  people: (Person & { monthsKnown: boolean })[];
  /** Columns the file did not have, named so the reader can see what is missing before proposing. */
  missing: ('name' | 'the figure for the last period' | 'how long they have been here')[];
  /** Rows that had no name or no figure, counted rather than silently dropped. */
  skipped: number;
}

export function peopleFrom(rows: (string | number | null)[][]): WhatWeRead {
  if (!rows.length) return { people: [], missing: ['name', 'the figure for the last period', 'how long they have been here'], skipped: 0 };
  const [header, ...body] = rows;
  const at = whichColumns(header.map((h) => String(h ?? '')));

  const missing: WhatWeRead['missing'] = [];
  if (at.key == null) missing.push('name');
  if (at.lastPeriod == null) missing.push('the figure for the last period');
  if (at.months == null) missing.push('how long they have been here');

  let skipped = 0;
  const people = body.flatMap((row) => {
    const key = at.key == null ? null : String(row[at.key] ?? '').trim();
    const closed = at.lastPeriod == null ? null : numberFrom(row[at.lastPeriod]);
    if (!key || closed == null) {
      /* A blank line at the end of an export is not a skipped person. */
      if (row.some((c) => String(c ?? '').trim())) skipped += 1;
      return [];
    }
    const months = at.months == null ? null : monthsFrom(row[at.months]);
    return [{
      key,
      lastPeriod: closed,
      /* No tenure means no tenure. Twelve is the neutral reading - a full year, no part-year
         adjustment - and `monthsKnown` says it was not theirs, so nothing pretends otherwise. */
      months: months ?? 12,
      monthsKnown: months != null,
    }];
  });

  return { people, missing, skipped };
}
