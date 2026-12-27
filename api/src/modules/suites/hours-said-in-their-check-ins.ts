import type { PrismaService } from '../prisma/prisma.service';
import { lagosDay, lagosMonday } from './the-time-sheet-rules';

/**
 * THE HOURS SOMEBODY ALREADY SAID THIS WEEK IN THEIR CHECK-INS (Hafsah, the Busara brief, B3.5: "each person's hours are drafted from what they
 * said", and "Confirm, don't fill in"). "Two days on the baseline, about 12 hours, and 3 hours on Naivas on Tuesday" was in the check-in, and the
 * week was still drafted by sharing out the hours the organisation asks for.
 *
 * THE MODEL READS WHAT THEY SAID, AND A FIXED RULE DECIDES WHAT IS USED, because hours are billed. An amount is used only where the words are in
 * their message word for word, the amount is a possible one, any amounts written in figures in those words agree with it, and the day is one of
 * this week's days up to the day they said it. Everything is said back to them, and nothing is kept without their yes.
 *
 * Read for this person only, for their own time sheet only (decision 10).
 */
export const HOURS_SAID_PROMPT_KEY = 'time-sheets.hours-said-in-their-check-ins';

export const HOURS_SAID_PROMPT = `You read what one person said in their check-ins this week, and list the hours they said they worked, so that their time sheet can be drafted for them to confirm.

- Give an entry only where they say how many hours they themselves worked on something. Hours somebody else worked, hours planned for later, opening hours, how late something is and the length of a meeting they did not say they were in are not entries.
- Never work out an amount they did not say. "Two days on Naivas" or "most of the week" is not a number of hours, so it is not an entry.
- Copy the words that say it from the message exactly as they are written.
- Give the hours as a number, so an hour and a half is 1.5.
- Give the client or project by its number in the list, only when their words, or the check-in they said it in, make it plain which one it is. Read what they mean: people often call a project by its partner, or by part of either name, so "the Mavuno work" is the project whose partner is Mavuno Trust. Where it could be two of them, leave it out.
- Give the day only when they say it, or say today or yesterday, worked out from the day of the message. Where one amount is for the whole week or for several days together, or they do not say the day, leave the day out.
- When they correct an amount later, give only the amount as it stands at the end. When the same hours are said twice, give them once.

When they say no hours, give no entries.`;

export const HOURS_SAID_SCHEMA = {
  name: 'the_hours_they_said',
  description: 'The hours this person said they worked, from their own words.',
  input_schema: {
    type: 'object',
    properties: {
      entries: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            message: { type: 'integer', description: 'The number of the message that says it.' },
            words: { type: 'string', description: 'The words that say it, copied exactly.' },
            hours: { type: 'number', description: 'How many hours.' },
            client: { type: 'integer', description: 'The number of the client or project on the list. Left out when it is not plain.' },
            day: { type: 'string', description: 'The day as YYYY-MM-DD. Left out when they do not say one day.' },
          },
          required: ['message', 'words', 'hours'],
        },
      },
    },
    required: ['entries'],
  },
};

/** `onDay` null: they said an amount and no one day. `client` null: it was not plain what it was for. */
export interface HoursTheySaid { client: string | null; onDay: string | null; hours: number; words: string; saidOn: string }

type Engine = { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}.,]+/gu, ' ').trim();

/** The fixed rule: which of what the model read is used. */
export function theHoursThatCount(read: unknown, messages: { content: string; day: string }[], clients: string[], weekOf: string): HoursTheySaid[] {
  const out: HoursTheySaid[] = [];
  for (const e of Array.isArray(read) ? (read as any[]) : []) {
    const m = Number.isInteger(e?.message) ? messages[e.message - 1] : undefined;
    const words = String(e?.words ?? '').trim();
    if (!m || !plain(words) || !plain(m.content).includes(plain(words))) continue;
    const minutes = Math.round(Number(e.hours) * 60);
    if (!(minutes >= 15 && minutes <= 7 * 24 * 60)) continue;
    /* Written in figures beside the word for hours, the amount is theirs and not the model's: "6 hours" is never read as 8. */
    const inFigures = [...words.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:hours?|hrs?|h)\b(?:\s*(?:and\s*)?(\d{1,2})\s*(?:minutes?|mins?))?/gi)].map((x) => Math.round(Number(x[1].replace(',', '.')) * 60) + Number(x[2] ?? 0));
    if (inFigures.length && !inFigures.includes(minutes) && inFigures.reduce((a, b) => a + b, 0) !== minutes) continue;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(e.day ?? '') ? String(e.day) : null;
    if (day && (day < weekOf || day > m.day)) continue;
    if (day && minutes > 24 * 60) continue;
    out.push({ client: Number.isInteger(e.client) ? clients[e.client - 1] ?? null : null, onDay: day, hours: minutes / 60, words: words.replace(/\s+/g, ' '), saidOn: m.day });
  }
  return out;
}

/** What they said this week, read once. An empty list when they said none; null when it could not be read, so nobody is told they said none. */
export async function theHoursTheySaidThisWeek(
  prisma: PrismaService, engine: Engine, prompts: Prompts,
  who: { organizationId: string; userId: string; clients: string[]; partners?: Record<string, string> }, now: Date = new Date(),
): Promise<HoursTheySaid[] | null> {
  const weekOf = lagosMonday(now);
  const turns: any[] | null = await Promise.resolve((prisma as any).conversationTurn?.findMany?.({
    where: { role: 'PERSON', createdAt: { gte: new Date(`${weekOf}T00:00:00.000+01:00`), lte: now }, checkIn: { isSetup: false, participant: { userId: who.userId }, ground: { organizationId: who.organizationId } } },
    orderBy: { createdAt: 'asc' }, take: 80,
    select: { content: true, createdAt: true, checkIn: { select: { ground: { select: { label: true } } } } },
  })).catch(() => null);
  if (!Array.isArray(turns)) return null;
  const messages = turns.filter((t) => String(t.content ?? '').trim()).map((t) => ({ content: String(t.content).slice(0, 3000), day: lagosDay(new Date(t.createdAt)), label: String(t.checkIn?.ground?.label ?? '') }));
  if (!messages.length || !who.clients.length) return [];
  if (typeof engine?.extract !== 'function') return null;
  const version = await Promise.resolve(prompts?.getActive?.(HOURS_SAID_PROMPT_KEY)).catch(() => null);
  const weekday = (day: string) => new Date(`${day}T00:00:00.000Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
  const content = [
    'The clients and projects:', ...who.clients.map((c, i) => `${i + 1}. ${c}${who.partners?.[c.toLowerCase()] ? `. A project for the partner "${who.partners[c.toLowerCase()]}"` : ''}`), '',
    'What they said:', ...messages.map((m, i) => `${i + 1}. On ${weekday(m.day)} ${m.day}, in the check-in "${m.label}": ${m.content}`),
  ].join('\n');
  const read: any = await engine.extract(version?.content ?? HOURS_SAID_PROMPT, [{ role: 'user', content }], HOURS_SAID_SCHEMA, { fast: true }).catch(() => null);
  return read && Array.isArray(read.entries) ? theHoursThatCount(read.entries, messages, who.clients, weekOf) : null;
}
