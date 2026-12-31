import { leanIsOnForThisProcess, theOneTurn, today, withTheRightWeekday } from './the-lean-conversation';

const model = (turn: any) => ({ extract: jest.fn(async () => turn) });
const SAID = { they_mean: 'He has not replied.', corrected_you: false, pass_it_on: false, ends_here: false, reply: 'Thank you. When will you call him?' };

describe('one model hears the check-in', () => {
  it('is only on for a test database on a development machine, whatever the setting says', () => {
    const on = { GW_LEAN_CONVERSATION: '1', NODE_ENV: 'development', DATABASE_URL: 'postgresql://x@127.0.0.1/gw_sweep_a' } as any;
    expect(leanIsOnForThisProcess(on)).toBe(true);
    expect(leanIsOnForThisProcess({ ...on, DATABASE_URL: 'postgresql://x@host/railway' })).toBe(false);
    expect(leanIsOnForThisProcess({ ...on, NODE_ENV: 'production' })).toBe(false);
  });

  it('gives the reply, and marks an end, a correction and something to pass on only when the model says so', async () => {
    expect(await theOneTurn(model(SAID), 's', [])).toBe('Thank you. When will you call him?');
    expect(await theOneTurn(model({ ...SAID, reply: 'Thank you, that is everything.', ends_here: true }), 's', [])).toBe('Thank you, that is everything. [[SESSION_COMPLETE]]');
    expect(await theOneTurn(model({ ...SAID, corrected_you: true, pass_it_on: true }), 's', [])).toBe('Thank you. When will you call him? [[THEY_CORRECTED_ME]] [[PASS_IT_ON]]');
  });

  it('gives nothing when the model gave no reply, so the reply is asked for the other way', async () => {
    expect(await theOneTurn(model(null), 's', [])).toBeNull();
    expect(await theOneTurn(model({ ...SAID, reply: ' ' }), 's', [])).toBeNull();
  });

  it('is told what day it is, in the organisation\'s own time', () => {
    expect(today(new Date('2026-12-31T23:30:00Z'), 'Africa/Lagos')).toBe('Today is Friday 1 January 2027.');
  });

  it('never gives a date the weekday of another year', () => {
    const now = new Date('2026-12-31T10:00:00Z');
    expect(withTheRightWeekday('The meeting is on Wednesday 21 January, and they reply by Thursday, 15 January.', now)).toBe('The meeting is on Thursday 21 January, and they reply by Friday, 15 January.');
    expect(withTheRightWeekday('Approved on Monday 14 December. I will call on Tuesday.', now)).toBe('Approved on Monday 14 December. I will call on Tuesday.');
    expect(withTheRightWeekday('It was Wednesday 21 January 2026, not Friday 31 February.', now)).toBe('It was Wednesday 21 January 2026, not Friday 31 February.');
  });
});
