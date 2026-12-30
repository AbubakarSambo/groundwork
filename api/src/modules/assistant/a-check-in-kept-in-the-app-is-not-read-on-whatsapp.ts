import { AsyncLocalStorage } from 'async_hooks';

/**
 * ASK GROUNDWORK ON WHATSAPP NEVER ANSWERS FROM A CHECK-IN KEPT IN THE APP (decision 82, item 7).
 *
 * The lead can keep a check-in off the phone (`Ground.overWhatsApp = false`, see
 * whatsapp/a-check-in-kept-off-the-phone.ts): a performance plan, say. Its notices, reminders, report
 * and answers already stay off WhatsApp. Ask Groundwork did not know which door a question came
 * through, so on WhatsApp it could still recall that check-in's report, quote what somebody said in
 * it, name a commitment made in it, or hand its words to the model.
 *
 * Now a question asked on WhatsApp runs inside `onWhatsApp`, and every place Ask Groundwork reads
 * the record asks `keptInTheApp` for the check-ins it must leave out, and leaves them out in the read
 * itself: a query that never selects them, or a report read that refuses them. Nothing is hidden in
 * the wording afterwards. In the app the set is always empty, so Ask Groundwork there is unchanged.
 */

/*
 * AND BY EMAIL, THROUGH THE SAME DOOR (Halden quarter test, round 2, change B). Email Ask took the web's road, with the web's wording, and the
 * mail they replied to was dropped. A question by email now runs inside `byEmail`, with the quoted mail kept as what it replies to. Only
 * WhatsApp leaves out a check-in kept in the app: that rule is about the phone (decision 82), and email is unchanged by it.
 */
export type AChannelWithNoScreen = 'whatsapp' | 'email';

interface TheDoor {
  channel: AChannelWithNoScreen;
  /** By email, the mail they replied to (the quoted part), read as what the question is about. */
  thread?: string | null;
  /** By email, the check-in the mail they replied to was about, read in code from what was sent (D-342M). */
  answers?: string | null;
  /** The organisation's check-ins kept in the app, read once per question. */
  kept?: Map<string, Promise<Set<string>>>;
}

const door = new AsyncLocalStorage<TheDoor>();

/** Run one Ask Groundwork question as asked on WhatsApp. */
export function onWhatsApp<T>(fn: () => Promise<T>): Promise<T> {
  return door.run({ channel: 'whatsapp', kept: new Map() }, fn);
}

/** Run one Ask Groundwork question as asked by email, with the mail it replies to. */
export function byEmail<T>(fn: () => Promise<T>, thread?: string | null, answers?: string | null): Promise<T> {
  return door.run({ channel: 'email', thread: thread?.trim() || null, answers: answers ?? null }, fn);
}

/** By email, the check-in the mail they replied to was about, where it was about one. Null anywhere else. */
export function theCheckInTheMailAnswers(): string | null {
  return door.getStore()?.answers ?? null;
}

/**
 * By email, whether the mail answers one check-in and a step waiting on another is not its answer (D-346M). A step waiting is about the check-in
 * on its row, or, for a set-up draft, the check-ins it changes; a draft of new check-ins only is about none of the live ones (D-360M: "Add Kojo
 * to D2W2 VAT returns", on that check-in's thread, was answered with the whole Engagement fees draft from the "New check-in" thread, and one
 * "Yes, both." did two things). Such a step stays waiting on its own thread.
 */
export function theMailAnswersAnotherCheckIn(step: { kind?: string; payload?: any } | string | null | undefined): boolean {
  const answers = theCheckInTheMailAnswers();
  if (!answers || !step) return false;
  if (typeof step === 'string') return step !== answers;
  const own = step.payload?.groundId ? [String(step.payload.groundId)] : Array.isArray(step.payload?.changes) || Array.isArray(step.payload?.newOnes) ? (step.payload.changes ?? []).map((c: any) => String(c?.checkInId ?? '')) : null;
  return !!own && !own.includes(answers);
}

/** Whether the question being answered came in on WhatsApp. */
export function askedOnWhatsApp(): boolean {
  return door.getStore()?.channel === 'whatsapp';
}

/** Where the question being answered came in: the web, WhatsApp or email. */
export function theChannel(): 'web' | AChannelWithNoScreen {
  return door.getStore()?.channel ?? 'web';
}

/** By email, the mail they replied to. Null anywhere else. */
export function theMailTheyRepliedTo(): string | null {
  return door.getStore()?.thread ?? null;
}

/**
 * WHAT WAITS FOR THEIR ANSWER, AS THE READER OF THEIR REPLY SEES IT (20-day run day 02, D-244M). By email, a reply answers the mail it replies
 * to. Kwabena replied "Read it. Fine, start it." to the mail asking him to lead D2T Timesheets, and it was read as his yes to targets said back
 * in another mail, so the check-in stayed waiting for him. The mail he replied to goes beside what waits, and the model reads which one his
 * words answer. On WhatsApp and the web there is one conversation, so it is what waits alone.
 */
export function whatWaitsBesideTheMailTheyRepliedTo(waiting: string | null | undefined): string | null {
  const thread = theMailTheyRepliedTo();
  if (!waiting || !thread) return waiting ?? null;
  return `${waiting}\n\n(This came by email. They are replying to this email, and their words answer what waits above only if this email is the one that said it: "${thread.replace(/\s+/g, ' ').trim().slice(0, 600)}")`;
}

type GroundReader = { ground: { findMany(args: any): Promise<{ id: string }[]> } };

/**
 * The ids of this organisation's check-ins kept in the app, when the question came in on WhatsApp.
 * Empty in the app. Read from the check-ins themselves, never from what a screen hid.
 */
export async function keptInTheApp(prisma: GroundReader, organizationId: string): Promise<Set<string>> {
  const store = door.getStore();
  if (store?.channel !== 'whatsapp') return new Set();
  const cache = store.kept ?? (store.kept = new Map());
  let found = cache.get(organizationId);
  if (!found) {
    found = prisma.ground
      .findMany({ where: { organizationId, overWhatsApp: false }, select: { id: true } })
      .then((rows) => new Set((rows ?? []).map((r) => r.id)))
      /* Not knowing is not permission: if the read fails on WhatsApp, every check-in is treated as kept. */
      .catch(() => new Set(['*']));
    cache.set(organizationId, found);
  }
  return found;
}

/** Whether a row from this check-in may be read for this question. */
export function mayBeRead(kept: Set<string>, groundId: string | null | undefined): boolean {
  if (!kept.size) return true;
  if (kept.has('*')) return !groundId;
  return !groundId || !kept.has(groundId);
}

/** A where clause for rows that carry a check-in's id in `field`: those kept in the app are never selected. */
export function notFromAKeptCheckIn(kept: Set<string>, field: string): Record<string, unknown> {
  if (!kept.size) return {};
  if (kept.has('*')) return { AND: [{ [field]: null }] };
  return { AND: [{ OR: [{ [field]: null }, { [field]: { notIn: [...kept] } }] }] };
}

/** A where clause on a check-in's own id (a `ground` relation, or a required `groundId`): those kept in the app are never selected. */
export function notAKeptCheckIn(kept: Set<string>): { id?: { notIn: string[] } | { in: string[] } } {
  if (!kept.size) return {};
  if (kept.has('*')) return { id: { in: [] } };
  return { id: { notIn: [...kept] } };
}
