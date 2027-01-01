import { asTheChatHoldsIt, howItEnded, type AChat, type AReading } from './asked';

/** WHAT THE COUNT OF QUESTIONS TAKES FROM ITS READER (asked.ts). The chat is invented. */
const turns = [
  { from: 'GROUNDWORK', text: 'Where does the permit stand?' }, { from: 'ADA NWOSU', text: 'The agency has not answered.' },
  { from: 'GROUNDWORK', text: 'What have you tried?' }, { from: 'ADA NWOSU', text: 'I am done.' },
];
const no = { is: 'neither' as const, at: 0 };
const reading = (over: Partial<AReading>): AReading => ({ items: [], proof_for_nothing: [], repeats: [], they_ended_at: 0, questions: [], ...over });

it('an answer the reader gives to the wrong person, or to no message, is left out and counted', () => {
  const item = { item: 'the permit', state: 'waiting' as const, at: 2, who_has_it: { is: 'said' as const, at: 2 }, what_was_tried: { is: 'asked' as const, at: 3 }, next_step: { is: 'said' as const, at: 3 }, by_when: { is: 'asked' as const, at: 9 }, proof: no };
  const { reading: held, unfounded } = asTheChatHoldsIt(turns, reading({ items: [item, { ...item, at: 1 }], repeats: [{ first: 3, again: 1 }], proof_for_nothing: [4], they_ended_at: 3 }));
  expect(held.items).toEqual([{ ...item, next_step: no, by_when: no }]);
  expect(held).toMatchObject({ repeats: [], proof_for_nothing: [], they_ended_at: 0 });
  expect(unfounded).toBe(6);
});

it('how a chat ended comes from whether it closed, whether they said they were done, and the limit', () => {
  const chat = (closed: boolean, limit: number, more: AChat['turns'] = []): AChat => ({ where: '', scenario: '', closed, limit, turns: [...turns, ...more] });
  expect(howItEnded(chat(true, 9), 4)).toBe('they were done');
  expect(howItEnded(chat(true, 9), 0)).toBe('before they were done');
  expect(howItEnded(chat(false, 2), 0)).toBe('at the limit');
  expect(howItEnded(chat(false, 2), 4)).toBe('done, and it did not close');
  expect(howItEnded(chat(false, 9, [{ from: 'ERROR', text: '500' }]), 0)).toBe('stopped by a fault');
});
