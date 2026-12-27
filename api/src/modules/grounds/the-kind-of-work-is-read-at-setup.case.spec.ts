import { GroundsService } from './grounds.service';
import { KINDS_OF_WORK, oneOfTheKinds, isASalesKind } from '../board/the-kind-of-work';
import { theClassifierPrompt } from '../entry/which-situation-this-is';
/* Changed 22 November 2026: the kind of work is read by the one reading (which-situation-this-is.ts), so these words are checked in its prompt; THE_KIND_OF_WORK_PROMPT is gone. */
const THE_KIND_OF_WORK_PROMPT = theClassifierPrompt('');


/**
 * THE KIND OF WORK IS READ FROM WHAT THE LEAD SAID AT SETUP, AND THE LEAD HAS THE LAST WORD.
 *
 * Request 76, Hafsah's ruling of 29 September 2026. The model reads the lead's words and the brief;
 * code keeps its answer only when it is exactly one of the eleven kinds. The lead can change it, and
 * a later read never overwrites the lead's choice.
 */
function build(ground: Record<string, any>, answer: any) {
  const updates: any[] = [];
  const prisma: any = {
    ground: {
      findUnique: jest.fn(async () => ground),
      updateMany: jest.fn(async (a: any) => { const by = ground.kindOfWorkSetBy ?? null; if (by !== null && by !== 'read') return { count: 0 }; updates.push(a.data); Object.assign(ground, a.data); return { count: 1 }; }),
      update: jest.fn(async (a: any) => { updates.push(a.data); Object.assign(ground, a.data); return { id: 'g1', ...ground }; }),
    },
    user: { findUnique: jest.fn(async () => ({ role: 'MEMBER', organizationId: 'org1' })) },
  };
  const anthropic: any = { extract: jest.fn(async () => answer) };
  const svc = new GroundsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, anthropic);
  return { svc, updates, anthropic };
}

