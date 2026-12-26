/**
 * THE 20-DAY PROGRAMME'S EIGHT ORGANISATIONS, ON A FRESH LOCAL DATABASE (test harness, not product code;
 * docs/twenty-day-manual/manual-v4.txt, "Mandatory organisational adaptability gate"; fixtures in qa/groundwork-20day/fixtures/).
 *
 * Writes what an organisation already has when its people have been added: the organisation, its offices, everyone who signs in
 * (with their role, team, level, office and who they report to) and everyone on the roster who never signs in. It writes NO policy,
 * suite, duty, approval step, holiday, check-in or document: those are set up through the product during the days that test them
 * (01, 06, 13, 14, 15, 16), from the documents in fixtures/policies, and checked against fixtures/expected. Seeding them would
 * pre-classify for the model, which the manual forbids.
 *
 * Also the platform switches and Groundwork staff, as empty-bed-hq.ts lays them (that file accepts only its own databases).
 *
 * NO MODEL IS CALLED. Synthetic people and test values only. It accepts only gw_sweep_twentyday (or gw_sweep_twentyday_<name>) on
 * this computer, and only a fresh one (no organisation in it yet). It writes what it made to --out.
 *
 *   cd api && SWEEP_DATABASE=gw_sweep_twentyday npx ts-node -T journey/sweep/twentyday-seed.ts --now 2027-01-11T06:00:00+03:00 \
 *     --out ../qa/groundwork-20day/fixtures/seeded-gw_sweep_twentyday.json
 */
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { itIsADatabaseOnThisComputer, NOT_A_DATABASE_ON_THIS_COMPUTER, theyAreInThisOrganisation } from '../a-database-on-this-computer';
import { TEST_PASSWORD } from './the-test-bed';

const FIXTURES = path.resolve(__dirname, '../../../qa/groundwork-20day/fixtures/orgs');
const DAY = 86_400_000;

type Role = 'ADMIN' | 'LEAD' | 'MEMBER';
interface FPerson { key: string; first: string; last: string; email: string | null; phone: string | null; title: string; department?: string; level?: string; office?: string; reportsTo?: string; role: Role; signIn: boolean; seed: boolean; timezone?: string }
interface FGen { department: string; count: number; titles: string[]; reportsTo: string; offices?: string[] }
interface FOrg { key: string; name: string; slug: string; headcount: number; timeZone: string; createdDaysAgo: number; offices: { name: string; country: string; timeZone?: string }[]; people: FPerson[]; generated: FGen[] }

