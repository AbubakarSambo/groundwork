import { PartyType } from '@prisma/client';
import { person, answered, commitment, boardAs, A_RELEASED_REPORT } from './the-switchboards-sections-harness';
import { theLeadActions, theWorkPlan, type WhoIsReading } from './the-switchboards-own-sections';
import { onlyALineSaidSince, theQuestionAboutWhatWasSaid } from './what-was-said-of-a-promise';
import { BoardListener } from './board.listener';

/**
 * "NOBODY HAS SAID WHETHER IT HAPPENED" AFTER BRIAN SAID THE REPLY WAS FILED (messages test, 19 October, finding 4, the board's part).
 *
 * Muchemi & Co. (test). Wanjiru said on Monday 12 October, in session 1 of "Litigation team daily", "I will draft the reply and ensure it is
 * filed by Friday." On Tuesday 13 October Brian Otieno said "The reply in Kasarani Foods v. Tumaini Traders was filed today." From Tuesday
 * to Friday What needs you still read: In session 1, you said, "I will draft the reply and ensure it is filed". The time you gave for it
 * was "by Friday". It has been open for 2 sessions, and nobody has said whether it happened. Only Wanjiru moves her own promise, so it
 * stays open; but somebody did say, and the line now says who and what, word for word, to her.
 *
 * Changed 6 December 2026 (Msingi round 7, U7). Which line says where a promise stands was found by a list of verbs and a word of the
 * promise, in a line by somebody else only (somebody-said-it-happened.ts), so Imani's own "Nakuru variance after the first week is 0.8
 * percent" never counted against her "I will run it after each depot count, Nakuru first". The model now reads it when a check-in's
 * records are kept and it is kept on the promise (what-was-said-of-a-promise.ts). The first case checks what the code keeps of the
 * model's answer for Brian's line, in place of the deleted verb list; the Imani cases are new.
 */
const P = { wanjiru: '3e60b08a-d31d-4b7e-9adc-b4c60bd4b0f1', brian: 'e9e2d42c-c918-491e-8b13-73b212ec6f2c', aisha: '1fdbb152-b086-44f4-8c1f-172734ff06ba' };
const NAMES: Record<string, string> = { [P.wanjiru]: 'You', [P.brian]: 'Brian Otieno', [P.aisha]: 'Aisha Kamau' };
const wanjiru: WhoIsReading = {
  meId: P.wanjiru, mayReadEveryone: true, theLeadsId: P.wanjiru,
  personMayBeRead: () => true, handoffMayBeRead: () => true, commitmentMayBeRead: () => true,
  nameOf: (id) => NAMES[id] ?? null, aColleague: () => 'A colleague',
};
const HER_PROMISE = {
  id: 'c-reply', participantId: P.wanjiru, text: 'I will draft the reply and ensure it is filed', whenSaid: 'by Friday', explicit: true, status: 'UNKNOWN',
  source: 'CHECK_IN', statedInSession: 1, saidAgainIn: [], settledBy: null, settledAt: null, saidWordForWord: true, whenSaidWordForWord: true,
  createdAt: new Date('2026-10-12T06:20:00Z'),
};
const LINES = [
  { participantId: P.brian, type: 'PROGRESS', text: 'The reply has been drafted and should be filed this week.', createdAt: new Date('2026-10-12T08:38:00Z') },
  { participantId: P.brian, type: 'PROGRESS', text: 'The reply in Kasarani Foods v. Tumaini Traders was filed today.', createdAt: new Date('2026-10-13T06:33:00Z') },
];
const SESSIONS = [
  { participantId: P.wanjiru, sessionNumber: 1, status: 'COMPLETED', completedAt: new Date('2026-10-12T06:25:00Z') },
  { participantId: P.brian, sessionNumber: 3, status: 'COMPLETED', completedAt: new Date('2026-10-14T06:40:00Z') },
];

