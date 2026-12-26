import { effectiveJoinDomain, mayBeJoinedBy, theDomainOf } from '../../common/an-email-domain';
import { GUEST_ROLE } from './joining-a-second-organisation';

/**
 * SOMEBODY FROM ANOTHER COMPANY IS A GUEST HERE, WHETHER OR NOT THEY ALREADY HAVE A SIGN-IN (20-day run day 01, D-037 and D-040).
 *
 * The manual's role table (01.06): a guest is someone from another company added to one check-in. They take part in that check-in and
 * cannot open check-ins, invite people, or read the organisation's Desk. Being a guest was decided only by an account that already lived in
 * another organisation. Joseph Mrema of Mlima Clay (joseph@claysupply.test), new to Groundwork, was added to Tausi Pottery's "Glaze orders"
 * and became a member who could start check-ins and invite colleagues, and on the clay supply agreement he was listed under "Your team,
 * person by person" with "Praise Joseph" and "Start a plan".
 *
 * What kind of person this is decides it, in one place:
 *   - an account that lives in another organisation is from another company (as before);
 *   - so is an address at a company's own domain that is not this organisation's domain (Organization.joinDomain, else the domain of the
 *     address it was founded with), unless this organisation's own list of people has that address;
 *   - a public mail address (gmail.com and the like) says nothing about where somebody works, so it never makes anybody a guest.
 * Everybody else added here is one of this organisation's people and takes part (MEMBER). An admin can still give anybody another role on
 * People. The role decides what they may do everywhere, through the checks that already read it (who-may-open-a-check-in.ts,
 * the-role-an-invitation-gives.ts, the Desk), and whether they are on a lead's team.
 */
export function anAddressFromAnotherCompany(org: { email: string | null | undefined; joinDomain: string | null | undefined } | null, email: string, onTheirList: boolean): boolean {
  if (onTheirList || !org) return false;
  const ours = effectiveJoinDomain(org);
  const theirs = theDomainOf(email);
  return !!ours && !!theirs && mayBeJoinedBy(theirs) && theirs !== ours;
}

type Reads = {
  organization?: { findUnique: (a: any) => Promise<any>; findFirst?: (a: any) => Promise<any> };
  person?: { findFirst: (a: any) => Promise<any> };
};

/**
 * GROUNDWORK'S OWN ADDRESS NEVER SAYS WHO A CUSTOMER'S PEOPLE ARE (the 19 December demo recording, Flow 5). Somebody on Groundwork's own staff (an internal
 * organisation) made the office for the customer, so the office was founded with the staff member's address, and every officer at the
 * office's own domain was taken for somebody from another company: a guest in their own office. By email, Tunde and Ngozi were told they were
 * in no check-in and Hajiya Fatima, the Head of Office, was answered as a visitor. A founding address at an internal organisation's domain
 * says nothing about this organisation's domain, so only the domain an admin names (joinDomain) decides, as with a public founding address.
 */
async function theFoundingAddressSpeaksForUs(db: Reads, org: { email?: string | null; joinDomain?: string | null } | null, organizationId: string): Promise<boolean> {
  const founding = theDomainOf(org?.email ?? null);
  if (!org || org.joinDomain || !founding || !db.organization?.findFirst) return true;
  const staff = await Promise.resolve(db.organization.findFirst({ where: { id: { not: organizationId }, isInternal: true, email: { endsWith: `@${founding}`, mode: 'insensitive' } }, select: { id: true } })).catch(() => null);
  return !staff;
}

/**
 * Whether this address, added to one of this organisation's check-ins, is somebody from another company. `saidToBeFrom` is the company the
 * person adding them named ("Neema of Maji Bora Water Ltd"): their word is the record, whatever the address (D-01-R7-01).
 */
export async function isFromAnotherCompany(db: Reads, organizationId: string, email: string, theirAccountLivesIn: string | null = null, saidToBeFrom: string | null = null): Promise<boolean> {
  if (theirAccountLivesIn && theirAccountLivesIn !== organizationId) return true;
  if (saidToBeFrom?.trim()) return true;
  const lower = email.trim().toLowerCase();
  const [org, listed] = await Promise.all([
    Promise.resolve(db.organization?.findUnique?.({ where: { id: organizationId }, select: { email: true, joinDomain: true } })).catch(() => null),
    Promise.resolve(db.person?.findFirst?.({ where: { organizationId, email: { equals: lower, mode: 'insensitive' } }, select: { id: true } })).catch(() => null),
  ]);
  if (!(await theFoundingAddressSpeaksForUs(db, org, organizationId))) return false;
  return anAddressFromAnotherCompany(org, lower, !!listed);
}

/** The role somebody added to a check-in here takes: a guest when they are from another company, otherwise one of this organisation's people. */
export async function theRoleTheyTakeHere(db: Reads, organizationId: string, email: string, theirAccountLivesIn: string | null = null, saidToBeFrom: string | null = null): Promise<'MEMBER' | typeof GUEST_ROLE> {
  return (await isFromAnotherCompany(db, organizationId, email, theirAccountLivesIn, saidToBeFrom)) ? GUEST_ROLE : 'MEMBER';
}

/**
 * WHICH PEOPLE ON A CHECK-IN ARE FROM ANOTHER COMPANY (D-040): the role their sign-in holds here, which is written once, when they are
 * added (theRoleTheyTakeHere). Only an address with no sign-in anywhere is judged by the address itself. They take part in the check-in;
 * they are not the lead's team, so nothing that manages a person (praise, a plan, a deadline, work given to them) is offered about them.
 *
 * Somebody invited is on the check-in by their address until they first sign in, and their sign-in is made the moment they are added, with
 * a line on this organisation's list of people. Judging them by the address then read that line as "one of ours", so Joseph Mrema of
 * Mlima Devices, a guest, was on Wanjiru's team with "Praise Joseph" until he signed in (20-day run, retest 2). The sign-in is found by the
 * address now, so the role it holds decides, before and after they sign in.
 */
export async function whoIsFromAnotherCompany(
  db: Reads & { organizationMembership?: { findMany: (a: any) => Promise<any[]> }; user?: { findMany: (a: any) => Promise<any[]> } },
  organizationId: string,
  people: { id: string; userId?: string | null; email?: string | null; organisationGiven?: string | null }[],
): Promise<Set<string>> {
  const out = new Set<string>();
  const addresses = [...new Set(people.filter((p) => !p.userId && p.email).map((p) => p.email!.trim().toLowerCase()))];
  const signIns = new Map<string, string>(addresses.length
    ? (((await Promise.resolve(db.user?.findMany?.({ where: { email: { in: addresses } }, select: { id: true, email: true } })).catch(() => [])) ?? []) as any[]).map((u) => [String(u.email).toLowerCase(), u.id])
    : []);
  const signInOf = (p: { userId?: string | null; email?: string | null }) => p.userId ?? (p.email ? signIns.get(p.email.trim().toLowerCase()) ?? null : null);
  const ids = [...new Set(people.map(signInOf).filter((x): x is string => !!x))];
  const guests = new Set<string>(ids.length
    ? (((await Promise.resolve(db.organizationMembership?.findMany?.({ where: { organizationId, userId: { in: ids }, role: GUEST_ROLE }, select: { userId: true } })).catch(() => [])) ?? []) as any[]).map((m) => m.userId)
    : []);
  for (const p of people) {
    const signIn = signInOf(p);
    if (signIn ? guests.has(signIn) : !!p.email && (await isFromAnotherCompany(db, organizationId, p.email, null, p.organisationGiven ?? null))) out.add(p.id);
  }
  return out;
}
