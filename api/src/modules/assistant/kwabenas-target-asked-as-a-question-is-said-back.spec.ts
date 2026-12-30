import { AssistantService } from './assistant.service';

/**
 * 20-DAY RUN, DAY 02, RETEST 5 (D-287M), AS KWABENA. "Hello, can you change the D2R Tax hours targets. 120 billable hours by 15 February in
 * total. Selorm 70, Nana Ama 50." by email, and "Targets for D2U Client billing please. ..." on WhatsApp, were each read as a question, so the
 * goal reader never saw them, and he read "I cannot change those targets for you here". The goal reader now reads a question too; only a
 * greeting, thanks and the like are kept from it.
 */
const SAID_BACK = { lane: 'set_an_objective', composedBy: 'rules', blocks: [{ type: 'text', body: 'I have 3 changes to the goals on “D2R Tax hours”. … Is that right?' }] };

function asKwabena() {
  const s: any = Object.create(AssistantService.prototype);
  s.logger = { warn: () => undefined, log: () => undefined, error: () => undefined };
  s.prisma = {
    assistantProposal: { findFirst: jest.fn(async () => null) },
    objectiveDraft: { updateMany: jest.fn(async () => ({ count: 0 })) },
  };
  s.aGoalChangeSaidBack = jest.fn(async () => SAID_BACK);
  s.continueTheDraft = jest.fn(async () => ({ lane: 'other', blocks: [{ type: 'text', body: 'something else answered it' }] }));
  return s;
}

describe('Kwabena: a target change asked as a question is said back', () => {
  it('"can you change the D2R Tax hours targets ..." read as a question reaches the goal reader and is said back', async () => {
    const s = asKwabena();
    const reply = await s.answer('org-m', 'p-kw', 'x-kwabena', 'Hello, can you change the D2R Tax hours targets. 120 billable hours by 15 February in total. Selorm 70, Nana Ama 50. Regards, Kwabena', false, undefined, 'u-kwabena', false, { kind: 'question', about: null, parts: 1 });
    expect(s.aGoalChangeSaidBack).toHaveBeenCalled();
    expect(reply).toBe(SAID_BACK);
  });

  it('a thank-you is never read for a goal change', async () => {
    const s = asKwabena();
    await s.answer('org-m', 'p-kw', 'x-kwabena', 'Thanks a lot.', false, undefined, 'u-kwabena', false, { kind: 'thanks', about: null, parts: 1 });
    expect(s.aGoalChangeSaidBack).not.toHaveBeenCalled();
  });
});
