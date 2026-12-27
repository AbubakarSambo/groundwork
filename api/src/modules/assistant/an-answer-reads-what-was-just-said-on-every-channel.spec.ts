jest.mock('../knowledge/the-desk', () => ({ ...jest.requireActual('../knowledge/the-desk'), answerFromTheDesk: jest.fn(async () => null) }));
jest.mock('./a-question-is-answered-from-the-documents', () => ({ ...jest.requireActual('./a-question-is-answered-from-the-documents'), answerFromTheDocuments: jest.fn() }));

import { AssistantService } from './assistant.service';
import { answerFromTheDocuments } from './a-question-is-answered-from-the-documents';
import { answerFromTheDesk } from '../knowledge/the-desk';
import { onWhatsApp, byEmail } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { THE_ASSESSMENT_KIND } from '../conversation/the-assessment';

const { theRecordTheyMayRead } = jest.requireActual('./a-question-is-answered-from-the-documents');

/**
 * THE 21 DECEMBER DEMO RUN, F2.6, F4.E4 AND F5.E5, AS HAJIYA FATIMA, WHO RUNS "FEDERAL REQUESTS". Tunde answered "Done." about the packaging
 * machinery reply, and forty seconds later she asked "Tell me more about number 1." on WhatsApp. The answer told her the ministry had not
 * replied and to chase it, because the read that holds his "Done." landed thirty-five seconds after the answer went.
 *
 * UPDATED (recording 9, F5.E5 and F5.E6): the answer then waited up to five minutes for the read, came six minutes late and still left out
 * his newest message. That wait is removed. What a person said that no read holds yet is in the one account as their own words
 * (theWordsNoReadHoldsYet, SAID_AND_NOT_READ_YET), so the answer has them at once, on the web, on WhatsApp and by email, with nothing to wait
 * for. Here the model says back what it was handed, so what is printed is what her answer is written from, on each channel.
 */
const NOW = new Date('2027-01-07T07:16:00Z');
const GROUND = { id: 'g-federal', label: 'Federal requests', status: 'ACTIVE', initiatorId: 'u-fatima', createdByUserId: 'u-fatima', createdAt: new Date('2027-01-01T09:00:00Z'), startsAt: null, endsAt: null, timelineDays: null, runsUntilEnded: true, cadence: 'WEEKLY', chaseAfterDays: [1], chasingStopped: false, tellTheLead: true, cadenceAnchorDay: 1, whoSeesTargets: 'THEIR_OWN', kindOfWork: 'requests to the ministries' };
const PEOPLE = [
  { id: 'p-fatima', userId: 'u-fatima', first: 'Fatima', last: 'Bello', partyType: 'INITIATOR' },
  { id: 'p-tunde', userId: 'u-tunde', first: 'Tunde', last: 'Adeyemi', partyType: 'PARTICIPANT' },
  { id: 'p-bola', userId: 'u-bola', first: 'Bola', last: 'Okafor', partyType: 'PARTICIPANT' },
];
const DONE = 'Done. The Ministry of Finance has replied on the packaging machinery.';

