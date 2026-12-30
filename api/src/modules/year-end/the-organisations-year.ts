/**
 * THE WHOLE ORGANISATION'S YEAR, FOR ITS CHIEF EXECUTIVE (Hafsah's brief of December 2026, item 11). The year-end builder reads what a person runs.
 * For whoever holds the chief executive duty it also reads every check-in that duty lets them read (readsByTheirDuty, through the list's own rule,
 * groundsAViewerMayList): the work in it, in Groundwork's own words, and its latest shared picture. Never a review or anything about a person,
 * a check-in its lead keeps private, a report not shared yet, a file somebody sent, or anybody's exact words. The builder, its files, its edits and
 * its approval are the ones everybody has.
 */
import { groundsAViewerMayList, readsByTheirDuty } from '../grounds/who-may-read-this-check-in';
import { readsTheOrganisationByDuty } from '../suites/who-holds-each-duty';
import { thePictureFilledFor } from '../account/the-facts-said';
import { peersAreNamedOn } from '../reports/peers-are-named';
import { everybodyTheLettersBelongTo } from '../reports/party-labels';
import { whatEachLabelIsCalled, withoutInternalLabelsIn } from '../reports/no-internal-label-reaches-anyone';
import { nothingIdentifyingIn, whoMustNotBeNamed } from '../reports/what-the-respondents-get';
import { theLatestReleasedSession } from '../reports/each-sessions-picture-is-released-on-its-own';
import { notTheWordParty } from '../reports/not-the-word-party';
import { inOurWordsOn } from '../reports/who-reads-their-exact-words';

/** Whether this person's year-end work is the whole organisation's: they hold the chief executive duty now. */
export const theirYearIsTheOrganisations = (prisma: any, a: { organizationId: string; principalUserId: string }): Promise<boolean> =>
  readsTheOrganisationByDuty(prisma, a.principalUserId, a.organizationId, ['chiefExecutive']);

export interface TheOrganisationsYear {
  /** What the organisation is called, as the files say it. */
  name: string;
  /** The check-ins outside their own whose work is read, by id. Only where the people in it are named to each other and its report is not shared without names. */
  workOf: string[];
  /** Each one's latest shared picture this year. */
  reports: { id: string; label: string; opening: string; at: Date }[];
}

export async function theOrganisationsYear(prisma: any, a: { organizationId: string; principalUserId: string; since: Date }): Promise<TheOrganisationsYear | null> {
  if (!(await theirYearIsTheOrganisations(prisma, a))) return null;
  const org: any = await Promise.resolve(prisma.organization?.findUnique?.({ where: { id: a.organizationId }, select: { name: true } })).catch(() => null);
  const viewer = { userId: a.principalUserId, organizationId: a.organizationId, readsByDuty: true };
  const grounds: any[] = ((await prisma.ground.findMany({
    where: groundsAViewerMayList(a.principalUserId, viewer, a.organizationId),
    select: {
      id: true, label: true, organizationId: true, initiatorId: true, scenario: true, mode: true, status: true, peersVisibleToEachOther: true,
      participants: everybodyTheLettersBelongTo({ user: { select: { firstName: true, lastName: true, email: true } } }),
      report: { select: { id: true, sharedAs: true, releasedAt: true, releasedSessions: true } },
    },
  })) ?? []).filter((g: any) => g.initiatorId !== a.principalUserId && readsByTheirDuty(viewer, g));
  const out: TheOrganisationsYear = { name: String(org?.name ?? '').trim() || 'your organisation', workOf: [], reports: [] };
  for (const g of grounds) {
    const people = g.participants ?? [];
    const named = g.report?.sharedAs !== 'ANONYMOUS' && peersAreNamedOn(g, { participantId: null });
    if (named) out.workOf.push(g.id);
    const rounds: any[] = g.report?.releasedAt
      ? (await Promise.resolve(prisma.reportRound?.findMany?.({ where: { groundId: g.id, takenAt: { gte: a.since } }, orderBy: { sessionNumber: 'desc' } })).catch(() => [])) ?? []
      : [];
    const shared = rounds.length ? theLatestReleasedSession(g.report, rounds[0].sessionNumber) : null;
    const round = rounds.find((r) => r.sessionNumber === shared);
    if (!round) continue;
    const filled: any = await thePictureFilledFor(prisma, g.id, round, { participantId: null, runsIt: false, outside: true, byDuty: true }, round.takenAt, people);
    const said = withoutInternalLabelsIn({ opening: String(filled.sharedPicture ?? '') }, whatEachLabelIsCalled(people, { viewerIsLead: false, viewerParticipantId: null, peersAreNamed: named }));
    const ours: any = await inOurWordsOn(prisma, g.id, g.report.sharedAs === 'ANONYMOUS' ? nothingIdentifyingIn(said, whoMustNotBeNamed(people)) : said);
    const opening = notTheWordParty(ours.opening).trim();
    if (opening) out.reports.push({ id: g.report.id, label: g.label ?? 'a check-in', opening, at: new Date(round.takenAt) });
  }
  return out;
}
