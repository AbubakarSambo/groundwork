import { peopleSaidDifferentThingsAbout } from '../reports/what-people-said-differently-about';
import { theVerbAgreesWithYou } from '../reports/party-labels';
import { andList } from '../reports/each-wait-under-whoever-holds-it';

/**
 * A DIFFERENCE, SAID ONCE (second review of round 8). Baraka's board said one difference three ways: "People said different things
 * about ...", then the fixed reason every difference got, "What people said about this does not match.", then the sides again. Now it
 * is one sentence, or two at most: who said what, in the order the report gives the sides, then what would settle it.
 *
 *   "Tobi Adeyemi said the Mombasa cutover moves to 4 December. Lerato Nkosi said it is still on 23 November. To settle it, confirm
 *    the date with Ledgerline."
 *
 * EACH SIDE IS THE MODEL'S WHOLE SENTENCE, WITH ITS SPEAKER IN IT. The report writer says each side in the past tense with the speaker's
 * label ("Participant B said the count was loaded."), and the label is swapped for the name, or "you", where every page swaps labels.
 * Nothing here puts a name in front of a side or guesses at its grammar. A side that does not name its own speaker (a report written
 * before the sides were whole sentences) is not printed as if it did: the difference is then said as who saw it differently and about
 * what, as every other page says it. The same where this reader may not read every name on it.
 */
const asASentence = (t: string) => { const s = t.trim().replace(/\s+/g, ' '); return s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}${/[.!?]$/.test(s) ? '' : '.'}` : ''; };
const firstWord = (t: string) => t.trim().split(/\s+/)[0] ?? '';
const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whether a side's sentence names its own speaker: their name, their first name, or "you" where the speaker is the reader. */
function namesItsSpeaker(view: string, name: string): boolean {
  const words = [...new Set([name, firstWord(name)])].filter((n) => n.length > 1);
  return words.some((n) => new RegExp(`(^|[^\\p{L}])${escape(n)}(?![\\p{L}])`, /^you$/i.test(n) ? 'iu' : 'u').test(view));
}

export function theDifferenceInOneSentence(
  d: { topic?: unknown; settledBy?: unknown; positions?: unknown; perspectives?: unknown },
  who: string,
  nameForLabel: (label: string) => string | undefined = () => undefined,
  /** The name of the one thing it is about, where the record has it: said after "about", never the topic (retest 28, D-02-R27-02). */
  thing: string | null = null,
): string {
  const sides: any[] = Array.isArray(d?.positions) ? (d.positions as any[]) : Array.isArray(d?.perspectives) ? (d.perspectives as any[]) : [];
  /* Every side's label is swapped for the name this reader may read, where a page has not swapped it already. */
  const labelled = sides.map((s) => ({ label: String(s?.participantLabel ?? '').trim(), name: nameForLabel(String(s?.participantLabel ?? ''))?.trim() ?? '' }));
  const withTheirNames = (t: string) => labelled.reduce((out, x) => (x.label && x.name ? out.replace(new RegExp(`(^|[^\\p{L}])${escape(x.label)}(?![\\p{L}])`, 'giu'), (_m, b) => `${b}${x.name}`) : out), t);
  /* A label swapped for "you" takes the verb that goes with it, the way every page's swap does. */
  const swapped = (t: string) => { const out = withTheirNames(t); return out !== t && labelled.some((x) => /^you$/i.test(x.name)) ? theVerbAgreesWithYou(out) : out; };
  const said = sides.map((s, i) => ({ name: labelled[i].name, view: swapped(String(s?.view ?? s?.position ?? '').trim().replace(/\s+/g, ' ')) }));
  const settle = String(d?.settledBy ?? '').trim().replace(/[.!?]+$/, '');
  const named = said.length >= 2 && new Set(said.map((x) => x.name)).size >= 2 && said.every((x) => x.name && x.view && namesItsSpeaker(x.view, x.name));
  const theSides = said.map((x) => ({ who: x.name, view: x.view }));
  const opening = thing ? peopleSaidDifferentThingsAbout(named ? '' : String(d?.topic ?? ''), named ? asASentence(andList(said.map((x) => x.name))).replace(/\.$/, '') : who, theSides, thing)
    : named ? said.map((x) => asASentence(x.view)).join(' ') : peopleSaidDifferentThingsAbout(String(d?.topic ?? ''), who, theSides);
  if (!settle) return opening;
  /* "Confirm the date" reads "To settle it, confirm the date."; a sentence that opens with a name keeps its capital. */
  const names = [...said.map((x) => x.name), ...who.split(/,\s*|\s+and\s+/)].map((n) => firstWord(n)).filter(Boolean);
  const first = firstWord(settle);
  const rest = names.includes(first) || /^[A-Z]{2,}/.test(first) ? settle : `${settle.charAt(0).toLowerCase()}${settle.slice(1)}`;
  return `${opening} To settle it, ${rest}.`;
}
