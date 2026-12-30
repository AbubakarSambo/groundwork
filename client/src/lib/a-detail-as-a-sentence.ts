
/**
 * A DETAIL OF A DEAL OR A WORK ITEM, SAID AS A PLAIN SENTENCE (fix plan 16 November, group 10; boards pass 4, defect 4; 20-day fix plan 13,
 * Q7: D-02-R12-01).
 *
 * The board drew every detail as "The <label> is <value>.", which read "The units is 6.", "The site is east row." and "The type is power."
 * Now:
 *  - a kind's own fixed label whose value is kept bare, so a board can count or sort by it (a deal's units, an incident's site), has its own
 *    sentence here, the one place each is worded;
 *  - the labels the reading writes as one whole sentence by their kind's rule (where it stands, impact, cause, fix, prevention, what is
 *    asked, the next step) are said as written;
 *  - any other detail is said as written where the reading wrote it as a whole sentence (it ends as a sentence ends): the item reader
 *    writes every detail that is not one of a kind's own fixed labels as one whole sentence (the-kind-of-work.ts, theRecordsPrompt).
 * A value written as a whole sentence is said as written under any label, a kind's fixed labels included (retest 14, D-02-R12-01).
 * There is no sentence for any other label: a bare value under a label nobody worded is never put into a slot of ours. This is the one
 * owner: the row and the "That is not right" line both read it.
 */
const clean = (v: string) => v.trim().replace(/[.\s]+$/, '');
const hasWords = (v: string) => /[a-z]/i.test(v);
/** A detail the reading writes as one whole sentence, said as it was written. */
const asWritten = (v: string) => `${v.charAt(0).toUpperCase()}${v.slice(1)}.`;
/** A value stored as a whole sentence ends as a sentence ends. */
const aWholeSentence = (raw: string) => /[.!?]["”’)]?$/.test(raw.trim()) && /\s/.test(raw.trim());

const SENTENCES: Record<string, (v: string) => string> = {
  units: (v) => (hasWords(v) ? `It is for ${v}.` : `It is for ${v} ${v === '1' ? 'unit' : 'units'}.`),
  value: (v) => `It is worth ${v}.`,
  'price each': (v) => `The price is ${v} each.`,
  contact: (v) => `The contact is ${v}.`,
  'buying date': (v) => `The customer will buy on ${v}.`,
  need: (v) => `The customer needs ${v}.`,
  'budget stated': (v) => `The customer's budget is ${v}.`,
  'decision maker': (v) => `The decision is made by ${v}.`,
  quoted: (v) => `The quote was ${v}.`,
  'quote accepted': (v) => (/^(yes|true)$/i.test(v) ? 'The customer accepted the quote.' : `The customer accepted the quote ${v}.`),
  /* An incident's own fixed labels, kept bare so the board can group by site and kind (the-kind-of-work.ts, distribution operations). */
  site: (v) => `It happened at ${v}.`,
  type: (v) => `It is ${/^[aeiou]/i.test(v) ? 'an' : 'a'} ${v} problem.`,
  downtime: (v) => `It was down for ${v}.`,
  'on time': (v) => `The site's on-time record is ${v}.`,
  /* An office item's own fixed labels (an-offices-open-items.ts, OFFICE_F), kept bare so its board can add up what is at stake: the
     ₦40,000,000 on the boiler parts application had no sentence, so no row said it, and check-in 2's "What moved" quoted Tunde's "40m
     naira" instead (recording 22, F2.6). */
  'amount at stake': (v) => `The amount at stake is ${v}.`,
  'business unit': (v) => `It is for ${v}.`,
  from: (v) => `It came from ${v}.`,
  'raised by': (v) => `It was raised by ${v}.`,
  /* Written as one plain sentence about the item (the kind's own rule, the-kind-of-work.ts), so it is said as written: "The where it
     stands are repeat." read on Freight operations (D-355W, retest 9), and "The fix is The technician came on Wednesday ..." and "The
     impact is hit the cold room." on the incidents (N2: D-02-R9-03, D-03-R10-02). Never put inside a sentence of ours. */
  'where it stands': asWritten,
  impact: asWritten,
  cause: asWritten,
  fix: asWritten,
  prevention: asWritten,
  /* "The what is asked is take it up with Powerline." read on the cold room (P3: D-02-R12-01): the reading writes it as one whole sentence too. */
  'what is asked': asWritten,
};

/** Every detail as a sentence, in order. "Next step by" joins the next step's sentence, or stands as "It is due by ...". */
export function theDetailsAsSentences(entries: [string, string][]): string[] {
  const by = entries.find(([l]) => l.trim().toLowerCase() === 'next step by');
  const out: string[] = [];
  for (const [label, raw] of entries) {
    const key = label.trim().toLowerCase();
    const value = clean(String(raw ?? ''));
    if (!value || key === 'next step by') continue;
    /* The next step is a whole sentence of the reading ("Ruth asks the technician for a photo of the job card on Tuesday."), said as written:
       "The next step is Ask him for a photo" was read on R4-03 (N2: D-03-R10-02). Its day, where it has one of its own, goes on the end. */
    if (key === 'next step') {
      const when = by ? clean(String(by[1] ?? '')) : '';
      out.push(when ? `${asWritten(value).replace(/\.$/, '')} by ${when}.` : asWritten(value));
      continue;
    }
    /* A value the reading wrote as a whole sentence is said as written, whatever its label: "Unit 14 and unit 22 ... were each down for
       about 20 minutes on Friday night." under Downtime read "It was down for Unit 14 and unit 22 ..." (20-day run, retest 14, D-02-R12-01).
       Only a bare value goes into a sentence of ours. */
    const make = SENTENCES[key];
    if (aWholeSentence(String(raw ?? ''))) out.push(asWritten(value));
    else if (make) out.push(make(value));
  }
  const alone = by && !entries.some(([l]) => l.trim().toLowerCase() === 'next step') ? clean(String(by[1] ?? '')) : '';
  if (alone) out.push(`The next step is due by ${alone}.`);
  return out;
}
