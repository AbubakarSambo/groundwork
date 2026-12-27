import { UsersService, whereTheyGotTo } from './users.service';

/**
 * THE PEOPLE LIST READS WHO IS IN A CHECK-IN THE WAY THE CHECK-IN DOES (the 21 December demo run, F1.6).
 *
 * Halden's People list read Tunde and Ngozi "Invited, not opened" while the lead still held their invitations (their check-in said
 * "Not invited yet"), and Abubakar "Checking in" on two check-ins he had handed over (his place there has `leftAt`). The list now reads
 * the same rows with the same rule: a place that ended is not a place, joining is the check-in's own rule, and an invitation is one
 * only where `invitedAt` says it went. Checked for members with an account and for people invited by address with none.
 */
type Row = {
  id: string; userId: string | null; email: string; partyType: string; createdAt: Date; invitedAt: Date | null; leftAt: Date | null;
  awaitingSeat: boolean; acceptedAt: Date | null; cameThroughTheLink: boolean; nameGiven?: string | null; answered?: boolean;
  ground: { id: string; label: string; status: string; overWhatsApp: boolean };
};

const FEDERAL = { id: 'g-federal', label: 'Federal requests', status: 'ACTIVE', overWhatsApp: true };
const ASSEMBLY = { id: 'g-assembly', label: 'National Assembly', status: 'ACTIVE', overWhatsApp: true };
const at = new Date('2027-01-04T09:00:00Z');

function matches(r: Row, where: any): boolean {
  if (!where) return true;
  if (where.id?.in && !where.id.in.includes(r.id)) return false;
  if ('leftAt' in where && where.leftAt === null && r.leftAt !== null) return false;
  if (where.userId?.in && !where.userId.in.includes(r.userId)) return false;
  if ('userId' in where && where.userId === null && r.userId !== null) return false;
  if (where.email?.in && !where.email.in.includes(r.email)) return false;
  if (where.awaitingSeat === true && !r.awaitingSeat) return false;
  if (where.partyType?.not && r.partyType === where.partyType.not) return false;
  if (where.OR && !where.OR.some((o: any) => matches(r, o))) return false;
  return true;
}

function aService(members: any[], rows: Row[]) {
  const prisma: any = {
    organizationMembership: { findMany: jest.fn(async () => members), count: jest.fn(async () => members.length) },
    groundParticipant: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => matches(r, where)).map((r) => ({
        ...r,
        /* The People list asks for answered sessions; the joined rule asks for any session opened. Neither row here has one unless answered. */
        checkIns: r.answered ? [{ id: `ci-${r.id}`, status: 'COMPLETED', startedAt: at, turns: [{ id: 't' }] }] : [],
      }))),
    },
    membershipRequest: { findMany: jest.fn(async () => []) },
    user: { findMany: jest.fn(async () => []) },
    ground: { findMany: jest.fn(async () => [{ id: FEDERAL.id }, { id: ASSEMBLY.id }]) },
  };
  return new UsersService(prisma, {} as any, {} as any, {} as any, { emit: () => undefined } as any);
}

const member = (id: string, email: string, firstName: string, isEmailVerified: boolean) => ({
  role: 'MEMBER', heldForASeat: false,
  user: { id, email, firstName, lastName: 'Halden', isActive: true, isEmailVerified, createdAt: new Date('2027-01-01'), phoneNumber: null },
});
const row = (id: string, over: Partial<Row>): Row => ({
  id, userId: null, email: '', partyType: 'PARTICIPANT', createdAt: at, invitedAt: null, leftAt: null, awaitingSeat: false,
  acceptedAt: null, cameThroughTheLink: false, ground: FEDERAL, ...over,
});

