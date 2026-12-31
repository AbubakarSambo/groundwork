import { askGroundwork, textOf } from './request-92-harness';
import { route } from './the-router-is-deterministic';
import { readTheSwitch, theSayBack } from './a-suite-switched-by-talking';
import { AssistantService } from './assistant.service';
/* CHANGED 31 DECEMBER 2026: a refusal is now worded by the writer on the way out (why-not-is-said-by-the-writer.spec.ts). No writer runs here, so these
   read the reason itself as the code decides it and hands it over: who may, who may not, and why are held exactly as before. */
beforeEach(() => { jest.spyOn(AssistantService.prototype as any, 'whyNotSaidToThem').mockImplementation(async (_o: any, _p: any, _m: any, reply: any) => reply); });

/**
 * THE OTHER SIX SUITES, SWITCHED BY TALKING (chat is king, step 5). Grace is an admin; Miriam is a member; Joy is a lead.
 * Proved as the words each reader reads, and at the write: only whoever the Suites service says may set the suite up is asked
 * anything, nothing is written before a yes, and a yes writes through `SuitesService.switch`.
 */
const PEOPLE = [{ id: 'u-wairimu', name: 'Wairimu Kamau' }, { id: 'u-kamau', name: 'Kamau Njenga' }, { id: 'u-kamau2', name: 'Kamau Otieno' }];

/*
 * THE MODEL READS WHICH SUITE AND WHICH WAY (D-16-02). Changed 18 December 2026: the router's list of suite names is gone, so a pretend model
 * stands in for the one reading: it names switch_a_suite with the suite and the way as `about`, and, asked who the message names for each
 * job, says what the message says. Every other read returns nothing, as a model that did not answer.
 */
const READS: Record<string, string> = {
  'Switch on equipment': 'equipment on', 'switch on equipment': 'equipment on', 'turn on when someone leaves': 'leaving on', 'set up the role map': 'roles on',
  'switch off customers and deals': 'customers off',
  'Turn on onboarding. HR sets up pay and papers, and I give out the laptop and phone.': 'onboard on',
  'Switch on when someone leaves. I remove access on the last day and Wairimu works out final pay.': 'leaving on',
};
const NAMED: Record<string, { question: string; person: string }[]> = {
  'Turn on onboarding. HR sets up pay and papers, and I give out the laptop and phone.': [{ question: 'equipment', person: 'me' }],
  'Switch on when someone leaves. I remove access on the last day and Wairimu works out final pay.': [{ question: 'access', person: 'me' }, { question: 'pay', person: 'Wairimu' }],
};
const theModel = (also?: (prompt: string, h: any[]) => any) => ({
  respond: jest.fn(async () => { throw new Error('no composing here'); }),
  extract: jest.fn(async (prompt: string, h: any[], tool: any) => {
    const said = String(h?.[0]?.content ?? '');
    if (tool?.name === 'what_they_mean') {
      const m = Object.keys(READS).find((k) => said === k || said.startsWith(`${k}\n`));
      return m ? { kind: 'wants', guide: 'switch_a_suite', about: READS[m] } : null;
    }
    if (tool?.name === 'who_they_named') {
      const m = Object.keys(NAMED).find((k) => said.includes(k));
      return m ? { named: NAMED[m] } : { named: [] };
    }
    return also ? also(prompt, h) : null;
  }),
});

