import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { route } from './the-router-is-deterministic';

/** B-168: the Check-in tab offers "What am I missing?" and "Review my goals", and Ask answered both "I cannot answer that one yet." */
describe('the questions the Check-in tab offers reach a lane', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): "What am I missing?" had the where_am_i_up_to lane, which is gone; it is answered from the
     record on Ask's one road, checked in "what is missing reaches the record" below. */
  it.each([
    ['Review my goals', 'what_am_i_on'],
    ['Review the goals I set at the start of this check-in and tell me where I stand against each one.', 'what_am_i_on'],
  ])('%s', (message, lane) => {
    expect(route(message).lane).toBe(lane);
  });
});

describe('what is missing reaches the record', () => {
  it.each(['What am I missing?', 'What is missing from my record that would make it stronger?'])('%s is answered from the record, never "I cannot answer that one yet"', async (message) => {
    const { askGroundwork, textOf } = require('./request-92-harness');
    const engine = {
      respond: jest.fn(async () => { throw new Error('no composing here'); }),
      extract: jest.fn(async (_s: string, _h: any[], tool: any) => {
        if (isTheCheck(tool)) return NOTHING_FOUND;
        if (tool?.name === 'what_they_mean') return { kind: 'question' };
        if (tool?.name === 'answer_from_the_documents') return { found: true, lead: 'Your record has no proof yet for the Westgate deal.' };
        return null;
      }),
    };
    const h = askGroundwork({ engine, documents: [{ fileName: 'deals.md', content: 'Westgate deal, no proof on file.', isConversation: false }] });
    const r: any = await h.service.respond('org-a', 'p1', message);
    expect(r.lane).toBe('answer_from_documents');
    expect(textOf(r)).toBe('Your record has no proof yet for the Westgate deal.');
  });
});
