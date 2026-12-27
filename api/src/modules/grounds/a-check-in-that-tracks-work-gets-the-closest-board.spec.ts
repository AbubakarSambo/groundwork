import { GroundsService, whatACheckInTracks, whatTheOrganisationDoes } from './grounds.service';
import { THE_BOARD_BEING_CHOSEN } from '../board/board.service';
import { theBoardSaidBack } from '../entry/what-setup-knows';
import { theClassifierPrompt, THE_CLASSIFICATION_SCHEMA, whatTheReadingSets } from '../entry/which-situation-this-is';

/**
 * A CHECK-IN THAT TRACKS WORK GETS THE CLOSEST BOARD, NEVER THE GENERIC ONE (Hafsah, 17 December 2026: "the generic board looks like a
 * shit show always and you keep defaulting to it, stop it"). Seven set-ups made by talking on day 2 of the twenty-day run were saved with
 * no kind of work, so each got the generic update board. The words below are theirs, from the bed. The model read of these words, run
 * against Gemini three times, gave: Durban gate, Richards Bay rail, Port Elizabeth rail and Kano bag weights "distribution operations";
 * Audit requests, Payroll filings and Onboarding files "an office's open items"; onboarding Thursdays "engineering release".
 */
const PAYROLL = {
  label: 'D2X2 Payroll filings', scenario: 'TEAM_UPDATES', kindOfWork: null, kindOfWorkSetBy: null,
  brief: 'Each week you update Kwabena on the payroll tax filings and flag anything that needs attention.',
  objectives: [
    { name: 'Monthly PAYE returns submitted to GRA', target: 24, unit: 'monthly PAYE returns', dueOn: new Date('2027-03-31'), ownerParticipantId: null },
    { name: 'SSNIT reconciliation, stamped copy as proof', target: null, unit: null, dueOn: new Date('2027-02-05'), ownerParticipantId: 'p2' },
    { name: 'Monthly PAYE returns submitted to GRA', target: 14, unit: 'PAYE returns', dueOn: null, ownerParticipantId: 'p2' },
  ],
  participants: [{ partyType: 'INITIATOR', organisationGiven: null }, { partyType: 'PARTICIPANT', organisationGiven: null }, { partyType: 'PARTICIPANT', organisationGiven: null }],
};
const PORT_ELIZABETH = {
  label: 'D2X2 Port Elizabeth rail', scenario: 'TEAM_UPDATES', kindOfWork: null, kindOfWorkSetBy: null,
  brief: 'This check-in tracks wagons that missed the Port Elizabeth rail slot each fortnight. Thabo Ndlovu, Sophie Clarke, Hamid Qureshi, and Sipho Dlamini from Transnet Freight Rail.',
  objectives: [],
  participants: [{ partyType: 'INITIATOR', organisationGiven: null }, { partyType: 'PARTICIPANT', organisationGiven: null }, { partyType: 'PARTICIPANT', organisationGiven: null }, { partyType: 'GUEST', organisationGiven: 'Transnet Freight Rail' }],
};

function build(ground: Record<string, any>, answer: any) {
  const updates: any[] = [];
  const prisma: any = {
    ground: {
      findUnique: jest.fn(async () => ground),
      update: jest.fn(async (a: any) => { Object.assign(ground, a.data); return ground; }),
      updateMany: jest.fn(async (a: any) => { updates.push(a.data); Object.assign(ground, a.data); return { count: 1 }; }),
    },
    /* Its targets are read from where each thing stands, beside the check-in (R3). */
    groundObjective: { findMany: jest.fn(async () => ground.objectives ?? []) },
  };
  const anthropic: any = { extract: jest.fn(async () => answer) };
  const svc = new GroundsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, anthropic);
  return { svc, updates, anthropic };
}

