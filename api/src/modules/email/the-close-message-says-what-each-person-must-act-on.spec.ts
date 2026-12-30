import { theLinesOf, theWordsOf } from './a-mail-as-it-is-read-for-specs';
import { RoundDigestService } from './round-digest.service';
import { whatAParticipantMayRead } from '../reports/the-judgement-is-the-leads';

/* The count is the one count every page reads; here it is the event's, three of the four asked. */
jest.mock('../reports/how-many-have-answered', () => ({ howManyHaveAnswered: async () => null }));
/* The two doors are found by name; the real classes are only their names here. */
jest.mock('../reports/reports.service', () => ({ ReportsService: class ReportsService {} }));
jest.mock('../whatsapp/whatsapp.service', () => ({ WhatsAppService: class WhatsAppService {} }));

/**
 * THE CLOSE MESSAGE CARRIES WHAT EACH PERSON MUST ACT ON, ON EVERY DOOR THEY HAVE (channels month, run 12, R12-7).
 *
 * When check-in 1 of Amani's "Monday check-in" closed, Joseph's email read "3 of 4 people checked in. Two risks in your part of the work
 * need acting on ... the check-in's board shows what they are and who should act. Read it on the check-in's board at http://...". What
 * the risks were was only on the web. Amani, who runs it and has only a WhatsApp number, got nothing, because the message went by email
 * alone. Now each person reads their own finding and the risks on their own part, as the board says them to them, and Amani reads the
 * findings and the risks as his weekly letter says them, on WhatsApp. Nobody but Amani reads anybody else's finding or his judgement.
 */
const FULL_REPORT = {
  findings: [
    { participantId: 'gp-joseph', text: 'Joseph said the garage invoice for the field ops pickup is 84,000, and it is waiting for approval.' },
    { participantId: 'gp-zawadi', text: 'Zawadi said the December close is done and salaries were paid on the 25th.' },
  ],
  theJudgement: { theGap: 'Joseph is waiting on Amani for an approval he could have chased last week.' },
};
const PICKUP_RISK = {
  key: 'k-pickup',
  says: {
    toTheLead: 'The field ops pickup cannot go back on the road until you approve the garage invoice of 84,000.',
    toTheTeam: 'The field ops pickup cannot go back on the road until the garage invoice of 84,000 is approved.',
  },
  actBy: '2099-12-31', cost: null, restsOn: null, restsOnShared: false, actsParticipantId: 'gp-joseph',
  writtenOn: '2026-12-13', writtenWith: 'the-risk-writer.ts, group 11',
};
const PEOPLE = [
  /* Amani runs it and gave a WhatsApp number only: his address is the placeholder nobody can receive at. */
  { id: 'gp-amani', userId: 'u-amani', email: 'amani@unclaimed.invalid', partyType: 'INITIATOR', managingOnly: true, createdAt: new Date() },
  { id: 'gp-joseph', userId: 'u-joseph', email: 'joseph@tumaini.test', partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date() },
  { id: 'gp-zawadi', userId: 'u-zawadi', email: 'zawadi@tumaini.test', partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date() },
];
const PHONES: Record<string, string> = { 'u-amani': '+254711200001' };
const FIRST_NAMES: Record<string, string> = { 'u-amani': 'Amani', 'u-joseph': 'Joseph', 'u-zawadi': 'Zawadi' };

