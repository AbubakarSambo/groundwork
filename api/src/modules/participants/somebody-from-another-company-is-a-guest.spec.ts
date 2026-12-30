import { theirPlaceHereOnceAdded } from './a-guest-is-a-guest-from-the-moment-they-are-added';
import { anAddressFromAnotherCompany, whoIsFromAnotherCompany } from './somebody-from-another-company';
import { mayOpen, GUESTS_DO_NOT_OPEN } from '../grounds/who-may-open-a-check-in';
import { theRolesTheyMayGive, HOW_A_NEW_ORG_ADDS_PEOPLE } from '../users/the-role-an-invitation-gives';
import { yourTeamPersonByPerson, theLeadActsOnAPerson } from '../board/your-team-person-by-person';

/**
 * D-037 AND D-040 (20-day run, day 01): SOMEBODY FROM ANOTHER COMPANY IS A GUEST, AND NEVER THE LEAD'S TEAM.
 *
 * Lerato (lerato@tausipottery.test) added Joseph Mrema of Mlima Clay (joseph@claysupply.test), new to Groundwork, to "Glaze orders". He
 * became a member: "Takes part", "Start a check-in", /start open, People's "Invite a colleague", the Desk. On the clay supply agreement he
 * was under "Your team, person by person" with "Praise Joseph" and "Start a plan". The manual (01.06, 01.08): a guest takes part in that one
 * check-in and cannot open check-ins or invite; the other side of an agreement is not the lead's team. The whole pattern, as each place
 * reads the role.
 */
const TAUSI = { id: 'tausi', email: 'lerato@tausipottery.test', joinDomain: null };

function aDb(listed: string[] = []) {
  const users: any[] = [{ id: 'u-lerato', email: 'lerato@tausipottery.test', organizationId: 'tausi', isActive: true, deletedAt: null, firstName: 'Lerato', lastName: 'Moyo' }];
  const memberships: any[] = [{ id: 'm0', userId: 'u-lerato', organizationId: 'tausi', role: 'ADMIN', heldForASeat: false }];
  const key = (w: any) => w.userId_organizationId ?? w.organizationId_userId;
  const db: any = {
    users, memberships,
    /* The organisation's lock a placement takes (theirPlaceHereOnceAdded): nothing to wait for here. */
    $executeRaw: async () => 1,
    groundParticipant: { updateMany: async () => ({ count: 0 }) },
    organization: { findUnique: async ({ where }: any) => (where.id === 'tausi' ? TAUSI : null) },
    person: { findFirst: async ({ where }: any) => (listed.includes(String(where.email?.equals ?? '').toLowerCase()) ? { id: 'p1' } : null), create: async () => ({}), update: async () => ({}), findMany: async () => [] },
    user: {
      findUnique: async ({ where }: any) => users.find((u) => (where.email ? u.email === where.email : u.id === where.id)) ?? null,
      findMany: async ({ where }: any) => users.filter((u) => (where.email?.in ?? []).includes(u.email)),
      /* Updated 15 December 2026 (group C third review): a place nested in the create is made with the person, as the database makes it. */
      create: async ({ data }: any) => {
        const { memberships: nested, ...rest } = data;
        const u = { id: `u-${data.email.split('@')[0]}`, isActive: true, deletedAt: null, ...rest };
        users.push(u);
        if (nested?.create) memberships.push({ id: `m${memberships.length + 1}`, heldForASeat: false, userId: u.id, ...nested.create });
        return u;
      },
    },
    organizationMembership: {
      findUnique: async ({ where }: any) => memberships.find((m) => m.userId === key(where).userId && m.organizationId === key(where).organizationId) ?? null,
      findMany: async ({ where }: any) => memberships.filter((m) => m.organizationId === where.organizationId && (!where.role || m.role === where.role) && (!where.userId?.in || where.userId.in.includes(m.userId))),
      upsert: async ({ where, create, update }: any) => {
        const m = memberships.find((x) => x.userId === key(where).userId && x.organizationId === key(where).organizationId);
        if (m) { Object.assign(m, update); return m; }
        const n = { id: `m${memberships.length + 1}`, heldForASeat: false, ...create }; memberships.push(n); return n;
      },
      updateMany: async () => ({ count: 0 }),
    },
    membershipRequest: { upsert: async ({ create }: any) => create, updateMany: async () => ({ count: 0 }) },
  };
  return db;
}

