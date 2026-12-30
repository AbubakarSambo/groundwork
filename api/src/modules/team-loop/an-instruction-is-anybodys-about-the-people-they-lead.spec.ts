import { hearAStandingInstruction, theTeamSheMayAsk } from './standing-instructions';

/**
 * AN INSTRUCTION IS ANYBODY'S TO GIVE ABOUT THE PEOPLE THEY LEAD (Halden quarter test, round 2, change A; Hafsah, 30 November 2026).
 *
 * Ebele runs the Federal Government liaison check-in, and Musa is in it. Nobody set her up as a senior person, so her "Tell Musa to get
 * Ngozi's MD involved" was answered and nothing was sent. Now the instruction is said back to her with who will be written to, and nothing goes
 * until her yes, as it does for a senior person an admin set up. Read as Ebele reads it.
 */
function ebelesOffice() {
  const jobs: any[] = [];
  const prisma: any = {
    principalSetup: { findMany: async () => [], findFirst: async () => null },
    user: { findUnique: async ({ where }: any) => (where.id === 'u-ebele' ? { firstName: 'Ebele', lastName: 'Tamuno', email: 'ebele@halden-abuja.test' } : null), findFirst: async ({ where }: any) => (where.id === 'u-musa' ? { id: 'u-musa', email: 'musa@halden-abuja.test', firstName: 'Musa', lastName: 'Bello' } : null) },
    outreachContact: { findMany: async () => [] },
    ground: { findMany: async ({ where }: any) => (where.initiatorId === 'u-ebele' ? [{ organizationId: 'org-1', participants: [{ id: 'gp-musa', userId: 'u-musa', email: 'musa@halden-abuja.test' }] }] : []) },
    /* Read through the one record of who a person is (people/who-this-is.ts): Musa's roster row, by the address he is on the check-in with. */
    person: {
      findMany: async ({ where }: any) => (String(where.email?.equals).toLowerCase() === 'musa@halden-abuja.test' ? [{ id: 'p-musa', externalId: 'x-musa', linkedUserId: 'u-musa', givenName: 'Musa', displayName: 'Musa Bello', email: 'musa@halden-abuja.test', phone: '+2347000100003' }] : []),
      findFirst: async () => null,
    },
    persistentJob: {
      findMany: async () => jobs,
      create: async ({ data }: any) => { const r = { id: `pj${jobs.length + 1}`, createdAt: new Date(), ...data }; jobs.push(r); return r; },
      update: async ({ where, data }: any) => Object.assign(jobs.find((j) => j.id === where.id), data),
    },
    commitment: { findMany: async () => [] },
  };
  const mind: any = { readAnInstruction: async () => ({ kind: 'handle_with_team', matter: "getting Ngozi's MD involved", who: ['Musa'], reportWeekday: null, today: false }) };
  return { prisma, mind, jobs };
}

describe('Ebele, who runs a check-in and was never set up as a senior person', () => {
  it('her team is the people in the check-ins she runs', async () => {
    const { prisma } = ebelesOffice();
    expect((await theTeamSheMayAsk(prisma, 'u-ebele')).map((c) => ({ name: c.name, phone: c.phone, userId: c.userId }))).toEqual([{ name: 'Musa Bello', phone: '+2347000100003', userId: 'u-musa' }]);
  });

  it('"Tell Musa to get Ngozi\'s MD involved" is said back with who will be written to, and waits for her yes', async () => {
    const { prisma, mind, jobs } = ebelesOffice();
    const back = await hearAStandingInstruction(prisma, mind, { organizationId: 'org-1', userId: 'u-ebele', message: "Tell Musa to get Ngozi's MD involved.", now: new Date('2026-10-19T09:40:00Z') });
    console.log(`WHAT EBELE READS\n${back}`);
    expect(back).toMatch(/^Ebele, /);
    expect(back).toContain('Musa');
    expect(back).toMatch(/Shall I go ahead\?$/);
    expect(jobs.map((j) => j.state)).toEqual(['proposed']);
  });

  it('somebody who runs nothing and was not set up has nobody to write to, and is told so plainly', async () => {
    const { prisma, mind } = ebelesOffice();
    prisma.user.findUnique = async () => ({ firstName: 'Amal', lastName: 'Musa', email: 'amal@halden-abuja.test' });
    const back = await hearAStandingInstruction(prisma, mind, { organizationId: 'org-1', userId: 'u-amal', message: "Tell Musa to get Ngozi's MD involved.", now: new Date('2026-10-19T09:40:00Z') });
    expect(back).toBe('Amal, I would do that, but you have not given me anybody in your team to write to yet. Send me their names with a phone number or an email address, and I will introduce myself to them first.');
  });
});
