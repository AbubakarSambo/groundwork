import { createHash } from 'crypto';
import { GroundStatus } from '@prisma/client';
import { GroundworkEvents, type RecordChangedEvent } from '../../common/events';
import { theAccountOf, type TheAccount, type AnItemsAccount } from './the-account';
import { THE_JUDGEMENT_ROOM_KEY, THE_JUDGEMENT_POPULATION_KEY } from '../reports/the-judgement-over-the-answers';

/**
 * THE RECORD CHANGED, ONCE, AND THE JUDGEMENTS IT TOUCHES (one-source plan, step 3, 24 December 2026).
 *
 * Every stored judgement (the report's story, each item's risk) kept fresh by its own patch: an hourly test of six kinds of timestamp, a
 * catch-up after a correction, a "figures landed" event heard by three writers, a risk refresh called from ten places. Each patch missed a
 * change another caught, and two pages said one fact two ways until the next patch. Now one event says the record changed, wherever it
 * changed; its one follower (afterTheRecordChanged) builds the account, and writes again only the judgements whose fingerprint moved. A
 * fingerprint is a hash of the slice of the account a judgement is written from: the whole check-in for the story, one item for its risk.
 * They are kept on the report (`engagement.readFrom`) when the write lands, so a write that failed is written on the next event, or the
 * hourly one. Opening a page never fires it.
 */

const hash = (x: unknown): string => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 24);

/** The facts an item's risk is written from: where it stands, its due day, details, files, waits and the words about it. */
const anItemsSlice = (i: AnItemsAccount) => [
  i.id, i.name, i.stage, i.due?.day ?? null, i.ownerParticipantId, i.details.map((d) => [d.label, d.value]),
  i.files.map((f) => [f.documentId, f.isProof, f.shows]), i.waits.map((w) => [w.id, w.what, w.open, w.onParticipantId, w.onLabel]),
  i.cameFrom?.text ?? null, i.saidSince.map((l) => l.text),
];

/** `stands`: each item as it stands on its own, with none of the check-in's promises: whether the thing itself has changed since somebody was told of it. */
export interface TheFingerprints { story: string; items: Record<string, string>; stands: Record<string, string> }

/** How one item stands: its slice, without the words of whoever would be told, who knows what they said themselves. */
export const howAnItemStands = (i: AnItemsAccount, exceptTheWordsOf: string | null): string => hash([
  i.stage, i.due?.day ?? null, i.ownerParticipantId, i.details.map((d) => [d.label, d.value]), i.files.map((f) => [f.documentId, f.isProof, f.shows]),
  i.waits.map((w) => [w.id, w.open]), i.saidSince.filter((l) => !exceptTheWordsOf || l.participantId !== exceptTheWordsOf).map((l) => l.id),
]);

/**
 * THE PROMPTS THE STORY IS WRITTEN BY. Which of their stored versions runs is part of what the story is written from: Zuri's judgement was
 * still the one an inactive version wrote, as no fact had moved since that version was switched off (retest 29, D-20-R29-01).
 */
const THE_STORY_IS_WRITTEN_BY = [THE_JUDGEMENT_ROOM_KEY, THE_JUDGEMENT_POPULATION_KEY, 'report_synthesis'];

export function theFingerprints(a: TheAccount, promptsRunning: string[] = []): TheFingerprints {
  /* How each promise stands is in every item's slice, as a risk may rest on a promise and a promise is on no item: Ruth's called-off call to
     Mzee Kibor stayed in a risk, as nothing its fingerprint read had moved (fix round 25, D-12-R25-01). And in the story's own: a check-in with
     no items yet has no slice to carry it, so a promise kept or called off there left the report as it was written. */
  /* And its words and its day: a promise moved to Thursday left Patrick's story saying Wednesday, as nothing it read had moved (retest 42, D-03-R42-02, D-03-R41-02). */
  const promises = a.promises.map((p) => [p.id, p.status, p.text, p.whenSaid]);
  const items = Object.fromEntries(a.items.map((i) => [i.id, hash([anItemsSlice(i), promises])]));
  return {
    items,
    stands: Object.fromEntries(a.items.map((i) => [i.id, howAnItemStands(i, a.wall.theLeadsParticipantId)])),
    story: hash([
      items, promises, a.lines.map((l) => [l.id, l.text, l.standing ?? null]), a.waits.map((w) => [w.id, w.what, w.open]),
      a.targets.map((t) => [t.id, t.name]), a.checkIn.round?.number ?? null, a.checkIn.round?.over ?? null, a.checkIn.answered,
      a.people.map((p) => [p.participantId, p.notReadYet.map((x) => x.id)]), a.documents.map((d) => d.id), promptsRunning,
    ]),
  };
}

