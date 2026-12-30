/**
 * A COMMITMENT IS WRITTEN IN ONE PLACE, WHOEVER ASKED FOR THE CHANGE.
 *
 * The panel's routes (`/commitments`) and Ask Groundwork both add a commitment, mark one done and
 * move its deadline. They call these functions, so there is never a second copy of the write that
 * could drift from the first. Who may ask is decided by each caller, before it gets here. What the
 * write itself does is decided only here.
 *
 * Plain functions over prisma, for the same reason `mirrorCommitment` is: the assistant and the
 * public API both need them, and neither should have to import the other's module.
 */
import { PrismaService } from '../prisma/prisma.service';
import { thePromisesNow } from '../board/where-each-thing-stands-now';
import type { WhatAPromiseNowIs } from './a-correction-is-checked-like-a-claim';
import { theDay } from './a-change-said-back-first';
import { keepAMoveOnItsPromise } from '../conversation/a-correction-is-kept-on-its-item';

export async function addACommitment(
  prisma: PrismaService,
  args: { organizationId: string; personExternalId: string; subjectExternalId?: string | null; /** Who asked them to do it, where somebody did (the-work-asked-for.ts). */ askedByExternalId?: string | null; /** Asked again every working day or week, until stopped. */ askedEvery?: string | null; text: string; dueSaid: string | null; dueAt: Date | null; source: string; /** When it was said, where that is not now: a message received a few minutes ago. */ statedAt?: Date },
) {
  return prisma.commitment.create({
    data: {
      organizationId: args.organizationId,
      personExternalId: args.personExternalId,
      subjectExternalId: args.subjectExternalId ?? null,
      text: args.text,
      dueSaid: args.dueSaid,
      dueAt: args.dueAt,
      state: 'OPEN',
      source: args.source,
      ...(args.statedAt ? { statedAt: args.statedAt } : {}),
      ...(args.askedByExternalId ? { askedByExternalId: args.askedByExternalId, ...(args.askedEvery ? { askedEvery: args.askedEvery } : {}) } : {}),
    },
  });
}

/**
 * A PROMISE THEY SAID OUTSIDE A CHECK-IN IS KEPT IN THE CHECK-IN IT BELONGS TO (D-03-R34-01), whether they said yes to it in Ask or said it in
 * passing in Chat or on WhatsApp. There it is that check-in's own promise, as a yes in the check-in writes one, which Ask, My work and the board
 * all read. Only one that belongs to no check-in they are still in is kept on the organisation's list. Which check-in is the caller's reading.
 */
export async function keepAPromise(
  prisma: PrismaService,
  args: { organizationId: string; personExternalId: string; userId: string | null; groundId: string | null; text: string; dueSaid: string | null; dueAt: Date | null; source: string },
) {
  const inCheckIn = args.groundId && args.userId
    ? await Promise.resolve((prisma as any).groundParticipant?.findFirst?.({ where: { groundId: args.groundId, userId: args.userId, leftAt: null }, select: { id: true } })).catch(() => null)
    : null;
  if (inCheckIn) return prisma.groundCommitment.create({ data: { groundId: args.groundId!, participantId: String(inCheckIn.id), text: args.text, whenSaid: args.dueSaid, explicit: true, status: 'UNKNOWN', source: 'CHECK_IN' } });
  return addACommitment(prisma, { organizationId: args.organizationId, personExternalId: args.personExternalId, text: args.text, dueSaid: args.dueSaid, dueAt: args.dueAt, source: args.source });
}

export async function markACommitmentDone(prisma: PrismaService, id: string) {
  return prisma.commitment.update({ where: { id }, data: { state: 'KEPT', resolvedAt: new Date() } });
}

/**
 * MOVE ONE DEADLINE. The organisation's row is moved, and so is the check-in's own row where this
 * one was copied from a check-in, because the check-in's record stays the authority for the check-in
 * and would otherwise still say the old day. The words said are kept beside the day, as always.
 */
export async function moveACommitmentsDeadline(prisma: PrismaService, id: string, dueAt: Date, dueSaid: string) {
  const moved = await prisma.commitment.update({ where: { id }, data: { dueAt, dueSaid } });
  if (moved.sourcePersonObjectiveId) {
    await prisma.personObjective.update({
      where: { id: moved.sourcePersonObjectiveId },
      data: { dueDate: dueAt, dueSaid },
    });
  }
  return moved;
}

/**
 * A PROMISE MADE IN A CHECK-IN IS CLOSED HERE, ON ANY PROOF IN THE RECORD, WHOEVER SENT IT (Halden round 3, group 8; scoring-c 1.4, M18).
 *
 * Zainab's promise to reply to the MITI invitation was told to Ebele as unmentioned for eleven weeks, though Chinedu had reported on 10
 * September that she sent it, with the desk officer's reply attached: a promise closed only on its owner's own words. Proof settles it now,
 * whoever's line carries it (conversation/settled-by-proof.ts reads the whole check-in), and so does a correction that holds. Only DONE:
 * proof never marks a promise not done. Written only while it is still as it was read: a hand that moved it meanwhile wins.
 */
