import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT } from '../conversation/a-files-own-reply';
import { THE_RISK_WRITER_PROMPT, afterTheRecordChanged } from '../board/the-risk-writer';
import { theRecordChangedIsToldBy } from '../account/the-record-changed';
import { aReadIsUnderWay } from '../conversation/the-read-is-owed';
import { theCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * AN EMAIL IS ANSWERED BEFORE ITS RISKS ARE READ, AND THEY ARE READ ONCE (channels month, run 11, R11-18).
 *
 * An auditor emailed a letter at 3:00:00 (test clock). Both documents were read by 3:00:30. The risk writer then ran at 3:05:26 and again at
 * 3:09:23, and only then did the auditor read "Thank you. You are not in a check-in that is running, so I have passed this to Wairimu Ndegwa."
 * and Wairimu her note: 9.4 minutes. The door awaited the risk writer before either email, and the email and its letter each started a run.
 *
 * Here the risk writer is slow (it answers only when the spec lets it), and the email's files are read in the background as the real upload
 * reads them, each starting the risk writer when it is read. What the auditor and the lead read, and when, is checked.
 */
const ORG = { id: 'org-kijani', name: 'Kijani Growers', slug: 'kijani' };
const FROM = 'Peter ole Sankale <p.sankale@auditfirm.test>';
const LETTER = {
  subject: 'Audit document request',
  created_at: '2027-02-03T12:00:00Z',
  text: 'Dear Ms Ndegwa,\n\nPlease find attached our request for the year-end documents. We need the signed bank reconciliations by 10 February 2027.\n\nPeter ole Sankale',
  attachments: [{ id: 'a1', filename: 'audit-request-letter.pdf', content_type: 'application/pdf', content: Buffer.from('Audit request. Signed bank reconciliations for every account, by 10 February 2027.').toString('base64') }],
};
const MEANS = 'The auditors want the signed bank reconciliations for every account by Wednesday 10 February.';
/* Changed 24 December 2026 (one-source plan, step 4, part 1): a risk says the item as a pointer to the account, and no day in its own words
   (the day to act on is said beside it), so a sentence with "10 February 2027" in it would be refused and asked for again. */
/* Changed again the same day: a sentence is its facts, then its own words; an item pointed at on its own starts the words. */
/* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): the stand-in writes each sentence whole, in the record's
   words, as the real writer now does; what each reader reads is unchanged. */
const SAYS = [{ about: [{ fact: 'name', ref: 'w-recs' }], says: 'Bank reconciliations are wanted signed by the auditors, and none are on record yet.' }];
const RISK = { item: 'w-recs', says_to_the_lead: SAYS, says_to_the_team: SAYS, latest_useful_date: '2027-02-10', rests_on: 'record', who_acts: 'lead', from_what_was_just_said: true };

const aGate = () => { let open!: () => void; const opened = new Promise<void>((r) => { open = r; }); return { open, opened }; };
const ticks = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

function kijani(theWriterWaitsFor: Promise<void> = Promise.resolve()) {
  const w = aWorldForMail({
    org: ORG,
    users: [{ id: 'u-wairimu', organizationId: ORG.id, email: 'wairimu@kijani.test', firstName: 'Wairimu', lastName: 'Ndegwa', role: 'ADMIN', deletedAt: null, isEmailVerified: true }],
    checkIns: [{ id: 'g-close', label: 'Year-end close', brief: 'Closing the books for the year and getting the audit done.', lead: 'u-wairimu', on: [] }],
    placeOutsideMailIn: 'g-close',
    items: [{ id: 'w-recs', groundId: 'g-close', kind: 'task', name: 'Bank reconciliations', stage: 'planned', dueAt: null, ownerParticipantId: null, fields: {}, createdAt: new Date('2027-01-10') }],
    model: theCheckFindsNothing((system: string) => {
      if (system === AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT) return { forTheLead: MEANS, somethingAtStake: true, aColleague: false, writersFirstName: 'Peter' };
      if (system === THE_RISK_WRITER_PROMPT) return theWriterWaitsFor.then(() => ({ risks: [RISK] }));
      return null;
    }),
  } as any);
  /* Changed 24 December (one-source plan, step 3): the email says the record changed through the one event, which the reports listener
     hands to the risk writer's follower; here the follower is handed it directly, with the world's own database and model. */
  theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => [await afterTheRecordChanged({ prisma: w.prisma, anthropic: (w.service as any).anthropic }, p.groundId, p.heard, !!p.everything)] });
  return w;
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2027-02-03T12:00:30Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
});
afterEach(() => jest.useRealTimers());

