import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT } from '../conversation/a-files-own-reply';
import { createHash } from 'crypto';
import { THE_RISK_WRITER_PROMPT, afterTheRecordChanged, theRiskKeptOn, theRisksAsThisReaderReadsThem } from '../board/the-risk-writer';
import { theRecordChangedIsToldBy } from '../account/the-record-changed';

/**
 * AN EMAIL FROM OUTSIDE TELLS THE LEAD WHAT IN IT MATTERS (Msingi round 2, M5; fix-plan-round-3, D1 and groups 3 and 11).
 *
 * Sokoware's StockPro renewal was kept for Baraka, and the note he was sent said only "It is about StockPro licence SP-MSF-0412: renewal
 * confirmed". It never said the licence renews for KES 1,180,000, that the 20 November notice date had passed, or that a 30-day extension at
 * KES 155,000 was still open until 30 November. Now the email and the files kept with it are read whole, Baraka reads what they mean for him,
 * and, because a date and money are at stake, the email goes to the risk writer, so the risk is kept on the board with its latest useful day.
 *
 * The model is a stand-in. What it is handed is checked, so the proof is that the email's words, not its subject line, reach it; and what
 * Baraka, Sokoware and Wanjiku each read is checked word for word.
 */
const MSINGI = { id: 'org-msingi', name: 'Msingi Foods', slug: 'msingi' };
const FROM = 'Wanjiru Kariuki <wanjiru@sokoware.test>';
const CONFIRMED = {
  subject: 'StockPro licence SP-MSF-0412: renewal confirmed',
  created_at: '2026-11-23T09:00:00Z',
  text: 'Dear Mr Mutua,\n\nAs we did not receive notice by 20 November, your StockPro licence renews on 1 December 2026 for twelve months. Our invoice for KES 1,180,000 will follow.\n\nIf you need only a short bridge while you finish moving depots, we can instead offer a one-off 30-day extension at KES 155,000, if you ask in writing by 30 November.\n\nKind regards,\nWanjiru Kariuki\nAccounts, Sokoware Ltd (TEST)',
};
const NOTICE = {
  subject: 'StockPro licence SP-MSF-0412: renewal notice',
  created_at: '2026-11-02T09:10:00Z',
  text: 'Dear Mr Mutua,\n\nPlease find attached the renewal notice for your StockPro licence, which runs until 30 November 2026.\n\nKind regards,\nWanjiru Kariuki\nAccounts, Sokoware Ltd (TEST)',
  attachments: [{
    id: 'a1', filename: 'sokoware-renewal-notice.pdf', content_type: 'application/pdf',
    content: Buffer.from('StockPro licence SP-MSF-0412 renews automatically on 1 December 2026 for 12 months at KES 1,180,000, for all depots, unless written notice is received by 5 pm on Friday 20 November 2026.').toString('base64'),
  }],
};

const WHAT_IT_MEANS_NOW = 'Sokoware says no notice came by 20 November, so your StockPro licence renews on 1 December for twelve months at KES 1,180,000. You can still ask them in writing by 30 November for a one-off 30-day extension at KES 155,000 instead.';
const WHAT_IT_MEANS_FIRST = 'Your StockPro licence renews on 1 December for 12 months at KES 1,180,000 for all depots, unless you give Sokoware written notice by 5 pm on Friday 20 November.';

/** The stand-in model: the note for the lead, and the risk writer, each answering only from what it is handed. */
/* Read again in the same run, the Kisumu count's risk gets a new day: a fresh risk that is not the email's (Msingi round 5). */
const KISUMU_RISK = { item: 'w-kisumu', says_to_the_lead: 'The Kisumu count was due on 7 November and is not proven.', says_to_the_team: 'The Kisumu count was due on 7 November and is not proven.', latest_useful_date: '2026-11-07', rests_on: 'record', who_acts: 'lead' };

