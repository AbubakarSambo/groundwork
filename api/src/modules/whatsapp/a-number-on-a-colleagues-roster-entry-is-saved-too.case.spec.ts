import { theLeadAddsAWhatsAppNumber, THE_NUMBER_IS_KEPT } from '../grounds/the-lead-adds-a-whatsapp-number';
import { formsOfTheSameNumber } from './a-number-whatsapp-can-reach';

/**
 * A NUMBER ON A COLLEAGUE'S ROSTER ENTRY IS SAVED TOO (Kestrel, 3 December 2026). This spec was "a number on a colleague's roster entry
 * is refused" (browser test, 21 October 2026): Grace kept "+254 712 345 678" for Sam, then typed "0712345678" for Lucy, and it was
 * refused, naming Sam. Hafsah, 3 December: "We should ask people; duplicate numbers should not create usage issues." Several people
 * share one phone at Kestrel, so the number is now saved for Lucy as well, Sam keeps it, and a message from that phone is asked who is
 * writing (a-phone-several-people-share.spec.ts).
 */
function aDatabase() {
  const users = [{ id: 'u-lucy', email: 'lucy@dropaccess.test', firstName: 'Lucy', lastName: 'Wanjiku', phoneNumber: '+254700500007' as string | null, deletedAt: null, organizationId: 'org-da' }];
  const people = [
    { id: 'person-sam', organizationId: 'org-da', linkedUserId: null, email: 'sam.1280@dropaccess.test', displayName: 'Sam Kamau', phone: '+254712345678' as string | null, active: true },
    { id: 'person-lucy', organizationId: 'org-da', linkedUserId: 'u-lucy', email: 'lucy@dropaccess.test', displayName: 'Lucy Wanjiku', phone: '+254700500007' as string | null, active: true },
  ];
  const isThem = (p: any, or: any[]) => or.some((o: any) => (o.linkedUserId && p.linkedUserId === o.linkedUserId) || (o.email && p.email?.toLowerCase() === String(o.email.equals ?? o.email).toLowerCase()));
  const prisma: any = {
    ground: { findFirst: async () => ({ id: 'g-sales', initiatorId: 'u-grace', createdByUserId: 'u-grace' }) },
    groundParticipant: { findFirst: async () => ({ id: 'gp-lucy', email: 'lucy@dropaccess.test', userId: 'u-lucy', nameGiven: 'Lucy', user: { firstName: 'Lucy', lastName: 'Wanjiku', phoneNumber: '+254700500007' } }) },
    user: {
      findUnique: async ({ where }: any) => users.find((u) => u.id === where.id) ?? null,
      findFirst: async () => null,
      findMany: async () => [],
      update: async ({ where, data }: any) => Object.assign(users.find((u) => u.id === where.id)!, data),
    },
    person: {
      findMany: async ({ where }: any) => (where.OR ? people.filter((p) => p.organizationId === where.organizationId && isThem(p, where.OR)) : people.filter((p) => p.phone)),
      update: async ({ where, data }: any) => Object.assign(people.find((p) => p.id === where.id)!, data),
      create: async () => { throw new Error('Lucy already has a roster entry'); },
    },
    organizationMembership: { findMany: async () => [{ organizationId: 'org-da' }] },
  };
  return { prisma, users, people };
}

describe('a number on a colleague’s roster entry is saved too', () => {
  it('the two ways Grace typed it are the same number', () => {
    expect(formsOfTheSameNumber('+254712345678')).toEqual(expect.arrayContaining(['+254712345678', '0712345678']));
  });

  it('Grace gives Lucy the number kept for Sam: it is saved for Lucy, and Sam keeps it', async () => {
    const { prisma, users, people } = aDatabase();
    const r = await theLeadAddsAWhatsAppNumber(prisma, { groundId: 'g-sales', participantId: 'gp-lucy', organizationId: 'org-da', userId: 'u-grace', role: 'LEAD', phone: '0712345678' });
    expect(r.said).toBe(THE_NUMBER_IS_KEPT('Lucy'));
    expect(r.said).toBe("Lucy's WhatsApp number is kept. Groundwork will write to them there as well as by email.");
    expect(people.find((p) => p.id === 'person-lucy')!.phone).toBe('+254712345678');
    expect(users[0].phoneNumber).toBe('+254712345678');
    expect(people.find((p) => p.id === 'person-sam')!.phone).toBe('+254712345678');
  });
});