describe('a check-in that tracks work gets the closest board by fit', () => {
  /* Changed in fix round 3 (D-08-02, D-09-02, D-12-03): the old wording made a kind compulsory and fell back to what the organisation does, so a
     studio's mood check got client delivery and a break-in distribution operations. The situation's own board is now one of the choices;
     "none", and the generic update board for tracked work, still never are. */
  it('scores every kind and the situation\'s own board against what the check-in tracks, and "none" is never an answer', () => {
    const prompt = theClassifierPrompt('');
    expect(prompt).toContain('The choices are the sixteen kinds of work and "the situation\'s own board". Score every choice against what this check-in tracks, and give the one whose board would show it best.');
    expect(prompt).toContain('A check-in about how people are doing, their workload, their role or their mood tracks people, not the team\'s deliveries or releases.');
    expect(prompt).toContain('- For PULSE_CHECK: how each person is doing and what is slowing them down, said each time');
    expect(prompt).toContain('so it is never the board for work tracked item by item');
    expect(prompt).toContain('Where a kind\'s board already shows what the check-in tracks (its deliverables and milestones, releases and tasks, incidents, deals, tickets, open items), give that kind.');
    expect(prompt).not.toContain('the closest fit is what the organisation does');
    expect(THE_CLASSIFICATION_SCHEMA.input_schema.properties.kind.enum).not.toContain('none');
    expect(THE_CLASSIFICATION_SCHEMA.input_schema.properties.kind.enum).toContain("the situation's own board");
  });

  it('a pulse read as its own board is kept as read with no kind, and is not read again on every open (D-09-02)', async () => {
    const pulse = { ...PORT_ELIZABETH, label: 'S2-09 Studio pulse', scenario: 'SNAPSHOT', brief: 'How is everybody coping with the workload this week?' };
    const { svc, updates } = build(pulse, { scenario: 'SNAPSHOT', confidence: 'high', kind: "the situation's own board", workDescribed: true });
    await svc.readTheKindOfWork('g1');
    expect(updates).toEqual([{ kindOfWork: null, kindOfWorkSetBy: 'read' }]);
    expect(await svc.aKindByFitWhereItHasNone('g1')).toBe(false);
    /* Changed in fix round 5 (D-08-R4-02): before the save nothing is stored but a kind the reading named, so the own board is not said by name. */
    expect(theBoardSaidBack(null, 'SNAPSHOT')).toBe('Groundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.');
  });

  it('a check-in for updates is never given the generic board: a read that names it leaves the board as it was', async () => {
    const kodi = build({ ...PORT_ELIZABETH, kindOfWork: 'engineering release', kindOfWorkSetBy: 'read' }, { scenario: 'TEAM_UPDATES', confidence: 'high', kind: "the situation's own board", workDescribed: true });
    await kodi.svc.readTheKindOfWork('g1');
    expect(kodi.updates).toEqual([]);
    expect(theBoardSaidBack(null, 'TEAM_UPDATES')).toBe('Groundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.');
    /* Changed in fix plan 9, L3: the delivery situations joined the list, as their own board was the generic targets board. */
    expect(theClassifierPrompt('')).toContain('A check-in for NEW_PROJECT or HELP_TEAM_UNDERSTAND or ROLE_HANDOVER or NEW_COFOUNDER or OKR_ALIGNMENT or WORKPLAN_BUDGET or BOARD_STRATEGY or TEAM_UPDATES or COLLECTIONS has no board of its own to give: always give it the closest kind.');
  });

  /* Changed in fix plan 9, L3 (D-03-R9-04, D-12-R3-03, D-19-R6-01): this said owned, dated targets take the OKR situation's own board. That
     board is the generic targets board, so R9-03's latrine blocks, S20's audit and S3-12's kiosks were stored with no kind and drawn as the
     generic board (Hafsah, 27 November 2026: never the generic board for real tracked work). A delivery situation has no own board to give. */
  it('a delivery situation has no own board to give: owned, dated targets take the closest kind, and an old one stored without a kind is read again', async () => {
    const prompt = theClassifierPrompt('');
    expect(prompt).not.toContain('- For NEW_PROJECT');
    expect(prompt).not.toContain('the targets board of OKR_ALIGNMENT');
    expect(prompt).toContain('Targets, items, places or steps followed up one by one are a kind\'s work: give the kind whose board lists them.');
    expect(prompt).toMatch(/A check-in for [A-Z_ ,or]*OKR_ALIGNMENT[A-Z_ ,or]* has no board of its own to give: always give it the closest kind\./);
    const own = build({ ...PAYROLL }, { scenario: 'OKR_ALIGNMENT', confidence: 'high', kind: "the situation's own board", workDescribed: true });
    await own.svc.readTheKindOfWork('g1');
    expect(own.updates).toEqual([]);
    /* R9-03 as stored on the bed: OKR_ALIGNMENT, read, no kind. It is not "chosen", so the board's build reads it for its kind. */
    const latrines = { ...PAYROLL, label: 'R9-03 Kyenjojo school latrines', scenario: 'OKR_ALIGNMENT', kindOfWork: null, kindOfWorkSetBy: 'read' };
    const r9 = build(latrines, { scenario: 'OKR_ALIGNMENT', confidence: 'high', kind: "an office's open items", workDescribed: true });
    expect(await r9.svc.aKindByFitWhereItHasNone('g1')).toBe(false);
    expect(r9.anthropic.extract).toHaveBeenCalled();
    expect(r9.updates).toEqual([{ kindOfWork: "an office's open items", kindOfWorkSetBy: 'read' }]);
  });

  /* Changed in fix round 5 (D-12-R3-03, D-09-R3-01, D-09-R3-02): this said a stored situation is never moved by a later read. The stored situation
     was itself an earlier read, told back to the read as "what the check-in is for", so the read repeated it: a mood check stayed a workplan and a
     question about what slows the team down stayed client delivery. The read now hears the lead's own words only, and a sure reading of them
     with the situation's own board sets the situation. A read that agrees keeps it, and a failed read still leaves the board as it was. */
  it('the read hears the lead\'s words, never the situation stored, and a failed read leaves the board as it was', async () => {
    const shock = build({ ...PORT_ELIZABETH, scenario: 'ACUTE_SHOCK', kindOfWork: 'distribution operations', kindOfWorkSetBy: 'read' }, { scenario: 'ACUTE_SHOCK', confidence: 'high', kind: "the situation's own board", workDescribed: true });
    await shock.svc.readTheKindOfWork('g1');
    expect(shock.updates).toEqual([{ kindOfWork: null, kindOfWorkSetBy: 'read' }]);
    expect(String(shock.anthropic.extract.mock.calls[0][0])).not.toContain('What the check-in is for:');
    const failed = build({ ...PORT_ELIZABETH, kindOfWork: 'distribution operations', kindOfWorkSetBy: 'read' }, null);
    await failed.svc.readTheKindOfWork('g1');
    expect(failed.updates).toEqual([]);
  });

  it('a read that times out is tried again, and the kind lands (D-03-R4-01)', async () => {
    const ground = { ...PORT_ELIZABETH };
    const { svc, updates, anthropic } = build(ground, null);
    anthropic.extract.mockReset();
    anthropic.extract.mockRejectedValueOnce(new Error('timed out')).mockResolvedValueOnce({ scenario: 'TEAM_UPDATES', confidence: 'high', kind: 'distribution operations', workDescribed: true });
    await svc.readTheKindOfWork('g1');
    await new Promise((r) => setImmediate(r));
    expect(anthropic.extract).toHaveBeenCalledTimes(2);
    expect(updates).toEqual([{ kindOfWork: 'distribution operations', kindOfWorkSetBy: 'read' }]);
  });

  it('R4-03 Masindi vaccine fridges is never given the board of a situation the read did not name (retest 6)', async () => {
    /* "Ruth Namubiru is new, add her ... She checks the cold chain fridges at the Masindi clinics", read against Gemini ten times on 19
       December: eight said a new hire, five of them with its own board. Stored as OKR_ALIGNMENT, it was given the OKR targets board, with no
       targets on it, and kept that as chosen, so it was never read again. */
    const fridges = { ...PORT_ELIZABETH, label: 'R4-03 Masindi vaccine fridges', scenario: 'OKR_ALIGNMENT', brief: 'Each Thursday until 25 February you tell Patrick how the cold chain fridges at the Masindi clinics are doing.' };
    const { svc, updates, anthropic } = build(fridges, { scenario: 'NEW_HIRE', confidence: 'high', kind: "the situation's own board", workDescribed: false });
    await svc.readTheKindOfWork('g1');
    expect(updates).toEqual([]);
    /* Still without a board chosen, so the next build reads it again, and a read that names the kind gives it. */
    anthropic.extract.mockResolvedValue({ scenario: 'PULSE_CHECK', confidence: 'high', kind: 'distribution operations', workDescribed: true });
    expect(await svc.aKindByFitWhereItHasNone('g1')).toBe(false);
    expect(updates[0]).toMatchObject({ kindOfWork: 'distribution operations', kindOfWorkSetBy: 'read' });
    /* An unsure read's "own board" is not the stored situation's either. */
    const unsure = build({ ...fridges, kindOfWork: null, kindOfWorkSetBy: null }, { scenario: 'PULSE_CHECK', confidence: 'low', kind: "the situation's own board", workDescribed: true });
    await unsure.svc.readTheKindOfWork('g1');
    expect(unsure.updates).toEqual([]);
  });

  it('R09 Studio mood, stored as a workplan, is the pulse its lead described (D-09-R3-02)', async () => {
    const mood = { ...PORT_ELIZABETH, label: 'R09 Studio mood', scenario: 'WORKPLAN_BUDGET', kindOfWork: null, kindOfWorkSetBy: 'read', brief: 'Every two weeks you give Jabari a quick read on how you are feeling about workload. It is a light pulse, nothing heavy.' };
    const { svc, updates } = build(mood, { scenario: 'PULSE_CHECK', confidence: 'high', kind: "the situation's own board", workDescribed: false });
    await svc.readTheKindOfWork('g1');
    expect(updates).toEqual([{ kindOfWork: null, kindOfWorkSetBy: 'read', scenario: 'PULSE_CHECK' }]);
  });

  it('S3-09 Thursday check-in, on what slows the team down, leaves client delivery for the board of what each person says (D-09-R3-01)', async () => {
    const thursday = { ...PORT_ELIZABETH, label: 'S3-09 Thursday check-in', scenario: 'TEAM_UPDATES', kindOfWork: 'client delivery', kindOfWorkSetBy: 'read', brief: 'Each Thursday you tell Amani what is slowing the team down.' };
    const { svc, updates } = build(thursday, { scenario: 'PULSE_CHECK', confidence: 'high', kind: "the situation's own board", workDescribed: false });
    await svc.readTheKindOfWork('g1');
    expect(updates).toEqual([{ kindOfWork: null, kindOfWorkSetBy: 'read', scenario: 'PULSE_CHECK' }]);
  });

  it('gives the read the targets, their owners and days, and where the people come from, never a job title', () => {
    expect(whatACheckInTracks(PAYROLL as any)).toBe(
      'What it tracks:\n- Monthly PAYE returns submitted to GRA (24 monthly PAYE returns), due 2027-03-31\n- SSNIT reconciliation, stamped copy as proof, owned by one person, due 2027-02-05\n- Monthly PAYE returns submitted to GRA (14 PAYE returns), owned by one person\n\nWho is in it: 3 people.',
    );
    expect(whatACheckInTracks(PORT_ELIZABETH as any)).toBe('Who is in it: 4 people, with people from Transnet Freight Rail.');
  });

  it('Payroll filings gets the closest kind, read from its targets', async () => {
    const { svc, updates, anthropic } = build({ ...PAYROLL }, { scenario: 'TEAM_UPDATES', confidence: 'high', kind: "an office's open items", workDescribed: true });
    await svc.readTheKindOfWork('g1');
    expect(anthropic.extract.mock.calls[0][0]).toContain('Monthly PAYE returns submitted to GRA (24 monthly PAYE returns)');
    expect(updates).toEqual([{ kindOfWork: "an office's open items", kindOfWorkSetBy: 'read' }]);
  });

  it('a pure "ask one question" check-in with no targets gets a fitting kind: Port Elizabeth rail', async () => {
    const { svc, updates, anthropic } = build({ ...PORT_ELIZABETH }, { scenario: 'TEAM_UPDATES', confidence: 'high', kind: 'distribution operations', workDescribed: true });
    await svc.readTheKindOfWork('g1');
    expect(String(anthropic.extract.mock.calls[0][0])).toContain('wagons that missed the Port Elizabeth rail slot');
    expect(updates).toEqual([{ kindOfWork: 'distribution operations', kindOfWorkSetBy: 'read' }]);
  });

  it('a new hire keeps its own board: it is not read for a kind', async () => {
    const { anthropic, svc, updates } = build({ ...PAYROLL, scenario: 'NEW_HIRE' }, { kind: 'engineering release' });
    await svc.readTheKindOfWork('g1');
    expect(anthropic.extract).not.toHaveBeenCalled();
    expect(updates).toEqual([]);
  });

  it('a person can change the kind, never take it off', async () => {
    const { svc } = build({ ...PAYROLL, kindOfWork: 'engineering release', kindOfWorkSetBy: 'lead' }, {});
    (svc as any).aSettingOnlyTheLeadMayChange = async () => undefined;
    await expect(svc.setKindOfWork('g1', 'u1', { kind: null })).rejects.toThrow('Choose the kind of work that fits this check-in best, one of these:');
  });

  describe('before the board is built', () => {
    it('reads a check-in with no kind', async () => {
      const { svc, anthropic } = build({ ...PORT_ELIZABETH }, { kind: 'distribution operations' });
      await svc.aKindByFitWhereItHasNone('g1');
      expect(anthropic.extract).toHaveBeenCalledTimes(1);
    });
    it('reads a "none" a person chose before as not read yet', async () => {
      const { svc, updates } = build({ ...PAYROLL, kindOfWorkSetBy: 'lead' }, { kind: "an office's open items" });
      await svc.aKindByFitWhereItHasNone('g1');
      expect(updates).toEqual([{ kindOfWork: "an office's open items", kindOfWorkSetBy: 'read' }]);
    });
    it('one whose type was agreed at set-up has its board from that: it is never read for one, and never said to be still being chosen', async () => {
      const { svc, anthropic } = build({ ...PORT_ELIZABETH, scenario: 'COLLECTIONS', checkInType: 'invoices or fee notes', checkInTypeConfirmedAt: new Date('2027-09-30') }, { kind: 'distribution operations' });
      expect(await svc.aKindByFitWhereItHasNone('g1')).toBe(false);
      await svc.readTheKindOfWork('g1');
      expect(anthropic.extract).not.toHaveBeenCalled();
    });
    it('never reads over a kind it already has', async () => {
      const { svc, anthropic } = build({ ...PAYROLL, kindOfWork: 'engineering release', kindOfWorkSetBy: 'lead' }, { kind: "an office's open items" });
      await svc.aKindByFitWhereItHasNone('g1');
      expect(anthropic.extract).not.toHaveBeenCalled();
    });
  });
});

