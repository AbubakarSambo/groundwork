/**
 * EACH SIDE OF A DIFFERENCE IS THE LINES IT CITES (fix round 29, CB: D-12-R29-04, D-02-R28-08).
 *
 * The 18 January weekly for S3-12 said "Mercy said in the week of Monday 18 January, Mercy said the Cooperative Bank account at Kabarnet branch
 * was not open yet". Ruth had said it; Mercy had said the account opened on 13 January, with a letter. The report's writer wrote each side as
 * free text under a person's label, so it could put one person's words under another's name, with any day it liked, and set two lines
 * against each other that were about different things.
 *
 * Now the writer is given each line with its id and names, for each side, the ids of the lines that are that side, with what those lines
 * say in its own words (a report never ships somebody's words verbatim: said-in-its-own-words.ts, 11 September). Who said it is the line's
 * person and the day is the line's own, from the record; the writer never types either. A side is one person: a side citing two people's lines,
 * whose sentence could be either's, is not kept, and nor is a second side for somebody. A difference is
 * kept only where its sides are about one item: where two or more sides cite lines about items (the account ties them, or their words name
 * them), those sides share one, and that is the item named in `about` where any side is about that one. Lines about different items are
 * not two views of one thing. A side whose lines are about no item gives the record nothing to pair it by, either way, so the writer's
 * reading of it stands, as each person's own lines.
 */
import { aDaySaidInFull } from '../board/a-day-said-in-full';
import { WHEN_TWO_ACCOUNTS_DISAGREE } from '../conversation/plain-words';

/** The positions of a difference, in every report schema: each side is the ids of its lines, and what they say. */
export const EACH_SIDE_IS_ITS_LINES = {
  type: 'array',
  description: 'Where each person stands on this topic, one entry for each person. A side is only that person\'s own lines: give the id of each, from "(line ...)" before it, copied exactly, never a line by somebody else. Who said it and when are read from the lines, so never write a name or a day.',
  items: {
    type: 'object',
    properties: {
      lines: { type: 'array', items: { type: 'string' }, description: 'The ids of this person\'s lines that are their side, copied exactly from "(line ...)".' },
      says: { type: 'string', description: 'What those lines say, in your own words, written as the end of a sentence that begins "<their label> said that", with no name and no day.' },
    },
    required: ['lines', 'says'],
  },
};

/**
 * AN AGREEMENT IS TWO PEOPLE'S LINES (29 December 2026). It was free text, so "Both have stated that a clear process for resolving deadlocks is
 * needed" was served when only Ada had said it, and Tunde was never asked. The writer now gives each person's lines first, as a difference does,
 * and then what those lines share; an agreement whose lines are one person's is not kept.
 */
export const WHAT_EVERYBODY_AGREES = {
  type: 'array',
  description: 'What two or more people each said themselves, and see the same way.',
  items: {
    type: 'object',
    properties: {
      positions: { ...EACH_SIDE_IS_ITS_LINES, description: `What each person who agrees said about it, one entry for each person. ${EACH_SIDE_IS_ITS_LINES.description.replace(/^.*?\. A side/, 'A side')}` },
      agreement: { type: 'string', description: 'One plain, full sentence with only what is in every one of those entries: a part that only one of them said is left out, however likely it is that the others agree. Each is said as its lines stand: what a person said, unless their line is marked proven.' },
    },
    required: ['positions', 'agreement'],
  },
};

/** The rule for the writer, said with the lines. */
export const CITE_EACH_SIDE = `EACH SIDE OF A DIFFERENCE IS ITS LINES. Every line below starts with its id, "(line ...)". In divergences, give each person\'s side as the ids of their own lines, with what those lines say in your own words. Who said them and on which day are read from the lines. Set two people\'s lines against each other only where both are about the same thing and they disagree. ${WHEN_TWO_ACCOUNTS_DISAGREE}\n\nAN AGREEMENT IS EACH PERSON\'S LINES TOO. In agreements, give each person\'s lines the same way, and then only what all of them said. Somebody who was not asked, or said nothing about it, has not agreed. When only one person said it, it is not an agreement; say it in the shared picture as what that person said.`;

export interface ALineCited { id: string; participantId: string | null; text: string; createdAt: Date | string }

export interface TheLinesToCite {
  /** The lines the writer was given, by id. */
  lines: ReadonlyMap<string, ALineCited>;
  /** How the report labels a person (it stores labels, never names). */
  labelOf: (participantId: string) => string | null;
  /** The ids of the items a line is about: those the account ties it to (cameFrom, saidSince) and those its words name. */
  itemsAbout: (line: ALineCited) => readonly string[];
}

