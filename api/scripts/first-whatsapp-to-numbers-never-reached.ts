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
  const { ConfigService } = await import('@nestjs/config');
  const { ConfigModule } = await import('../src/config/config.module');
  const { PrismaService } = await import('../src/modules/prisma/prisma.service');
  const { StripeService } = await import('../src/modules/billing/stripe.service');
  const { PricingService } = await import('../src/modules/billing/pricing.service');
  const { WhatsAppAddOnService } = await import('../src/modules/billing/whatsapp-add-on.service');
  const { WhatsAppService } = await import('../src/modules/whatsapp/whatsapp.service');
  const { theOpeningsGoToANumberJustSaved } = await import('../src/modules/grounds/the-lead-adds-a-whatsapp-number');
  const { organisationsThatTurnedWhatsAppOn } = await import('../src/modules/whatsapp/only-where-whatsapp-is-turned-on');
  const { theNumberOnRecord } = await import('../src/modules/whatsapp/one-number-for-a-person');
  const { whereTheyAreOnWhatsApp } = await import('../src/modules/whatsapp/where-they-are-on-whatsapp');
  const { formsOfTheSameNumber } = await import('../src/modules/whatsapp/a-number-whatsapp-can-reach');
  const { QUIET_HOURS_HELD } = await import('../src/modules/whatsapp/quiet-hours-are-the-organisations');
  /* How the sender begins the reason a message waits for the morning, as the sender itself reads it. */
  const QUIET_HOURS_WORDS = QUIET_HOURS_HELD(new Date(0)).split(';')[0];

  /*
   * NOT THE SERVER (review of PR #474, 10 December). Booting the whole app ran every module's start-up hooks, some of which write, before
   * anything could stop them, so even a dry run on a hosted database could change it. Only the configuration is loaded the server's way
   * (its module has no start-up hooks); the database and the sender are built here by hand, so no hook and no timer runs. The sender is
   * built without the email service: a message WhatsApp refuses here is not emailed, because its opening already went by email when it opened.
   */
  const settings = await NestFactory.createApplicationContext(ConfigModule, { logger: ['error', 'warn'] });
  const config = settings.get(ConfigService);
  const prisma = new PrismaService() as any;
  await prisma.$connect();
  try {
    const stripe = new StripeService(config);
    const whatsapp = new WhatsAppService(config, prisma, new WhatsAppAddOnService(prisma, new PricingService(prisma, stripe), stripe));
    if (!(await whatsapp.isEnabled())) { console.log('WhatsApp is not set up on this server (its number, its keys or its switch), so nothing can go. Nothing was sent.'); return; }

    const orgs: { id: string; name: string }[] = await prisma.organization.findMany({ where: only ? { id: only } : {}, select: { id: true, name: true }, orderBy: { createdAt: 'asc' } });
    const on = await organisationsThatTurnedWhatsAppOn(prisma, whatsapp, orgs.map((o) => o.id));
    console.log(may.writes ? 'Sending.' : 'A dry run: nothing will be sent.');
    let would = 0; let went = 0; let failed = 0; let held = 0; let waiting = 0;

    for (const org of orgs) {
      if (!on.has(org.id)) { if (only) console.log(`WhatsApp is off for ${org.name}: its add-on is off and its free WhatsApp month has ended. Nothing goes until an admin turns it on at Settings, Billing.`); continue; }
      const canWriteFirst = await whatsapp.canSendFirstContact(org.id);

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

        /* What would go, from the writer itself, which only looks: it sends nothing and claims nothing. */
        const would1 = await theOpeningsGoToANumberJustSaved(prisma, whatsapp, { organizationId: org.id, phone, userId: p.userId ?? null, participantIds: places.map((x) => x.id) }, true);
        if (!would1) { lines.push(`- ${name}, number ${theEndOf(phone)}. ${why} Nothing goes now: no check-in of theirs is open on WhatsApp, or its opening was refused for a reason that trying again will not change, or it was tried as often as it may be. Their next opening goes as usual.`); continue; }
        would += would1;
        if (!may.writes) { lines.push(`- ${name}, number ${theEndOf(phone)}. ${why} The opening of ${would1} open check-in${would1 === 1 ? '' : 's'} would go now.`); continue; }
        if (!canWriteFirst) { waiting++; lines.push(`- ${name}, number ${theEndOf(phone)}. Not sent: ${FIRST_CONTACT_TEMPLATE} is not approved for this number yet.`); continue; }

        /* What became of each opening, from the sender's own answer, never from the clock: the writer is handed a sender that keeps it. */
        const results: { sent: boolean; error?: string }[] = [];
        const keeping = { isEnabled: () => whatsapp.isEnabled(), sendFor: async (o: string, to: string, t: string, ctx: any) => { const r = await whatsapp.sendFor(o, to, t, ctx); results.push(r as any); return r; } };
        await theOpeningsGoToANumberJustSaved(prisma, keeping, { organizationId: org.id, phone, userId: p.userId ?? null, participantIds: places.map((x) => x.id) });
        const r = results[0];
        if (!r) { held++; lines.push(`- ${name}, number ${theEndOf(phone)}. Nothing went: it was held back today (Groundwork already wrote to them first today, or they said "Not now"), or another copy is sending it now. Run this again tomorrow.`); }
        else if (r.sent) { went++; lines.push(`- ${name}, number ${theEndOf(phone)}. Sent.`); }
        else if (String(r.error ?? '').startsWith(QUIET_HOURS_WORDS)) { held++; lines.push(`- ${name}, number ${theEndOf(phone)}. Held for quiet hours; it goes at 7am where the organisation is.`); }
        else { failed++; lines.push(`- ${name}, number ${theEndOf(phone)}. Not sent: "${r.error ?? 'no reason written'}".`); }
      }
      if (!lines.length) continue;
      console.log(`\n${org.name} (${org.id})${canWriteFirst ? '' : `. Its number cannot send ${FIRST_CONTACT_TEMPLATE} yet, so nothing will be sent here until it is approved and listed`}:`);
      for (const l of lines) console.log(l);
    }
    if (!may.writes) { console.log(`\n${would} opening${would === 1 ? '' : 's'} would go. This was a dry run. Nothing was sent. Add --write to send.`); return; }
    console.log(`\n${went} sent, ${held} held, ${failed} not sent, and ${waiting} waiting for ${FIRST_CONTACT_TEMPLATE} to be approved.`);
  } finally {
    await prisma.$disconnect();
    await settings.close();
  }
}

if (require.main === module) main().then(() => process.exit(0)).catch((err) => { console.error(err?.message ?? err); process.exit(2); });