export async function closeAPromiseOnProof(
  prisma: PrismaService,
  s: { id: string; settledBy: 'PROVEN' | 'CONFIRMED'; wasOpen: boolean },
  now: Date = new Date(),
): Promise<number> {
  const db = prisma as any;
  const done = s.wasOpen
    ? await db.groundCommitment.updateMany({ where: { id: s.id, status: 'UNKNOWN' }, data: { status: 'DONE', settledAt: now, settledInCheckInId: null, settledBy: s.settledBy } })
    : await db.groundCommitment.updateMany({ where: { id: s.id, status: 'DONE', OR: [{ settledBy: null }, { settledBy: 'SAID' }] }, data: { settledBy: s.settledBy } });
  return done?.count ?? 0;
}

/**
 * A PROMISE THEIR OWN WORDS SETTLE, IN THE CHECK-IN WHERE THEY SAID IT (Msingi round 2, M18).
 *
 * The conversation's one reading says what happened to each open promise of theirs (comparedWithLastTime.promisesDue): a message that
 * delivers it ("486 of 486, file attached") is DONE, one that says it was not done is NOT_DONE. It is written here, as every other change
 * to a promise's state is, and only while it is still open: a hand that moved it meanwhile wins. A file that came with the delivery is
 * read against the promise afterwards (settled-by-proof.ts), and moves it up to proven through closeAPromiseOnProof.
 */
export async function settleAPromiseFromTheirWords(
  prisma: PrismaService,
  s: { id: string; status: 'DONE' | 'NOT_DONE'; checkInId: string; words?: string | null; by?: string | null },
  now: Date = new Date(),
): Promise<number> {
  const db = prisma as any;
  /* The words that settled it are kept with it, from the same reading (day 2, retest 8), and whose they were (`by`, their place in the check-in;
     fix round 30, DF: D-12-R23-04), so whoever reads it is told what settled it and who said it. */
  const done = await db.groundCommitment.updateMany({ where: { id: s.id, status: 'UNKNOWN' }, data: { status: s.status, settledAt: now, settledInCheckInId: s.checkInId, settledBy: 'SAID', settledWords: s.words ?? null, ...(s.by ? { settledByParticipantId: s.by } : {}) } });
  return done?.count ?? 0;
}

/**
 * WHAT A CORRECTION THAT HOLDS SETTLES ABOUT A PROMISE (Halden round 3, group 8). Its state, as the correction shows it, on the check-in's own
 * row, or a to-do met. Every promise the correction settles is written here, not only the one the check named.
 *
 * `now` is when it happened: the day the speaker gave, where they gave one, so a promise kept on its day is never shown late because it was told
 * later (retest 23, D-02-R23-02). DROPPED is the store's ending for a promise called off, which nobody failed (D-12-R23-04).
 *
 * ONE WRITE, ON THE PROMISE (fix round 27, Y: D-02-R26-01, D-12-R26-02): its state, who said it (`by`, their place in the promise's check-in)
 * and their words, so every reader reads how it ended from the promise. The record line it was written from is never rewritten.
 */
export async function settleAPromiseByACorrection(
  prisma: PrismaService,
  p: { id: string; table: 'commitment' | 'todo'; nowIs: WhatAPromiseNowIs; words?: string | null; byUserId?: string | null; dueOn?: Date | null; says?: string | null },
  now: Date = new Date(),
): Promise<number> {
  const db = prisma as any;
  /* How many rows it changed, so what Ask says it changed is what was written (retest 21, D-02-R21-01). */
  if (p.table === 'commitment') {
    const [row] = await thePromisesNow<{ groundId: string; status: string; participantId: string | null; text: string | null; whenSaid: string | null }>(prisma, { id: p.id }, { select: { groundId: true, status: true, participantId: true, text: true, whenSaid: true } }).catch(() => []);
    const by = row?.groundId && p.byUserId ? await Promise.resolve(db.groundParticipant?.findFirst?.({ where: { groundId: row.groundId, userId: p.byUserId }, select: { id: true } })).catch(() => null) : null;
    /* Open again is said and not yet settled, as a promise is before anybody settles it: nothing of how it ended is kept (D-17-R32-02). */
    const open = p.nowIs === 'OPEN';
    /* Already so, how it was settled (proven, confirmed) stays. */
    await db.groundCommitment.update({ where: { id: p.id }, data: {
      status: open ? 'UNKNOWN' : p.nowIs, settledAt: open ? null : now, settledInCheckInId: null, settledWords: open ? null : p.words?.trim() || null, settledByParticipantId: open ? null : by?.id ?? null,
      ...(open ? { settledBy: null } : row?.status === p.nowIs ? {} : { settledBy: 'SAID' }),
      /* A promise still to do, moved to another day, is due on that day, on the promise every list reads. Moses moved his brackets from
         Wednesday to Thursday and was told so, while his list kept Wednesday (retest 38, D-03-R38-01). */
      /* And its words lose the old day, so no reader says it again (retest 41, D-03-R41-01: "ring the Birembo in-charge on Tuesday morning"). */
      ...(open && p.dueOn ? { whenSaid: `by ${theDay(p.dueOn, now)}`, whenSaidWordForWord: false, ...(p.says ? { text: p.says, action: p.says, saidWordForWord: false } : {}) } : {}),
    } });
    /* And in the reading of the check-in it was said in, so reading that check-in again keeps the move (Hafsah, 28 December). */
    if (open && p.dueOn && row?.groundId && row.participantId && row.text) {
      await keepAMoveOnItsPromise(prisma, { groundId: row.groundId, participantId: row.participantId, promiseId: p.id, was: { text: row.text, whenSaid: row.whenSaid ?? null }, says: p.says ?? row.text, when: `by ${theDay(p.dueOn, now)}`, by: p.byUserId ?? null, on: now }).catch(() => 0);
    }
    return 1;
  }
  if (p.nowIs === 'DONE') { await db.personObjective.update({ where: { id: p.id }, data: { status: 'MET', statusChangedAt: now } }); return 1; }
  return 0;
}

