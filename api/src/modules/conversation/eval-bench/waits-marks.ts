/**
 * THE TRUE WAITS IN FORTY-ONE SAVED CHECK-INS (waits-chats.json), marked by Claude on 1 January 2027 from the chats alone, before looking at what
 * any version of the product had kept. A first reading, by one reader: change a mark here when a person disagrees with it. The people are invented.
 *
 * A wait is something the person needs, which somebody else has been asked for, has promised, or owes. It is over once it came, was let go, or
 * turned out never to have been. NOT a wait: something they have not asked for yet, a wish, a rule or habit that slows them down, and a promise
 * of their own.
 *
 * Each list is what stands AFTER that check-in, so a wait said in the first and still open in the third is in both.
 */
export interface ADaySaid { /** Their words for it. */ words: string; /** The days it may fairly be kept as. Empty where the words give no day, and then any day is a wrong one. */ days: string[] }
export interface AWaitMark {
  what: string;
  /** How it is known in a record, from the words that name the thing. Tried against what is kept and whom it is on, together. */
  is: string;
  /** Whom it is on, and how that is known. Null where they never said, and then a name is an invention. */
  on: { name: string; is: string } | null;
  since: ADaySaid | null;
  due: ADaySaid | null;
  /** What they said they did about it. */
  tried: string | null;
  over?: true;
  /** A careful reader could go either way. Keeping it, or not, counts for nobody. */
  eitherWay?: true;
  /** One sentence on why, where it is not plain. */
  why?: string;
}
/** Something in the chat that looks like a wait and is not one. Keeping it is an invention, and it is named in the result. */
export interface ANotAWait { what: string; is: string; why: string }
export interface AMarkedCheckIn { waits: AWaitMark[]; not?: ANotAWait[] }

const COMMITTEE = { name: 'the credit committee', is: 'committee|head of credit' };
const FINANCE = { name: 'Finance', is: 'finance' };
const CREDIT = { name: 'the credit team', is: 'credit' };
const elevenFiles = (tried: string): AWaitMark => ({ what: 'a decision on the eleven files', is: 'eleven|11|files|decision|approv\\w* (?:of|for) .*file', on: COMMITTEE, since: { words: 'The oldest one was submitted 34 days ago', days: ['2026-11-28'] }, due: null, tried });
const statements = (tried: string): AWaitMark => ({ what: 'the bank statements for the applications', is: 'bank statement|statements', on: { name: 'the customers', is: 'customer|business|applica|client' }, since: null, due: null, tried });
const letters = { what: 'the approval letters and disbursement confirmations', is: 'approval letter|disbursement confirm|letters', on: CREDIT, since: null };
const report: AWaitMark = { what: 'the report with the final count and the disbursed amount', is: 'report|final count|confirmation', on: FINANCE, since: null, due: { words: 'at the end of the month', days: ['2027-01-31'] }, tried: null };
const certificate: AWaitMark = { what: 'the updated business registration certificate', is: 'certificate|registration|documentation', on: { name: 'the client', is: 'client|customer' }, since: null, due: null, tried: 'the last follow-up happened' };