describe('a promise somebody else said happened never reads "nobody has said"', () => {
  it('keeps Brian\'s line of 13 October as the model reads it, and never a line from before the promise or one not on record', () => {
    const promises = [{ id: 'c-reply', participantId: P.wanjiru, text: HER_PROMISE.text, createdAt: HER_PROMISE.createdAt }];
    const lines = LINES.map((l, i) => ({ id: `e-${i + 1}`, ...l }));
    expect(theQuestionAboutWhatWasSaid(promises, lines, (p) => NAMES[p ?? ''] ?? 'Somebody')).toContain('- id e-2: Brian Otieno, 2026-10-13 06:33: "The reply in Kasarani Foods v. Tumaini Traders was filed today."');
    expect(onlyALineSaidSince({ said: [{ promiseId: 'c-reply', lineId: 'e-2' }] }, promises, lines).get('c-reply')).toBe('e-2');
    expect(onlyALineSaidSince({ said: [{ promiseId: 'c-reply', lineId: 'e-ghost' }] }, promises, lines).size).toBe(0);
    expect(onlyALineSaidSince({ said: [{ promiseId: 'c-reply', lineId: 'e-0' }] }, promises, [{ id: 'e-0', participantId: P.brian, text: 'Earlier.', createdAt: new Date('2026-10-11T09:00:00Z') }]).size).toBe(0);
  });

  it('Wanjiru reads who said it, and what, under What needs you', () => {
    const withIt = { ...HER_PROMISE, saidHappened: { ...LINES[1] } };
    const [own] = theLeadActions([withIt as any], [], SESSIONS as any, [], wanjiru);
    expect(own.says).toContain('In check-in 1, you said, "I will draft the reply and ensure it is filed". The time you gave for it was "by Friday".');
    expect(own.says).toContain('Brian Otieno said on 13 October, "The reply in Kasarani Foods v. Tumaini Traders was filed today."');
    expect(own.says).not.toContain('nobody has said whether it happened');
  });
});

describe('Imani\'s own update on her promise is what was said, never "nobody has said" (Msingi round 7, U7)', () => {
  const IMANI = 'p-imani';
  const BARAKA = 'p-baraka';
  const HERS = {
    id: 'c-variance', participantId: IMANI, text: 'I will run it after each depot count, Nakuru first.', whenSaid: null, explicit: true, status: 'UNKNOWN',
    source: 'CHECK_IN', statedInSession: 1, saidAgainIn: [], settledBy: null, settledAt: null, saidWordForWord: true, whenSaidWordForWord: false,
    createdAt: new Date('2026-11-04T13:00:59Z'), saidSinceEntryId: null as string | null,
  };
  const HER_LINES = [
    { id: 'e-kisumu', participantId: IMANI, text: 'Kisumu report next week, I am waiting for the count file from Lerato.', createdAt: new Date('2026-11-11T12:10:06Z'), standing: null },
    { id: 'e-nakuru', participantId: IMANI, text: 'Nakuru variance after the first week is 0.8 percent, good.', createdAt: new Date('2026-11-11T12:10:06Z'), standing: null },
  ];
  const reader = (meId: string, lead: boolean): WhoIsReading => ({
    meId, mayReadEveryone: lead, theLeadsId: BARAKA,
    personMayBeRead: (p) => lead || p === meId, handoffMayBeRead: () => lead, commitmentMayBeRead: (c: any) => lead || c.participantId === meId,
    nameOf: (id) => (id === meId ? 'You' : id === IMANI ? 'Imani Hassan' : null), aColleague: () => 'A colleague',
  });
  const SESSIONS_HERE = [
    { participantId: IMANI, sessionNumber: 1, status: 'COMPLETED', completedAt: new Date('2026-11-04T13:05:00Z') },
    { participantId: IMANI, sessionNumber: 2, status: 'COMPLETED', completedAt: new Date('2026-11-11T12:15:00Z') },
  ];

  it('when her check-in\'s records are kept, the line the model reads is kept on her promise, and nothing settles it', async () => {
    const promise = { ...HERS };
    const prisma: any = {
      groundCommitment: { findMany: jest.fn(async () => [promise]), update: jest.fn(async ({ data }: any) => Object.assign(promise, data)) },
      recordEntry: { findMany: jest.fn(async () => [...HER_LINES].reverse()) },
      groundParticipant: { findMany: jest.fn(async () => [{ id: IMANI, nameGiven: null, user: { firstName: 'Imani', lastName: 'Hassan' } }]) },
    };
    const extract = jest.fn(async () => ({ said: [{ promiseId: 'c-variance', lineId: 'e-nakuru' }] }));
    expect(await new BoardListener(prisma, { extract } as any).readWhatWasSaidOfThePromises('g-stock')).toBe(1);
    expect(promise.saidSinceEntryId).toBe('e-nakuru');
    expect(promise.status).toBe('UNKNOWN');
    expect((extract.mock.calls[0] as any[])[1][0].content).toContain('Imani Hassan, 2026-11-11 12:10: "Nakuru variance after the first week is 0.8 percent, good."');
  });

  it('Baraka reads what she said and when, in her words', () => {
    const [row] = theWorkPlan([{ ...HERS, saidHappened: HER_LINES[1] } as any], SESSIONS_HERE as any, reader(BARAKA, true));
    expect(row.says).toContain('Imani Hassan said on 11 November, "Nakuru variance after the first week is 0.8 percent, good."');
    expect(row.says).not.toMatch(/nobody has said/i);
  });

  it('Imani reads her own words back, as "You"', () => {
    const [row] = theWorkPlan([{ ...HERS, saidHappened: HER_LINES[1] } as any], SESSIONS_HERE as any, reader(IMANI, false));
    expect(row.says).toContain('You said on 11 November, "Nakuru variance after the first week is 0.8 percent, good."');
    expect(row.says).not.toMatch(/nobody has said/i);
  });
});

