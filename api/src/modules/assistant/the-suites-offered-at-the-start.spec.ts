/**
 * THE SUITES, OFFERED ONCE AT THE START (Hafsah, 19 December 2026: "Don't start every suite switched on, some orgs don't want it. But
 * let's nudge to switch on at the start"). Grace is the admin of a new organisation whose suites nobody has touched; Miriam is a member.
 * Proved as the words each reads: the offer comes once, after Grace's reply, in the model's words; what she names is switched on by the
 * same road as "Switch on equipment"; a no leaves everything off; and it is never said again, nor to a member, nor once a suite was touched.
 */
import { askGroundwork, textOf } from './request-92-harness';
import { OFFER_PROMPT, ANSWER_PROMPT, LEFT_OFF, SUITES_OFFER_KIND, theSuitesOfferedAtTheStart, theyAreOfferedTheSuites, theOfferWithNoModel } from './the-suites-offered-at-the-start';
import { anOrganisationToSetUp } from './an-organisation-to-set-up-for-specs';
import { SUITES } from '../suites/the-ten-suites';

const OFFER = 'Your tools are all switched off for now. The stock list would count your office supplies, and leave requests would check days left before anyone is away. Tell me which ones you want switched on, or switch them on yourself on the Suites page.';
const PEOPLE = [{ id: 'u-wairimu', name: 'Wairimu Kamau' }, { id: 'u-grace', name: 'Grace Achieng' }];

