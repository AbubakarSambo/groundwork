import { aTimeSheetsOrganisation, TODAY } from './a-time-sheets-organisation-for-specs';
import { whatWaitsForYouToDecide } from './what-waits-for-you-to-decide';
import { readHours } from './hours-said-in-chat';

/*
 * HOURS ARE SAID AS THEY STAND, FROM THE ONE STORED OWNER (20-day run, retest 1 of day 15: D-15-R1-02, D-15-02, D-15-09, D-15-07,
 * D-15-03, D-15-R1-01). Read as each person reads it: the approver's waiting list, the person's own weeks, what Ask reads about hours,
 * the say-back before the yes, and the hours as people say them.
 */
describe('hours said as they stand, as each reader reads them', () => {
  beforeAll(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }); jest.setSystemTime(TODAY); });
  afterAll(() => jest.useRealTimers());

  /* The 27 December Busara recording: Rafiki was told of 36 hours in one week, and "Approve." found two requests, of 21 and 15 hours. */
  it('hours kept in two weeks are told to Wairimu as the two requests they are, each with its own week and hours', async () => {
    const o = aTimeSheetsOrganisation();
    const waiting = jest.fn(async (..._a: any[]) => undefined);
    (o.svc as any).told = { waiting, approversOf: async () => ['u-wairimu'], firstNameOf: async () => 'Aisha' };
    await o.svc.record('org-baridi', 'u-aisha', [{ client: 'Lakeside', onDay: '2026-10-02', hours: 2 }, { client: 'Lakeside', onDay: '2026-10-05', hours: 3 }]);
    expect(waiting.mock.calls.map((c) => [c[2].ref, c[2].what])).toEqual([
      ['u-aisha|2026-09-28', expect.stringContaining('2 hours')], ['u-aisha|2026-10-05', expect.stringContaining('3 hours')],
    ]);
  });

  it('Wairimu reads that only the 2 hours added after her approval wait; Aisha reads the 8 approved hours as approved', async () => {
    const o = aTimeSheetsOrganisation();
    /* Last week's 8 hours were approved on 2 October; Aisha adds 2 more to that week now. */
    await o.svc.record('org-baridi', 'u-aisha', [{ client: 'Lakeside', onDay: '2026-10-02', hours: 2 }]);
    const waiting = await whatWaitsForYouToDecide(o.as('u-wairimu'), { timeSheets: o.svc });
    const last = waiting.find((w) => w.kind === 'hours' && w.ref.endsWith('2026-09-28'));
    expect(last?.what).toBe('approval of 2 hours for the week of Monday 28 September, added after 8 hours of that week were approved');
    expect(last?.thing).toBe('the 2 hours Aisha sent for the week of Monday 28 September, added after 8 hours of that week were approved');
    const mine = await o.svc.mine(o.as('u-aisha'), TODAY);
    expect(mine.weeks.find((w) => w.weekOf === '2026-09-28')?.where).toBe('8 hours of your hours for the week of Monday 28 September are approved. The 2 hours you added after that are waiting for Wairimu.');
  });

  it('Ask reads the rules Aisha works under: who reopens a locked week, what is billable, and how many of her hours are', async () => {
    const o = aTimeSheetsOrganisation({ rules: { weekLocksOn: 'monday', mostHoursADay: 12, billable: { clients: { Internal: false } } } });
    const read = (await o.svc.whatAskReads(o.as('u-aisha'), TODAY)) ?? '';
    expect(read).toContain('A week locks on Monday. An admin or whoever looks after finance can reopen it.');
    /* D-15-R4-02: who can, by name, and that she is not one of them. */
    expect(read).toContain('You cannot reopen a locked week yourself. Grace Achieng or Omar Said can reopen it for you.');
    expect(read).toContain('No more than 12 hours a day on any project without approval.');
    expect(read).toContain('Hours on Internal are not billable.');
    expect(read).toContain('You have recorded 31 hours this week. 23 hours of them are billable.');
    /* Never who else keeps a time sheet. */
    expect(read).not.toMatch(/keep a time sheet|keeps a time sheet/);
    expect(await o.svc.whatAskReads(o.as('u-tomas'), TODAY)).toBeNull();
  });

  /* D-15-R4-02: Lydia, a lead and an approver, asked whether she could reopen Kofi's week herself, and read the rule in general with nobody
     named. Ask reads whether the asker is one of the people who can, and names them when not. */
  it('a lead who approves hours reads that she cannot reopen a locked week, and who can; whoever looks after finance reads that they can', async () => {
    const o = aTimeSheetsOrganisation({ rules: { weekLocksOn: 'monday' } });
    expect(await o.svc.whatAskReads(o.as('u-wairimu'), TODAY) ?? '').toContain('You cannot reopen a locked week yourself. Grace Achieng or Omar Said can reopen it for you.');
    expect(await o.svc.whatAskReads(o.as('u-omar'), TODAY) ?? '').toContain('You can reopen a locked week yourself.');
  });

  it('says the day limit and the day total before the yes, not only after', async () => {
    const o = aTimeSheetsOrganisation({ rules: { mostHoursADay: 12 } });
    expect(await o.svc.saidBeforeTheYes('org-baridi', 'u-aisha', { onDay: '2026-10-05', entries: [{ client: 'Naivas', hours: 6 }] }))
      .toEqual(['14 hours on Naivas on 5 October is more than 12 hours, so it needs approval.']);
    expect(o.entries.filter((e: any) => e.userId === 'u-aisha' && e.client === 'Naivas' && e.onDay.toISOString().startsWith('2026-10-05'))).toHaveLength(1);
  });

  it('reads the client the message names, wherever it is, by its whole name or its own first word', () => {
    const C = ['Volta Cement Ltd', 'Lumen Telecom Ghana', 'Ashanti Cocoa Exporters', 'Coastal Fisheries'];
    const T = new Date('2027-01-14T10:00:00Z');
    const said = (m: string) => { const r = readHours(m, C, T); return r.kind === 'ok' ? r.said : r; };
    expect(said('log 1 hour 45 minutes today on Ashanti Cocoa')).toEqual({ onDay: '2027-01-14', entries: [{ client: 'Ashanti Cocoa Exporters', hours: 1.75 }] });
    /* The question about the client, answered: the hours said again with the answer. */
    expect(said('log 1 hour 45 minutes today\nAshanti Cocoa Exporters')).toEqual({ onDay: '2027-01-14', entries: [{ client: 'Ashanti Cocoa Exporters', hours: 1.75 }] });
    expect(said('Log three hours for the Volta project yesterday')).toEqual({ onDay: '2027-01-13', entries: [{ client: 'Volta Cement Ltd', hours: 3 }] });
    expect(said('did 1h07 on lumen restructuring today')).toEqual({ onDay: '2027-01-14', entries: [{ client: 'Lumen Telecom Ghana', hours: 1 + 7 / 60 }] });
    expect(said('I spent 3 hours 12 January on Volta')).toEqual({ onDay: '2027-01-12', entries: [{ client: 'Volta Cement Ltd', hours: 3 }] });
    /* Nothing named, or a name not on the list, is still asked. */
    expect(readHours('I spent 2 hours today', C, T).kind).toBe('ask');
    /* Changed 18 December 2026 (D-15-R2-01): a name not on the list is not echoed back as if it were a client; it always asks. */
    expect(readHours('I spent 2 hours on Atlas today', C, T)).toEqual({ kind: 'ask', say: 'Which project or client was 2 hours on? Tell me which one and I will ask again. The ones I have are Volta Cement Ltd, Lumen Telecom Ghana, Ashanti Cocoa Exporters and Coastal Fisheries.' });
  });
});

describe('"for me" is not a client (D-15-R2-01)', () => {
  it('asks which project, and never says "me" as a client', () => {
    const said = readHours('I worked 3 hours for me today', ['Volta Cement Ltd', 'Ashanti Cocoa Exporters'], new Date('2026-10-05T09:00:00Z')) as any;
    expect(said).toEqual({ kind: 'ask', say: 'Which project or client was 3 hours on? Tell me which one and I will ask again. The ones I have are Volta Cement Ltd and Ashanti Cocoa Exporters.' });
  });
});
