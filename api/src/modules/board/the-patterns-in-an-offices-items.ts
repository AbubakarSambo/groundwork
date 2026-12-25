import { PLAIN_WORDS } from '../conversation/plain-words';
import { OFFICE_ITEM, theStagesKept } from './the-collections-record';

/**
 * THE PATTERNS ACROSS AN OFFICE'S OPEN ITEMS, READ WHEN THE ITEMS CHANGE (Halden quarter test, run 2, R50).
 *
 * After thirteen weeks the Abuja office's four boards each said "Nothing has come up in three check-ins in a row yet." The petition had
 * been adjourned four times, Halden Fertilizer had paid late again and again, and one officer's invitations were answered late each time.
 * The board's patterns were a counting rule: overdue items only, grouped by the exact words in the From or Business unit field, two items
 * and three check-ins. Most items said "Not said" in those fields, and an adjournment is not an overdue item, so it never fired.
 *
 * Now the model reads the items and what was said about them over time, and names each pattern with its instances (the items that show
 * it) and which of three it is: one sender, one business unit, or how the office works. It is read once, when a check-in's items have
 * been written (the board listener), and kept on each item it names under `_patterns`. The board reads what is kept, and opening it never
 * reads anything again.
 */

export const PATTERNS_KEPT = '_patterns';
export const THE_THREE_KINDS = ['One sender', 'One business unit', 'How the office works'] as const;
export type AKindOfPattern = (typeof THE_THREE_KINDS)[number];

/** A pattern as it is kept on each item that shows it. The items that show it are the items that keep it, and are named in it. */
export interface APatternKept {
  title: string;
  says: string;
  tag: AKindOfPattern;
  /** The ids of every item that shows it, so a reader who may not read all of them is not served it. */
  items: string[];
}

export const THE_OFFICES_PATTERNS_PROMPT = `You are reading the open items a government-affairs office keeps (letters, invitations, duty exemption applications, bills, petitions, hearings, payments) and what people said about them in their check-ins over the weeks, to name the patterns across them.

A pattern is something that keeps happening across more than one item, or to one item again and again: one sender whose items keep coming back or keep waiting, one business unit that keeps paying late or answering late, a hearing adjourned again and again, invitations that are answered after their day each time, items that wait on the same office every time. Read what people said, the days they said it, the due days and the stages, and the documents. Work out what keeps happening from what was said; an item does not have to be overdue to be part of a pattern.

For each pattern, give:
- kind: "One sender" where it is about who sent the items or who must act on them outside the office, "One business unit" where it is about one part of the company (such as Halden Cement, Halden Fertilizer or Halden Sugar), "How the office works" where it is about how the office itself handles its items.
- title: one plain, full sentence that says what keeps happening, such as "Halden Fertilizer has paid late for its duty exemption applications again and again."
- says: one or two plain, full sentences that say what happened, with the days, such as "The petition hearing was adjourned on 16 September, 30 September, 21 October and 4 November, each time to a later sitting." Say what happened, never a judgement of a person, and never a label on anybody.
- items: the ids of every item that shows it, two or more, or one item where the same thing happened to it three times or more.

Only name a pattern the record shows. Never make one up, and never name a pattern from one thing that happened once. When there is none, give an empty list.

${PLAIN_WORDS}`;

export const THE_OFFICES_PATTERNS_SCHEMA = {
  name: 'emit_office_patterns',
  description: 'Emit the patterns across the office items, each with the items that show it.',
  input_schema: {
    type: 'object',
    properties: {
      patterns: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: [...THE_THREE_KINDS] },
            title: { type: 'string' },
            says: { type: 'string' },
            items: { type: 'array', items: { type: 'string' } },
          },
          required: ['kind', 'title', 'says', 'items'],
        },
      },
    },
    required: ['patterns'],
  },
};

/** The patterns kept on an item, as the board reads them. */
export function thePatternsKeptOn(fields: unknown): APatternKept[] {
  const kept = (fields && typeof fields === 'object' ? (fields as Record<string, unknown>)[PATTERNS_KEPT] : null);
  return Array.isArray(kept) ? kept.filter((p): p is APatternKept => !!p && typeof p.title === 'string' && typeof p.says === 'string' && THE_THREE_KINDS.includes(p.tag) && Array.isArray(p.items)) : [];
}

const aSentence = (s: unknown) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').replace(/\s*[—–]\s*/g, ', ').trim();
  return t ? (/[.!?]$/.test(t) ? t : `${t}.`) : '';
};

/**
 * Only what holds: a pattern of one of the three kinds, with a title and what happened, naming items that are on record. Two items or
 * more; one item only where the model says the same thing happened to it again and again, which the record checks by what was said of it.
 */
