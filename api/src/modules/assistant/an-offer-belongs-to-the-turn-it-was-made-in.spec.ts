import { theCarryWaiting, answerTheCarryWaiting } from './a-message-is-carried';
import { askGroundwork } from './request-92-harness';
import { asATextMessage } from '../public-api/a-reply-reads-as-a-text-message';

/*
 * AN OFFER BELONGS TO THE TURN IT WAS MADE IN (fix round 29, D-12-R29-01). Grace's offer to send Lilian her banking-day correction was made in
 * retest 24 and never answered. Days later, "Okay. Then what is left for me to do on the Chemka 2 pump?" sent it to Lilian on WhatsApp.
 * Changed 31 December 2026: an offer now waits through one side question, as a decision does, because a lead's "Yes, send it" after "What is
 * overdue this week?" was asked again and never sent. It still goes only when the model reads their reply as a yes to it.
 */
const ORG = 'org-s3';
const OFFER = 'Grace, I will send Lilian this summary of your message. The banking day is Monday 18 January. Shall I send it?';

function grace(turnsSince: { content: string }[]) {
  const jobs: any[] = [{ id: 'carry-1', organizationId: ORG, principalUserId: 'u-grace', kind: 'carry:1', state: 'proposed', createdAt: new Date('2027-01-17T09:00:00Z'), details: { question: OFFER, toFirst: 'Lilian', channel: 'web' } }];
  const prisma: any = {
    persistentJob: {
      findMany: async ({ where }: any) => jobs.filter((j) => j.state === where.state),
      update: async ({ where, data }: any) => Object.assign(jobs.find((j) => j.id === where.id), data),
    },
    person: { findFirst: async () => ({ externalId: 'grace' }) },
    assistantTurn: { findMany: async ({ where }: any) => (where.role === 'assistant' ? turnsSince : []) },
  };
  return { prisma, jobs };
}

describe('an offer to pass a message on waits through one side question, and no longer', () => {
  it('an offer that Groundwork has said two other things after has lapsed, and nothing waits for a yes', async () => {
    const g = grace([{ content: OFFER }, { content: 'The pump at Chemka 2 still needs the controller.' }, { content: 'You have four days of leave left.' }]);
    expect(await theCarryWaiting(g.prisma, ORG, 'u-grace')).toBeNull();
    expect(g.jobs[0]).toMatchObject({ state: 'stopped', nextAction: 'Their next reply did not take it up.' });
  });

  it('the offer just said back still waits for the next reply', async () => {
    const g = grace([{ content: OFFER }]);
    expect((await theCarryWaiting(g.prisma, ORG, 'u-grace'))?.id).toBe('carry-1');
  });

  it('a next reply the model reads as about something else sends nothing, and the offer waits through it', async () => {
    const g = grace([{ content: OFFER }]);
    const sent: any[] = [];
    const engine = { extract: async (_s: string, _m: any[], schema: any) => (schema?.name === 'what_they_do' ? { does: 'something_else' } : null) };
    const answered = await answerTheCarryWaiting({ prisma: g.prisma, engine, prompts: null, send: { push: (x: any) => sent.push(x) } } as any, { organizationId: ORG, userId: 'u-grace', message: 'Okay. Then what is left for me to do on the Chemka 2 pump?' });
    expect(answered.said).toBeNull();
    expect(sent).toHaveLength(0);
    expect(g.jobs[0].state).toBe('proposed');
  });

  it('"Yes, send it" after a side question is read beside what was said since, and sends it once', async () => {
    const g = grace([{ content: OFFER }, { content: 'Nothing is overdue this week. Did you mean next week?' }]);
    const shown: string[] = [];
    /* Answers as it is told to: a bare yes is for the question asked since. */
    const engine = { extract: async (_s: string, m: any[], schema: any) => {
      if (schema?.name !== 'what_they_do') return null;
      shown.push(String(m[0].content));
      return { does: /Their message: Yes, send it$/.test(String(m[0].content)) ? 'yes' : 'something_else' };
    } };
    const doors: any = { prisma: g.prisma, engine, prompts: null, send: { prisma: g.prisma } };
    expect((await answerTheCarryWaiting(doors, { organizationId: ORG, userId: 'u-grace', message: 'Yes' })).said).toBeNull();
    expect(shown[0]).toContain('Did you mean next week?');
    expect(g.jobs[0].state).toBe('proposed');
    expect((await answerTheCarryWaiting(doors, { organizationId: ORG, userId: 'u-grace', message: 'Yes, send it' })).said).not.toBeNull();
    expect(g.jobs[0].details.confirmedAt).toBeTruthy();
    expect((await answerTheCarryWaiting(doors, { organizationId: ORG, userId: 'u-grace', message: 'Yes, send it' })).said).toBeNull();
  });

  it('a newer offer takes the place of an older one, so one yes never sends both', async () => {
    const NEWER = 'Grace, I will send Musa your message. “Please count the stock.” Shall I send it?';
    const g = grace([{ content: OFFER }, { content: NEWER.replace(/[“”]/g, '"') }]);
    g.jobs.push({ ...g.jobs[0], id: 'carry-2', kind: 'carry:2', createdAt: new Date('2027-01-17T09:05:00Z'), details: { question: NEWER, toFirst: 'Musa', channel: 'web' } });
    g.prisma.assistantTurn.findMany = async ({ where }: any) => (where.createdAt.gt > new Date('2027-01-17T09:01:00Z') ? [{ content: NEWER.replace(/[“”]/g, '"') }] : [{ content: OFFER }, { content: NEWER.replace(/[“”]/g, '"') }]);
    expect((await theCarryWaiting(g.prisma, ORG, 'u-grace'))?.id).toBe('carry-2');
    expect(g.jobs[0].state).toBe('stopped');
  });

  it('a reply the model could not read sends nothing, whatever words it opens with', async () => {
    const g = grace([{ content: OFFER }]);
    const engine = { extract: async () => null };
    const answered = await answerTheCarryWaiting({ prisma: g.prisma, engine, prompts: null } as any, { organizationId: ORG, userId: 'u-grace', message: 'Okay.' });
    expect(answered.said).toBeNull();
  });
});

