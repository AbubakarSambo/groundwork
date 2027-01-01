import { theGoalsAsMilestones, aNumberTheTeamIsReaching, isAProject, A_GOAL, type ARecord } from './release-5-projects';
import { theTargetsNow } from './where-each-thing-stands-now';
import { THE_PLAN, MAY_MOVE_TO, whatPlannedItIs } from './what-the-lead-set-stays-set';

/**
 * A PROJECT'S PLANNED WORK IS ON RECORD AS ITS ITEMS, BEFORE ANYBODY SPEAKS OF IT (31 December 2026).
 *
 * A project set up from a workplan kept its eight activities as goals, and the reading that says which item a line is about is given the
 * items. It never saw the plan, so "We've finished training the field team" made a second milestone, delivered, beside "Train the field
 * team", late; and the risks, which are read from the items, never held the planned work that was late.
 *
 * Each goal that is a milestone of the plan is now one item, as each milestone of a contract already is. The goal keeps what was planned
 * (its name, its holder and its day, which the item reads from it: theDayAThingIsDue); the item keeps what was said of it. Its id is made
 * from the goal's, so two readings at once never make two.
 */
const THE_ITEM_OF = (goalId: string) => `plan-${goalId}`;

/** The plan put on the items: what is missing is made, what the lead changed on a goal is read again. Returns each planned item's day by id. */
export async function thePlanIsOnTheItems(prisma: any, groundId: string, kindOfWork: string | null | undefined): Promise<Map<string, Date | null>> {
  const days = new Map<string, Date | null>();
  if (!isAProject(kindOfWork)) return days;
  const goals = await theTargetsNow<any>(prisma, { groundId, isADecisionAboutAPerson: false }, { select: { id: true, name: true, target: true, direction: true, dueOn: true, ownerParticipantId: true, createdAt: true } });
  const items: any[] = (await Promise.resolve(prisma.workItem.findMany({ where: { groundId, kind: 'milestone' }, select: { id: true, name: true, dueAt: true, ownerParticipantId: true, fields: true } })).catch(() => [])) ?? [];
  const planned = new Map(items.map((i) => [whatPlannedItIs(i.fields), i] as const).filter(([goal]) => goal));
  const records = items.map((i): ARecord => ({ id: i.id, kind: 'milestone', name: i.name, stage: null, due: i.dueAt ? new Date(i.dueAt).toISOString() : null, partOf: whatPlannedItIs(i.fields), fields: {} }));
  const missing = new Set(theGoalsAsMilestones(records, goals.filter((g) => !aNumberTheTeamIsReaching(g))).filter((r) => r.id.startsWith(A_GOAL)).map((r) => r.id.slice(A_GOAL.length)));
  const data = goals.filter((g) => missing.has(g.id)).map((g) => ({ id: THE_ITEM_OF(g.id), groundId, kind: 'milestone', name: g.name, ownerParticipantId: g.ownerParticipantId ?? null, fields: { [THE_PLAN]: g.id }, ...(g.createdAt ? { createdAt: g.createdAt } : {}) }));
  if (data.length) await prisma.workItem.createMany({ data, skipDuplicates: true });
  for (const g of goals) {
    const i = planned.get(g.id);
    if (i || missing.has(g.id)) days.set(i?.id ?? THE_ITEM_OF(g.id), g.dueOn ?? null);
    if (i && (i.name !== g.name || (i.ownerParticipantId ?? null) !== (g.ownerParticipantId ?? null))) await prisma.workItem.update({ where: { id: i.id }, data: { name: g.name, ownerParticipantId: g.ownerParticipantId ?? null } });
  }
  return days;
}

/** The lead moved the day of a goal, so what was said of it moving is settled. */
export async function thePlannedDayMoved(prisma: any, goalId: string): Promise<void> {
  const item: any = await Promise.resolve(prisma.workItem?.findUnique?.({ where: { id: THE_ITEM_OF(goalId) }, select: { id: true, fields: true } })).catch(() => null);
  if (!item?.fields || !(MAY_MOVE_TO in item.fields)) return;
  const { [MAY_MOVE_TO]: _settled, ...fields } = item.fields;
  await prisma.workItem.update({ where: { id: item.id }, data: { fields } });
}