export const theFingerprintsOf = async (prisma: any, groundId: string): Promise<TheFingerprints> => {
  const running: any[] = (await Promise.resolve(prisma?.promptVersion?.findMany?.({ where: { key: { in: THE_STORY_IS_WRITTEN_BY }, isActive: true }, select: { id: true } })).catch(() => [])) ?? [];
  return theFingerprints(await theAccountOf(prisma, groundId), running.map((v) => String(v.id)).sort());
};

/** The fingerprints the report keeps, of what its story and each item's risk were last written from. Null where none is kept yet. */
export async function theFingerprintsKept(prisma: any, groundId: string): Promise<Partial<TheFingerprints> | null> {
  const r: any = await Promise.resolve(prisma?.report?.findUnique?.({ where: { groundId }, select: { engagement: true } })).catch(() => null);
  return r?.engagement?.readFrom ?? null;
}

/** Keeps the fingerprints a write that landed was written from, beside those it did not write. Without a report there is nowhere to keep them. */
export async function keepTheFingerprints(prisma: any, groundId: string, part: Partial<TheFingerprints>): Promise<void> {
  const r: any = await Promise.resolve(prisma?.report?.findUnique?.({ where: { groundId }, select: { engagement: true } })).catch(() => null);
  if (!r) return;
  const engagement = r.engagement && typeof r.engagement === 'object' ? r.engagement : {};
  await Promise.resolve(prisma?.report?.update?.({ where: { groundId }, data: { engagement: { ...engagement, readFrom: { ...(engagement.readFrom ?? {}), ...part } } } })).catch(() => undefined);
}

/* The emitter, handed over by the reports listener when it starts (it holds the follower), so any part can say the record changed. */
let told: { emitAsync?: (event: string, payload: RecordChangedEvent | { groundId: string; checkInId: null }) => Promise<unknown[]> } | null = null;
export const theRecordChangedIsToldBy = (events: typeof told): void => { if (events?.emitAsync) told = events; };

/** THE ONE WAY TO SAY THE RECORD CHANGED. Resolves when the follower has run; never throws. */
export function theRecordChanged(groundId: string | null | undefined, heard?: RecordChangedEvent['heard'], o: { everything?: boolean; derived?: boolean } = {}): Promise<void> {
  if (!groundId || !told?.emitAsync) return Promise.resolve();
  return told.emitAsync(GroundworkEvents.RECORD_CHANGED, { groundId, heard: heard ?? null, ...(o.everything ? { everything: true } : {}), ...(o.derived ? { derived: true } : {}) }).then(() => undefined, () => undefined);
}

/**
 * A MESSAGE CARRIED BETWEEN PEOPLE IN A CHECK-IN IS READ WITH ITS ITEMS (recording 18, F4.E5). A wait on an item ends only in its item's one
 * reading (board.listener.ts), which reads what the people in the check-in sent each other through Groundwork; this asks for that reading on
 * no check-in, as a line said outside one is read. Resolves when it has run; never throws.
 */
export function theItemsAreReadAgainIn(groundId: string | null | undefined): Promise<void> {
  if (!groundId || !told?.emitAsync) return Promise.resolve();
  return told.emitAsync(GroundworkEvents.RECORD_WRITTEN, { groundId, checkInId: null }).then(() => undefined, () => undefined);
}

/**
 * THE CHECK-INS THE HOURLY EVENT IS FIRED FOR: every running one whose report keeps fingerprints, so a write that failed is written again, and
 * every running one with somebody in it whose voice note is not read yet (theTranscriptKept), so it is read once the model is back. A report
 * written before fingerprints were kept is written by its next real change, never all at once on the first hour after a deploy.
 */
export async function theCheckInsTheHourFollows(prisma: any, now: Date = new Date()): Promise<string[]> {
  const running = { status: { notIn: [GroundStatus.CLOSED, GroundStatus.RESOLVED] } };
  const reports: any[] = (await Promise.resolve(prisma?.report?.findMany?.({ where: { ground: running }, select: { groundId: true, engagement: true } })).catch(() => [])) ?? [];
  const notRead: any[] = (await Promise.resolve(prisma?.voiceNote?.findMany?.({ where: { transcript: null, userId: { not: null }, createdAt: { gt: new Date(now.getTime() - 30 * 86_400_000) } }, select: { userId: true } })).catch(() => [])) ?? [];
  const theirs: any[] = notRead.length ? (await Promise.resolve(prisma?.groundParticipant?.findMany?.({ where: { userId: { in: [...new Set(notRead.map((v) => v.userId))] }, leftAt: null, ground: running }, select: { groundId: true } })).catch(() => [])) ?? [] : [];
  return [...new Set([...reports.filter((r) => r.engagement?.readFrom).map((r) => String(r.groundId)), ...theirs.map((p) => String(p.groundId))])];
}
