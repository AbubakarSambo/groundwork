import { aNumber, button, headline, inParagraphs, linked, rows, say, sayAll, section, squares, t, type ARow, type AWrittenEmail } from '../email/the-email-parts';
import { NOTHING_NEEDS_YOU, dayAndMonth, type AMorningLine, type TheDirectMorning } from './the-direct-morning';
import type { AThingOutstanding, WhatIsOutstanding } from './the-leads-daily-nudge';
import { aNumberedThing, type ANumberedThing } from './what-the-morning-said';

/**
 * THE LEAD'S MORNING, AS ITS EMAIL (Hafsah, 30 December 2026). The same lines the message on WhatsApp is written from (the-direct-morning.ts),
 * laid out for a page: the one number that matters, at most three things to do, and how many more are on the board. Nothing is worked out
 * here that the morning does not hold, and nothing here changes what the board or WhatsApp says.
 */

/** The one number a check-in is about, for the picture at the top. Absent where the record holds none: then the words say it. */
export type TheMorningsNumber =
  | { is: 'target'; sold: number; could: number; of: number; unit: string | null; paid: number | null; deposit: number; saidOnly: number; by: string | null; reported: string | null }
  | { is: 'bills'; paid: number; of: number; word: string }
  | { is: 'late'; name: string; days: number; due: string };

/** A thing to do, as an email says it: a verb, and one line on why. */
export interface AThingToDo { title: string; line?: string | null; icon?: string }