describe('the kind of work, read at setup (request 76)', () => {
  /* Fifteen since Release 4 added "leadership" and Release 5 "a funded project" and "client delivery" (a type of project, Hafsah, 25 October).
     Sixteen since "an office's open items" (Hafsah, 27 November 2026). */
  it('knows exactly the sixteen kinds (the eleven, "sales team", "leadership", "a funded project", "client delivery" and "an office\'s open items"), and nothing near them', () => {
    expect(KINDS_OF_WORK).toHaveLength(16);
    expect(oneOfTheKinds(" An office's open items ")).toBe("an office's open items");
    expect(oneOfTheKinds(' Sales Team')).toBe('sales team');
    expect(oneOfTheKinds('  Sales Org ')).toBe('sales org');
    expect(oneOfTheKinds('a law firm matter')).toBe('a law firm matter');
    expect(oneOfTheKinds('sales')).toBeNull();
    expect(oneOfTheKinds('none')).toBeNull();
    expect(oneOfTheKinds(42)).toBeNull();
  });

  it('keeps the model\'s answer when it is one of the eleven', async () => {
    const g: any = { label: 'Freezer sales, Q3', brief: 'Our reps sell freezers to butcheries. I want to see which deals are real.', kindOfWorkSetBy: null };
    const { svc, updates, anthropic } = build(g, { kind: 'sales org' });
    await svc.readTheKindOfWork('g1');
    expect(anthropic.extract).toHaveBeenCalledTimes(1);
    expect(String(anthropic.extract.mock.calls[0][0])).toContain('I want to see which deals are real.'); /* Changed 22 November 2026: the one reading carries the words in its prompt. */
    expect(updates).toEqual([{ kindOfWork: 'sales org', kindOfWorkSetBy: 'read' }]);
  });

  /* Changed in fix round 3: an answer that is no kind and no situation is no read, so nothing is written, where it used to write the none the
     check-in already had. A failed read now leaves a kind it holds as it was, instead of wiping it. */
  it('writes nothing when the model answers with anything that is not one of the kinds', async () => {
    const g: any = { label: 'Board meeting prep', brief: 'Getting ready for the board.', kindOfWorkSetBy: null };
    const { svc, updates } = build(g, { kind: 'banking' });
    await svc.readTheKindOfWork('g1');
    expect(updates).toEqual([]);
  });

  it('never reads over a kind the lead chose', async () => {
    const g: any = { label: 'Kasarani Foods v Pwani Mills', brief: 'A supply contract case.', kindOfWork: 'a law firm matter', kindOfWorkSetBy: 'lead' };
    const { svc, updates, anthropic } = build(g, { kind: 'sales org' });
    await svc.readTheKindOfWork('g1');
    expect(anthropic.extract).not.toHaveBeenCalled();
    expect(updates).toEqual([]);
  });

  /* D-03-R4-01: Patrick said yes to "distribution operations" at the set-up; a read after the targets landed wrote no kind over it. A kind
     agreed at the yes is saved as the lead's choice, so the read leaves it. */
  it('never reads over a kind agreed at the yes of a set-up by talking', async () => {
    const g: any = { label: 'R4-03 Masindi vaccine fridges', brief: 'Cold chain fridges at the Masindi clinics.', kindOfWork: 'distribution operations', kindOfWorkSetBy: 'lead' };
    const { svc, updates, anthropic } = build(g, { kind: null, ownBoard: true });
    await svc.readTheKindOfWork('g1');
    expect(anthropic.extract).not.toHaveBeenCalled();
    expect(updates).toEqual([]);
    expect(g.kindOfWork).toBe('distribution operations');
  });

  it('leaves a check-in whose type was agreed as it is, and never moves one it reads as collecting what is owed to another situation', async () => {
    const agreed: any = { label: 'Client invoices', brief: 'The invoices our clients owe us.', scenario: 'COLLECTIONS', kindOfWork: null, kindOfWorkSetBy: null, checkInType: 'invoices or fee notes', checkInTypeConfirmedAt: new Date() };
    const one = build(agreed, { kind: "an office's open items" });
    await one.svc.readTheKindOfWork('g1');
    expect(one.anthropic.extract).not.toHaveBeenCalled();
    const open: any = { label: 'Client invoices', brief: 'The invoices our clients owe us.', scenario: 'COLLECTIONS', kindOfWork: null, kindOfWorkSetBy: null };
    const other = build(open, { scenario: 'COLLECTIONS', confidence: 'high', kind: "an office's open items" });
    await other.svc.readTheKindOfWork('g1');
    expect([...one.updates, ...other.updates]).toEqual([]);
    expect(open.scenario).toBe('COLLECTIONS');
  });

  it('never overwrites a kind the lead chose while the reading was still being worked out', async () => {
    const g: any = { label: 'Freezer sales, Q3', brief: 'Our reps sell freezers.', kindOfWork: null, kindOfWorkSetBy: null };
    const { svc, updates, anthropic } = build(g, { kind: 'sales org' });
    /* The lead (or a script) chooses a kind after the reading began and before it finished. */
    anthropic.extract.mockImplementation(async () => { g.kindOfWork = 'a law firm matter'; g.kindOfWorkSetBy = 'lead'; return { kind: 'sales org' }; });
    await svc.readTheKindOfWork('g1');
    expect(g.kindOfWork).toBe('a law firm matter');
    expect(g.kindOfWorkSetBy).toBe('lead');
    expect(updates).toEqual([]);
  });

  it('leaves a kind a script chose, whatever mark it left', async () => {
    const g: any = { label: 'Q4 launch', brief: 'Launching in Q4.', kindOfWork: 'engineering release', kindOfWorkSetBy: 'script' };
    const { svc, updates, anthropic } = build(g, { kind: 'sales org' });
    await svc.readTheKindOfWork('g1');
    expect(anthropic.extract).not.toHaveBeenCalled();
    expect(updates).toEqual([]);
  });

  it('lets the lead change it and its stage names, and refuses a kind that is not one of the eleven in plain words', async () => {
    const g: any = { initiatorId: 'lead', organizationId: 'org1' };
    const { svc, updates } = build(g, null);
    const set = await svc.setKindOfWork('g1', 'lead', { kind: 'Sales org', stages: ['Called', 'Visited', 'Paid'] });
    expect(set).toMatchObject({ kindOfWork: 'sales org', kindOfWorkSetBy: 'lead', workStages: ['Called', 'Visited', 'Paid'] });
    await expect(svc.setKindOfWork('g1', 'lead', { kind: 'banking' })).rejects.toThrow(
      /* Changed 17 December 2026: one sentence refuses both a kind Groundwork does not know and none (Hafsah, "never give the generic board"). */
      'Choose the kind of work that fits this check-in best, one of these:',
    );
    expect(updates).toHaveLength(1);
  });

  it('refuses somebody who does not run the check-in', async () => {
    const g: any = { initiatorId: 'lead', organizationId: 'org1' };
    const { svc } = build(g, null);
    await expect(svc.setKindOfWork('g1', 'someone-else', { kind: 'sales org' })).rejects.toThrow(
      'Only the person who runs this check-in, or an admin of the organisation, can change how it is set up. Nothing was changed.',
    );
  });
});