describe('at the door, a kind is kept only where work is described and the situation has no board of its own', () => {
  it('a vague worry names no kind yet, so the conversation asks', () => {
    expect(whatTheReadingSets({ scenario: null, confidence: 'low', kind: 'leadership', workDescribed: false })).toEqual({ scenario: null, confidence: 'low' });
  });
  it('a new hire keeps NEW_HIRE, whatever kind was read', () => {
    expect(whatTheReadingSets({ scenario: 'NEW_HIRE' as any, confidence: 'high', kind: 'engineering release' })).toEqual({ scenario: 'NEW_HIRE', confidence: 'high' });
  });
});

describe('when the kind is still not read, and what the read is told about the organisation', () => {
  it('says the board is still being chosen when the read gives nothing, so the board is never the generic one', async () => {
    const ground: any = { ...PORT_ELIZABETH };
    const prisma: any = { ground: { findUnique: jest.fn(async () => ground), updateMany: jest.fn(async () => ({ count: 1 })) } };
    const svc = new GroundsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, { extract: jest.fn(async () => { throw new Error('the model is down'); }) } as any);
    expect(await svc.aKindByFitWhereItHasNone('g1')).toBe(true);
    expect(THE_BOARD_BEING_CHOSEN).toBe('Groundwork is choosing the board that fits this check-in. It will be here in a moment.');
  });

  it('a new hire is never "being chosen": it has its own board', async () => {
    const ground: any = { ...PAYROLL, scenario: 'NEW_HIRE' };
    const prisma: any = { ground: { findUnique: jest.fn(async () => ground) } };
    const svc = new GroundsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, { extract: jest.fn() } as any);
    expect(await svc.aKindByFitWhereItHasNone('g1')).toBe(false);
  });

  it('a four-person weekly question in a logistics organisation is read with what the organisation does, never its people\'s names', async () => {
    const prisma: any = {
      organization: { findUnique: jest.fn(async () => ({ name: 'Baraka Logistics Group' })) },
      ground: { findMany: jest.fn(async () => [{ kindOfWork: 'distribution operations' }, { kindOfWork: 'distribution operations' }, { kindOfWork: 'none' }]) },
      person: { findMany: jest.fn(async () => [{ title: 'Freight planner' }, { title: 'Freight planner' }, { title: 'Driver coordinator' }]) },
    };
    /* Never the kinds its other check-ins were read as (D-02-R1-03, D-12-03): the read copied them, so one wrong kind spread to every new check-in. */
    expect(await whatTheOrganisationDoes(prisma, 'org1')).toBe(
      'The organisation: Baraka Logistics Group.\nThe jobs on its people list, with how many hold each: Freight planner (2), Driver coordinator (1).',
    );
    expect(prisma.ground.findMany).not.toHaveBeenCalled();
  });

  it('every say-back names the board in one sentence, and the lead can change it', () => {
    expect(theBoardSaidBack('distribution operations')).toBe('It gets the board for distribution operations, because that fits what it tracks. You can change it on the People page.');
    /* D-364M (retest 9, mails 335 and 346): a kind said with its article reads whole. */
    expect(theBoardSaidBack("an office's open items")).toBe("It gets the board for an office's open items, because that fits what it tracks. You can change it on the People page.");
    expect(theBoardSaidBack(null)).toBe('Groundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.');
    expect(theBoardSaidBack(null, 'NEW_HIRE')).toBe('');
  });
});

