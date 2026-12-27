import { Prisma } from '@prisma/client';

/**
 * THE ONE PLACE WHAT SOMEBODY TYPED TO ASK GROUNDWORK IS READ BACK (Hafsah, 15 November 2026).
 *
 * Questions to Ask Groundwork are private, always. Before this file, six different pieces of code
 * read the `assistantTurn` table in their own way, and one of them was a detector that read every
 * person's questions in the organisation to work out who was mentioned in which work. Nothing
 * stopped a seventh.
 *
 * Now there is one reader, and it cannot be asked for an organisation's turns: every function here
 * needs the key of one person and asks for nothing but that person's own rows. Code that is not
 * answering that person, or building their own private view, has no way in. A spec fails if any
 * other file reads the table.
 *
 * Writing a turn, and deleting a leaver's turns, are not reads and stay where they are.
 */

type Db = {
  assistantTurn: { findMany: (args: any) => Promise<any[]>; findFirst?: (args: any) => Promise<any>; count: (args: any) => Promise<number> };
  $queryRaw: (...args: any[]) => Promise<any>;
};

function owner(key: string | null | undefined): string {
  if (!key || !key.trim()) throw new Error('Ask turns are read for one named person only.');
  return key;
}

/** A person's own turns, newest first. Nobody else's, whatever the caller passes in `where`. */
/** The lane of a report said in the chat when it is ready, minutes after it was asked for, not as the answer to the message just before it. */
export const ANSWERED_LATER = 'answered_later';

export function ownAskTurns<S extends Record<string, boolean>>(
  prisma: Db, organizationId: string, key: string | null | undefined,
  options: { select: S; take: number; role?: 'person' | 'assistant'; saying?: string },
) {
  return prisma.assistantTurn.findMany({
    where: { organizationId, personExternalId: owner(key), ...(options.role ? { role: options.role } : {}), ...(options.saying ? { content: { contains: options.saying } } : {}) },
    select: options.select,
    orderBy: { createdAt: 'desc' },
    take: options.take,
  });
}

/** One turn of this person's own, by its id: nobody else's, whatever id is passed. */
export function oneOwnAskTurn<S extends Record<string, boolean>>(
  prisma: Db, organizationId: string, key: string | null | undefined, id: string, select: S,
) {
  return prisma.assistantTurn.findFirst!({ where: { id, organizationId, personExternalId: owner(key) }, select });
}

/**
 * Who has a question Ask kept because of our failure (channels month, run 8), for the sweep that answers it. It gives back whose turn
 * and which turn, never what they typed: the sweep reads the words through oneOwnAskTurn, for that one person, to answer them.
 */
export function keptQuestionsWaiting(prisma: Db, lanePrefix: string, leftFor: Date, tooLongAgo: Date): Promise<{ id: string; organizationId: string; personExternalId: string }[]> {
  return prisma.assistantTurn.findMany({
    where: { role: 'person', lane: { startsWith: lanePrefix }, createdAt: { lt: leftFor, gt: tooLongAgo } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, organizationId: true, personExternalId: true },
  });
}

/** How many questions this person has asked. */
export function howManyQuestionsOwnerAsked(prisma: Db, organizationId: string, key: string | null | undefined) {
  return prisma.assistantTurn.count({ where: { organizationId, personExternalId: owner(key), role: 'person' } });
}

/** This person's own past questions that match what they are looking for. */
export function searchOwnQuestions(
  prisma: Db, organizationId: string, key: string | null | undefined, phrase: string, needles: string[],
): Promise<{ content: string; createdAt: Date; role: string }[]> {
  const who = owner(key);
  return prisma.$queryRaw(
    Prisma.sql`
      SELECT content, created_at AS "createdAt", role
      FROM assistant_turns
      WHERE organization_id = ${organizationId}
        AND person_external_id = ${who}
        AND role = 'person'
        AND (
          content % ${phrase}
          OR EXISTS (
            SELECT 1 FROM unnest(${needles}::text[]) AS w
            WHERE regexp_replace(lower(content), '[^a-z0-9]', '', 'g') LIKE '%' || w || '%'
          )
        )
      ORDER BY created_at DESC
      LIMIT 4
    `,
  );
}

/** How far back one conversation with Ask goes. */
export const ONE_CONVERSATION_MS = 6 * 60 * 60 * 1000;

/**
 * WHAT THIS PERSON AND ASK SAID JUST BEFORE: their last few turns from the last six hours, oldest first, their own words and Groundwork's to
 * them only. One reader for the message reading and for a report asked for in Ask, so "make that into a proper report" is read with the answer
 * it points at on every door (20-day run, day 01, D-093: on WhatsApp the report was never given what was said before, and rewrote an older
 * report). Found by their person row, or by their sign-in. Never throws.
 */
export async function whatWasSaidInAskJustBefore(prisma: any, organizationId: string, who: { personId?: string | null; userId?: string | null; externalId?: string | null }): Promise<{ from: 'them' | 'groundwork'; said: string }[]> {
  try {
    const me = who.externalId ? { externalId: who.externalId } : who.personId
      ? await prisma.person.findFirst({ where: { id: who.personId, organizationId }, select: { externalId: true } })
      : who.userId ? await prisma.person.findFirst({ where: { linkedUserId: who.userId, organizationId }, select: { externalId: true } }) : null;
    if (!me?.externalId) return [];
    const since = Date.now() - ONE_CONVERSATION_MS;
    const turns: any[] = (await Promise.resolve(ownAskTurns(prisma, organizationId, me.externalId, { select: { role: true, content: true, createdAt: true }, take: 4 }))) ?? [];
    return turns.filter((t) => t?.content && new Date(t.createdAt ?? 0).getTime() >= since).reverse()
      .map((t) => ({ from: t.role === 'assistant' ? 'groundwork' as const : 'them' as const, said: String(t.content) }));
  } catch {
    return [];
  }
}