describe('who is from another company', () => {
  it('an address at another company\'s domain is; this organisation\'s own domain, a public mail address, or somebody on its list is not', () => {
    expect(anAddressFromAnotherCompany(TAUSI, 'joseph@claysupply.test', false)).toBe(true);
    expect(anAddressFromAnotherCompany(TAUSI, 'baraka@tausipottery.test', false)).toBe(false);
    expect(anAddressFromAnotherCompany(TAUSI, 'pendo.mushi@gmail.com', false)).toBe(false);
    expect(anAddressFromAnotherCompany(TAUSI, 'imani@studio-imani.test', true)).toBe(false);
    /* An organisation founded with a public address has no domain of its own, so nobody is called an outsider by address. */
    expect(anAddressFromAnotherCompany({ email: 'founder@gmail.com', joinDomain: null }, 'joseph@claysupply.test', false)).toBe(false);
  });
});

describe('Joseph, from Mlima Clay, added by Lerato to one check-in', () => {
  it('is a guest from the moment he is added, and the guest is what every check reads', async () => {
    const db = aDb();
    await theirPlaceHereOnceAdded(db, 'tausi', 'joseph@claysupply.test', { name: 'Joseph Mrema', byAnAdmin: true, addedBy: 'u-lerato', groundId: 'g-glaze' });
    const joseph = db.users.find((u: any) => u.email === 'joseph@claysupply.test');
    expect(joseph.role).toBe('GUEST');
    const here = db.memberships.find((m: any) => m.userId === joseph.id && m.organizationId === 'tausi');
    expect(here.role).toBe('GUEST');
    /* He cannot open a check-in, whatever the organisation's setting, and is told so in a sentence. */
    expect(mayOpen({ role: here.role }, { whoMayOpen: 'EVERYONE', needsApproval: false })).toEqual({ may: false, because: GUESTS_DO_NOT_OPEN });
    /* He cannot invite anybody, even where anyone may add people. */
    expect(theRolesTheyMayGive(here.role, HOW_A_NEW_ORG_ADDS_PEOPLE)).toEqual([]);
  });

  it('Baraka, on Tausi Pottery\'s own address, and Pendo, on Gmail, take part as Tausi Pottery\'s own people', async () => {
    const db = aDb();
    await theirPlaceHereOnceAdded(db, 'tausi', 'baraka@tausipottery.test', { name: 'Baraka Ouma', byAnAdmin: true, addedBy: 'u-lerato', groundId: 'g-glaze' });
    await theirPlaceHereOnceAdded(db, 'tausi', 'pendo.mushi@gmail.com', { name: 'Pendo Mushi', byAnAdmin: true, addedBy: 'u-lerato', groundId: 'g-glaze' });
    expect(db.memberships.filter((m: any) => m.organizationId === 'tausi' && m.userId !== 'u-lerato').map((m: any) => m.role)).toEqual(['MEMBER', 'MEMBER']);
  });
});

/*
 * D-01-R7-01 (20-day run, retest 7): Kevin set up a contract by Ask with "Neema Wambui from Maji Bora Water Ltd". The set-up had written her
 * onto Kodi Labs' list of people before his yes, so the list made her "one of ours" and she was placed as a MEMBER, reading all thirteen staff,
 * the strategy and "Invite a colleague". Nobody is written before the yes now, and the company the person adding her named is the record.
 */
