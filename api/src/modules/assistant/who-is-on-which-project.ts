import { isAProject } from '../board/release-5-projects';
import { A_GROUND_IS_OVER } from '../grounds/a-ground-that-has-ended';
import { theLastDayOf } from '../grounds/when-the-clock-starts';
import { peersAreNamedOn } from '../reports/peers-are-named';
import { colleaguesOf } from '../../common/colleagues';
import { inTheTeamOf, whereTheySit } from '../suites/the-people-and-their-lines';
import { aDaySaidInFull } from '../board/a-day-said-in-full';

/**
 * WHO IS ON WHICH PROJECT, FOR "WHO COULD JOIN A PROJECT IN MARCH?" (the Busara brief, item 9).
 *
 * Only the check-ins this reader may already read are here (`readable`, the one rule's answer: what they run or are in, and what the chief
 * executive and finance read by their duty), said project by project: who is on it and its last day. How much one person has on across check-ins is private to them, so it is never added up or said by person, and
 * somebody on none of these projects is only said to be on none this reader can read, never to be free. Where people are not named to each
 * other, or its report was shared without names, only who runs it reads the names. A guest is given nothing.
 * With no project open anywhere, nobody is on one, and that is said, with the reader's own team by name. Where one is open that this reader
 * cannot read, their own team is still named as on none they can read, and nothing is said of that project: not its name, nor who is on it.
 */
export async function whoIsOnWhichProject(prisma: any, reader: { userId: string; organizationId: string; role: string | null }, readable: { id: string; level?: string | null }[]): Promise<string | null> {
  if (!reader.role || reader.role === 'GUEST') return null;
  const rows: any[] = await prisma.ground.findMany({
    where: { id: { in: readable.map((g) => g.id) }, organizationId: reader.organizationId, status: { notIn: [...A_GROUND_IS_OVER] } },
    select: {
      id: true, label: true, kindOfWork: true, initiatorId: true, report: { select: { sharedAs: true } }, scenario: true, peersVisibleToEachOther: true, createdAt: true, startsAt: true, endsAt: true, timelineDays: true, runsUntilEnded: true,
      participants: { where: { leftAt: null }, select: { id: true, userId: true, managingOnly: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } },
    },
    orderBy: { createdAt: 'asc' },
  });
  /* The one rule's answer decides which are said, and at which level, never the query. */
  const projects = rows.flatMap((g) => { const may = readable.find((r) => r.id === g.id); return may && isAProject(g.kindOfWork) ? [{ ...g, runsIt: may.level === 'lead' }] : []; });
  if (!projects.length) {
    const open: any[] = await prisma.ground.findMany({ where: { organizationId: reader.organizationId, status: { notIn: [...A_GROUND_IS_OVER] } }, select: { kindOfWork: true } });
    const team = await theirOwnTeam(prisma, reader);
    if (open.some((g) => isAProject(g.kindOfWork))) return team.length ? onNoneTheyCanRead(team) : null;
    return `No project is open in the organisation now, so nobody is on one.${team.length ? ` That is so for everybody on your team, who ${team.length === 1 ? 'is' : 'are'} ${listed(team)}.` : ''}`;
  }
  const onOne = new Set<string>([reader.userId]);
  /* Somebody invited and not yet in is on it by name alone. */
  const named = new Set<string>();
  let everybodyNamed = true;
  const lines = projects.map((g) => {
    const end = theLastDayOf(g);
    const until = end ? `runs until ${aDaySaidInFull(end)}` : 'has no end date';
    const mine = g.participants.find((p: any) => p.userId === reader.userId);
    if (!g.runsIt && (g.report?.sharedAs === 'ANONYMOUS' || !peersAreNamedOn(g, { participantId: mine?.id ?? null }))) {
      everybodyNamed = false;
      return `The project "${g.label}" ${until}.${mine ? ' You are on it.' : ''}`;
    }
    const people = g.participants.filter((p: any) => !p.managingOnly || p.userId === g.initiatorId);
    for (const p of people) if (p.userId) onOne.add(p.userId);
    const names = people.map((p: any) => (p.userId === reader.userId ? 'you' : [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ').trim() || String(p.nameGiven ?? '').trim())).filter(Boolean);
    for (const n of names) named.add(n.toLowerCase());
    return `The project "${g.label}" ${until}.${names.length ? ` On it ${names.length === 1 && names[0] !== 'you' ? 'is' : 'are'} ${listed(names)}.` : ''}`;
  });
  /* Only where every project here was named, or somebody hidden on one would be said to be on none. */
  const others = everybodyNamed ? (await colleaguesOf(prisma, reader.organizationId, reader.userId)).filter((c: any) => !onOne.has(c.id) && !named.has(c.name.toLowerCase())).map((c: any) => c.name) : [];
  if (others.length) lines.push(onNoneTheyCanRead(others));
  return ['These are only the projects you can read. Ask knows nothing here about any other.', ...lines].join('\n');
}

const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const onNoneTheyCanRead = (names: string[]) => `On none of the projects you can read ${names.length === 1 ? 'is' : 'are'} ${listed(names)}. They may be on one you cannot read.`;

/** The reader's own team by name, as the leave board reads it (inTheTeamOf). Somebody who has not joined yet is named only to the person they report to. */
async function theirOwnTeam(prisma: any, reader: { userId: string; organizationId: string }): Promise<string[]> {
  const members: any[] = await prisma.organizationMembership.findMany({
    where: { organizationId: reader.organizationId, heldForASeat: false, role: { not: 'GUEST' }, user: { deletedAt: null, isActive: true } },
    select: { userId: true, user: { select: { firstName: true, lastName: true, isEmailVerified: true } } },
  });
  const sits = await whereTheySit(prisma, reader.organizationId, [reader.userId, ...members.map((m) => m.userId)]);
  const me = sits.get(reader.userId)!;
  return members
    .filter((m) => inTheTeamOf(m.user?.isEmailVerified ? me : { ...me, team: null }, sits.get(m.userId)))
    .map((m) => [m.user?.firstName, m.user?.lastName].filter(Boolean).join(' ').trim()).filter(Boolean).sort((a, b) => a.localeCompare(b));
}
