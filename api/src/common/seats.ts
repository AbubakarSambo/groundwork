/**
 * WHAT COUNTS AS A PERSON ON AN ACCOUNT. ONE DEFINITION, USED EVERYWHERE.
 *
 * Every plan is priced by team size ("Up to 20 people"), so this number decides whether somebody
 * can be invited and it is printed on the billing page they read afterwards. Those were two
 * different queries:
 *
 *   the gate      billing.service.ts  `_count: { select: { users: true } }`   every User row
 *   the display   billing.service.ts  `user.count({ isActive: true })`        active rows only
 *
 * Each was defensible alone. Together, an organisation with two deactivated members was refused an
 * invitation it had room for by its own billing page - a support ticket nobody can resolve, because
 * both screens are telling the truth about different questions.
 *
 * A seat is a person who can currently use the product. Deactivated and soft-deleted people are
 * not billed for and do not hold a seat. Anything that asks a DIFFERENT question must not use this:
 *
 *   - the team list total (users.service.ts) counts `deletedAt: null` INCLUDING deactivated people,
 *     because the list renders them with an "inactive" flag and the total has to match the rows.
 *   - the org-delete predicate (unverified-sweep.ts) counts every row including deleted ones,
 *     because destroying an org destroys a deactivated person's data too.
 *
 * AND SOMEBODY WAITING AT THE DOOR IS NOT A PERSON ON THE ACCOUNT.
 *
 * Accepting a check-in invitation to an organisation you were not already in creates your account
 * there and queues you for an admin to approve - see
 * participants/nobody-joins-your-company-by-being-invited-to-a-check-in.ts. Until that answer
 * comes you cannot open a check-in and you cannot use the product, so charging for you would be
 * charging for a person who cannot do anything. It would also make the queue pointless: the whole
 * reason it exists is that adding an address to a check-in was quietly adding a person to a bill.
 */
export const SEAT_WHERE = { isActive: true, deletedAt: null } as const;

/** The same predicate as a filtered relation count, for queries that read many organisations. */
export const SEAT_RELATION_COUNT = { users: { where: SEAT_WHERE } } as const;

/**
 * WHO HOLDS A SEAT IN ONE ORGANISATION (U.19). The People page and Plan and billing must say the same
 * number, and it must be the number the invite gate refuses by.
 *
 * Seats were counted by `User.organizationId`, which is only the organisation a person last switched
 * to. So somebody who belongs here but was looking at another company fell off this count, and a
 * guest who had switched in to look was counted as one of this organisation's people. The People list
 * already reads the memberships (U.4), and it lists guests, so the two numbers parted.
 *
 * A seat here is a person with a Groundwork account who can use the product (SEAT_WHERE) and
 * belongs here, as an admin, a lead, somebody who takes part, or a guest. The prototype is the rule:
 * "They take a seat; you have 73 free." of somebody from outside waiting to be let in (A4
 * people.txt), and "Every person with a Groundwork account at Baridi Appliances. Guests with no
 * account don't." (F2). So a guest with an account holds a seat (decided the prototype's way on
 * 27 September; U.19 had counted guests out without a decision), and only somebody answering by
 * link with no account holds none, because they have no row here at all.
 *
 * Since 14 December 2026 (Hafsah) a guest is here as one of these people, but the seats they come to are counted by
 * `theSeatsTaken` below: guests are free up to five for each paid person.
 *
 * Except a guest HELD FOR A SEAT: added when there was no seat for them, so they hold none, are not
 * offered the check-in, and read "No seat on your plan" until a seat is freed and their invitation
 * goes (`heldForASeat`, cleared by grounds.service releaseAnyoneWaitingForASeat).
 *
 * One older shape is counted too: an account whose organisation is this one but which has no
 * membership row here at all, which some roster imports left behind. Without it those people would
 * drop out of the count and the gate would let an organisation past its plan.
 */
export function seatsIn(organizationId: string) {
  return {
    ...SEAT_WHERE,
    OR: [
      { memberships: { some: { organizationId, heldForASeat: false } } },
      { organizationId, memberships: { none: { organizationId } } },
    ],
  };
}

/**
 * GUESTS FROM OTHER COMPANIES ARE FREE, UP TO FIVE FOR EACH PAID PERSON (Hafsah, 14 December 2026). A guest is who
 * participants/somebody-from-another-company.ts makes one: their membership here is GUEST. Guests take part in the check-ins they
 * are added to, and the organisation pays for its own people. So the seats taken are this organisation's own people, plus only the
 * guests past five for each of them. This is the one place the rule is applied: billing, the invite gate, People, WhatsApp per
 * person and the platform console all read the seats from here.
 */
export const FREE_GUESTS_FOR_EACH_PAID_PERSON = 5;

