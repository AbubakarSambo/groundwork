/**
 * THE FIRST WHATSAPP MESSAGE, FOR EVERYONE WHOSE NUMBER WAS SAVED AND NEVER REACHED (a pilot client, 10 December 2026).
 *
 * Groundwork's first message to a number must go as the template groundwork_first_contact. While that template was not approved, every
 * opening to a new number was refused and written down as not sent. Saving a number sends the opening once (theOpeningsGoToANumberJustSaved),
 * and a refused try used to count as "already told", so nobody was tried again. That is fixed in the sender. This run catches up the people
 * it left behind, once, through the same writer a saved number runs:
 *
 *  - every organisation WhatsApp is on for, or only the one given with --organisation <id>;
 *  - every person still on a check-in there, with a number saved, that nothing has ever gone to and nothing has come from;
 *  - the opening of their check-in that is open now and asks on WhatsApp goes there, as Groundwork's first contact. A person with no check-in
 *    open now gets nothing from this run; their next opening goes as usual.
 * The sender keeps every rule it always keeps: quiet hours, STOP, the day's one routine message. Run twice, it sends nothing twice: once a
 * message has gone to a number, that number is no longer "never reached".
 *
 * It refuses to send for an organisation whose number cannot send groundwork_first_contact yet, because every message would be refused again.
 *
 * A dry run by default. On a hosted database, --hosted-database alone is a dry run, and --hosted-database --write asks for the database's
 * host name to be typed back and sends only when it matches. Phone numbers are shown by their last three digits only.
 *
 *   DATABASE_URL='<address>' npx ts-node -P tsconfig.json --transpile-only scripts/first-whatsapp-to-numbers-never-reached.ts --hosted-database --organisation <id>
 */
import * as readline from 'readline';
import { theTypedHostMatches } from '../journey/stamp-said-word-for-word';
import { whatThisRunMayDo } from './re-read-existing-check-ins';

const FIRST_CONTACT_TEMPLATE = 'groundwork_first_contact';

/** The last three digits, so the output can be passed on. */
export function theEndOf(phone: string): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  return digits.length > 3 ? `ending ${digits.slice(-3)}` : 'a short number';
}

function askOnTheKeyboard(question: string): Promise<string | null> {
  if (!process.stdin.isTTY) return Promise.resolve(null);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer); }));
}