/**
 * THE DAY A SETTLED PROMISE ENDED, PUT RIGHT FROM ITS OWN WORDS (fix round 29, CA: D-02-R28-02). A promise settled before the readings gave
 * a day kept the time its words were heard. Only the day changes, and only while it still ended as it was read.
 */
export async function theDayASettledPromiseEnded(prisma: PrismaService, p: { id: string; status: string; settledAt: Date }, on: Date): Promise<number> {
  const done = await (prisma as any).groundCommitment.updateMany({ where: { id: p.id, status: p.status, settledAt: p.settledAt }, data: { settledAt: on } });
  return done?.count ?? 0;
}

/**
 * A PROMISE SETTLED ON WORDS ITS OWN READING DOES NOT LET STAND IS OPEN AGAIN (fix round 30, DF: D-17-R29-02). Settled before round 29's rule,
 * George's payment was kept done on a claim the same check-in told him stays unconfirmed. Only while it still ended as it was read.
 */
export async function aPromiseSettledOnWordsThatDoNotStand(prisma: PrismaService, p: { id: string; status: string; settledAt: Date }): Promise<number> {
  const done = await (prisma as any).groundCommitment.updateMany({ where: { id: p.id, status: p.status, settledAt: p.settledAt, settledBy: 'SAID' }, data: { status: 'UNKNOWN', settledAt: null, settledInCheckInId: null, settledBy: null, settledWords: null, settledByParticipantId: null } });
  return done?.count ?? 0;
}

/** Whose words settled a promise, where it was settled before that was kept (fix round 30, DF: D-12-R23-04). Never over one already kept. */
export async function whoseWordsSettledAPromise(prisma: PrismaService, id: string, participantId: string): Promise<number> {
  const done = await (prisma as any).groundCommitment.updateMany({ where: { id, settledByParticipantId: null, settledBy: 'SAID' }, data: { settledByParticipantId: participantId } });
  return done?.count ?? 0;
}

/**
 * A PROMISE KEPT TWICE IS KEPT ONCE (retest 42, D-03-R42-01). Moses told Chat his nine sites list was on his list four times; the copies were
 * called off, so the board said "4 were called off" of promises nobody called off. A copy the person names is folded into the promise it
 * repeats: the copy goes, as a promise whose line is replaced goes (a-promise-goes-with-its-line), and the one kept is unchanged.
 */
export async function foldACopyIntoItsPromise(prisma: PrismaService, copyId: string, keptId: string): Promise<boolean> {
  const db = prisma as any;
  const [copy, kept] = await Promise.all([copyId, keptId].map((id) => thePromisesNow<{ id: string; groundId: string; participantId: string | null; text: string | null; whenSaid: string | null; alsoSaidAs?: string[] }>(prisma, { id }, { select: { id: true, groundId: true, participantId: true, text: true, whenSaid: true, alsoSaidAs: true } }).then((r) => r[0] ?? null, () => null)));
  if (!copy || !kept || copy.groundId !== kept.groundId || copy.participantId !== kept.participantId) return false;
  /* And in the readings: the copy said in a check-in is the promise kept, so reading that check-in again keeps it once (retest 45, D-03-R45-02). */
  await keepAMoveOnItsPromise(prisma, { groundId: copy.groundId, participantId: String(copy.participantId), promiseId: keptId, was: { text: String(copy.text ?? ''), whenSaid: copy.whenSaid ?? null }, says: String(kept.text ?? ''), when: kept.whenSaid ?? null, by: null, on: new Date() }).catch(() => 0);
  /* The copy's words stay on the promise kept, with those of any copy joined to it before, so a later reading knows they are this promise (retest 52, D-03-R49-01). */
  await db.groundCommitment.update({ where: { id: keptId }, data: { alsoSaidAs: { push: [String(copy.text ?? ''), ...(copy.alsoSaidAs ?? [])] } } }).catch(() => undefined);
  await db.groundCommitment.delete({ where: { id: copyId } });
  return true;
}
