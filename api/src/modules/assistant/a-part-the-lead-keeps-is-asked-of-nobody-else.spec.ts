import { AssistantService } from './assistant.service';
import { ConversationService } from '../conversation/conversation.service';
import { ENGINE_RULES } from '../conversation/prompt-library';
import { CHECK_IN_SETUP_PROMPT, CHECK_IN_SETUP_SCHEMA, NOTHING_YET, saidBack, theModelsTurn, theTurnForTheModel, type OnTheRosterForSetUp } from './a-check-in-set-up-by-talking';
import { withoutTheLeadAsSomebodyToInvite } from './the-roster-a-set-up-reads';

/*
 * 20-day run, retest 6, D-08-R1-02. Amani set up "R6-08 Kwale tourism video" with "Baraka is doing the edit and I'm handling the county
 * officials and the approvals myself". Baraka's brief read "how the Kwale county tourism video is going, including the edit and county
 * approvals", so he was asked about the approvals she had kept. What she keeps is read by the model at set-up, said back to her, kept on her
 * own place in the check-in, and given to the check-in's model when it talks with anybody else, so nobody else is asked about it.
 */
const ROSTER: OnTheRosterForSetUp[] = [
  { externalId: 'x-amani', displayName: 'Amani Wekesa', email: 'amani@tanariver.test' },
  { externalId: 'x-baraka', displayName: 'Baraka Otieno', email: 'baraka@tanariver.test' },
];
const MESSAGE = "Set up a check-in for the Kwale county tourism video, call it R6-08 Kwale tourism video. Baraka is doing the edit and I'm handling the county officials and the approvals myself, so both Baraka and I should answer it every Tuesday until 23 February.";
const theModelRead = {
  reply: 'Here it is.', stops: false, somethingElse: false,
  newCheckIns: [{
    name: 'R6-08 Kwale tourism video', updatesOn: 'the Kwale county tourism video', asks: 'how the edit of the Kwale county tourism video is going',
    brief: 'Each Tuesday until 23 February you tell Amani how the edit of the Kwale county tourism video is going.', cadence: 'WEEKLY', day: 'Tuesday',
    people: [{ name: 'Amani', id: 'x-amani' }, { name: 'Baraka', id: 'x-baraka', department: 'the edit' }],
    theirOwnPart: 'the county officials and the approvals',
  }],
};

