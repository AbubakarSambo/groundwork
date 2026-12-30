import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { aDayInItsZone } from '../board/a-day-said-in-full';

/**
 * WHAT SOMEBODY IN NO CHECK-IN SENDS, AND WHO HAS IT (channels month, run 9, R9-16).
 *
 * Somebody on the list who is in no check-in that is running can still write, by WhatsApp, by email or in Ask. What they send is passed on, and
 * kept as a row of InboundForward, the one record of it. Two things are read from that one place:
 *
 *  - who it goes to: the person they report to on the list, or else the organisation's admins. Ask passed it to the
 *    manager and the email door passed it to the admins, so the same update reached different people by the road it came in on.
 *  - what they sent, for themselves to ask about. Joseph asked "Did the meter report I sent on Monday reach you?" and was told only that his
 *    question had been passed on, because nothing he could ask read what he had sent. Now Ask reads his own rows: the day, the subject, the files,
 *    and who has it. Only his own: nobody reads another person's here.
 *
 * Plain functions over prisma, so Ask and the mail door read the same rows without importing each other.
 */

export type WhoHasIt = { first: string; name: string; email: string };

/**
 * Who hears what this person sends while in no check-in: their manager on the list, or else the organisation's admins. Empty when nobody can be
 * told, and empty for an admin, who is where such messages go. Nobody is ever passed their own message (channels month, run 10, R10-5: Amani,
 * Tumaini's only admin, gave Joseph's and Faith's addresses for his waiting Monday set-up, read "I have passed this to Amani Otieno", and was
 * emailed his own message). Whether a message is for a set-up waiting on them is the reading's to say, never this rule's (run 11, R11-1:
 * Halima had asked how often to get updates, and her billing update by email then reached nobody).
 */
export async function whoAnUpdateGoesTo(prisma: any, organizationId: string, personId: string | null, fromAddress: string | null = null): Promise<WhoHasIt[]> {
  const found: any = personId ? await Promise.resolve(prisma.person.findFirst({ where: { id: personId, organizationId }, select: { managerExternalId: true, externalId: true, email: true, linkedUserId: true } })).catch(() => null) : null;
  /* The address it came from is the sender too, on the list or not (channels month, run 12, R12-8: Neha, her organisation's only admin, wrote
     from an address the door did not know as hers, and was passed her own email). */
  const me: any = found ?? (fromAddress ? { email: fromAddress } : null);
  const admins: any[] = (await Promise.resolve(prisma.user?.findMany?.({ where: { organizationId, role: 'ADMIN', deletedAt: null }, select: { id: true, firstName: true, lastName: true, email: true } })).catch(() => [])) ?? [];
  const isMe = (id: unknown, email: unknown) => !!me && ((!!me.linkedUserId && id === me.linkedUserId) || (!!me.email && !!email && String(email).toLowerCase() === String(me.email).toLowerCase()));
  if (admins.some((a) => isMe(a.id, a.email))) return [];
  const manager: any = me?.managerExternalId ? await Promise.resolve(prisma.person.findFirst({ where: { organizationId, externalId: me.managerExternalId, active: true }, select: { displayName: true, email: true } })).catch(() => null) : null;
  if (manager?.email && !isMe(null, manager.email)) {
    const name = String(manager.displayName ?? '').trim();
    return [{ first: name.split(' ')[0] ?? '', name, email: manager.email }];
  }
  return admins.filter((a) => a.email).map((a) => ({ first: a.firstName ?? '', name: [a.firstName, a.lastName].filter(Boolean).join(' ').trim(), email: a.email }));
}

/**
 * Who has it, in one phrase, always by name: the one person, or the admins by name and as the admins of the organisation (the 21 December demo
 * run: Tunde and Ngozi, in no check-in, read "I have passed this on to the people who run Groundwork at Halden Abuja", which named nobody).
 * Only with no name on record is it "the admins of" the organisation alone. Every road that says who has it says it from here.
 */
