import { AuthService } from './auth.service';
import { mayOpen } from '../grounds/who-may-open-a-check-in';

/**
 * THE SESSION SAYS WHETHER A CHECK-IN THIS PERSON OPENS WAITS FOR AN ADMIN (20-day run, day 01, D-022, a release blocker).
 *
 * Chausiku, a member of Tausi Pottery where anybody may open a check-in and an admin approves it, was told "1 person gets an invitation
 * now" and nothing went. The set-up reads `checkInsWaitForAnAdmin` from the session, and it must be the same answer the save asks
 * (mayOpen), for every role and both settings, so the screen can never promise what the save will not do. And whether the name was
 * made up is served from the record alone (D-008).
 */
async function theSessionOf(role: string, whoMayOpenCheckIns: string, checkInsNeedApproval: boolean, nameMadeUp = false) {
  const svc = Object.create(AuthService.prototype) as any;
  svc.generateToken = () => 'tok';
  /* Updated 15 December 2026 (D-082, group C second review): the role that decides is the membership's here, read by the session itself. */
  svc.prisma = { organizationMembership: { count: async () => 0, findUnique: async () => ({ role }) } };
  return (await svc.buildAuthResponse({
    id: 'u-chausiku', email: 'chausiku@tausipottery.test', firstName: 'Chausiku', lastName: 'Mrema',
    role, organizationId: 'o-tausi', isPlatformAdmin: false, passwordHash: 'x',
    organization: {
      id: 'o-tausi', name: 'Tausi Pottery', nameMadeUp, slug: 'tausi-pottery', careFeeStatus: 'NONE', email: 'lerato@tausipottery.test', companyStage: null,
      subscriptionPlan: 'STARTER', whoMayOpenCheckIns, checkInsNeedApproval,
    },
  })).user;
}

describe('whether a check-in this person opens waits for an admin', () => {
  it('Chausiku, a member where anybody may open one and an admin approves it, is told it waits', async () => {
    const chausiku = await theSessionOf('MEMBER', 'EVERYONE', true);
    expect(chausiku.mayOpenCheckIns).toBe(true);
    expect(chausiku.checkInsWaitForAnAdmin).toBe(true);
  });

  it('is the same answer the save asks, for every role and every setting', async () => {
    for (const role of ['ADMIN', 'LEAD', 'MEMBER', 'GUEST']) {
      for (const who of ['EVERYONE', 'NAMED_LEADS']) {
        for (const needs of [true, false]) {
          const said = await theSessionOf(role, who, needs);
          const rule = mayOpen({ role }, { whoMayOpen: who as any, needsApproval: needs });
          expect([role, who, needs, said.checkInsWaitForAnAdmin]).toEqual([role, who, needs, rule.may ? rule.waits : false]);
        }
      }
    }
  });

  it('an admin never waits', async () => {
    expect((await theSessionOf('ADMIN', 'EVERYONE', true)).checkInsWaitForAnAdmin).toBe(false);
  });
});

describe('whether the organisation\'s name was made up', () => {
  it('is the record\'s fact, whatever the letters of the address', async () => {
    expect((await theSessionOf('ADMIN', 'EVERYONE', true, false)).organizationNameMadeUp).toBe(false);
    expect((await theSessionOf('ADMIN', 'EVERYONE', true, true)).organizationNameMadeUp).toBe(true);
  });
});
