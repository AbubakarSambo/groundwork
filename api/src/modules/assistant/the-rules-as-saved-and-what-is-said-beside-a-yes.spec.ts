import { AssistantService } from './assistant.service';

/**
 * 20-day retest 7. D-150: Efua set up leave by talking (24 days) and two minutes later Ask said "Your organisation has not written anything
 * down about that here." and "there are no leave rules in the record here", because Ask read only the Desk. D-145: Mercy's "Yes please send it.
 * By the way Tomas still hasn't paid my December commission" sent the request, and the commission got no word and reached no check-in.
 */
const EFUA = { userId: 'u-efua', organizationId: 'org-mb' };
const SAID = ['Each person has 24 days of annual leave a year.', 'Annual leave needs 7 days of notice.', 'A leave request goes to the head of the person’s team.'];

function aService(over: Record<string, unknown> = {}) {
  const service: any = Object.create(AssistantService.prototype);
  service.logger = { log: () => undefined, warn: () => undefined };
  service.suites = {};
  service.prisma = {
    organizationSuite: { findMany: jest.fn(async () => [{ suite: 'leave' }]) },
    assistantProposal: { update: jest.fn(async () => ({})) },
  };
  Object.assign(service, over);
  return service;
}

describe('Ask reads the rules saved in Groundwork from the suite that owns them (D-150)', () => {
  it('gives the saved leave rules to Ask as they were said back, for an admin, in every organisation', async () => {
    const service = aService();
    service.theSetUpAsStored = jest.fn(async (_r: unknown, suite: string) => (suite === 'leave' ? SAID : []));
    const read = await service.theRulesAsSaved(EFUA.organizationId, EFUA.userId);
    expect(service.theSetUpAsStored).toHaveBeenCalledWith(EFUA, 'leave');
    expect(read).toEqual([{ fileName: 'HOW LEAVE REQUESTS WORK HERE, AS SAVED IN GROUNDWORK', content: SAID.map((l) => `- ${l}`).join('\n') }]);
  });

  it('gives nothing to somebody the suite does not let read the rules, and nothing for a suite that is off', async () => {
    const member = aService();
    member.theSetUpAsStored = jest.fn(async () => { throw new Error('Only an admin can set this up.'); });
    expect(await member.theRulesAsSaved(EFUA.organizationId, 'u-member')).toEqual([]);
    const off = aService();
    off.prisma.organizationSuite.findMany = jest.fn(async () => []);
    off.theSetUpAsStored = jest.fn(async () => SAID);
    expect(await off.theRulesAsSaved(EFUA.organizationId, EFUA.userId)).toEqual([]);
  });

  it('a handbook question with nothing on the Desk is answered from the saved rules, not told nothing is written down', async () => {
    const service = aService({ knowledge: { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } });
    service.keptThatMatches = jest.fn(async () => []);
    service.theRulesAsSaved = jest.fn(async () => [{ fileName: 'HOW LEAVE REQUESTS WORK HERE, AS SAVED IN GROUNDWORK', content: SAID.join('\n') }]);
    service.aQuestionAnsweredFromTheDocuments = jest.fn(async () => ({ lane: 'answer_from_documents', composedBy: 'model', blocks: [{ type: 'text', body: 'Each person gets 24 days of annual leave a year, with 7 days of notice, and the head of their team approves it.' }] }));
    const r = await service.howWeWork(EFUA.organizationId, 'efua', 'leave rules', EFUA.userId, 'What do the leave rules say now, as saved?');
    expect(r.blocks[0].body).toBe('Each person gets 24 days of annual leave a year, with 7 days of notice, and the head of their team approves it.');
    expect(service.aQuestionAnsweredFromTheDocuments).toHaveBeenCalledWith(EFUA.organizationId, 'efua', EFUA.userId, null, 'What do the leave rules say now, as saved?');
  });
});