const AT_MOST = 3;
const COUNTS = ['No', 'One', 'Two', 'Three'];
const things = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const firstSentence = (t: string) => t.trim().split(/(?<=[.!?][”"’)]?)\s+/)[0] ?? '';
const withoutStop = (t: string) => t.trim().replace(/[.\s]+$/, '');

/**
 * A line as a thing to do. Its own words for an email where the morning gave them; else the board's row for it; else its short sentence, or its
 * first one, with what follows as the reason.
 */
function toDo(l: AMorningLine): AThingToDo {
  if (l.byEmail) return l.byEmail;
  if (l.row) return { title: withoutStop(l.row.title), line: l.row.detail ?? null };
  const first = l.short?.trim() || firstSentence(l.text);
  const rest = l.short ? null : l.text.trim().slice(first.length).trim();
  return { title: withoutStop(first), line: rest ? firstSentence(rest) : null };
}

/** "Call Rita and Remy", once, for everybody the morning says to call because they have not checked in. */
function theCallsAsOne(lines: { line: AMorningLine; groundId: string }[]): { line: AMorningLine; groundId: string; of: AMorningLine[] }[] {
  const quiet = lines.filter((x) => x.line.quiet);
  if (quiet.length < 2) return lines.map((x) => ({ ...x, of: [x.line] }));
  const names = quiet.map((x) => x.line.quiet!.name);
  const since = quiet.map((x) => x.line.quiet!.since).filter((d): d is string => !!d).sort();
  const named = `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  const said = since.length === quiet.length ? `No check-in from ${quiet.length === 2 ? 'either' : 'any of them'} since ${dayAndMonth(since[since.length - 1])}.` : 'They have missed their last check-ins.';
  const one = { ...quiet[0], line: { ...quiet[0].line, byEmail: { title: `Call ${named}`, line: said } }, of: quiet.map((x) => x.line) };
  return lines.flatMap((x): { line: AMorningLine; groundId: string; of: AMorningLine[] }[] => (x === quiet[0] ? [one] : x.line.quiet ? [] : [{ ...x, of: [x.line] }]));
}

function theNumberSaid(n: TheMorningsNumber): string {
  if (n.is === 'late') return aNumber({ colour: 'red', about: n.name, n: n.days, after: `day${n.days === 1 ? '' : 's'} late`, below: `It was due on ${n.due}.` });
  if (n.is === 'bills') {
    return aNumber({ colour: 'amber', n: `${n.paid} of ${n.of}`, after: `${n.word}${n.of === 1 ? '' : 's'} paid`, picture: squares({ done: n.paid, of: n.of, doneSaid: 'Paid', restSaid: 'Still owed' }) });
  }
  const below = [
    n.paid !== null && n.sold > 0 ? `${n.paid === n.sold ? 'All of them are' : `${n.paid} of them ${n.paid === 1 ? 'is' : 'are'}`} paid for.` : null,
    n.deposit ? `${n.deposit} ${n.deposit === 1 ? 'has' : 'have'} a deposit.` : null,
    /* The number people said and the number counted are two numbers: which is which is said here, once. */
    n.saidOnly ? `Your team says ${n.saidOnly} more ${n.saidOnly === 1 ? 'is' : 'are'} sold. Nothing on file shows ${n.saidOnly === 1 ? 'it' : 'them'} yet, so I haven’t counted ${n.saidOnly === 1 ? 'it' : 'them'}.` : null,
    n.by ? `The target is for ${n.by}.` : null,
  ].filter(Boolean).join(' ');
  return aNumber({
    colour: 'blue', n: n.sold.toLocaleString('en-US'), after: `of ${n.of.toLocaleString('en-US')} ${n.unit ? `${n.unit} ` : ''}sold`,
    picture: squares({ done: n.sold, could: n.could, of: n.of, doneSaid: 'Sold', couldSaid: `${n.could} could still come in` }),
    below: below || null,
  });
}

/** A line for the board says "not counted until it is shown"; the email says the same as somebody would. */
const asSaidInAnEmail = (t: string) => t.replace(/It is not counted until it is shown\./g, 'Nothing on file shows it yet, so I haven’t counted it.');

/** The lead's own check-in, opening this morning, said inside this email rather than in one of its own. */
const theirOwn = (o?: { words: string; url: string } | null) => (o ? section('Your own check-in') + inParagraphs(o.words) + say(t`${linked(o.url, 'Answer it')}`) : '');

export interface TheMorningEmail extends AWrittenEmail {
  /** The things it says, in order, so "tell me more about number 2" opens the second. */
  numbered: ANumberedThing[];
  /** The board items it said: only those are told (onlyWhatWasSaid). */
  said: string[];
  /** What it only counted, so the next morning may still say it. */
  notSaid: { lines: { line: AMorningLine; groundId: string }[]; wentWell: { is: NonNullable<TheDirectMorning['wentWell']>[number]; groundId: string }[] };
}

export function theMorningByEmail(firstName: string | null | undefined, mornings: TheDirectMorning[], link: string, o: { opening?: { words: string; url: string } | null; stillOpen?: number } = {}): TheMorningEmail {
  const name = String(firstName ?? '').trim();
  const several = mornings.length > 1;
  const inOrder = mornings.flatMap((m) => m.parts.filter((p) => p.key !== 'target').flatMap((p) => p.lines
    .filter((l) => !l.boardOnly && !l.notAnItem && l.text !== NOTHING_NEEDS_YOU)
    .map((line) => ({ line, groundId: m.groundId })))).sort((a, b) => a.line.rank - b.line.rank);
  /* What is late the longest comes before a missed check-in, unless a risk about the same thing already says it. */
  for (const m of mornings) {
    const l = m.lateFirst;
    if (!l || inOrder.some((x) => x.line.ref === `risk-${l.itemId}`)) continue;
    const at = inOrder.findIndex((x) => x.line.rank > 1);
    inOrder.splice(at < 0 ? inOrder.length : at, 0, { groundId: m.groundId, line: { text: `${l.title}.${l.line ? ` ${l.line}` : ''}`, rank: 1, ref: `item-${l.itemId}`, byEmail: { title: l.title, line: l.line, icon: l.icon } } });
  }
  const all = theCallsAsOne(inOrder);
  const shown = all.slice(0, AT_MOST);
  /* Who to chase for money goes where there is room for it: it is what a check-in about money owed is for. */
  const chase = mornings.flatMap((m) => m.toChase ?? []);
  const called = chase.slice(0, AT_MOST - shown.length);
  const notShown = all.slice(AT_MOST).flatMap((x) => x.of.map((line) => ({ line, groundId: x.groundId })));
  const left = notShown.length + (chase.length - called.length) + (o.stillOpen ?? 0);

  const picture = mornings.find((m) => m.number);
  const targets = mornings.map((m) => {
    const lines = m.parts.filter((p) => p.key === 'target').flatMap((p) => p.lines.filter((l) => !l.boardOnly));
    const words = m === picture
      ? theNumberSaid(m.number!) + sayAll(...(m.number!.is === 'target' ? [m.number!.reported && asSaidInAnEmail(m.number!.reported)] : lines.slice(m.number!.is === 'bills' ? 1 : 0).map((l) => l.text)))
      : sayAll(...lines.map((l) => asSaidInAnEmail(l.text)));
    return words ? (several ? section(m.label) : '') + words : '';
  }).join('');
  /* Nobody is praised above and called about below. */
  const toCall = new Set(inOrder.filter((x) => x.line.quiet || x.line.byEmail?.title.startsWith('Call ')).map((x) => `well:${x.line.quiet?.participantId ?? x.line.participantId}`));
  const well = mornings.flatMap((m) => (m.wentWell ?? []).map((is) => ({ is, groundId: m.groundId }))).filter((w) => !toCall.has(w.is.is));
  const closing = mornings.flatMap((m) => m.closing ?? []);
  const calls = shown.length > 1 && shown.every((x) => /^(?:call|ask \S+ to call)\b/i.test(toDo(x.line).title));
  /* With more than one check-in, each thing says which one it belongs to. */
  const inIts = (x: { line: AMorningLine; groundId: string }): AThingToDo => { const d = toDo(x.line); const m = several ? mornings.find((y) => y.groundId === x.groundId) : null; return m ? { ...d, line: `${d.line ? `${d.line} ` : ''}In ${m.label}.` } : d; };
  const asRow = (t: AThingToDo): ARow => ({ title: t.title, line: t.line ?? null, icon: t.icon });

  const html = headline(name ? `Good morning ${name}` : 'Good morning')
    + targets
    + (well.length ? section('Went well') + rows(well.slice(0, AT_MOST).map(({ is: w }) => ({ title: w.title, line: w.line ?? null, colour: 'green' as const }))) : '')
    + (shown.length ? section(calls ? `${COUNTS[shown.length]} calls to make today` : 'Do today') + rows(shown.map((x) => asRow(inIts(x)))) : '')
    + (called.length ? section('Call these first') + rows(called.map(asRow)) : '')
    + (!shown.length && !called.length ? say(NOTHING_NEEDS_YOU) : '')
    + (closing.length ? section('Closing this week') + rows(closing.slice(0, AT_MOST).map(asRow)) : '')
    + theirOwn(o.opening)
    + (left ? say(`${things(left, 'more thing is', 'more things are')} open on your board.`) : '')
    + button(link, several ? 'Open your boards' : 'Open your board');

  return {
    subject: `${name ? `${name}: ` : ''}${theSubject(picture?.number ?? null, shown.map((x) => toDo(x.line)), calls, chase.length)}`,
    html,
    numbered: shown.map((x, i) => aNumberedThing(i + 1, x.groundId, x.line.ref, x.line.text)),
    said: shown.map((x) => x.line.ref).filter((r): r is string => !!r),
    notSaid: { lines: notShown, wentWell: well.slice(AT_MOST) },
  };
}

function theSubject(number: TheMorningsNumber | null, todo: AThingToDo[], calls: boolean, chase: number): string {
  if (number?.is === 'late') return `${number.name.replace(/^The /, 'the ')} is ${number.days} day${number.days === 1 ? '' : 's'} late`;
  if (number?.is === 'bills' && !todo.length && chase) return `${things(chase, 'person', 'people')} to call about money owed`;
  const toDoSaid = todo.length === 1 ? withoutStop(todo[0].title).replace(/^./, (c) => c.toLowerCase()) : todo.length ? `${todo.length} ${calls ? 'calls to make' : 'things to do'} today` : null;
  const where = number?.is === 'target' ? `${number.sold.toLocaleString('en-US')} of ${number.of.toLocaleString('en-US')} sold` : number?.is === 'bills' ? `${number.paid} of ${number.of} ${number.word}s paid` : null;
  return [where, toDoSaid].filter(Boolean).join(', and ') || 'nothing needs you today';
}

/** THE SUMMARY FOR A LEAD WHOSE CHECK-INS HAVE NO MORNING OF THEIR OWN: what needs them, what is late on their team, and what could go wrong. */
export function theSummaryByEmail(firstName: string | null | undefined, found: WhatIsOutstanding, link: string, o: { opening?: { words: string; url: string } | null; stillOpen?: number } = {}): AWrittenEmail & { /** What it said and what it only counted. */ said: WhatIsOutstanding; notSaid: AThingOutstanding[] } {
  const name = String(firstName ?? '').trim();
  const several = new Set([...found.needsYou, ...(found.dueToday ?? []), ...found.overdueOnYourTeam, ...found.risks].map((x) => x.place).filter(Boolean)).size > 1;
  const asToDo = (x: AThingOutstanding): AThingToDo => {
    const one = x.byEmail ?? toDo({ text: x.text, rank: 0, short: x.short });
    return several && x.place ? { ...one, line: `${one.line ? `${one.line} ` : ''}In ${x.place}.` } : one;
  };
  const parts: { heading: string; is: AThingToDo[] }[] = [
    { heading: 'Needs you', is: found.needsYou.map(asToDo) },
    { heading: 'Closing soon', is: (found.dueToday ?? []).map(asToDo) },
    { heading: 'Late on your team', is: found.overdueOnYourTeam.map(asToDo) },
    { heading: 'Could go wrong', is: found.risks.map(asToDo) },
  ].filter((p) => p.is.length);
  const left = parts.reduce((n, p) => n + Math.max(0, p.is.length - AT_MOST), 0) + (o.stillOpen ?? 0);
  const count = parts.reduce((n, p) => n + p.is.length, 0);
  const first = withoutStop(parts[0]?.is[0]?.title ?? 'nothing needs you today');
  return {
    subject: `${name ? `${name}: ` : ''}${name && /^(?:Call|Ask|Answer|Let|Decide|Read|Send|Confirm|Invite|Settle|Say|Tell|Get|Deal|Do|Finish|Help|Make|Talk)\b/.test(first) ? first.replace(/^./, (c) => c.toLowerCase()) : first}${count > 1 ? `, and ${count - 1} other thing${count === 2 ? '' : 's'}` : ''}`,
    html: headline(name ? `Good morning ${name}` : 'Good morning')
      + parts.map((p) => section(p.heading) + rows(p.is.slice(0, AT_MOST).map((x) => ({ title: x.title, line: x.line ?? null, icon: x.icon })))).join('')
      + theirOwn(o.opening)
      + (left ? say(`${things(left, 'more thing is', 'more things are')} open.`) : '')
      + button(link, 'See everything'),
    said: { ...found, needsYou: found.needsYou.slice(0, AT_MOST), dueToday: (found.dueToday ?? []).slice(0, AT_MOST), overdueOnYourTeam: found.overdueOnYourTeam.slice(0, AT_MOST), risks: found.risks.slice(0, AT_MOST) },
    notSaid: [found.needsYou, found.dueToday ?? [], found.overdueOnYourTeam, found.risks].flatMap((x) => x.slice(AT_MOST)),
  };
}
