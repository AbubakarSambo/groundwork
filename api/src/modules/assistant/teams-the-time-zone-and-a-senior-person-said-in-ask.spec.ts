import { reportingLinesIn } from './the-role-map-said-in-chat';
import { AssistantService } from './assistant.service';
import { withNothing } from '../board/the-persons-record-bed';
import { theArrangementChecked, theArrangementSaidBack } from './an-arrangement-said-in-ask';
import { WHAT_THEY_MEAN_PART } from './ask-understands-with-the-model';
import { CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';

/**
 * 20-DAY RUN DAY 01, D-019, D-020 AND D-021, AS LERATO, TAUSI POTTERY'S ADMIN, READS ASK.
 *
 * She wrote "We work on Nairobi time. Please set our time zone to Nairobi, and make two teams: Studio and Sales. Put Zawadi and Imani in
 * Studio." and read, after about three minutes, that a time zone could not be changed, a menu, and "I have that down as a new check-in called
 * Studio". Her chair, Margaret, was put in that check-in and sent nothing. Now each is the organisation's arrangement: read by the model,
 * checked against the record, said back, and done on her yes by the writer each already has. The model is given its reading here.
 */
const ORG = 'org-tausi';
const LERATO = { id: 'pe-lerato', externalId: 'lerato', email: 'lerato@tausipottery.test', linkedUserId: 'u-lerato' };
const MEMBERS = [
  { userId: 'u-lerato', role: 'ADMIN', team: null, reportsToUserId: null, user: { firstName: 'Lerato', lastName: 'Dube' } },
  { userId: 'u-zawadi', role: 'MEMBER', team: null, reportsToUserId: null, user: { firstName: 'Zawadi', lastName: 'Njeri' } },
  { userId: 'u-imani', role: 'MEMBER', team: null, reportsToUserId: null, user: { firstName: 'Imani', lastName: 'Wekesa' } },
];
const HERE = MEMBERS.map((m) => ({ userId: m.userId, name: `${m.user.firstName} ${m.user.lastName}`, firstName: m.user.firstName }));
const said = (reply: any) => (reply.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

function anAssistant(reading: any, role = 'ADMIN') {
  const proposals: any[] = [];
  const prisma = withNothing({
    person: { findFirst: jest.fn(async () => LERATO), findMany: jest.fn(async () => []) },
    organizationMembership: { findMany: jest.fn(async () => MEMBERS), findUnique: jest.fn(async () => ({ role })) },
    assistantProposal: {
      create: jest.fn(async ({ data }: any) => { const p = { id: `pr-${proposals.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; proposals.push(p); return p; }),
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
      update: jest.fn(async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data)),
    },
  });
  const users = {
    setWhereTheySit: jest.fn(async () => ({})),
    setTheTimeZone: jest.fn(async (_o: string, z: string) => ({ timeZone: z, inUse: z, says: `Your organisation’s days run on ${z} time. Check-ins open, and reports and boards are dated, in it.` })),
  };
  const executive = { add: jest.fn(async () => ({ ok: true, said: 'I have added Margaret. Margaret does not need to register or sign in to anything. The email introduction has been sent. The WhatsApp introduction has been sent.' })) };
  const svc: any = Object.create(AssistantService.prototype);
  Object.assign(svc, {
    logger: { warn: jest.fn() },
    prisma,
    engine: { extract: jest.fn(async () => reading) },
    executive,
    theUsers: async () => users,
    signedInAs: async () => 'u-lerato',
    compose: async (r: any) => r,
  });
  return { svc, users, executive, proposals };
}

describe('teams, said in Ask, are teams and never a check-in (D-021)', () => {
  it('"Put Zawadi and Imani in Studio" is said back as the Studio team, and saved on her yes by the People page\'s own writer', async () => {
    const { svc, users, proposals } = anAssistant({ teams: [{ team: 'Studio', people: ['Zawadi', 'Imani'] }] });
    const back = said(await svc.theRoleMapSaid(ORG, 'lerato', 'u-lerato', 'Put Zawadi and Imani in Studio.'));
    console.log(`LERATO SAYS "Put Zawadi and Imani in Studio." AND READS\n${back}`);
    expect(back).toBe('Zawadi Njeri and Imani Wekesa will be on the Studio team. Shall I do this? Nothing changes until you say yes.');
    expect(back).not.toMatch(/check-in/);
    const done = said(await svc.resolveParkedRoleMap(ORG, LERATO.id, 'lerato', proposals[0], 'yes'));
    console.log(`SHE SAYS "yes" AND READS\n${done}`);
    expect(done).toBe('Zawadi Njeri and Imani Wekesa are now on the Studio team.');
    expect(users.setWhereTheySit).toHaveBeenCalledWith(ORG, 'u-zawadi', { team: 'Studio' });
    expect(users.setWhereTheySit).toHaveBeenCalledWith(ORG, 'u-imani', { team: 'Studio' });
  });

  it('with a check-in being set up, the arrangement is answered as itself and the set-up is set aside, kept as it was', async () => {
    const { svc, proposals } = anAssistant({ teams: [{ team: 'Studio', people: ['Zawadi', 'Imani'] }] });
    const draft = { id: 'pr-draft', kind: 'check_in_setup', state: 'PARKED', createdAt: new Date(), summary: 'I have that down as a new check-in called Studio.' };
    svc.prisma.assistantProposal.findFirst = jest.fn(async () => draft);
    svc.prisma.assistantProposal.update = jest.fn(async ({ data }: any) => Object.assign(draft, data));
    svc.executive.hearHer = async () => null;
    svc.theReadingOf = async () => ({ is: 'request', means: { kind: 'arrangement', about: 'Studio', parts: 1 } });
    const message = 'No, Studio is not a check-in. It is a team in the company, like a department. I want Zawadi and Imani on the Studio team.';
    const r = said(await svc.respondInner(ORG, LERATO.id, message));
    console.log(`LERATO CORRECTS IT AND READS\n${r}`);
    expect(r).toBe('Zawadi Njeri and Imani Wekesa will be on the Studio team. Shall I do this? Nothing changes until you say yes.');
    expect(draft.state).toBe('DROPPED');
    expect(proposals.map((p) => p.kind)).toEqual(['role_map_confirm']);
  });

  it('"Make two teams: Studio and Sales", with nobody named, asks who is on them and saves nothing', async () => {
    const { svc, proposals } = anAssistant({ teams: [{ team: 'Studio', people: [] }, { team: 'Sales', people: [] }] });
    const back = said(await svc.theRoleMapSaid(ORG, 'lerato', 'u-lerato', 'Make two teams: Studio and Sales.'));
    expect(back).toBe('A team shows under People once somebody is on it, so tell me who is on Studio and Sales.');
    expect(back).not.toMatch(/I cannot answer that one yet/);
    expect(proposals).toHaveLength(0);
  });

  it('a member is told only an admin does this, and nothing is kept', async () => {
    const { svc, proposals } = anAssistant({ teams: [{ team: 'Studio', people: ['Zawadi'] }] }, 'MEMBER');
    expect(said(await svc.theRoleMapSaid(ORG, 'lerato', 'u-lerato', 'Put Zawadi in Studio.'))).toBe('Only an admin can set teams, a team’s budget, who looks after finance or HR, the time zone or add somebody senior here, so I have not changed anything. Ask one of your admins to tell me.');
    expect(proposals).toHaveLength(0);
  });

  it('the reading and the check-in set-up are both told a team is never a check-in, and that a correction like hers says what she wants now', () => {
    expect(WHAT_THEY_MEAN_PART).toContain('A team or a department is part of the organisation, never a check-in.');
    expect(WHAT_THEY_MEAN_PART).toContain('No, Studio is not a check-in. It is a team.');
    expect(CHECK_IN_SETUP_PROMPT).toContain('a team is never a check-in');
  });
});

describe('the time zone, said in Ask (D-020)', () => {
  it('"set our time zone to Nairobi" is said back as Africa/Nairobi, and set on her yes', async () => {
    const { svc, users, proposals } = anAssistant({ timeZone: 'Nairobi' });
    const back = said(await svc.theRoleMapSaid(ORG, 'lerato', 'u-lerato', 'We work on Nairobi time. Please set our time zone to Nairobi.'));
    expect(back).toBe('Your organisation’s days will run on Africa/Nairobi time, so check-ins open, and reports and boards are dated, in it. Shall I do this? Nothing changes until you say yes.');
    const done = said(await svc.resolveParkedRoleMap(ORG, LERATO.id, 'lerato', proposals[0], 'yes'));
    expect(users.setTheTimeZone).toHaveBeenCalledWith(ORG, 'Africa/Nairobi');
    expect(done).toBe('Your organisation’s days run on Africa/Nairobi time. Check-ins open, and reports and boards are dated, in it.');
  });
});

describe('a senior person who never signs in, said in Ask (D-019)', () => {
  const MESSAGE = 'Please add our chair, Margaret Wairimu, margaret@tausipottery.test, +254722500150. She will never sign in. Introduce her by email and on WhatsApp.';
  it('is said back with how she will be introduced, and on the yes is added by the one path, POST /executives, with her introductions approved', async () => {
    const { svc, executive, proposals } = anAssistant({ seniorPerson: { firstName: 'Margaret', lastName: 'Wairimu', email: 'margaret@tausipottery.test', whatsapp: '+254722500150', role: 'chair' } });
    const back = said(await svc.theRoleMapSaid(ORG, 'lerato', 'u-lerato', MESSAGE));
    console.log(`LERATO ASKS FOR HER CHAIR AND READS\n${back}`);
    expect(back).toBe('I will add Margaret Wairimu, your chair, as somebody who does not sign in, and introduce Margaret by email at margaret@tausipottery.test and on WhatsApp at +254722500150. When Margaret writes from that address or that number, I will know who it is. Shall I do this? Nothing changes until you say yes.');
    expect(executive.add).not.toHaveBeenCalled();
    const done = said(await svc.resolveParkedRoleMap(ORG, LERATO.id, 'lerato', proposals[0], 'yes'));
    console.log(`SHE SAYS "yes" AND READS\n${done}`);
    expect(executive.add).toHaveBeenCalledWith(expect.objectContaining({ organizationId: ORG, byUserId: 'u-lerato', firstName: 'Margaret', lastName: 'Wairimu', email: 'margaret@tausipottery.test', whatsappNumber: '+254722500150', role: 'chair', permissions: { messaging: true } }));
    /* D-025: what the admin called her is passed as what she is, and nothing she did not ask for (no year-end work) is asked for. */
    expect((executive.add.mock.calls[0] as any[])[0]).not.toHaveProperty('yearEndWork');
    expect(done).toContain('I have added Margaret.');
  });

  /* Retest 30, D-17-R30-01: "Hon. Rose Chepkemoi is already one of our principals ... set those up for her" had no address, so the reading was dropped and Janet read "I cannot answer that one yet". */
  it('the standing work for a principal already here is set up at the address her setup holds, and only for a principal', async () => {
    const reading = { seniorPerson: { firstName: 'Imani', lastName: 'Wekesa', role: 'principal', yearEndWork: true, yearEndFor: 2026 } };
    const words = 'Imani Wekesa is already one of our principals. Please set up her 2026 year-end summary and a register of every 2026 matter still open.';
    const { svc, executive, proposals } = anAssistant(reading);
    svc.prisma.principalSetup = { findFirst: jest.fn(async () => ({ email: 'imani@tausipottery.test', whatsappNumber: null })) };
    const back = said(await svc.theRoleMapSaid(ORG, 'lerato', 'u-lerato', words));
    console.log(`LERATO SETS UP IMANI'S WORK AND READS\n${back}`);
    expect(back).toBe('I will start Imani’s 2026 year-end report and the register of outstanding matters. Shall I do this? Nothing changes until you say yes.');
    await svc.resolveParkedRoleMap(ORG, LERATO.id, 'lerato', proposals[0], 'yes');
    expect(executive.add).toHaveBeenCalledWith(expect.objectContaining({ firstName: 'Imani', email: 'imani@tausipottery.test', yearEndWork: true, yearEndFor: 2026 }));
    /* Somebody here who is no principal is not made one by name. */
    const member = anAssistant(reading);
    member.svc.prisma.principalSetup = { findFirst: jest.fn(async () => null) };
    expect(await member.svc.theArrangementSaidHere(ORG, 'lerato', 'u-lerato', words, HERE)).toBeNull();
  });

  it('an address or a number she did not type is never kept', () => {
    const a = theArrangementChecked({ seniorPerson: { firstName: 'Margaret', lastName: 'Wairimu', email: 'margaret@tausipottery.test', whatsapp: '+254700000000' } }, MESSAGE, HERE)!;
    expect(a.seniorPerson).toEqual({ firstName: 'Margaret', lastName: 'Wairimu', email: 'margaret@tausipottery.test', whatsapp: null, role: null });
    expect(theArrangementChecked({ seniorPerson: { firstName: 'Margaret', email: 'made.up@tausipottery.test' } }, MESSAGE, HERE)).toBeNull();
  });

  /* D-17-R3-01: Janet said her new principal "wants the quarterly water points report"; who and the delegate were kept, what he wants was not. */
  it('what the senior person wants is said back and kept as the starting brief', () => {
    const a = theArrangementChecked({ seniorPerson: { firstName: 'Margaret', lastName: 'Wairimu', email: 'margaret@tausipottery.test', role: 'chair', brief: 'the quarterly water points report.' } }, MESSAGE, HERE)!;
    expect(a.seniorPerson!.brief).toBe('the quarterly water points report');
    const said = theArrangementSaidBack(a, HERE);
    console.log(`JANET READS\n${said}`);
    expect(said).toContain('I will keep that Margaret wants the quarterly water points report.');
  });

  it('"I" and "me" are whoever is writing, for a duty, a team and a reporting line', () => {
    const me = HERE.find((p) => p.firstName !== 'Zawadi')!;
    const a = theArrangementChecked({ duties: [{ duty: 'finance', person: 'Zawadi Njeri' }, { duty: 'hr', person: 'I' }], teams: [{ team: 'Studio', people: ['me'] }] }, 'Zawadi Njeri looks after finance and I look after HR. Put me in Studio.', HERE, me.userId)!;
    expect(a.nobodyHere).toEqual([]);
    expect(theArrangementSaidBack(a, HERE)).toContain(`${me.name} will look after HR.`);
    expect(theArrangementSaidBack(a, HERE)).toContain(`${me.name} will be on the Studio team.`);
    const zawadi = HERE.find((p) => p.firstName === 'Zawadi')!.userId;
    expect(reportingLinesIn('Zawadi reports to me', HERE, me.userId)).toEqual([{ userId: zawadi, toUserId: me.userId }]);
    expect(reportingLinesIn('My manager is Zawadi', HERE, me.userId)).toEqual([{ userId: me.userId, toUserId: zawadi }]);
  });

  it('a name on a team who is nobody here is said, never guessed', () => {
    const a = theArrangementChecked({ teams: [{ team: 'Studio', people: ['Zawadi', 'Wanjala'] }] }, 'Put Zawadi and Wanjala in Studio', HERE)!;
    expect(theArrangementSaidBack(a, HERE)).toBe('Zawadi Njeri will be on the Studio team. I could not find Wanjala among your people, so I have left that name out. Shall I do this? Nothing changes until you say yes.');
  });
});
