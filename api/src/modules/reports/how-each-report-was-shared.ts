import { peersAreNamedOn } from './peers-are-named';
import type { HowItWasShared } from './what-the-respondents-get';

/**
 * EACH REPORT KEEPS ITS OWN CHOICE ABOUT NAMES (Hafsah, 25 December 2026).
 *
 * The choice was one for the whole check-in, so sharing check-in 2's report with names put the names back on check-in 1's, which was shared
 * without them. It is now kept on the report's own share (`report_shares.shared_as`), one for each check-in number, and a report is read by
 * its own.
 *
 * `reports.shared_as` is what a page that reads several reports together goes by (the board, the rounds, the whole check-in's report). It is
 * worked out here from the reports' own choices and written nowhere else: without names if any one of them was shared without names.
 */
type Db = { reportShare?: any; report?: any };

/** How this check-in's report was shared: its own choice, or the whole check-in's where nobody has chosen for this one. */
export async function howThisReportWasShared(db: Db, groundId: string, sessionNumber: number, theWholeCheckIn: string | null): Promise<string | null> {
  const own = await db.reportShare?.findUnique?.({ where: { groundId_sessionNumber: { groundId, sessionNumber } }, select: { sharedAs: true } });
  return own?.sharedAs ?? theWholeCheckIn;
}

/** Keep the choice made for one report, and bring what the whole check-in goes by up to date with it. */
export async function keepHowItWasShared(db: Db, groundId: string, sessionNumber: number, sharedAs: HowItWasShared): Promise<void> {
  const others: { sharedAs: string | null }[] = await db.reportShare.findMany({ where: { groundId, NOT: { sessionNumber } }, select: { sharedAs: true } });
  const withoutNames = sharedAs === 'ANONYMOUS' || others.some((o) => o.sharedAs === 'ANONYMOUS');
  await db.report.update({ where: { groundId }, data: { sharedAs: withoutNames ? 'ANONYMOUS' : 'NAMED' } });
}

/** Whether a report names colleagues to this reader: never one shared without names, and otherwise as the check-in is set. */
export const colleaguesAreNamedInTheReport = (ground: any, participantId: string | null | undefined): boolean =>
  ground?.report?.sharedAs !== 'ANONYMOUS' && peersAreNamedOn(ground, { participantId: participantId ?? null });

/** Do this to everything served except what the reader said or was told themselves, which stays as it is. */
export function toAllButTheReadersOwn<T>(served: T, doIt: <V>(v: V) => V): T {
  const { myRows, soloArtifact, ...rest } = served as any;
  const done: any = doIt(rest);
  if (Array.isArray(rest.whatEachPersonSaid)) done.whatEachPersonSaid = rest.whatEachPersonSaid.map((row: any, i: number) => (row?.isYou ? row : done.whatEachPersonSaid[i]));
  return { ...done, ...(myRows !== undefined ? { myRows } : {}), ...(soloArtifact !== undefined ? { soloArtifact } : {}) };
}
