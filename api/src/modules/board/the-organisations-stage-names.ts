/**
 * WHAT THE ORGANISATION CALLS THE STAGES OF ITS PROJECTS (the Busara brief, item 3): "design, pilot, data collection, analysis and report".
 *
 * One place holds them, a row beside the duties and the suites' rules, set by an admin in Ask. Every project check-in reads them from here
 * unless its lead gave it names of its own (Ground.workStages). They name the work under way: whether a milestone is planned, at risk,
 * delivered, accepted or paid for stays as it is stored (stagesFor), because invoices and the board's own sentences are worked out from it.
 */
import { isAProject } from './release-5-projects';

export const STAGES_ROW = 'stages';

/** The names as kept: plain, in order, each once. */
export function theStageNamesFrom(v: unknown): string[] {
  const names = (Array.isArray(v) ? v : []).filter((s): s is string => typeof s === 'string').map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s && s.length <= 60);
  return names.filter((s, i) => names.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i).slice(0, 12).map((s) => s.charAt(0).toUpperCase() + s.slice(1));
}

/** The check-in, with the organisation's names where it is a project whose lead gave it none. Anything that cannot be read leaves it as it was. */
export async function withTheOrganisationsStages<G extends { organizationId?: string | null; kindOfWork?: string | null; workStages?: unknown } | null | undefined>(prisma: any, ground: G): Promise<G> {
  if (!ground?.organizationId || !isAProject(ground.kindOfWork) || (Array.isArray(ground.workStages) && ground.workStages.length)) return ground;
  const row = await Promise.resolve().then(() => prisma.organizationSuite.findUnique({ where: { organizationId_suite: { organizationId: ground.organizationId, suite: STAGES_ROW } }, select: { answers: true } })).catch(() => null);
  const names = theStageNamesFrom(row?.answers?.projects);
  return names.length ? { ...ground, workStages: names } : ground;
}

/** Kept on an admin's yes (Ask checks that it is one). */
export async function keepTheStageNames(prisma: any, organizationId: string, byUserId: string, names: string[]): Promise<string[]> {
  const answers = { projects: theStageNamesFrom(names) };
  await prisma.organizationSuite.upsert({
    where: { organizationId_suite: { organizationId, suite: STAGES_ROW } },
    create: { organizationId, suite: STAGES_ROW, isOn: false, answers, changedById: byUserId },
    update: { answers, changedById: byUserId },
  });
  return answers.projects;
}
