import { AssistantService } from './assistant.service';
import { withNothing } from '../board/the-persons-record-bed';
import { theArrangementChecked, AN_ARRANGEMENT_PROMPT } from './an-arrangement-said-in-ask';
import { WHAT_THEY_MEAN_PART } from './ask-understands-with-the-model';

/**
 * 20-DAY RUN DAY 01, D-030 AND D-041, AS WANJIRU, KODI LABS' ADMIN, READS ASK.
 *
 * D-030. "Tomas looks after finance for us. Please make him the person who checks and approves spending." started setting up leave, and "Set
 * Tomas Okello as the person who looks after finance." was said back as "Tomas Okello will be on the Finance team." Ask's reading had no kind
 * for a duty. It now names the duty, says it back, and on her yes the one writer the Suites page's "Who looks after finance?" uses
 * (SuitesService.setDuties) sets it, checking again that she is an admin.
 *
 * D-041. "I am away from 18 to 22 January. Brian should approve spending requests while I am away, then it comes back to me." was read by the
 * spending steps' word rules and answered "I could not tell who "spending requests while I am away" is." It is read as somebody standing in,
 * which cannot be set, and said plainly, with nothing kept.
 */
const ORG = 'org-kodi';
const WANJIRU = { id: 'pe-wanjiru', externalId: 'wanjiru', email: 'wanjiru@kodilabs.test', linkedUserId: 'u-wanjiru' };
const MEMBERS = [
  { userId: 'u-wanjiru', role: 'ADMIN', team: null, reportsToUserId: null, user: { firstName: 'Wanjiru', lastName: 'Mbugua' } },
  { userId: 'u-tomas', role: 'MEMBER', team: null, reportsToUserId: 'u-wanjiru', user: { firstName: 'Tomas', lastName: 'Okello' } },
  { userId: 'u-brian', role: 'ADMIN', team: 'Product and engineering', reportsToUserId: null, user: { firstName: 'Brian', lastName: 'Otieno' } },
];
const HERE = MEMBERS.map((m) => ({ userId: m.userId, name: `${m.user.firstName} ${m.user.lastName}`, firstName: m.user.firstName }));
const said = (reply: any) => (reply.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

function anAssistant(reading: any, role = 'ADMIN') {
  const proposals: any[] = [];
  const prisma = withNothing({
    person: { findFirst: jest.fn(async () => WANJIRU), findMany: jest.fn(async () => []) },
    organizationMembership: { findMany: jest.fn(async () => MEMBERS), findUnique: jest.fn(async () => ({ role })) },
    assistantProposal: {
      create: jest.fn(async ({ data }: any) => { const p = { id: `pr-${proposals.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; proposals.push(p); return p; }),
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
      update: jest.fn(async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data)),
    },
  });
  const suites = { setDuties: jest.fn(async () => ({})), setStandIn: jest.fn(async () => ({ standIn: null, told: [] })) };
  const svc: any = Object.create(AssistantService.prototype);
  Object.assign(svc, {
    prisma, suites, logger: { warn: () => undefined, log: () => undefined },
    engine: { extract: jest.fn(async () => reading) },
    theUsers: async () => ({}),
    signedInAs: async () => 'u-wanjiru',
    compose: async (r: any) => r,
  });
  return { svc, suites, proposals };
}

describe('who holds a duty, said in Ask (D-030)', () => {
  it('"Set Tomas Okello as the person who looks after finance." is a duty, said back, and set on her yes by the Suites page\'s own writer', async () => {
    const { svc, suites, proposals } = anAssistant({ duties: [{ duty: 'finance', person: 'Tomas Okello' }] });
    const back = said(await svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', 'Set Tomas Okello as the person who looks after finance.'));
    console.log(`WANJIRU READS\n${back}`);
    expect(back).toBe('Tomas Okello will look after finance. Whoever looks after finance checks each approved request to spend and marks it paid. Shall I do this? Nothing changes until you say yes.');
    expect(back).not.toMatch(/team/);
    expect(suites.setDuties).not.toHaveBeenCalled();
    const done = said(await svc.resolveParkedRoleMap(ORG, WANJIRU.id, 'wanjiru', proposals[0], 'yes'));
    console.log(`SHE SAYS "yes" AND READS\n${done}`);
    expect(suites.setDuties).toHaveBeenCalledWith({ userId: 'u-wanjiru', organizationId: ORG }, { finance: 'u-tomas' });
    expect(done).toBe('Tomas Okello now looks after finance.');
  });

  it('the names of the project stages are said back, only as typed, and kept in one place on her yes (the Busara brief, item 3)', async () => {
    const { svc, proposals } = anAssistant({ stages: ['design', 'pilot', 'data collection', 'analysis', 'report', 'Sign-off nobody typed'] });
    svc.prisma.organizationSuite = { upsert: jest.fn(async () => ({})), findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []) };
    const back = said(await svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', 'We call our project stages design, pilot, data collection, analysis and report.'));
    expect(back).toBe('Your projects will go through these stages, design, pilot, data collection, analysis and report. A piece of work can still be planned, at risk, delivered, accepted or paid for. Shall I do this? Nothing changes until you say yes.');
    expect(svc.prisma.organizationSuite.upsert).not.toHaveBeenCalled();
    expect(said(await svc.resolveParkedRoleMap(ORG, WANJIRU.id, 'wanjiru', proposals[0], 'yes'))).toMatch(/^Your projects now go through these stages, design, pilot, data collection, analysis and report\./);
    expect(svc.prisma.organizationSuite.upsert.mock.calls[0][0].create).toEqual({ organizationId: ORG, suite: 'stages', isOn: false, answers: { projects: ['Design', 'Pilot', 'Data collection', 'Analysis', 'Report'] }, changedById: 'u-wanjiru' });
  });

  it('somebody who is no admin cannot name the stages', async () => {
    const { svc, proposals } = anAssistant({ stages: ['design', 'pilot'] }, 'LEAD');
    expect(said(await svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', 'We call our stages design and pilot.'))).toMatch(/admin/);
    expect(proposals).toEqual([]);
  });

  it('a team duty names its team, and a refusal from the writer is said, with nothing claimed', async () => {
    const { svc, suites, proposals } = anAssistant({ duties: [{ duty: 'departmentHead', person: 'Brian', team: 'Product and engineering' }] });
    suites.setDuties.mockRejectedValueOnce({ response: { message: 'Choose a team from your staff directory.' } });
    const back = said(await svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', 'Brian heads Product and engineering.'));
    expect(back).toBe('Brian Otieno will head the Product and engineering team. Shall I do this? Nothing changes until you say yes.');
    const done = said(await svc.resolveParkedRoleMap(ORG, WANJIRU.id, 'wanjiru', proposals[0], 'yes'));
    expect(suites.setDuties).toHaveBeenCalledWith({ userId: 'u-wanjiru', organizationId: ORG }, { departmentHeads: { 'Product and engineering': 'u-brian' } });
    expect(done).toBe('I could not record that Brian Otieno will head the Product and engineering team, so that has not changed. Choose a team from your staff directory.');
  });

  it('a member is told only an admin does this, and nothing is kept', async () => {
    const { svc, proposals } = anAssistant({ duties: [{ duty: 'finance', person: 'Tomas' }] }, 'MEMBER');
    expect(said(await svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', 'Tomas looks after finance.'))).toBe('Only an admin can set teams, a team’s budget, who looks after finance or HR, the time zone or add somebody senior here, so I have not changed anything. Ask one of your admins to tell me.');
    expect(proposals).toHaveLength(0);
  });

  it('a duty for somebody who is nobody here is said, never guessed', () => {
    const a = theArrangementChecked({ duties: [{ duty: 'finance', person: 'Omari' }] }, 'Omari looks after finance', HERE)!;
    expect(a.duties).toEqual([]);
    expect(a.nobodyHere).toEqual(['Omari']);
  });
});

describe('somebody to approve while another is away, said in Ask (D-041; a temporary approver, Hafsah, 14 December 2026)', () => {
  /* D-041 said "Groundwork cannot do that yet" and kept nothing. Hafsah's decision of 14 December replaces that: it is said back, and done on a yes. */
  const MESSAGE = 'I am away from 18 to 22 January. Brian should approve spending requests while I am away, then it comes back to me.';
  /* She named spending requests, so only spending is handed over (D-095: the say-back and the stand-in covered leave, spending and hours). */
  const READ = { standIn: { away: 'me', standsIn: 'Brian', steps: ['spending'], days: '18 to 22 January', from: '2027-01-18', until: '2027-01-22' } };

  it('is said back with the days and only the kind of request she named, and on her yes kept by the one writer, which tells Brian', async () => {
    const { svc, suites, proposals } = anAssistant(READ);
    const back = said(await svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', MESSAGE));
    console.log(`WANJIRU READS\n${back}`);
    expect(back).toBe('Brian Otieno will approve the requests for spending that would come to you, from 18 to 22 January 2027, and nothing else. After 22 January they come back to you by themselves. I will tell Brian. Shall I do this? Nothing changes until you say yes.');
    expect(back).not.toMatch(/cannot do that yet|I could not tell who/);
    expect(suites.setStandIn).not.toHaveBeenCalled();
    const done = said(await svc.resolveParkedRoleMap(ORG, WANJIRU.id, 'wanjiru', proposals[0], 'yes'));
    console.log(`AFTER HER YES SHE READS\n${done}`);
    expect(suites.setStandIn).toHaveBeenCalledWith({ userId: 'u-wanjiru', organizationId: ORG }, { forUserId: 'u-wanjiru', standInUserId: 'u-brian', from: '2027-01-18', until: '2027-01-22', suites: ['spend'] });
    expect(done).toContain('Brian Otieno now approves the requests for spending that would come to you, from 18 to 22 January 2027. After 22 January they come back to you by themselves. I have told Brian.');
  });

  it('without the days, asks for them and keeps nothing', async () => {
    const { svc, suites, proposals } = anAssistant({ standIn: { away: 'me', standsIn: 'Brian' } });
    const back = said(await svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', 'Brian should approve spending requests while I am away.'));
    expect(back).toBe('Which days should Brian Otieno approve in your place? Tell me again with the first and the last day, for example “Brian approves in my place from 18 to 22 January.”');
    expect(proposals).toHaveLength(0);
    expect(suites.setStandIn).not.toHaveBeenCalled();
  });

  it('a member may name somebody for their own place, but not for anybody else', async () => {
    const own = anAssistant(READ, 'MEMBER');
    expect(said(await own.svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', MESSAGE))).toContain('Shall I do this?');
    const other = anAssistant({ standIn: { away: 'Tomas', standsIn: 'Brian', from: '2027-01-18', until: '2027-01-22' } }, 'MEMBER');
    expect(said(await other.svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', 'Brian approves in Tomas’s place from 18 to 22 January.'))).toBe('Only an admin, or the person who will be away, can name somebody to approve in their place.');
    expect(other.proposals).toHaveLength(0);
  });

  it('a lead asking to stand in for somebody else himself ("Can I cover Wanjiru\'s approvals") is refused about standing in, with nothing kept (D-096)', async () => {
    const { svc, proposals } = anAssistant({ standIn: { away: 'Wanjiru', standsIn: 'me', from: '2027-01-18', until: '2027-01-22' } }, 'LEAD');
    const back = said(await svc.theRoleMapSaid(ORG, 'tomas', 'u-tomas', "Can I cover Wanjiru's approvals while she is on holiday, the 18th to the 22nd? She said it is fine."));
    console.log(`TOMAS READS\n${back}`);
    expect(back).toBe('Only an admin, or the person who will be away, can name somebody to approve in their place.');
    expect(proposals).toHaveLength(0);
  });

  it('two kinds named are said as two, and "approvals" with no kind is all three', () => {
    const two = theArrangementChecked({ standIn: { away: 'me', standsIn: 'Brian', steps: ['leave', 'hours'], from: '2027-01-18', until: '2027-01-22' } }, 'Brian approves my leave and hours requests from 18 to 22 January', HERE, 'u-wanjiru')!;
    expect(two.standIn?.suites).toEqual(['leave', 'time']);
    const all = theArrangementChecked({ standIn: { away: 'me', standsIn: 'Brian', from: '2027-01-18', until: '2027-01-22' } }, 'Brian covers my approvals from 18 to 22 January', HERE, 'u-wanjiru')!;
    expect(all.standIn?.suites).toBeNull();
  });

  it('an admin naming one for somebody else says both names', async () => {
    const { svc } = anAssistant({ standIn: { away: 'Tomas', standsIn: 'Brian', from: '2027-01-18', until: '2027-01-22' } });
    expect(said(await svc.theRoleMapSaid(ORG, 'wanjiru', 'u-wanjiru', 'Brian approves for Tomas from 18 to 22 January.'))).toBe('Brian Otieno will approve the requests for leave, spending and hours that would come to Tomas Okello, from 18 to 22 January 2027, and nothing else. After 22 January they go back to Tomas by themselves. I will tell Brian and Tomas. Shall I do this? Nothing changes until you say yes.');
  });
});

describe('the readings are told a duty and a stand-in', () => {
  it('in the words that run', () => {
    expect(WHAT_THEY_MEAN_PART).toContain('Looking after finance is a duty, not a team.');
    expect(WHAT_THEY_MEAN_PART).toContain('Brian should approve spending requests while I am away');
    expect(AN_ARRANGEMENT_PROMPT).toContain('Looking after finance or HR is a duty, never a team');
    expect(AN_ARRANGEMENT_PROMPT).toContain('standIn:');
    expect(AN_ARRANGEMENT_PROMPT).toContain('the kinds of request they named in steps');
  });
});