function theCheckIn(overWhatsApp = true, risk: any = PICKUP_RISK, more: Record<string, any> = {}) {
  const tables: any = {
    ground: { findUnique: async () => ({ organizationId: 'org-tumaini', label: 'Monday check-in', initiatorId: 'u-amani', scenario: 'PULSE_CHECK', peersVisibleToEachOther: false, overWhatsApp, participants: PEOPLE.map((p) => ({ ...p, nameGiven: null, user: { firstName: FIRST_NAMES[p.userId] } })) }) },
    workItem: { findMany: async () => [{ id: 'i-pickup', name: 'Field ops pickup', stage: 'Waiting on someone else', ownerParticipantId: 'gp-joseph', fields: { _risk: risk } }] },
    person: { findFirst: async (q: any) => {
      if (q?.where?.linkedUserId) return PHONES[q.where.linkedUserId] ? { phone: PHONES[q.where.linkedUserId] } : null;
      const email = q?.where?.email;
      return typeof email === 'string' && email.endsWith('@tumaini.test') ? { externalId: email, timezone: 'Africa/Nairobi' } : null;
    } },
    emailPreference: { findUnique: async () => ({ id: 'pref', roundDigest: true, nudges: true, unsubscribedAt: null, quietBeforeHour: 0, quietAfterHour: 23 }) },
    user: { findUnique: async (q: any) => ({ firstName: FIRST_NAMES[q?.where?.id] ?? null, phoneNumber: null }) },
    organization: { findUnique: async () => ({ name: 'Tumaini Water Services', timezone: 'Africa/Nairobi' }) },
    ...more,
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: (_x, k: string) => async () => (k === 'findMany' ? [] : k === 'count' ? 0 : null) }) });
  /*
   * The report as each person opens it, through the one rule the wrapper applies: a person keeps their own finding and never the judgement.
   * The wrapper also says a person's own name as "you"; that is all the replace stands for.
   */
  const theirRow: Record<string, string> = { 'u-amani': 'gp-amani', 'u-joseph': 'gp-joseph', 'u-zawadi': 'gp-zawadi' };
  const reports = { get: async (_g: string, userId: string) => {
    const served: any = whatAParticipantMayRead(FULL_REPORT, { isLead: userId === 'u-amani', participantId: theirRow[userId] ?? null });
    return { ...served, findings: served.findings.map((f: any) => ({ ...f, text: f.text.replace(`${FIRST_NAMES[userId]} said`, 'You said') })) };
  } };
  const whatsapp = { sendFor: jest.fn(async () => ({ sent: true })) };
  const moduleRef: any = { get: (token: any) => (token?.name === 'WhatsAppService' ? whatsapp : reports) };
  const email = { sendRoundDigest: jest.fn(async () => 'sent') };
  const svc = new RoundDigestService(prisma, email as any, { get: () => 'https://app.myground.work' } as any, moduleRef);
  return { svc, email, whatsapp };
}

const CLOSED = { groundId: 'g-monday', sessionNumber: 1, participantCount: 4, waitedOn: 4, accountsGiven: 3 } as any;

