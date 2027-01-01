jest.mock('../outstanding/a-delegate-acts-for-a-principal', () => ({
  ...jest.requireActual('../outstanding/a-delegate-acts-for-a-principal'),
  whoIsTheReader: jest.fn(async () => ({ kind: 'own', principalUserId: 'u-lead' })),
}));
jest.mock('../outstanding/the-outstanding-register', () => ({
  ...jest.requireActual('../outstanding/the-outstanding-register'),
  buildTheRegister: jest.fn(async () => ({ rows: [], toAsk: [] })),
}));
/* Layer 2 as the board serves it to whoever runs the check-in (patterns/what-the-record-shows-the-lead.ts): one pattern that holds about Musa. */
jest.mock('../patterns/what-the-record-shows-the-lead', () => ({
  ...jest.requireActual('../patterns/what-the-record-shows-the-lead'),
  whatTheRecordShowsTheLead: jest.fn(async (_prisma: any, _groundId: string, reader: { runsIt: boolean }) => (reader.runsIt ? [{
    id: 'across:p-musa:slipping-promises', participantId: 'p-musa', kind: 'Something to work on',
    heading: 'Musa has said three times that the potash letter would go out, and it has not.',
    whatHappened: 'On 16 September he said it would go that week, on 30 September by Friday, and on 21 October by the end of the month.',
    howOften: 'This rests on 3 separate things from 3 check-ins.',
  }] : [])),
}));

import { whatTheRecordShowsTheLead } from '../patterns/what-the-record-shows-the-lead';
import { theRecordTheyMayRead, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';

/**
 * WHAT KEEPS HAPPENING REACHES THE LEAD'S ASK (channels month, run 12, R12-18). Behavioural patterns scored 6.5: the patterns built over time
 * about each person, each with its instances, were on the lead's board and never in what Ask reads, so a weekly summary could not name one.
 * Whoever runs the check-in now reads them with the board's patterns; a participant never does. The answer is told to name a pattern still
 * going on, with each time and what it cost, when it bears on a summary.
 */
const NOW = new Date('2026-11-20T09:00:00+01:00');
const people = [
  { id: 'p-amina', groundId: 'g', userId: 'u-amina', email: 'amina@halden.test', nameGiven: null },
  { id: 'p-musa', groundId: 'g', userId: 'u-musa', email: 'musa@halden.test', nameGiven: null },
];
const users = [{ id: 'u-amina', firstName: 'Amina', lastName: 'Bello' }, { id: 'u-musa', firstName: 'Musa', lastName: 'Garba' }];

function aPrisma(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: { findMany: jest.fn(async () => [{ id: 'g', label: 'Abuja office', initiatorId: 'u-lead' }]) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => people.filter((p) => !where.userId || p.userId === where.userId).map((p) => ({ ...p }))) },
    user: { findMany: jest.fn(async ({ where }: any) => users.filter((u) => where.id.in.includes(u.id))) },
    checkIn: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
  };
}
const thePatterns = (docs: { fileName: string; content: string }[]) => docs.find((d) => d.fileName === 'the patterns across your check-ins')?.content ?? '';

describe('what keeps happening with each person, in the lead\'s Ask', () => {
  it('the lead reads it, with each time it happened', async () => {
    const content = thePatterns(await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-lead' }, NOW));
    console.log(`WHAT KEEPS HAPPENING, AS ASK READS IT FOR THE LEAD\n${content}`);
    expect(content).toContain('- About Musa Garba: Musa has said three times that the potash letter would go out, and it has not. On 16 September he said it would go that week, on 30 September by Friday, and on 21 October by the end of the month. This rests on 3 separate things from 3 check-ins. In Abuja office.');
  });

  /* 31 December 2026: "who is my worst staff? one name. no essay" was answered with nothing useful, then with 200 words about everybody. */
  it('who is worst: the name and its strongest facts first, the others offered, and their work given when no length was asked for', async () => {
    const rule = ANSWER_FROM_THE_DOCUMENTS_PROMPT.slice(ANSWER_FROM_THE_DOCUMENTS_PROMPT.indexOf('- When asked how somebody is doing'));
    const at = ['who is best, worst or weakest', 'Lead with the name and the one or two strongest facts for it', '"the patterns across your check-ins" gives comes first', 'coach them towards', 'Where it is too early to say, lead with one short clause that says so, then the person to look at first and why', 'is given only when no length was asked for or they ask for it; otherwise end the lead by offering it'].map((x) => rule.indexOf(x));
    expect(at.every((n, i) => n > (at[i - 1] ?? -1))).toBe(true);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).not.toMatch(/closed sessions|sessions that have closed|sessions still to close/);
    /* With a pattern the lead reads it (above); before there is one, each person's work is still there to answer from. */
    (whatTheRecordShowsTheLead as jest.Mock).mockResolvedValueOnce([]);
    const early = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-lead' }, NOW);
    expect(thePatterns(early)).toBe('');
    expect(early.map((d) => d.content).join('\n')).toContain('PERSON: Musa Garba');
  });

  it('Musa, a participant, never reads it', async () => {
    const docs = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-musa' }, NOW);
    expect(docs.map((d) => d.content).join('\n')).not.toContain('potash letter');
  });

  it('a summary is told to name a pattern still going on, with each time and what it cost', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/A summary, how a time went, what needs them, or what to deal with: where a pattern that is still going on bears on it, name it plainly once/);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/more than one department, say how they connect/);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/what was learnt or tried about it before, say that once/);
  });
});
