import type { Need } from './what-needs-you';
import { theRecordABoardRowIsAbout } from './what-needs-you-said-once';
import { aTargetNobodyHolds } from '../board/whose-number-is-whose-business';

/**
 * The records a decision row is about: the one the writer said it is about where it said one (a difference about a wait, fix plan 15, U7),
 * otherwise the record its own ref names. A difference about a wait is that wait, so the one list says it once.
 */
const theRecordsADecisionIsAbout = (d: any): string[] =>
  Array.isArray(d?.about) && d.about.length ? d.about.map(String) : theRecordABoardRowIsAbout(d?.ref);

/**
 * WHAT THE BOARD ASKS OF THE LEAD, ON TODAY (screens request 122, part 1; Msingi round 7, R7-4).
 *
 * Rukia's Today said "Nothing needs you right now." while her board's "What needs you in this check-in" listed
 * Baraka Mwangi and Amani Wekesa waiting on her, and two commitments of hers still open. The two were read from
 * different records. Today now takes these items from the board's own `leadActions` and `decisions`, as the board
 * serves them to this reader. Only for a check-in this reader runs, because those are written to the one who runs
 * it ("You need to get back to Baraka Mwangi..."), and nobody else is given them.
 *
 * TODAY'S LIST IS THE ONE OWNER OF WHAT NEEDS THE LEAD (R7-4). Baraka's Today listed 14 things while his stock board listed 12, not
 * the same 12, his spend board none and Team boards 7: the board page built its own list from these same rows by other rules. The
 * board no longer builds one. It draws Today's items for its own check-in, so every item the board drew from its own rows is here:
 * each with the board's own buttons (`boardAction`, the Yes and No a decision is answered with), the sentence about a target with
 * nobody's name on it, and the people who missed their check-ins.
 *
 * PURE, SO THE SCREENS' SPECS READ IT TOO (R7-4, reviewer finding 3): this file imports nothing that reaches the database, so the
 * client's specs build each board's share of Today with this very mapping and Today's dedupe (client/src/test/todays-share-of-a-board.ts),
 * never a copy of it. Whether the board is a sales board is passed in: what-the-board-asks-of-the-lead.ts reads it from the kind of work.
 */
