/**
 * A REPLY SAYS "DONE" ONLY FROM THE RESULT OF THE WRITE (Halden round 3, group 7).
 *
 * "I have updated the finance check-in" was said six times in the quarter, and "I have added an action tracker", "Yes, I have added the due
 * date column" and "led by Musa Bello" besides, with nothing written behind any of them. The model wrote those replies, in the past tense,
 * before or without the write. Now only a writer can say it happened. Every lane that writes, sends or builds (setup, goal change, the team
 * loop, reports on request, documents to the Desk, leave, hours and spending) hands what its writer returned to this one function, and what
 * the person reads is made here, by code, from that result alone. The model writes only the say-back, which looks ahead.
 *
 * A write that failed, or a draft that dropped before anything was written, says plainly "Nothing was changed."
 *
 * Whether something was done is a fixed fact, read from the write (fix rule 4's exception), and the write is the one source of "done" (rule 3).
 */
import { saidAsAList } from './what-a-new-check-in-would-be';
import { RHYTHM_SAID } from './a-check-in-set-up-by-talking';
import { type TheRhythm } from '../entry/what-they-asked-for-in-so-many-words';

export const NOTHING_CHANGED = 'Nothing was changed.';

/** What the setup's writers returned (GroundsService.create, updateTimeline, addParticipant, addTheirWhatsAppNumber, handTheCheckInTo). */
export type ASetUpWrite =
  | { kind: 'opened'; groundId: string; label: string; invited: string[]; notInvited: string[]; numbersNotKept: string[] }
  | { kind: 'not opened'; label: string; why: string }
  | { kind: 'changed'; groundId: string; label: string; brief: boolean; cadence: TheRhythm | null }
  | { kind: 'added'; groundId: string; label: string; invited: string[]; notInvited: string[]; numbersNotKept: string[] }
  | { kind: 'handed over'; groundId: string; label: string; to: string }
  | { kind: 'not changed'; label: string; why: string }
  | { kind: 'your number'; kept: boolean; why?: string };

/**
 * What any other writer returned. `wrote` is what the writer handed back to show the write happened: the id of the row it wrote, or for a
 * writer that returns a count, that count. `says` is the sentence made from that result. With nothing in `wrote`, nothing is said done.
 */
export type AWrite =
  | ASetUpWrite
  | { kind: 'written'; wrote: string | null | undefined; says: string }
  | { kind: 'not written'; why?: string | null };

/** Whether this write changed anything, read from what its writer returned. */
function itWasDone(w: AWrite): boolean {
  switch (w.kind) {
    case 'written': return !!String(w.wrote ?? '').trim();
    case 'opened': case 'changed': case 'added': case 'handed over': return !!w.groundId;
    case 'your number': return w.kept;
    default: return false;
  }
}

/** The sentences for one write, made only from what its writer returned. */
function saidOf(w: AWrite): string[] {
  switch (w.kind) {
    case 'written':
      return itWasDone(w) ? [w.says] : [];
    case 'not written':
      return w.why ? [w.why] : [];
    case 'opened': {
      const out = [w.invited.length ? `I have opened "${w.label}". ${saidAsAList(w.invited)} ${w.invited.length === 1 ? 'has' : 'have'} been invited.` : `I have opened "${w.label}", but none of those people could be invited.`, ...w.notInvited];
      if (w.numbersNotKept.length) out.push(`The phone number for ${saidAsAList(w.numbersNotKept)} did not save, but ${w.numbersNotKept.length === 1 ? 'they are' : 'they are all'} on the check-in.`);
      return out;
    }
    case 'not opened':
      return [`I could not open "${w.label}". ${w.why}`];
    case 'changed':
      return [`I have changed "${w.label}".${w.brief ? ' The people in it now read the new words about what it is for.' : ''}${w.cadence ? ` They now check in ${RHYTHM_SAID[w.cadence]}.` : ''}`];
    case 'added': {
      const out = w.invited.length ? [`I have added ${saidAsAList(w.invited)} to "${w.label}", and ${w.invited.length === 1 ? 'they have' : 'they have each'} been invited.`] : [];
      out.push(...w.notInvited);
      if (w.numbersNotKept.length) out.push(`The phone number for ${saidAsAList(w.numbersNotKept)} did not save, but ${w.numbersNotKept.length === 1 ? 'they are' : 'they are all'} on "${w.label}".`);
      return out;
    }
    case 'handed over':
      return [`${w.to} now runs "${w.label}". You are still on it as the person it reports to, and you still read all of it.`];
    case 'not changed':
      return [`I did not change "${w.label}". ${w.why}`];
    case 'your number':
      return [w.kept ? 'Your own WhatsApp number is kept, so your check-ins reach you there as well.' : `Your own WhatsApp number was not kept. ${w.why ?? ''}`.trim()];
  }
}

/**
 * WHAT WAS DONE, said from the writers' own results: one sentence for each thing written, and why for each thing that was not. When nothing at
 * all was written, it says so plainly: "Nothing was changed."
 */
export function whatWasDone(result: AWrite | readonly AWrite[] | null | undefined): string {
  const writes = (Array.isArray(result) ? result : result ? [result] : []) as readonly AWrite[];
  const out = writes.flatMap(saidOf).map((s) => s.trim()).filter(Boolean);
  if (!writes.some(itWasDone) && !out.some((s) => /nothing was changed/i.test(s))) out.push(NOTHING_CHANGED);
  return out.join(' ');
}

/**
 * A writer that threw, said as not written. The reason is said only when the writer gave one for people to read (a refusal the product words,
 * such as "That day is already taken"); a database's or a library's own message is never put in front of anybody.
 */
export function notWritten(err: unknown, before = 'I could not do it.'): AWrite {
  const forPeople = typeof (err as any)?.getStatus === 'function';
  const m = forPeople && typeof (err as any)?.message === 'string' ? String((err as any).message).trim() : '';
  return { kind: 'not written', why: m ? `${before} ${/[.!?]$/.test(m) ? m : `${m}.`}` : before };
}
