import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { thisSuiteIsOff } from './a-suite-that-is-off-says-what-to-do';
import { PrismaService } from '../prisma/prisma.service';
import { everybodyTheLettersBelongTo, labelsForParties, namesVisibleTo, viewerLabelOf, withNames } from '../reports/party-labels';
import { whatTheyMayRead } from '../grounds/who-may-read-this-check-in';
import { ROLE_INTERVIEW_KIND } from '../assistant/the-role-interview';

/** The words the server says when it refuses, in plain full sentences. */
export const ROLES_REFUSED = {
  notOn: thisSuiteIsOff('The role map suite'),
  onlyAnAdmin: 'Only an admin can open this board.',
};

export interface Reader { userId: string; organizationId: string }

/** Who may open the role map: an admin of the organisation, and nobody else (admitAdmin). */
const READS_THE_ROLE_MAP = 'ADMIN';

/**
 * WHO READS THE ROLE MAP, BY NAME: the organisation's admins, by the same rule the board admits its readers. A person asked the role
 * interview who asks who reads their answers is told this (D-16-R7-01).
 */
export async function whoReadsTheRoleMap(prisma: any, organizationId: string): Promise<string[]> {
  const rows = ((await Promise.resolve(prisma.organizationMembership?.findMany?.({
    where: { organizationId, role: READS_THE_ROLE_MAP },
    select: { user: { select: { firstName: true, lastName: true } } },
  })).catch(() => [])) ?? []) as { user?: { firstName?: string | null; lastName?: string | null } | null }[];
  return [...new Set(rows.map((r) => [r.user?.firstName, r.user?.lastName].filter(Boolean).join(' ').trim()).filter(Boolean))];
}

export interface ARole {
  name: string;
  /** What it owns: from the role interview once the engine writes it, else the role's own description. */
  owns: string | null;
  /** Who holds it now, by name. Empty is "Nobody". */
  heldBy: string[];
  /** What each person who holds it said in the role interview, all four as they agreed them for the map, newest first. */
  told: { by: string; owns: string | null; decides: string | null; dependsOn: string | null; dependedOnBy: string | null; on: Date; corrections: AChangeTheyMade[] }[];
  /** Who the role interview about it was sent to and still waits on, by name. */
  waitsOn: string[];
}

/** An earlier answer they changed before their yes, kept with the answers: which, what each said before, their words, and when (D-16-R8-02). */
export interface AChangeTheyMade { on: Date; changed: string[]; before: Record<string, string>; said: string }

export interface RoleMap {
  roles: ARole[];
  /** Each role nobody holds, with why it matters once the engine has written it. */
  nobody: { name: string; why: string | null }[];
}

type Person = { externalId: string; displayName: string | null; givenName: string | null; familyName: string | null; title: string | null };

/** The changes kept on a row, as they were saved; anything that is not one is left out. */
const theChangesIn = (x: unknown): AChangeTheyMade[] => (Array.isArray(x) ? x : [])
  .filter((c: any) => c && typeof c.said === 'string' && c.said.trim() && Array.isArray(c.changed))
  .map((c: any) => ({ on: new Date(c.on), changed: c.changed.map(String), before: c.before && typeof c.before === 'object' ? c.before : {}, said: c.said.trim() }));

