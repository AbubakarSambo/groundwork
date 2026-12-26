/**
 * THE RHYTHM SHE CORRECTED IS THE ONE SAVED (20-day run, day 01, D-039, a release blocker).
 *
 * Lerato set up a check-in on a clay supply agreement and said "It is one time only, before we sign on Friday. The delivery every two
 * weeks is part of the agreement, not how often we check in." The check-in was saved every two weeks. Two word patterns read rhythm
 * as well as the setup reading: one on the page, which read "every two weeks" anywhere, and one here, which beat the reading whenever
 * it found a rhythm beside "check in". The page's is gone; this one now fills the rhythm only when the reading heard none, so the
 * reading, which understands a correction, is what reaches the card and the save.
 */
import { EntryService } from './entry.service';

describe('the rhythm the setup reading heard is the one the card gets', () => {
  const world = (extracted: any) => {
    const prisma: any = {
      platformSetting: { findUnique: jest.fn(async () => null) },
      user: { findUnique: jest.fn(async () => ({ firstName: 'Lerato', lastName: 'Dube', jobTitle: null })) },
      ground: { findMany: jest.fn(async () => []) },
    };
    const anthropic: any = { extract: jest.fn(async () => extracted), respond: jest.fn(async () => 'Thank you.') };
    const prompts: any = { getActive: jest.fn(async () => { throw new Error('none'); }) };
    const service = new EntryService(anthropic, prisma, {} as any, {} as any, {} as any, {} as any, {} as any, prompts);
    (service as any).guardedReply = jest.fn(async () => 'Thank you.');
    return { service, anthropic };
  };
  const turns = (...said: string[]) => said.map((content) => ({ role: 'user' as const, content }));
  const run = async (extracted: any, ...said: string[]) =>
    ((await world(extracted).service.onboard(turns(...said) as any, undefined, undefined, undefined, undefined, { userId: 'u-l', organizationId: 'o1' })) as any).extracted;

  it('Lerato\'s "one time only" stays one time', async () => {
    const out = await run({ mode: 'something_new', cadence: 'ONE_TIME' },
      'We are about to sign a clay supply agreement with Mlima Clay Ltd. Before signing I want each side to say what they think the terms mean: price per tonne, delivery every two weeks, and who pays if a batch is bad.',
      'Yes. It is one time only, before we sign on Friday. The delivery every two weeks is part of the agreement, not how often we check in.');
    expect(out.cadence).toBe('ONE_TIME');
  });

  it('a correction away from a rhythm said beside "check-ins" is kept, for every rhythm', async () => {
    for (const cadence of ['ONE_TIME', 'DAILY', 'WEEKLY', 'FORTNIGHTLY', 'MONTHLY']) {
      const out = await run({ mode: 'recurring', cadence }, 'Monthly check-ins for the sales team.', `Actually, change that. ${cadence}.`);
      expect({ cadence, saved: out.cadence }).toEqual({ cadence, saved: cadence });
    }
  });

  it('when the reading heard no rhythm, the one she said beside "check-ins" still fills it', async () => {
    const out = await run({ mode: 'recurring' }, 'I want us to check in weekly for twelve weeks.');
    expect(out.cadence).toBe('WEEKLY');
    expect(out.timelineDays).toBe(84);
  });

  it('the reading is told that a rhythm in the terms is not the check-in\'s, and that "one time only" is one time', async () => {
    const { service, anthropic } = world({ mode: 'something_new' });
    await service.onboard(turns('One time only.') as any, undefined, undefined, undefined, undefined, { userId: 'u-l', organizationId: 'o1' });
    const told = String(anthropic.extract.mock.calls[0][0]);
    expect(told).toContain('"one time only"');
    expect(told).toContain('"delivery every two weeks" in an agreement');
  });
});