/*
 * A SALES TEAM, AND A SALES ORGANISATION OF SEVERAL TEAMS (release plan, Release 1). Drop Access is one lead and three reps: a
 * "sales team". "sales org" stays for an organisation with several sales teams, and keeps working as before.
 */
describe('a sales team is told from a sales organisation', () => {
  it('the read tells the model the difference, and that one team selling is a sales team', () => {
    expect(THE_KIND_OF_WORK_PROMPT).toContain('- "sales team": one team selling to customers, with one lead and the people who sell under them');
    expect(THE_KIND_OF_WORK_PROMPT).toContain('- "sales org": a sales organisation of several sales teams, each with its own lead');
    expect(THE_KIND_OF_WORK_PROMPT).toContain('When the work is selling and nothing says there are several sales teams, it is a "sales team".');
  });

  /* Changed 21 November 2026 (Hafsah): the kind is read from the check-in's purpose and the lead's words, never the people's job titles,
     which read a new hire in the depots and a depot rollout as "distribution operations". */
  it('a sales team is read from the lead\'s words, never the job titles or the situation stored, and kept', async () => {
    const g: any = {
      label: 'Sales team, Q4', brief: 'Kevin, Mercy and Joseph sell our freezers to hotels and shops. I want to see every deal.', kindOfWorkSetBy: null,
      scenario: 'OKR_ALIGNMENT',
      participants: [{ roleAsDescribed: 'Sales rep', user: { jobTitle: 'Sales rep' } }, { roleAsDescribed: null, user: { jobTitle: 'Sales manager' } }],
    };
    const { svc, updates, anthropic } = build(g, { kind: 'sales team' });
    await svc.readTheKindOfWork('g1');
    /* Changed 22 November 2026: the one reading carries the words in its prompt, which itself says "never decide from the job titles";
       what it is given of this check-in is its purpose and the lead's words, never a job title. */
    const told = String(anthropic.extract.mock.calls[0][0]);
    const given = told.slice(told.indexOf('Description: '));
    /* Changed in fix round 5 (D-09-R3-02): the stored situation is never said as what it is for, because it was itself an earlier read; the
       lead's own words are given instead. */
    expect(given).not.toContain('What the check-in is for: ');
    expect(given).toContain('Kevin, Mercy and Joseph sell our freezers to hotels and shops.');
    expect(given).not.toContain('Sales rep');
    expect(told).not.toContain('Sales manager');
    expect(updates).toEqual([{ kindOfWork: 'sales team', kindOfWorkSetBy: 'read' }]);
    expect(isASalesKind(g.kindOfWork)).toBe(true);
  });

  it('a sales organisation of several teams is still read as "sales org", as before', async () => {
    const g: any = { label: 'Group sales, 2027', brief: 'Our Nairobi, Mombasa and Kisumu sales teams, each with its own team lead.', kindOfWorkSetBy: null };
    const { svc, updates } = build(g, { kind: 'sales org' });
    await svc.readTheKindOfWork('g1');
    expect(updates).toEqual([{ kindOfWork: 'sales org', kindOfWorkSetBy: 'read' }]);
  });

  it('an existing check-in read as "sales org" keeps it when its words are read again as a sales team: its row is not rewritten', async () => {
    const g: any = { label: 'Sales, Q3', brief: 'Our reps sell freezers.', kindOfWork: 'sales org', kindOfWorkSetBy: 'read' };
    const { svc, updates } = build(g, { kind: 'sales team' });
    await svc.readTheKindOfWork('g1');
    expect(updates).toEqual([]);
    expect(g.kindOfWork).toBe('sales org');
  });

  it('the lead confirms "sales team" the way a kind of work is confirmed today', async () => {
    const g: any = { initiatorId: 'lead', organizationId: 'org1', kindOfWork: 'sales org', kindOfWorkSetBy: 'read' };
    const { svc } = build(g, null);
    const set = await svc.setKindOfWork('g1', 'lead', { kind: 'sales team' });
    expect(set).toMatchObject({ kindOfWork: 'sales team', kindOfWorkSetBy: 'lead' });
  });
});