export function whoHasItSaid(to: { name: string }[], organisation: string | null): string {
  const names = to.map((t) => String(t.name ?? '').trim()).filter(Boolean);
  const admins = `the admins of ${organisation || 'your organisation'}`;
  if (to.length === 1 && names.length === 1) return names[0];
  if (!names.length) return admins;
  return `${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`}, ${admins}`;
}

const HOW_IT_CAME: Record<string, string> = { whatsapp: 'a WhatsApp message', ask: 'a message here' };

/**
 * What this person sent that no check-in held, newest first, in plain sentences for Ask to answer from. Null when there is nothing. Each says
 * the day, what it was, its files, who has it, and its words. Their own words are theirs to read however old (channels month, run 9, R9-28:
 * only the last month was read, so Halima's 9.8 million of 25 January was gone by the end of February, and Ask said there were no figures).
 */
export async function whatYouSentThatNoCheckInHeld(prisma: any, organizationId: string, personId: string | null, readBy: string | null = null): Promise<string | null> {
  if (!personId) return null;
  const me: any = await Promise.resolve(prisma.person.findFirst({ where: { id: personId, organizationId }, select: { email: true, phone: true } })).catch(() => null);
  const addresses = [me?.email, me?.phone].filter((a): a is string => !!a);
  const rows: any[] = (await Promise.resolve(prisma.inboundForward?.findMany?.({
    where: { organizationId, OR: [{ personId }, ...(addresses.length ? [{ fromAddress: { in: addresses } }] : [])], status: { in: ['NO_CHECK_IN', 'KEPT_FOR_THE_LEAD'] } },
    orderBy: { receivedAt: 'desc' }, take: 20, select: { personId: true, fromAddress: true, toAddress: true, subject: true, body: true, attachments: true, receivedAt: true, groundId: true },
  })).catch(() => [])) ?? [];
  /* Read for somebody else (the lead's risks and patterns), only what was passed to that reader (whoWasPassedIt, D-033). */
  if (readBy) {
    const reader = { userId: readBy, email: await theReadersAddress(prisma, readBy) };
    const passed = whoWasPassedIt(prisma, organizationId);
    const theirs: any[] = [];
    for (const r of rows) if (await passed({ ...r, personId }, reader)) theirs.push(r);
    rows.splice(0, rows.length, ...theirs);
  }
  if (!rows.length) return null;
  const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const org: any = await Promise.resolve(prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } })).catch(() => null);
  const to = whoHasItSaid(await whoAnUpdateGoesTo(prisma, organizationId, personId), org?.name ?? null);
  const lines: string[] = [];
  for (const r of rows) {
    const day = new Date(r.receivedAt).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: zone });
    const what = HOW_IT_CAME[String(r.toAddress)] ?? `an email${r.subject && !/^A message from /.test(r.subject) ? ` with the subject "${String(r.subject).replace(/^(?:(?:re|fwd?|fw)\s*:\s*)+/i, '')}"` : ''}`;
    const files = (Array.isArray(r.attachments) ? r.attachments : []).map((a: any) => String(a?.fileName ?? '')).filter(Boolean);
    const lead: any = r.groundId ? await Promise.resolve(prisma.ground.findUnique({ where: { id: r.groundId }, select: { initiator: { select: { firstName: true, lastName: true } } } })).catch(() => null) : null;
    const hasIt = lead?.initiator ? [lead.initiator.firstName, lead.initiator.lastName].filter(Boolean).join(' ') : to;
    const words = String(r.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 400);
    lines.push(`On ${day} you sent ${what}${files.length ? `, with ${files.length === 1 ? 'the file' : 'the files'} ${files.join(', ')}` : ''}. No check-in was running for you, so it was passed to ${hasIt}.${words ? ` It said, "${words}"` : ''}`);
  }
  return lines.join('\n');
}

/** One message that came in with no check-in to hold it: who sent it, when, and one full sentence that says it. */
export interface AMessageThatCameIn { from: string; on: Date; said: string }

/**
 * WHO HAS WHAT CAME IN WITH NO CHECK-IN TO HOLD IT, AND NOBODY ELSE (20-day run, day 01, D-033). Tomas, in no check-in, told his own assistant
 * on WhatsApp that Aisha's test phone was bought. It was passed to Wanjiru, his manager, and he was told so. Brian, another admin, then asked
 * how Aisha was doing and was quoted Tomas's words: every admin read every such message, whoever it had gone to. What somebody tells their
 * assistant is theirs; what is passed on is read by the people it was passed to, and by nobody else.
 *
 * Who it was passed to has one owner, the rule that passed it (whoAnUpdateGoesTo): their manager on the list, or else the admins. One kept on
 * a check-in went to whoever runs it. Every reader of these rows for somebody other than the sender asks this, so no reader can serve more.
 */
export function whoWasPassedIt(prisma: any, organizationId: string): (row: { personId?: string | null; fromAddress?: string | null; groundId?: string | null }, reader: { userId: string; email: string | null }) => Promise<boolean> {
  const went = new Map<string, Promise<string[]>>();
  const leads = new Map<string, Promise<string | null>>();
  return async (row, reader) => {
    if (row.groundId) {
      if (!leads.has(row.groundId)) leads.set(row.groundId, Promise.resolve(prisma.ground?.findUnique?.({ where: { id: row.groundId }, select: { initiatorId: true } })).then((g: any) => g?.initiatorId ?? null, () => null));
      return (await leads.get(row.groundId)) === reader.userId;
    }
    const key = `${row.personId ?? ''}|${String(row.fromAddress ?? '').toLowerCase()}`;
    if (!went.has(key)) went.set(key, whoAnUpdateGoesTo(prisma, organizationId, row.personId ?? null, row.fromAddress ?? null).then((to) => to.map((t) => String(t.email).toLowerCase()), () => []));
    return !!reader.email && (await went.get(key)!).includes(reader.email.toLowerCase());
  };
}

/** The reader's own address, which whoever it went to is named by. */
async function theReadersAddress(prisma: any, userId: string): Promise<string | null> {
  const u: any = await Promise.resolve(prisma.user?.findUnique?.({ where: { id: userId }, select: { email: true } })).catch(() => null);
  return u?.email ?? null;
}

/**
 * WHAT CAME IN WITH NO CHECK-IN TO HOLD IT THAT WAS PASSED TO YOU (channels week 1, run 3; month run 9, R9-30; day 01, D-033). Faith's update
 * and Halima's billing spend were emailed to Amani, and Ask read them. Amani then asked for a January report and read "I have nothing to write
 * this report from yet", because the report read only check-ins and documents. This is the one read of those rows, for Ask and for a report
 * on request alike: only what was passed to this reader (whoWasPassedIt), newest first, each said once with the sender's name, the day, the
 * subject, the files and the words. `within` holds it to a time: Ask reads the last month, a report the period it covers.
 */
export async function whatWasPassedToYou(
  prisma: any, organizationId: string, userId: string, within: { from?: Date | null; to?: Date | null } = {}, take = 20,
): Promise<AMessageThatCameIn[]> {
  const receivedAt = { ...(within.from ? { gte: within.from } : {}), ...(within.to ? { lte: within.to } : {}) };
  const found: any[] = (await Promise.resolve(prisma.inboundForward?.findMany?.({
    where: { organizationId, groundId: null, status: { in: ['KEPT_FOR_THE_LEAD', 'NO_CHECK_IN'] }, ...(Object.keys(receivedAt).length ? { receivedAt } : {}) },
    orderBy: { receivedAt: 'desc' }, take: take * 5, select: { personId: true, fromAddress: true, toAddress: true, subject: true, body: true, attachments: true, receivedAt: true },
  })).catch(() => [])) ?? [];
  const reader = { userId, email: await theReadersAddress(prisma, userId) };
  const passed = whoWasPassedIt(prisma, organizationId);
  const rows: any[] = [];
  for (const r of found) if (rows.length < take && (await passed(r, reader))) rows.push(r);
  if (!rows.length) return [];
  const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  const people: any[] = (await Promise.resolve(prisma.person?.findMany?.({ where: { organizationId }, select: { id: true, displayName: true, email: true, phone: true } })).catch(() => [])) ?? [];
  const nameOf = (r: any): string => {
    const address = String(r.fromAddress ?? '').trim().toLowerCase();
    const p = people.find((x) => x.id === r.personId) ?? people.find((x) => address && (String(x.email ?? '').toLowerCase() === address || String(x.phone ?? '') === r.fromAddress));
    return String(p?.displayName ?? '').trim() || String(r.fromAddress ?? 'somebody');
  };
  return rows.map((r) => {
    const on = new Date(r.receivedAt);
    const day = aDayInItsZone(on, zone, true);
    const from = nameOf(r);
    const subject = String(r.subject ?? '').replace(/^(?:(?:re|fwd?|fw)\s*:\s*)+/i, '').trim();
    const what = ({ whatsapp: 'a WhatsApp message', ask: 'a message to Groundwork' } as Record<string, string>)[String(r.toAddress)] ?? `an email${subject && !/^A message from /.test(subject) ? ` with the subject "${subject}"` : ''}`;
    const files = (Array.isArray(r.attachments) ? r.attachments : []).map((a: any) => String(a?.fileName ?? '')).filter(Boolean);
    const words = String(r.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 600);
    return { from, on, said: `On ${day}, ${from} sent ${what}${files.length ? `, with ${files.length === 1 ? 'the file' : 'the files'} ${files.join(', ')}` : ''}.${words ? ` It said, "${words}"` : ''}` };
  });
}
