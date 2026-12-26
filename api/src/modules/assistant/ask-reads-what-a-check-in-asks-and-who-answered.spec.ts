import { everyQuoteFromTheRecord } from '../reports/a-quote-is-what-they-said';
import { theRecordTheyMayRead, whatTheyMayNotRead, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { CLOSED_BY_THE_CLOCK } from '../../common/closed-by-the-clock';

/**
 * THE 21 DECEMBER DEMO RUN, F2.9. Patience, an admin of the Halden liaison office who is in neither check-in, left one question out of
 * "Federal requests" and moved it to Monday, Wednesday and Friday. Then she asked Ask "When is Tunde next asked, and what will he be
 * asked?", and read "I cannot find the remaining questions ... Fatima would know" and "nobody has checked in yet", though People and setup
 * showed her the two kept questions and Tunde was answering that morning's session. The record Ask answers from held nothing of a check-in
 * for an admin who was not in it.
 *
 * Here the record each reader's Ask answers from is printed, built from rows like the run's, and checked for what each person may read:
 * the admin and the lead read the questions it asks word for word, who has answered which session and when it next asks; the admin reads
 * nobody's words; Tunde, who answers it, reads neither the lead's questions as a list nor anybody else's sessions.
 */
const NOW = new Date('2027-01-07T07:40:00Z'); // Thursday 7 January, 8:40am in Lagos
const FEDERAL = {
  id: 'g-federal', organizationId: 'o-halden', label: 'Federal requests', status: 'ACTIVE', scenario: 'TEAM_UPDATES', initiatorId: 'u-fatima', createdByUserId: 'u-setup',
  createdAt: new Date('2027-01-04T08:00:00Z'), startsAt: new Date('2027-01-04T00:00:00Z'), endsAt: null, timelineDays: null, runsUntilEnded: true,
  chaseAfterDays: [3, 7, 14], chasingStopped: false, tellTheLead: true, cadence: 'WEEKLY', cadenceDays: [1, 3, 5], cadenceAnchorDay: null, opensAt: '08:00', workingDays: [1, 2, 3, 4, 5],
  groundAuditLog: null, kindOfWork: null, workStages: null, whoSeesTargets: null,
};
const PEOPLE = [
  { id: 'p-fatima', userId: 'u-fatima', email: 'fatima@halden.test', nameGiven: null, user: { firstName: 'Fatima', lastName: 'Bello' } },
  { id: 'p-tunde', userId: 'u-tunde', email: 'tunde@halden.test', nameGiven: null, user: { firstName: 'Tunde', lastName: 'Adeyemi' } },
];
const TUNDES_WORDS = 'The ministry approved the IDEC for the sugar refinery spare parts today.';
const ROWS = [
  { participantId: 'p-tunde', sessionNumber: 1, status: 'COMPLETED', isSetup: false, availableFrom: new Date('2027-01-04T07:00:00Z'), createdAt: new Date('2027-01-04T07:00:00Z'), startedAt: new Date('2027-01-04T09:24:00Z'), completedAt: new Date('2027-01-04T23:03:00Z'), turns: [{ id: 't1' }] },
  { participantId: 'p-tunde', sessionNumber: 2, status: 'COMPLETED', isSetup: false, availableFrom: new Date('2027-01-05T07:00:00Z'), createdAt: new Date('2027-01-05T07:00:00Z'), startedAt: new Date('2027-01-05T07:15:00Z'), completedAt: new Date('2027-01-05T23:02:00Z'), turns: [{ id: 't2' }] },
  { participantId: 'p-tunde', sessionNumber: 3, status: 'COMPLETED', isSetup: false, availableFrom: new Date('2027-01-06T07:00:00Z'), createdAt: new Date('2027-01-06T07:00:00Z'), startedAt: null, completedAt: new Date('2027-01-07T07:00:00Z'), closedReason: CLOSED_BY_THE_CLOCK, turns: [] },
  { participantId: 'p-tunde', sessionNumber: 4, status: 'IN_PROGRESS', isSetup: false, availableFrom: new Date('2027-01-07T07:00:00Z'), createdAt: new Date('2027-01-07T07:00:00Z'), startedAt: new Date('2027-01-07T07:15:00Z'), completedAt: null, turns: [{ id: 't4' }] },
  /* Session 5 is made ahead and opens on Friday: the next session's day is read from the rows (when-the-teams-next-check-in-opens). */
  { participantId: 'p-tunde', sessionNumber: 5, status: 'NOT_STARTED', isSetup: false, availableFrom: new Date('2027-01-08T07:00:00Z'), createdAt: new Date('2027-01-07T07:00:00Z'), startedAt: null, completedAt: null, turns: [] },
];
const QUESTIONS = [
  { id: 'q1', kind: 'QUESTION_FOR_PERSON', text: 'Did any request move today?', aboutParticipantId: 'p-tunde', saidAs: null, exactQuestion: 'Did any request move today?', questionConfirmedAt: new Date('2027-01-04T08:00:00Z'), confirmedByAdminNote: null, closedAt: null },
  { id: 'q2', kind: 'QUESTION_FOR_PERSON', text: 'When was it sent, and when is a reply due?', aboutParticipantId: 'p-tunde', saidAs: null, exactQuestion: 'When was it sent, and when is a reply due?', questionConfirmedAt: new Date('2027-01-04T08:00:00Z'), confirmedByAdminNote: null, closedAt: null },
];
const ROLES: Record<string, string> = { 'u-patience': 'ADMIN', 'u-setup': 'MEMBER', 'u-fatima': 'MEMBER', 'u-tunde': 'MEMBER' };

/** Each clause of the ground query's OR, run against the one check-in. */
const matches = (g: any, c: any): boolean => (c.OR ? c.OR.some((x: any) => matches(g, x))
  : c.initiatorId ? g.initiatorId === c.initiatorId
  : c.createdByUserId ? g.createdByUserId === c.createdByUserId
  : c.participants ? PEOPLE.some((p) => p.userId === c.participants.some.userId)
  : c.scenario ? !c.scenario.notIn.includes(g.scenario)
  : c.status === 'AWAITING_APPROVAL' ? g.status === 'AWAITING_APPROVAL'
  : false);

function aBed(): any {
  return {
    organizationMembership: { findUnique: jest.fn(async ({ where }: any) => ({ role: ROLES[where.userId_organizationId.userId] ?? 'MEMBER' })) },
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true, timeZone: 'Africa/Lagos' })) },
    ground: { findMany: jest.fn(async ({ where }: any) => (where?.OR && where.OR.some((c: any) => matches(FEDERAL, c)) ? [FEDERAL] : [])), findUnique: jest.fn(async () => ({ scenario: 'TEAM_UPDATES', participants: PEOPLE, checkIns: ROWS })) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => PEOPLE.filter((p) => !where.userId || p.userId === where.userId)) },
    groundContextItem: { findMany: jest.fn(async ({ where }: any) => (where.kind === 'QUESTION_FOR_PERSON' ? QUESTIONS : [])) },
    user: { findMany: jest.fn(async () => PEOPLE.map((p) => ({ id: p.userId, ...p.user }))) },
    checkIn: { findMany: jest.fn(async ({ where }: any) => ROWS.filter((r) => !where.participantId?.in || where.participantId.in.includes(r.participantId))) },
    recordEntry: { findMany: jest.fn(async () => [{ id: 'e1', participantId: 'p-tunde', checkInId: 'c4', section: 'progress', text: TUNDES_WORDS, saidAs: TUNDES_WORDS, createdAt: new Date('2027-01-07T07:15:00Z') }]) },
    workItem: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
  };
}

