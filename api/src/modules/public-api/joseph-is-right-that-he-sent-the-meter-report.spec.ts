/* Changed 24 December (one-source plan, step 3): a correction that holds says the record changed, with his words, through the one event;
   this watches the event (groundId, then what was heard) where it watched the risk writer's entry point, which only the event calls now. */
const riskWrites: any[] = [];
require('../account/the-record-changed').theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => { riskWrites.push([null, p.groundId, p.heard]); return []; } });

import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { askGroundwork } from '../assistant/request-92-harness';
import { byEmail } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { itIsForACheckIn } from '../assistant/who-a-message-is-for';

/**
 * JOSEPH IS RIGHT THAT HE SENT THE METER REPORT (channels month, run 13, R13-10; the first principle), REPLAYED IN HIS ORDER.
 *
 * Monday 25 January, 6:20 in the evening: Joseph emailed Groundwork his routes report, with meter-routes-25-jan.csv. It went into his Monday
 * check-in. Wednesday 27 January: the close message told him "Nothing has been reported or filed since Tuesday 19 January 2027". He replied
 * "That's not right, I sent the meter report on Monday evening. Check my email from Monday, it has the routes file." The door read it as a
 * correction of the record and put it in his check-in's conversation, which cannot look at what he sent, and he read "I cannot check your
 * email from here." A correction now goes to the one check of a correction, which is handed what he sent with the day and the time, and the
 * close message he is answering; when it holds, he is told so plainly and each check-in he is in has its risks written again.
 */
const org = { id: 'org-t', name: 'Tumaini Water Services', slug: 'tumaini' };
const b64 = (s: string) => Buffer.from(s).toString('base64');
const ROUTES = { email_id: 'em-routes', subject: 'Meter report', text: 'Hi,\n\nRoutes report for last week attached. Pickup still at the garage.\n\nJoseph', attachments: [{ id: 'a1', filename: 'meter-routes-25-jan.csv', content_type: 'text/csv', content: b64('route,area,status\nBAM-01,Bamburi,done\nLIK-01,Likoni,not started') }], created_at: '2027-01-25T15:20:00Z' };
const CLOSE_LINE = 'Nothing has been reported or filed since Tuesday 19 January 2027 to show when the pickup will return or whether Likoni and Mtwapa have been finished.';
const HIS_CORRECTION = "That's not right, I sent the meter report on Monday evening. Check my email from Monday, it has the routes file.\n\nJoseph";
const RIGHT = "You're right. Your routes file came in on Monday 25 January at 6:20 in the evening, and I have it. I have put right what said nothing was filed.";

