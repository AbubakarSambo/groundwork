import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { theRecordAcrossTime, type AnAssessmentSeen } from '../patterns/patterns-across-the-assessments';
import { theInstancesAsSentences } from '../patterns/the-next-step-for-each-pattern';
import { theFactsIn, aFactAsALine } from '../conversation/the-facts-on-record';
import { whenItWasSaid } from '../conversation/the-assessment';
import { anAssessmentHolding } from '../conversation/an-assessment-for-a-spec';

/**
 * AN EMAIL FROM SOMEBODY IN A CHECK-IN IS THEIR ANSWER, AND WHAT THEY SAID KEEPS THE DAY THEY SAID IT (Msingi round 3, M3, M21, M13, M22).
 *
 * Fatuma and Tobi use only email. Fatuma sent her four spend sheets with a line each week; they were read and kept "as documents", her check-in
 * never opened, the board said she had done none, and she was told "Yours is the last one". Tobi's week 3 email came with his job cards, was
 * filed as a document, and left week 3 waiting, so his week 4 answer filled week 3 and Baraka read that Tobi had missed week 4. And the board
 * dated "compressor failed overnight", said on 16 November, to its session's week: "On 11 November".
 *
 * Read as each of them reads it: what Fatuma and Tobi are sent back, which session holds their words, what the reminders and the board read
 * (a session still waiting for them is what both call missed), and the day the lead and Ask read beside their words.
 */
const MSINGI = { id: 'org-msingi', name: 'Msingi Foods', slug: 'msingi' };
const SHEET = Buffer.from('Depot,Item,KES\nNairobi,Delivery van fuel,40900\nNakuru,Kifaru reefer trip,27600\nTotal,,286950').toString('base64');
const JOB_CARDS = Buffer.from('JC-0211 Nakuru cold room 1 compressor replaced, 16/11 01:30 to 17/11 23:40').toString('base64');