describe('A yes with something else beside it: both are handled (D-145)', () => {
  const SENT = 'I have sent your request to spend KES 4,000 on printing flyers for the Saturday market stall to Wanjiru. It is not approved until they decide, and nothing is spent until then.';
  const BESIDES = "Tomas still hasn't paid my December commission, he is always so slow with it.";

  it('sends the request on the yes, and hands the commission to the door for her check-in, read once', async () => {
    const extract = jest.fn(async () => ({ for: 'the_check_in', answer: 'Yes please send it.', besides: BESIDES }));
    const service = aService({ engine: { extract }, prompts: { getActive: async () => null } });
    service.resolveParkedSpending = jest.fn(async () => ({ lane: 'ask_to_spend', composedBy: 'rules', blocks: [{ type: 'text', body: SENT }] }));
    /* The yes or no itself is read by its own reader, given only the part that answers. */
    service.theirAnswerToWhatWasAsked = jest.fn(async (_p: unknown, m: string) => (m === 'Yes please send it.' ? 'accept' : 'drop'));
    service.readTheMessage = jest.fn(async () => ({ is: 'note', checkInId: null, stops: false, means: { kind: 'update', about: null, parts: 1 } }));
    service.respondInner = jest.fn(async () => ({ lane: 'an_update', composedBy: 'rules', blocks: [], forTheCheckIn: BESIDES }));
    const parked = { id: 'sp1', kind: 'spend_request', summary: 'You asked to spend KES 4,000 on printing flyers for the Saturday market stall. Shall I send it to Wanjiru to approve?', payload: { amount: 4000, what: 'printing flyers for the Saturday market stall' } };
    const r = await service.resolveParked('org-kodi', 'p-mercy', 'mercy', parked, `Yes please send it. By the way ${BESIDES}`, { userId: 'u-mercy' });
    expect(r.blocks.map((b: any) => b.body)).toEqual([SENT]);
    expect(r.forTheCheckIn).toBe(BESIDES);
    expect(service.resolveParkedSpending).toHaveBeenCalledWith('org-kodi', 'mercy', parked, 'accept');
    expect(service.respondInner).toHaveBeenCalledWith('org-kodi', 'p-mercy', BESIDES, undefined, false, expect.any(Date));
    expect(extract).toHaveBeenCalledTimes(1);
  });

  it('answers the other thing when it is not for the record, after the answer to what waited', async () => {
    const extract = jest.fn(async () => ({ for: 'the_check_in', answer: 'Yes please send it.', besides: 'When is my next check-in?' }));
    const service = aService({ engine: { extract }, prompts: { getActive: async () => null } });
    service.resolveParkedSpending = jest.fn(async () => ({ lane: 'ask_to_spend', composedBy: 'rules', blocks: [{ type: 'text', body: SENT }] }));
    /* The yes or no itself is read by its own reader, given only the part that answers. */
    service.theirAnswerToWhatWasAsked = jest.fn(async (_p: unknown, m: string) => (m === 'Yes please send it.' ? 'accept' : 'drop'));
    service.readTheMessage = jest.fn(async () => ({ is: 'question', checkInId: null, stops: false }));
    service.respondInner = jest.fn(async () => ({ lane: 'when_is_my_next_check_in', composedBy: 'rules', blocks: [{ type: 'text', body: 'Your next check-in is on Thursday 14 January.' }] }));
    const parked = { id: 'sp1', kind: 'spend_request', summary: 'Shall I send it to Wanjiru to approve?', payload: { amount: 4000, what: 'flyers' } };
    const r = await service.resolveParked('org-kodi', 'p-mercy', 'mercy', parked, 'Yes please send it. When is my next check-in?', { userId: 'u-mercy' });
    expect(r.blocks.map((b: any) => b.body)).toEqual([SENT, 'Your next check-in is on Thursday 14 January.']);
    expect(r.forTheCheckIn).toBeUndefined();
  });
});
