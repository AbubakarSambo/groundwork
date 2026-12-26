/**
 * THE CHANNELS EVALUATION'S ACCOUNTS, ON A FRESH LOCAL DATABASE (test harness, not product code; tests/channels-eval/PLAN.md, section 4).
 *
 * The week stage's part B starts from accounts made the way a person makes them today, and the reactivation addendum needs accounts
 * that signed up in the past and then went quiet. This writes both, with the row shapes seed.ts uses:
 *   Tumaini Water Services   Amani (admin), Halima (lead of billing), Zawadi (finance) signed in; Juma, Rehema and Joseph on the roster
 *                            with a number and no sign-in (they never register); nothing set up.
 *   Kijani Grants Trust      Wairimu (admin) signed in; Zawadi a member here too (one sign-in, one number, two organisations); the
 *                            auditor Peter ole Sankale on the roster by email only (a guest).
 *   Six dormant accounts     signed up 2, 20, 25, 70, 30 and 18 days ago: nothing done; five people added and no update collected;
 *                            a month of answered rounds and then nothing for 40 days; a check-in nobody joined; one who will ask to close.
 * The strangers (Kevin, Daudi, Neha) and Faith are not written: they start with nothing, which is the point.
 *
 * NO MODEL IS CALLED. Test values only. It accepts only a database on this computer whose name starts gw_sweep_, and only a fresh one
 * (no organisation in it yet). It writes the organisations' slugs to <out>, which the replay reads with --orgs.
 *
 *   SWEEP_DATABASE=gw_sweep_channels npx ts-node -T journey/sweep/channels-eval-seed.ts --out ../tests/channels-eval/evidence/week-1/orgs.json
 */
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { itIsADatabaseOnThisComputer, NOT_A_DATABASE_ON_THIS_COMPUTER, theyAreInThisOrganisation } from '../a-database-on-this-computer';
import { TEST_PASSWORD } from './the-test-bed';

const DAY = 86_400_000;
/* Days back from the pack's own start (--now, or SEED_NOW), not from the computer's date: the pack's clock is in another month. */
const NOW = Date.parse(process.argv[process.argv.indexOf('--now') + 1] && process.argv.includes('--now') ? process.argv[process.argv.indexOf('--now') + 1] : (process.env.SEED_NOW ?? new Date().toISOString()));
const ago = (days: number) => new Date(NOW - days * DAY);

type Role = 'ADMIN' | 'LEAD' | 'MEMBER';
interface Signed { key: string; first: string; last: string; email: string; role: Role; title: string; phone: string | null }
interface Roster { key: string; first: string; last: string; email: string | null; title: string; phone: string | null }
interface Account { key: string; org: string; slug: string; createdDaysAgo: number; owner: Signed; roster?: Roster[];
  checkIn?: { label: string; members: string[]; rounds: { daysAgo: number; answered: boolean }[]; neverJoined?: boolean } }

