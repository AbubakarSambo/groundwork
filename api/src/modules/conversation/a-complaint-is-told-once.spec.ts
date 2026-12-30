import { theLinesOf } from '../email/a-mail-as-it-is-read-for-specs';
import { assessTheConversation } from './assess-the-conversation';
import { theAssessmentIn } from './the-assessment';
import { AComplaintIsToldListener } from './a-complaint-is-told.listener';

/**
 * A COMPLAINT IS TOLD ONCE (Halden quarter, R7-16).
 *
 * The complaint email to whoever hears it (HR, or each admin who is neither the lead nor the person) was sent on every ASSESSMENT_READY
 * whose assessment still held the complaint. A check-in opened again is read again at each close, and since R7-14 the half-hourly sweep
 * reads it mid-way, so Joyce writing in two bursts sent Amina the same complaint again each time. Here Joyce's check-in is read four
 * times, through the real assessment: three times holding the same complaint (the last read words it differently), and then once more
 * after she wrote a new one. Amina gets two emails: the first complaint, then the new one alone. Daniel, the lead, gets none.
 */
const TURN = (id: string, role: 'AI' | 'PERSON', content: string, at: string) => ({ id, role, content, createdAt: new Date(at) });
const FIRST = [
  TURN('t0', 'AI', 'How did the Westgate order go this week?', '2026-11-03T08:00:00Z'),
  TURN('t1', 'PERSON', 'I delivered 40 cartons to Westgate on Monday.', '2026-11-03T08:01:00Z'),
  TURN('t2', 'AI', 'Anything in your way?', '2026-11-03T08:02:00Z'),
  TURN('t3', 'PERSON', 'Daniel shouts at me in front of customers.', '2026-11-03T08:03:00Z'),
];
const SECOND_BURST = [...FIRST,
  TURN('t4', 'AI', 'Thank you, Joyce.', '2026-11-03T08:04:00Z'),
  TURN('t5', 'PERSON', 'Also Westgate wants 20 more cartons next week.', '2026-11-03T09:30:00Z'),
];
const WITH_A_NEW_ONE = [...SECOND_BURST,
  TURN('t6', 'AI', 'Thank you. Anything else?', '2026-11-03T09:31:00Z'),
  TURN('t7', 'PERSON', 'And Daniel gave my Westgate commission to Kevin without telling me.', '2026-11-03T10:15:00Z'),
];
const SHOUTS = { words: 'Daniel shouts at me in front of customers.', from: [2], what: 'Daniel shouts at her in front of customers.' };
const READS = [
  { turns: FIRST, aboutTheLead: [SHOUTS] },
  { turns: SECOND_BURST, aboutTheLead: [SHOUTS] },
  /* The same complaint, worded otherwise by the next read. */
  { turns: SECOND_BURST, aboutTheLead: [{ ...SHOUTS, what: 'Daniel raises his voice at her when customers are there.' }] },
  { turns: WITH_A_NEW_ONE, aboutTheLead: [SHOUTS, { words: 'Daniel gave my Westgate commission to Kevin without telling me.', from: [4], what: 'Daniel gave her commission to somebody else without telling her.' }] },
];

async function joycesAssessment(turns: any[], aboutTheLead: object[]) {
  let stored: any = null;
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async () => ({
        id: 'ci-j', groundId: 'g', participantId: 'p-joyce', sessionNumber: 1, startedAt: turns[0].createdAt, completedAt: new Date('2026-11-03T08:10:00Z'),
        whatWeHave: null, sessionReport: null, turns,
        participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Joyce', lastName: 'Mwangi', jobTitle: 'Sales rep' } },
        ground: { label: 'Sales team', initiator: { firstName: 'Daniel', lastName: 'Otieno' } },
      })),
      findMany: jest.fn(async () => []),
      update: jest.fn(async (u: any) => { stored = u.data.sessionReport; return {}; }),
    },
    groundObjective: { findMany: jest.fn(async () => []) },
    groundCommitment: { findMany: jest.fn(async () => []) },
    groundParticipant: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
  };
  const more = turns.some((t) => t.id === 't5') ? [{ words: 'Also Westgate wants 20 more cartons next week.', from: [3] }] : [];
  const read = { summary: 'Joyce delivered 40 cartons to Westgate.', claims: [{ words: 'I delivered 40 cartons to Westgate on Monday.', from: [1], claim: 'Delivered 40 cartons', proof: 'said' }], workUpdates: more, aboutTheLead, nothingToRecord: [] };
  /* One read: every message is named by it, so there is no second read. */
  const anthropic: any = { extract: jest.fn(async () => read) };
  await assessTheConversation({ prisma, anthropic, prompts: null, events: null } as any, 'ci-j', { howItEnded: 'finished by the person', closedAt: turns[turns.length - 1].createdAt });
  return theAssessmentIn(stored);
}

/*
 * Baridi Appliances: Daniel leads the check-in. By default he is also the HR person, so it goes to the other admin, Amina; with no HR
 * person it goes to every admin but Daniel. One outbox, kept across reads and across a restart. `sendsTo` says what each send does:
 * it goes, it is refused, or the server stops in the middle of it.
 */