async function main() {
  const args = process.argv.slice(2);
  const url = process.env.DATABASE_URL ?? '';
  const may = whatThisRunMayDo(url, args);
  if (may.refused) { console.log(may.why); process.exit(1); }
  if (may.mustTypeTheHostBack) {
    const typed = await askOnTheKeyboard(`To send from the server that uses the database at ${may.host}, type its host name exactly: `);
    if (!theTypedHostMatches(typed, may.host)) { console.log('The host name typed back did not match the database, so nothing was sent.'); process.exit(1); }
  }
  const at = args.indexOf('--organisation');
  const only = at >= 0 ? (args[at + 1] ?? null) : null;

  /* Loaded only after the checks above, so a refused run never opens the database. */
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('../src/app.module');
  const { PrismaService } = await import('../src/modules/prisma/prisma.service');
  const { WhatsAppService } = await import('../src/modules/whatsapp/whatsapp.service');
  const { theOpeningsGoToANumberJustSaved } = await import('../src/modules/grounds/the-lead-adds-a-whatsapp-number');
  const { organisationsThatTurnedWhatsAppOn } = await import('../src/modules/whatsapp/only-where-whatsapp-is-turned-on');
  const { theNumberOnRecord } = await import('../src/modules/whatsapp/one-number-for-a-person');
  const { whereTheyAreOnWhatsApp } = await import('../src/modules/whatsapp/where-they-are-on-whatsapp');
  const { formsOfTheSameNumber } = await import('../src/modules/whatsapp/a-number-whatsapp-can-reach');

  const { SchedulerRegistry } = await import('@nestjs/schedule');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  /* The server's timed sweeps start with the app. This run is not a second server, so they stop before anything is read or sent. */
  const timers = app.get(SchedulerRegistry);
  for (const job of timers.getCronJobs().values()) job.stop();
  for (const name of timers.getIntervals()) timers.deleteInterval(name);
  for (const name of timers.getTimeouts()) timers.deleteTimeout(name);
  try {
    const prisma = app.get(PrismaService) as any;
    const whatsapp = app.get(WhatsAppService);
    if (!(await whatsapp.isEnabled())) { console.log('WhatsApp is not set up on this server (its number, its keys or its switch), so nothing can go. Nothing was sent.'); return; }

    const orgs: { id: string; name: string }[] = await prisma.organization.findMany({ where: only ? { id: only } : {}, select: { id: true, name: true }, orderBy: { createdAt: 'asc' } });
    const on = await organisationsThatTurnedWhatsAppOn(prisma, whatsapp, orgs.map((o) => o.id));
    console.log(may.writes ? 'Sending.' : 'A dry run: nothing will be sent.');
    let would = 0; let went = 0; let failed = 0; let held = 0; let waiting = 0;

    for (const org of orgs) {
      if (!on.has(org.id)) { if (only) console.log(`WhatsApp is off for ${org.name}: its add-on is off and its free WhatsApp month has ended. Nothing goes until an admin turns it on at Settings, Billing.`); continue; }
      const approved = await whatsapp.approvedFor(org.id, 'theirs');
      const canWriteFirst = approved.includes(FIRST_CONTACT_TEMPLATE);

      const participants: any[] = await prisma.groundParticipant.findMany({
        where: { leftAt: null, ground: { organizationId: org.id } },
        select: { id: true, email: true, userId: true, nameGiven: true, user: { select: { firstName: true, phoneNumber: true } } },
      });
      /* One line per person: their places on every check-in here, under their sign-in, else their address. */
      const people = new Map<string, any[]>();
      for (const p of participants) {
        const key = p.userId ?? String(p.email ?? '').toLowerCase();
        if (!key) continue;
        people.set(key, [...(people.get(key) ?? []), p]);
      }
      const lines: string[] = [];
      for (const places of people.values()) {
        const p = places[0];
        const phone = (await theNumberOnRecord(prisma, org.id, { userId: p.userId ?? null, email: p.email }).catch(() => null)) ?? p.user?.phoneNumber ?? null;
        if (!phone || (await whereTheyAreOnWhatsApp(prisma, phone)) !== 'not-connected') continue;
        const name = (p.user?.firstName || p.nameGiven || 'Someone').toString().trim();
        const lastTry = await prisma.whatsAppSend.findFirst({ where: { phone: { in: formsOfTheSameNumber(phone) }, failedAt: { not: null } }, orderBy: { createdAt: 'desc' }, select: { error: true, createdAt: true } });
        const why = lastTry ? `The last try, on ${new Date(lastTry.createdAt).toISOString().slice(0, 10)}, was not sent: "${lastTry.error ?? 'no reason written'}".` : 'Nothing was ever tried.';

        /* What would go, from the writer itself: a dry run hands it a sender that only notes the call. */
        const noted: string[] = [];
        const dry = { isEnabled: async () => true, sendFor: async (_o: string, _to: string, _t: string, ctx: any) => { noted.push(ctx?.checkInId ?? ''); return { sent: false }; } };
        await theOpeningsGoToANumberJustSaved(prisma, dry, { organizationId: org.id, phone, userId: p.userId ?? null, participantIds: places.map((x) => x.id) });
        if (!noted.length) { lines.push(`- ${name}, number ${theEndOf(phone)}. ${why} No check-in of theirs is open now on WhatsApp, so nothing goes; their next opening goes as usual.`); continue; }
        would += noted.length;
        if (!may.writes) { lines.push(`- ${name}, number ${theEndOf(phone)}. ${why} The opening of ${noted.length} open check-in${noted.length === 1 ? '' : 's'} would go now.`); continue; }
        if (!canWriteFirst) { waiting++; lines.push(`- ${name}, number ${theEndOf(phone)}. Not sent: ${FIRST_CONTACT_TEMPLATE} is not approved for this number yet.`); continue; }

        const startedAt = new Date();
        await theOpeningsGoToANumberJustSaved(prisma, whatsapp, { organizationId: org.id, phone, userId: p.userId ?? null, participantIds: places.map((x) => x.id) });
        const row = await prisma.whatsAppSend.findFirst({ where: { phone: { in: formsOfTheSameNumber(phone) }, createdAt: { gte: startedAt } }, orderBy: { createdAt: 'desc' }, select: { sentAt: true, error: true, kind: true } });
        if (row?.sentAt) { went++; lines.push(`- ${name}, number ${theEndOf(phone)}. Sent.`); }
        else if (row && String(row.kind ?? '').endsWith(':quiet-hours')) { held++; lines.push(`- ${name}, number ${theEndOf(phone)}. Held for quiet hours; it goes at 7am where the organisation is.`); }
        else if (row) { failed++; lines.push(`- ${name}, number ${theEndOf(phone)}. Not sent: "${row.error ?? 'no reason written'}".`); }
        else { held++; lines.push(`- ${name}, number ${theEndOf(phone)}. Held back today (Groundwork already wrote to them first today, or they said "Not now"). Run this again tomorrow.`); }
      }
      if (!lines.length) continue;
      console.log(`\n${org.name} (${org.id})${canWriteFirst ? '' : `. Its number cannot send ${FIRST_CONTACT_TEMPLATE} yet, so nothing will be sent here until it is approved and listed`}:`);
      for (const l of lines) console.log(l);
    }
    if (!may.writes) { console.log(`\n${would} opening${would === 1 ? '' : 's'} would go. This was a dry run. Nothing was sent. Add --write to send.`); return; }
    console.log(`\n${went} sent, ${held} held, ${failed} not sent, and ${waiting} waiting for ${FIRST_CONTACT_TEMPLATE} to be approved.`);
  } finally {
    await app.close();
  }
}

if (require.main === module) main().then(() => process.exit(0)).catch((err) => { console.error(err?.message ?? err); process.exit(2); });
