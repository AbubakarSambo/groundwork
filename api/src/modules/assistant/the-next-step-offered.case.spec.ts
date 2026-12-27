import { anOrganisationToSetUp } from './an-organisation-to-set-up-for-specs';
import { theNextStep, type WhatIsSetUpHere } from './the-next-step-offered';

/**
 * THE NEXT STEP, SAID AT THE END OF THE REPLY THAT CONFIRMS ONE (the Busara brief, item 1). Read from what is on record, one step at a
 * time, only what is not set up yet, and only what this reader may do.
 */
const ALL_HELD = ['finance', 'hr', 'chiefExecutive'].map((key) => ({ key, holder: { id: 'u' } }));
const here = (over: Partial<WhatIsSetUpHere> = {}): WhatIsSetUpHere => ({
  isAdmin: true, people: 6, duties: { organisation: ALL_HELD, teams: [{ team: 'Health', head: { id: 'u' } }] }, suitesOff: [], mayOpenACheckIn: true, runsACheckIn: true, ...over,
});

describe('what comes next, for each reader', () => {
  it('an admin reads the team, then who holds each duty, then each suite, then a check-in, then nothing', () => {
    expect(theNextStep(here({ people: 1, duties: { organisation: ALL_HELD.map((d) => ({ ...d, holder: null })), teams: [] }, suitesOff: ['leave'] })))
      .toBe('Next, you can paste your team list here, with each person’s name, email address, title, team and manager, and I will invite them.');
    expect(theNextStep(here({ duties: { organisation: ALL_HELD.map((d) => ({ ...d, holder: null })), teams: [{ team: 'Health', head: null }, { team: 'Finance', head: null }] }, suitesOff: ['leave'] })))
      .toBe('Next, you can tell me who looks after finance, who looks after HR, who the chief executive is and who heads Health and Finance.');
    expect(theNextStep(here({ headsWhoCannotOpenOne: ['Naledi Okoro'], suitesOff: ['leave'] }))).toBe('Next, you can say “Let Naledi Okoro open check-ins”, so that Naledi can open one with the team.');
    expect(theNextStep(here({ headsWhoCannotOpenOne: ['Naledi Okoro', 'Kofi Mensah', 'Zuri Ade'] }))).toBe('Next, you can say “Let Naledi Okoro, Kofi Mensah and Zuri Ade open check-ins”, so that each of them can open one with their team.');
    expect(theNextStep(here({ suitesOff: ['reviews', 'time'] }))).toBe('Next, you can say “Set up time sheets”, and we will go through the rules together.');
    expect(theNextStep(here({ runsACheckIn: false }))).toBe('Next, you can say “Open a weekly check-in with my team”, and I will set it up with you.');
    expect(theNextStep(here())).toBeNull();
  });

  it('a step already offered in this conversation is not offered again, though its names have changed: the next one is, or none', () => {
    const teams = [{ team: 'Finance', head: null }, { team: 'Leadership', head: null }];
    const left = here({ duties: { organisation: ALL_HELD, teams }, headsWhoCannotOpenOne: ['Naledi Okoro'], suitesOff: ['leave', 'time'] });
    const said = ['Done. Next, you can tell me who looks after finance and who heads each team.'];
    const read: (string | null)[] = [];
    for (let i = 0; i < 4; i++) { const s = theNextStep(left, said); read.push(s); if (s) said.push(`Done. ${s}`); }
    expect(read).toEqual([
      'Next, you can say “Let Naledi Okoro open check-ins”, so that Naledi can open one with the team.',
      'Next, you can say “Set up leave requests”, and we will go through the rules together.',
      'Next, you can say “Set up time sheets”, and we will go through the rules together.',
      null,
    ]);
  });

  it('a lead who is no admin is never offered what only an admin does', () => {
    const lead = here({ isAdmin: false, people: 1, duties: null });
    expect(theNextStep({ ...lead, runsACheckIn: false })).toBe('Next, you can say “Open a weekly check-in with my team”, and I will set it up with you.');
    expect(theNextStep(lead)).toBeNull();
  });

  it('somebody who takes part and may set nothing up is offered nothing', () => {
    expect(theNextStep(here({ isAdmin: false, duties: null, mayOpenACheckIn: false, runsACheckIn: false }))).toBeNull();
  });
});

describe('Grace, an admin, reads it in the reply that confirms a step', () => {
  const withTheRest = (o: ReturnType<typeof anOrganisationToSetUp>) => {
    o.prisma.organizationMembership.count = jest.fn(async () => 6);
    o.prisma.ground = { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) };
    (o.assistant as any).grounds = { mayOpenHere: async () => ({ may: true, waits: false }) };
    return o;
  };

  it('once, as the last sentence, with nothing left waiting for her answer', async () => {
    const o = withTheRest(anOrganisationToSetUp());
    await o.talk('u-grace', ['Set up performance reviews', 'Every quarter', 'Their manager']);
    const done = await o.says('u-grace', 'yes');
    expect(done).toMatch(/^I have set it up, and performance reviews are switched on\./);
    expect(done.split('\n').slice(-1)[0]).toMatch(/^Next, you can tell me who looks after finance, who looks after HR, who the chief executive is/);
    expect(done.match(/Next, /g)).toHaveLength(1);
    expect(o.proposals.filter((p) => p.state === 'PARKED')).toEqual([]);
  });

  it('not one she was offered an hour ago, and again when that was another day', async () => {
    const lastLine = async (hoursAgo: number) => {
      const o = withTheRest(anOrganisationToSetUp());
      o.prisma.assistantTurn.findMany = jest.fn(async ({ where }: any) => (where.content?.contains === 'Next, you can '
        ? [{ content: 'Done. Next, you can tell me who heads Finance.', createdAt: new Date(Date.now() - hoursAgo * 3_600_000) }] : []));
      await o.talk('u-grace', ['Set up performance reviews', 'Every quarter', 'Their manager']);
      return (await o.says('u-grace', 'yes')).split('\n').slice(-1)[0];
    };
    expect(await lastLine(1)).toMatch(/^Next, you can say “Set up /);
    expect(await lastLine(30)).toMatch(/^Next, you can tell me who /);
  });

  it('the suites she named together are begun one after the other, and the next step waits until the last', async () => {
    const o = withTheRest(anOrganisationToSetUp());
    const words = 'Switch on equipment and reviews. Reviews are every quarter, and their manager writes each one.';
    const first: any = await (o.assistant as any).startTheSuitesNamed('org-baridi', 'p-grace', 'u-grace', ['equipment', 'reviews'], words);
    expect(first.blocks[0].body).not.toMatch(/When this one is done/);
    expect(o.proposals.slice(-1)[0].payload).toMatchObject({ suite: 'reviews', then: { suites: ['equipment'], words } });
    await o.talk('u-grace', ['Every quarter', 'Their manager']);
    const done = await o.says('u-grace', 'yes');
    expect(done).toMatch(/performance reviews are switched on/);
    expect(done).toMatch(/equipment/i);
    expect(done).not.toMatch(/Next, /);
  });
});
