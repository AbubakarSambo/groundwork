import { theTellingHolds, THE_TELLING_PROMPT, withoutTheSetupAnswers } from './what-a-participant-is-told-about-this';
import { thePlannedSessionsOf } from './this-sessions-count';

type Prismaish = { ground: any; groundParticipant: any };
type Engine = { respond: (system: string, history: any[]) => Promise<string> };

/**
 * WHAT PARTICIPANTS WOULD BE TOLD, COMPOSED AND CHECKED BUT NOT WRITTEN. Null where there is nothing
 * to tell. Throws where the model fails, which callers treat as "nothing to offer". The paste's
 * say-back shows this sentence before the yes, and the yes writes exactly that one (request 92).
 * The model is handed the situation only, never the answers setup put together from the lead's
 * conversation: those are the lead's instructions about people, not something to retell to them
 * (request 41). A brief that is nothing but those answers leaves nothing to tell.
 */
export async function composeWhatParticipantsAreTold(prisma: Prismaish, anthropic: Engine, groundId: string, brief: string | null | undefined, ceilingMs = 25_000): Promise<string | null> {
  const text = withoutTheSetupAnswers(brief);
  if (!text) return null;
  const people = await prisma.groundParticipant.findMany({ where: { groundId }, select: { user: { select: { firstName: true, lastName: true } } } });
  const otherNames = (people as any[]).flatMap((p) => [p.user?.firstName ?? '', p.user?.lastName ?? '']).filter((n: string) => n.trim().length >= 3);
  /* The subject as the lead named it, so the rewrite can be checked for naming it - see theTellingHolds. */
  const named = await prisma.ground.findUnique({ where: { id: groundId }, select: { label: true, timelineDays: true, cadence: true, cadenceDays: true } }).catch(() => null);
  const label = (named as any)?.label ?? '';
  /* One round or many, so the telling cannot promise a person a habit they were never signed up to. */
  const rounds = thePlannedSessionsOf(named as any) ?? null;
  const raw = await Promise.race([
    anthropic.respond(THE_TELLING_PROMPT, [{ role: 'user', content: `What this check-in is called: ${label || 'not named'}\nHow many times these people will be asked: ${rounds == null ? 'not set' : rounds <= 1 ? 'once, and only once' : `${rounds} times`}\n\nWhat the person who set this up wrote:\n\n${text}` }]),
    new Promise<string>((_, reject) => setTimeout(() => reject(new Error('the telling took too long')), ceilingMs)),
  ]);
  return theTellingHolds(raw, { otherNames, about: `${label} ${text}`, rounds });
}

/**
 * WHAT PEOPLE ARE TOLD, WHILE IT IS BEING WRITTEN (D25-7). The save no longer waits about 10 seconds for it: the check-in is made, the
 * telling is written beside the rest of the save, and whoever reads it meanwhile (an invitation) waits for that one write.
 */
const BEING_WRITTEN = new Map<string, Promise<unknown>>();
export function whileItIsWritten<T>(groundId: string, writing: Promise<T>): Promise<T> {
  const settled = writing.finally(() => { if (BEING_WRITTEN.get(groundId) === settled) BEING_WRITTEN.delete(groundId); });
  BEING_WRITTEN.set(groundId, settled.catch(() => undefined));
  return settled;
}

/**
 * WHAT THE PEOPLE IN A CHECK-IN ARE TOLD IT IS FOR, AS IT STANDS (D-08-R16-01). The short version is written once at setup, but a failed
 * write or a later clearing left it empty, and the invitation then said nothing about what the check-in is for: Saida's R9-08 invitation
 * had no purpose at all after a data step cleared it. So the read writes it again, once, through the same writer, from the brief in force,
 * and serves that. Never the brief's own sentences (decision 75, item 13), and nothing for the anchor's team, which is told nothing from
 * the lead's own conversation (decision 96, item 8). A failed write leaves it empty, and the caller says what it says without it.
 */
export async function theTellingInForce(prisma: Prismaish, anthropic: Engine | null | undefined, groundId: string | null | undefined): Promise<string | null> {
  if (!groundId) return null;
  /* The one being written at the save is waited for, so an invitation says it and it is never written twice (D25-7). */
  await BEING_WRITTEN.get(groundId);
  const g = await Promise.resolve(prisma.ground?.findUnique?.({ where: { id: groundId }, select: { toldToParticipants: true, brief: true, scenario: true, startedFrom: true } })).catch(() => null);
  const told = String(g?.toldToParticipants ?? '').trim();
  if (told || !g || !anthropic) return told || null;
  if (g.scenario === 'HELP_TEAM_UNDERSTAND' || g.startedFrom === 'anchor') return null;
  const written = await composeWhatParticipantsAreTold(prisma, anthropic, groundId, g.brief).catch(() => null);
  if (!written) return null;
  await Promise.resolve(prisma.ground.updateMany({ where: { id: groundId, OR: [{ toldToParticipants: null }, { toldToParticipants: '' }] }, data: { toldToParticipants: written } })).catch(() => undefined);
  return written;
}
