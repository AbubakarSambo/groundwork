import { aNumberInWords } from '../engagement/a-number-in-words';
import { withoutAStoredCount, theStoryHasSomeoneToPointTo } from './the-picture-in-plain-sentences';

/**
 * WHILE THE REPORT IS BEING WRITTEN, THE LEAD IS TOLD SO, PLAINLY (week 25).
 *
 * For nine people the report takes minutes after the last check-in to include everyone. In that time
 * the lead opened a report that looked finished and was missing people. So the lead's read of the
 * report carries `beingWritten`, with when it began and one plain sentence saying who is in it so far,
 * for as long as a synthesis of that check-in is running or waiting, and not a moment longer.
 *
 * The sentence is written here with each person's label. It is served through the same wrapper that
 * turns every label into a name for each reader (whatTheLeadHasNotShared), so a person the lead may
 * not see named reads as "a colleague", exactly as everywhere else. Opening a report never starts a
 * build: this only reads whether one is already out.
 */
export type BeingWritten = { since: string; sentence: string };

/** How many names are listed before the rest are "others". Three reads as a list; more reads as a crowd. */
const NAMES_LISTED = 3;

export function theSentenceWhileItIsWritten(labelsOfWhoAnswered: readonly string[]): string {
  const who = [...new Set(labelsOfWhoAnswered.filter((l) => l && l.trim()))];
  const tail = 'It will include everyone in a few minutes.';
  if (!who.length) return `The report is being written. ${tail}`;
  const list = who.length <= NAMES_LISTED + 1
    ? who.length === 1 ? who[0] : `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}`
    : `${who.slice(0, NAMES_LISTED).join(', ')} and others`;
  return `The report is being written with what ${list} said. ${tail}`;
}

/** Which check-ins have a synthesis out or waiting, and since when. One entry per check-in, present only while it runs. */
export class Syntheses {
  private readonly open = new Map<string, { since: Date; count: number }>();
  begin(groundId: string, now: Date = new Date()): void {
    const at = this.open.get(groundId);
    if (at) at.count++;
    else this.open.set(groundId, { since: now, count: 1 });
  }
  end(groundId: string): void {
    const at = this.open.get(groundId);
    if (!at) return;
    if (--at.count <= 0) this.open.delete(groundId);
  }
  since(groundId: string): Date | null {
    return this.open.get(groundId)?.since ?? null;
  }
}

/**
 * AND WHILE IT IS BEING WRITTEN, THE PAGE DOES NOT ALSO SAY EVERYBODY IS IN IT (review of 1 October
 * 2026).
 *
 * On the sales run the lead read "All four people have answered." at the top of the report, beside
 * "The report is being written with what Femi Okonkwo, Kwame Mensah and Ngozi Eze said. It will
 * include everyone in a few minutes." The report served was the one built before Kwame's second
 * check-in, which held the finding the whole scenario turns on. The count at the top was stored when
 * that report was written and was true of it; served beside the line that says the report does not
 * include everyone yet, it reads as the opposite.
 *
 * So while the line is served, the stored count is taken off the top of the story, as it is on every
 * list and board header (withoutAStoredCount), and a story that then starts "They disagree" says
 * "People disagree". Nothing else in the report is touched, and it is only the lead's read.
 */
export function withoutTheCountWhileItIsWritten<T extends Record<string, any>>(served: T): T {
  if (!served || typeof served !== 'object') return served;
  const story = (t: unknown) => (typeof t === 'string' ? theStoryHasSomeoneToPointTo(withoutAStoredCount(t)) : t);
  const out: any = { ...served };
  if (typeof out.sharedPicture === 'string') out.sharedPicture = story(out.sharedPicture);
  if (typeof out.theOpening === 'string') out.theOpening = story(out.theOpening);
  if (Array.isArray(out.sharedPictureLines) && out.sharedPictureLines.length) {
    const lines = out.sharedPictureLines.filter((l: any) => !(typeof l?.text === 'string' && !withoutAStoredCount(l.text)));
    if (lines.length && typeof lines[0]?.text === 'string') lines[0] = { ...lines[0], text: theStoryHasSomeoneToPointTo(lines[0].text) };
    out.sharedPictureLines = lines;
  }
  return out;
}

/**
 * AND A STORY THAT HAS NOT READ THE LATEST ANSWER IS NOT SERVED AS IF IT HAD (D-320A, 17 December 2026). Every place the board reads
 * the report's story (its picture, its opening, and the newest round's picture) reads it through this, once, where the rows are read:
 * while somebody's answer is not in it yet (whoTheStoryHasNotRead), the story is the sentence that says the report is being written,
 * with the labels of everybody who has answered, so the names come in through the same wrapper as every other label. Nothing is
 * stored, and the rest of the report is left as it is.
 */
export function theStoryWhileItIsWritten<T extends { report?: any; reportRounds?: any[] }>(ground: T, sentence: string): T {
  const story = (stored: any) => {
    if (!stored || typeof stored !== 'object') return stored;
    const out: any = { ...stored };
    if ('sharedPicture' in out) out.sharedPicture = sentence;
    if ('theOpening' in out) out.theOpening = sentence;
    if ('sharedPictureLines' in out) delete out.sharedPictureLines;
    return out;
  };
  return { ...ground, report: story(ground.report), ...(Array.isArray(ground.reportRounds) ? { reportRounds: ground.reportRounds.map(story) } : {}) };
}

/**
 * A PICTURE WRITTEN BEFORE ANYBODY HAD ANSWERED IS NOT SAID ONCE SOMEBODY HAS (31 December 2026). "Nobody has checked in yet, out of three
 * people." was stored when the report was first made, and stood on a day two people had answered, until the next write. How many it was
 * written from and how many have answered are both served beside it (behindTheAnswers), so the picture is said from those.
 */
export function withTheAnswersSinceNobodyHad<T extends Record<string, any>>(served: T): T {
  const b = served?.behindTheAnswers;
  if (!b || b.read !== 0 || !(b.answered > 0)) return served;
  const n = aNumberInWords(b.answered);
  const now = `${n.charAt(0).toUpperCase()}${n.slice(1)} ${b.answered === 1 ? 'person has' : 'people have'} answered, and what they said is not in this report yet.`;
  const out: any = { ...served, behindTheAnswers: { ...b, say: null } };
  for (const k of ['sharedPicture', 'theOpening']) if (typeof out[k] === 'string') out[k] = now;
  if (Array.isArray(out.sharedPictureLines) && out.sharedPictureLines.length) out.sharedPictureLines = [{ ...out.sharedPictureLines[0], text: now }];
  return out;
}