type ASend = 'goes' | 'refused' | 'the server stops';
function baridi(o: { hr?: string | null; admins?: string[] } = {}) {
  const claims = new Map<string, { key: string; createdAt: Date }>();
  let assessment: any = null;
  let turns: any[] = [];
  const prisma: any = {
    checkIn: { findUnique: jest.fn(async () => ({
      sessionReport: assessment, completedAt: new Date('2026-11-03T08:10:00Z'),
      participant: { userId: 'u-joyce', nameGiven: null, user: { firstName: 'Joyce', lastName: 'Mwangi' } },
      ground: { label: 'Sales team', initiatorId: 'u-daniel', organizationId: 'org', initiator: { firstName: 'Daniel', lastName: 'Otieno' }, organization: { name: 'Baridi Appliances' } },
    })) },
    conversationTurn: { findMany: jest.fn(async ({ where }: any) => turns.filter((t) => where.id.in.includes(t.id)).map((t) => ({ id: t.id, content: t.content }))) },
    organizationSuite: { findUnique: jest.fn(() => ({ catch: () => Promise.resolve({ answers: o.hr === null ? {} : { hr: o.hr ?? 'u-daniel' } }) })) },
    organizationMembership: { findMany: jest.fn(async () => (o.admins ?? ['u-daniel', 'u-amina']).map((userId) => ({ userId }))) },
    user: { findMany: jest.fn(async ({ where }: any) => [
      { id: 'u-amina', firstName: 'Amina', lastName: 'Yusuf', email: 'amina@baridi.test' },
      { id: 'u-ben', firstName: 'Ben', lastName: 'Kamau', email: 'ben@baridi.test' },
      { id: 'u-daniel', firstName: 'Daniel', lastName: 'Otieno', email: 'daniel@baridi.test' },
      { id: 'u-joyce', firstName: 'Joyce', lastName: 'Mwangi', email: 'joyce@baridi.test' },
    ].filter((u) => where.id.in.includes(u.id))) },
    outboxClaim: {
      /* Updated 15 December 2026 (group C eighth review): a claim is one insert that skips a key already held (ON CONFLICT DO NOTHING), as the database does it. */
      createMany: jest.fn(async ({ data }: any) => { if (claims.has(data[0].key)) return { count: 0 }; claims.set(data[0].key, { key: data[0].key, createdAt: new Date() }); return { count: 1 }; }),
      findUnique: jest.fn(async ({ where }: any) => claims.get(where.key) ?? null),
      deleteMany: jest.fn(async ({ where }: any) => ({ count: claims.delete(where.key) ? 1 : 0 })),
    },
  };
  const emails: { to: string; lines: string[] }[] = [];
  let sendsTo: (to: string) => ASend = () => 'goes';
  const email: any = { /* Changed 30 December 2026 (every email looks right): the mail's lines are read as Amina reads them, without the line beside the subject. */
    sendAnAppealOrAComplaint: jest.fn((to: string, mail: { subject: string; html: string }) => {
    const what = sendsTo(to);
    if (what === 'the server stops') return new Promise(() => undefined);
    if (what === 'refused') return Promise.resolve({ sent: false });
    emails.push({ to, lines: theLinesOf(mail).filter((l) => l !== 'Open this when you are alone') });
    return Promise.resolve({ sent: true });
  }) };
  /* A new listener for each read: a read after the server stopped is a new server, with the same database. */
  const tell = () => new AComplaintIsToldListener(prisma, email, undefined).onAssessmentReady({ checkInId: 'ci-j', groundId: 'g', participantId: 'p-joyce', sessionNumber: 1, howItEnded: 'finished by the person' });
  const read = async (r: { turns: any[]; aboutTheLead: object[] }) => { turns = r.turns; assessment = await joycesAssessment(r.turns, r.aboutTheLead); };
  return {
    emails,
    sends: (f: (to: string) => ASend) => { sendsTo = f; },
    refuseToSend: (x: boolean) => { sendsTo = () => (x ? 'refused' : 'goes'); },
    readAndTell: async (r: { turns: any[]; aboutTheLead: object[] }) => { await read(r); return tell(); },
    /* The server stops while the email is being sent: the read never finishes. */
    readAndStopWhileSending: async (r: { turns: any[]; aboutTheLead: object[] }) => { await read(r); void tell(); for (let i = 0; i < 50; i++) await new Promise((x) => setImmediate(x)); },
  };
}

