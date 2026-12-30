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
import { aDaySaidInFull } from '../board/a-day-said-in-full';
import { AT_SEVEN, theHandOversSaid, aDateSaid, aTimeSaid, howOftenSaid, theDayMoved, theTimeMoved, type AChange, type HowItGoes, type TheRhythm } from './a-check-in-set-up-by-talking';

export const NOTHING_CHANGED = 'Nothing was changed.';

/** For something asked in a set-up that was read, and that nothing it keeps holds. */
export const NOT_KEPT_HERE = `I could not do that from here. ${NOTHING_CHANGED}`;

/** Given to a model whose words are shown as they are, in a lane that writes nothing. */
export const YOUR_WORDS_DO_NOTHING = 'Nothing is done, kept or sent by what you write here. Never say that you have done, saved, noted or sent something, or that you will. When they ask for something to be done, say plainly that you have not done it.';

/** Somebody invited, and how the invitation went, as addParticipant and addTheirWhatsAppNumber returned it; a WhatsApp message held for the night waits. */
export interface AnInvitation extends HowItGoes { name: string }

/** What the setup's writers returned (GroundsService.create, updateTimeline, addParticipant, addTheirWhatsAppNumber, handTheCheckInTo). */
export type ASetUpWrite =
  | { kind: 'opened'; groundId: string; label: string; invited: AnInvitation[]; notInvited: string[]; numbersNotKept: string[]; waitingForAnAdmin?: string[]; /** It waits for an admin to accept it, as its own record says, whoever is in it. */ waits?: boolean; forTheLead?: string; targetsKept?: number; targetsNotKept?: number; reminders?: AWrite; /** What was written of the signed contract it is the project of (theContractIsOpened). */ contract?: string[] }
  | { kind: 'not opened'; label: string; why: string }
  | { kind: 'changed'; groundId: string; label: string; brief: boolean; cadence: TheRhythm | null; day?: AChange['day']; opensAt?: AChange['opensAt']; renamed?: string; workingDays?: AChange['workingDays']; startsOn?: string; nextOpens?: { at: Date; zone: string } | null }
  | { kind: 'added'; groundId: string; label: string; invited: AnInvitation[]; notInvited: string[]; numbersNotKept: string[]; waitingForAnAdmin?: string[] }
  | { kind: 'handed over'; groundId: string; label: string; to: string; toUserId?: string; from?: string; reportsTo?: string }
  /* People invited to the organisation, in no check-in, each with how their welcome went, as UsersService.inviteMany returned it. */
  | { kind: 'invited here'; invited: AnInvitation[]; notInvited: string[] }
  | { kind: 'started again'; groundId: string; label: string }
  | { kind: 'confirmed'; groundId: string; label: string; whatsAppWaits?: boolean; nobodyInItYet?: boolean }
  | { kind: 'closed'; groundId: string; label: string }
  | { kind: 'project closed'; groundId: string; label: string; ending: string; finished: string[] }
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

/**
 * "Kevin Mutua has been invited by email and on WhatsApp, and Lucy Njeri has been invited by email.", from what each send did. A WhatsApp
 * message held for the organisation's night is said as going at seven, never as sent (D-138).
 */
function theInvitationsSaid(xs: AnInvitation[]): string {
  const way = (x: AnInvitation) => (x.byEmail && x.onWhatsApp ? (x.whatsAppWaits ? 'email, WhatsApp later' : 'both') : x.onWhatsApp ? (x.whatsAppWaits ? 'WhatsApp later' : 'WhatsApp') : x.byEmail ? 'email' : '');
  const said = (w: string, one: boolean) => {
    const has = one ? 'has' : 'have';
    switch (w) {
      case 'both': return `${has} been invited by email and on WhatsApp`;
      case 'email, WhatsApp later': return `${has} been invited by email, and the invitation on WhatsApp goes ${AT_SEVEN}`;
      case 'WhatsApp later': return `will be invited on WhatsApp ${AT_SEVEN}`;
      case 'WhatsApp': return `${has} been invited on WhatsApp`;
      case 'email': return `${has} been invited by email`;
      default: return `${has} been invited`;
    }
  };
  const ways = [...new Set(xs.map(way))];
  return `${ways.map((w) => { const names = xs.filter((x) => way(x) === w).map((x) => x.name); return `${saidAsAList(names)} ${said(w, names.length === 1)}`; }).join(', and ')}.`;
}

