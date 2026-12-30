import { theModelsTurn, saidBack, theChasingSaid, itIsHersAlone } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';

/**
 * REMINDERS AND "TELL ME WHO NEVER STARTED", SET BY TALKING (20-day run day 02, D-180, D-204, D-232). Lilian's "can the reminders go out on
 * Wednesday and Friday", on a check-in that opens on Wednesday, was kept with no say-back as 2 and 4 days (Friday and Monday). Now the days
 * she names are counted from the day it opens by the product, said back as days of the week for her yes, and the opening day said plainly.
 */
describe('a check-in’s reminders, set by talking', () => {
  const live = [{ id: 'g-pumps', label: 'D2R Pump spares', brief: null, cadence: 'WEEKLY', day: 3, people: [] }];
  const nothing = { newOnes: [], changes: [], asked: 'talking', said: [] } as any;

  it('Lilian’s Wednesday and Friday are said back as she said them, waiting for her yes', () => {
    const taken = theModelsTurn({ reply: 'x', plainlyAsked: true, changes: [{ checkIn: 1, remindOn: ['Wednesday', 'Friday'], remindAfterDays: [2, 4], tellMeWhoNeverStarted: true }] }, nothing, [], 'lilian', 'can the reminders go out on Wednesday and Friday, and tell me who never starts', live as any);
    expect(taken?.so.changes[0]?.chasing).toEqual({ days: [2], tellTheLead: true, opens: 3, onTheDayItOpens: true });
    expect(saidBack(taken!.so)).toBe('Anybody in "D2R Pump spares" who has not answered is reminded on Friday, 2 days after it opens on Wednesday. Wednesday is the day it opens, so nobody is reminded then. You will be told who in "D2R Pump spares" never started. Shall I make this change?');
    expect(itIsHersAlone(taken!.so)).toBe(false);
  });

  it('days counted from the opening are taken as they are where it opens on no set day', () => {
    const daily = [{ ...live[0], cadence: 'DAILY', day: null }];
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, remindAfterDays: [4, 2, 2] }] }, nothing, [], 'lilian', 'remind after two and four days', daily as any);
    expect(saidBack(taken!.so)).toBe('Anybody in "D2R Pump spares" who has not answered is reminded 2 days and 4 days after each check-in opens. Shall I make this change?');
  });

  it('nothing about reminders is said when she said nothing about them', () => {
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, remindAfterDays: [0, 500] }] }, nothing, [], 'lilian', 'x', live as any);
    expect(taken?.so.changes ?? []).toEqual([]);
  });

  it('what she reads after is made from what setChasing kept', () => {
    expect(whatWasDone({ kind: 'written', wrote: 'g-pumps', says: theChasingSaid({ days: [2], opens: 3 }, 'D2R Pump spares') })).toBe('Anybody in "D2R Pump spares" who has not answered is reminded on Friday, 2 days after it opens on Wednesday.');
  });
});