describe('Neema, named by Kevin as from Maji Bora Water Ltd', () => {
  it('is a guest, so she cannot open a check-in or invite anybody', async () => {
    const db = aDb();
    await theirPlaceHereOnceAdded(db, 'tausi', 'neema.wambui@majibora.test', { name: 'Neema Wambui', byAnAdmin: false, addedBy: 'u-lerato', groundId: 'g-water', from: 'Maji Bora Water Ltd' });
    const here = db.memberships.find((m: any) => m.organizationId === 'tausi' && m.userId === 'u-neema.wambui');
    expect(here.role).toBe('GUEST');
    expect(mayOpen({ role: here.role }, { whoMayOpen: 'EVERYONE', needsApproval: false })).toEqual({ may: false, because: GUESTS_DO_NOT_OPEN });
    expect(theRolesTheyMayGive(here.role, HOW_A_NEW_ORG_ADDS_PEOPLE)).toEqual([]);
  });

  it('is a guest on a public mail address too, because Kevin said whom she works for', async () => {
    const db = aDb();
    await theirPlaceHereOnceAdded(db, 'tausi', 'neema.wambui@gmail.com', { name: 'Neema Wambui', byAnAdmin: true, addedBy: 'u-lerato', groundId: 'g-water', from: 'Maji Bora Water Ltd' });
    expect(db.memberships.find((m: any) => m.userId === 'u-neema.wambui').role).toBe('GUEST');
    const out = await whoIsFromAnotherCompany(aDb(), 'tausi', [{ id: 'p-neema', userId: null, email: 'someone.new@gmail.com', organisationGiven: 'Maji Bora Water Ltd' }]);
    expect([...out]).toEqual(['p-neema']);
  });
});

/* the 19 December demo recording, Flow 5: Groundwork's own setup team made the office, so it was founded with a staff address, and every officer was a guest. */
describe('an office Groundwork\'s own staff set up for a customer', () => {
  const OFFICE = { id: 'office', email: 'abubakar@setup.groundwork.test', joinDomain: null };
  const STAFF = { id: 'staff', email: 'staff@setup.groundwork.test', isInternal: true };
  const anOffice = (staff: any[] = [STAFF]) => {
    const db = aDb();
    db.organization = {
      findUnique: async ({ where }: any) => (where.id === 'office' ? OFFICE : null),
      findFirst: async ({ where }: any) => staff.find((o) => o.id !== where.id.not && o.isInternal === where.isInternal && o.email.endsWith(where.email.endsWith)) ?? null,
    };
    return db;
  };

  it('takes the office\'s own officers as its people, because a staff address says nothing about whose office it is', async () => {
    const db = anOffice();
    await theirPlaceHereOnceAdded(db, 'office', 'tunde@office.test', { name: 'Tunde Federal', byAnAdmin: true, addedBy: 'u-lerato', groundId: 'g-federal' });
    expect(db.memberships.find((m: any) => m.organizationId === 'office').role).toBe('MEMBER');
  });

  it('while an office founded with its own address still takes somebody from another company for a guest', async () => {
    const db = anOffice([]);
    await theirPlaceHereOnceAdded(db, 'office', 'tunde@office.test', { name: 'Tunde Federal', byAnAdmin: true, addedBy: 'u-lerato', groundId: 'g-federal' });
    expect(db.memberships.find((m: any) => m.organizationId === 'office').role).toBe('GUEST');
  });
});

