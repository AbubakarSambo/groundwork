/**
 * FOUR WEEKS OF CHECK-IN HISTORY IN THREE OF THE TWENTY-DAY ORGANISATIONS (test harness, not product code; Hafsah's requirement of
 * 14 December 2026: coaching comes from patterns and from the role Groundwork detects, inside the check-in).
 *
 * Reads qa/groundwork-20day/fixtures/history/coaching-history.json and writes, for each check-in in it: the check-in (weekly, ongoing),
 * its lead and its people. Then each of the four weeks happens as it would have: on that week's morning, on the moved clock, each person's
 * check-in holds what Groundwork asked and what they said, and the PRODUCT closes it (ConversationService.complete, as the person's own
 * "done"), so the assessment, the record lines, the report, the board's records, the round and the next session are what the product
 * itself wrote. The next week waits for the last one's assessments. The fifth session is the one the product opened after the fourth.
 *
 * WHY (20-day run, day 01, D-034). The first version wrote the four weeks as finished rows with record lines typed in and nothing else:
 * no assessment, no report, no board records, a shape the product never produces. The board, the detected role and coaching on day 12
 * read what the product writes after a close, so that history could not show them. Nothing is decided for the product here: the fixture's
 * "records" are the answer key for what should be recorded, and are no longer written.
 *
 * THE MODEL IS CALLED, once per close, as in the product. Only gw_sweep_twentyday (or gw_sweep_twentyday_<name>) on this computer, after
 * twentyday-seed.ts, and only once (it refuses when a check-in with the same name is already there). Nothing is sent: no mail key and no
 * WhatsApp token are passed, and the scheduler's own timers do not start (clock.preload.js).
 *
 *   cd api && source ../tests/hq-env.sh && SWEEP_DATABASE=gw_sweep_twentyday SWEEP_CLOCK_PORT=3459 \
 *     RESEND_API_KEY= EMAIL_SENDS_FOR_REAL=false WHATSAPP_ACCESS_TOKEN= \
 *     node -r ./journey/sweep/clock.preload.js -r ts-node/register/transpile-only journey/sweep/twentyday-history-seed.ts [--only <ground key>]
 */
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient } from '@prisma/client';
import { itIsADatabaseOnThisComputer, NOT_A_DATABASE_ON_THIS_COMPUTER } from '../a-database-on-this-computer';
import { anAddressForANumberOnly } from '../../src/modules/entry/an-unclaimed-address';
import { theAssessmentIn } from '../../src/modules/conversation/the-assessment';

const FIXTURES = path.resolve(__dirname, '../../../qa/groundwork-20day/fixtures');
const HOUR = 3_600_000;

interface APerson { key: string; sessions: { said: string[]; records: [string, string][] }[] }
interface AGround { org: string; key: string; label: string; lead: string; scenario: string; cadence: string; people: APerson[] }
interface History { sessions: string[]; nextSessionOpens: string; grounds: AGround[] }

const QUESTION = (n: number) => (n === 1 ? 'What were you meant to get done this week, and how is it going?' : 'What has happened since last week?');
const CLOSE = 'Thank you. That is in your record. Anything else I should know?';

/** The product, started in this process on the moved clock: what closes each check-in. */
interface TheProduct { complete: (checkInId: string, who: { theParticipant: string }) => Promise<unknown>; closeByTheClock: (checkInId: string) => Promise<unknown>; stop: () => Promise<void> }
async function startTheProduct(): Promise<TheProduct> {
  if (!process.env.SWEEP_CLOCK_PORT || !(global as any).__GW_RealDate) throw new Error('Run with -r ./journey/sweep/clock.preload.js and SWEEP_CLOCK_PORT, so each week closes on its own day.');
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('../../src/app.module');
  const { ConversationService } = require('../../src/modules/conversation/conversation.service');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const conversation = app.get(ConversationService);
  return { complete: (id, who) => conversation.complete(id, who, { waitForTheCard: true }), closeByTheClock: (id) => conversation.closeByTheClock(id), stop: () => app.close() };
}
/** Moves this process's clock (clock.preload.js), so what the product writes is dated that day. */
async function setTheClock(to: Date) {
  const r = await fetch(`http://127.0.0.1:${process.env.SWEEP_CLOCK_PORT}/clock`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: to.toISOString() }) });
  if (!r.ok) throw new Error(`The clock did not move to ${to.toISOString()}.`);
}