function theModel(atStake = true, kisumuToo = false) {
  return (system: string, content: string) => {
    const withKisumu = (r: { risks: unknown[] }) => (kisumuToo ? { risks: [KISUMU_RISK, ...r.risks] } : r);
    if (system === AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT) {
      if (content.includes('KES 155,000')) return { forTheLead: WHAT_IT_MEANS_NOW, somethingAtStake: atStake };
      if (content.includes('5 pm on Friday 20 November')) return { forTheLead: WHAT_IT_MEANS_FIRST, somethingAtStake: atStake };
      return { forTheLead: '', somethingAtStake: false };
    }
    if (system === THE_RISK_WRITER_PROMPT) {
      /* A risk only from what it was handed: the email, as something just heard in the check-in, against the item on record. */
      if (!/JUST SAID IN A CHECK-IN[\s\S]*KES 1,180,000/.test(content) || !content.includes('"id":"w-mombasa"')) return withKisumu({ risks: [] });
      return withKisumu(content.includes('KES 155,000')
        ? { risks: [{ item: 'w-mombasa', says_to_the_lead: 'StockPro renews on 1 December for a year at KES 1,180,000 while the Mombasa depot is still on it. A one-off 30-day extension at KES 155,000 covers Mombasa to its 4 December cutover, if you ask Sokoware in writing by 30 November.', says_to_the_team: 'StockPro renews on 1 December for a year at KES 1,180,000 while the Mombasa depot is still on it. A one-off 30-day extension at KES 155,000 covers Mombasa to its 4 December cutover, if the lead asks Sokoware in writing by 30 November.', latest_useful_date: '2026-11-30', cost: { amount: 1180000, currency: 'KES', per: 'once' }, rests_on: 'record', who_acts: 'lead', from_what_was_just_said: true }] }
        : { risks: [{ item: 'w-mombasa', says_to_the_lead: 'StockPro renews for all depots on 1 December for a year at KES 1,180,000 unless written notice reaches Sokoware by 5 pm on Friday 20 November.', says_to_the_team: 'StockPro renews for all depots on 1 December for a year at KES 1,180,000 unless written notice reaches Sokoware by 5 pm on Friday 20 November.', latest_useful_date: '2026-11-20', rests_on: 'record', who_acts: 'lead', from_what_was_just_said: true }] });
    }
    return null;
  };
}

function msingi(opts: { atStake?: boolean; items?: boolean; model?: boolean; kisumuOnTheBoard?: boolean; mombasa?: boolean } = {}) {
  const w = aWorldForMail({
    org: MSINGI,
    users: [
      { id: 'u-baraka', organizationId: MSINGI.id, email: 'baraka@msingi.test', firstName: 'Baraka', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
      { id: 'u-wanjiku', organizationId: MSINGI.id, email: 'wanjiku@msingi.test', firstName: 'Wanjiku', role: 'MEMBER', deletedAt: null, isEmailVerified: true },
    ],
    checkIns: [
      { id: 'g-stock', label: 'Stock system', brief: 'Moving every depot from StockPro to Ledgerline before the StockPro licence ends on 30 November.', lead: 'u-baraka', on: [] },
      { id: 'g-spend', label: 'Depot spend', brief: 'Depot spend against the November budget.', lead: 'u-wanjiku', on: [] },
    ],
    placeOutsideMailIn: 'g-stock',
    items: opts.items === false ? [] : [
      ...(opts.mombasa === false ? [] : [{ id: 'w-mombasa', groundId: 'g-stock', kind: 'task', name: 'Mombasa off StockPro', stage: 'planned', dueAt: new Date('2026-12-04T00:00:00Z'), ownerParticipantId: null, fields: { cutover: '4 December' }, createdAt: new Date('2026-11-01') }]),
      ...(opts.kisumuOnTheBoard ? [{
        id: 'w-kisumu', groundId: 'g-stock', kind: 'task', name: 'Kisumu off StockPro', stage: 'in progress', dueAt: new Date('2026-11-09T00:00:00Z'), ownerParticipantId: null, createdAt: new Date('2026-11-01'),
        fields: { _risk: {
          key: createHash('sha1').update('w-kisumu|2026-11-09').digest('hex').slice(0, 16), actBy: '2026-11-09', cost: null, costShared: false, restsOn: null, restsOnShared: true, actsParticipantId: null, writtenOn: '2026-11-10T06:00:00.000Z', writtenWith: 'v1',
          says: { toTheLead: KISUMU_RISK.says_to_the_lead, toTheTeam: KISUMU_RISK.says_to_the_team },
        } },
      }] : []),
    ],
    model: opts.model === false ? undefined : theModel(opts.atStake ?? true, opts.kisumuOnTheBoard ?? false),
  });
  /* The risk writer follows the record-changed event (24 December), as the reports listener wires it. */
  theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => [await afterTheRecordChanged({ prisma: w.prisma, anthropic: (w.service as any).anthropic }, p.groundId, p.heard, !!p.everything)] });
  return w;
}

