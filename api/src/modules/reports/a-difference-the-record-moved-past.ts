import { theAccountOf, type TheAccount } from '../account/the-account';
import { labelsForParties } from './party-labels';
import { whoIsBehindALabel } from './a-correction-is-their-latest-word';

/**
 * A DIFFERENCE THE RECORD HAS MOVED PAST IS NOT KEPT (retest 28, D-02-R28-03 and D-02-R28-04).
 *
 * The report's differences are the model's, written from the record as it was when the write began (`builtAt`), and a write takes minutes,
 * on a busy day most of an hour. At 05:02 Wairimu said "It was 4 hours like Achieng said"; at 05:15 Neema said the release orders came on
 * Wednesday, and her wait for them ended. Forty minutes later the board, the weekly's For next week, Today and Ask, which all read the
 * stored differences, still set Achieng's 4 hours against Wairimu's half an hour and told Musa to send the five release orders.
 *
 * A difference stands on what it is about. Once the record has moved past that, since the report read it, the difference is the report's
 * to write again, and until it is, it is not kept: what it is about ended (its wait, or a wait on its item, or the item was done), or one of
 * the people on its sides has spoken on it again. Read from the account, in code, so every reader of the stored report reads the same.
 */
export function aDifferenceTheRecordHasMovedPast(d: any, account: TheAccount, since: Date, whoIs: (label: string) => string | null): boolean {
  const after = (on: Date | string | null | undefined) => !!on && new Date(on).getTime() > since.getTime();
  const about = String(d?.about ?? '').trim();
  const wait = about ? account.waits.find((w) => w.id === about) : null;
  const item = about ? account.items.find((i) => i.id === (wait?.workItemId ?? about)) : null;
  if (wait && after(wait.ended?.on)) return true;
  if (!item) return false;
  if (item.waits.some((w) => after(w.ended?.on)) || (item.isDone && after(item.stood[item.stood.length - 1]?.on))) return true;
  const sides: any[] = Array.isArray(d?.positions) ? d.positions : Array.isArray(d?.perspectives) ? d.perspectives : [];
  const people = new Set(sides.map((s) => whoIs(String(s?.participantLabel ?? s?.who ?? ''))).filter(Boolean));
  return item.saidSince.some((l) => !!l.participantId && people.has(l.participantId) && after(l.createdAt));
}

/**
 * The stored report's differences, without those the record has moved past since it was read. Run by the record-changed follower at once,
 * before the week is built, and by the report's own write as it lands, since what it read may have moved while it wrote. Never throws.
 */
export async function leaveOutTheDifferencesTheRecordMovedPast(prisma: any, groundId: string): Promise<void> {
  const report: any = await Promise.resolve(prisma?.report?.findUnique?.({ where: { groundId }, select: { divergences: true, builtAt: true } })).catch(() => null);
  const divergences: any[] = Array.isArray(report?.divergences) ? report.divergences : [];
  if (!divergences.length || !report?.builtAt) return;
  const [account, participants] = await Promise.all([
    theAccountOf(prisma, groundId).catch(() => null),
    Promise.resolve(prisma?.groundParticipant?.findMany?.({ where: { groundId }, include: { user: { select: { firstName: true, lastName: true } } } })).catch(() => []),
  ]);
  if (!account) return;
  const whoIs = whoIsBehindALabel(participants ?? [], labelsForParties((participants ?? []) as any));
  const standing = divergences.filter((d) => !aDifferenceTheRecordHasMovedPast(d, account, new Date(report.builtAt), whoIs));
  if (standing.length === divergences.length) return;
  await Promise.resolve(prisma?.report?.update?.({ where: { groundId }, data: { divergences: standing } })).catch(() => undefined);
}
