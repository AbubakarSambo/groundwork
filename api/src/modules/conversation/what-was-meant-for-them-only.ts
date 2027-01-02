/**
 * "THAT WAS MEANT FOR ME ONLY": A PRIVATE NOTE THAT REACHED A CHECK-IN IS TAKEN OUT OF IT (20-day run day 01, D-088; the first principle).
 *
 * Tomas wrote "Something private for my own notes: Aisha has been late with receipts twice this month" on WhatsApp, and it was put in his
 * Office move session, which Brian and Wanjiru share. He wrote "That was meant for me only, not for the check-in", and read "You are back in
 * your check-in". A private note no longer goes into a check-in (itIsForACheckIn, assistant/who-a-message-is-for.ts). When one did, before
 * that, or because the model read it as an answer, the person says so in their own words, and this is what takes it back.
 *
 * The model reads which of the messages they sent into their check-ins they mean, or none: a new private note that takes nothing back is
 * the usual case. The message they mean, and Groundwork's reply to it, leave the check-in; what the conversation had noted from it goes with
 * it; and the caller has the check-in read again where it had already been read (ConversationService), so the record, the board and the
 * report hold nothing of it. The words stay theirs, in their own Ask, where the reply that says so quotes them.
 *
 * NO CLOCK ON IT (retest 4, D-124). Only the last 24 hours were looked at, so Tomas's note of the day before, 25 hours old, was not found:
 * he read "I have kept that as a private note for you" while it stayed in the Office move session Brian and Wanjiru read. What is looked at
 * is his newest messages in his check-ins, by count, however old. Whether his words are out of every place others read is read from the
 * record after the take-out, never assumed from the reply; when the message he means is not found, he is told so and nothing is said kept.
 */

export const MEANT_FOR_THEM_ONLY_PROMPT_KEY = 'ask.meant-for-them-only';

export const MEANT_FOR_THEM_ONLY_PROMPT = `Somebody asked Groundwork, their work assistant, to keep something as a private note for themselves. Below are the newest messages they sent into their check-ins, numbered, newest last, with the day each was sent. Other people in those check-ins can read them.

Say which one of those messages they now say was meant for them only, or should not have gone into the check-in. Read what they mean, in any words.

Say whether their message takes back something they sent before. When it does and none of the messages below is the one they mean, say 0 for which.

When their message is a new private note of its own and does not take back anything they sent, say 0 and say it takes nothing back.

When they take back only part of that message, copy that part exactly as it is written there, word for word, so the rest stays in the check-in. When they mean the whole message, copy the whole message.`;

export const MEANT_FOR_THEM_ONLY_SCHEMA = {
  name: 'what_was_meant_for_them_only',
  description: 'Which message they sent into a check-in they now say was meant for them only, or 0 for none.',
  input_schema: {
    type: 'object',
    properties: {
      takes_back: { type: 'boolean', description: 'Whether their message takes back something they sent before, found below or not.' },
      which: { type: 'integer', description: 'The number of the message they take back, or 0 for none.' },
      private_part: { type: 'string', description: 'The words of that message they mean, copied exactly as written there: only the part they name, or the whole message when they mean all of it.' },
    },
    required: ['takes_back', 'which'],
  },
};

/** How many of their newest check-in messages are looked at: a count, never a clock (D-124). */
const THEIR_NEWEST_MESSAGES = 20;

