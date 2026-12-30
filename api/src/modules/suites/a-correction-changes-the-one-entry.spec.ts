import { aTimeSheetsOrganisation, TODAY } from './a-time-sheets-organisation-for-specs';
import { hoursSaidBack, hoursSent } from './hours-said-in-chat';
import { theDraftAsChecked } from '../assistant/a-request-read-by-the-model';

/*
 * A CORRECTION CHANGES THE ONE ENTRY IT CORRECTS (fix round 25, cause I: D-15-R25-01, D-15-R25-02). Nia logged 2 hours 30 minutes on
 * Lumen Telecom Ghana, then wrote "two hours not two and a half". It was kept as a second entry, so her day read 4 hours 30 minutes, and
 * Lydia's Ask read the same 4.5 hours. Read as Nia reads it before and after her yes, and as the time sheet holds it.
 */
describe('a correction of hours changes the one entry and keeps what it does not mention', () => {
  beforeAll(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }); jest.setSystemTime(TODAY); });
  afterAll(() => jest.useRealTimers());

  it('Nia is asked to change the 2 hours 30 minutes to 2 hours, and her day then holds 2 hours, once', async () => {
    const said = { onDay: '2026-10-05', entries: [{ client: 'Naivas', hours: 2 }], replacesHours: 2.5 };
    expect(hoursSaidBack(said, 'Wairimu')).toBe('Shall I change the 2 hours 30 minutes on Naivas for Monday 5 October to 2 hours and send it to Wairimu to approve?');
    expect(hoursSent(said, 'Wairimu')).toBe('I have changed the 2 hours 30 minutes on Naivas for Monday 5 October to 2 hours and sent it to Wairimu to approve. It is not approved until they decide, and you will see it under your hours.');

    const o = aTimeSheetsOrganisation();
    const onTheDay = () => o.entries.filter((e: any) => e.userId === 'u-aisha' && e.client === 'Naivas' && e.onDay.toISOString().startsWith('2026-10-05'));
    const before = onTheDay().length;
    await o.svc.record('org-baridi', 'u-aisha', [{ client: 'Naivas', onDay: '2026-10-05', hours: 2.5 }]);
    await o.svc.record('org-baridi', 'u-aisha', [{ client: 'Naivas', onDay: '2026-10-05', hours: 2, replacesHours: 2.5 }]);
    expect(onTheDay()).toHaveLength(before + 1);
    expect(onTheDay().map((e: any) => e.minutes)).toContain(120);
    expect(onTheDay().map((e: any) => e.minutes)).not.toContain(150);
  });

  it('with no entry of that time to correct, the hours are kept as given', async () => {
    const o = aTimeSheetsOrganisation();
    const n = o.entries.length;
    await o.svc.record('org-baridi', 'u-aisha', [{ client: 'Naivas', onDay: '2026-10-05', hours: 2, replacesHours: 7 }]);
    expect(o.entries).toHaveLength(n + 1);
  });

  it('the model\'s reading keeps the time a correction replaces only beside the right time', () => {
    expect(theDraftAsChecked({ hours: 2, replacesHours: 2.5 }, TODAY)).toMatchObject({ hours: 2, replacesHours: 2.5 });
    expect(theDraftAsChecked({ replacesHours: 2.5 }, TODAY).replacesHours).toBeUndefined();
  });
});
