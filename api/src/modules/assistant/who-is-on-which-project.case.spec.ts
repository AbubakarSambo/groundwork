import { whoIsOnWhichProject } from './who-is-on-which-project';

/**
 * "WHO COULD JOIN A FARM PROJECT IN MARCH?" (the Busara brief, item 9), read as each reader's Ask is given it. Two projects: the maize
 * trial, run by Kofi with Naledi and Zuri on it, and the radio study, run by Bola with Amara on it.
 */
const PEOPLE: Record<string, [string, string]> = {
  'u-admin': ['Efua', 'Boateng'], 'u-kofi': ['Kofi', 'Mensah'], 'u-naledi': ['Naledi', 'Okoro'], 'u-zuri': ['Zuri', 'Ade'], 'u-bola': ['Bola', 'Sani'], 'u-amara': ['Amara', 'Diallo'], 'u-tano': ['Tano', 'Were'],
};
const on = (userId: string) => ({ id: `p-${userId}`, userId, managingOnly: false, nameGiven: null, user: { firstName: PEOPLE[userId][0], lastName: PEOPLE[userId][1] } });
const project = (id: string, label: string, leads: string, people: string[], over: object = {}) => ({
  id, label, kindOfWork: 'client delivery', initiatorId: leads, scenario: 'TEAM_CHECK_IN', peersVisibleToEachOther: true, createdAt: new Date('2027-01-04'), startsAt: null, endsAt: new Date('2027-02-26T00:00:00Z'), timelineDays: null, runsUntilEnded: false,
  participants: [leads, ...people].map(on), ...over,
});
const MAIZE = project('g-maize', 'Maize trial', 'u-kofi', ['u-naledi', 'u-zuri']);
const RADIO = project('g-radio', 'Radio study', 'u-bola', ['u-amara'], { endsAt: null, runsUntilEnded: true });

const readAs = (userId: string, role: string, readable: any[], all = [MAIZE, RADIO]) => whoIsOnWhichProject({
  /* Every check-in, whatever was asked for: what may be said is decided by what this reader may read, not by the query. */
  ground: { findMany: async () => all },
  organizationMembership: {
    findUnique: async () => ({ role }),
    findMany: async () => Object.entries(PEOPLE).filter(([id]) => id !== userId).map(([id, [firstName, lastName]]) => ({ userId: id, role: 'MEMBER', team: null, user: { firstName, lastName } })),
  },
  user: { findUnique: async () => ({ email: 'x@busy.test' }) },
  groundParticipant: { findMany: async () => [] },
}, { userId, organizationId: 'org', role }, readable.map((g) => ({ id: g.id, level: g.initiatorId === userId ? 'lead' : g.participants.some((p: any) => p.userId === userId) ? 'own' : 'shared' })));
const ONLY = 'These are only the projects you can read. Ask knows nothing here about any other.';

describe('who is on which project, for each reader', () => {
  it('the chief executive, who reads both by duty, is told each last day, and who is on neither', async () => {
    expect(await readAs('u-admin', 'ADMIN', [MAIZE, RADIO])).toBe([
      ONLY,
      'The project "Maize trial" runs until Friday 26 February 2027. On it are Kofi Mensah, Naledi Okoro and Zuri Ade.',
      'The project "Radio study" has no end date. On it are Bola Sani and Amara Diallo.',
      'On none of the projects you can read is Tano Were. They may be on one you cannot read.',
    ].join('\n'));
  });

  it('a lead reads only the project he may read, and nothing says that anybody is on the other or that anybody is free', async () => {
    const said = (await readAs('u-kofi', 'LEAD', [MAIZE]))!;
    expect(said).toContain('On it are you, Naledi Okoro and Zuri Ade.');
    expect(said).toContain('On none of the projects you can read are Amara Diallo, Bola Sani, Efua Boateng and Tano Were. They may be on one you cannot read.');
    expect(said).not.toMatch(/Radio|free/);
  });

  it('somebody taking part where people are not named to each other is given no names at all', async () => {
    const hidden = { ...MAIZE, peersVisibleToEachOther: false };
    expect(await readAs('u-naledi', 'MEMBER', [hidden], [hidden])).toBe(`${ONLY}\nThe project "Maize trial" runs until Friday 26 February 2027. You are on it.`);
  });

  it('whoever reads it by duty is given no names either where people are not named, or where its report was shared without names', async () => {
    for (const over of [{ peersVisibleToEachOther: false }, { report: { sharedAs: 'ANONYMOUS' } }]) {
      const hidden = { ...MAIZE, ...over };
      expect(await readAs('u-admin', 'ADMIN', [hidden], [hidden])).toBe(`${ONLY}\nThe project "Maize trial" runs until Friday 26 February 2027.`);
    }
  });

  it('with no project open, a lead is told nobody is on one, with his own team by name, and a lead who cannot read an open one is told only that they are on none he can read', async () => {
    const team: Record<string, [string, boolean, string | null]> = { 'u-kofi': ['Farm', true, null], 'u-naledi': ['Farm', true, 'u-kofi'], 'u-zuri': ['farm', true, null], 'u-tano': ['Farm', false, 'u-kofi'], 'u-amara': ['Radio', true, null], 'u-bola': ['Farm', false, null] };
    const asked = (all: any[], role = 'LEAD', userId = 'u-kofi') => whoIsOnWhichProject({
      ground: { findMany: async ({ where }: any) => all.filter((g) => !where.id || where.id.in.includes(g.id)) },
      person: { findMany: async () => [] }, user: { findMany: async () => [] },
      organizationMembership: { findMany: async () => Object.entries(team).map(([id, [t, joined, to]]) => ({ userId: id, team: t, reportsToUserId: to, user: { firstName: PEOPLE[id][0], lastName: PEOPLE[id][1], isEmailVerified: joined } })) },
    }, { userId, organizationId: 'org', role }, []);
    const weekly = { ...MAIZE, kindOfWork: null };
    /* Tano has not joined yet and is named to Kofi, who Tano reports to; Bola, who has not joined and reports to somebody else, is not. */
    expect(await asked([weekly])).toBe('No project is open in the organisation now, so nobody is on one. That is so for everybody on your team, who are Naledi Okoro, Tano Were and Zuri Ade.');
    expect(await asked([weekly], 'MEMBER', 'u-zuri')).toBe('No project is open in the organisation now, so nobody is on one. That is so for everybody on your team, who are Kofi Mensah and Naledi Okoro.');
    /* Nothing of the project he cannot read: not its name, nor that Bola and Amara are on it. */
    expect(await asked([RADIO])).toBe('On none of the projects you can read are Naledi Okoro, Tano Were and Zuri Ade. They may be on one you cannot read.');
    expect(await asked([RADIO], 'GUEST')).toBeNull();
    expect(await asked([weekly], 'GUEST')).toBeNull();
  });

  it('a guest is given nothing, and neither is somebody who may read no project', async () => {
    expect(await readAs('u-tano', 'GUEST', [MAIZE])).toBeNull();
    expect(await readAs('u-tano', 'MEMBER', [])).toBeNull();
  });
});