/*
 * AN AGREEMENT TO A MESSAGE ALREADY OFFERED SENDS IT (31 December 2026). Adam's "Yes, send it" was read as a carry, meaning agreement, and the same
 * message was offered to him again. His offer had been let go by two things dated after his reply, an outline of a report and the word that it was
 * being written, so nothing was waiting for his yes.
 */
describe('an agreement to a message already offered sends it, whatever the reading names beside it', () => {
  const ADAMS = 'I will send Tunde this. Please let Adam know whether the equipment will arrive before Wednesday.';
  const before = (minutes: number) => new Date(Date.now() - minutes * 60_000);
  const LATER = [
    { role: 'assistant', content: 'Here is a first outline to check. It has 5 sections.', createdAt: before(-2) },
    { role: 'assistant', content: 'Thank you. I am writing the report now.', createdAt: before(-3) },
  ];

  function adam(o: { turns?: any[]; parked?: any[] } = {}) {
    const h = askGroundwork({ userId: 'adam', role: 'MEMBER', engine: { extract: async (_p: string, _h: any, tool: any) => (
      tool?.name === 'what_they_do' ? { does: 'yes' } : tool?.name === 'what_the_message_is' ? { is: 'carry', means: { kind: 'agreement' } } : null) } as any });
    const job = { id: 'j1', organizationId: ORG, principalUserId: 'adam', kind: 'carry:1', state: 'proposed', createdAt: before(1), details: { question: ADAMS, toFirst: 'Tunde', channel: 'web' } };
    const turns = [{ role: 'assistant', content: `I have that ready for Tunde.\n\n${ADAMS}\n\nShall I send it?`, createdAt: before(1) }, ...(o.turns ?? [])];
    const p: any = h.prisma;
    p.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'adam-x', linkedUserId: 'adam', active: true }));
    p.persistentJob = { findMany: jest.fn(async ({ where }: any) => (!where.state || where.state === job.state ? [job] : [])), update: jest.fn(async ({ data }: any) => Object.assign(job, data)) };
    p.assistantTurn.findMany = jest.fn(async ({ where }: any) => turns.filter((t) => (!where.createdAt?.gt || t.createdAt > where.createdAt.gt) && (!where.createdAt?.lte || t.createdAt <= where.createdAt.lte)));
    p.assistantProposal.findMany = jest.fn(async () => o.parked ?? []);
    const aCarry = jest.fn(async () => 'I have sent Tunde this summary of your message by email.');
    const whatItChanges = jest.fn(async () => ({ said: `${ADAMS}\n\nShall I send it?`, left: [] }));
    (h.service as any).executive = { hearHer: async () => null, aCarry, whatItChanges };
    return { aCarry, whatItChanges, says: async (m: string) => asATextMessage(await h.service.respond(ORG, 'p1', m)) };
  }
  const OUTLINE = { id: 'r1', kind: 'report_on_request', state: 'PARKED', summary: 'Shall I write the report?', payload: {}, createdAt: before(8) };

  const WAYS: [string, Parameters<typeof adam>[0]][] = [['nothing else waiting', {}], ['a report outline also waiting', { parked: [OUTLINE] }], ['turns dated after the reply', { turns: LATER }]];
  for (const [beside, w] of WAYS) {
    it.each(['Yes, send it', 'yes', 'yes please', 'go ahead'])(`"%s", with ${beside}`, async (m) => {
      const a = adam(w);
      expect(await a.says(m)).toContain('I have sent Tunde');
      expect(a.aCarry).toHaveBeenCalledTimes(1);
      expect(a.whatItChanges).not.toHaveBeenCalled();
    });
  }
});
