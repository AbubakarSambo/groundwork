/**
 * ADD SOMETHING, ANY TIME (Hafsah, after polish round 3, 26 October 2026).
 *
 * Between check-ins a person can add something: the "Add something" button on the web and the phone, and any message on WhatsApp. It goes
 * into the record the same way an answer does, so it is filed against the right deal, person or promise and appears on the board where it
 * belongs. It is not a private note: those stay as they are (between-session-notes.ts), and nothing typed in Ask reaches the record.
 *
 * HOW. What they add is an answer in their check-in. If one is open, it goes straight in. If not, their next check-in opens now, and what they
 * added is its first turn: nothing of ours is stored before it (D-01-R1-01). Groundwork takes it, says where it goes, and
 * asks at most two follow-ups for what the board needs (a-short-day.ts), then closes.
 */
export const WHAT_WOULD_YOU_LIKE_TO_ADD = 'What would you like to add?';

export const ADD_SOMETHING_REFUSED = {
  empty: 'Write what you want to add first.',
  notInIt: 'You are not in this check-in, so nothing can be added to it here.',
  nothingToAddTo: 'This check-in has no check-in open or coming up to add to.',
} as const;

/** Their check-in to add to: the one open, else the next one waiting, else none. */
export function theCheckInToAddTo<T extends { id: string; status: string; sessionNumber: number }>(theirs: readonly T[]): T | null {
  const open = theirs.filter((c) => c.status === 'IN_PROGRESS').sort((a, b) => b.sessionNumber - a.sessionNumber)[0];
  if (open) return open;
  return theirs.filter((c) => c.status === 'NOT_STARTED').sort((a, b) => a.sessionNumber - b.sessionNumber)[0] ?? null;
}

/**
 * WHAT THEY WROTE ANSWERS THE OPENING THEY WERE SENT (the 20 December demo run, F2.5 and F5.E4). The morning's opening reached Tunde by
 * WhatsApp ("The reply on the Import Duty Exemption Certificate for the packaging machinery was due on Tuesday 5 January. Has anything come
 * back...?") and by email, and he answered "Done.". His words opened the session the way Add something does, with nothing of ours before
 * them, so the model read "Done" with no question in front of it and tied it to another item. Where this session's opening was told to them
 * (the session-ready stamp, or a WhatsApp opening that went, free or as a template), the opening is the first turn and their words answer it.
 * Where nothing was told, they wrote first and their words are the first turn (D-01-R1-01). Every door asks this one question.
 */
export async function theOpeningWasToldThem(prisma: any, checkIn: { id: string; sessionReadyNotifiedAt?: Date | string | null }): Promise<boolean> {
  if (checkIn.sessionReadyNotifiedAt) return true;
  const went = await Promise.resolve(prisma?.whatsAppSend?.findFirst?.({
    where: { checkInId: checkIn.id, sentAt: { not: null }, OR: [{ kind: { startsWith: 'checkin-open' } }, { kind: { startsWith: 'checkin-catch-up' } }] },
    select: { id: true },
  })).catch(() => null);
  return !!went;
}
