import { PLAIN_WORDS } from '../conversation/plain-words';
import { OFFICE_ITEM } from './the-collections-record';
import { whatYouSentThatNoCheckInHeld } from '../assistant/what-somebody-in-no-check-in-sends';
import { theAccountOf } from '../account/the-account';
import { mayReadWhatAFileShows } from '../account/the-account-for-this-reader';
import { SENTENCES_SCHEMA, SAY_EACH_FACT_AS_THE_RECORD_DOES, theSentencesGiven, theCheckLogged, theAccountAsAWriterReadsIt, type ASentenceKept } from '../account/the-facts-said';
import { aDayInItsZone } from './a-day-said-in-full';
import { keepOnTheItem } from './one-thing-kept-on-an-item';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';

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
  /** Its sentences, each served to a reader whose cut holds every thing it is about (one-source plan, step 4); a string kept before. */
  title: ASentenceKept;
  says: ASentenceKept;
  tag: AKindOfPattern;
  /** The ids of every item that shows it, so a reader who may not read all of them is not served it. */
  items: string[];
  /** Where each of those items stood when it was read, by id. Kept before this, it is served as it was. */
  stoodAt?: Record<string, string | null>;
}

export const THE_OFFICES_PATTERNS_PROMPT = `You are reading the check-in's account, as JSON: the open items a team keeps in it (such as a government-affairs office's letters, invitations, bills, petitions and hearings, or a utility's meter routes, bills and complaints), each with its id, where it stands and what that rests on (\`stands\`), its owner, its due day, its details, what is filed on it with what each file shows, and its waits; what people said in their check-ins over the weeks, each line with its id, who said it and the day; and what they sent while no check-in was running. You name the patterns across them.

A pattern is something that keeps happening across more than one item, or to one item again and again: one sender whose items keep coming back or keep waiting, one business unit or department that keeps paying late or answering late, a hearing adjourned again and again, invitations that are answered after their day each time, items that wait on the same office every time, the same thing stopping the work in one place after another. Something that happened in one department and shows up in another (routes not read in one, estimated bills and complaints in the other) is one pattern when what was said ties them together. Read what people said, the days they said it, the due days and the stages, and the documents. Work out what keeps happening from what was said; an item does not have to be overdue to be part of a pattern.

For each pattern, give:
- kind: "One sender" where it is about who sent the items or who must act on them outside the team (an agency, a client, an estate office), "One business unit" where it is about one part of the company (such as Halden Cement, Halden Fertilizer or Halden Sugar, or one department), "How the office works" where it is about how the team itself handles its items.
- title: one plain, full sentence that says what keeps happening, such as "Halden Sugar has paid late for its duty exemption applications again and again." It is true of every item the pattern names: where part of it holds for only some of them, the title says which.
- says: one or two plain, full sentences that say what happened, with the days, such as "The petition was adjourned on Monday 4 January and again on Monday 11 January, each time to a later sitting.", and what it cost or held up, as people said it (hours lost, routes waiting, money late), where they said it. Say what happened, never a judgement of a person, and never a label on anybody.
- ${SAY_EACH_FACT_AS_THE_RECORD_DOES}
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
            title: SENTENCES_SCHEMA,
            says: SENTENCES_SCHEMA,
            items: { type: 'array', items: { type: 'string' } },
          },
          required: ['kind', 'title', 'says', 'items'],
        },
      },
    },
    required: ['patterns'],
  },
};

/**
 * The patterns kept on an item, as every reader reads them (the board, the account and so Ask, the risk writer). A pattern is read by the
 * model minutes after its items change, so one read before an item it names moved says where that item stood then (recording 15, F2.3: the
 * board said the spare parts were Done, and its patterns said, in the same moment, that they had been waiting on the Ministry of Finance
 * since 14 October). `standsNow` gives where each item stands now; a pattern is served only where every item it names stands where it stood
 * when it was read. The follower reads it again, as the item moved.
 */
export function thePatternsKeptOn(fields: unknown, standsNow: ((itemId: string) => string | null | undefined) | 'as kept'): APatternKept[] {
  const kept = (fields && typeof fields === 'object' ? (fields as Record<string, unknown>)[PATTERNS_KEPT] : null);
  const said = (x: unknown) => typeof x === 'string' || Array.isArray(x);
  const asRead = (p: APatternKept) => standsNow === 'as kept' || !p.stoodAt || Object.entries(p.stoodAt).every(([id, stage]) => (standsNow(id) ?? null) === (stage ?? null));
  return Array.isArray(kept) ? kept.filter((p): p is APatternKept => !!p && said(p.title) && said(p.says) && THE_THREE_KINDS.includes(p.tag) && Array.isArray(p.items) && asRead(p)) : [];
}

/**
 * Only what holds: a pattern of one of the three kinds, with a title and what happened, naming items that are on record. Two items or
 * more; one item only where the model says the same thing happened to it again and again, which the record checks by what was said of it.
 */
export function onlyThePatternsThatHold(
  offered: { kind?: string; title?: unknown; says?: unknown; items?: string[] }[] | null | undefined,
  items: readonly { id: string; timesSaid: number; stage?: string | null }[],
): { pattern: APatternKept; items: string[] }[] {
  const known = new Map(items.map((i) => [i.id, i]));
  const out: { pattern: APatternKept; items: string[] }[] = [];
  for (const p of offered ?? []) {
    const tag = THE_THREE_KINDS.find((k) => k === p?.kind);
    const [title, says] = [theSentencesGiven(p?.title), theSentencesGiven(p?.says)];
    const ids = [...new Set((p?.items ?? []).map(String).filter((id) => known.has(id)))];
    if (!tag || !title || !says) continue;
    if (ids.length < 2 && !(ids.length === 1 && (known.get(ids[0])?.timesSaid ?? 0) >= 3)) continue;
    if (out.some((o) => JSON.stringify(o.pattern.title) === JSON.stringify(title))) continue;
    out.push({ pattern: { title, says, tag, items: ids, stoodAt: Object.fromEntries(ids.map((id) => [id, known.get(id)?.stage ?? null])) }, items: ids });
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
  now: Date = new Date(),
): Promise<number | null> {
  const { prisma } = deps;
  try {
    const account = await theAccountOf(prisma, groundId, now);
    /* Each item with what a file on it shows only where the person whose record it is may read it (the team's reading of the risk writer). */
    const items = account.items.filter((i) => i.kind === OFFICE_ITEM)
      .map((i) => ({ ...i, files: i.files.map((f) => (mayReadWhatAFileShows({ runsIt: false, participantId: i.whose }, f.filedBy) ? f : { ...f, shows: null })) }));
    if (items.length < 1) return null;
    const ground = await Promise.resolve(prisma.ground?.findUnique?.({
      where: { id: groundId },
      select: { organizationId: true, initiatorId: true, participants: { select: { id: true, userId: true, nameGiven: true, user: { select: { firstName: true } } } } },
    })).catch(() => null) as any;
    const people = (ground?.participants ?? []) as any[];
    const firstName = (pid: string | null | undefined) => {
      const p = people.find((x) => x.id === pid);
      return String(p?.user?.firstName ?? p?.nameGiven ?? '').trim().split(/\s+/)[0] || 'Somebody';
    };
    const zone = (await theOrganisationsZone(prisma, ground?.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const day = (d: Date | null | undefined) => (d ? aDayInItsZone(new Date(d), zone, true, now) : null);
    /* What the people in this check-in sent while no check-in of theirs was running, as passed to whoever runs it (R12-18: Juma's locked
       estate gate; D-033), from the one read of those messages (whatYouSentThatNoCheckInHeld). */
    const sentOutside: string[] = [];
    for (const pa of people.filter((x) => x.userId)) {
      const person: any = ground?.organizationId ? await Promise.resolve(prisma.person?.findFirst?.({ where: { organizationId: ground.organizationId, linkedUserId: pa.userId }, select: { id: true } })).catch(() => null) : null;
      const sent = person?.id ? await whatYouSentThatNoCheckInHeld(prisma, ground.organizationId, person.id, ground.initiatorId ?? '-').catch(() => null) : null;
      if (sent) sentOutside.push(`What ${firstName(pa.id)} sent while no check-in was running ("you" here is ${firstName(pa.id)}):`, sent);
    }
    const content = [
      'THE CHECK-IN\'S RECORD, its open items and what people said, oldest first:',
      theAccountAsAWriterReadsIt(account, items, { day, who: (pid) => (pid ? `[${pid}] ${firstName(pid)}` : null), inWords: (t) => t.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (x) => day(new Date(`${x}T12:00:00Z`)) ?? x), forTheLead: false }),
      ...(sentOutside.length ? ['', ...sentOutside] : []),
    ].join('\n');
    const answer = await deps.anthropic.extract<{ patterns?: { kind?: string; title?: unknown; says?: unknown; items?: string[] }[] }>(THE_OFFICES_PATTERNS_PROMPT, [{ role: 'user', content }], THE_OFFICES_PATTERNS_SCHEMA);
    const kept = answer && Array.isArray(answer.patterns) ? answer.patterns : null;
    if (!kept) return null;
    await theCheckLogged('The patterns', [{ cut: account, sentences: kept.flatMap((p) => [...(theSentencesGiven(p.title) ?? []), ...(theSentencesGiven(p.says) ?? [])]) }], deps.anthropic, new Map(people.map((p) => [String(p.id), firstName(p.id)])));
    /* Said again of an item: the line it came from and each line since that names it (the account's). */
    const held = onlyThePatternsThatHold(kept, items.map((i) => ({ id: i.id, timesSaid: (i.cameFrom ? 1 : 0) + i.saidSince.length, stage: i.stage })));
    for (const i of items) {
      const now = held.filter((h) => h.items.includes(i.id)).map((h) => h.pattern);
      const before = thePatternsKeptOn(i.record.fields, 'as kept');
      if (JSON.stringify(now) === JSON.stringify(before)) continue;
      await keepOnTheItem(prisma, i.id, PATTERNS_KEPT, now.length ? now : null, i.record.fields);
    }
    deps.logger?.log(`Read ${held.length} pattern(s) across the office items of ${groundId}.`);
    return held.length;
  } catch (err: any) {
    deps.logger?.warn(`Reading the patterns across the office items of ${groundId} failed: ${err?.message}`);
    return null;
  }
}