describe('a part the lead keeps is asked of nobody else (D-08-R1-02)', () => {
  it('the set-up model is asked for her part, and told to leave it out of the brief and of what the others are asked', () => {
    expect(CHECK_IN_SETUP_PROMPT).toContain('A part of the work they said they handle themselves is theirs: the brief and what the others are asked leave it out, so nobody else is asked about it.');
    expect(CHECK_IN_SETUP_PROMPT).toContain('- theirOwnPart: the part of the work they said they handle themselves');
    expect((CHECK_IN_SETUP_SCHEMA.input_schema.properties.newCheckIns.items.properties as any).theirOwnPart).toBeDefined();
  });

  it('Amani reads her part said back, and the next turn of the model still holds it', () => {
    const so = withoutTheLeadAsSomebodyToInvite(theModelsTurn(theModelRead, NOTHING_YET, ROSTER, 'x-amani', MESSAGE)!.so, ROSTER, 'x-amani');
    const n = so.newOnes[0];
    expect(n.theirOwnPart).toBe('the county officials and the approvals');
    const said = saidBack(so);
    expect(said).toContain('You and Baraka each answer. You handle the county officials and the approvals yourself, so nobody else in it is asked about that.');
    expect(said).toContain('"Each Tuesday until 23 February you tell Amani how the edit of the Kwale county tourism video is going."');
    expect(theTurnForTheModel(so, ROSTER, 'x-amani', 'yes')).toContain('the person setting it up handles the county officials and the approvals themselves');
    /* A later turn that does not say it again keeps it. */
    const again = theModelsTurn({ ...theModelRead, newCheckIns: [{ ...theModelRead.newCheckIns[0], theirOwnPart: undefined }] }, so, ROSTER, 'x-amani', 'yes')!.so;
    expect(again.newOnes[0].theirOwnPart).toBe('the county officials and the approvals');
  });

  it('her part is kept on her own place in the check-in when it opens', async () => {
    const so = withoutTheLeadAsSomebodyToInvite(theModelsTurn(theModelRead, NOTHING_YET, ROSTER, 'x-amani', MESSAGE)!.so, ROSTER, 'x-amani');
    const s: any = Object.create(AssistantService.prototype);
    const updateMany = jest.fn(async () => ({ count: 1 }));
    s.prisma = { person: { findMany: jest.fn(async () => []) }, ground: { update: jest.fn(async () => ({})) }, groundParticipant: { updateMany } };
    s.grounds = { create: jest.fn(async () => ({ id: 'g-kwale' })) };
    s.theSituationAndKindSheMeans = jest.fn(async () => null);
    s.inviteToIt = jest.fn(async () => []);
    await s.openANewCheckIn('org', 'u-amani', [{ words: MESSAGE }], { ...so.newOnes[0], kindOfWork: 'client delivery' }).catch(() => undefined);
    expect(updateMany).toHaveBeenCalledWith({ where: { groundId: 'g-kwale', userId: 'u-amani', partyType: 'INITIATOR' }, data: { department: 'the county officials and the approvals' } });
  });

  function theCheckInsModel() {
    const ground = {
      id: 'g-kwale', organizationId: 'org-tana', scenario: 'OKR_ALIGNMENT', moment: 'STARTING', label: 'R6-08 Kwale tourism video', mode: 'SHARED', timelineDays: 30,
      objectives: [], brief: null, startsAt: null, endsAt: null, status: 'ACTIVE', leadRemit: null, cadence: 'WEEKLY',
      initiatorId: 'u-amani', initiator: { firstName: 'Amani', lastName: 'Wekesa' },
    };
    const answers: Record<string, any> = {
      'ground.findUnique': ground, 'ground.findFirst': ground,
      'user.findUnique': { firstName: 'Amani', lastName: 'Wekesa', email: 'amani@tanariver.test' },
      'groundParticipant.findUnique': { department: 'the edit' },
      'groundParticipant.findFirst': { department: 'the county officials and the approvals' },
    };
    const prisma: any = new Proxy({}, { get: (_t, model: string) => new Proxy({}, { get: (_t2, method: string) => async () => answers[`${model}.${String(method)}`] ?? (String(method).endsWith('Many') ? [] : null) }) });
    const s = Object.create(ConversationService.prototype) as any;
    s.prisma = prisma;
    s.prompts = { getActiveContent: async (key: string) => (key === 'system' ? ENGINE_RULES : null) };
    s.logger = { log: () => {}, warn: () => {}, error: () => {}, debug: () => {} };
    s.config = { get: () => undefined };
    s.context = { build: async () => ({ block: '' }) };
    s.knowledge = { covering: async () => [] };
    return s;
  }

  it("Baraka's check-in model is told the approvals are Amani's, and Amani's own is not", async () => {
    const barakas = { id: 'c-baraka-1', groundId: 'g-kwale', participantId: 'p-baraka', sessionNumber: 1, participant: { partyType: 'PARTICIPANT', userId: 'u-baraka', user: { firstName: 'Baraka', lastName: 'Otieno' } } } as any;
    const prompt: string = await theCheckInsModel().composeSystemPrompt(barakas, 'The rough cut is done.');
    expect(prompt).toContain('Amani handles the county officials and the approvals personally, so never ask the person you are talking with about that unless they bring it up.');
    expect(prompt).toContain('They answer for the edit in this check-in.');
    const amanis = { id: 'c-amani-1', groundId: 'g-kwale', participantId: 'p-amani', sessionNumber: 1, participant: { partyType: 'INITIATOR', userId: 'u-amani', user: { firstName: 'Amani', lastName: 'Wekesa' } } } as any;
    const hers: string = await theCheckInsModel().composeSystemPrompt(amanis, 'The county signed.');
    expect(hers).not.toContain('handles the county officials and the approvals personally');
  });
});

/*
 * 20-day run, retest 8, D-08-R8-01. Amani set up "R8-08 Watamu villa website" with "The client pays 310,000 shillings, which I handle with
 * them myself, so don't ask Halima about money." The payment was kept as the team's target, so its card said "So far this has been asked of
 * Halima Said." Who owns a target comes from who said they handle it: the part she handles herself is her own target, on her own place.
 */
describe('a target that is part of what the lead handles herself is hers (D-08-R8-01)', () => {
  const { HOW_A_TARGET_IS_READ, theTargets, keepTheTargetsGiven } = require('./the-targets-given-at-set-up');
  const { aTargetSaid } = require('./a-check-in-set-up-by-talking');

  it('the reader of targets is told a part she handles herself is "mine"', () => {
    expect(HOW_A_TARGET_IS_READ).toContain('"mine" when it is part of what they said they handle themselves');
    expect(CHECK_IN_SETUP_PROMPT).toContain('"mine" when it is part of what they said they handle themselves');
  });

  it('it is kept on her own place, and Halima keeps her own', async () => {
    const targets = theTargets([
      { name: 'Watamu Palms villa website pages live', target: 24, unit: 'pages', whose: 'Halima Said', dueOn: '2027-03-12' },
      { name: 'Client payment', target: 310000, unit: 'shillings', whose: 'mine' },
    ], [{ name: 'Halima Said' }]);
    expect(targets.map((t: any) => t.whose)).toEqual(['Halima Said', 'mine']);
    const createObjective = jest.fn(async () => ({}));
    await keepTheTargetsGiven({ createObjective }, 'g-watamu', 'u-amani', targets, [{ name: 'Halima Said', participantId: 'p-halima' }], undefined, 'p-amani');
    expect((createObjective.mock.calls as any[]).map((c) => [c[2].name, c[2].ownerParticipantId])).toEqual([
      ['Watamu Palms villa website pages live', 'p-halima'],
      ['Client payment', 'p-amani'],
    ]);
    const said = aTargetSaid(targets[1]);
    console.log(`AMANI READS\n${said}`);
    expect(said).toBe('Your own target is Client payment, 310,000 shillings, and nobody else in it is asked about it.');
  });
});
