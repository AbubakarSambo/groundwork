/** Who works here: members still here, never a guest. The Desk's counts read this one rule (D-07-R1-01). The direction counts who its setter said must agree instead (D-07-05). */
export const THE_PEOPLE_WHO_WORK_HERE = (org: string) => ({ organizationId: org, role: { not: 'GUEST' as any }, user: { deletedAt: null, isActive: true } });
export const theTeamsIn = (memberships: { team?: string | null }[]): number => new Set(memberships.map((m) => (m.team ?? '').trim().toLowerCase()).filter(Boolean)).size;