function msingi() {
  return aWorldForMail({
    org: MSINGI,
    users: [
      { id: 'u-baraka', organizationId: MSINGI.id, email: 'baraka@msingi.test', firstName: 'Baraka', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
      /* Fatuma's sign-in was made the day she was added; she never opened the invitation. */
      { id: 'u-fatuma', organizationId: MSINGI.id, email: 'fatuma@msingi.test', firstName: 'Fatuma', deletedAt: null, isEmailVerified: false },
      { id: 'u-tobi', organizationId: MSINGI.id, email: 'tobi@msingi.test', firstName: 'Tobi', deletedAt: null, isEmailVerified: true },
    ],
    checkIns: [
      { id: 'g-spend', label: 'Get updates from your team', lead: 'u-baraka', on: [{ participantId: 'gp-fatuma', email: 'fatuma@msingi.test', inviteToken: 'tok-fatuma' }] },
      { id: 'g-ops', label: 'Operations updates', lead: 'u-baraka', on: [{ participantId: 'gp-tobi', email: 'tobi@msingi.test', userId: 'u-tobi' }] },
    ],
    sessions: [
      { id: 'fatuma-1', participantId: 'gp-fatuma', sessionNumber: 1, status: 'NOT_STARTED', availableFrom: null },
      { id: 'tobi-1', participantId: 'gp-tobi', sessionNumber: 1, status: 'COMPLETED', availableFrom: new Date('2026-11-04T05:00:00Z') },
      { id: 'tobi-2', participantId: 'gp-tobi', sessionNumber: 2, status: 'COMPLETED', availableFrom: new Date('2026-11-11T05:00:00Z') },
      { id: 'tobi-3', participantId: 'gp-tobi', sessionNumber: 3, status: 'NOT_STARTED', availableFrom: new Date('2026-11-18T05:00:00Z') },
    ],
    readBack: 'You sent the sheet for the week. Is there anything in it Baraka should look at first?',
  });
}

/** What the morning reminders ("overdue", "Yours is the last one") and the board's "has not checked in" read: a session due that nobody has started. */
const stillWaitingFor = (w: ReturnType<typeof msingi>, participantId: string, now: Date) =>
  w.sessions.filter((c) => c.participantId === participantId && c.status === 'NOT_STARTED' && (!c.availableFrom || c.availableFrom <= now)).map((c) => c.sessionNumber);

describe('Fatuma, who uses only email', () => {
  it('her first email accepts her invitation, opens her check-in, and her sheet and her words are her answer', async () => {
    const w = msingi();
    w.at('2026-11-06T12:30:00Z');
    expect(await w.mail('Fatuma Bello <fatuma@msingi.test>', {
      subject: 'Depot spend, week 1',
      text: 'Hi Baraka,\n\nWeek 1 depot spend is attached. The total is KES 286,950 across the four depots.\n\nFatuma',
      attachments: [{ id: 'a1', filename: 'spend-w01.xlsx', content_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', content: SHEET }],
    })).toBe('kept');

    expect(w.accepted).toEqual(['Get updates from your team']);
    /* Her check-in is open and under way, so nothing reads her as never having started. */
    expect(w.sessions.find((c) => c.id === 'fatuma-1')).toMatchObject({ status: 'IN_PROGRESS', startedAt: new Date('2026-11-06T12:30:00Z') });
    /* Her words are her answer in that session, with the day she said them; the sheet is that answer's file, and her mail is not a second file. */
    expect(w.turns).toEqual([{ checkInId: 'fatuma-1', role: 'PERSON', content: 'Hi Baraka,\n\nWeek 1 depot spend is attached. The total is KES 286,950 across the four depots.\n\nFatuma', createdAt: new Date('2026-11-06T12:30:00Z') }]);
    expect(w.uploads.map((u) => ({ groundId: u.groundId, name: u.name, shared: u.shared }))).toEqual([{ groundId: 'g-spend', name: 'spend-w01.xlsx', shared: true }]);
    expect(w.readBacks).toEqual(['fatuma-1']);
    expect(w.forwards.map((f) => ({ status: f.status, checkInId: f.checkInId }))).toEqual([{ status: 'KEPT', checkInId: 'fatuma-1' }]);

    const reply = w.sent.find((x) => x.to === 'fatuma@msingi.test')!;
    console.log(`WHAT FATUMA READS\n${reply.text}`);
    expect(reply.text).toBe([
      'Hello Fatuma,',
      '',
      'Thank you. I have read what you sent and added it to your check-in "Get updates from your team". That includes spend-w01.xlsx.',
      '',
      'You sent the sheet for the week. Is there anything in it Baraka should look at first?',
      '',
      'I will not ask again about anything you have already sent me. You do not need to sign in to anything. You can just reply to this email.',
    ].join('\n'));
    expect(stillWaitingFor(w, 'gp-fatuma', new Date('2026-11-09T08:00:00Z'))).toEqual([]);
  });

  it('a forward is still somebody else\'s mail, kept as material, and still counts as her sending something in her session', async () => {
    const w = msingi();
    w.at('2026-11-20T13:20:00Z');
    await w.mail('fatuma@msingi.test', { subject: 'Fwd: Kifaru invoice', text: '---------- Forwarded message ---------\nFrom: Kifaru <billing@kifaru.test>\nInvoice KCH-77 attached.' });
    expect(w.turns).toEqual([]);
    expect(w.uploads.map((u) => u.name)).toEqual(['Email forwarded on 2026-11-20.txt']);
    expect(w.sessions.find((c) => c.id === 'fatuma-1')!.status).toBe('IN_PROGRESS');
  });
});

describe('Tobi, who uses only email', () => {
  it('his week 3 email with the job cards fills week 3, and his week 4 answer fills week 4', async () => {
    const w = msingi();

    w.at('2026-11-20T18:40:00Z');
    expect(await w.mail('Tobi Adeyemi <tobi@msingi.test>', {
      subject: 'Re: Stock system check-in, week 3',
      text: 'Job cards for 16 to 19 November are attached. Nakuru compressor replaced, Kisumu printer and switch in, Mombasa site prep done.',
      attachments: [{ id: 'a1', filename: 'tobi-job-cards-16-19-nov.jpg', content_type: 'image/jpeg', content: JOB_CARDS }],
    })).toBe('kept');
    expect(w.sessions.find((c) => c.id === 'tobi-3')).toMatchObject({ status: 'IN_PROGRESS', startedAt: new Date('2026-11-20T18:40:00Z') });
    expect(w.turns.map((t) => ({ checkInId: t.checkInId, content: t.content }))).toEqual([
      { checkInId: 'tobi-3', content: 'Job cards for 16 to 19 November are attached. Nakuru compressor replaced, Kisumu printer and switch in, Mombasa site prep done.' },
    ]);
    expect(w.uploads.map((u) => ({ groundId: u.groundId, name: u.name }))).toEqual([{ groundId: 'g-ops', name: 'tobi-job-cards-16-19-nov.jpg' }]);
    const week3 = w.sent.find((x) => x.to === 'tobi@msingi.test')!;
    console.log(`WHAT TOBI READS IN WEEK 3\n${week3.text}`);
    expect(week3.text).toContain('Thank you. I have read what you sent and added it to your check-in "Operations updates". That includes tobi-job-cards-16-19-nov.jpg.');

    /* The clock finishes week 3 once he has gone quiet, and week 4 opens on its own day (grounds.cron: the stale sweep, then the next session). */
    Object.assign(w.sessions.find((c) => c.id === 'tobi-3')!, { status: 'COMPLETED' });
    w.sessions.push({ id: 'tobi-4', participantId: 'gp-tobi', groundId: 'g-ops', sessionNumber: 4, status: 'NOT_STARTED', availableFrom: new Date('2026-11-25T05:00:00Z'), startedAt: null });

    w.at('2026-11-25T10:00:00Z');
    expect(await w.mail('tobi@msingi.test', { subject: 'Re: Stock system check-in, week 4', text: 'Nairobi, Nakuru and Kisumu are done on my side. Mombasa is waiting for the scanners.' })).toBe('kept');
    expect(w.answers).toEqual([{ checkInId: 'tobi-4', userId: 'u-tobi', words: 'Nairobi, Nakuru and Kisumu are done on my side. Mombasa is waiting for the scanners.' }]);
    expect(w.sessions.find((c) => c.id === 'tobi-4')).toMatchObject({ status: 'IN_PROGRESS', startedAt: new Date('2026-11-25T10:00:00Z') });
    const week4 = w.sent.filter((x) => x.to === 'tobi@msingi.test')[1];
    console.log(`WHAT TOBI READS IN WEEK 4\n${week4.text}`);
    expect(week4.text).toBe('Hello Tobi,\n\nThank you for this. What happens next?\n\nYou can just reply to this email.');

    /* Nothing of his is left waiting, so no reminder tells him he is overdue or the last one, and Baraka's board does not count him as missing. */
    expect(stillWaitingFor(w, 'gp-tobi', new Date('2026-11-26T08:30:00Z'))).toEqual([]);
    expect(w.sent.filter((x) => x.to === 'baraka@msingi.test')).toEqual([]);
  });
});

describe('what they said keeps the day they said it', () => {
  /** Tobi's session 2 opened on 11 November; his "compressor failed overnight" came into it by email on 16 November. */
  const tobisSession2 = (): AnAssessmentSeen => {
    const a: any = anAssessmentHolding();
    a.about = { ...a.about, who: 'Tobi Adeyemi', participantId: 'gp-tobi', checkInId: 'tobi-2', sessionNumber: 2, endedAt: '2026-11-11T17:31:00.000Z' };
    a.messages = [
      { n: 1, turnId: 't1', where: 'check-in', at: '2026-11-11T08:00:07.000Z' },
      { n: 2, turnId: 't2', where: 'check-in', at: '2026-11-16T04:40:00.000Z' },
    ];
    a.claims = [{ id: 'r1.claims.0', words: 'Nakuru cold room compressor failed overnight, room is at 14', claim: 'The Nakuru cold room compressor failed', from: [2], whoMaySee: 'the people in this check-in', saidWordForWord: true, proof: 'said', needsProof: true, proofAsked: true }];
    return { checkInId: 'tobi-2', sessionNumber: 2, on: '2026-11-11T17:31:00.000Z', assessment: a };
  };

  it('an item is dated by the message it came from, and by its session only where it has no dated message', () => {
    const s = tobisSession2();
    expect(whenItWasSaid(s.assessment, s.assessment.claims[0], s.on)).toBe('2026-11-16T04:40:00.000Z');
    expect(whenItWasSaid(s.assessment, { from: [9] }, s.on)).toBe('2026-11-11T17:31:00.000Z');
  });

  it('Baraka reads "On 16 November" beside the quote on his board, not the session\'s week', () => {
    const record = theRecordAcrossTime('gp-tobi', [tobisSession2()]);
    const quoted = { instances: record.patterns.flatMap((p) => p.instances) };
    const line = theInstancesAsSentences(quoted);
    console.log(`WHAT BARAKA READS ON THE BOARD\n${line}`);
    expect(line).toBe('On 16 November, the words were “Nakuru cold room compressor failed overnight, room is at 14”.');
  });

  it('Ask reads the same day in the record it answers from', () => {
    const s = tobisSession2();
    const [fact] = theFactsIn(s.assessment, { kind: 'the lead' } as any).filter((f) => f.section === 'claims');
    const line = aFactAsALine(fact, (d) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Nairobi' }));
    console.log(`WHAT ASK READS\n${line}`);
    expect(line).toMatch(/^- Monday 16 November, Tobi Adeyemi said, claims, their word: Nakuru cold room compressor failed overnight, room is at 14/);
  });
});
