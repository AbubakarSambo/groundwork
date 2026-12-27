import { theCarryWaiting, answerTheCarryWaiting } from './a-message-is-carried';

/*
 * AN OFFER BELONGS TO THE TURN IT WAS MADE IN (fix round 29, D-12-R29-01). Grace's offer to send Lilian her banking-day correction was made in
 * retest 24 and never answered. Days later, "Okay. Then what is left for me to do on the Chemka 2 pump?" sent it to Lilian on WhatsApp. Only the
 * very next reply can take an offer up, and only when the model reads that reply as a yes.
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

describe('an offer to pass a message on is taken up only by the very next reply', () => {
  it('an offer that Groundwork has said other things after has lapsed, and nothing waits for a yes', async () => {
    const g = grace([{ content: OFFER }, { content: 'The pump at Chemka 2 still needs the controller.' }]);
    expect(await theCarryWaiting(g.prisma, ORG, 'u-grace')).toBeNull();
    expect(g.jobs[0]).toMatchObject({ state: 'stopped', nextAction: 'Their next reply did not take it up.' });
  });

  it('the offer just said back still waits for the next reply', async () => {
    const g = grace([{ content: OFFER }]);
    expect((await theCarryWaiting(g.prisma, ORG, 'u-grace'))?.id).toBe('carry-1');
  });

  it('a next reply the model reads as about something else sends nothing and lets the offer go', async () => {
    const g = grace([{ content: OFFER }]);
    const sent: any[] = [];
    const engine = { extract: async (_s: string, _m: any[], schema: any) => (schema?.name === 'what_they_do' ? { does: 'something_else' } : null) };
    const answered = await answerTheCarryWaiting({ prisma: g.prisma, engine, prompts: null, send: { push: (x: any) => sent.push(x) } } as any, { organizationId: ORG, userId: 'u-grace', message: 'Okay. Then what is left for me to do on the Chemka 2 pump?' });
    expect(answered.said).toBeNull();
    expect(sent).toHaveLength(0);
    expect(g.jobs[0].state).toBe('stopped');
  });

  it('a reply the model could not read sends nothing, whatever words it opens with', async () => {
    const g = grace([{ content: OFFER }]);
    const engine = { extract: async () => null };
    const answered = await answerTheCarryWaiting({ prisma: g.prisma, engine, prompts: null } as any, { organizationId: ORG, userId: 'u-grace', message: 'Okay.' });
    expect(answered.said).toBeNull();
  });
});