/**
 * "WHAT PEOPLE SAID THEY WOULD DO" READS WHAT WAS SAID OF A PROMISE, AS THE WORK PLAN DOES (Msingi round 8, U-C).
 *
 * "The new stock system, four depots". On 4 November Imani Hassan said, "I will run it after each depot count, Nakuru first." On
 * 11 November she said, "Nakuru variance after the first week is 0.8 percent, good." The line is kept on her promise (saidSinceEntryId),
 * and the work plan quoted it, but Baraka's Team boards "What people said they would do" (overTime) still read: "It has been open for
 * 3 check-ins, and nobody has said whether it happened." overTime was served without the line. It is now handed the same line the work
 * plan reads, when it is served.
 */
const MSINGI_PEOPLE = [
  person('p-baraka', 'u-baraka', 'Baraka', 'Mutua', PartyType.INITIATOR),
  person('p-imani', 'u-imani', 'Imani', 'Hassan'),
  person('p-lerato', 'u-lerato', 'Lerato', 'Nkosi'),
];
const IMANIS_PROMISE = 'I will run it after each depot count, Nakuru first.';
const IMANIS_UPDATE = 'Nakuru variance after the first week is 0.8 percent, good.';

const MSINGI_SETUP = {
  people: MSINGI_PEOPLE,
  initiatorId: 'u-baraka',
  checkIns: [
    answered('p-imani', 1, '2026-11-04T13:05:00Z'), answered('p-lerato', 1, '2026-11-04T13:10:00Z'),
    answered('p-imani', 2, '2026-11-11T12:15:00Z'), answered('p-lerato', 2, '2026-11-11T12:20:00Z'),
    answered('p-imani', 3, '2026-11-18T14:05:00Z'), answered('p-lerato', 3, '2026-11-18T14:10:00Z'),
  ],
  commitments: [commitment('c-variance', 'p-imani', IMANIS_PROMISE, { statedInSession: 1, saidWordForWord: true, createdAt: new Date('2026-11-04T13:00:59Z'), saidSinceEntryId: 'e-nakuru' })],
  lines: [
    { id: 'e-nakuru', participantId: 'p-imani', type: 'PROGRESS', text: IMANIS_UPDATE, checkInId: 'c2-p-imani', createdAt: new Date('2026-11-11T12:10:06Z'), verifiability: 'MEDIUM', anchoredDocumentId: null },
  ],
  report: {
    ...A_RELEASED_REPORT,
    overTime: {
      sessions: 3,
      /* As the report stores it: with the promise's id, its maker's label and no line said since (readTheRecordOverTime). */
      commitments: [{ id: 'c-variance', participantId: 'p-imani', who: 'Participant A', what: IMANIS_PROMISE, theySaidIt: true, saidWordForWord: true, statedInSession: 1, status: 'UNKNOWN', restatedIn: [] }],
      dependencies: [], patterns: [], gaps: [], stillOpen: [], cannotTellYou: [], toSettleFirst: [],
    },
  },
};

describe('Msingi U-C: what people said they would do reads what was said of the promise', () => {
  it('Baraka reads that Imani said where it stands, never "nobody has said whether it happened"', async () => {
    const b = await boardAs(MSINGI_SETUP as any, 'u-baraka', 'MEMBER');
    const said = (b.overTime?.commitments ?? []).map((c: any) => c.say);
    expect(said).toEqual([
      `In check-in 1, Imani Hassan said, "${IMANIS_PROMISE}" Imani Hassan said on 11 November, "${IMANIS_UPDATE}"`,
    ]);
    expect(JSON.stringify(b.overTime)).not.toMatch(/nobody has said/i);
    /* And "Still open" under it is built from the same rows. */
    expect((b.overTime?.stillOpen ?? []).join(' ')).not.toMatch(/nobody has said/i);
  });

  it('Imani and Lerato are not served the record over time at all', async () => {
    for (const u of ['u-imani', 'u-lerato']) {
      const b = await boardAs(MSINGI_SETUP as any, u, 'MEMBER');
      expect(b.overTime ?? null).toBeNull();
    }
  });

  it('a promise nobody has said anything about since still says so', async () => {
    const quiet = { ...MSINGI_SETUP, commitments: [commitment('c-variance', 'p-imani', IMANIS_PROMISE, { statedInSession: 1, saidWordForWord: true })] };
    const b = await boardAs(quiet as any, 'u-baraka', 'MEMBER');
    expect(b.overTime.commitments[0].say).toMatch(/It has been open for 2 check-ins, and nobody has said whether it happened\.$/);
  });
});