/** "The next check-in opens on Friday 8 January at 8am.", in the organisation's own day. */
export function theNextCheckInSaid(next: { at: Date; zone: string }): string {
  const hhmm = new Intl.DateTimeFormat('en-GB', { timeZone: next.zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(next.at);
  return `The next check-in opens on ${aDaySaidInFull(next.at)} at ${aTimeSaid(hhmm)}.`;
}

/** Whether this write changed anything, read from what its writer returned. */
function itWasDone(w: AWrite): boolean {
  switch (w.kind) {
    case 'written': return !!String(w.wrote ?? '').trim();
    case 'opened': case 'changed': case 'added': case 'handed over': case 'started again': case 'confirmed': case 'closed': case 'project closed': return !!w.groundId;
    case 'your number': return w.kept;
    case 'invited here': return w.invited.length > 0;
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
      /* A check-in that waits for an admin is said as waiting, with each person named once, never as people who could not be invited (D-161, D-170). */
      const waiting = w.waitingForAnAdmin ?? [];
      /* Set up for somebody else to run: it is theirs to read and confirm first, and the people in it wait for that (D-163). */
      const lead = w.forTheLead?.split(/\s+/)[0];
      const out = [
        w.forTheLead ? `I have set up "${w.label}" for ${w.forTheLead} to run, and sent it to ${lead} to read and confirm. ${lead} can change it first. Nobody is invited until ${lead} confirms it${waiting.length ? `, and then ${saidAsAList(waiting)} will be invited` : ''}.`
        : w.invited.length ? `I have opened "${w.label}". ${theInvitationsSaid(w.invited)}` : waiting.length ? `I have opened "${w.label}". It waits for an admin to accept it, and nobody is invited before then.`
        /* Nobody was to be invited, such as one she answers alone or a contract's project: it is open, and nothing went wrong. */
        : !w.notInvited.length ? `I have opened "${w.label}".${w.waits ? ' It waits for an admin to accept it.' : ''}` : `I have opened "${w.label}", but none of those people could be invited.`,
        ...(waiting.length && !w.forTheLead ? [`${saidAsAList(waiting)} will be invited as soon as an admin accepts it.`] : []),
        ...w.notInvited,
        ...(w.contract ?? []),
        ...(w.targetsKept ? [`The board now tracks ${w.targetsKept === 1 ? 'the target' : `the ${w.targetsKept} targets`} you gave.`] : []),
        ...(w.reminders ? saidOf(w.reminders) : []),
        ...(w.targetsNotKept ? [`${w.targetsNotKept === 1 ? 'One target' : `${w.targetsNotKept} targets`} you gave could not be put on the board, so add ${w.targetsNotKept === 1 ? 'it' : 'them'} on the check-in's board.`] : []),
      ];
      if (w.numbersNotKept.length) out.push(`The phone number for ${saidAsAList(w.numbersNotKept)} did not save, but ${w.numbersNotKept.length === 1 ? 'they are' : 'they are all'} on the check-in.`);
      return out;
    }
    case 'not opened':
      return [`I could not open "${w.label}". ${w.why}`];
    case 'changed': {
      /* What changed, and nothing about how it is worded inside (R13-15: "The people in it now read the new words about what it is for."). What it is
         for is said only when that is the change. */
      const often = w.cadence ?? (w.workingDays?.rhythm as TheRhythm | undefined);
      const moved = [
        (w.cadence || w.workingDays) && !w.day && often ? `The people in "${w.label}" now check in ${howOftenSaid({ cadence: often, ...(w.workingDays ? { workingDays: w.workingDays.days } : {}) })}.` : '',
        w.day ? theDayMoved(w.label, w.day, w.cadence, true) : '',
        w.opensAt ? theTimeMoved(w.label, w.opensAt, true).replace(/^Done\. /, '') : '',
        w.startsOn ? `"${w.label}" now starts on ${aDateSaid(w.startsOn)}.` : '',
        w.renamed ? `It is now called "${w.renamed}".` : '',
      ].filter(Boolean);
      /* When it next asks, by the one rule Ask's record reads (whenTheTeamsNextCheckInOpens), once the schedule is written: Patience changed the
         days and Ask could not then say when Tunde is next asked (the 21 December demo run, F2.9). */
      if (moved.length && w.nextOpens) moved.push(theNextCheckInSaid(w.nextOpens));
      /* Every part that was written is said: a new purpose beside a new schedule was left out of the "Done" (the 20 December demo run, F2.9). */
      const forWhat = w.brief ? `I have changed what "${w.label}" is for.` : '';
      return [moved.length ? [`Done. ${moved.join(' ')}`, forWhat].filter(Boolean).join(' ') : forWhat || `I have changed "${w.label}".`];
    }
    case 'added': {
      const out = w.invited.length ? [`I have added ${saidAsAList(w.invited.map((x) => x.name))} to "${w.label}". ${theInvitationsSaid(w.invited)}`] : [];
      if (w.waitingForAnAdmin?.length) out.push(`I have added ${saidAsAList(w.waitingForAnAdmin)} to "${w.label}". "${w.label}" waits for an admin to accept it, and ${w.waitingForAnAdmin.length === 1 ? 'they' : 'each of them'} will be invited as soon as an admin does.`);
      out.push(...w.notInvited);
      if (w.numbersNotKept.length) out.push(`The phone number for ${saidAsAList(w.numbersNotKept)} did not save, but ${w.numbersNotKept.length === 1 ? 'they are' : 'they are all'} on "${w.label}".`);
      return out;
    }
    case 'invited here': {
      /* Each person by name, with how their welcome went, the say-back's own words in the past tense (the 21 December demo run, F4.D1, F5.D1:
         "1 person was invited" closed a reply that had named three). */
      const welcomed = (xs: AnInvitation[]) => {
        const way = (x: AnInvitation) => (x.byEmail && x.onWhatsApp ? 'by email and on WhatsApp' : x.onWhatsApp ? 'on WhatsApp' : x.byEmail ? 'by email' : '');
        return [...new Set(xs.map(way))].map((w) => {
          const names = xs.filter((x) => way(x) === w).map((x) => x.name.split(/\s+/)[0]);
          return w ? `${saidAsAList(names)} ${names.length === 1 ? 'got a welcome' : 'each got a welcome'} from you ${w}.` : `${saidAsAList(names)} ${names.length === 1 ? 'has' : 'have'} not been sent a welcome yet.`;
        }).join(' ');
      };
      return [
        ...(w.invited.length ? [`I have invited ${saidAsAList(w.invited.map((x) => x.name))} to join, in no check-in for now. ${welcomed(w.invited)}`] : []),
        ...w.notInvited,
      ];
    }
    case 'handed over':
      return theHandOversSaid([w], 'now');
    case 'started again':
      return [`I have started "${w.label}" again, as it was. The people in it will be asked at its next check-in.`];
    case 'project closed':
      return [`I have closed "${w.label}", and everybody in it is told by email. The outcome says "${w.ending}"${w.finished.length ? ` ${saidAsAList(w.finished).replace(/^./, (c) => c.toUpperCase())} ${w.finished.length === 1 ? 'is' : 'are'} marked as finished.` : ''} It goes into your history.`];
    case 'closed':
      return [`I have closed "${w.label}". Nobody in it had been invited, so nobody was told anything.`];
    case 'confirmed':
      if (w.nobodyInItYet) return [`You have confirmed "${w.label}", so it has started.`];
      /* At night the WhatsApp invitations are held until seven, by the one reader of quiet hours, so the sentence says so (D-365M). */
      return [w.whatsAppWaits
        ? `You have confirmed "${w.label}", so it has started. The invitations by email go now, and any on WhatsApp go ${AT_SEVEN}.`
        : `You have confirmed "${w.label}", so it has started and the people in it are sent their invitations now.`];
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
  /* Every check-in handed over is said together, where the first one was (theHandOversSaid; the 21 December demo run, F1.4). */
  const handed = writes.filter((w): w is Extract<AWrite, { kind: 'handed over' }> => w.kind === 'handed over');
  const out = writes.flatMap((w) => (w.kind !== 'handed over' ? saidOf(w) : w === handed[0] ? theHandOversSaid(handed, 'now') : [])).map((s) => s.trim()).filter(Boolean);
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