function as(userId: string, role: string, mayThey: (suite: string) => boolean, engine: any = theModel(), stored: Record<string, { isOn: boolean; answers: any }> = {}) {
  const h = askGroundwork({ userId, role, engine });
  h.prisma.todo = { findMany: async () => [] };
  /* How each suite stands now, as the Suites page stores it. */
  h.prisma.organizationSuite = { findUnique: jest.fn(async ({ where }: any) => stored[where.organizationId_suite.suite] ?? null) };
  const proposals: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const row = { id: `pr${proposals.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; proposals.push(row); return row; });
  h.prisma.assistantProposal.findFirst = jest.fn(async () => [...proposals].reverse().find((p) => p.state === 'PARKED') ?? null);
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => { const p = proposals.find((x) => x.id === where.id); Object.assign(p, data); return p; });
  const switched: any[] = [];
  (h.service as any).suites = {
    maySetUp: jest.fn(async (_r: any, key: string) => mayThey(key)),
    duties: jest.fn(async () => ({ people: PEOPLE })),
    switch: jest.fn(async (r: any, key: string, input: any) => { if (!mayThey(key)) { const e: any = new Error('no'); e.status = 403; throw e; } switched.push({ r, key, input }); return {}; }),
  };
  const say = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
  return { say, switched, proposals, suites: (h.service as any).suites };
}

describe('the other six suites, switched by talking', () => {
  it('Grace switches equipment on: asked who looks after it, told it back by name, and nothing is written before the yes', async () => {
    const g = as('u-grace', 'ADMIN', () => true);
    expect(await g.say('Switch on equipment')).toBe('To switch on equipment, I need to know one thing. Who looks after equipment and repairs?');
    expect(await g.say('Wairimu')).toBe('I will switch on equipment. Wairimu Kamau looks after equipment and repairs. Shall I go ahead?');
    expect(g.switched).toHaveLength(0);
    expect(await g.say('yes')).toBe('Equipment is switched on. Wairimu Kamau looks after equipment and repairs. You can change it by asking me again, or on the Suites page.');
    expect(g.switched).toEqual([expect.objectContaining({ key: 'equipment', input: { on: true, answers: { keeper: 'u-wairimu' } } })]);
  });

  it('a name that could be two people is asked again, with both named', async () => {
    const g = as('u-grace', 'ADMIN', () => true);
    await g.say('turn on when someone leaves');
    expect(await g.say('Kamau')).toBe('I found more than one person that could be. They are Kamau Njenga and Kamau Otieno. Tell me which one, with their full name.');
    expect(await g.say('Kamau Njenga')).toBe('Who works out their final pay?');
    expect(await g.say('Wairimu')).toBe('I will switch on the process for when someone leaves. Kamau Njenga removes a person’s access on their last day. Wairimu Kamau works out their final pay. Shall I go ahead?');
  });

  it('a suite with no questions is said back at once, and a no writes nothing', async () => {
    const g = as('u-grace', 'ADMIN', () => true);
    expect(await g.say('set up the role map')).toBe('I will switch on the role map. Shall I go ahead?');
    expect(await g.say('no')).toBe('I have left the role map as it was. Nothing was changed.');
    expect(g.switched).toHaveLength(0);
  });

  it('switching off says that what was set is kept', async () => {
    const g = as('u-grace', 'ADMIN', () => true);
    expect(await g.say('switch off customers and deals')).toBe('I will switch off customers and deals. What was set for it stays, so switching it on again brings it back. Shall I go ahead?');
    expect(await g.say('yes')).toBe('Customers and deals is switched off. What was set for it is kept. Ask me to switch it on, and it comes back.');
    expect(g.switched[0].input).toEqual({ on: false, answers: {} });
  });

  /*
   * THE 21 DECEMBER DEMO RUN, F5.I1. Patience wrote that Comfort keeps the stock list, and read "I will switch on the stock list. Comfort Adaji
   * keeps the stock list. Shall I go ahead?", though it was on and Comfort already kept it. The say-back reads how the suite stands now.
   */
  it('a suite already on with the same person is said as it stands, nothing is offered for a yes, and nothing is written', async () => {
    const g = as('u-grace', 'ADMIN', () => true, undefined, { equipment: { isOn: true, answers: { keeper: 'u-wairimu' } } });
    await g.say('Switch on equipment');
    expect(await g.say('Wairimu')).toBe('Equipment is already switched on. Wairimu Kamau looks after equipment and repairs. Nothing needs changing.');
    expect(g.proposals.filter((p) => p.kind === 'suite_switch')).toHaveLength(0);
    expect(g.switched).toHaveLength(0);
  });

  it('a suite already on with somebody else is said as the one change, in place of whoever did it before', async () => {
    const g = as('u-grace', 'ADMIN', () => true, undefined, { equipment: { isOn: true, answers: { keeper: 'u-wairimu' } } });
    await g.say('Switch on equipment');
    expect(await g.say('Kamau Njenga')).toBe('Equipment is already switched on. From now on, Kamau Njenga looks after equipment and repairs, in place of Wairimu Kamau. Shall I go ahead?');
    expect(await g.say('yes')).toBe('Equipment is switched on. Kamau Njenga looks after equipment and repairs. You can change it by asking me again, or on the Suites page.');
  });

  it('the stock list Comfort already keeps, as Patience reads it when she names Comfort again', () => {
    const names: Record<string, string> = { 'u-comfort': 'Comfort Adaji', 'u-setup': 'Abubakar Setup' };
    const said = theSayBack('stock', true, { keeper: 'u-comfort' }, (id) => names[id], { isOn: true, answers: { keeper: 'u-comfort', records: ['count', 'place'] } });
    console.log(`WHAT PATIENCE READS\n${said.says}`);
    expect(said).toEqual({ says: 'The stock list is already switched on. Comfort Adaji keeps the stock list. Nothing needs changing.', changes: false });
    expect(theSayBack('stock', true, { keeper: 'u-comfort' }, (id) => names[id], { isOn: true, answers: { keeper: 'u-setup' } }).says)
      .toBe('The stock list is already switched on. From now on, Comfort Adaji keeps the stock list, in place of Abubakar Setup. Shall I go ahead?');
    expect(theSayBack('stock', false, {}, (id) => names[id], { isOn: false, answers: {} })).toEqual({ says: 'The stock list is already switched off. Nothing needs changing.', changes: false });
  });

  it('a member is told an admin does it, is asked nothing, and nothing is parked or written', async () => {
    const m = as('u-miriam', 'MEMBER', () => false);
    /* Changed 18 December 2026 (D-16-02): read by the model, a member is answered from the guide, which says who may, before any lane is reached. */
    /* Changed 23 December 2026 (merge of the recording, 2e065c418): the guide names the stock list, a suite of its own. */
    expect(await m.say('switch on equipment')).toBe('Only an admin can switch onboarding, leaving, the role map, to-dos, customers, equipment or the stock list on or off here, so ask one of your admins to do it.');
    expect(m.proposals).toHaveLength(0);
    expect(m.switched).toHaveLength(0);
  });

  it('a yes after the right was lost still writes nothing: the Suites service refuses and the person is told', async () => {
    const state = { may: true };
    const g = as('u-grace', 'ADMIN', () => state.may);
    await g.say('set up the role map');
    state.may = false;
    expect(await g.say('yes')).toBe('Only an admin switches the role map on or off. Ask an admin in your organisation, and they can ask me. Nothing has changed.');
    expect(g.switched).toHaveLength(0);
  });

  /*
   * Changed 20 November 2026: whether the message answers the waiting question is read by the model (who-a-message-is-for.ts), no
   * longer by the router's word list, so the pretend model here says "ask". The switch is let go and the message is answered as
   * itself; the separate "I have stopped" line went with the word-list path (stopSettingUpAndAnswer was deleted).
   */
  it('a different question in the middle, read by the model as something else, lets the switch go and is answered', async () => {
    const model = theModel((prompt: string, h: any[]) => (/is waiting on an answer from them/.test(prompt) && /what is on my to-dos/.test(String(h[0].content)) ? { for: 'ask' } : null));
    const g = as('u-grace', 'ADMIN', () => true, model);
    await g.say('switch on equipment');
    const said = await g.say('what is on my to-dos?');
    expect(said).not.toMatch(/Who looks after equipment|could not find that person/);
    expect(g.proposals[0].state).toBe('DROPPED');
    expect(g.switched).toHaveLength(0);
  });

  it('is read from the model\'s reading, and no rule on the words reaches it', () => {
    expect(readTheSwitch('equipment on')).toEqual({ suite: 'equipment', on: true });
    expect(readTheSwitch('onboard off')).toEqual({ suite: 'onboard', on: false });
    /* The 19 December demo run, issue 12: the stock list is a suite of its own. */
    expect(readTheSwitch('stock on')).toEqual({ suite: 'stock', on: true });
    expect(readTheSwitch('a check-in for equipment')).toBeNull();
    expect(readTheSwitch(null)).toBeNull();
    for (const m of ['Switch on equipment', 'add the rota to my to-do list', 'my onboarding', 'what is on my to-dos', 'set up performance reviews']) expect(route(m).lane).not.toBe('switch_a_suite');
  });

  /* D-16-02: Janet's two messages, as she wrote them, and what she reads. */
  it('Janet asks for onboarding in her own words: it is understood, and the job she named for herself is kept, not asked again', async () => {
    const g = as('u-wairimu', 'ADMIN', () => true);
    expect(await g.say('Turn on onboarding. HR sets up pay and papers, and I give out the laptop and phone.')).toBe('To switch on onboarding, I need to know one thing. Who sets up a new person’s pay and papers?');
    expect(g.proposals[0].payload.answers).toEqual({ equipment: 'u-wairimu' });
    /* Changed 23 December 2026 (merge of the recording, a77636978): who does each job is said in a plain sentence (whoDoesIt). */
    expect(await g.say('Kamau Njenga')).toBe('I will switch on onboarding. Kamau Njenga sets up a new person’s pay and papers. Wairimu Kamau gives a new person their laptop and phone. Shall I go ahead?');
    expect(g.switched).toHaveLength(0);
  });

  it('Janet names both people for when someone leaves: it is said back with both, and asked nothing', async () => {
    const g = as('u-kamau', 'ADMIN', () => true);
    expect(await g.say('Switch on when someone leaves. I remove access on the last day and Wairimu works out final pay.')).toBe('I will switch on the process for when someone leaves. Kamau Njenga removes a person’s access on their last day. Wairimu Kamau works out their final pay. Shall I go ahead?');
  });
});

describe('a check-in set up from one sentence (chat is king, step 2), the same offer on every channel', () => {
  const lead = (withSessions: boolean) => {
    const h = askGroundwork({ userId: 'lead-1', role: 'LEAD' });
    const created: any[] = [];
    h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: 'pr1', state: 'PARKED', ...data }; created.push(r); return r; });
    h.prisma.person.findMany = jest.fn(async () => [
      { externalId: 'lead', displayName: 'Grace Achieng', managerExternalId: null, active: true },
      { externalId: 'm', displayName: 'Mercy Wairimu', managerExternalId: 'lead', active: true },
      { externalId: 'k', displayName: 'Kevin Omondi', managerExternalId: 'lead', active: true },
      { externalId: 'x', displayName: 'Nia Chebet', managerExternalId: 'other', active: true },
    ]);
    (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'lead' }, sessions: { value: withSessions ? [{ standing: 'running', label: 'Sales team, Q4', groundId: 'g1' }] : [] } }) };
    const say = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
    const respondOnWhatsApp = async (m: string) => textOf(await h.service.respondOnWhatsApp('org-a', 'p1', m));
    return { say, respondOnWhatsApp, created };
  };

  /* Batch S, S6: the sentence now starts the setup by talking. With the model off, what they want updates on is asked (never guessed), and the
     lead's own people are offered at the next step. Checked: it is read as a check-in, and the setup is what waits for the answer. */
  it('is read as asking for a check-in, for a lead who already has one going, and the setup waits for the answer', async () => {
    expect(route('Get updates from my team on deals, payments and visits').lane).toBe('start_a_check_in');
    const l = lead(true);
    const said = await l.say('Get updates from my team on deals, payments and visits');
    /* Changed 24 November 2026: the set-up is led by the model. With the model off, it says what it still needs, and nobody is taken. */
    expect(said).toBe('To open it, I still need to know what you want updates on, who should be in it and how often they should check in.');
    expect(said).not.toContain('Nia Chebet');
    expect(l.created[0].kind).toBe('check_in_setup');
    /* Changed 2 December 2026: since round 3, group 6 one set-up holds several new check-ins and changes (newOnes, changes); nobody is taken in any. */
    expect((l.created[0].payload.newOnes ?? []).flatMap((n: any) => n.people ?? [])).toEqual([]);
    expect(l.created[0].payload.changes ?? []).toEqual([]);
  });

  it('is the same on WhatsApp: the same people are named and the same yes is waited for', async () => {
    const web = lead(true); const phone = lead(true);
    expect(await phone.respondOnWhatsApp('Get updates from my team on deals, payments and visits')).toBe(await web.say('Get updates from my team on deals, payments and visits'));
  });
});
