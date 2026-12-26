jest.mock('../outstanding/a-delegate-acts-for-a-principal', () => ({
  ...jest.requireActual('../outstanding/a-delegate-acts-for-a-principal'),
  whoIsTheReader: jest.fn(async () => ({ kind: 'own', principalUserId: null })),
}));
jest.mock('../outstanding/the-outstanding-register', () => ({
  ...jest.requireActual('../outstanding/the-outstanding-register'),
  buildTheRegister: jest.fn(async () => ({ rows: [], toAsk: [] })),
}));

import { AssistantService } from './assistant.service';
import { aCheckInWithItsRounds } from './__fixtures__/a-check-in-with-its-rounds';

/**
 * CHANNELS MONTH, RUN 14, R14-7. Juma, a member of Amani's Monday check-in, asked on WhatsApp how many routes the others did compared with him.
 * Ask was given the released report of the Monday check-in as it is served to Juma, laid out with the report's mark on each line, and said:
 * "The Monday check-in report shows that Joseph Kirui said from memory that Likoni was done, while the sheet ... did not list routes by person".
 * That is the report's view of a colleague's claim, given to a peer. What the model is given for Juma now holds what was agreed, what is open
 * with each person's own view, and what each person said; Amani, who runs the check-in and leads Joseph, is still given the report's view.
 */
const served = {
  position: 'Session 3 of 12.',
  whereThingsStand: {
    saying: 'Joseph Kirui reported Likoni finished from memory, and the sheet of 25 January does not show it.',
    settled: ['The pickup came back from the garage on 27 January.'],
    openWithReasons: [{ topic: 'The locked gate at Mtwapa Estate', positions: [{ who: 'Juma Karisa', view: 'the estate office has to give us a key.' }], atStake: 'Three routes stay unread.', settledBy: 'A key from the estate office.' }],
  },
  atAGlance: [{ label: 'Routes done', value: '20 of 22', sub: 'Joseph Kirui’s figure is not on the sheet.' }],
  sections: [{ title: 'What the numbers say', items: [{ who: 'Joseph Kirui', text: 'Said Likoni was finished, 20 of 22 routes.', markSays: 'From memory only' }], saying: 'Joseph Kirui’s count rests on his word alone.' }],
  whatEachPersonSaid: [
    { who: 'Joseph Kirui', isYou: false, lines: ['Likoni is done, 20 of 22 routes.'] },
    { who: 'Juma Karisa', isYou: true, lines: ['The Mtwapa gate was locked again.'] },
  ],
  theConversationWorthHaving: 'Ask Joseph Kirui to send the route sheet before he says a route is done.',
};

/* Every word of the report's view of Joseph. None of it is Joseph's own words. */
const THE_REPORTS_VIEW_OF_JOSEPH = [
  'from memory',
  'From memory only',
  'does not show it',
  'is not on the sheet',
  'rests on his word alone',
  'Said Likoni was finished, 20 of 22 routes.',
  'Ask Joseph Kirui to send the route sheet',
];

function aService(asker: { userId: string; role: string }) {
  const svc = Object.create(AssistantService.prototype) as any;
  svc.logger = { warn: jest.fn(), log: jest.fn() };
  const grounds = [{
    id: 'g-monday', label: 'Monday check-in', organizationId: 'o', scenario: null, initiatorId: 'u-amani', createdByUserId: 'u-amani',
    participants: [{ userId: 'u-amani' }, { userId: 'u-joseph' }, { userId: 'u-juma' }],
  }];
  svc.prisma = {
    assistantTurn: { findMany: jest.fn(async () => []) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: asker.role })) },
    ground: {
      findMany: jest.fn(async ({ where }: any) => (where?.id?.in ? grounds.filter((g) => where.id.in.includes(g.id)).map((g) => ({ id: g.id, report: { releasedAt: new Date('2027-02-03'), releasedSessions: [3] } })) : grounds)),
      /* The check-in with its people and rounds 1 to 3, as the database gives them to the round's one count (theRoundOn). */
      findUnique: jest.fn(async ({ where }: any) => { const g = grounds.find((x) => x.id === where.id); return g ? aCheckInWithItsRounds(g, [1, 2, 3].map((n) => ({ sessionNumber: n, completedAt: new Date(Date.UTC(2027, 0, 18 + 7 * (n - 1))) }))) : null; }),
    },
    checkIn: { findMany: jest.fn(async () => [{ sessionNumber: 3, completedAt: new Date('2027-02-01') }]) },
    person: { findMany: jest.fn(async () => []) },
  };
  svc.reports = { sessionReport: jest.fn(async () => served) };
  return svc;
}

/* Every block Ask reads beside the record for this asker, the report among them, so a judgement in any of them is caught. */
async function everythingAskIsGiven(asker: { userId: string; role: string }, key: string): Promise<string> {
  const docs = await aService(asker).whatElseAskReads('o', key, asker.userId, 'How is Joseph doing?');
  expect(docs.some((d: any) => d.fileName === 'THE LATEST REPORT OF Monday check-in, session 3')).toBe(true);
  return docs.map((d: any) => `${d.fileName}\n${d.content}`).join('\n\n');
}

describe('a member is not told the report’s view of a colleague (R14-7)', () => {
  it('Juma, a member, is given what each person said and what is open, and nothing the report concludes about Joseph', async () => {
    const content = await everythingAskIsGiven({ userId: 'u-juma', role: 'MEMBER' }, 'juma-key');
    console.log(`EVERYTHING ASK IS GIVEN BESIDE THE RECORD FOR JUMA\n${content}`);
    for (const view of THE_REPORTS_VIEW_OF_JOSEPH) expect(content).not.toContain(view);
    expect(content).toContain('Joseph Kirui said: Likoni is done, 20 of 22 routes.');
    expect(content).toContain('You said: The Mtwapa gate was locked again.');
    expect(content).toContain('Settled: The pickup came back from the garage on 27 January.');
    expect(content).toContain('Juma Karisa says the estate office has to give us a key.');
  });

  it('Amani, who runs the check-in and leads Joseph, is still given the report’s view of him', async () => {
    const content = await everythingAskIsGiven({ userId: 'u-amani', role: 'LEAD' }, 'amani-key');
    console.log(`EVERYTHING ASK IS GIVEN BESIDE THE RECORD FOR AMANI\n${content}`);
    for (const view of THE_REPORTS_VIEW_OF_JOSEPH) expect(content).toContain(view);
  });

  /* Fix round 25, cause E (D-02-R25-02): Rashid, an admin outside D2U2, was read its stored session 1 summary, and told people still waited on
     Achieng for waits that had ended. An admin outside reads the account's cut alone: its questions and who answered (theRecordTheyMayRead). */
  it('an admin who is not in the check-in is given no stored report of it, nor anything it says of anybody', async () => {
    const docs = await aService({ userId: 'u-rashid', role: 'ADMIN' }).whatElseAskReads('o', 'rashid-key', 'u-rashid', 'Who is waiting on Achieng?');
    const content = docs.map((d: any) => `${d.fileName}\n${d.content}`).join('\n\n');
    console.log(`EVERYTHING ASK IS GIVEN BESIDE THE RECORD FOR RASHID\n${content}`);
    expect(docs.some((d: any) => /^THE LATEST REPORT OF/.test(d.fileName))).toBe(false);
    for (const words of ['Likoni is done', 'The Mtwapa gate was locked again.', ...THE_REPORTS_VIEW_OF_JOSEPH]) expect(content).not.toContain(words);
  });
});
