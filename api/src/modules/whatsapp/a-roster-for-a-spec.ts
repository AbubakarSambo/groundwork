/**
 * A ROSTER HELD IN MEMORY, FOR SPECS OF WHO A NUMBER REACHES. Rows are filtered by the `where` each query sends, the way the
 * database would, so a spec says who is on which roster and with which number rather than what each query returns.
 * Only the parts of Prisma's filter language these lookups use: equality, `in`, `not`, `startsWith`, `mode: 'insensitive'` and `OR`.
 */
type Row = Record<string, any>;

function matchesField(value: any, cond: any): boolean {
  if (cond === null || typeof cond !== 'object' || cond instanceof Date) return value === cond;
  const fold = (v: any) => (cond.mode === 'insensitive' && typeof v === 'string' ? v.toLowerCase() : v);
  if ('in' in cond && !(cond.in as any[]).map(fold).includes(fold(value))) return false;
  if ('not' in cond && (cond.not === null ? value === null || value === undefined : fold(value) === fold(cond.not))) return false;
  if ('startsWith' in cond && !(typeof value === 'string' && value.startsWith(cond.startsWith))) return false;
  if ('equals' in cond && fold(value) !== fold(cond.equals)) return false;
  return true;
}

export function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([k, cond]) => {
    if (k === 'OR') return (cond as Row[]).some((w) => matches(row, w));
    if (k === 'NOT') return !matches(row, cond);
    return matchesField(row[k], cond);
  });
}

export function aRosterForASpec(opts: {
  organisations: { id: string; name: string }[];
  people?: Row[];
  users?: Row[];
  memberships?: { userId: string; organizationId: string }[];
}) {
  const orgOf = (id: string) => opts.organisations.find((o) => o.id === id) ?? null;
  const people = (opts.people ?? []).map((p) => ({ active: true, externalId: null, linkedUserId: null, email: null, updatedAt: new Date(0), ...p }));
  const users = (opts.users ?? []).map((u) => ({ deletedAt: null, phoneNumber: null, email: null, ...u }));
  const memberships = opts.memberships ?? [];
  const withOrg = (r: Row) => ({ ...r, organization: orgOf(r.organizationId) });
  return {
    person: {
      findMany: jest.fn(async (q: any = {}) => people.filter((p) => matches(p, q.where)).map(withOrg)),
      findFirst: jest.fn(async (q: any = {}) => people.filter((p) => matches(p, q.where)).map(withOrg)[0] ?? null),
    },
    user: {
      findMany: jest.fn(async (q: any = {}) => users.filter((u) => matches(u, q.where))),
      findFirst: jest.fn(async (q: any = {}) => users.find((u) => matches(u, q.where)) ?? null),
    },
    organizationMembership: { findMany: jest.fn(async (q: any = {}) => memberships.filter((m) => matches(m, q.where)).map(withOrg)) },
    organization: { findUnique: jest.fn(async (q: any) => orgOf(q.where.id)) },
    whatsAppConnection: { findUnique: jest.fn(async () => null) },
  };
}