describe("Joyce's complaint about Daniel, read again each time her check-in is", () => {
  it('the same complaint read three times is one email to Amina, and a new complaint is a second email holding only the new one', async () => {
    const b = baridi();
    expect((await b.readAndTell(READS[0])).told).toBe(1);
    expect((await b.readAndTell(READS[1])).told).toBe(0);
    expect((await b.readAndTell(READS[2])).told).toBe(0);
    expect(b.emails).toHaveLength(1);
    expect(b.emails[0].to).toBe('amina@baridi.test');
    expect(b.emails[0].lines).toEqual([
      'Joyce made a complaint about Daniel',
      'Daniel shouts at her in front of customers.',
      'From Joyce’s Sales team check-in, 3 November',
      'This came to you because you are an admin. You may want to talk to Joyce about it. I haven’t told Daniel.',
      expect.stringMatching(/^Read it \(/),
    ]);

    expect((await b.readAndTell(READS[3])).told).toBe(1);
    expect(b.emails).toHaveLength(2);
    expect(b.emails[1].to).toBe('amina@baridi.test');
    /* Changed 8 December 2026 (R7-17): Amina was told the first, so this one reads as another, not the same email again. */
    expect(b.emails[1].lines).toEqual([
      'Joyce made another complaint about Daniel',
      'Daniel gave her commission to somebody else without telling her.',
      'From Joyce’s Sales team check-in, 3 November',
      'This came to you because you are an admin. You may want to talk to Joyce about it. I haven’t told Daniel.',
      expect.stringMatching(/^Read it \(/),
    ]);
    expect(b.emails.map((e) => e.to)).not.toContain('daniel@baridi.test');
  });

  it('a complaint that reached nobody, because the mail was refused, is told at the next read', async () => {
    const b = baridi();
    b.refuseToSend(true);
    expect((await b.readAndTell(READS[0])).told).toBe(0);
    b.refuseToSend(false);
    expect((await b.readAndTell(READS[1])).told).toBe(1);
    expect(b.emails).toHaveLength(1);
    expect(b.emails[0].lines).toContain('Daniel shouts at her in front of customers.');
  });

  it('the server stopping while the email was being sent loses nothing: the next read tells Amina', async () => {
    const b = baridi();
    b.sends(() => 'the server stops');
    await b.readAndStopWhileSending(READS[0]);
    expect(b.emails).toHaveLength(0);
    b.sends(() => 'goes');
    expect((await b.readAndTell(READS[1])).told).toBe(1);
    expect(b.emails.map((e) => e.to)).toEqual(['amina@baridi.test']);
    expect(b.emails[0].lines).toContain('Daniel shouts at her in front of customers.');
  });

  it("with two admins, where Ben's email is refused and Amina's goes, the next read tells Ben alone, and Amina is not told twice", async () => {
    const b = baridi({ hr: null, admins: ['u-daniel', 'u-amina', 'u-ben'] });
    b.sends((to) => (to === 'ben@baridi.test' ? 'refused' : 'goes'));
    expect((await b.readAndTell(READS[0])).told).toBe(1);
    expect(b.emails.map((e) => e.to)).toEqual(['amina@baridi.test']);
    b.sends(() => 'goes');
    expect((await b.readAndTell(READS[1])).told).toBe(1);
    expect(b.emails.map((e) => e.to)).toEqual(['amina@baridi.test', 'ben@baridi.test']);
    expect(b.emails[1].lines).toEqual([
      'Joyce made a complaint about Daniel',
      'Daniel shouts at her in front of customers.',
      'From Joyce’s Sales team check-in, 3 November',
      'This came to you because you are an admin. You may want to talk to Joyce about it. I haven’t told Daniel.',
      expect.stringMatching(/^Read it \(/),
    ]);
    expect((await b.readAndTell(READS[1])).told).toBe(0);
    expect(b.emails).toHaveLength(2);
    expect(b.emails.map((e) => e.to)).not.toContain('daniel@baridi.test');
    expect(b.emails.map((e) => e.to)).not.toContain('joyce@baridi.test');
  });

  it('a second complaint in a message that was already told is told, alone', async () => {
    const BOTH = 'Daniel shouts at me in front of customers, and he gave my Westgate commission to Kevin without telling me.';
    const turns = [...FIRST.slice(0, 3), TURN('t3', 'PERSON', BOTH, '2026-11-03T08:03:00Z')];
    const shouts = { words: 'Daniel shouts at me in front of customers', from: [2], what: 'Daniel shouts at her in front of customers.' };
    const commission = { words: 'he gave my Westgate commission to Kevin without telling me.', from: [2], what: 'Daniel gave her commission to somebody else without telling her.' };
    const b = baridi();
    expect((await b.readAndTell({ turns, aboutTheLead: [shouts] })).told).toBe(1);
    expect((await b.readAndTell({ turns, aboutTheLead: [shouts, commission] })).told).toBe(1);
    expect(b.emails).toHaveLength(2);
    expect(b.emails[1].lines).toContain('Daniel gave her commission to somebody else without telling her.');
    expect(b.emails[1].lines).not.toContain('Daniel shouts at her in front of customers.');
    expect((await b.readAndTell({ turns, aboutTheLead: [shouts, commission] })).told).toBe(0);
  });

  it('is dated by the day Joyce said it, not the day her check-in closed (R7-17)', async () => {
    /* She said it on Sunday 1 November; the check-in closed on 3 November. */
    const onTheFirst = FIRST.map((t) => ({ ...t, createdAt: new Date(t.createdAt.getTime() - 2 * 86_400_000) }));
    const b = baridi();
    expect((await b.readAndTell({ turns: onTheFirst, aboutTheLead: [SHOUTS] })).told).toBe(1);
    expect(b.emails[0].lines).toContain('From Joyce’s Sales team check-in, 1 November');
  });
});