/*
 * FIX PLAN 10, M5 (days 12 and 19, retest 10). S3-12, four Chemka kiosks handed over to a community water committee, was given "a government
 * programme" (counties and their projects, all empty), and S3-19, a year-end audit, "a law firm matter" (deadlines and parties, no matter).
 * The read now has each board's own lists and the check-in's record, and scores what each board would list from them.
 */
describe('each board is scored by what it would list from this check-in (M5)', () => {
  it('the read is told what each kind\'s board lists, from the lists the boards are drawn from', () => {
    const prompt = theClassifierPrompt('');
    expect(prompt).toContain('- "a government programme": counties and their projects; and what each level of the programme understood, the counties one by one, and the visits from the visit log set against the aim.');
    expect(prompt).toContain('- "a law firm matter": deadlines; the parties; and where the matter stands, what you need to decide, and the fees from the invoices check-in.');
    expect(prompt).toContain('- "client delivery": milestones; money in and out, by month; stakeholders.');
    expect(prompt).toContain('A board whose lists this check-in would leave empty, or fill with things it does not track, does not fit, however many words its description shares with the lead\'s.');
  });

  it('S3-12: the read is given the kiosks, the bank account and the training its record follows', async () => {
    const ground = { label: 'S3-12 Chemka kiosk handover', scenario: 'PULSE_CHECK', kindOfWork: 'a government programme', kindOfWorkSetBy: 'read', organizationId: 'o', brief: 'Each Thursday you tell Lilian about handing the four Chemka water kiosks over to the community water committee.', objectives: [], participants: [] };
    const classified = { scenario: 'PULSE_CHECK', confidence: 'high', kind: "an office's open items", workDescribed: true };
    const { svc, anthropic } = build(ground, classified);
    /* Changed for Q5b: the items are read first for what each is (board/what-each-item-is.ts), then the board. */
    anthropic.extract.mockImplementation(async (system: string) => (system.includes('Say what each item itself is') ? { items: [] } : classified));
    (svc as any).prisma.workItem = { findMany: jest.fn(async () => [{ id: 'w1', name: 'Chemka 1', stage: 'Done' }, { id: 'w2', name: 'Chemka 2', stage: 'In progress' }, { id: 'w3', name: 'bank account', stage: 'Waiting on someone else' }, { id: 'w4', name: 'Training', stage: 'Done' }]) };
    await svc.whatTheReadOfItsBoardSets('g-s312').catch(() => null);
    const prompt = String(anthropic.extract.mock.calls.map((c: any[]) => c[0]).find((p: string) => p.includes('What its record follows')) ?? '');
    expect(prompt).toContain('What its record follows one by one so far:\n- Chemka 1, Done\n- Chemka 2, In progress\n- bank account, Waiting on someone else\n- Training, Done');
  });
});
