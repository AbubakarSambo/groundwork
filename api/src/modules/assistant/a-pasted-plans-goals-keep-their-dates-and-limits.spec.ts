import { theModelsTurn, aTargetSaid } from './a-check-in-set-up-by-talking';

/**
 * A PASTED PLAN'S GOALS KEEP THEIR DATES, AND A LIMIT STAYS A LIMIT (20-day run day 02, D-182, D-196, D-215). Achieng's "turnaround under
 * 36 hours" became a count ("It is 0 now, within the limit of 36"), and Patrick's three targets were stored with their dates only inside
 * their names. Each is now said back with its date and as a limit, and kept so on the board.
 */
describe('Achieng’s and Patrick’s plans, as they are said back', () => {
  it('a limit is said as a limit', () => {
    expect(aTargetSaid({ name: 'Turnaround', target: 36, unit: 'hours', whose: 'team', limit: true })).toBe("The team's target is Turnaround, at most 36 hours.");
  });

  it('a goal with a date is said with its date', () => {
    expect(aTargetSaid({ name: 'Community health days in Lira', target: 3, unit: 'days', whose: 'Grace Akello', dueOn: '2027-02-28' })).toMatch(/^Grace Akello's target is Community health days in Lira, 3 days, due on .*28 February/);
  });

  it('the date and the limit are read from the model and kept on the draft; a date in a wrong form is left out', () => {
    const nothing = { newOnes: [], changes: [], asked: 'talking', said: [] } as any;
    const taken = theModelsTurn({ reply: 'x', newCheckIns: [{ updatesOn: 'the plan', people: [{ name: 'Grace Akello', email: 'grace@x.test' }], cadence: 'WEEKLY', targets: [
      { name: 'Turnaround', target: 36, unit: 'hours', whose: 'team', limit: true },
      { name: 'Slot booking', whose: 'Grace Akello', dueOn: '2027-01-25' },
      { name: 'Health days', target: 3, whose: 'team', dueOn: '28 Feb' },
    ] }] }, nothing, [], 'patrick', 'here is my plan', []);
    expect(taken?.so.newOnes[0]?.targets).toEqual([
      { name: 'Turnaround', target: 36, unit: 'hours', whose: 'team', limit: true },
      { name: 'Slot booking', whose: 'Grace Akello', dueOn: '2027-01-25' },
      { name: 'Health days', target: 3, whose: 'team' },
    ]);
  });
});