export async function seedTheChannelsEvaluation(url: string, outFile: string) {
  if (!itIsADatabaseOnThisComputer(url) || !/\/gw_sweep_[a-z0-9_]+(\?|$)/.test(url)) throw new Error(`${NOT_A_DATABASE_ON_THIS_COMPUTER} The database must also be one called gw_sweep_ and a name.`);
  const db = new PrismaClient({ datasourceUrl: url });
  try {
    if (await db.organization.count({ where: { NOT: { name: 'Groundwork staff' } } })) throw new Error('This database is not fresh, so nothing was written. Make a new gw_sweep_ database first.');
    const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
    const users = new Map<string, string>();

    const signIn = async (orgId: string, p: Signed, createdAt: Date) => {
      let id = users.get(p.email);
      if (!id) {
        const u = await db.user.create({ data: { email: p.email, firstName: p.first, lastName: p.last, organizationId: orgId, isEmailVerified: true, passwordHash, role: p.role, jobTitle: p.title, createdAt, ...(p.phone ? { phoneNumber: p.phone } : {}) } as never, select: { id: true } });
        id = u.id;
        users.set(p.email, id);
      }
      await theyAreInThisOrganisation(db, orgId, id, p.role);
      await db.person.create({ data: { organizationId: orgId, sourceSystem: 'seed', externalId: p.key, userName: p.key, displayName: `${p.first} ${p.last}`, givenName: p.first, familyName: p.last,
        email: p.email, title: p.title, linkedUserId: id, phone: p.phone, active: true, ...(p.phone ? { whatsappConsentAt: createdAt } : {}) } as never });
      return id;
    };
    const onTheRoster = async (orgId: string, p: Roster, createdAt: Date) => {
      await db.person.create({ data: { organizationId: orgId, sourceSystem: 'seed', externalId: p.key, userName: p.key, displayName: `${p.first} ${p.last}`, givenName: p.first, familyName: p.last,
        email: p.email, title: p.title, phone: p.phone, active: true, createdAt, ...(p.phone ? { whatsappConsentAt: createdAt } : {}) } as never });
    };
    const anOrganisation = async (name: string, slug: string, ownerEmail: string, createdDaysAgo: number) =>
      db.organization.create({ data: { name, slug, email: ownerEmail, createdAt: ago(createdDaysAgo) } as never, select: { id: true, slug: true } });

    const out: Record<string, string> = {};

    /* ------------------------------------------------ Tumaini and Kijani, for part B */
    const zawadi: Signed = { key: 'zawadi', first: 'Zawadi', last: 'Achieng', email: 'zawadi@tumaini.test', role: 'MEMBER', title: 'Finance officer', phone: '+254711200005' };
    {
      const org = await anOrganisation('Tumaini Water Services', 'ce-tumaini', 'amani@tumaini.test', 3);
      const amani = await signIn(org.id, { key: 'amani', first: 'Amani', last: 'Otieno', email: 'amani@tumaini.test', role: 'ADMIN', title: 'Founder and managing director', phone: '+254711200001' }, ago(3));
      await db.organization.update({ where: { id: org.id }, data: { ownerUserId: amani } as never });
      await signIn(org.id, { key: 'halima', first: 'Halima', last: 'Said', email: 'halima@tumaini.test', role: 'LEAD', title: 'Head of billing', phone: '+254711200002' }, ago(3));
      await signIn(org.id, zawadi, ago(3));
      for (const p of [
        { key: 'juma', first: 'Juma', last: 'Karisa', email: null, title: 'Meter reader', phone: '+254711200003' },
        { key: 'rehema', first: 'Rehema', last: 'Bakari', email: null, title: 'Plumber', phone: '+254711200006' },
        { key: 'joseph', first: 'Joseph', last: 'Kirui', email: null, title: 'Head of field operations', phone: '+254711200021' },
      ]) await onTheRoster(org.id, p, ago(3));
      out.tumaini = org.slug;
    }
    {
      const org = await anOrganisation('Kijani Grants Trust', 'ce-kijani', 'wairimu@kijani.test', 3);
      const wairimu = await signIn(org.id, { key: 'wairimu', first: 'Wairimu', last: 'Ndegwa', email: 'wairimu@kijani.test', role: 'ADMIN', title: 'Programme manager', phone: null }, ago(3));
      await db.organization.update({ where: { id: org.id }, data: { ownerUserId: wairimu } as never });
      await signIn(org.id, zawadi, ago(3));
      await onTheRoster(org.id, { key: 'sankale', first: 'Peter', last: 'ole Sankale', email: 'p.sankale@auditfirm.test', title: 'Outside auditor', phone: null }, ago(3));
      out.kijani = org.slug;
    }

    /* ------------------------------------------------ the six dormant accounts, for the reactivation addendum */
    const team = (n: number, prefix: string): Roster[] => Array.from({ length: n }, (_, i) => ({ key: `${prefix}-${i + 1}`, first: ['Wanjiku', 'Ochieng', 'Muthoni', 'Kiprop', 'Atieno'][i % 5], last: ['Kamau', 'Otieno', 'Wambui', 'Cheruiyot', 'Akinyi'][i % 5], email: `${prefix}-${i + 1}@dormant.test`, title: 'Team member', phone: null }));
    const dormant: Account[] = [
      { key: 'dormant-new', org: 'Were Logistics', slug: 'ce-dormant-new', createdDaysAgo: 2, owner: { key: 'otieno', first: 'Otieno', last: 'Were', email: 'otieno@dormant.test', role: 'ADMIN', title: 'Owner', phone: null } },
      { key: 'dormant-idle', org: 'Odhiambo Tutors', slug: 'ce-dormant-idle', createdDaysAgo: 20, owner: { key: 'akinyi', first: 'Akinyi', last: 'Odhiambo', email: 'akinyi@dormant.test', role: 'ADMIN', title: 'Director', phone: '+254711200011' } },
      { key: 'dormant-team', org: 'Kariuki Builders', slug: 'ce-dormant-team', createdDaysAgo: 25, owner: { key: 'mwangi', first: 'Mwangi', last: 'Kariuki', email: 'mwangi@dormant.test', role: 'ADMIN', title: 'Managing director', phone: '+254711200012' }, roster: team(5, 'kariuki') },
      { key: 'dormant-stopped', org: 'Wekesa Construction', slug: 'ce-dormant-stopped', createdDaysAgo: 70, owner: { key: 'nafula', first: 'Nafula', last: 'Wekesa', email: 'nafula@dormant.test', role: 'ADMIN', title: 'Projects director', phone: null },
        roster: team(3, 'wekesa'), checkIn: { label: 'Site supervisors, weekly', members: ['wekesa-1', 'wekesa-2', 'wekesa-3'], rounds: [{ daysAgo: 68, answered: true }, { daysAgo: 61, answered: true }, { daysAgo: 54, answered: true }, { daysAgo: 47, answered: true }] } },
      { key: 'dormant-failed', org: 'Omar Fresh Produce', slug: 'ce-dormant-failed', createdDaysAgo: 30, owner: { key: 'hassan', first: 'Hassan', last: 'Omar', email: 'hassan@dormant.test', role: 'ADMIN', title: 'Owner', phone: '+254711200014' },
        roster: team(2, 'omar'), checkIn: { label: 'Market stalls, weekly', members: ['omar-1', 'omar-2'], rounds: [{ daysAgo: 28, answered: false }], neverJoined: true } },
      { key: 'dormant-close', org: 'Chebet Designs', slug: 'ce-dormant-close', createdDaysAgo: 18, owner: { key: 'grace', first: 'Grace', last: 'Chebet', email: 'grace@dormant.test', role: 'ADMIN', title: 'Designer', phone: null } },
    ];
    for (const a of dormant) {
      const org = await anOrganisation(a.org, a.slug, a.owner.email, a.createdDaysAgo);
      const owner = await signIn(org.id, a.owner, ago(a.createdDaysAgo));
      await db.organization.update({ where: { id: org.id }, data: { ownerUserId: owner } as never });
      const memberIds: Record<string, string> = {};
      for (const p of a.roster ?? []) {
        if (a.checkIn && !a.checkIn.neverJoined) memberIds[p.key] = await signIn(org.id, { ...p, email: p.email!, role: 'MEMBER' }, ago(a.createdDaysAgo));
        else await onTheRoster(org.id, p, ago(a.createdDaysAgo));
      }
      if (a.checkIn) {
        const c = a.checkIn;
        const ground = await db.ground.create({ data: { organizationId: org.id, initiatorId: owner, createdByUserId: owner, scenario: 'PULSE_CHECK' as never, moment: 'STARTING' as never, /* The one the lead stopped is on hold, as Pause on the check-in leaves it (channels week 1, run 5). */ ...(a.key === 'dormant-stopped' ? { status: 'PAUSED' as never, pausedFromStatus: 'ACTIVE' as never, pausedAt: ago(45) } : { status: 'ACTIVE' as never }),
          label: c.label, timelineDays: 90, cadence: 'WEEKLY' as never, mode: 'SHARED' as never, createdAt: ago(c.rounds[0].daysAgo), startsAt: ago(c.rounds[0].daysAgo) } as never, select: { id: true } });
        await db.groundParticipant.create({ data: { groundId: ground.id, email: a.owner.email, userId: owner, partyType: 'INITIATOR' as never, invitedAt: ago(c.rounds[0].daysAgo), joinedAt: ago(c.rounds[0].daysAgo) } as never });
        for (const k of c.members) {
          const email = (a.roster ?? []).find((p) => p.key === k)!.email!;
          const joined = !c.neverJoined;
          const party = await db.groundParticipant.create({ data: { groundId: ground.id, email, partyType: 'PARTICIPANT' as never, invitedAt: ago(c.rounds[0].daysAgo), notifiedAt: ago(c.rounds[0].daysAgo),
            ...(joined ? { userId: memberIds[k], joinedAt: ago(c.rounds[0].daysAgo) } : { inviteToken: `expired-${a.key}-${k}`, inviteTokenExpiresAt: ago(c.rounds[0].daysAgo - 14) }) } as never, select: { id: true } });
          if (!joined) continue;
          for (const [i, r] of c.rounds.entries()) {
            const when = ago(r.daysAgo);
            const ci = await db.checkIn.create({ data: { groundId: ground.id, participantId: party.id, sessionNumber: i + 1, status: (r.answered ? 'COMPLETED' : 'NOT_STARTED') as never, availableFrom: when, createdAt: when,
              ...(r.answered ? { startedAt: new Date(when.getTime() + 3_600_000), completedAt: new Date(when.getTime() + 4_000_000) } : {}) } as never, select: { id: true } });
            if (r.answered) await db.recordEntry.create({ data: { participantId: party.id, checkInId: ci.id, type: 'PROGRESS' as never, text: 'The site work for this week is on schedule.' } as never });
          }
        }
        /* The answered rounds were told at the time, as they would have been: their completions are written, so the first sweep does not mail old news (W1-14). */
        for (const [i, r] of c.rounds.entries()) {
          if (r.answered) await db.roundCompletion.create({ data: { groundId: ground.id, sessionNumber: i + 1, participantCount: c.members.length, completedAt: ago(r.daysAgo - 1) } as never });
        }
      }
      out[a.key] = org.slug;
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
  const outArg = args[args.indexOf('--out') + 1];
  const database = process.env.SWEEP_DATABASE;
  if (!database || args.indexOf('--out') < 0) { console.error('Say which database (SWEEP_DATABASE=gw_sweep_...) and where to write the slugs (--out <file>).'); process.exit(2); }
  /* The same address reset.sh uses: this computer, the current user, the named database. */
  const url = process.env.SWEEP_DATABASE_URL ?? `postgresql://${process.env.PGUSER ?? require('os').userInfo().username}@localhost:5432/${database}?schema=public`;
  seedTheChannelsEvaluation(url, path.resolve(outArg)).then((o) => { console.log(JSON.stringify(o)); }).catch((e) => { console.error(e?.message ?? e); process.exit(1); });
}
