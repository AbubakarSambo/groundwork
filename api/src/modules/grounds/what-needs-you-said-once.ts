import { inWords } from '../../common/how-long-a-check-in-takes';
import type { Need } from './what-needs-you';
import type { TheAbout } from '../engagement/the-leads-daily-nudge';
import type { WhatTheLeadIsToldOnToday } from '../engagement/what-the-lead-is-told-on-today';

/**
 * THE ONE LIST OF "WHAT NEEDS YOU", AND ITS ONE COUNT (Msingi round 5, R5-2).
 *
 * Baraka's side menu said "10 things need you" while Today said "14 things, most important first", with the cold room and Mombasa said
 * more than once. The page built its list in the browser from three reads (GET /today, the lead's extras on it, and GET /today/outstanding)
 * and matched them by their words, while the side menu counted only the first. Two owners for one list.
 *
 * Now the server owns it. What needs you, what the lead's daily summary adds (needs you, overdue on your team, risks) and what the lead's
 * mail adds (nobody has started, what I would do this week) are put together here once, each thing said once, most important first, and
 * `count` is this list's length. Today, the side menu and "Choose an organisation" all draw this list and this count.
 *
 * SAID ONCE BY WHAT IT IS ABOUT, NOT BY ITS WORDS. Each row carries the ids of the records it is about (`about`): a wait, a promise, a risk's
 * item, a leave, hours or spend request, a fee note. A row whose records are all already said by a row above it is the same thing again,
 * and goes. A row with no record behind it goes only when it is the very same sentence.
 *
 * EACH CHECK-IN'S SHARE OF IT IS WHAT ITS BOARD SAYS NEEDS THE LEAD (Msingi round 7, R7-4). Today, the check-in's board, Team boards
 * and the lead's weekly letter all read this one list: Today all of it, and each of the others the items for its own check-in
 * (`theShareOf`). None of them builds a list of its own, so the counts and the items cannot differ.
 *
 * MOST IMPORTANT FIRST: what the reader acts on for others, a fee note late to raise and their own missed check-ins; then every risk, from
 * the risk store, in the store's order, as the lead's morning says them first (Msingi round 8, R8-12); then what needs you on each check-in;
 * then the rest of the lead's summary; then what the lead's mail adds.
 *
 * A RISK IS SAID AS THE MORNING SAYS IT (R8-12). On 27 November Baraka's morning led with the StockPro licence, to be decided by Monday
 * 30 November, and his board's risks said the same, but Today did not: only a risk due that very day was put first, so the licence came
 * after the report's line about the same Mombasa cutover ("still waits on Owen's Ledgerline team"), and, being about the same item, it
 * was the risk that went. The forklift risk went the same way behind the report's older line that called the remainder "understated".
 * Every risk now comes first, so the one thing is said once, in the risk's words, and the other line about the same item is the repeat.
 */

/** The lead's daily summary as GET /today/outstanding serves it: each sentence, and what it is about, in the same order. */
export interface TheOutstanding {
  needsYou: string[];
  overdueOnYourTeam: string[];
  risks: string[];
  about: { needsYou: TheAbout[]; overdueOnYourTeam: TheAbout[]; risks: TheAbout[] };
}

/** The records a sentence of the summary is about. A quiet check-in is about the check-in's people going quiet, so it is its own thing. */
export const recordsOf = (a: TheAbout | undefined): string[] => (!a ? [] : a.kind === 'quiet' ? a.ids.map((id) => `quiet:${id}`) : a.ids.filter(Boolean));

/** The board's own ids and refs carry the record they are about after a known prefix ("wait-<id>", "waiting-on-the-lead-<id>", "risk-<itemId>", "bill-<id>",
    and the lead's own promise "own-<id>", so it is said once beside the same promise read from the account: D-02-R26-03). */
const BOARD_REF = /^(?:wait|waiting-on-the-lead|nobody-named|the-leads-own-decision|risk|difference|bill|own)-(.+)$/;
export function theRecordABoardRowIsAbout(ref: unknown): string[] {
  const m = BOARD_REF.exec(String(ref ?? ''));
  return m ? [m[1]] : [];
}

