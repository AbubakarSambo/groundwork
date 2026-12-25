/**
 * A FINDING COMES FROM THE ITEMS AND THEIR HISTORY, AND SAYS WHEN THINGS WERE SAID (Halden round 3, group 15; R76, scoring-c).
 *
 * The IDEC report on 30 November said 029 was unpaid. Musa had said so on 9 November; on 28 November the bank's receipt moved 029 to
 * Paid. The finding was written from the latest thing each person said with a number in it (the latest stand), and nothing set that line
 * against where the item stands now. The same report quoted old words as if they were said in the week of 16 November, because a line's
 * week was read from the day its check-in closed, not the day it was said.
 *
 * So each item carries its history, the stages it was put at (a-deals-stages-are-kept.ts, `_stages`). Where an item stands is given to the
 * writer from the item and its history; what a person said about it is given as what they said, on the day they said it, and so is
 * everything else they said and sent (Msingi round 5), because a stage is a reading of their words and the words are the record.
 * Nothing here is a fact of its own: the stages are the board's, and the days are the record's.
 */
import { theStagesKept, type AStageOnRecord } from '../board/a-deals-stages-are-kept';
import { theDayZone } from '../../common/the-organisations-own-day';

/** "9 November", the day a line was said, in the organisation's own zone (Imani's 11 November words, written after midnight UTC, read "12 November"). */
export function theDaySaid(on: Date | string | null | undefined): string | null {
  if (!on) return null;
  const d = new Date(on);
  return isNaN(d.getTime()) ? null : new Intl.DateTimeFormat('en-GB', { timeZone: theDayZone(), day: 'numeric', month: 'long' }).format(d);
}

/** When a line was said: its createdAt, which is the moment of the message it came from (whenItWasSaid, written so by the record's writer). */
export const whenALineWasSaid = (r: { createdAt?: Date | string | null; checkIn?: { completedAt?: Date | string | null } | null }): Date =>
  new Date(r.createdAt ?? r.checkIn?.completedAt ?? Date.now());

export interface AnItemWithItsHistory {
  name: string;
  stage: string | null;
  /** The stages it was put at, oldest first, each with its day. */
  stages: AStageOnRecord[];
}

export function anItemWithItsHistory(i: { name: string; stage?: string | null; fields?: unknown }): AnItemWithItsHistory {
  return { name: String(i.name ?? '').trim(), stage: i.stage ?? null, stages: theStagesKept(i.fields) };
}

/**
 * "Paid, and before that Waiting on someone else", or the stage alone where no history is kept.
 *
 * NO DAY (Msingi round 5, U10). This said "Done since 10 November": the day the row was changed, which is the day somebody's words were
 * read, never the day the thing happened. Lerato counted Kisumu on Saturday 7 November and said so; the board read "Done since 10
 * November, three days after the 7 November due date". When something happened is in what people said and sent, each given with its
 * day beside this, so the row gives where it stands and where it stood before, and nothing about when.
 */
export function whereItStands(i: AnItemWithItsHistory): string | null {
  if (!i.stage) return null;
  const now = i.stages.length ? i.stages[i.stages.length - 1] : null;
  const same = (a: string | null | undefined, b: string | null | undefined) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
  if (!now || !same(now.stage, i.stage)) return i.stage;
  const before = i.stages.length > 1 ? i.stages[i.stages.length - 2] : null;
  return `${i.stage}${before && !same(before.stage, now.stage) ? `, and before that ${before.stage}` : ''}`;
}

/** Groundwork's own four stages (board/the-kind-of-work.ts, "an office's open items") as a person would say them. Any other kind's stage is already a word people use. */
const A_STAGE_SAID: Record<string, string> = {
  logged: 'written down, with no work on it reported yet', 'in progress': 'under way', 'waiting on someone else': 'waiting on somebody else to act', done: 'done',
};

/**
 * THE SAME, IN WORDS A SENTENCE CAN USE, FOR THE TWO WRITERS OF THE REPORT (Msingi round 9, R9-16). They were handed the board's column names,
 * so Baraka's weekly letter said Nakuru "stands at Done", the cold room and the inspection "stand at Logged" and the scanners "stand at Waiting
 * on someone else". The risk writer and the board keep the stage itself (whereItStands).
 */
export function whereItStandsSaid(i: AnItemWithItsHistory): string | null {
  const said = (s: string | null) => A_STAGE_SAID[String(s ?? '').trim().toLowerCase()] ?? s;
  return whereItStands({ ...i, stage: said(i.stage), stages: i.stages.map((x) => ({ ...x, stage: said(x.stage)! })) });
}

/* The words that name an item in a line: its whole name, or a part of it with a figure in it that is not a year ("029", "IDEC-2026-029"). */
function itsHandles(name: string): string[] {
  const whole = name.toLowerCase();
  const parts = name.split(/[^A-Za-z0-9]+/).filter((p) => /\d/.test(p) && p.length >= 3 && !/^(?:19|20)\d\d$/.test(p)).map((p) => p.toLowerCase());
  return [...new Set([whole, ...parts])].filter(Boolean);
}

/** The items a line names. */
export function theItemsALineNames(text: string, items: AnItemWithItsHistory[]): AnItemWithItsHistory[] {
  const t = String(text ?? '').toLowerCase();
  return items.filter((i) => itsHandles(i.name).some((h) => new RegExp(`(?<![a-z0-9])${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`).test(t)));
}