/* Made-up names by region, used in order so every run gives the same people. */
const NAMES: Record<string, { first: string[]; last: string[] }> = {
  ke: { first: ['Wanjiku', 'Ochieng', 'Muthoni', 'Kiprop', 'Atieno', 'Njeri', 'Otieno', 'Chebet', 'Kamau', 'Akinyi', 'Mwangi', 'Wairimu', 'Barasa', 'Nekesa', 'Kiptoo', 'Adhiambo'], last: ['Kamau', 'Otieno', 'Wambui', 'Cheruiyot', 'Akinyi', 'Mutua', 'Njoroge', 'Wekesa', 'Kiprotich', 'Achieng', 'Odhiambo', 'Mwende', 'Rotich', 'Nyambura', 'Simiyu', 'Kemunto'] },
  gh: { first: ['Kofi', 'Ama', 'Kwame', 'Akua', 'Yaa', 'Kwesi', 'Esi', 'Fiifi', 'Afia', 'Kobby', 'Adjoa', 'Ekow'], last: ['Mensah', 'Owusu', 'Appiah', 'Ofori', 'Addo', 'Amponsah', 'Tetteh', 'Ansah', 'Boakye', 'Quartey', 'Nyarko', 'Acheampong'] },
  ug: { first: ['Okello', 'Nakato', 'Mugisha', 'Achieng', 'Kato', 'Namubiru', 'Ochen', 'Auma', 'Byaruhanga', 'Nansubuga', 'Opio', 'Akello', 'Tumusiime', 'Nalwoga', 'Odongo', 'Kyomugisha'], last: ['Okot', 'Ssali', 'Mukasa', 'Lubega', 'Atwine', 'Odoi', 'Namatovu', 'Kizza', 'Ojok', 'Babirye', 'Wasswa', 'Nabirye', 'Ocaya', 'Tumwine', 'Kiggundu', 'Amony'] },
  ng: { first: ['Chukwuemeka', 'Aisha', 'Babatunde', 'Ngozi', 'Ibrahim', 'Funmilayo', 'Usman', 'Chiamaka', 'Segun', 'Hauwa', 'Obinna', 'Kemi', 'Musa', 'Adaeze', 'Tunde', 'Zainab'], last: ['Okonkwo', 'Bello', 'Adeleke', 'Nwankwo', 'Abubakar', 'Ogunleye', 'Eze', 'Suleiman', 'Afolabi', 'Umeh', 'Danladi', 'Oyelaran', 'Ibe', 'Garba', 'Akinola', 'Chukwu'] },
  za: { first: ['Sibusiso', 'Naledi', 'Pieter', 'Ayesha', 'Themba', 'Lindiwe', 'Johann', 'Keshni', 'Mpho', 'Elmarie', 'Thulani', 'Refilwe', 'Werner', 'Nadia', 'Bheki', 'Karabo'], last: ['Ndlovu', 'Mokoena', 'Smit', 'Govender', 'Zulu', 'Nkosi', 'Pretorius', 'Moodley', 'Mahlaba', 'Joubert', 'Sithole', 'Mabaso', 'Kruger', 'Patel', 'Mthembu', 'Molefe'] },
  ae: { first: ['Omar', 'Mariam', 'Khalid', 'Noura', 'Arjun', 'Fatima', 'Yousef', 'Priya'], last: ['Al Hashimi', 'Al Suwaidi', 'Rahman', 'Al Ketbi', 'Menon', 'Al Marri', 'Haddad', 'Iyer'] },
  gb: { first: ['James', 'Emily', 'Daniel', 'Charlotte', 'Thomas', 'Hannah', 'George', 'Amelia'], last: ['Taylor', 'Hughes', 'Patel', 'Wilson', 'Evans', 'Khan', 'Roberts', 'Turner'] },
};
const REGION: Record<string, string> = { individual: 'ke', startup: 'ke', proservices: 'gh', ngo: 'ug', trading: 'ng', government: 'ke', corporate: 'za' };
const OFFICE_REGION: Record<string, { region: string; phone: string; tz: string }> = {
  'Nairobi head office': { region: 'ke', phone: '+25473370', tz: 'Africa/Nairobi' }, 'Lagos office': { region: 'ng', phone: '+234805170', tz: 'Africa/Lagos' },
  'Johannesburg office': { region: 'za', phone: '+2783570', tz: 'Africa/Johannesburg' }, 'Dubai office': { region: 'ae', phone: '+97150170', tz: 'Asia/Dubai' },
  'London office': { region: 'gb', phone: '+44770090', tz: 'Europe/London' },
};
/* A phone prefix for each organisation's roster, and how many digits follow it, so no generated number meets a named person's. */
const GEN_PHONE: Record<string, [string, number]> = { proservices: ['+23324451', 4], ngo: ['+25677241', 4], trading: ['+23480311', 5], government: ['+25472261', 4], corporate: ['+278251', 5] };
const NO_EMAIL = /driver|hand|forklift|pump|attendant|weighbridge|store keeper|meter reader|plumber|technician|sampling|hygiene/i;
const domainOf = (o: FOrg) => (o.people.find((p) => p.email)?.email ?? `x@${o.slug}.test`).split('@')[1];
const ascii = (s: string) => s.normalize('NFD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z]+/g, '');

export async function seedTheTwentyDayOrganisations(url: string, nowIso: string, outFile: string) {
  if (!itIsADatabaseOnThisComputer(url) || !/\/gw_sweep_twentyday[a-z0-9_]*(\?|$)/.test(url)) throw new Error(`${NOT_A_DATABASE_ON_THIS_COMPUTER} The database must also be gw_sweep_twentyday or gw_sweep_twentyday_<name>.`);
  const NOW = Date.parse(nowIso);
  if (!Number.isFinite(NOW)) throw new Error(`--now is not a date: ${nowIso}`);
  const ago = (days: number) => new Date(NOW - days * DAY);
  const orgs: FOrg[] = fs.readdirSync(FIXTURES).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(FIXTURES, f), 'utf8')));
  const db = new PrismaClient({ datasourceUrl: url });
  try {
    if (await db.organization.count()) throw new Error('This database is not fresh, so nothing was written. Make a new gw_sweep_twentyday database first.');
    const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);

    /* ---------------------------------------------------------- the platform, as empty-bed-hq.ts lays it */
    const set = (key: string, value: unknown) => db.platformSetting.upsert({ where: { key }, create: { key, value: value as never, updatedBy: 'the test bed' }, update: { value: value as never } });
    await set('pricing.freeTrial', { on: true, teamsUnder: 20, months: 1, onSince: '2026-08-01T00:00:00.000Z' });
    await set('whatsapp_enabled', true);
    /* Both release moments before the organisations, as run-stage.sh sets them: a deployment started before its customers' work. */
    await set('release.time_running_out_warnings_from', { at: '2026-09-01T00:00:00.000Z' });
    await set('release.engagement_from', { at: '2026-09-01T00:00:00.000Z' });
    const staff = await db.organization.create({ data: { name: 'Groundwork staff', slug: 'sweep-groundwork-staff', email: 'staff@groundwork.test', isInternal: true, createdAt: ago(400) } as never, select: { id: true } });
    const ama = await db.user.create({ data: { email: 'ama.staff@groundwork.test', firstName: 'Ama', lastName: 'Staff', organizationId: staff.id, isEmailVerified: true, passwordHash, role: 'ADMIN', isPlatformAdmin: true } as never, select: { id: true } });
    await theyAreInThisOrganisation(db, staff.id, ama.id, 'ADMIN');

    const usersByEmail = new Map<string, string>();
    const out: Record<string, unknown> = { now: new Date(NOW).toISOString(), password: 'TEST_PASSWORD in api/journey/sweep/the-test-bed.ts', organisations: {} };

    for (const o of orgs) {
      const created = ago(o.createdDaysAgo);
      const admin = o.people.find((p) => p.role === 'ADMIN' && p.signIn)!;
      const org = await db.organization.create({ data: { name: o.name, slug: o.slug, email: admin.email, timeZone: o.timeZone, createdAt: created } as never, select: { id: true, slug: true } });
      const offices = new Map<string, string>();
      for (const off of o.offices) offices.set(off.name, (await db.leaveOffice.create({ data: { organizationId: org.id, name: off.name, country: off.country, createdAt: created } as never, select: { id: true } })).id);

      /* Everyone named, first: users for those who sign in, a roster row for everyone. */
      const userOf = new Map<string, string>();
      for (const p of o.people.filter((x) => x.seed)) {
        let userId: string | undefined;
        if (p.signIn && p.email) {
          userId = usersByEmail.get(p.email);
          if (!userId) {
            userId = (await db.user.create({ data: { email: p.email, firstName: p.first, lastName: p.last, organizationId: org.id, isEmailVerified: true, passwordHash, role: p.role, jobTitle: p.title, createdAt: created, ...(p.phone ? { phoneNumber: p.phone } : {}) } as never, select: { id: true } })).id;
            usersByEmail.set(p.email, userId);
          }
          await theyAreInThisOrganisation(db, org.id, userId, p.role);
          userOf.set(p.key, userId);
        }
        const tz = p.timezone ?? (p.office ? o.offices.find((x) => x.name === p.office)?.timeZone : undefined) ?? o.timeZone;
        await db.person.create({ data: { organizationId: org.id, sourceSystem: 'seed', externalId: p.key, userName: p.key, displayName: `${p.first} ${p.last}`, givenName: p.first, familyName: p.last,
          email: p.email, title: p.title, department: p.department ?? null, timezone: tz, managerExternalId: p.reportsTo ?? null, phone: p.phone, active: true, createdAt: created,
          ...(userId ? { linkedUserId: userId } : {}), ...(p.phone ? { whatsappConsentAt: created } : {}) } as never });
      }
      await db.organization.update({ where: { id: org.id }, data: { ownerUserId: userOf.get(admin.key) } as never });
      /* Team, level, office and reports-to on each membership, once every user exists. */
      for (const p of o.people.filter((x) => x.seed && userOf.has(x.key))) {
        await db.organizationMembership.update({ where: { userId_organizationId: { userId: userOf.get(p.key)!, organizationId: org.id } }, data: {
          team: p.department ?? null, level: p.level ?? null, officeId: p.office ? offices.get(p.office) ?? null : null, reportsToUserId: p.reportsTo ? userOf.get(p.reportsTo) ?? null : null } as never });
      }

      /* The rest of the headcount: on the roster, never signed in. */
      const names = NAMES[REGION[o.key] ?? 'ke'];
      const domain = domainOf(o);
      let n = 0;
      for (const g of o.generated) {
        for (let i = 0; i < g.count; i++, n++) {
          const office = g.offices?.[i % g.offices.length];
          const local = office ? OFFICE_REGION[office] : undefined;
          const nm = names && !local ? names : NAMES[local?.region ?? 'ke'];
          const first = nm.first[n % nm.first.length];
          const last = nm.last[Math.floor(n / nm.first.length + n) % nm.last.length];
          const title = g.titles[i % g.titles.length];
          const key = `${o.key}-${n + 1}`;
          const phone = local ? `${local.phone}${String(1000 + n).padStart(4, '0')}` : GEN_PHONE[o.key] ? `${GEN_PHONE[o.key][0]}${String(n + 1).padStart(GEN_PHONE[o.key][1], '0')}` : null;
          const email = NO_EMAIL.test(title) ? null : `${ascii(first)}.${ascii(last)}.${n + 1}@${domain}`;
          await db.person.create({ data: { organizationId: org.id, sourceSystem: 'seed', externalId: key, userName: key, displayName: `${first} ${last}`, givenName: first, familyName: last,
            email, title, department: g.department, timezone: local?.tz ?? o.timeZone, managerExternalId: g.reportsTo, phone, active: true, createdAt: created, ...(phone ? { whatsappConsentAt: created } : {}) } as never });
        }
      }
      const people = await db.person.count({ where: { organizationId: org.id } });
      if (people !== o.headcount) throw new Error(`${o.name}: ${people} people written, the fixture says ${o.headcount}.`);
      (out.organisations as Record<string, unknown>)[o.key] = { id: org.id, slug: org.slug, name: o.name, people, signIn: Object.fromEntries([...userOf.entries()]) };
    }
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
    return out;
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const flag = (k: string) => (args.indexOf(k) >= 0 ? args[args.indexOf(k) + 1] : undefined);
  const database = process.env.SWEEP_DATABASE;
  const outArg = flag('--out');
  if (!database || !outArg) { console.error('Say which database (SWEEP_DATABASE=gw_sweep_twentyday) and where to write what was made (--out <file>).'); process.exit(2); }
  const url = process.env.SWEEP_DATABASE_URL ?? `postgresql://${process.env.PGUSER ?? require('os').userInfo().username}@localhost:5432/${database}?schema=public`;
  seedTheTwentyDayOrganisations(url, flag('--now') ?? '2027-01-11T06:00:00+03:00', path.resolve(outArg))
    .then((o) => { const orgs = o.organisations as Record<string, { people: number }>; console.log(Object.entries(orgs).map(([k, v]) => `${k}: ${v.people}`).join(', ')); })
    .catch((e) => { console.error(e?.message ?? e); process.exit(1); });
}