describe('an auditor emails a letter while the risk writer is slow', () => {
  it('the auditor is answered before the risk writer has finished, and Wairimu is told once it has, with the day on her board', async () => {
    const writer = aGate();
    const w = kijani(writer.opened);
    const replied = await Promise.race([w.mail(FROM, { ...LETTER, attachments: [] }).then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 1_000))]);
    const toPeter = w.sent.filter((x) => x.to === 'p.sankale@auditfirm.test');
    console.log(`WHAT PETER READS, WHILE THE RISK WRITER IS STILL READING\n${toPeter.map((x) => `Subject: ${x.subject}\n${x.text}`).join('\n')}`);
    expect(replied).toBe(true);
    expect(toPeter).toHaveLength(1);
    expect(toPeter[0].text).toBe('Hello Peter,\n\nThank you for writing. Your message has reached Kijani Growers, and I have passed it on to the person it is for.');
    expect(w.asked.some((a) => a.system === THE_RISK_WRITER_PROMPT)).toBe(true);
    expect(w.sent.filter((x) => x.to === 'wairimu@kijani.test')).toHaveLength(0);

    writer.open();
    await ticks();
    const toWairimu = w.sent.filter((x) => x.to === 'wairimu@kijani.test');
    console.log(`WHAT WAIRIMU READS, ONCE THE RISK WRITER IS DONE\nSubject: ${toWairimu[0]?.subject}\n${toWairimu[0]?.text}`);
    expect(toWairimu).toHaveLength(1);
    expect(toWairimu[0].text).toContain(MEANS);
    expect(toWairimu[0].text).toContain('I have put it on your board as something that needs you. The latest useful day to act is Wednesday 10 February.');
  });

  it('the email and its letter are one thing on record, read by the risk writer once', async () => {
    const w = kijani();
    /* As the real upload does: each file is read in the background, and the risk writer is asked to read again when it is (documents.service.ts). */
    const reads: Array<() => void> = [];
    const upload = (w.service as any).documents.upload;
    (w.service as any).documents = { upload: async (groundId: string, ...rest: any[]) => {
      const doc = await upload(groundId, ...rest);
      const read = aGate();
      reads.push(read.open);
      /* Marked as being read for the whole read, as the upload marks it, through the one pending state (the-read-is-owed.ts). */
      const done = aReadIsUnderWay({ groundId, participantId: null, document: String(doc.fileName ?? doc.id) });
      void read.opened.then(() => { done(); void afterTheRecordChanged({ prisma: w.prisma, anthropic: (w.service as any).anthropic }, groundId); });
      return doc;
    } };
    const mailed = w.mail(FROM, LETTER);
    await ticks();
    /* Changed for the 21 December demo run (F5.E2): one email is one thing on record, so the email's words go with its letter and only the
       letter is a document to read; the risk writer still reads the email's words, and still once. */
    expect(reads).toHaveLength(1);
    reads[0]();
    await mailed;
    await ticks(40);
    expect(w.asked.filter((a) => a.system === THE_RISK_WRITER_PROMPT)).toHaveLength(1);
    const writer = w.asked.find((a) => a.system === THE_RISK_WRITER_PROMPT)!;
    expect(writer.content).toContain('An email from');
    expect(writer.content).toContain('Signed bank reconciliations for every account, by 10 February 2027.');
    expect(w.sent.map((x) => x.to)).toEqual(['p.sankale@auditfirm.test', 'wairimu@kijani.test']);
  });

  /* R12-17, run 12 m-sankale-3: an email kept on a running check-in was never told who has it, so the model wrote no reply for the writer, and
     Peter read the fixed "Thank you. You are not in a check-in that is running, so I have passed this to Wairimu Ndegwa." */
  it('an email kept on a check-in is answered in the model\'s words, naming the lead who has it', async () => {
    const w = aWorldForMail({
      org: ORG,
      users: [{ id: 'u-wairimu', organizationId: ORG.id, email: 'wairimu@kijani.test', firstName: 'Wairimu', lastName: 'Ndegwa', role: 'ADMIN', deletedAt: null, isEmailVerified: true }],
      checkIns: [{ id: 'g-close', label: 'Year-end close', brief: 'Closing the books for the year and getting the audit done.', lead: 'u-wairimu', on: [] }],
      placeOutsideMailIn: 'g-close',
      items: [],
      model: theCheckFindsNothing((system: string, content: string) => {
        if (system !== AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT) return null;
        const told = /\[Their reply\][\s\S]*passed on to Wairimu Ndegwa/.test(String(content));
        return { forTheLead: MEANS, somethingAtStake: false, aColleague: true, writersFirstName: 'Peter', ...(told ? { passed_on: 'Thank you for the year-end document request. I have passed it to Wairimu Ndegwa.' } : {}) };
      }),
    } as any);
    await w.mail(FROM, { ...LETTER, attachments: [] });
    const toPeter = w.sent.filter((x) => x.to === 'p.sankale@auditfirm.test');
    expect(toPeter.map((x) => x.text)).toEqual(['Hello Peter,\n\nThank you for the year-end document request. I have passed it to Wairimu Ndegwa.']);
  });
});