export function whatABoardPutsOnToday(board: any, check: { id: string; organizationId: string; label?: string | null }, onASalesBoard: boolean): Need[] {
  if (!board || typeof board !== 'object') return [];
  const base = { groundId: check.id, organizationId: check.organizationId, ...(check.label?.trim() ? { checkInLabel: check.label.trim() } : {}), action: { label: 'Open', to: `/grounds/${check.id}` } };
  /* What the lead presses on the board for this row, as the board serves it to her. */
  const buttons = (a: any) => (a && typeof a === 'object' ? { boardAction: a } : {});
  const said = (t: unknown): string | null => (typeof t === 'string' && t.trim() ? t.trim() : null);
  const out: Need[] = [];
  /*
   * WHERE A DECISION COMES FROM, IN WORDS (second board review): a name on the roster reads "This comes from Amani Wekesa.", the lead's
   * own reads "You", and the board's stand-ins for nobody named ("Lead and team", "the pipeline") read the prototype's own tag.
   */
  const people = (Array.isArray(board.participants) ? board.participants : []) as any[];
  const from = (d: any): { from?: string } => {
    const owner = said(d?.owner);
    if (!owner) return {};
    const who = people.find((p) => said(p?.name) === owner);
    if (who) return { from: who.id && who.id === board.myParticipantId ? 'You' : `This comes from ${owner}.` };
    if (d?.source !== 'blocker') return { from: 'Decision needed' };
    /* "Keeps coming back" was said from a count of how often the wait was raised, which has no source (fix plan 15, U2b). */
    return { from: 'This comes from a blocker.' };
  };
  /* Each thing once, however the board lists it (request 151, E6). */
  const seen = new Set<string>();
  const isNew = (t: string) => { const k = t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim(); if (seen.has(k)) return false; seen.add(k); return true; };
  /*
   * A TARGET WITH NOBODY'S NAME ON IT (boards audit S4; R7-4, reviewer finding 3), where the board says so to whoever runs it
   * (`targetsNobodyOwns`). Said once, by the targets it is about (`about`), so Today's dedupe says it once whichever row says it
   * first, and in plain words with what to do: never "(the target of 4)", and never a note about who can see it.
   */
  const nobodyOwns = () => {
    if (!said(board.targetsNobodyOwns)) return;
    const unowned = (Array.isArray(board.objectives) ? board.objectives : []).filter((t: any) => t?.id && aTargetNobodyHolds(t) && t.target != null);
    if (!unowned.length) return;
    const numbers = [...new Set(unowned.map((t: any) => Number(t.target).toLocaleString('en-GB')))] as string[];
    const listed = numbers.length > 1 ? `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}` : numbers[0];
    const title = unowned.length === 1
      ? `Nobody's name is on the target of ${listed}.`
      : unowned.length <= 3 ? `Nobody's name is on the targets of ${listed}.` : `Nobody's name is on ${unowned.length} targets.`;
    if (!isNew(title)) return;
    out.push({ ...base, key: `board-targets-nobody-owns-${check.id}`, kind: 'look', title, detail: unowned.length === 1 ? 'Say whose it is.' : 'Say whose each one is.', about: unowned.map((t: any) => String(t.id)) });
  };
  /* Each person who missed three of their last four check-ins (decision 136), in the board's own sentence. */
  const missed = () => {
    for (const m of Array.isArray(board.missedCheckIns) ? board.missedCheckIns : []) {
      const title = said(m?.text);
      if (!title || !isNew(title)) continue;
      out.push({ ...base, key: `board-missed-${check.id}-${said(m?.participantId) ?? out.length}`, kind: 'look', title, detail: null, about: said(m?.participantId) ? [m.participantId] : [] });
    }
  };
  /*
   * WHAT THE LEAD'S MORNING SAYS NEEDS HER (the direct morning, served on her board as `theMorning`; R7-4, reviewer finding 8). The
   * pictured boards drew these lines themselves where the board had no row for the same thing: "Kilele Hotel wants 40 units at 1,200,
   * not 1,500. Peter is waiting for your yes or no." Now each is a row of Today, by the record it is about (`ref`), so Today's dedupe
   * says it once beside the board's own row or the summary's, and every board draws it through its share.
   */
  const morning = () => {
    const part = (Array.isArray(board.theMorning?.parts) ? board.theMorning.parts : []).find((p: any) => p?.key === 'needsYou');
    (Array.isArray(part?.lines) ? part.lines : []).forEach((line: unknown, i: number) => {
      const row = part?.rows?.[i] ?? null;
      const title = said(row?.title) ?? said(line);
      if (!title || !isNew(title)) return;
      const ref = said(part?.about?.[i]?.ref);
      const records = ref ? theRecordABoardRowIsAbout(ref) : [];
      /* A line about a record the board's own row already says (Baraka's wait, said as "You need to get back to Baraka Mwangi") is that row again. */
      if (records.length && records.every((r) => out.some((n) => n.about?.includes(r)))) return;
      out.push({ ...base, key: `board-morning-${check.id}-${ref ?? i}`, kind: 'look', title, detail: row ? said(row.detail) : null, about: records.length ? records : ref ? [ref] : [] });
    });
  };
  /*
   * The people not told a goal the lead set them, said once, as the board says it (salesorg-board.jpg): "Rep3 has not been told their
   * target", or "2 people have not been told their target" with who they are.
   */
  const untold = () => {
    const tell = (Array.isArray(board.leadActions) ? board.leadActions : []).filter((a: any) => String(a?.id ?? '').startsWith('tell-'));
    if (!tell.length) return;
    const first = (pid: string) => String(((Array.isArray(board.participants) ? board.participants : []) as any[]).find((q) => q?.id === pid)?.name ?? '').trim().split(/\s+/)[0] || null;
    const names = tell.map((a: any) => first(String(a.id).slice('tell-'.length)) ?? (/^You need to talk (\S+)/.exec(String(a?.says ?? ''))?.[1] ?? null)).filter(Boolean) as string[];
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '';
    const title = tell.length === 1 && list ? `${list} has not been told their target` : `${tell.length} people have not been told their target`;
    if (!isNew(title)) return;
    out.push({ ...base, key: `board-untold-${check.id}`, kind: 'look', title, detail: tell.length === 1 || !list ? 'This comes from the targets.' : `They are ${list}. This comes from the targets.`, about: tell.map((a: any) => String(a.id)) });
  };
  /* Each deal at the stall rule, as the server words it for the lead alone, with "Ask Joseph" to where she asks. */
  const stalled = () => {
    for (const x of Array.isArray(board.atTheStallRule) ? board.atTheStallRule : []) {
      const title = said(x?.title);
      if (!title || !isNew(title)) continue;
      const ask = said(x?.ask);
      out.push({ ...base, ...(ask ? { action: { label: ask, to: `/grounds/${check.id}?tab=context` } } : {}), key: `board-stall-${check.id}-${said(x?.participantId) ?? out.length}`, kind: 'look', title, detail: said(x?.detail) });
    }
  };
  /*
   * RELEASE 1'S SALES BOARD: TODAY READS WHAT ITS "WHAT NEEDS YOU" SHOWS, AND ONLY THAT (Hafsah's quality pass, 18 October, B-32).
   * Grace's sidebar said "7 things need you" while her board listed 2: Today also counted every open promise of hers and every
   * wait drawn under Blockers. On that board, Today takes the items the board draws there, in its words: each decision with
   * its yes or no, each deal at the stall rule, each decision the board lists itself, what she committed to and nobody has said
   * happened, each goal she has not told its person about, and each missed check-in.
   */
  if (board.releaseOneSalesBoard === true && onASalesBoard) {
    for (const a of Array.isArray(board.leadActions) ? board.leadActions : []) {
      const title = said(a?.decision?.question);
      if (!title || !(a?.action?.choices ?? []).length || !isNew(title)) continue;
      out.push({ ...base, ...buttons(a?.action), key: `board-action-${check.id}-${said(a?.id) ?? out.length}`, kind: 'decide', title, detail: said(a?.decision?.why), about: [...theRecordABoardRowIsAbout(a?.id), ...theRecordABoardRowIsAbout(a?.ref)] });
    }
    stalled();
    const openIssues = Array.isArray(board.openIssues?.issues) && board.openIssues.issues.length > 0;
    for (const d of Array.isArray(board.decisions) ? board.decisions : []) {
      if (d?.source === 'blocker' || (d?.source === 'divergence' && openIssues)) continue;
      const title = said(d?.question);
      if (!title || !isNew(title)) continue;
      out.push({ ...base, ...buttons(d?.action), ...from(d), key: `board-decision-${check.id}-${out.length}`, kind: 'decide', title, detail: said(d?.why), about: theRecordsADecisionIsAbout(d) });
    }
    for (const a of Array.isArray(board.leadActions) ? board.leadActions : []) {
      if (!String(a?.id ?? '').startsWith('own-')) continue;
      const title = said(a?.says);
      if (!title || !isNew(title)) continue;
      out.push({ ...base, ...buttons(a?.action), key: `board-action-${check.id}-${said(a?.id) ?? out.length}`, kind: 'look', title, detail: said(a?.because), about: [...theRecordABoardRowIsAbout(a?.id), ...theRecordABoardRowIsAbout(a?.ref)] });
    }
    untold();
    nobodyOwns();
    missed();
    morning();
    return out;
  }
  /* One wait, one line (Ebele's Today, 25 January 2027: "Halima is waiting for … and nobody has been named" and "You need to find out who can provide …
     that Halima is waiting for" were two items; board review, sales piece C, item 8: "You need to get back to Baraka Mwangi" and "Baraka Mwangi is
     waiting on the discount decision" were two). Where the board's own action for the wait is there, it is the one kept: it says what to do. */
  const actedOn = new Set((Array.isArray(board.leadActions) ? board.leadActions : []).map((a: any) => /^(?:nobody-named|waiting-on-the-lead)-(.+)$/.exec(String(a?.id ?? ''))?.[1]).filter(Boolean));
  for (const d of Array.isArray(board.decisions) ? board.decisions : []) {
    const title = said(d?.question);
    if (!title || !isNew(title)) continue;
    if (d?.source === 'blocker' && actedOn.has(/^wait-(.+)$/.exec(String(d?.ref ?? ''))?.[1])) continue;
    out.push({ ...base, ...buttons(d?.action), ...from(d), key: `board-decision-${check.id}-${out.length}`, kind: 'decide', title, detail: said(d?.why), about: theRecordsADecisionIsAbout(d) });
  }
  for (const a of Array.isArray(board.leadActions) ? board.leadActions : []) {
    /* A wait a yes or a no answers is said as the decision the board draws it as (Hafsah, 17 October). */
    if (String(a?.id ?? '').startsWith('tell-')) continue;
    const asked = said(a?.decision?.question) && (a?.action?.choices ?? []).length ? a.decision : null;
    const title = asked ? said(asked.question) : said(a?.says);
    if (!title || !isNew(title)) continue;
    out.push({ ...base, ...buttons(a?.action), key: `board-action-${check.id}-${said(a?.id) ?? out.length}`, kind: asked ? 'decide' : 'look', title, detail: asked ? said(asked.why) : said(a?.because), about: [...theRecordABoardRowIsAbout(a?.id), ...theRecordABoardRowIsAbout(a?.ref)] });
  }
  stalled();
  untold();
  nobodyOwns();
  missed();
  morning();
  return out;
}