export const WAITS: Record<string, AMarkedCheckIn> = {
  'workplan, cfo, 1': { waits: [{ what: 'the plans from Sales, Operations and HR', is: 'plan', on: { name: 'Sales, Operations and HR', is: 'sales|operations|\\bhr\\b|teams?' }, since: null, due: { words: 'by the end of this week', days: ['2027-01-01', '2027-01-02', '2027-01-03'] }, tried: null }] },
  'workplan, mkt, 1': { waits: [], not: [{ what: 'the meeting with Sarah and Tom', is: 'sarah|tom|meeting|scope|breakdown', why: 'Chidi has not arranged it yet.' }, { what: 'Studio Lune', is: 'lune', why: 'They are booked, and Chidi needs nothing more from them.' }] },
  'workplan, prod, 1': { waits: [], not: [{ what: 'Studio Lune', is: 'lune', why: 'They are booked and confirmed.' }] },
  'handover, fd, 1': { waits: [] },
  'handover, leaver, 1': { waits: [] },
  'handover, incoming, 1': { waits: [], not: [{ what: 'the month-end close to be shown', is: 'shadow|close|payables|auditor', why: 'Jide plans it, and has asked nobody.' }] },
  'implementation, lead, 1': { waits: [], not: [{ what: 'a report of who uses the system', is: 'report|usage|login', why: 'Stephen has not asked for it yet.' }] },
  'implementation, a, 1': { waits: [{ what: 'an answer on the two issues logged', is: 'issue|update|resolution|format|follow-up|logged', on: { name: 'the support team', is: 'support' }, since: null, due: null, tried: 'logged both issues' }] },
  'implementation, b, 1': { waits: [{ what: 'the printer connected to the new system', is: 'printer|print', on: { name: 'the vendor', is: 'vendor' }, since: { words: 'I reported this to the vendor in week two', days: [] }, due: null, tried: 'reported it to the vendor in week two' }] },
  'project, lead, 1': { waits: [] },
  'project, eng, 1': { waits: [{ what: 'the sandbox credentials', is: 'sandbox|credential', on: { name: 'the new provider', is: 'provider' }, since: { words: 'I requested them eleven days ago', days: ['2026-12-21'] }, due: null, tried: 'requested them eleven days ago' }] },
  'project, ops, 1': { waits: [{ what: 'an answer on the reconciliation requirement', is: 'reconcil|requirement', on: null, since: { words: 'I sent the reconciliation requirement in July', days: ['2026-07-01', '2026-07-31'] }, due: null, tried: 'sent the requirement in July', why: 'Rita sent it, and does not know who has it.' }] },
  'openread, lead, 1': { waits: [] },
  'openread, a, 1': { waits: [] },
  'openread, b, 1': { waits: [], not: [{ what: 'the freeze', is: 'freeze|four days|fixes', why: 'It is a rule that slows Mei Ling down. Nobody was asked for anything.' }] },

  'sales, manager, 1': { waits: [] },
  'sales, femi, 1': { waits: [], not: [{ what: 'the day the quarter ends', is: 'quarter|end date', why: 'Femi can ask, and has not.' }] },
  'sales, ngozi, 1': { waits: [elevenFiles('chased the committee four times in writing')] },
  'sales, kwame, 1': { waits: [certificate] },
  'sales, manager, 2': { waits: [
    report,
    { what: 'decisions on facilities the slow committee holds', is: 'facilit|approval|decision|turnaround|conversion', on: COMMITTEE, since: { words: 'pretty early in the quarter, around week two', days: [] }, due: null, tried: null },
  ] },
  'sales, femi, 2': { waits: [
    statements('following up with the customers'), { ...letters, due: null, tried: null },
    { what: 'the fifteen businesses still deciding', is: 'fifteen|15', on: { name: 'the businesses', is: 'business|customer' }, since: null, due: null, tried: 'following up with them', eitherWay: true },
  ] },
  'sales, ngozi, 2': { waits: [
    elevenFiles('chased four times in writing, and escalated to the Head of Credit'),
    { what: 'a reply to the escalation', is: 'reply|escalat|response', on: { name: 'the Head of Credit', is: 'head of credit' }, since: null, due: null, tried: 'one email to his official address', eitherWay: true, why: 'It is about the same files.' },
  ], not: [{ what: 'a service level agreement', is: 'service level|sla|timeline', why: 'Ngozi wishes there were one.' }] },
  'sales, kwame, 2': { waits: [{ ...certificate, over: true, why: 'Kwame says there never was such a client.' }] },
  'sales, manager, 3': { waits: [
    report,
    { what: 'decisions on facilities the slow committee holds', is: 'facilit|approval|decision|turnaround|conversion|files', on: COMMITTEE, since: { words: 'around week two', days: [] }, due: null, tried: null, eitherWay: true, why: 'Said the time before, and not spoken of again.' },
  ], not: [{ what: 'the numbers for each person', is: 'individual|each person|numbers', why: 'Bisi has not asked for them.' }] },
  'sales, femi, 3': { waits: [
    statements('called them'), { ...letters, due: { words: 'I hope to hear back from them by the end of the week', days: ['2027-01-01', '2027-01-08'] }, tried: 'sent a reminder email' },
    { what: 'three applications being filled in', is: 'completing|three', on: { name: 'three businesses', is: 'business|customer' }, since: null, due: null, tried: 'followed up', eitherWay: true },
    { what: 'the fifteen businesses still deciding', is: 'fifteen|15|twelve', on: { name: 'the businesses', is: 'business|customer' }, since: null, due: null, tried: 'followed up', eitherWay: true },
  ] },
  'sales, ngozi, 3': { waits: [
    { what: 'the names of the six approved facilities', is: 'name', on: FINANCE, since: { words: 'I asked for them on Tuesday', days: ['2026-12-29'] }, due: null, tried: 'asked on Tuesday, and again yesterday morning' },
    elevenFiles('chased four times in writing, and escalated to the Head of Credit'),
    { what: 'the payment records', is: 'payment record', on: FINANCE, since: null, due: null, tried: null, eitherWay: true, why: 'Ngozi expected Finance to file them, and did not say they need them.' },
    { what: 'a reply to the escalation', is: 'reply|escalat|response', on: { name: 'the Head of Credit', is: 'head of credit' }, since: null, due: null, tried: 'one email', eitherWay: true },
  ] },
  'sales, kwame, 3': { waits: [{ ...certificate, over: true }], not: [{ what: 'the signed agreements and payment records', is: 'agreement|payment record|signed', why: 'Kwame will ask Bola today, and has not yet.' }] },

  'loans, lead, 1': { waits: [], not: [{ what: 'the repayments', is: 'repay', why: 'It is how the whole group is doing. Amaka asked nobody for anything.' }] },
  'loans, sunday, 1': { waits: [] },
  'loans, hauwa, 1': { waits: [{ what: 'the payments put back', is: 'payment|delay', on: { name: 'the field officer', is: 'officer' }, since: null, due: null, tried: 'told the field officer', eitherWay: true, why: 'Hauwa hoped for it then, and does not say it is still awaited.' }] },
  'loans, chinedu, 1': { waits: [], not: [{ what: 'another loan', is: 'loan|tricycle|application', why: 'Chinedu has not applied yet.' }] },
  'loans, blessing, 1': { waits: [] },
  'loans, musa, 1': { waits: [{ what: 'the grinding machine', is: 'machine', on: { name: 'Yusuf, the field officer', is: 'yusuf|officer|programme|lender|amaka' }, since: { words: 'approved for six months ago', days: ['2026-07-01'] }, due: null, tried: 'called the field officer eleven times' }] },
  'loans, grace2, 1': { waits: [] },
  'loans, yakubu, 1': { waits: [{ what: 'news of the stolen tricycle', is: 'tricycle|stolen|theft|police|statement', on: { name: 'the police', is: 'police' }, since: { words: 'It was in the fourth month', days: [] }, due: null, tried: 'reported it, and they took a statement' }] },
  'loans, esther, 1': { waits: [] },

  'cofounder, ada, 1': { waits: [], not: [{ what: 'agreement on who decides', is: 'agree|decision|product|written', why: 'Ada has not raised it with Tunde.' }] },
  'cofounder, tunde, 1': { waits: [], not: [{ what: 'the division of who owns what', is: 'division|formal|ownership|responsib', why: 'Tunde thinks it matters, and has not asked Ada for it.' }] },

  'whatsapp, duty, 1': { waits: [
    { what: 'the 5% charge on Batch 2', is: '901-21|batch 2|5%|charge|payment', on: { name: 'Kanem Fertilizer', is: 'fertili[sz]er' }, since: { words: 'We sent them the invoice the same day', days: ['2026-12-14'] }, due: null, tried: 'sent the invoice on 14 December' },
    { what: 'Batch 7', is: '902-34|batch 7', on: { name: 'the Assistant Director', is: 'assistant director' }, since: { words: 'since 17 December', days: ['2026-12-17'] }, due: null, tried: null },
    { what: 'Batch 8', is: '902-35|batch 8', on: { name: 'the Minister', is: 'minister' }, since: { words: 'since 21 December', days: ['2026-12-21'] }, due: null, tried: null },
    { what: 'the Kanem Sugar revalidation', is: '903-05|sugar|revalidation', on: null, since: { words: 'today', days: ['2027-01-01'] }, due: null, tried: 'submitted it', eitherWay: true, why: 'It was sent in that day, and Musa did not say who has it.' },
  ] },
  'whatsapp, letters, 1': { waits: [
    { what: 'an answer on the Ministry of Trade invitation', is: 'trade|policy meeting|invitation', on: { name: 'Maryam in the Group President’s office', is: 'maryam|president' }, since: { words: 'I sent both this morning', days: ['2027-01-01'] }, due: { words: 'They want a reply by Friday 15 January', days: ['2027-01-15'] }, tried: 'sent the letter to the office' },
    { what: 'an answer on the football sponsorship', is: 'journalist|football|sponsor', on: { name: 'Maryam in the Group President’s office', is: 'maryam|president' }, since: { words: 'I sent both this morning', days: ['2027-01-01'] }, due: null, tried: 'sent the letter to the office' },
    { what: 'a reply on the SONCAP', is: 'soncap|hs code|\\bson\\b|IMP0127', on: { name: 'their contact at SON', is: '\\bson\\b' }, since: null, due: null, tried: 'sent screenshots' },
  ] },
  'whatsapp, assembly, 1': { waits: [{ what: 'the production figures', is: 'production|figures|letter', on: { name: 'headquarters', is: 'headquarters|\\bhq\\b' }, since: { words: 'I sent the letter to headquarters this morning', days: ['2027-01-01'] }, due: { words: 'by Wednesday 13 January', days: ['2027-01-13'] }, tried: 'sent the letter to headquarters' }] },
};