/** One sentence of the summary as a row. */
function aSentenceAsANeed(text: string, about: TheAbout | undefined, at: string, organizationId: string): Need {
  const groundId = about?.groundId ?? '';
  return {
    key: `outstanding-${at}`,
    kind: 'look',
    /* A risk is drawn by its writer's one short sentence, the whole risk under it: Fatima's board and Today opened "What needs you" with a
       risk's first sentence, three lines in bold (recording 22, F2.1A), while her morning said it in one short line. */
    title: about?.short || text,
    detail: about?.short ? text : null,
    action: groundId ? { label: 'Open', to: `/grounds/${groundId}` } : about?.kind === 'requests' ? { label: 'Look at them', to: '/suite/queue' } : { label: 'Ask about it', to: '/chat' },
    groundId,
    organizationId,
    about: recordsOf(about),
    ...(about?.kind === 'risk' ? { aRisk: true as const } : {}),
  };
}

export function whatNeedsYouSaidOnce(input: {
  organizationId: string;
  /** What the reader acts on for others, fee notes late to raise, and their own missed check-ins: first, in this order. */
  first: Need[];
  /** What needs you on each check-in and suite, as the one read serves it. */
  needs: Need[];
  outstanding: TheOutstanding | null;
  forTheLead: WhatTheLeadIsToldOnToday | null;
}): Need[] {
  const o = input.outstanding;
  const said = (list: string[], about: TheAbout[] | undefined, part: string) =>
    list.map((text, i) => ({ text, about: about?.[i], at: `${part}-${i}` }));
  const summary = o ? [...said(o.needsYou, o.about?.needsYou, 'needs-you'), ...said(o.overdueOnYourTeam, o.about?.overdueOnYourTeam, 'overdue'), ...said(o.risks, o.about?.risks, 'risks')] : [];
  const aRisk = (s: { about?: TheAbout }) => s.about?.kind === 'risk';
  const asNeeds = (xs: typeof summary) => xs.map((s) => aSentenceAsANeed(s.text, s.about, s.at, input.organizationId));

  const fromTheMail: Need[] = [
    ...(input.forTheLead?.nobodyHasStarted ?? []).map((n) => ({
      key: `started-${n.groundId}`, kind: 'look' as const, title: n.subject, detail: n.lines[0] ?? null,
      action: { label: n.linkLabel, to: n.to }, groundId: n.groundId, organizationId: input.organizationId,
    })),
  ];

  const inOrder: Need[] = [
    ...input.first,
    ...asNeeds(summary.filter(aRisk)),
    ...input.needs,
    ...asNeeds(summary.filter((s) => !aRisk(s))),
    ...fromTheMail,
  ];

  /*
   * A repeat that goes gives the row kept its buttons (R7-4, finding 6). A risk comes before the board's decision on the same deal, so
   * the decision went and the risk kept only "Open it": the lead lost "Yes, it counts" and "No". The row kept now answers with them.
   */
  /*
   * ONE THING, HOWEVER MANY RECORDS (round 8 review): a wait for the very thing an item needs and that item's risk are one thing. The risk
   * writer reads which waits its risk is about (ARiskKept.aboutWaits), and a risk's sentence is about its item and those waits, so each
   * wait is read here as its item: the Mombasa scanners' risk, Tobi's wait for them and the wait for whoever can provide them are said once.
   */
  const oneThing = new Map<string, string>();
  for (const a of [...(o?.about?.needsYou ?? []), ...(o?.about?.risks ?? [])]) {
    if (a?.kind === 'risk') a.ids.slice(1).forEach((w) => { if (w && !oneThing.has(w)) oneThing.set(w, a.ids[0]); });
  }
  const asOne = (records: string[]) => [...new Set(records.map((r) => oneThing.get(r) ?? r))];
  const keptFor = new Map<string, Need>();
  const out: Need[] = [];
  const sentenceOf = (t: string) => `sentence:${t.trim().toLowerCase()}`;
  const saidAbove = (about: string[], title: string) => {
    const records = asOne(about);
    return records.length && records.every((r) => keptFor.has(r)) ? keptFor.get(records[0]) : keptFor.get(sentenceOf(title));
  };
  const keep = (n: Need) => {
    const records = asOne(n.about ?? []);
    const repeatOf = saidAbove(records, n.title);
    if (repeatOf) {
      if (n.boardAction && !repeatOf.boardAction) repeatOf.boardAction = n.boardAction;
      return;
    }
    const kept = { ...n };
    out.push(kept);
    [...records, sentenceOf(n.title)].forEach((r) => { if (!keptFor.has(r)) keptFor.set(r, kept); });
  };
  inOrder.forEach(keep);

  /*
   * WHAT I WOULD DO THIS WEEK, last, one row for each check-in, of the things on it that are not already said above (R8, group E).
   * Each thing carries the records it is about, as every other row does, so "Decide whether to move the cold room order" goes when
   * the cold room's risk is already on the list, and the row's count of what is left is the count of what it still says.
   */
  for (const w of input.forTheLead?.whatIWouldDoThisWeek ?? []) {
    const things = w.things.filter((t) => !saidAbove(t.about, t.says));
    if (!things.length) continue;
    keep({
      key: `week-${w.groundId}`, kind: 'look', title: things[0].says,
      detail: things.length > 1 ? `In ${w.label}, and ${inWords(things.length - 1)} more on its board.` : `In ${w.label}.`,
      action: { label: 'Open', to: `/grounds/${w.groundId}` }, groundId: w.groundId, organizationId: input.organizationId,
      about: [...new Set(things.flatMap((t) => t.about))],
    });
  }
  return out;
}