const theNoteTo = (w: ReturnType<typeof msingi>, address: string) => w.sent.filter((x) => x.to === address);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-11-23T09:30:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
});
afterEach(() => jest.useRealTimers());

describe('Sokoware confirms the StockPro renewal, on 23 November', () => {
  it('Baraka reads the renewal, the notice date and the extension, never only the subject line', async () => {
    const w = msingi();
    expect(await w.mail(FROM, CONFIRMED)).toBe('kept for the lead');
    const [toBaraka] = theNoteTo(w, 'baraka@msingi.test');
    console.log(`WHAT BARAKA READS\nSubject: ${toBaraka.subject}\n${toBaraka.text}`);
    expect(toBaraka.subject).toBe('An email from someone at Sokoware');
    expect(toBaraka.text).toBe([
      'Hello Baraka,',
      '',
      'An email came in from someone at Sokoware, from wanjiru@sokoware.test. Nobody has added that address to Groundwork, so I do not know who wrote it.',
      WHAT_IT_MEANS_NOW,
      'I have kept it with your check-in “Stock system”, and I read it as from someone at Sokoware.',
      'I have put it on your board as something that needs you. The latest useful day to act is Monday 30 November.',
      'Tell me if this person works with you. I will add them, so their next email is theirs, and I will ask them for their updates in a check-in.',
    ].join('\n'));
    expect(toBaraka.text).toContain('KES 1,180,000');
    expect(toBaraka.text).toContain('20 November');
    expect(toBaraka.text).toContain('KES 155,000');
    expect(toBaraka.text).not.toContain('It is about');
    expect(toBaraka.text).not.toContain(CONFIRMED.subject);
  });

  it('the model is handed the whole email, kept, with today\'s date and who it is from', async () => {
    const w = msingi();
    await w.mail(FROM, CONFIRMED);
    const note = w.asked.find((a) => a.system === AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT)!;
    expect(note.content).toContain('Today is 2026-11-23.');
    expect(note.content).toContain('It is from someone at Sokoware.');
    expect(note.content).toContain('Our invoice for KES 1,180,000 will follow.');
    expect(note.content).toContain('a one-off 30-day extension at KES 155,000, if you ask in writing by 30 November');
  });

  it('a risk is written through the one risk store, on the item it is about, with its latest useful day', async () => {
    const w = msingi();
    await w.mail(FROM, CONFIRMED);
    const writer = w.asked.find((a) => a.system === THE_RISK_WRITER_PROMPT)!;
    expect(writer.content).toContain('JUST SAID IN A CHECK-IN');
    expect(writer.content).toContain('An email from someone at Sokoware, kept for the lead.');
    expect(writer.content).toContain('KES 155,000');
    const risk = theRiskKeptOn(w.items.find((i) => i.id === 'w-mombasa')!.fields)!;
    console.log(`THE RISK ON THE BOARD\n${JSON.stringify(risk.says.toTheLead)} (latest useful day ${risk.actBy})`);
    expect(risk).toMatchObject({ actBy: '2026-11-30', actsParticipantId: null });
    expect(JSON.stringify(risk.says.toTheLead)).toContain('KES 1,180,000');
    expect(JSON.stringify(risk.says.toTheLead)).toContain('KES 155,000');
  });

  it('Sokoware is thanked and told nothing from the record; Wanjiku, who runs the other check-in, is told nothing', async () => {
    const w = msingi();
    await w.mail(FROM, CONFIRMED);
    const [toSokoware] = theNoteTo(w, 'wanjiru@sokoware.test');
    console.log(`WHAT SOKOWARE READS\n${toSokoware.text}`);
    expect(toSokoware.text).toBe('Hello,\n\nThank you for writing. Your message has reached Msingi Foods, and I have passed it on to the person it is for.');
    expect(toSokoware.text).not.toMatch(/Baraka|Stock system|board|KES|November/);
    expect(theNoteTo(w, 'wanjiku@msingi.test')).toEqual([]);
  });
});

