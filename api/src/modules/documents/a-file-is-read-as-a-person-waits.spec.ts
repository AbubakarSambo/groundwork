import { DocumentsService } from './documents.service';
import { thinkingFor } from '../conversation/anthropic.service';
import { THE_MODEL_PROFILES } from '../conversation/the-model-profile';
import { ThinkingLevel } from '@google/genai';

/*
 * A FILE IS READ AS A PERSON WAITS (R12-21). The reply to a file waits for what the file holds. That read had no setting, so the model chose
 * its own thinking and 32,768 tokens of room: a receipt's few lines took 153 seconds in a replay of run 12, and 9 at the low level, saying
 * the same. It is now asked as every read a person waits on is: the low thinking level and 8,192 tokens.
 */
describe('a file is read as a person waits', () => {
  it('what a file holds is asked with the setting for a read a person waits on', async () => {
    const s = Object.create(DocumentsService.prototype) as any;
    s.prisma = {
      ground: { findUnique: async () => ({ initiatorId: 'u-lead', participants: [{ id: 'p-z', userId: 'u-z', email: 'z@x.test', managingOnly: false, user: { firstName: 'Zawadi', lastName: 'Achieng' } }], objectives: [] }) },
      groundDocument: { update: async ({ data }: any) => data },
    };
    const extract = jest.fn(async () => ({ whatItIs: 'It is a cash sale receipt from Mwembe Motors.', called: 'receipt from Mwembe Motors', forOnePerson: [], forEverybody: [], dates: [] }));
    s.anthropic = { extract };
    s.config = { get: () => true };
    s.logger = { log: jest.fn(), warn: jest.fn() };
    const held = await s.whatItHolds('d-receipt', 'g1', 'p-z', 'MWEMBE MOTORS\nCASH SALE / RECEIPT\nAMOUNT: KES 84,000.00', 'garage-receipt.jpg');
    expect(held.whatItIs).toBe('It is a cash sale receipt from Mwembe Motors.');
    expect((extract.mock.calls[0] as any[])[3]).toEqual({ fast: true });
  });

  /* CHANGED (recording 14, F2.8): the room is a read's, 32,768 tokens. What made the receipt slow was the model's own thinking, and the low
     level still sets it; a level cannot be capped by the room, and at 8,192 Ask's answer thought the whole room six times and wrote nothing. */
  it('that setting is the low thinking level, with a read\'s room, on gemini-4-neon', () => {
    const p = THE_MODEL_PROFILES['gemini-4-neon'];
    expect(thinkingFor('gemini-4-neon', p.thinksOnATurn)).toEqual({ thinkingLevel: ThinkingLevel.LOW });
    expect(p.room.aReading).toBe(32768);
  });
});