export function onlyThePatternsThatHold(
  offered: { kind?: string; title?: string; says?: string; items?: string[] }[] | null | undefined,
  items: readonly { id: string; timesSaid: number }[],
): { pattern: APatternKept; items: string[] }[] {
  const known = new Map(items.map((i) => [i.id, i]));
  const out: { pattern: APatternKept; items: string[] }[] = [];
  for (const p of offered ?? []) {
    const tag = THE_THREE_KINDS.find((k) => k === p?.kind);
    const title = aSentence(p?.title);
    const says = aSentence(p?.says);
    const ids = [...new Set((p?.items ?? []).map(String).filter((id) => known.has(id)))];
    if (!tag || !title || !says) continue;
    if (ids.length < 2 && !(ids.length === 1 && (known.get(ids[0])?.timesSaid ?? 0) >= 3)) continue;
    if (out.some((o) => o.pattern.title === title)) continue;
    out.push({ pattern: { title, says, tag, items: ids }, items: ids });
  }
  return out;
}

/**
 * READ THE PATTERNS AND KEEP THEM ON THE ITEMS THAT SHOW THEM. Best effort: where the reading fails, what was kept before stays as it was.
 * Returns how many patterns are kept now, or null where nothing was read.
 */
export async function readThePatternsInAnOfficesItems(
  deps: { prisma: any; anthropic: { extract: <T>(system: string, messages: any[], schema: any) => Promise<T | null> }; logger?: { log: (s: string) => void; warn: (s: string) => void } },
  groundId: string,
): Promise<number | null> {
  const { prisma } = deps;
  try {
    const items = ((await prisma.workItem.findMany({
      where: { groundId, kind: OFFICE_ITEM },
      select: { id: true, name: true, stage: true, dueAt: true, fields: true, ownerParticipantId: true, sourceEntryId: true },
    })) ?? []) as any[];
    if (items.length < 1) return null;
    const ground = await Promise.resolve(prisma.ground?.findUnique?.({
      where: { id: groundId },
      select: { participants: { select: { id: true, nameGiven: true, user: { select: { firstName: true } } } } },
    })).catch(() => null) as any;
    const firstName = (pid: string | null | undefined) => {
      const p = ((ground?.participants ?? []) as any[]).find((x) => x.id === pid);
      return String(p?.user?.firstName ?? p?.nameGiven ?? '').trim().split(/\s+/)[0] || 'Somebody';
    };
    const lines = (((await Promise.resolve(prisma.recordEntry?.findMany?.({
      where: { participant: { groundId }, disputedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true, text: true, participantId: true, createdAt: true },
    })).catch(() => [])) ?? []) as any[]).filter((l) => String(l.text ?? '').trim()).slice(-400);
    const dayOf = (d: unknown) => new Date(d as any).toISOString().slice(0, 10);
    const squash = (x: unknown) => String(x ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
    const timesSaid = (i: any) => lines.filter((l) => l.id === i.sourceEntryId || squash(l.text).includes(squash(i.name))).length;
    const details = (f: unknown) => Object.entries((f && typeof f === 'object' ? f : {}) as Record<string, unknown>)
      .filter(([k, v]) => !k.startsWith('_') && typeof v === 'string' && v.trim()).map(([k, v]) => `${k} ${String(v).trim()}`).join('; ');
    const content = [
      'Items on record:',
      ...items.map((i) => {
        const stages = theStagesKept(i.fields).map((s) => `${s.stage} on ${dayOf(s.on)}`).join(', ');
        return `[${i.id}] ${i.name}, ${firstName(i.ownerParticipantId)}'s${i.stage ? `, ${i.stage}` : ''}${i.dueAt ? `, due ${dayOf(i.dueAt)}` : ''}${details(i.fields) ? ` (${details(i.fields)})` : ''}${stages ? `. Its stages: ${stages}` : ''}.`;
      }),
      '',
      'What people said, in order:',
      ...lines.map((l) => `On ${dayOf(l.createdAt)}, ${firstName(l.participantId)} said: ${String(l.text).replace(/\s+/g, ' ').trim()}`),
    ].join('\n');
    const answer = await deps.anthropic.extract<{ patterns?: { kind?: string; title?: string; says?: string; items?: string[] }[] }>(
      THE_OFFICES_PATTERNS_PROMPT,
      [{ role: 'user', content }],
      THE_OFFICES_PATTERNS_SCHEMA,
    );
    if (!answer || !Array.isArray(answer.patterns)) return null;
    const held = onlyThePatternsThatHold(answer.patterns, items.map((i) => ({ id: String(i.id), timesSaid: timesSaid(i) })));
    for (const i of items) {
      const now = held.filter((h) => h.items.includes(String(i.id))).map((h) => h.pattern);
      const before = thePatternsKeptOn(i.fields);
      if (JSON.stringify(now) === JSON.stringify(before)) continue;
      const fields = { ...((i.fields && typeof i.fields === 'object' ? i.fields : {}) as Record<string, unknown>) };
      if (now.length) fields[PATTERNS_KEPT] = now;
      else delete fields[PATTERNS_KEPT];
      await prisma.workItem.update({ where: { id: i.id }, data: { fields } });
    }
    deps.logger?.log(`Read ${held.length} pattern(s) across the office items of ${groundId}.`);
    return held.length;
  } catch (err: any) {
    deps.logger?.warn(`Reading the patterns across the office items of ${groundId} failed: ${err?.message}`);
    return null;
  }
}
