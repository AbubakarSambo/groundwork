/**
 * THE SUITES, OFFERED ONCE AT THE START (Hafsah, 19 December 2026: "Don't start every suite switched on, some orgs don't want it. But
 * let's nudge to switch on at the start").
 *
 * A new organisation starts with every suite off. The first time an admin talks to Ask there (on the web, WhatsApp or email; the setup
 * save no longer offers it, because writing it held the save about 11 seconds, D25-7),
 * Groundwork says once which suites are off and what each would do for this office, offers to switch on
 * whichever they name, and points to the Suites page. It is an offer parked like any other (an AssistantProposal of its own kind): their
 * reply is read by the model for the suites they name, and each is switched on through the same road as "Switch on equipment"
 * (a-suite-switched-by-talking.ts, a-suite-set-up-by-talking.ts, both writing through SuitesService). It is never a gate.
 *
 * Once only, for each admin: never again once it has been offered to them (answered, said no to, or let go), and never once any suite in
 * the organisation has been switched on or off by anybody. The model writes the words; with no model, one plain sentence is built from the
 * suites' own names.
 */
import { SUITES, aSuitesLine, suiteOf, type Suite, type SuiteKey } from '../suites/the-ten-suites';

export const SUITES_OFFER_KIND = 'suites_offer';

type Extract = (system: string, messages: { role: 'user'; content: string }[], tool: any, opts?: any) => Promise<any>;

/** Only what is read here. Kept narrow so this file can be tested without a database. */
export interface ThePrisma {
  organizationMembership: { findUnique: (a: any) => Promise<{ role: string } | null> };
  organizationSuite: { findFirst: (a: any) => Promise<{ id: string } | null> };
  assistantProposal: { findFirst: (a: any) => Promise<{ id: string } | null>; create: (a: any) => Promise<{ id: string }> };
  organization: { findUnique: (a: any) => Promise<{ name: string } | null> };
  ground?: { findMany: (a: any) => Promise<{ label: string | null }[]> };
}

const KEYS = SUITES.map((s) => s.key);

/**
 * Whether this person is offered the suites now: an admin (who may switch every suite on), in an organisation where nobody has switched
 * any suite on or off yet, who has never been offered them. A read that fails says no.
 */
export async function theyAreOfferedTheSuites(prisma: ThePrisma, at: { organizationId: string; userId: string; who: string }): Promise<boolean> {
  try {
    const m = await prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId: at.userId, organizationId: at.organizationId } }, select: { role: true } });
    if (m?.role !== 'ADMIN') return false;
    const touched = await prisma.organizationSuite.findFirst({ where: { organizationId: at.organizationId, suite: { in: KEYS } }, select: { id: true } });
    if (touched) return false;
    const offered = await prisma.assistantProposal.findFirst({ where: { organizationId: at.organizationId, personExternalId: at.who, kind: SUITES_OFFER_KIND }, select: { id: true } });
    return !offered;
  } catch {
    return false;
  }
}

export const OFFER_PROMPT = `You are Groundwork, the assistant of a new organisation, writing to one of its admins. Every one of the organisation's tools (its suites) is switched off. Write one or two plain sentences that say these tools are switched off, say in a few words what each would do for this office, offer to switch on whichever they name, and say they can also switch them on themselves on the Suites page.

Write the way a sharp, friendly colleague talks. Plain, full sentences that somebody with basic English understands. No colons joining pieces, no lists, no headings, no exclamation marks, no "I'd be happy to". Name each tool by the name given, and say what it does for an office like this one, using what the office does where it helps. Never promise anything a tool does not do. Do not greet them and do not say who you are.`;

const OFFER_SCHEMA = {
  name: 'the_suites_offered',
  description: 'The one or two sentences offering to switch the tools on.',
  input_schema: { type: 'object', properties: { says: { type: 'string' } }, required: ['says'] },
};

/** The plain sentence when the model is not reached: the names, the offer and the page. */
export function theOfferWithNoModel(off: Suite[]): string {
  const names = off.map((s) => s.name.toLowerCase());
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '';
  return `Your tools are all switched off for now. They are ${list}. Tell me which ones you want, and I will switch them on, or switch them on yourself on the Suites page.`;
}

/** The offer, written by the model from the suites and what the office does. */
export async function theOfferWritten(extract: Extract | undefined, about: { office: string | null; checkIns: string[] }, off: Suite[] = [...SUITES]): Promise<string> {
  if (typeof extract === 'function') {
    const content = [
      about.office ? `The organisation is ${about.office}.` : '',
      about.checkIns.length ? `Its check-ins so far are ${about.checkIns.map((c) => `"${c}"`).join(', ')}.` : '',
      'The tools, all switched off, each with what it does:',
      ...off.map((s) => `- ${s.name}. ${aSuitesLine(s, about.office)}`),
    ].filter(Boolean).join('\n');
    const raw = await extract(OFFER_PROMPT, [{ role: 'user', content }], OFFER_SCHEMA, { thinkingBudget: 256 }).catch(() => null);
    const says = typeof raw?.says === 'string' ? raw.says.replace(/\s+/g, ' ').trim() : '';
    if (says) return says;
  }
  return theOfferWithNoModel(off);
}

