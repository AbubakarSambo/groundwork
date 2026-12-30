import { readTheTargetsSheGaveAtSetUp } from './what-the-lead-said-at-set-up';

/*
 * THE SET-UP IS ASSESSED AFTER ITS TARGETS ARE STORED (day 02 retest 4, D2X). The set-up report was written at 13:33 and its targets stored at
 * 13:34, so Today asked the lead who holds targets that already had owners. The assessment now starts only once the targets have landed.
 */
describe('a set-up made by talking', () => {
  it('is assessed only after the targets she gave are stored', async () => {
    const order: string[] = [];
    const prisma = {
      ground: { findUnique: jest.fn(async () => ({ initiatorId: 'u-kevin' })) },
      groundParticipant: { findFirst: jest.fn(async () => ({ id: 'p-kevin' })) },
      checkIn: { findFirst: jest.fn(async () => ({ id: 'c-1', sessionNumber: 1 })) },
    };
    const conversation = {
      extractExpectations: jest.fn(async () => { await new Promise((r) => setTimeout(r, 20)); order.push('targets stored'); }),
      assessAndThenRead: jest.fn(async () => { order.push('set-up assessed'); }),
    };
    const landed = await readTheTargetsSheGaveAtSetUp({ prisma, conversation, logger: { warn: () => undefined } }, 'g-1', {
      words: ['Aisha 6 search screens and Faith 4 by 12 March.'], asked: [], given: [],
    } as any);
    expect(landed).toBe(true);
    expect(order).toEqual(['targets stored', 'set-up assessed']);
  });
});
