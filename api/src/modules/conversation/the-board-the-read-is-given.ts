import { theAccountOf } from '../account/the-account';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import { theCheckInsWallFor, theyMayReadThisName } from '../board/who-may-read-a-record';

/**
 * THE WAITS ON RECORD THE ASSESSMENT IS GIVEN (one-source plan, step 2, 23 December 2026; step 3, 24 December).
 *
 * The same-wait read (`THE_SAME_WAIT_PROMPT`) re-read the waits to say which open wait each was. That now happens in the one assessment of
 * the conversation, which is given the people in the check-in and the waits on record, cut for the speaker by the one reader filter
 * (theAccountForThisReader), so the read is never given what this person may not read. The waits are named w1, w2 and so on, and turned
 * back into their rows' ids once the read is kept (`waitIds`). The items are read once, by the board's own read: making them from the
 * assessment too gave due days nobody said on the step 2 replays, so the assessment is no longer given the board's records.
 */
export async function theBoardTheReadIsGiven(
  prisma: any,
  a: { groundId: string; participantId: string; checkInId: string; isTheLead: boolean },
): Promise<{ board: { people: string[]; waits: string[] }; waitIds: Map<string, string> } | null> {
  const ground: any = await Promise.resolve(prisma?.ground?.findUnique?.({
    where: { id: a.groundId },
    select: {
      peersVisibleToEachOther: true, initiatorId: true,
      participants: { select: { id: true, userId: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } },
    },
  })).catch(() => null);
  if (!ground) return null;
  const account = theAccountForThisReader(await theAccountOf(prisma, a.groundId), { participantId: a.participantId, runsIt: a.isTheLead });
  const nameOf = new Map<string, string>(((ground.participants ?? []) as any[]).map((p) => [String(p.id), [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ').trim() || String(p.nameGiven ?? '').trim()]));
  const wall = theCheckInsWallFor(ground, { participantId: a.participantId, isLead: a.isTheLead });
  const mayName = (pid: string | null | undefined) => !!pid && theyMayReadThisName({ participantId: a.participantId, isLead: a.isTheLead }, pid, wall);
  const named = (pid: string | null | undefined) => (pid === a.participantId ? 'this same person' : mayName(pid) ? nameOf.get(String(pid)) || null : null);
  const waitIds = new Map<string, string>();
  const waits = account.waits
    /* Only a wait of somebody this person may read by name, as two people's waits were only ever folded (peersAreNamedOn). */
    .filter((w) => w.fromParticipantId === a.participantId || mayName(w.fromParticipantId))
    .filter((w) => w.open || (w.fromParticipantId === a.participantId && w.sourceCheckInId === a.checkInId))
    .map((w) => {
      const id = `w${waitIds.size + 1}`;
      waitIds.set(id, w.id);
      const on = named(w.onParticipantId) ?? w.onLabel;
      return `[${id}] ${w.what}${on ? ` (waiting on ${on})` : ''}, said by ${named(w.fromParticipantId) ?? 'somebody else in the check-in'}${w.open ? '' : ', over'}`;
    });
  const people = [...nameOf.entries()].filter(([pid, n]) => n && (pid === a.participantId || mayName(pid))).map(([, n]) => n);
  return {
    board: { people, waits },
    waitIds,
  };
}
