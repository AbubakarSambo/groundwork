/**
 * AN ORGANISATION IN MEMORY, FOR THE SPECS OF THE ONE OWNER OF A PERSON'S PLACE (theirPlaceHereOnceAdded).
 *
 * Users, memberships, let-in requests, check-in rows and check-ins, with the queries the owner and the seat count make (common/seats.ts):
 * equality, `not`, `in`, `OR`, a membership `some` or `none`, and a row's `ground`. `$executeRaw` takes the organisation's lock as a real
 * database does, so a spec runs the same code a request does; `$transaction` hands over the same store.
 */
export function anOrganisationInMemory(seed: { users?: any[]; memberships?: any[]; requests?: any[]; rows?: any[]; grounds?: any[]; organizations?: any[] } = {}) {
  const users: any[] = (seed.users ?? []).map((u) => ({ isActive: true, deletedAt: null, ...u }));
  const memberships: any[] = [...(seed.memberships ?? [])];
  const requests: any[] = [...(seed.requests ?? [])];
  const rows: any[] = [...(seed.rows ?? [])];
  const grounds: any[] = [...(seed.grounds ?? [{ id: 'g1', organizationId: 'rhea', status: 'OPEN' }])];
  const locks: string[] = [];

  const matches = (o: any, where: any): boolean => !!o && Object.entries(where ?? {}).every(([k, v]: [string, any]) => {
    if (k === 'OR') return (v as any[]).some((w) => matches(o, w));
    if (k === 'ground') return matches(grounds.find((g) => g.id === o.groundId), v);
    if (k === 'memberships') {
      const mine = memberships.filter((m) => m.userId === o.id);
      if (v.some) return mine.some((m) => matches(m, v.some));
      if (v.none) return !mine.some((m) => matches(m, v.none));
      return true;
    }
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('not' in v) return (o[k] ?? null) !== v.not;
      if ('in' in v) return v.in.includes(o[k]);
      if ('lte' in v) return new Date(o[k]).getTime() <= new Date(v.lte).getTime();
      return matches(o[k], v);
    }
    return (o[k] ?? null) === v;
  });
  const key = (w: any) => w.userId_organizationId ?? w.organizationId_userId;
  const byKey = (list: any[], w: any) => list.find((x) => (w.id ? x.id === w.id : x.userId === key(w).userId && x.organizationId === key(w).organizationId)) ?? null;

  const db: any = {
    users, memberships, requests, rows, grounds, locks,
    $executeRaw: async (strings: TemplateStringsArray, ...values: any[]) => { locks.push(String(values[0] ?? strings.join(''))); return 1; },
    /* One step, undone whole when it throws, as the database undoes it. */
    $transaction: async (fn: any) => {
      if (typeof fn !== 'function') return Promise.all(fn);
      const tables = [users, memberships, requests, rows];
      const before = tables.map((t) => t.map((r) => ({ ...r })));
      try { return await fn(db); } catch (err) { tables.forEach((t, i) => t.splice(0, t.length, ...before[i])); throw err; }
    },
    ground: {
      findUnique: async ({ where }: any) => grounds.find((g) => g.id === where.id) ?? null,
    },
    /* The organisations, by id, with what a door reads of them. */
    organizations: seed.organizations ?? [],
    user: {
      findUnique: async ({ where }: any) => users.find((u) => (where.email ? u.email === where.email : u.id === where.id)) ?? null,
      findFirst: async ({ where }: any) => users.find((u) => matches(u, where)) ?? null,
      create: async ({ data }: any) => {
        const u = { id: `u${users.length + 1}`, isActive: true, deletedAt: null, passwordHash: null, googleId: null, ...data };
        delete u.memberships;
        users.push(u);
        /* A place nested in the create is made with the person, as the database makes it. */
        if (data.memberships?.create) memberships.push({ id: `m${memberships.length + 1}`, heldForASeat: false, userId: u.id, ...data.memberships.create });
        return u;
      },
      update: async ({ where, data }: any) => Object.assign(users.find((u) => (where.email ? u.email === where.email : u.id === where.id)), data),
      count: async ({ where }: any) => users.filter((u) => matches(u, where)).length,
    },
    organizationMembership: {
      findUnique: async ({ where }: any) => byKey(memberships, where),
      findFirst: async ({ where }: any) => memberships.find((m) => matches(m, where)) ?? null,
      create: async ({ data }: any) => { const m = { id: `m${memberships.length + 1}`, heldForASeat: false, ...data }; memberships.push(m); return m; },
      upsert: async ({ where, create, update }: any) => {
        const m = byKey(memberships, where);
        if (m) return Object.assign(m, update);
        const n = { id: `m${memberships.length + 1}`, heldForASeat: false, ...create };
        memberships.push(n);
        return n;
      },
      update: async ({ where, data }: any) => Object.assign(byKey(memberships, where), data),
      updateMany: async ({ where, data }: any) => { const hit = memberships.filter((m) => matches(m, where)); hit.forEach((m) => Object.assign(m, data)); return { count: hit.length }; },
      deleteMany: async ({ where }: any) => { const hit = memberships.filter((m) => matches(m, where)); hit.forEach((m) => memberships.splice(memberships.indexOf(m), 1)); return { count: hit.length }; },
    },
    membershipRequest: {
      upsert: async ({ where, create, update }: any) => {
        const r = byKey(requests, where);
        if (r) return Object.assign(r, update);
        const n = { id: `r${requests.length + 1}`, status: 'PENDING', createdAt: new Date(), ...create };
        requests.push(n);
        return n;
      },
      updateMany: async ({ where, data }: any) => { const hit = requests.filter((r) => matches(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; },
      findFirst: async ({ where }: any) => requests.find((r) => matches(r, where)) ?? null,
      findMany: async ({ where }: any) => requests.filter((r) => matches(r, where)),
      findUnique: async ({ where }: any) => (where.id ? requests.find((r) => r.id === where.id) : byKey(requests, where)) ?? null,
      update: async ({ where, data }: any) => Object.assign(requests.find((r) => r.id === where.id), data),
    },
    groundParticipant: {
      findFirst: async ({ where }: any) => rows.find((r) => matches(r, where)) ?? null,
      findMany: async ({ where }: any) => rows.filter((r) => matches(r, where)),
      updateMany: async ({ where, data }: any) => { const hit = rows.filter((r) => matches(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; },
    },
    person: { findFirst: async () => null, create: async ({ data }: any) => data, update: async ({ data }: any) => data },
    organization: { findUnique: async ({ where }: any) => (seed.organizations ?? []).find((o) => o.id === where.id) ?? null },
  };
  return db;
}

/**
 * FOR A SPEC THAT ALREADY HAS ITS OWN STORE: what the one owner of a place reads and writes, added where that store has nothing, and
 * delegating to what it has (a membership upsert is that store's own create). So a spec written for the old door still records the sign-in
 * and the membership the owner now makes.
 */
export function whatTheOwnerOfAPlaceNeeds(db: any): any {
  const users: any[] = [];
  const fill = (table: string, methods: Record<string, any>) => {
    db[table] = db[table] ?? {};
    for (const [k, v] of Object.entries(methods)) if (typeof db[table][k] !== 'function') db[table][k] = v;
  };
  if (typeof db.$executeRaw !== 'function') db.$executeRaw = async () => 1;
  /* A place nested in the user create is that store's to keep, as its own create already does with the database's hook. */
  const create = db.user?.create;
  db.user = db.user ?? {};
  db.user.create = async (a: any) => {
    const u = typeof create === 'function' ? await create(a) : { id: `u-${String(a.data?.email ?? users.length)}`, isActive: true, deletedAt: null, ...a.data };
    users.push(u);
    return u;
  };
  const makeMembership = db.organizationMembership?.create;
  fill('user', {
    findUnique: async ({ where }: any) => users.find((u) => (where.email ? u.email === where.email : u.id === where.id)) ?? null,
    update: async ({ where, data }: any) => Object.assign(users.find((u) => u.id === where.id || u.email === where.email) ?? {}, data),
    count: async () => 0,
  });
  fill('organizationMembership', {
    findUnique: async () => null,
    upsert: async ({ create: data }: any) => (typeof makeMembership === 'function' ? makeMembership({ data }) : data),
    updateMany: async () => ({ count: 1 }),
  });
  fill('membershipRequest', { upsert: async ({ create: data }: any) => data, updateMany: async () => ({ count: 0 }), findFirst: async () => null, findMany: async () => [] });
  fill('groundParticipant', { updateMany: async () => ({ count: 0 }) });
  fill('person', { findFirst: async () => null, create: async ({ data }: any) => data });
  return db;
}