/** The offer for this person, written and parked, or null when they are not offered it now. `words` is what they typed as they set up, so a policy pasted there is read when the suites are set up and is never asked for again. */
export async function theSuitesOfferedAtTheStart(prisma: ThePrisma, extract: Extract | undefined, at: { organizationId: string; userId: string; who: string; words?: string }): Promise<string | null> {
  if (!(await theyAreOfferedTheSuites(prisma, at))) return null;
  const [org, grounds] = await Promise.all([
    prisma.organization.findUnique({ where: { id: at.organizationId }, select: { name: true } }).catch(() => null),
    Promise.resolve(prisma.ground?.findMany({ where: { organizationId: at.organizationId }, select: { label: true }, take: 5, orderBy: { createdAt: 'asc' } })).catch(() => []),
  ]);
  const says = await theOfferWritten(extract, { office: org?.name ?? null, checkIns: (grounds ?? []).map((g) => g.label ?? '').filter(Boolean) });
  await prisma.assistantProposal.create({ data: { organizationId: at.organizationId, personExternalId: at.who, kind: SUITES_OFFER_KIND, summary: says, payload: { offered: KEYS, ...(at.words?.trim() ? { words: at.words.trim() } : {}) } } });
  return says;
}

export const ANSWER_PROMPT = `An admin wants some of their organisation's tools switched on, set up or changed: Groundwork offered them and this is the reply, or this is the admin asking. Read it and say which of the offered tools they want this for now, by meaning: "the stock list", "inventory" or "supplies" is the Stock list, "laptops" is Equipment, "leave" is Leave requests, "all of them" is every one. Their rules or their policies, set up without saying which ("set up our rules from the policies I pasted"), are leave, spending, time sheets and performance reviews. Give none when they say no, not now, later, or name nothing. Say whether they turn the tools down (no, not now, later, leave them off): a message about anything else, such as a file, a check-in or a question, turns nothing down. Give in off, and never in suites, the tools they want switched off or stopped, every one of them ("turn off equipment, the stock list and time sheets" is three). Also say whether they want invoices switched on or followed, which is not one of the tools.`;

const ANSWER_SCHEMA = {
  name: 'the_suites_they_want',
  description: 'Which offered tools they want switched on now.',
  input_schema: { type: 'object', properties: { suites: { type: 'array', items: { type: 'string', enum: KEYS } }, off: { type: 'array', items: { type: 'string', enum: KEYS } }, declines: { type: 'boolean' }, invoices: { type: 'boolean' } }, required: ['suites', 'declines'] },
};

/** `off` is every one they want switched off. `aboutThem` is false when the message neither named a tool nor turned them down, so it is about something else. */
export interface TheSuitesWanted { suites: SuiteKey[]; off?: SuiteKey[]; invoices: boolean; aboutThem?: boolean }

/** The suites their words name, in the order the Suites page lists them, and whether they named invoices; null when the model was not reached. */
export async function theSuitesTheyWant(extract: Extract | undefined, offered: SuiteKey[], reply: string): Promise<TheSuitesWanted | null> {
  if (typeof extract !== 'function') return null;
  const content = [
    'The tools offered:',
    ...offered.map((k) => suiteOf(k)).filter(Boolean).map((s) => `- ${s!.key}: ${s!.name}. ${aSuitesLine(s!)}`),
    '',
    `What they wrote: "${String(reply ?? '').slice(0, 12000)}"`,
  ].join('\n');
  const raw = await extract(ANSWER_PROMPT, [{ role: 'user', content }], ANSWER_SCHEMA, { thinkingBudget: 128 }).catch(() => null);
  if (!raw || !Array.isArray(raw.suites)) return null;
  const off = KEYS.filter((k) => offered.includes(k) && Array.isArray(raw.off) && raw.off.includes(k));
  const named = new Set(raw.suites.filter((k: unknown) => typeof k === 'string' && offered.includes(k as SuiteKey) && !off.includes(k as SuiteKey)));
  return { suites: KEYS.filter((k) => named.has(k)), ...(off.length ? { off } : {}), invoices: raw.invoices === true, aboutThem: named.size > 0 || off.length > 0 || raw.invoices === true || raw.declines !== false };
}

/** A no: nothing changes, and where to find them later is said. */
export const LEFT_OFF = 'All right. I have left them switched off. You can switch any of them on later by asking me, or on the Suites page.';
