/**
 * A COPY OF A SERVICE THAT CAN READ AND CANNOT WRITE (2 January 2027). The next message of a check-in is begun while it is still being read what
 * their message is, and it may be thrown away. Building what that call is given stamps notes as raised, moves a coaching step on and keeps a
 * person's history, each through its own handle on the database. So it is built on this copy: every write on it does nothing, on its own handle and
 * on those of the services it holds, and what it notes for the turn is noted on the copy. Nobody has to remember which step writes.
 */
const READS = /^(?:find|count$|groupBy$|aggregate$)/;

function readOnly(prisma: any): any {
  return new Proxy(prisma, {
    get(db, name) {
      const held = db[name];
      if (typeof name !== 'string') return held;
      if (name.startsWith('$')) return name.startsWith('$queryRaw') ? held?.bind?.(db) ?? held : async () => { throw new Error(`${name} is not for a copy that only reads`); };
      if (!held || typeof held !== 'object') return held;
      return new Proxy(held, { get: (table, does) => (typeof does !== 'string' || typeof table[does] !== 'function' ? table[does] : READS.test(does) ? table[does].bind(table) : async () => ({ count: 0 })) });
    },
  });
}

export function aCopyThatOnlyReads<T extends object>(service: T, within = true): T {
  const copy = Object.create(service);
  const own = (name: string, value: unknown) => Object.defineProperty(copy, name, { value, writable: true, configurable: true, enumerable: true });
  for (const [name, held] of Object.entries(service)) {
    if (name === 'prisma') own(name, readOnly(held));
    else if (held instanceof Map) own(name, new Map(held));
    else if (within && held && typeof held === 'object' && (held as any).prisma) own(name, aCopyThatOnlyReads(held, false));
  }
  return copy;
}