/** One check-in's share of the one list: what needs this reader in that check-in, in Today's order and words (R7-4). */
export function theShareOf<N extends { groundId: string }>(needs: readonly N[], groundId: string): N[] {
  return needs.filter((n) => !!groundId && n.groundId === groundId);
}

/**
 * A MESSAGE'S OWN LINES, SAID ONCE BY THIS LIST'S RULE (one-source audit, 20 December, R5). The lead's morning, and the summary that goes when
 * the morning has nothing to say, write their own sentences in their own parts ("Needs you today:", "Your team:"), and each put its list
 * together itself: a risk from the store beside a board row or a wait about the same record, said twice in one message, where Today said
 * it once. Each now hands its lines here, with the records each is about, and keeps only those this list keeps: a risk first, its waits
 * read as its item, and a line whose records are all said above, or the very same sentence, is the same thing again. Each line keeps its
 * place and its words; nothing is added.
 */
export function theLinesSaidOnce<L>(
  lines: readonly L[],
  aboutOf: (l: L) => { text: string; records: string[]; aRisk?: boolean },
): L[] {
  const read = lines.map((l, i) => ({ i, ...aboutOf(l) }));
  const risks = read.filter((x) => x.aRisk);
  const rest = read.filter((x) => !x.aRisk);
  const kept = new Set(whatNeedsYouSaidOnce({
    organizationId: '',
    first: [],
    needs: rest.map((x) => ({ key: `line-${x.i}`, kind: 'look' as const, title: x.text, detail: null, action: { label: 'Open', to: '' }, groundId: '', organizationId: '', about: x.records })),
    outstanding: { needsYou: [], overdueOnYourTeam: [], risks: risks.map((x) => x.text), about: { needsYou: [], overdueOnYourTeam: [], risks: risks.map((x) => ({ kind: 'risk', ids: x.records })) } },
    forTheLead: null,
  }).map((n) => n.key));
  const keyOf = (i: number) => { const r = risks.findIndex((x) => x.i === i); return r >= 0 ? `outstanding-risks-${r}` : `line-${i}`; };
  return lines.filter((_l, i) => kept.has(keyOf(i)));
}