const words = (t: unknown) => String(t ?? '').replace(/\s+/g, ' ').trim().replace(/^that\s+/i, '').replace(/[.!?]+$/, '');
const idOf = (id: unknown) => String(id ?? '').replace(/^\(?line\s+|\)$/g, '').trim();

/** The days a person's lines were said on, in order: "on Monday 18 January", or "on Thursday 14 January and Monday 18 January". */
function theDays(lines: ALineCited[]): string {
  const days = [...new Set(lines.map((l) => new Date(l.createdAt)).sort((a, b) => a.getTime() - b.getTime()).map(aDaySaidInFull))];
  return days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days[days.length - 1]}` : days[0];
}

/** Each side as the one person its lines are; a side whose lines are two people's, or none on the record, is not a side. */
function theSidesOf(positions: unknown, r: Pick<TheLinesToCite, 'lines'>) {
  return ((Array.isArray(positions) ? positions : []) as any[]).flatMap((p) => {
    const ls = [...new Set((Array.isArray(p?.lines) ? p.lines : []).map(idOf))].map((id) => r.lines.get(id as string)).filter((l): l is ALineCited => !!l && !!l.participantId);
    const who = new Set(ls.map((l) => l.participantId));
    return ls.length && who.size === 1 && words(p?.says) ? [{ pid: ls[0].participantId!, lines: ls, says: words(p.says) }] : [];
  });
}

/** The report's agreements, kept where two people's own lines are behind each. */
export function agreementsFromTheLinesTheyCite(agreements: unknown, r: Pick<TheLinesToCite, 'lines'>): { kept: { agreement: string; positions: unknown }[]; leftOut: string[] } {
  const said = (Array.isArray(agreements) ? agreements : []).map((a: any) => ({ agreement: String(a?.agreement ?? '').trim(), positions: a?.positions, people: new Set(theSidesOf(a?.positions, r).map((x) => x.pid)).size })).filter((a) => a.agreement);
  return { kept: said.filter((a) => a.people > 1).map(({ agreement, positions }) => ({ agreement, positions })), leftOut: said.filter((a) => a.people < 2).map((a) => a.agreement) };
}

/** The report's differences with each side's person and day filled from the lines it cites; a difference whose sides are not about one item is left out. */
export function eachSideFromTheLinesItCites(divergences: unknown, r: TheLinesToCite): { divergences: any[]; leftOut: string[] } {
  const kept: any[] = [];
  const leftOut: string[] = [];
  for (const d of Array.isArray(divergences) ? divergences : []) {
    if (!d || typeof d !== 'object') continue;
    const sides = theSidesOf(d.positions, r);
    const people = new Set(sides.map((x) => x.pid));
    /* Where any side is about an item, every side is about one they share, and the one named in `about` where it is any side's. Where no
       line is about any item (what doing well means, on a check-in with no work tracked), the record has nothing to pair them by. */
    /* Only the sides the record ties to items can show that two lines are about different things; a side it ties to none leaves the writer's
       reading standing (retest 33, D-17-R33-02). George's "the supplier is not paid yet" names no item, Collins's "count the payment as
       done" names the payment, and the difference was left out, so Lilian's quick read said nobody saw anything differently while her
       judgement, written from the same record, named the payment as the gap between them. */
    const itemsPerSide = sides.map((x) => new Set(x.lines.flatMap((l) => r.itemsAbout(l)))).filter((t) => t.size > 0);
    const shared = itemsPerSide.length ? [...itemsPerSide[0]].filter((id) => itemsPerSide.every((t) => t.has(id))) : [];
    const about = String(d.about ?? '').replace(/^\[|\]$/g, '').trim();
    const onOneItem = itemsPerSide.length < 2 || (shared.length > 0 && (!about || !itemsPerSide.some((t) => t.has(about)) || shared.includes(about)));
    if (people.size < 2 || people.size !== sides.length || !onOneItem) { leftOut.push(String(d.topic ?? '').trim()); continue; }
    kept.push({
      ...d,
      positions: sides.map((x) => {
        const label = r.labelOf(x.pid) ?? 'a party';
        return { participantLabel: label, view: `${label} said on ${theDays(x.lines)} that ${x.says}.`, lines: x.lines.map((l) => l.id), says: x.says };
      }),
    });
  }
  return { divergences: kept, leftOut };
}
