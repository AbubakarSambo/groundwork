import { howOftenAndWhen, theModelsTurn, saidBack, theTimeSheAskedFor } from './a-check-in-set-up-by-talking';

/**
 * A TIME OF DAY THAT CANNOT BE KEPT IS SAID AT THE FIRST SAY-BACK, IN THE ORGANISATION'S TIME ZONE (20-day run day 02, D-233). Sipho's
 * "every weekday at 7:30 in the morning Joburg time" was said back "from 8 in the morning" with no word, and his "7:30 not 8" was taken as
 * about two check-ins he runs while the new one waited.
 */
describe('Sipho’s 7:30', () => {
  const nothing = { newOnes: [], changes: [], asked: 'talking', said: [] } as any;
  const n = { name: 'D2S Journals check', updatesOn: 'the journals', people: [{ name: 'Riaan', email: 'riaan@x.test' }], cadence: 'DAILY', timeAsked: '7:30 in the morning, Johannesburg time' } as any;

  /* A check-in opens at a time of its own now (Ground.opensAt; the 19 December demo recording, F1.2), so the time she asked for is kept and said back
     as kept. Was "a check-in cannot open at a time of its own yet". */
  it('is said back as the time it will open, in the time zone', () => {
    expect(theTimeSheAskedFor({ ...n, opensAt: '07:30', zone: 'Africa/Johannesburg' })).toBe('It will open at 7:30 in the morning, Johannesburg time, as you asked.');
    expect(saidBack({ ...nothing, newOnes: [{ ...n, opensAt: '07:30', zone: 'Africa/Johannesburg' }] })).toContain('It will open at 7:30 in the morning, Johannesburg time, as you asked.');
  });

  it('a time that cannot be read as one is asked about plainly, with the hour it opens otherwise', () => {
    expect(theTimeSheAskedFor({ ...n, zone: 'Africa/Johannesburg' })).toBe('You asked for 7:30 in the morning, Johannesburg time, and I could not tell what time that is. Tell me the hour, for example 7:30 in the morning, or it opens at 8 in the morning, Johannesburg time.');
  });

  it('is kept on the new check-in the model read it for, with the time to keep', () => {
    const taken = theModelsTurn({ reply: 'x', newCheckIns: [{ name: 'D2S Journals check', updatesOn: 'the journals', people: [{ name: 'Riaan', email: 'riaan@x.test' }], cadence: 'DAILY', timeAsked: '7:30, Johannesburg time', opensAt: '7:30' }] }, nothing, [], 'sipho', '7:30 not 8, Johannesburg time', []);
    expect(taken?.so.newOnes[0]?.timeAsked).toBe('7:30, Johannesburg time');
    expect(taken?.so.newOnes[0]?.opensAt).toBe('07:30');
  });

  /* The Brightwater demo, 30 December: "from 8 in the morning ... It will open at 9 in the morning, Lagos time, as you asked." */
  it('is the only time said: how often it runs leaves the time to the one she asked for', () => {
    const nine = { ...n, timeAsked: '9 in the morning', opensAt: '09:00', zone: 'Africa/Lagos' };
    const said = saidBack({ ...nothing, newOnes: [nine] });
    expect(said).toContain('It will open at 9 in the morning, Lagos time, as you asked.');
    expect(said.match(/in the morning/g)).toHaveLength(1);
    expect(howOftenAndWhen({ cadence: 'DAILY', opensAt: '09:00' })).toMatch(/, from 9 in the morning$/);
    expect(howOftenAndWhen({ cadence: 'DAILY' })).toMatch(/, from 8 in the morning$/);
  });

  it('nothing is said when no time was asked', () => {
    expect(theTimeSheAskedFor({ cadence: 'DAILY' } as any)).toBe('');
  });
});