/** What a person reads wherever seats or the bill are said. */
export const GUESTS_ARE_FREE_SAYS = `Guests from other companies are free, up to ${FREE_GUESTS_FOR_EACH_PAID_PERSON} for each paid person.`;

/** The seats taken by this many of the organisation's own people and this many guests. */
export function seatsFor(paid: number, guests: number): number {
  return paid + Math.max(0, guests - FREE_GUESTS_FOR_EACH_PAID_PERSON * paid);
}

/**
 * WHETHER ONE MORE PERSON TAKES A SEAT, given the seats taken now: one of the organisation's own people always does, and a guest from
 * another company only past the free five for each paid person. The one answer the invite gate, the approval box and who is held when
 * the plan is full all read (20-day run, D-074).
 */
export function takesASeat(taken: { paid: number; guests: number }, aGuest: boolean): boolean {
  return !aGuest || seatsFor(taken.paid, taken.guests + 1) > seatsFor(taken.paid, taken.guests);
}

/** Who holds a seat here as a guest: the same people as `seatsIn`, with a guest membership here. */
export function guestsIn(organizationId: string) {
  return { ...SEAT_WHERE, memberships: { some: { organizationId, heldForASeat: false, role: 'GUEST' } } };
}

/** THE SEATS TAKEN IN ONE ORGANISATION: its own people, its guests, and the seats they come to by the rule above. */
export async function theSeatsTaken(
  prisma: { user: { count: (args: any) => Promise<number> } },
  organizationId: string,
): Promise<{ paid: number; guests: number; seats: number }> {
  const [everyone, guests] = await Promise.all([
    prisma.user.count({ where: seatsIn(organizationId) }),
    prisma.user.count({ where: guestsIn(organizationId) }),
  ]);
  const paid = Math.max(0, everyone - guests);
  return { paid, guests, seats: seatsFor(paid, guests) };
}

/**
 * WHO HOLDS THE SEATS, BY NAME, FOR THE PLACES ON INVITE PEOPLE (the 19 December demo run, F1.6: the page said "Your plan has room for 5
 * more people" where a list of the plan's ten places was wanted). The organisation's own people holding a seat, by `seatsIn`, first in
 * first, each by their whole name and phone number. Guests are left out: the seats they come to past the free allowance are counted by `theSeatsTaken`,
 * and the page says those places are taken by guests.
 */
export async function whoHoldsTheSeats(
  prisma: { user: { findMany: (args: any) => Promise<unknown> } },
  organizationId: string,
): Promise<{ name: string; phone: string | null }[]> {
  const people = (await prisma.user.findMany({
    where: { ...seatsIn(organizationId), NOT: { memberships: { some: { organizationId, role: 'GUEST' } } } },
    orderBy: { createdAt: 'asc' },
    select: { firstName: true, lastName: true, email: true, phoneNumber: true },
  })) as { firstName: string | null; lastName: string | null; email: string; phoneNumber?: string | null }[];
  /* Each with their phone number, which is always shown under People (Hafsah's standards; recording 18, F4.D1: the places read names only). */
  return people.map((p) => ({ name: [p.firstName, p.lastName].filter(Boolean).join(' ').trim() || p.email, phone: p.phoneNumber?.trim() || null }));
}

/**
 * HOW MANY SEATS EACH ORGANISATION HAS, BY THE SAME RULE AS `seatsIn`, FOR A LIST OF EVERY
 * ORGANISATION (item 19). The platform console's organisation list counted people by
 * `User.organizationId` (SEAT_RELATION_COUNT), so an admin who belongs to an organisation but was last
 * looking at another one fell off its count, and the console read one person fewer than the
 * organisation's own People page. Read once for every organisation, rather than once per organisation.
 */
export async function seatsByOrganisation(prisma: { user: { findMany: (args: any) => Promise<unknown> } }): Promise<Map<string, number>> {
  const people = (await prisma.user.findMany({
    where: SEAT_WHERE,
    select: { organizationId: true, memberships: { select: { organizationId: true, heldForASeat: true, role: true } } },
  })) as { organizationId: string | null; memberships: { organizationId: string; heldForASeat: boolean; role?: string | null }[] }[];
  const counts = new Map<string, { paid: number; guests: number }>();
  const add = (org: string, guest: boolean) => {
    const c = counts.get(org) ?? { paid: 0, guests: 0 };
    if (guest) c.guests += 1; else c.paid += 1;
    counts.set(org, c);
  };
  for (const p of people) {
    for (const m of p.memberships) if (!m.heldForASeat) add(m.organizationId, m.role === 'GUEST');
    /* The older shape: their organisation, with no membership row there at all. */
    if (p.organizationId && !p.memberships.some((m) => m.organizationId === p.organizationId)) add(p.organizationId, false);
  }
  /* Guests are free up to five for each paid person, as in theSeatsTaken. */
  return new Map([...counts].map(([org, c]) => [org, seatsFor(c.paid, c.guests)]));
}