const keyOf = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * THE ROLE MAP (E6, #/suite/roles, U.17). ADMINS ONLY, decided here: a lead, a member and a guest are
 * refused, whatever the screen shows, and nobody reads it while the suite is off.
 *
 * IT IS BUILT FROM WHAT THE PRODUCT ALREADY KNOWS AND CHANGES NONE OF IT. It reads, and never writes:
 *   - `Role`, the roles the organisation's own systems gave, with their description;
 *   - `RoleAssignment`, who holds which role now (ended ones are left out);
 *   - `Person.title`, each person's job in the staff directory, which is "your teams and people".
 * The same role named twice with different capitals is one role. A role that nobody holds is "a job
 * nobody owns". Nobody can be given a role here: roles and who holds them come from the
 * organisation's own systems, and they feed the handover and the onboarding window (item 28).
 *
 * The role interview is the engine's (request 25). Its answers fill in "What it owns" when present,
 * and the engine's sentence on why a job nobody owns matters sits under it. Nothing about how anybody
 * works, no rating and no label is read or served, and nothing here reaches a check-in or its report.
 */
@Injectable()
export class RoleMapService {
  constructor(private readonly prisma: PrismaService) {}

  async board(reader: Reader): Promise<RoleMap> {
    await this.admitAdmin(reader);
    const org = reader.organizationId;

    const [roles, assignments, people, answers, notes, waiting] = await Promise.all([
      this.prisma.role.findMany({ where: { organizationId: org }, select: { key: true, name: true, description: true }, orderBy: { name: 'asc' } }),
      this.prisma.roleAssignment.findMany({ where: { organizationId: org, endedAt: null }, select: { personExternalId: true, roleName: true } }),
      this.prisma.person.findMany({
        where: { organizationId: org, active: true },
        select: { externalId: true, displayName: true, givenName: true, familyName: true, title: true },
      }) as Promise<Person[]>,
      /* Only what the person agreed to show: an interview they said yes to, or a first-check-in reading they said yes to. What they said in a check-in stays theirs until then. */
      (this.prisma as any).roleInterviewAnswer.findMany({ where: { organizationId: org, OR: [{ source: 'interview' }, { sharedAt: { not: null } }] }, select: { roleName: true, personExternalId: true, source: true, owns: true, decides: true, dependsOn: true, dependedOnBy: true, corrections: true, createdAt: true }, orderBy: { createdAt: 'desc' } }) as Promise<any[]>,
      this.prisma.roleGapNote.findMany({ where: { organizationId: org }, select: { roleName: true, says: true, groundId: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
      /* The role interview, sent and not yet answered: the one request that holds it (assistant/the-role-interview.ts). */
      Promise.resolve(this.prisma.assistantProposal?.findMany?.({ where: { organizationId: org, kind: ROLE_INTERVIEW_KIND, state: 'PARKED' }, select: { personExternalId: true, payload: true } })).then((x: any) => x ?? []).catch(() => []),
    ]);
    const byId = new Map(people.map((p) => [p.externalId, p]));

    /* One row per role, in the order: the organisation's roles by name, then any other name in use. */
    const rows = new Map<string, { name: string; description: string | null; holders: Set<string> }>();
    const row = (name: string, description: string | null = null) => {
      const k = keyOf(name);
      if (!k) return null;
      if (!rows.has(k)) rows.set(k, { name: name.trim(), description, holders: new Set() });
      return rows.get(k)!;
    };
    for (const r of roles) {
      const it = row(r.name, r.description?.trim() || null);
      /* An assignment may name a role by its key or by its name; both are the same row. */
      if (it && keyOf(r.key) !== keyOf(r.name) && !rows.has(keyOf(r.key))) rows.set(keyOf(r.key), it);
    }
    for (const a of assignments) if (byId.has(a.personExternalId)) row(a.roleName)?.holders.add(a.personExternalId);
    for (const p of people) if (p.title?.trim()) row(p.title)?.holders.add(p.externalId);

    const ownsOf = new Map<string, string>();
    for (const a of answers) if (a.owns?.trim() && !ownsOf.has(keyOf(a.roleName))) ownsOf.set(keyOf(a.roleName), a.owns.trim());
    /* All four, only from an interview: they were said back whole for the role map and agreed. A first check-in's reading shows only what it owns. */
    const toldOf = new Map<string, ARole['told']>();
    for (const a of answers as any[]) {
      if (a.source !== 'interview' || !byId.has(a.personExternalId)) continue;
      const by = this.nameOf(byId.get(a.personExternalId)!);
      const list = toldOf.get(keyOf(a.roleName)) ?? [];
      if (list.some((t) => t.by === by)) continue;
      list.push({ by, owns: a.owns ?? null, decides: a.decides ?? null, dependsOn: a.dependsOn ?? null, dependedOnBy: a.dependedOnBy ?? null, on: a.createdAt, corrections: theChangesIn(a.corrections) });
      toldOf.set(keyOf(a.roleName), list);
    }
    const waitsOf = new Map<string, string[]>();
    for (const w of waiting as any[]) {
      const role = String(w.payload?.roleName ?? '');
      if (!role || !byId.has(w.personExternalId)) continue;
      waitsOf.set(keyOf(role), [...(waitsOf.get(keyOf(role)) ?? []), this.nameOf(byId.get(w.personExternalId)!)]);
    }
    const whyOf = new Map<string, string>();
    for (const n of notes as any[]) {
      if (!n.says.trim() || whyOf.has(keyOf(n.roleName))) continue;
      const said = await this.withTheNamesThisReaderMayRead(reader, n.says.trim(), n.groundId ?? null);
      if (said) whyOf.set(keyOf(n.roleName), said);
    }

    const seen = new Set<object>();
    const out: ARole[] = [];
    for (const [k, r] of rows) {
      if (seen.has(r)) continue;
      seen.add(r);
      out.push({
        name: r.name,
        owns: ownsOf.get(k) ?? ownsOf.get(keyOf(r.name)) ?? r.description,
        heldBy: [...r.holders].map((id) => this.nameOf(byId.get(id)!)).filter(Boolean).sort((a, b) => a.localeCompare(b)),
        told: toldOf.get(k) ?? toldOf.get(keyOf(r.name)) ?? [],
        waitsOn: waitsOf.get(k) ?? waitsOf.get(keyOf(r.name)) ?? [],
      });
    }
    return {
      roles: out,
      nobody: out.filter((r) => r.heldBy.length === 0).map((r) => ({ name: r.name, why: whyOf.get(keyOf(r.name)) ?? null })),
    };
  }

  // ---------------------------------------------------------------------------------------------

  private async admitAdmin(reader: Reader): Promise<void> {
    const suite = await this.prisma.organizationSuite.findUnique({
      where: { organizationId_suite: { organizationId: reader.organizationId, suite: 'roles' } },
      select: { isOn: true },
    });
    if (!suite?.isOn) throw new NotFoundException(ROLES_REFUSED.notOn);
    const m = await this.prisma.organizationMembership.findUnique({
      where: { userId_organizationId: { userId: reader.userId, organizationId: reader.organizationId } },
      select: { role: true },
    });
    if (m?.role !== READS_THE_ROLE_MAP) throw new ForbiddenException(ROLES_REFUSED.onlyAnAdmin);
  }

  /**
   * THE NAME GOES BACK IN HERE, AND ONLY HERE. A note the engine wrote from a check-in holds that
   * check-in's label for the person ("participant A"), never a name. It is served only when this
   * reader may open that check-in (the same rule the list of check-ins applies), with the names they
   * may see swapped in through the wrapper reports use. A sentence that would still carry a label
   * once the names are in is not served at all: a missing sentence, never a placeholder or a name
   * this reader may not have. A note that names no check-in was written by hand and is served as it is.
   */
  private async withTheNamesThisReaderMayRead(reader: Reader, says: string, groundId: string | null): Promise<string | null> {
    if (!groundId) return says;
    const ground = await this.prisma.ground.findFirst({
      where: { id: groundId, organizationId: reader.organizationId },
      select: {
        organizationId: true, scenario: true, initiatorId: true, createdByUserId: true, peersVisibleToEachOther: true,
        participants: everybodyTheLettersBelongTo({ roleAsDescribed: true, user: { select: { firstName: true, lastName: true, email: true } } }),
      },
    });
    if (!ground) return null;
    const viewer = { userId: reader.userId, role: 'ADMIN', organizationId: reader.organizationId };
    if (!whatTheyMayRead(reader.userId, viewer, { ...ground, participants: ground.participants.map((p) => ({ userId: p.userId })) })) return null;
    const me = ground.participants.find((p) => p.userId === reader.userId)?.id ?? null;
    const visible = namesVisibleTo(me, ground.participants as any, ground.peersVisibleToEachOther ?? undefined);
    const named = withNames(says, visible, labelsForParties(ground.participants as any).values(), { viewerLabel: viewerLabelOf(me, ground.participants as any) });
    return /\bparticipant [A-Z]+\b|\bthe initiator\b/i.test(named) ? null : named;
  }

  private nameOf(p: Person): string {
    return p.displayName?.trim() || [p.givenName, p.familyName].filter(Boolean).join(' ').trim();
  }
}