export async function seedTheHistory(url: string, only?: string) {
  if (!itIsADatabaseOnThisComputer(url) || !/\/gw_sweep_twentyday[a-z0-9_]*(\?|$)/.test(url)) throw new Error(`${NOT_A_DATABASE_ON_THIS_COMPUTER} The database must also be gw_sweep_twentyday or gw_sweep_twentyday_<name>.`);
  const h: History = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'history', 'coaching-history.json'), 'utf8'));
  const orgFiles = fs.readdirSync(path.join(FIXTURES, 'orgs')).map((f) => JSON.parse(fs.readFileSync(path.join(FIXTURES, 'orgs', f), 'utf8')));
  const db = new PrismaClient({ datasourceUrl: url });
  const made: Record<string, unknown> = {};
  /* The product reads and writes the same database as this seed. */
  process.env.DATABASE_URL = url;
  const product = await startTheProduct();
  try {
    for (const g of h.grounds.filter((x) => !only || x.key === only)) {
      const fo = orgFiles.find((o) => o.key === g.org);
      const org = await db.organization.findUnique({ where: { slug: fo.slug }, select: { id: true, timeZone: true } });
      if (!org) throw new Error(`${fo.name} is not in this database. Run twentyday-seed.ts first.`);
      if (await db.ground.findFirst({ where: { organizationId: org.id, label: g.label } })) throw new Error(`"${g.label}" is already in ${fo.name}, so nothing was written for it.`);
      const person = async (key: string) => {
        const p = await db.person.findFirst({ where: { organizationId: org.id, externalId: key }, select: { email: true, phone: true, linkedUserId: true, displayName: true, title: true } });
        if (!p) throw new Error(`${key} is not on ${fo.name}'s roster.`);
        return p;
      };
      /* Each session's morning where the organisation is: 09:00 local, written as the instant it was there. */
      const at = (day: string, hour: number) => {
        const local = new Date(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
        const offset = new Date(local.toLocaleString('en-US', { timeZone: org.timeZone ?? 'UTC' })).getTime() - new Date(local.toLocaleString('en-US', { timeZone: 'UTC' })).getTime();
        return new Date(local.getTime() - offset);
      };
      const lead = await person(g.lead);
      if (!lead.linkedUserId) throw new Error(`The lead ${g.lead} does not sign in.`);
      const first = h.sessions[0];
      const ground = await db.ground.create({ data: {
        organizationId: org.id, initiatorId: lead.linkedUserId, createdByUserId: lead.linkedUserId, scenario: g.scenario as never, moment: 'STARTING' as never, status: 'ACTIVE' as never,
        label: g.label, timelineDays: 90, runsUntilEnded: true, cadence: g.cadence as never, cadenceAnchorDay: 1, cadenceStated: true, mode: 'SHARED' as never,
        createdAt: at(first, 7), startsAt: at(first, 7), approvedAt: at(first, 7), approvedById: lead.linkedUserId,
      } as never, select: { id: true } });
      await db.groundParticipant.create({ data: { groundId: ground.id, email: lead.email!, userId: lead.linkedUserId, partyType: 'INITIATOR' as never, invitedAt: at(first, 7), joinedAt: at(first, 7), acceptedAt: at(first, 7) } as never });
      const parts: Record<string, string> = {};
      for (const p of g.people) {
        const r = await person(p.key);
        const email = r.email ?? anAddressForANumberOnly(r.phone!);
        const gp = await db.groundParticipant.create({ data: { groundId: ground.id, email, partyType: 'PARTICIPANT' as never, invitedAt: at(first, 7), notifiedAt: at(first, 7), joinedAt: at(first, 7),
          /* The name the People list holds, as the product's own add path writes it (grounds.service addParticipant), so somebody who has
             not signed in is named on every page, never "A colleague", "One person" or "the third person" (D-301A). */
          roleAsDescribed: null, nameGiven: r.displayName ?? null, ...(r.linkedUserId ? { userId: r.linkedUserId, acceptedAt: at(first, 7) } : {}) } as never, select: { id: true } });
        parts[p.key] = gp.id;
        /* Session 1, as a check-in's setup opens it; every later one is the one the product opens when the last closes. */
        await db.checkIn.create({ data: { groundId: ground.id, participantId: gp.id, sessionNumber: 1, status: 'NOT_STARTED' as never, availableFrom: at(first, 7), createdAt: at(first, 7) } as never });
      }
      /* Each week on its own morning: what was said goes in, and the product closes it. The next week waits for this one's assessments. */
      for (const [i, day] of h.sessions.entries()) {
        const closed: string[] = [];
        for (const p of g.people) {
          const s = p.sessions[i];
          if (!s) continue;
          const started = at(day, 9);
          await setTheClock(started);
          const ci = await db.checkIn.findFirst({ where: { participantId: parts[p.key], sessionNumber: i + 1 }, select: { id: true } })
            ?? await db.checkIn.create({ data: { groundId: ground.id, participantId: parts[p.key], sessionNumber: i + 1, status: 'NOT_STARTED' as never, availableFrom: at(day, 7), createdAt: at(day, 7) } as never, select: { id: true } });
          await db.checkIn.update({ where: { id: ci.id }, data: { status: 'IN_PROGRESS' as never, startedAt: started } as never });
          const turns = [{ role: 'AI', content: QUESTION(i + 1) }, ...s.said.map((c) => ({ role: 'PERSON', content: c })), { role: 'AI', content: CLOSE }];
          for (const [k, t] of turns.entries()) await db.conversationTurn.create({ data: { checkInId: ci.id, role: t.role as never, content: t.content, createdAt: new Date(started.getTime() + k * 120_000) } as never });
          await setTheClock(new Date(started.getTime() + turns.length * 120_000));
          /* The person's own close; where the product will not close it for so little said, it stays open and the round's close
             closes it, as it does for anybody who stops answering (closeByTheClock, at the end of that day). */
          try {
            await product.complete(ci.id, { theParticipant: parts[p.key] });
          } catch (e: any) {
            if (e?.response?.canContinue !== true) throw e;
            await setTheClock(at(day, 18));
            await product.closeByTheClock(ci.id);
          }
          closed.push(ci.id);
        }
        /* The assessment is written after the close; the next week reads this one's, as a person's next check-in would. */
        const by = Date.now() + 10 * 60_000;
        for (;;) {
          const rows = await db.checkIn.findMany({ where: { id: { in: closed } }, select: { id: true, sessionReport: true } });
          if (rows.every((r) => theAssessmentIn(r.sessionReport))) break;
          if (Date.now() > by) throw new Error(`Week ${i + 1} of "${g.label}" has check-ins with no assessment after ten minutes: ${rows.filter((r) => !theAssessmentIn(r.sessionReport)).map((r) => r.id).join(', ')}.`);
          await new Promise((res) => setTimeout(res, 3000));
        }
        console.log(`"${g.label}": week ${i + 1} closed by the product, ${closed.length} check-ins, each assessed.`);
      }
      made[g.key] = { groundId: ground.id, org: fo.slug, participants: parts };
    }
    const out = path.join(FIXTURES, `seeded-history-${url.match(/\/(gw_sweep_twentyday[a-z0-9_]*)/)![1]}.json`);
    fs.writeFileSync(out, JSON.stringify(made, null, 1));
    return made;
  } finally {
    await product.stop().catch(() => undefined);
    await db.$disconnect();
  }
}

if (require.main === module) {
  const database = process.env.SWEEP_DATABASE;
  if (!database) { console.error('Say which database: SWEEP_DATABASE=gw_sweep_twentyday.'); process.exit(2); }
  const url = process.env.SWEEP_DATABASE_URL ?? `postgresql://${process.env.PGUSER ?? require('os').userInfo().username}@localhost:5432/${database}?schema=public`;
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : undefined;
  seedTheHistory(url, only).then((m) => { console.log(JSON.stringify(m)); process.exit(0); }).catch((e) => { console.error(e?.message ?? e); process.exit(1); });
}
