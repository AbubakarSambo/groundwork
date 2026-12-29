import { EntryService } from './entry.service';

/**
 * THE SET-UP PANEL SHOWS THE READING THE SAVE USES (recording 24, F5).
 *
 * The DIL lead agreed a check-in "every weekday, Monday to Friday". The panel beside the conversation said "Every week", then "Every day",
 * while the check-in saved was right: the panel took its days from a pattern on the page and a default of its own, and the save took
 * them from the server. And signed out, the panel counted "the Federal liaison officer" and "Tunde" as two people. The reading of the
 * conversation now serves the days it runs on, as the save keeps them, and is told that a role and the person who holds it are one person.
 */
function aService(read: Record<string, unknown>) {
  const anthropic: any = { extract: jest.fn(async () => read) };
  const prisma: any = { user: { findUnique: jest.fn(async () => null) }, ground: { findMany: jest.fn(async () => []) }, groundParticipant: { findMany: jest.fn(async () => []) } };
  const service = new EntryService(anthropic, prisma, {} as any, {} as any, {} as any, {} as any, {} as any, { active: jest.fn(async () => null) } as any);
  (service as any).guardedReplyWithClose = jest.fn(async () => ({ reply: 'Who else should be in it?', closed: false }));
  (service as any).classifyIntent = jest.fn(async () => null);
  (service as any).whatThisLeadAlreadyHas = jest.fn(async () => null);
  return { service, anthropic };
}
const SAID = [{ role: 'user', content: 'A check-in every weekday, Monday to Friday, with the Federal liaison officer, Tunde.' }] as any;

describe('the days it runs on come with the reading', () => {
  it('every weekday is served as Monday to Friday, the days the save keeps', async () => {
    const { service } = aService({ mode: 'something_new', cadence: 'DAILY', workingDays: [1, 2, 3, 4, 5], peopleNamed: ['Tunde'] });
    const out = await service.onboard(SAID, 'TRACK_DELIVERY');
    expect(out.extracted).toMatchObject({ cadence: 'DAILY', workingDays: [1, 2, 3, 4, 5], peopleNamed: ['Tunde'] });
  });

  it('with no days said, the one default every check-in takes, never a page\'s own', async () => {
    const { service } = aService({ mode: 'something_new', cadence: 'WEEKLY' });
    const out = await service.onboard([{ role: 'user', content: 'Weekly, please.' }] as any, 'TRACK_DELIVERY');
    expect((out.extracted as any).workingDays).toEqual([1, 2, 3, 4, 5]);
  });

  it('days she gave are kept as she gave them', async () => {
    const { service } = aService({ mode: 'something_new', cadence: 'DAILY', workingDays: [0, 1, 2, 3, 4] });
    const out = await service.onboard([{ role: 'user', content: 'Daily, Sunday to Thursday.' }] as any, 'TRACK_DELIVERY');
    expect((out.extracted as any).workingDays).toEqual([0, 1, 2, 3, 4]);
  });

  it('the reading is asked for the days, and told that a role and the person holding it are one person', async () => {
    const { service, anthropic } = aService({ mode: 'something_new' });
    await service.onboard(SAID, 'TRACK_DELIVERY');
    const [system, , tool] = anthropic.extract.mock.calls[0];
    expect(system).toMatch(/- workingDays: the days of the week the check-in runs on/);
    expect(system).toMatch(/"every weekday", "Monday to Friday" or "each day" -> DAILY/);
    expect(system).toMatch(/A ROLE AND THE PERSON WHO HOLDS IT ARE ONE PERSON/);
    expect(tool.input_schema.properties.workingDays).toBeDefined();
  });
});
