import { createHash } from 'crypto';
import { thePictureFilledFor } from '../account/the-facts-said';
import { aFigureWithItsUnit } from '../board/release-4-teams';
import { isAProject } from '../board/release-5-projects';
import { notTheWordParty } from '../reports/not-the-word-party';
import { theTargetsNow } from '../board/where-each-thing-stands-now';
import { targetsFor } from '../board/whose-number-is-whose-business';
import { THE_CONTRACT, whenAMilestoneIsPaid, type WhatTheContractSaid } from '../board/when-a-milestone-is-paid';
import { HISTORY_KEY_PREFIX, theLessonsIn, theProjectSaid, type AProjectInTheHistory, type WhatTheHistoryHolds } from './the-organisations-history';

/**
 * A PROJECT THAT CLOSES WRITES ITS OWN HISTORY (the Busara brief, item 8). When its check-in closes, one history document is kept, by the same
 * rows and readers as a past report somebody sends (the-organisations-history.ts), so Ask finds it by its partner, its country, its topic, its
 * dates or its team.
 *
 * WHERE EACH PART COMES FROM. The partner and the country are the contract's, the team is who was in the check-in, what was done is the
 * milestones finished with their days, and how each target came out is the team's own targets. All of it is read from the record by code. Only
 * the topic and the lessons are the model's reading, of what the check-in is for, its shared report and the reason it was closed with.
 *
 * WHAT IT NEVER HOLDS. Nothing anybody said, no lead's note, no judgement, nobody's own target, and no lesson that names somebody in the
 * project. The figures and the lessons are read only by who reads the board and the report already: who ran the project, who set it up, and an
 * admin (`learnedFor`), never the lead of another check-in. A report not yet shared gives no lesson; the reason it was closed with may.
 */
const THE_LESSONS_PROMPT = `A project has ended. Read what it was for, its shared report, and what was said when it was closed, for the organisation's history.

Say:
- topic: what the project was about, in two to five plain words, such as "savings groups" or "clinic attendance".
- lessons: what was learned that would help the next project like it, each in one short, plain, full sentence. Give at most five, and none when neither draws one.

Only what the text says. Write about the work and never about a person: name nobody, and say nothing about how well anybody worked.`;

const THE_LESSONS_SCHEMA = {
  name: 'what_the_project_was_about_and_taught',
  description: 'The topic of a project that has ended, and what was learned.',
  input_schema: { type: 'object', properties: { topic: { type: 'string' }, lessons: { type: 'array', items: { type: 'string' } } } },
};

const words = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const dayOf = (v: unknown): string | null => { const d = v ? new Date(v as any) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null; };
const aDaySaid = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const aMonthSaid = (day: string) => aDaySaid(day).replace(/^\d+ /, '');