describe('the People list reads the check-in\'s membership rule', () => {
  const TUNDE = member('tunde', 'tunde@halden.test', 'Tunde', false);
  const NGOZI = member('ngozi', 'ngozi@halden.test', 'Ngozi', false);
  const ABUBAKAR = member('abubakar', 'abubakar@halden.test', 'Abubakar', true);
  const AMINA = member('amina', 'amina@halden.test', 'Amina', true);

  it('says an invitation the lead still holds is not sent, and one that went is', async () => {
    const service = aService([TUNDE, NGOZI], [
      /* Held by the lead: an account made at set-up, no invitation yet. */
      row('p-tunde', { userId: 'tunde', email: 'tunde@halden.test' }),
      /* Sent, never opened. */
      row('p-ngozi', { userId: 'ngozi', email: 'ngozi@halden.test', invitedAt: at, ground: ASSEMBLY }),
    ]);
    const r: any = await service.findAll('halden', { page: 1, limit: 20 } as any, 'patience');
    const tunde = r.data.find((m: any) => m.id === 'tunde');
    const ngozi = r.data.find((m: any) => m.id === 'ngozi');
    expect(tunde.state).toBe('not invited');
    expect(tunde.checkInsNotOpened).toBe(0);
    expect(ngozi.state).toBe('invited');
    expect(ngozi.checkInsNotOpened).toBe(1);
  });

  it('leaves out a place somebody left, so a hand-over takes them off both check-ins', async () => {
    const service = aService([ABUBAKAR], [
      row('p-ab-1', { userId: 'abubakar', email: 'abubakar@halden.test', acceptedAt: at, invitedAt: at, answered: true, leftAt: at }),
      row('p-ab-2', { userId: 'abubakar', email: 'abubakar@halden.test', acceptedAt: at, invitedAt: at, answered: true, leftAt: at, ground: ASSEMBLY }),
    ]);
    const r: any = await service.findAll('halden', { page: 1, limit: 20 } as any, 'patience');
    const ab = r.data.find((m: any) => m.id === 'abubakar');
    expect(ab.checkInsOn).toBe(0);
    expect(ab.checkIns).toEqual([]);
    expect(ab.state).toBe('signed in');
    expect(ab.whatsappCheckInSays ?? '').not.toMatch(/Federal requests|National Assembly/);
    expect(ab.whatsappCheckInSays).toBe('Not in a check-in yet, so WhatsApp asks nothing.');
  });

  /* Recording 17, F1.6: Fatima runs both check-ins and answers neither, and her row said she "Can check in on WhatsApp in Federal requests
     and National Assembly" under "Runs 2 check-ins". The WhatsApp line reads the same list: a check-in she runs asks her nothing. */
  it('names on the WhatsApp line only the check-ins somebody takes part in, never one they run', async () => {
    const FATIMA = member('fatima', 'fatima@halden.test', 'Fatima', true);
    const service = aService([FATIMA, NGOZI], [
      row('p-fatima-1', { userId: 'fatima', email: 'fatima@halden.test', partyType: 'INITIATOR', acceptedAt: at }),
      row('p-fatima-2', { userId: 'fatima', email: 'fatima@halden.test', partyType: 'INITIATOR', acceptedAt: at, ground: ASSEMBLY }),
      row('p-ngozi', { userId: 'ngozi', email: 'ngozi@halden.test', invitedAt: at, ground: ASSEMBLY }),
    ]);
    const r: any = await service.findAll('halden', { page: 1, limit: 20 } as any, 'patience');
    /* Changed in recording 19 (F1): the check-ins she runs are named, not "these check-ins". */
    console.log(`PATIENCE READS ON FATIMA'S ROW\n${r.data.find((m: any) => m.id === 'fatima').whatsappCheckInSays}`);
    expect(r.data.find((m: any) => m.id === 'fatima').whatsappCheckInSays).toMatch(/^Runs (Federal requests and National Assembly|National Assembly and Federal requests) but takes part in neither, so WhatsApp asks nothing\.$/);
    expect(r.data.find((m: any) => m.id === 'ngozi').whatsappCheckInSays).not.toMatch(/asks them nothing/);
  });

  it('counts somebody who joined and answered as checking in, whether or not their email was confirmed', async () => {
    const service = aService([AMINA], [row('p-amina', { userId: 'amina', email: 'amina@halden.test', invitedAt: at, acceptedAt: at, answered: true })]);
    const r: any = await service.findAll('halden', { page: 1, limit: 20 } as any, 'patience');
    expect(r.data.find((m: any) => m.id === 'amina').state).toBe('checked in');
  });

  it('reads the same for somebody invited by address with no account yet', async () => {
    const service = aService([], [
      row('p-held', { email: 'held@halden.test', nameGiven: 'Comfort Halden' }),
      row('p-sent', { email: 'sent@halden.test', nameGiven: 'Bisi Halden', invitedAt: at }),
      row('p-gone', { email: 'gone@halden.test', nameGiven: 'Gone Halden', invitedAt: at, leftAt: at }),
    ]);
    const r: any = await service.findAll('halden', { page: 1, limit: 20 } as any, 'patience');
    expect(r.data.find((m: any) => m.email === 'held@halden.test').state).toBe('not invited');
    expect(r.data.find((m: any) => m.email === 'sent@halden.test').state).toBe('invited');
    expect(r.data.find((m: any) => m.email === 'gone@halden.test')).toBeUndefined();
  });
});

describe('whereTheyGotTo', () => {
  it('reads the rows first, and the account only for somebody on no check-in', () => {
    expect(whereTheyGotTo({ isEmailVerified: false }, 0, 0, 0, false)).toBe('invited');
    expect(whereTheyGotTo({ isEmailVerified: true }, 0, 0, 0, false)).toBe('signed in');
    expect(whereTheyGotTo({ isEmailVerified: false }, 2, 0, 2, false)).toBe('not invited');
    expect(whereTheyGotTo({ isEmailVerified: false }, 2, 1, 1, false)).toBe('invited');
    expect(whereTheyGotTo({ isEmailVerified: true }, 2, 1, 0, false)).toBe('signed in');
    expect(whereTheyGotTo({ isEmailVerified: false }, 1, 0, 0, true)).toBe('checked in');
  });
});