/* What is untold depends on the hour where the organisation is (before the morning, the night), so a case that reads it sets the clock. */
async function atTheClock<T>(iso: string, run: () => Promise<T>): Promise<T> {
  const was = { clock: process.env.LOCAL_TEST_CLOCK, allowed: process.env.LOCAL_TEST_CLOCK_ALLOWED };
  Object.assign(process.env, { LOCAL_TEST_CLOCK: iso, LOCAL_TEST_CLOCK_ALLOWED: 'true' });
  try { return await run(); } finally {
    for (const [k, v] of [['LOCAL_TEST_CLOCK', was.clock], ['LOCAL_TEST_CLOCK_ALLOWED', was.allowed]] as const) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}
/* Midday in Lagos (two in Nairobi) on 20 December: after the morning's hours and before the night, wherever its zone is read. */
const AFTERNOON = '2026-12-20T11:00:00Z';

describe('the close message says what each person must act on, on every door they have', () => {
  it('Joseph\'s email carries his own finding and the risk on his part, as the board says it to him, and nobody else\'s finding or Amani\'s judgement', async () => {
    const { svc, email } = theCheckIn();
    await svc.onRoundCompleted(CLOSED);
    const josephs = (email.sendRoundDigest.mock.calls as any[]).find((c) => c[0] === 'joseph@tumaini.test');
    /* Changed 30 December 2026 (every email looks right): the email has its own layout; WhatsApp keeps the words it had (below). */
    const read = theLinesOf(josephs[1]);
    console.log(`WHAT JOSEPH READS BY EMAIL\n${read.join('\n')}`);
    expect(josephs[1].subject).toBe('Monday check-in has closed. 3 of 4 checked in');
    expect(read).toEqual([
      'Monday check-in has closed',
      '3 of 4 checked in',
      'The main thing the report found: You said the garage invoice for the field ops pickup is 84,000, and it is waiting for approval.',
      'What could go wrong',
      'The field ops pickup cannot go back on the road until the garage invoice of 84,000 is approved. The latest useful day to act is Thursday 31 December. It is yours to act on.',
      'Read the report (https://app.myground.work/grounds/g-monday)',
    ]);
    expect(read.join(' ')).not.toMatch(/Zawadi said|could have chased|board shows what they are/);
    const zawadis = (email.sendRoundDigest.mock.calls as any[]).find((c) => c[0] === 'zawadi@tumaini.test');
    console.log(`WHAT ZAWADI READS BY EMAIL\n${theWordsOf(zawadis[1])}`);
    expect(theWordsOf(zawadis[1])).toContain('The main thing the report found: You said the December close is done');
    expect(theWordsOf(zawadis[1])).not.toMatch(/garage|pickup|could have chased/);
  });

  it('Amani, who runs it and has only a WhatsApp number, gets the findings and the risks on WhatsApp, with the approved template\'s words ready', async () => {
    const { svc, email, whatsapp } = theCheckIn();
    /* CHANGED (recording 14, F2.6): what he has not been told is read at the hour it is written; this pins the afternoon, which it read by chance. */
    await atTheClock(AFTERNOON, () => svc.onRoundCompleted(CLOSED));
    expect((email.sendRoundDigest.mock.calls as any[]).map((c) => c[0])).not.toContain('amani@unclaimed.invalid');
    const toAmani = (whatsapp.sendFor.mock.calls as any[]).find((c) => c[1] === '+254711200001');
    console.log(`WHAT AMANI READS ON WHATSAPP\n${toAmani?.[2]}`);
    expect(toAmani).toBeTruthy();
    expect(toAmani[0]).toBe('org-tumaini');
    expect(toAmani[2]).toBe([
      'Check-in 1 of Monday check-in has closed.',
      '3 of 4 people checked in.',
      'Here is what the report found. Joseph said the garage invoice for the field ops pickup is 84,000, and it is waiting for approval. Zawadi said the December close is done and salaries were paid on the 25th.',
      'Here is what is at risk. The field ops pickup cannot go back on the road until you approve the garage invoice of 84,000. The latest useful day to act is Thursday 31 December. Joseph is the one to act on it.',
      'You can read all of it on the check-in\'s board at https://app.myground.work/grounds/g-monday',
    ].join('\n'));
    /* Outside the 24 hours it goes as the approved groundwork_first_contact: the organisation's name and these words. */
    expect(toAmani[3]).toEqual({ kind: 'round-closed', params: ['Tumaini Water Services', toAmani[2]], paramsFor: { groundwork_first_contact: [toAmani[2]] } });
  });

  /* The burden test, 27 December 2026: the same thing is never told on both channels. */
  it('somebody with a number and an address reads it once: on WhatsApp where it went or waits for the morning, by email where it did not', async () => {
    const amanis = async (went: any) => {
      const { svc, email, whatsapp } = theCheckIn();
      whatsapp.sendFor.mockImplementation(async () => went);
      const byEmail = jest.spyOn(svc as any, 'byEmail');
      await svc.onRoundCompleted(CLOSED);
      expect(email.sendRoundDigest).toHaveBeenCalled();
      return byEmail.mock.calls.some((c: any[]) => c[2].id === 'gp-amani');
    };
    expect(await amanis({ sent: true })).toBe(false);
    expect(await amanis({ sent: false, error: 'Quiet hours where the organisation is; held until 2026-12-21T04:00:00.000Z' })).toBe(false);
    expect(await amanis({ sent: false, error: 'This person has not written to Groundwork in the last 24 hours' })).toBe(true);
  });

  /*
   * Recording 13, F4: at seven on Friday Fatima's close message and her morning summary said the same risks in the same minute. What the close
   * message says needs the person who runs it now comes from the one owner of what she has been told (the told keys the morning marks).
   */
  describe('what it says needs Amani is only what he has not been told yet', () => {
    const DUE = { ...PICKUP_RISK, actBy: '2026-12-20' };
    /* CHANGED in the Busara recording: a risk told is remembered by its item. Remembered by the risk's own key, it was told again whenever the model wrote another day for it with nothing changed. */
    const KEY = 'engagement.once.risk.told.i-pickup';
    const theStore = (rows: Record<string, any>) => ({
      platformSetting: {
        findUnique: async ({ where }: any) => (rows[where.key] ? { value: rows[where.key] } : null),
        create: async ({ data }: any) => { rows[data.key] = data.value; return data; },
        update: async ({ where, data }: any) => { rows[where.key] = data.value; return data; },
      },
    });
    const morningKey = () => 'engagement.once.direct-morning.u-amani.2026-12-20';

    it('a risk due today that his morning already told him is left out, so the close message does not tell it twice', async () => {
      const rows: Record<string, any> = { [morningKey()]: { at: new Date().toISOString() }, [KEY]: { at: new Date().toISOString() } };
      const { svc, whatsapp } = theCheckIn(true, DUE, theStore(rows));
      /* CHANGED (recording 14, F2.6): the afternoon of the day his morning is kept for, pinned rather than read from the wall clock. */
      await atTheClock(AFTERNOON, () => svc.onRoundCompleted(CLOSED));
      const toAmani = (whatsapp.sendFor.mock.calls as any[]).find((c) => c[1] === '+254711200001');
      console.log(`WHAT AMANI READS ON WHATSAPP, AFTER HIS MORNING TOLD HIM\n${toAmani?.[2]}`);
      expect(toAmani[2]).toContain('Here is what the report found.');
      expect(toAmani[2]).not.toMatch(/at risk|garage invoice of 84,000|needs? acting on/);
    });

    it('a risk due today that nobody has told him yet is said, once, and kept as told for his next message', async () => {
      const rows: Record<string, any> = { [morningKey()]: { at: new Date().toISOString() } };
      const { svc, whatsapp } = theCheckIn(true, DUE, theStore(rows));
      /* CHANGED (recording 14, F2.6): the afternoon of the day his morning is kept for, pinned rather than read from the wall clock. */
      await atTheClock(AFTERNOON, () => svc.onRoundCompleted(CLOSED));
      const toAmani = (whatsapp.sendFor.mock.calls as any[]).find((c) => c[1] === '+254711200001');
      expect(toAmani[2]).toContain('Here is what is at risk. The field ops pickup cannot go back on the road until you approve the garage invoice of 84,000.');
      expect(rows[KEY]).toBeDefined();
    });

    it('a risk not due yet that his morning already told him is left out too (recording 14, F2.6)', async () => {
      const rows: Record<string, any> = { [morningKey()]: { at: new Date().toISOString() }, [KEY]: { at: new Date().toISOString() } };
      const { svc, whatsapp } = theCheckIn(true, undefined, theStore(rows));
      await atTheClock(AFTERNOON, () => svc.onRoundCompleted(CLOSED));
      const toAmani = (whatsapp.sendFor.mock.calls as any[]).find((c) => c[1] === '+254711200001');
      expect(toAmani[2]).toContain('Here is what the report found.');
      expect(toAmani[2]).not.toMatch(/at risk|Thursday 31 December/);
    });

    it('written in the night, it says no risk: it is held to seven, beside his morning, which carries them (recording 14, F2.6)', async () => {
      /* Fatima's "Everyone has checked in" was written at midnight and went at seven in the same second as her morning, with the sugar bill
         due Friday in both. Here it is half past eleven at night after his morning went; the risk is not due yet and nobody has told him of it. */
      const rows: Record<string, any> = { [morningKey()]: { at: new Date().toISOString() } };
      const { svc, whatsapp } = theCheckIn(true, undefined, theStore(rows));
      await atTheClock('2026-12-20T20:30:00Z', () => svc.onRoundCompleted(CLOSED));
      const toAmani = (whatsapp.sendFor.mock.calls as any[]).find((c) => c[1] === '+254711200001');
      console.log(`WHAT AMANI READS ON WHATSAPP, WRITTEN AT HALF PAST ELEVEN AT NIGHT\n${toAmani?.[2]}`);
      /* CHANGED (recording 15, F2.6): nor what the report found, which told the morning's items again in the same second. */
      expect(toAmani[2]).toBe(['Check-in 1 of Monday check-in has closed.', '3 of 4 people checked in.', 'Read it on the check-in\'s board at https://app.myground.work/grounds/g-monday'].join('\n'));
      expect(toAmani[2]).not.toMatch(/at risk|garage invoice of 84,000 is|Thursday 31 December/);
      expect(rows[KEY]).toBeUndefined();
    });

    it('before his morning has gone, a risk due today waits for the morning, which carries it', async () => {
      const rows: Record<string, any> = {};
      const { svc, whatsapp } = theCheckIn(true, DUE, theStore(rows));
      /* Eight in the morning in Nairobi, on the local test clock: his morning is not on record yet. */
      const was = { clock: process.env.LOCAL_TEST_CLOCK, allowed: process.env.LOCAL_TEST_CLOCK_ALLOWED };
      Object.assign(process.env, { LOCAL_TEST_CLOCK: '2026-12-20T05:00:00Z', LOCAL_TEST_CLOCK_ALLOWED: 'true' });
      try { await svc.onRoundCompleted(CLOSED); } finally {
        for (const [k, v] of [['LOCAL_TEST_CLOCK', was.clock], ['LOCAL_TEST_CLOCK_ALLOWED', was.allowed]] as const) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
      }
      const toAmani = (whatsapp.sendFor.mock.calls as any[]).find((c) => c[1] === '+254711200001');
      expect(toAmani[2]).not.toMatch(/at risk|garage invoice of 84,000/);
      expect(rows[KEY]).toBeUndefined();
    });
  });

  it('a check-in kept off the phone is told by email only', async () => {
    const { svc, email, whatsapp } = theCheckIn(false);
    await svc.onRoundCompleted(CLOSED);
    expect(whatsapp.sendFor).not.toHaveBeenCalled();
    expect(email.sendRoundDigest).toHaveBeenCalledTimes(2);
  });
});