describe('the other side of an agreement on the lead\'s board', () => {
  function aGround(db: any) {
    db.ground = {
      findUnique: async () => ({
        id: 'g-clay', label: 'Clay supply agreement', initiatorId: 'u-lerato', organizationId: 'tausi', createdByUserId: 'u-lerato', approvedById: null,
        participants: [
          { id: 'p-lerato', userId: 'u-lerato', partyType: 'INITIATOR', nameGiven: null, managingOnly: false, leftAt: null, user: { firstName: 'Lerato', lastName: 'Moyo' } },
          { id: 'p-joseph', userId: null, email: 'joseph@claysupply.test', partyType: 'PARTICIPANT', nameGiven: 'Joseph Mrema', managingOnly: false, leftAt: null, user: null },
          { id: 'p-baraka', userId: 'u-baraka', email: 'baraka@tausipottery.test', partyType: 'PARTICIPANT', nameGiven: null, managingOnly: false, leftAt: null, user: { firstName: 'Baraka', lastName: 'Ouma', jobTitle: null } },
        ],
      }),
    };
    db.memberships.push({ id: 'mb', userId: 'u-baraka', organizationId: 'tausi', role: 'MEMBER' });
    db.workItem = { findMany: async () => [], findFirst: async () => null };
    db.personLeadAction = { findMany: async () => [], create: async () => ({}) };
    db.organization.findFirst = async () => null;
    return db;
  }

  it('Joseph is not under "Your team, person by person", so nobody is offered "Praise Joseph" or "Start a plan"', async () => {
    const db = aGround(aDb());
    const served = await yourTeamPersonByPerson(db, { groundId: 'g-clay', leadUserId: 'u-lerato', board: {}, kind: 'general' as any });
    expect(served?.people.map((p) => p.name)).toEqual(['Baraka Ouma']);
    expect(JSON.stringify(served)).not.toMatch(/Joseph/);
  });

  it('the server refuses praise or a plan for Joseph, so it is never only hidden on screen', async () => {
    const db = aGround(aDb());
    await expect(theLeadActsOnAPerson(db, { updateWorkItem: async () => ({}) }, 'g-clay', 'p-joseph', 'u-lerato', { kind: 'praise', text: 'Good work.' }))
      .rejects.toThrow('That person is not on your team in this check-in.');
  });

  /* 20-day run, retest 2 (D-040 reopened): Joseph Mrema of Mlima Devices was added by Wanjiru and invited, and before he first signed in he
     was on her team with "Praise Joseph", and a praise was saved. His sign-in was made, as a guest, the moment he was added, with a line on
     the organisation's list of people; the check-in held only his address until he signed in, and the address test read that line as one of
     theirs. His sign-in, found by his address, decides now. */
  it('Joseph, added and invited but not yet signed in, is not on the team, and praise for him is refused', async () => {
    const listed: string[] = [];
    const db = aGround(aDb(listed));
    await theirPlaceHereOnceAdded(db, 'tausi', 'joseph@claysupply.test', { name: 'Joseph Mrema', byAnAdmin: true, addedBy: 'u-lerato', groundId: 'g-clay' });
    /* The line his sign-in gets on the organisation's list of people, made with it. */
    listed.push('joseph@claysupply.test');
    const served = await yourTeamPersonByPerson(db, { groundId: 'g-clay', leadUserId: 'u-lerato', board: {}, kind: 'general' as any });
    expect(served?.people.map((p) => p.name)).toEqual(['Baraka Ouma']);
    expect(JSON.stringify(served)).not.toMatch(/Joseph/);
    await expect(theLeadActsOnAPerson(db, { updateWorkItem: async () => ({}) }, 'g-clay', 'p-joseph', 'u-lerato', { kind: 'praise', text: 'Thank you for the quick answers on the price.' }))
      .rejects.toThrow('That person is not on your team in this check-in.');
  });

  it('somebody on the organisation\'s own list, with a sign-in here as one of its people, stays on the team before they sign in', async () => {
    const db = aGround(aDb(['imani@studio-imani.test']));
    await theirPlaceHereOnceAdded(db, 'tausi', 'imani@studio-imani.test', { name: 'Imani Chepkemoi', byAnAdmin: true, addedBy: 'u-lerato', groundId: 'g-clay' });
    const out = await whoIsFromAnotherCompany(db, 'tausi', [{ id: 'p-imani', userId: null, email: 'imani@studio-imani.test' }]);
    expect([...out]).toEqual([]);
  });

  it('who is from another company is read from the guest role once he has signed in, and from his address before', async () => {
    const db = aDb();
    db.memberships.push({ id: 'mj', userId: 'u-joseph', organizationId: 'tausi', role: 'GUEST' }, { id: 'mb', userId: 'u-baraka', organizationId: 'tausi', role: 'MEMBER' });
    const out = await whoIsFromAnotherCompany(db, 'tausi', [
      { id: 'p-joseph', userId: 'u-joseph' }, { id: 'p-baraka', userId: 'u-baraka' }, { id: 'p-mwajuma', userId: null, email: 'mwajuma@claysupply.test' }, { id: 'p-new', userId: null, email: 'new@tausipottery.test' },
    ]);
    expect([...out].sort()).toEqual(['p-joseph', 'p-mwajuma']);
  });
});