describe('Joseph corrects the close message, and the correction is checked against what he sent', () => {
  it('the door sends his correction to the check of a correction, never into his check-in, with the close message he answers', async () => {
    const w = aWorldForMail({
      org,
      people: [{ id: 'p-joseph', organizationId: org.id, externalId: 'joseph', displayName: 'Joseph Kirui', givenName: 'Joseph', email: 'joseph@tumaini.test', active: true, linkedUserId: 'u-joseph' }],
      users: [
        { id: 'u-amani', organizationId: org.id, email: 'amani@tumaini.test', firstName: 'Amani', lastName: 'Otieno', role: 'ADMIN', deletedAt: null },
        { id: 'u-joseph', organizationId: org.id, email: 'joseph@tumaini.test', firstName: 'Joseph', lastName: 'Kirui', role: 'MEMBER', deletedAt: null },
      ],
      checkIns: [{ id: 'g-monday', label: 'Monday check-in', lead: 'u-amani', on: [{ participantId: 'gp-joseph', email: 'joseph@tumaini.test', userId: 'u-joseph' }] }],
      readBack: 'I have read your routes sheet.',
    });
    w.at('2027-01-25T15:20:00Z');
    await w.mail('Joseph Kirui <joseph@tumaini.test>', ROUTES);
    expect(w.uploads.map((u) => u.name)).toEqual(['meter-routes-25-jan.csv']);

    /* The one reading, as the model reads his words: a correction of something on record. */
    w.whatsapp.whatAMessageIs = async () => ({ is: 'note', checkInId: null, stops: false, means: { kind: 'correction' } });
    const asked: any[] = [];
    (w.service as any).assistant.respondByEmail = async (_o: string, _p: string, words: string, thread: string) => { asked.push({ words, thread }); return { blocks: [{ type: 'text', body: RIGHT }] }; };
    w.at('2027-01-27T12:30:00Z');
    const answersBefore = w.answers.length;
    await w.mail('Joseph Kirui <joseph@tumaini.test>', { email_id: 'em-correction', subject: 'Re: Monday check-in - check-in 1 is complete', text: `${HIS_CORRECTION}\n\nOn Wed, 27 Jan 2027 at 09:00, Groundwork wrote:\n> Check-in 1 of Monday check-in has closed.\n> ${CLOSE_LINE}`, created_at: '2027-01-27T12:30:00Z' });

    const toJoseph = w.sent.filter((m) => m.to === 'joseph@tumaini.test').map((m) => m.text);
    console.log(`WHAT JOSEPH READS\n${toJoseph[toJoseph.length - 1]}`);
    expect(w.answers.length).toBe(answersBefore);
    expect(asked).toHaveLength(1);
    expect(asked[0].words).toMatch(/^That's not right, I sent the meter report on Monday evening/);
    expect(asked[0].thread).toContain('Nothing has been reported or filed since Tuesday 19 January 2027');
    expect(toJoseph[toJoseph.length - 1]).toBe(`Hello Joseph,\n\n${RIGHT}`);
    expect(toJoseph.join('\n')).not.toMatch(/cannot check your email/);
  });

  it('a correction is read as one on every door, and nothing else the reading calls a note is', () => {
    expect(itIsForACheckIn({ is: 'note', checkInId: null, stops: false, means: { kind: 'correction' } } as any)).toBe(false);
    expect(itIsForACheckIn({ is: 'note', checkInId: null, stops: false, means: { kind: 'update' } } as any)).toBe(true);
    /* Changed 31 December 2026: a correction said inside their check-in is answered there, in the one conversation (\"You missed me\", \"*misread\").
       The check-in corrects itself (whatsapp/one-conversation-on-whatsapp.spec.ts); a correction said to Ask is still checked against the record. */
    expect(itIsForACheckIn({ is: 'answer', checkInId: 'c', stops: false, means: { kind: 'correction' } } as any)).toBe(true);
    expect(itIsForACheckIn({ is: 'answer', checkInId: 'c', stops: false, means: { kind: 'update' } } as any)).toBe(true);
  });

  it('the check is handed what he sent, with the day and the time, and the close message; when it holds, his check-in\'s risks are written again', async () => {
    let handed = '';
    /* Changed 22 December (BB4): the reply is written by a second step after the writes, so only the check's own input is kept here. */
    const engine = { extract: jest.fn(async (_s: string, h: any[], tool: any) => { if (tool?.name !== 'the_correction_checked') return null; handed = String(h?.[0]?.content ?? ''); return { verdict: 'backed', found: RIGHT }; }) };
    const h = askGroundwork({ userId: 'u-joseph', engine, participants: [{ id: 'gp-joseph', groundId: 'g-monday', ground: { id: 'g-monday', label: 'Monday check-in', organizationId: 'org-t', initiatorId: 'u-amani' } }] });
    const p: any = h.prisma;
    p.groundDocument.findMany = jest.fn(async (q: any) => (q?.where?.participantId ? [{ fileName: 'meter-routes-25-jan.csv', createdAt: new Date('2027-01-25T15:20:09Z') }] : []));
    p.inboundForward = { findMany: jest.fn(async () => [{ subject: 'Meter report', toAddress: 'assistant+tumaini@myground.work', attachments: [{ fileName: 'meter-routes-25-jan.csv' }], receivedAt: new Date('2027-01-25T15:20:01Z') }]) };
    p.organization.findUnique = jest.fn(async () => ({ name: 'Tumaini Water Services', timeZone: 'Africa/Nairobi' }));
    const checked: any = await byEmail(() => (h.service as any).aCorrectionChecked('org-t', 'u-joseph', HIS_CORRECTION), `Check-in 1 of Monday check-in has closed.\n${CLOSE_LINE}`);
    console.log(`WHAT THE CHECK IS HANDED\n${handed}`);
    /* Changed 23 December 2026 (b179d621b, the 21 December demo run, F1.10): each file is named by its one namer (aDocumentsName), which gives
       its readable name; with nothing more known of it, that is its file name, with no "the file" before it. */
    expect(handed).toContain('- meter-routes-25-jan.csv, which came on Monday 25 January 2027 at 6:20 pm');
    expect(handed).toContain('an email with the subject "Meter report", with meter-routes-25-jan.csv, which came on Monday 25 January 2027 at 6:20 pm');
    expect(handed).toContain(CLOSE_LINE);
    expect(checked?.verdict).toBe('backed');
    await new Promise((r) => setImmediate(r));
    expect(riskWrites.map((a) => a[1])).toContain('g-monday');
    expect(riskWrites.find((a) => a[1] === 'g-monday')?.[2]?.words).toContain('it holds');
  });
});