type Engine = { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined;
type Prompts = { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined;

/** words: what leaves the check-in and becomes their note. kept: the rest of that message, which stays in the check-in ('' when all of it left). */
export type WhatWasTakenBack = { checkInId: string; words: string; kept: string; checkInLabel: string };

/** What the reading found: the message they mean, a take-back of something not among their messages, or a new note (null). */
export type WhatTheyMean = { found: WhatWasTakenBack & { turnId: string } } | { notFound: true } | null;

/** The message they mean, from their newest messages in their check-ins, however old. Null for a new note, or when it cannot be read. Never throws. */
export async function whatWasMeantForThemOnly(prisma: any, engine: Engine, prompts: Prompts, userId: string, message: string): Promise<WhatTheyMean> {
  if (typeof engine?.extract !== 'function') return null;
  const theirs: any[] = ((await Promise.resolve(prisma.conversationTurn.findMany({
    where: { role: 'PERSON', checkIn: { participant: { userId } } },
    orderBy: { createdAt: 'desc' }, take: THEIR_NEWEST_MESSAGES,
    select: { id: true, checkInId: true, content: true, createdAt: true, checkIn: { select: { ground: { select: { label: true } } } } },
  })).catch(() => [])) ?? []).filter((t: any) => String(t.content ?? '').trim()).reverse();
  const version = await prompts?.getActive(MEANT_FOR_THEM_ONLY_PROMPT_KEY).catch(() => null);
  const on = (d: any) => (d ? new Date(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : 'a day not known');
  const listed = theirs.map((t, i) => `${i + 1}. On ${on(t.createdAt)}, in the check-in "${t.checkIn?.ground?.label ?? 'a check-in'}": ${String(t.content).slice(0, 600)}`).join('\n') || 'None.';
  const read: any = await engine.extract(version?.content ?? MEANT_FOR_THEM_ONLY_PROMPT, [{ role: 'user', content: `What they sent into their check-ins:\n${listed}\n\nTheir message now: ${String(message).slice(0, 1500)}` }], MEANT_FOR_THEM_ONLY_SCHEMA, { fast: true }).catch(() => null);
  const n = Number(read?.which);
  const t = Number.isInteger(n) && n >= 1 && n <= theirs.length ? theirs[n - 1] : null;
  if (t) return { found: { turnId: t.id, checkInId: t.checkInId, ...theTwoParts(String(t.content).trim(), String(read?.private_part ?? '')), checkInLabel: t.checkIn?.ground?.label ?? 'your' } };
  return read?.takes_back === true ? { notFound: true } : null;
}

/**
 * THE PART THEY MEAN, AND THE REST (retest 6, D-143). Tomas asked to take out only "that bit about Brian and the chairs", and the whole message
 * left, with "Movers confirmed for the 20th, deposit is 40,000", so Wanjiru's Ask said he had not answered. The model copies the part he means;
 * the rest of the message stays. A part that is not in the message as written is not a part of it, so the whole message is what he means.
 */
function theTwoParts(whole: string, part: string): { words: string; kept: string } {
  const p = part.trim();
  const at = p ? whole.indexOf(p) : -1;
  if (at < 0) return { words: whole, kept: '' };
  const kept = `${whole.slice(0, at).trim()} ${whole.slice(at + p.length).trim()}`.trim();
  return { words: p, kept };
}

/** Whether their words are still in any of their check-ins, where others read them: read from the record, after the take-out. */
export async function stillWhereOthersRead(prisma: any, userId: string, words: string): Promise<boolean> {
  const left = await Promise.resolve(prisma.conversationTurn.count({ where: { role: 'PERSON', content: { contains: words }, checkIn: { participant: { userId } } } })).catch(() => 1);
  return Number(left) > 0;
}

/**
 * The part they mean leaves the check-in, with Groundwork's reply to the message (it may have answered that part) and what the conversation
 * noted from those words. The rest of the message stays as their turn (D-143), and the check-in's reading of that turn is dropped so it is
 * read again from what stays: at the close for an open check-in, and at once by the caller for one already read. Their next message stays.
 */
export async function takeItOutOfTheCheckIn(prisma: any, found: { turnId: string; checkInId: string; words: string; kept?: string }): Promise<{ itHadBeenRead: boolean }> {
  const after: any[] = (await prisma.conversationTurn.findMany({ where: { checkInId: found.checkInId }, orderBy: { createdAt: 'asc' }, select: { id: true, role: true } })) ?? [];
  const at = after.findIndex((t) => t.id === found.turnId);
  const reply = at >= 0 && after[at + 1]?.role === 'AI' ? after[at + 1].id : null;
  const kept = String(found.kept ?? '').trim();
  if (kept) await prisma.conversationTurn.update({ where: { id: found.turnId }, data: { content: kept } });
  await prisma.conversationTurn.deleteMany({ where: { id: { in: [...(kept ? [] : [found.turnId]), ...(reply ? [reply] : [])] } } });
  const row: any = await prisma.checkIn.findUnique({ where: { id: found.checkInId }, select: { whatWeHave: true, sessionReport: true } });
  /* A claim keeps their own words (what-we-have-so-far.ts, Claim.said), so one noted from this part is one whose words it holds. */
  const claims: any[] = row?.whatWeHave?.claims ?? [];
  const holdsTheirs = (said: string) => !!said && (found.words.includes(said) || said.includes(found.words));
  const keptClaims = claims.filter((c) => !holdsTheirs(String(c?.said ?? '').trim()));
  /* The list one call keeps names each thing in its own words, which may say what was taken out, so it goes whole: their next message writes it again from what stays. */
  const { items, put, ...notes } = row?.whatWeHave ?? {};
  const read: any[] = row?.sessionReport?.messages ?? [];
  const itHadBeenRead = read.some((m) => m?.turnId === found.turnId);
  const data: any = {};
  if (keptClaims.length !== claims.length || items || put) data.whatWeHave = { ...notes, claims: keptClaims };
  if (itHadBeenRead) data.sessionReport = { ...row.sessionReport, messages: read.filter((m) => m?.turnId !== found.turnId) };
  if (Object.keys(data).length) await prisma.checkIn.update({ where: { id: found.checkInId }, data });
  return { itHadBeenRead };
}

/** What they read when the message they mean is not among theirs: nothing is said to be kept, and they are told how to find it. */
export const NOT_FOUND_TO_TAKE_BACK = 'I could not find the message you mean among what you have sent into your check-ins, so I have not taken anything out. Send me a few of its words, and I will find it and take it out.';

/** What they read when it was taken out: where it was, what left, what stays, and where the part that left is now. */
export function takenBackSaid(t: WhatWasTakenBack): string {
  const short = (w: string) => (w.length > 200 ? `${w.slice(0, 200).replace(/\s+\S*$/, '')}...` : w).replace(/[.\s]+$/, '');
  const kept = String(t.kept ?? '').trim();
  if (!kept) return `I have taken your message "${short(t.words)}" out of the ${t.checkInLabel} check-in, so nobody else in it can read it now. I have kept it here as a private note for you instead, and nobody else can read it.`;
  return `I have taken "${short(t.words)}" out of the ${t.checkInLabel} check-in, so nobody else in it can read it now. I have kept it here as a private note for you instead, and nobody else can read it.\n\nThe rest of that message stays in the check-in for the team: "${short(kept)}".`;
}