describe('the risk Baraka reads on his board, in the money the letter is written in', () => {
  it('keeps KES 1,180,000 as its cost and reads "KES 1,180,000" in the model\'s own sentence, never in naira', async () => {
    const w = msingi();
    await w.mail(FROM, CONFIRMED);
    const risk = theRiskKeptOn(w.items.find((i) => i.id === 'w-mombasa')!.fields)!;
    expect(risk.cost).toEqual({ minor: 118_000_000, currency: 'KES', per: 'once' });
    const [hisRisk] = await theRisksAsThisReaderReadsThem(w.prisma, 'g-stock', { runsIt: true, participantId: null }, new Date('2026-11-23T09:30:00Z'));
    console.log(`THE RISK LINE BARAKA READS\n${hisRisk.text}`);
    expect(hisRisk.text).toBe('StockPro renews on 1 December for a year at KES 1,180,000 while the Mombasa depot is still on it. A one-off 30-day extension at KES 155,000 covers Mombasa to its 4 December cutover, if you ask Sokoware in writing by 30 November. The latest useful day to act is Monday 30 November. It is yours to act on.');
    expect(hisRisk.text).not.toContain('₦');
  });
});

describe('Sokoware\'s first notice, on 2 November, with the terms in the attached letter', () => {
  it('the attached letter is read with the email, and Baraka reads the notice date before it passes', async () => {
    jest.setSystemTime(new Date('2026-11-02T09:30:00Z'));
    const w = msingi();
    await w.mail(FROM, NOTICE);
    const note = w.asked.find((a) => a.system === AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT)!;
    expect(note.content).toContain('unless written notice is received by 5 pm on Friday 20 November 2026');
    const [toBaraka] = theNoteTo(w, 'baraka@msingi.test');
    console.log(`WHAT BARAKA READS ON 2 NOVEMBER\n${toBaraka.text}`);
    expect(toBaraka.text).toContain(WHAT_IT_MEANS_FIRST);
    expect(toBaraka.text).toContain('I have kept it, with sokoware-renewal-notice.pdf, with your check-in “Stock system”');
    expect(toBaraka.text).toContain('I have put it on your board as something that needs you. The latest useful day to act is Friday 20 November.');
    expect(theRiskKeptOn(w.items[0].fields)).toMatchObject({ actBy: '2026-11-20' });
  });
});

describe('what the note says only when it is true', () => {
  it('another item\'s risk written again in the same run, with a day that has passed, is not told as the email\'s own (Msingi round 5)', async () => {
    const w = msingi({ kisumuOnTheBoard: true });
    await w.mail(FROM, CONFIRMED);
    const [toBaraka] = theNoteTo(w, 'baraka@msingi.test');
    expect(toBaraka.text).toContain('I have put it on your board as something that needs you. The latest useful day to act is Monday 30 November.');
    expect(toBaraka.text).not.toContain('7 November');
  });

  it('the email writes no risk of its own, though the board has others: the note says nothing about the board', async () => {
    const w = msingi({ kisumuOnTheBoard: true, mombasa: false });
    await w.mail(FROM, CONFIRMED);
    expect(w.asked.some((a) => a.system === THE_RISK_WRITER_PROMPT)).toBe(true);
    const [toBaraka] = theNoteTo(w, 'baraka@msingi.test');
    expect(toBaraka.text).not.toContain('board');
  });

  it('nothing at stake: the risk writer reads it once, as it reads every arrival, and the note says nothing about the board', async () => {
    const w = msingi({ atStake: false });
    await w.mail(FROM, CONFIRMED);
    expect(w.asked.filter((a) => a.system === THE_RISK_WRITER_PROMPT)).toHaveLength(1);
    const [toBaraka] = theNoteTo(w, 'baraka@msingi.test');
    expect(toBaraka.text).toContain(WHAT_IT_MEANS_NOW);
    expect(toBaraka.text).not.toContain('board');
  });

  it('no item for the risk to be kept on: no risk is written, and the note does not say it is on the board', async () => {
    const w = msingi({ items: false });
    await w.mail(FROM, CONFIRMED);
    const [toBaraka] = theNoteTo(w, 'baraka@msingi.test');
    expect(toBaraka.text).toContain(WHAT_IT_MEANS_NOW);
    expect(toBaraka.text).not.toContain('board');
  });

  it('no model: Baraka is told plainly to open it, never handed the subject line as if it were what matters', async () => {
    const w = msingi({ model: false });
    await w.mail(FROM, CONFIRMED);
    const [toBaraka] = theNoteTo(w, 'baraka@msingi.test');
    expect(toBaraka.text).toContain('I could not read it for you, so open it in your check-in to see what it says.');
    expect(toBaraka.text).not.toContain(CONFIRMED.subject);
  });
});