async function whatAskReads(userId: string, bed: any = aBed()): Promise<string> {
  const docs = await theRecordTheyMayRead(bed, { organizationId: 'o-halden', userId }, NOW);
  const said = docs.filter((d) => d.fileName === 'the record of Federal requests').map((d) => d.content).join('\n');
  console.log(`WHAT ASK READS FOR ${userId}\n${said}`);
  return said;
}

describe('Ask reads what a check-in asks, who has answered and when it next asks (the 21 December demo run, F2.9)', () => {
  it('Patience, an admin in neither check-in, reads its kept questions word for word, who answered which session and the next session, and nobody\'s words', async () => {
    const patience = await whatAskReads('u-patience');
    expect(patience).toContain('THE QUESTIONS IT ASKS WORD FOR WORD, as its People page lists them:');
    expect(patience).toContain('- Your assistant will ask Tunde Adeyemi "Did any request move today?"');
    expect(patience).toContain('- Your assistant will ask Tunde Adeyemi "When was it sent, and when is a reply due?"');
    /* Session 3 closed on its own with nothing from him: not answered (isAnAccountGiven), never "answered". Session 4 he is answering now. */
    expect(patience).toContain('- Tunde Adeyemi\'s check-ins: session 1 answered on Monday 4 January 2027, session 2 answered on Tuesday 5 January 2027, session 3 not answered, session 4 begun on Thursday 7 January 2027 and answered in part, not finished yet.');
    expect(patience).toContain('THE NEXT CHECK-IN OPENS ON Friday 8 January 2027.');
    expect(patience).not.toContain(TUNDES_WORDS);
  });

  /* Recording 18, F2.9: Ask told Patience "will be asked Did any request move today?.": the questions were not among the words that may be
     quoted, so the answer's marks were taken off and its full stop left after the question mark. */
  it('Patience reads the questions in quotation marks as Ask says them, with no doubled end mark', async () => {
    const docs = await theRecordTheyMayRead(aBed(), { organizationId: 'o-halden', userId: 'u-patience' }, NOW);
    const record = docs.find((d) => d.fileName === 'the record of Federal requests')!;
    expect(record.mayBeQuoted).toEqual(['Did any request move today?', 'When was it sent, and when is a reply due?']);
    const answer = 'In Federal requests, Tunde Adeyemi will be asked "Did any request move today?". He will also be asked "When was it sent, and when is a reply due?".';
    expect(everyQuoteFromTheRecord({ answer }, docs.flatMap((d) => d.mayBeQuoted ?? [d.content])).value.answer).toBe(answer);
    /* And a quote that is not on record loses its marks, never leaving "today?." behind. */
    expect(everyQuoteFromTheRecord({ answer: 'He will be asked "Did anything ship today?".' }, []).value.answer).not.toMatch(/\?\./);
  });

  it('whoever set it up and is not in it reads the same questions and who answered which session, and nobody\'s words (Hafsah, 22 December)', async () => {
    const setUp = await whatAskReads('u-setup');
    expect(setUp).toContain('- Your assistant will ask Tunde Adeyemi "Did any request move today?"');
    expect(setUp).toContain('- Tunde Adeyemi\'s check-ins: session 1 answered on Monday 4 January 2027, session 2 answered on Tuesday 5 January 2027, session 3 not answered, session 4 begun on Thursday 7 January 2027 and answered in part, not finished yet.');
    expect(setUp).not.toContain(TUNDES_WORDS);
  });

  /*
   * D-03-R24-04 (retest 24): Rose, an admin outside the check-in, read Grace's session 1 "opens on Thursday, so Grace has not been asked yet"
   * and "one person is not counted yet because an admin has not let them in": one person, said as two. Somebody an admin has not let in is
   * said once, on her own line, as the count says her (whoIsNotLetInYet, the one door rule), never by a session row of hers.
   */
  it('somebody an admin has not let in is said once, by name, as not let in and not counted, never as a session that opens later', async () => {
    const GRACE = { id: 'p-grace', userId: 'u-grace', email: 'grace@halden.test', nameGiven: null, user: { firstName: 'Grace', lastName: 'Atuhaire' } };
    const HERS = { participantId: 'p-grace', sessionNumber: 4, status: 'NOT_STARTED', isSetup: false, availableFrom: new Date('2027-01-08T07:00:00Z'), createdAt: new Date('2027-01-07T07:00:00Z'), startedAt: null, completedAt: null, turns: [] };
    const bed = aBed();
    const people = [...PEOPLE, GRACE];
    const rows = [...ROWS, HERS];
    bed.ground.findUnique = jest.fn(async () => ({ scenario: 'TEAM_UPDATES', participants: people, checkIns: rows }));
    bed.groundParticipant.findMany = jest.fn(async ({ where }: any) => people.filter((p) => !where.userId || p.userId === where.userId));
    bed.user.findMany = jest.fn(async () => people.map((p) => ({ id: p.userId, ...p.user })));
    bed.checkIn.findMany = jest.fn(async ({ where }: any) => rows.filter((r) => !where.participantId?.in || where.participantId.in.includes(r.participantId)));
    bed.organizationMembership.findMany = jest.fn(async ({ where }: any) => (where.heldForASeat && (where.userId?.in ?? []).includes('u-grace') ? [{ userId: 'u-grace', user: { email: GRACE.email } }] : []));
    bed.membershipRequest = { findMany: jest.fn(async () => [{ userId: 'u-grace', status: 'PENDING', decidedByUserId: null, decidedAt: null, createdAt: new Date('2027-01-06T09:00:00Z') }]) };
    const patience = await whatAskReads('u-patience', bed);
    expect(patience).toContain("- Grace Atuhaire's check-ins: none yet. An admin has not let them in, so they are not asked and not counted.");
    expect(patience).not.toMatch(/Grace Atuhaire's check-ins: session/);
    expect(patience).toContain("- Tunde Adeyemi's check-ins: session 1 answered");
  });

  it('Patience reads nothing of a performance plan she was not given, the list\'s own rule (groundsAViewerMayList)', async () => {
    const bed = aBed();
    const PLAN = { ...FEDERAL, scenario: 'PIP', createdByUserId: 'u-fatima' };
    bed.ground.findMany = jest.fn(async ({ where }: any) => (where?.OR && where.OR.some((c: any) => matches(PLAN, c)) ? [PLAN] : []));
    expect(await whatAskReads('u-patience', bed)).toBe('');
  });

  it('Patience reads nothing of a check-in that has neither a kept question nor a session yet', async () => {
    const bed = aBed();
    bed.groundContextItem.findMany = jest.fn(async () => []);
    bed.checkIn.findMany = jest.fn(async () => []);
    expect(await whatAskReads('u-patience', bed)).toBe('');
  });

  it('Fatima, who runs it, reads the same questions and the next session beside the record', async () => {
    const fatima = await whatAskReads('u-fatima');
    expect(fatima).toContain('- Your assistant will ask Tunde Adeyemi "Did any request move today?"');
    expect(fatima).toContain('THE NEXT CHECK-IN OPENS ON Friday 8 January 2027.');
  });

  it('Tunde, who answers it, reads neither the list of the lead\'s questions nor anybody else\'s sessions', async () => {
    const tunde = await whatAskReads('u-tunde');
    expect(tunde).toContain('PERSON: Tunde Adeyemi (you)');
    expect(tunde).not.toContain('THE QUESTIONS IT ASKS WORD FOR WORD');
    expect(tunde).not.toContain('Your assistant will ask');
  });

  /*
   * And what she is told (the seventh recording): "I cannot find the full list of questions in what has been sent here", "Fatima would know",
   * and one question quoted from the check-in 3 report. Who may read what is unchanged: she is told the check-in is run by Fatima, and the
   * answer is told to say plainly that what a check-in she named asks is for the people in it and whoever runs it, not that it cannot be found.
   */
  it('Patience is told plainly that what Federal requests asks is for Tunde and Fatima, never "I cannot find it" or "Fatima would know"', async () => {
    const bed = aBed();
    bed.ground.findMany = jest.fn(async ({ where }: any) => (where?.NOT ? [{ createdAt: FEDERAL.createdAt, initiator: { firstName: 'Fatima', lastName: 'Bello' } }] : []));
    const notHers = await whatTheyMayNotRead(bed, { organizationId: 'o-halden', userId: 'u-patience' });
    expect(notHers?.content).toContain('They are run by Fatima Bello.');
    expect(notHers?.content).not.toContain('Did any request move today?');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('when they name a check-in they are not in and ask what it asks or what is said in it');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('Never say you cannot find it, never send them to somebody to ask, and never give one question from a report as if it were what they will be asked.');
  });
});