function theFederalOffice() {
  const prisma: any = {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: false })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })) },
    ground: {
      findMany: jest.fn(async ({ where }: any) => (where?.NOT || where?.overWhatsApp === false ? [] : (where?.OR ?? []).some((c: any) => c.initiatorId === GROUND.initiatorId || PEOPLE.some((p) => p.userId === c.participants?.some?.userId)) ? [GROUND] : [])),
      findUnique: jest.fn(async () => ({ whoSeesTargets: GROUND.whoSeesTargets })),
    },
    groundParticipant: {
      findMany: jest.fn(async ({ where }: any) => PEOPLE.filter((p) => !where?.userId || where.userId === p.userId)
        .map((p) => ({ id: p.id, userId: p.userId, email: null, nameGiven: null, leftAt: null, user: { firstName: p.first, lastName: p.last } }))),
    },
    user: { findMany: jest.fn(async () => PEOPLE.map((u) => ({ id: u.userId, firstName: u.first, lastName: u.last }))) },
    /* Tunde's check-in: his first message is in its read; "Done." came forty seconds before her question and no read holds it yet. */
    checkIn: {
      findMany: jest.fn(async (q: any) => (q?.select?.turns ? [{
        id: 'c-tunde', participantId: 'p-tunde', sessionNumber: 2,
        sessionReport: { kind: THE_ASSESSMENT_KIND, version: 1, messages: [{ turnId: 't-1' }], measure: { readyAt: '2027-01-07T07:00:00Z' } },
        turns: [{ id: 't-1', content: 'I sent the packaging machinery request on Monday.', createdAt: new Date('2027-01-07T06:50:00Z') }, { id: 't-done', content: DONE, createdAt: new Date('2027-01-07T07:15:20Z') }],
      }] : [])),
    },
    recordEntry: { findMany: jest.fn(async () => []) },
    groundDependency: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
    report: { findUnique: jest.fn(async () => null) },
    assistantProposal: { findFirst: jest.fn(async () => null), create: jest.fn(async () => ({})) },
  };
  /* The model says back the record it was handed, as of the moment of the question. */
  (answerFromTheDocuments as jest.Mock).mockImplementation(async (deps: any, input: any) => (await theRecordTheyMayRead(deps.prisma, input, NOW))
    .filter((d: any) => d.fileName === `the record of ${GROUND.label}`).map((d: any) => d.content).join('\n'));
  const svc = Object.create(AssistantService.prototype) as any;
  Object.assign(svc, { prisma, logger: { log: jest.fn(), warn: jest.fn() }, engine: {}, knowledge: { retrieve: jest.fn(async () => ({ cards: [] })) }, librarian: null });
  svc.whatElseAskReads = jest.fn(async () => []);
  return { svc, prisma };
}

const saidIn = (reply: any) => reply.blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

/* The answer as it comes, with the clock stopped: an answer that waited on a timer would never come here. */
async function asked(on: <T>(f: () => Promise<T>) => Promise<T>, svc: any, userId: string): Promise<string> {
  return saidIn(await on(() => svc.aQuestionAnsweredFromTheDocuments('org-halden', `${userId}-key`, userId, null, 'Tell me more about number 1.')));
}

const CHANNELS: [string, <T>(f: () => Promise<T>) => Promise<T>][] = [
  ['the web', (f) => f()],
  ['WhatsApp', (f) => onWhatsApp(f)],
  ['email', (f) => byEmail(f, null)],
];

describe('an answer reads what was just said, on every channel, at once (the 21 December demo run, F2.6, F4.E4, F5.E5; recording 9)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.useRealTimers(); jest.clearAllMocks(); });

  it.each(CHANNELS)('on %s, "Tell me more about number 1" is answered from Tunde\'s "Done." forty seconds after he said it, with no wait', async (channel, on) => {
    const { svc } = theFederalOffice();
    const said = await asked(on, svc, 'u-fatima');
    console.log(`ON ${channel.toUpperCase()}, HAJIYA FATIMA ASKS "Tell me more about number 1." AND HER ANSWER IS WRITTEN FROM\n${said.split('\n').filter((l) => /Tunde Adeyemi said/.test(l)).join('\n')}`);
    expect(said).toContain(`Tunde Adeyemi said "${DONE}"`);
    /* Nothing was waited for: no timer is left, and the Desk and what else Ask reads were each read once. */
    expect(jest.getTimerCount()).toBe(0);
    expect(svc.whatElseAskReads).toHaveBeenCalledTimes(1);
    expect(answerFromTheDesk).toHaveBeenCalledTimes(1);
  });

  it.each(CHANNELS)('on %s, Tunde reads his own words at once, and Bola does not read them until the read says whom they are about', async (_channel, on) => {
    expect(await asked(on, theFederalOffice().svc, 'u-tunde')).toContain(`you said "${DONE}"`);
    expect(await asked(on, theFederalOffice().svc, 'u-bola')).not.toContain(DONE);
  });
});