function office(role: 'ADMIN' | 'MEMBER', opts: { touched?: boolean; wants?: string[] } = {}) {
  const extract = jest.fn(async (prompt: string) => {
    if (prompt === OFFER_PROMPT) return { says: OFFER };
    if (prompt === ANSWER_PROMPT) return { suites: opts.wants ?? [] };
    return null;
  });
  const h = askGroundwork({ userId: role === 'ADMIN' ? 'u-grace' : 'u-miriam', role, engine: { extract, respond: jest.fn(async () => { throw new Error('off'); }) } });
  h.prisma.todo = { findMany: async () => [] };
  const proposals: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const row = { id: `pr${proposals.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; proposals.push(row); return row; });
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any) => [...proposals].reverse().find((p) => (!where?.state || p.state === where.state) && (!where?.kind || typeof where.kind !== 'string' || p.kind === where.kind)) ?? null);
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => { const p = proposals.find((x) => x.id === where.id); Object.assign(p, data); return p; });
  h.prisma.assistantProposal.updateMany = jest.fn(async () => ({ count: 0 }));
  h.prisma.organizationSuite = { findFirst: jest.fn(async () => (opts.touched ? { id: 's1' } : null)) };
  const switched: any[] = [];
  (h.service as any).suites = {
    maySetUp: jest.fn(async () => role === 'ADMIN'),
    duties: jest.fn(async () => ({ people: PEOPLE })),
    switch: jest.fn(async (r: any, key: string, input: any) => { switched.push({ r, key, input }); return {}; }),
  };
  const say = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
  return { say, switched, proposals, extract };
}

describe('the suites, offered once at the start', () => {
  it('Grace, an admin of a new office, reads the offer once after her reply, and what she names is switched on as if she had asked', async () => {
    /* The 19 December demo run, issue 12: an office stock list is the Stock list, a suite of its own, no longer a corner of Equipment. */
    const g = office('ADMIN', { wants: ['stock'] });
    const first = await g.say('Thank you.');
    console.log(`GRACE READS\n${first}`);
    expect(first.endsWith(OFFER)).toBe(true);
    expect(g.proposals.filter((p) => p.kind === SUITES_OFFER_KIND)).toHaveLength(1);
    expect(await g.say('Yes, please. We keep an office stock list.')).toBe('To switch on the stock list, I need to know one thing. Who keeps the stock list?');
    expect(await g.say('Wairimu')).toBe('I will switch on the stock list. Wairimu Kamau keeps the stock list. Shall I go ahead?');
    expect(g.switched).toHaveLength(0);
    expect(await g.say('yes')).toBe('The stock list is switched on. Wairimu Kamau keeps the stock list. You can change it by asking me again, or on the Suites page.');
    expect(g.switched).toEqual([expect.objectContaining({ key: 'stock', input: { on: true, answers: { keeper: 'u-wairimu' } } })]);
  });

  it('two suites named are taken one after the other: the second is begun once the first is switched on', async () => {
    const g = office('ADMIN', { wants: ['todos', 'equipment'] });
    await g.say('Thank you.');
    expect(await g.say('To-dos and equipment, please.')).toBe('I will switch on to-dos. Shall I go ahead?');
    expect(await g.say('yes')).toBe('To-dos is switched on. You can change it by asking me again, or on the Suites page.\nTo switch on equipment, I need to know one thing. Who looks after equipment and repairs?');
  });

  it('a no leaves every suite off, says where to find them, and the offer is never made again', async () => {
    const g = office('ADMIN', { wants: [] });
    await g.say('Thank you.');
    expect(await g.say('Not now, thanks.')).toBe(LEFT_OFF);
    expect(g.switched).toHaveLength(0);
    expect(await g.say('Thank you.')).not.toContain('Suites page');
  });

  it('a member is never offered them, and neither is an admin once a suite has been touched', async () => {
    expect(await office('MEMBER').say('Thank you.')).not.toContain(OFFER);
    expect(await office('ADMIN', { touched: true }).say('Thank you.')).not.toContain(OFFER);
  });

  it('is offered only to an admin, only where no suite was touched, and only once', async () => {
    const prisma = (role: string, touched: boolean, offered: boolean) => ({
      organizationMembership: { findUnique: async () => ({ role }) },
      organizationSuite: { findFirst: async () => (touched ? { id: 's' } : null) },
      assistantProposal: { findFirst: async () => (offered ? { id: 'o' } : null), create: async () => ({ id: 'n' }) },
      organization: { findUnique: async () => null },
    });
    const at = { organizationId: 'o', userId: 'u', who: 'w' };
    expect(await theyAreOfferedTheSuites(prisma('ADMIN', false, false), at)).toBe(true);
    expect(await theyAreOfferedTheSuites(prisma('MEMBER', false, false), at)).toBe(false);
    expect(await theyAreOfferedTheSuites(prisma('ADMIN', true, false), at)).toBe(false);
    expect(await theyAreOfferedTheSuites(prisma('ADMIN', false, true), at)).toBe(false);
  });

  it('a policy typed at setup is kept with the offer and read when she says which she wants, so it is never asked for again', async () => {
    const policy = 'Set us up. Our review policy is that each person is reviewed every quarter.';
    const made: any[] = [];
    await theSuitesOfferedAtTheStart({
      organizationMembership: { findUnique: async () => ({ role: 'ADMIN' }) }, organizationSuite: { findFirst: async () => null },
      assistantProposal: { findFirst: async () => null, create: async ({ data }: any) => { made.push(data); return { id: 'n' }; } }, organization: { findUnique: async () => null },
    }, undefined, { organizationId: 'org-baridi', userId: 'u-grace', who: 'p-grace', words: policy });
    expect(made[0].payload.words).toBe(policy);

    const read: string[] = [];
    const o = anOrganisationToSetUp({ extract: async (prompt, history) => { read.push(history[0].content); return prompt === ANSWER_PROMPT ? { suites: ['reviews'] } : null; } });
    await o.prisma.assistantProposal.create({ data: made[0] });
    await o.says('u-grace', 'Yes, the performance reviews please.');
    expect(read.some((x) => x.includes("The admin's words") && x.includes(policy) && x.includes('Yes, the performance reviews please.'))).toBe(true);
  });

  it('with no model, one plain sentence names every suite and the Suites page', () => {
    const said = theOfferWithNoModel([...SUITES]);
    expect(said).toContain('equipment');
    expect(said).toContain('Suites page');
    expect(said).not.toMatch(/:/);
  });
});