/** Kept once for each project: closing it again writes the same row. Returns whose history it was kept in, or null where there was none to keep. */
export async function aClosedProjectIsHistory(prisma: any, extract: ((...a: any[]) => Promise<any>) | undefined, groundId: string): Promise<{ organizationId: string } | null> {
  const g: any = await prisma.ground.findUnique({
    where: { id: groundId },
    select: {
      id: true, organizationId: true, label: true, brief: true, kindOfWork: true, initiatorId: true, createdByUserId: true, startsAt: true, createdAt: true, closedAt: true,
      participants: { where: { leftAt: null }, select: { userId: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } },
      resolution: { select: { reason: true } },
      report: { select: { sharedPicture: true, sharedPictureParts: true, releasedAt: true } },
    },
  });
  if (!g?.organizationId || !g.closedAt || !isAProject(g.kindOfWork) || !prisma.deskDocument?.upsert) return null;
  const milestones: any[] = (await prisma.workItem.findMany({ where: { groundId, kind: 'milestone' }, orderBy: { dueAt: 'asc' }, select: { id: true, name: true, stage: true, dueAt: true, updatedAt: true, fields: true } })) ?? [];
  const today = dayOf(g.closedAt)!;
  const done = milestones.map((m) => ({ m, when: whenAMilestoneIsPaid(m, today) })).filter((x) => x.when.done);
  const contract = milestones.map((m) => m.fields?.[THE_CONTRACT] as WhatTheContractSaid | undefined).find((c) => c?.country);
  const team = [...new Set<string>((g.participants ?? []).map((p: any) => words(p.nameGiven) || words(`${p.user?.firstName ?? ''} ${p.user?.lastName ?? ''}`)).filter(Boolean))];
  /* As it stands now, so a corrected fact is right, and in the cut of somebody outside the check-in, so nothing only its lead reads is kept. */
  const report = g.report?.releasedAt ? await thePictureFilledFor(prisma, g.id, g.report, { participantId: null, runsIt: false, outside: true }) : null;
  /* The reason it was closed with, which everybody in it reads: what was learned is often said only there. */
  const closedWith = words(g.resolution?.reason);
  const read = typeof extract === 'function'
    ? await extract(THE_LESSONS_PROMPT, [{ role: 'user', content: [`The project: ${words(g.label)}.`, `What it was for: ${words(g.brief) || 'not said'}`, report ? `Its shared report:\n${notTheWordParty(String(report.sharedPicture ?? '')).slice(0, 20_000)}` : 'It has no shared report.', closedWith ? `Said when it was closed, for everybody in it to read: ${closedWith}` : ''].filter(Boolean).join('\n') }], THE_LESSONS_SCHEMA, { thinkingBudget: 512 }).catch(() => null)
    : null;
  /* A lesson that names somebody in the project is about them, so it is not kept. */
  const theirNames = team.flatMap((n) => n.split(' ')).filter((w) => w.length > 2).map((w) => w.toLowerCase());
  const namesNobody = (s: string) => !s.toLowerCase().split(/[^\p{L}'’-]+/u).some((w) => theirNames.includes(w.replace(/['’]s$/, '')));
  const lessons = report || closedWith ? theLessonsIn(read?.lessons).filter(namesNobody).slice(0, 5) : [];
  /* The targets as every page counts them now, with nobody's name on them, by the one rule for whose number is whose: read here for nobody in particular. */
  const targets = await theTargetsNow<any>(prisma, { groundId }, { orderBy: { sortOrder: 'asc' }, select: { name: true, target: true, count: true, unit: true, ownerParticipantId: true, isADecisionAboutAPerson: true } });
  const results = (targetsFor(targets, null, 'their own').shown as any[]).filter((o) => typeof o.target === 'number' && words(o.name))
    .map((o) => `The target for ${words(o.name).replace(/[.]+$/, '')} was ${aFigureWithItsUnit(o.target, o.unit)}, and it reached ${aFigureWithItsUnit(o.count ?? 0, o.unit)}.`);
  const project: AProjectInTheHistory = {
    partner: words(milestones.map((m) => m.fields?.Client).find((c) => words(c))) || null,
    country: words(contract?.country) || null,
    topic: words(read?.topic).replace(/[.]+$/, '') || null,
    team,
    done: done.map(({ m, when }) => `${words(m.name).replace(/^./, (c) => c.toUpperCase())} was done${when.doneOn ? ` on ${aDaySaid(when.doneOn)}` : ''}.`),
    results: null,
  };
  const from = dayOf(g.startsAt) ?? dayOf(g.createdAt) ?? today;
  const history: WhatTheHistoryHolds = { incidents: [], rules: [], lessons: [...results, ...lessons], project, learnedFor: [...new Set([g.initiatorId, g.createdByUserId].filter(Boolean))] as string[] };
  /* Its words, as anybody who may read the document reads them, leave out the figures and the lessons (learnedFor). */
  const summary = theProjectSaid(project);
  const text = `${words(g.label)} ran from ${aDaySaid(from)} to ${aDaySaid(today)}. ${summary}`.trim();
  const key = `${HISTORY_KEY_PREFIX}project:${g.id}`;
  const row = {
    title: words(g.label), summary, textHash: createHash('sha256').update(text).digest('hex'), sourceRef: null,
    periodSaid: aMonthSaid(from) === aMonthSaid(today) ? aMonthSaid(from) : `${aMonthSaid(from)} to ${aMonthSaid(today)}`,
    periodFrom: new Date(`${from}T00:00:00Z`), periodTo: new Date(`${today}T00:00:00Z`), text, history: history as object,
  };
  await prisma.deskDocument.upsert({
    where: { organizationId_key: { organizationId: g.organizationId, key } },
    create: { organizationId: g.organizationId, key, ...row, forEveryone: false, addedByUserId: g.initiatorId },
    update: row,
  });
  return { organizationId: g.organizationId };
}
