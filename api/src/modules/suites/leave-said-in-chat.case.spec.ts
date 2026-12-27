import { whatWasDone } from '../assistant/what-was-done';
import { readLeaveDates, soundsLikeLeave, sayBackLeave, sendLeave, theDaysAsRead, LEAVE_SUITE_OFF, plainlyAsksForLeave } from './leave-said-in-chat';

/**
 * WEEK 20. LEAVE DATES SAID IN CHAT: READ BY RULES, NEVER GUESSED, SAID BACK, SENT ONLY ON A YES.
 *
 * "Today" is Thursday 1 October 2026 throughout.
 */
const TODAY = new Date('2026-10-01T09:00:00Z');

describe('the exact days, or nothing', () => {
  it.each([
    ['I need next Thursday and Friday off', '2026-10-08', '2026-10-09'],
    ['I need tomorrow off', '2026-10-02', '2026-10-02'],
    ['I will be on leave from 12 to 16 October', '2026-10-12', '2026-10-16'],
    ['I want to take leave from 12 October to 16 October', '2026-10-12', '2026-10-16'],
    ['I am away on 20 October', '2026-10-20', '2026-10-20'],
    ['Can I take 2026-11-02 to 2026-11-04 as annual leave', '2026-11-02', '2026-11-04'],
    ['I need next week off', '2026-10-05', '2026-10-09'],
    ['I would like Monday to Wednesday off next week', '2026-10-05', '2026-10-07'],
    /* Staging S5 (batch 2): Rita's "Monday 16 and Tuesday 17" was read as Tuesday alone. A weekday may carry its day of the month. */
    ['I am off on Monday 5 and Tuesday 6', '2026-10-05', '2026-10-06'],
    /* D-13-02 (20-day run): "9 and 10 February" was read as 10 February alone. A list is kept whole. */
    ['can I take annual leave on 9 and 10 February?', '2027-02-09', '2027-02-10'],
    ['I would like leave on 25 and 26 January', '2027-01-25', '2027-01-26'],
    ['I need leave on 9, 10 and 11 February', '2027-02-09', '2027-02-11'],
    ['I need leave on Tuesday 9 and Wednesday 10 February', '2027-02-09', '2027-02-10'],
    ['I need leave on February 9 and 10', '2027-02-09', '2027-02-10'],
    ['I need leave on 31 January and 1 February', '2027-01-31', '2027-02-01'],
    ['I need leave from 9 to 13 February', '2027-02-09', '2027-02-13'],
    ['I need leave 9-13 February 2027', '2027-02-09', '2027-02-13'],
  ])('%s', (said, from, to) => {
    expect(readLeaveDates(said, TODAY)).toEqual({ startsOn: from, endsOn: to });
  });

  it('never reads a day nobody asked for: "Monday and Wednesday" could include Tuesday, so it is not read', () => {
    expect(readLeaveDates('I need Monday and Wednesday off', TODAY)).toBeNull();
    /* The same for dates with a gap: asked again, never half read (D-13-02). */
    expect(readLeaveDates('I need leave on 9 and 12 February', TODAY)).toBeNull();
  });

  it('is not fooled by other uses of the words', () => {
    expect(soundsLikeLeave('I need sign-off on the quote by Friday')).toBe(false);
    expect(soundsLikeLeave('Every quote over 1 million needs Amina\'s sign-off')).toBe(false);
    expect(soundsLikeLeave('Amina is off on Friday')).toBe(false);
    expect(readLeaveDates('About three months, checking in once a week', TODAY)).toBeNull();
  });

  it('says the days as a person reads them', () => {
    expect(theDaysAsRead({ startsOn: '2026-10-09', endsOn: '2026-10-09' })).toBe('on Friday 9 October');
    expect(theDaysAsRead({ startsOn: '2026-10-08', endsOn: '2026-10-09' })).toBe('from Thursday 8 October to Friday 9 October');
  });
});

function world(opts: { on?: boolean; daysLeft?: number | null; alsoOff?: string[]; asked?: string[]; approver?: string | null } = {}) {
  /* Changed 17 December 2026 (D-13-03): each roster entry is tied to its sign-in, so approved leave and leave still asked for are told apart. */
  const others = [...(opts.alsoOff ?? []).map((n) => ({ n, status: 'approved' })), ...(opts.asked ?? []).map((n) => ({ n, status: 'waiting' }))];
  const prisma: any = {
    organizationSuite: { findUnique: async () => ({ isOn: opts.on ?? true, answers: { approver: opts.approver === undefined ? 'Their manager' : opts.approver } }) },
    person: {
      findFirst: async ({ where }: any) => where.externalId === 'mgr'
        ? { givenName: 'Wairimu', displayName: 'Wairimu Kamau', linkedUserId: 'u-mgr' }
        : { department: 'Sales', managerExternalId: 'mgr' },
      /* Changed 18 December 2026 (D-13-R2-02): the directory as a directory, read by sign-in with each entry's department, because every leave reader now reads each person's team from one place (whereTheySit). */
      findMany: async ({ where }: any = {}) => [
        { givenName: 'Me', displayName: 'Me', linkedUserId: 'u-me', externalId: 'me', department: 'Sales', managerExternalId: 'mgr' },
        ...others.map((o, i) => ({ givenName: o.n, displayName: o.n, linkedUserId: `u${i}`, externalId: `p${i}`, department: 'Sales', managerExternalId: 'mgr' })),
      ].filter((p) => !where?.linkedUserId?.in || where.linkedUserId.in.includes(p.linkedUserId)),
    },
    user: { findMany: async ({ where }: any = {}) => others.map((o, i) => ({ id: `u${i}`, firstName: o.n })).filter((u) => !where?.id?.in || where.id.in.includes(u.id)) },
    organizationMembership: { findUnique: async () => ({ role: 'LEAD' }) },
    leaveRequest: { findMany: async () => others.map((o, i) => ({ userId: `u${i}`, status: o.status })) },
  };
  const ask = jest.fn(async () => ({ id: 'l1' }));
  const leave: any = { mine: async () => ({ daysLeft: opts.daysLeft === undefined ? 16 : opts.daysLeft }), ask };
  return { prisma, leave, ask };
}
const dates = { startsOn: '2026-10-08', endsOn: '2026-10-09' };
const reader = { userId: 'u-me', organizationId: 'o1' };

describe('what is said back, and what is sent', () => {
  it('says the days, the days left, who else is off, and who it goes to, and asks', async () => {
    const { prisma, leave } = world();
    const out = await sayBackLeave(prisma, leave, reader, dates, TODAY);
    expect(out).toEqual({
      ok: true,
      say: 'You asked for leave from Thursday 8 October to Friday 9 October, which is 2 working days. You have 16 days of leave left this year, and nobody else in Sales is off then. Shall I send it to Wairimu to approve?',
    });
  });

  it('names a colleague in the same team who is also off', async () => {
    const { prisma, leave } = world({ alsoOff: ['Kwame'] });
    const out: any = await sayBackLeave(prisma, leave, reader, dates, TODAY);
    expect(out.say).toContain('and Kwame is also off then.');
  });

  /* D-13-03 (20-day run): Brian had asked for the same week, and Daniel was told nothing. */
  it('says who in the same team has asked for those days too, apart from who is off', async () => {
    const { prisma, leave } = world({ asked: ['Brian'] });
    const out: any = await sayBackLeave(prisma, leave, reader, dates, TODAY);
    expect(out.say).toBe('You asked for leave from Thursday 8 October to Friday 9 October, which is 2 working days. You have 16 days of leave left this year. Brian has also asked for leave then, and it is not decided yet. Shall I send it to Wairimu to approve?');
  });

  it('leaves out the days left when the organisation has not said how many there are', async () => {
    const { prisma, leave } = world({ daysLeft: null });
    const out: any = await sayBackLeave(prisma, leave, reader, dates, TODAY);
    expect(out.say).toBe('You asked for leave from Thursday 8 October to Friday 9 October, which is 2 working days. Nobody else in Sales is off then. Shall I send it to Wairimu to approve?');
  });

  it('with the leave suite off, says so plainly and sends nothing', async () => {
    const { prisma, leave, ask } = world({ on: false });
    expect(await sayBackLeave(prisma, leave, reader, dates, TODAY)).toEqual({ ok: false, say: LEAVE_SUITE_OFF });
    expect(ask).not.toHaveBeenCalled();
    expect(LEAVE_SUITE_OFF).toBe('Leave requests are not switched on in your organisation, so I have not sent or kept these dates. An admin can switch them on under Suites.');
  });

  it('after the yes, sends it through the leave suite and says to whom', async () => {
    const { prisma, leave, ask } = world();
    const say = whatWasDone(await sendLeave(leave, prisma, reader, dates));
    expect(ask).toHaveBeenCalledWith('o1', 'u-me', dates);
    expect(say).toBe('I have sent your leave request from Thursday 8 October to Friday 9 October to Wairimu. It is not approved until they decide, and you will see it under your leave.');
  });
});

/*
 * FOUND LIVE, 1 October 2026 (item 6, journey/memory-requests-and-being-away-live.ts): "I need leave
 * today and tomorrow" was said back as one day, Friday 2 October, because "today" was not read.
 */
describe('today is never dropped', () => {
  it.each([
    ['I need leave today and tomorrow', '2026-10-01', '2026-10-02'],
    ['I need today and tomorrow off', '2026-10-01', '2026-10-02'],
    ['I need leave from today to Friday', '2026-10-01', '2026-10-02'],
    ['I need leave from today until next Tuesday', '2026-10-01', '2026-10-06'],
  ])('%s', (said, from, to) => {
    expect(readLeaveDates(said, TODAY)).toEqual({ startsOn: from, endsOn: to });
  });

  it('today with a day it cannot join to is not half read', () => {
    expect(readLeaveDates('I need leave today and on 20 October', TODAY)).toBeNull();
  });
});

describe('a plain request for time off whose days cannot be read is asked again', () => {
  it.each([
    'I need Monday and Wednesday off next week.',
    'I need leave on Monday and Wednesday.',
    'Can I take a holiday on Monday and Thursday?',
  ])('%s', (said) => {
    expect(readLeaveDates(said, TODAY)).toBeNull();
    expect(plainlyAsksForLeave(said)).toBe(true);
  });

  it('but not words that only mention a day and "off"', () => {
    expect(plainlyAsksForLeave('I am off to Kisumu on Monday and Wednesday to see Green Mart')).toBe(false);
    expect(plainlyAsksForLeave('I need sign-off on the quote by Friday')).toBe(false);
  });
});

/*
 * D-13-12 (20-day run, day 13). Brian wrote "need leave 8th to 12th feb, family thing. Daniel can cover my stuff while im away": the five
 * days were right, and Daniel was neither said back nor kept as his stand-in. Who covers their work is said back with the request and
 * kept on it as the request's stand-in, as the form keeps it.
 */
describe('somebody named to cover their work', () => {
  it('is said back before the question', async () => {
    const { prisma, leave } = world();
    const out: any = await sayBackLeave(prisma, leave, reader, dates, TODAY, undefined, { standIn: { name: 'Daniel Ouma' } });
    expect(out.say).toBe('You asked for leave from Thursday 8 October to Friday 9 October, which is 2 working days. You have 16 days of leave left this year, and nobody else in Sales is off then. Daniel Ouma will cover your work while you are away. Shall I send it to Wairimu to approve?');
  });

  it('a name that is nobody here is said, never guessed', async () => {
    const { prisma, leave } = world();
    const out: any = await sayBackLeave(prisma, leave, reader, dates, TODAY, undefined, { standInSaid: { as: 'Danny', which: [] } });
    expect(out.say).toContain('Nobody here is called Danny, so nobody is named to cover your work. Shall I send it');
  });

  /* D-13-R4-02: two people called Brian are both said, and the person is asked which one; never "could not find" for somebody here. */
  it('two people with the name said are both named, and they are asked which one', async () => {
    const { prisma, leave } = world();
    const out: any = await sayBackLeave(prisma, leave, reader, dates, TODAY, undefined, { standInSaid: { as: 'Brian', which: ['Brian Mugisha', 'Brian Otieno'] } });
    expect(out.say).toContain('There are two people here called Brian, Brian Mugisha and Brian Otieno, so nobody is named to cover your work yet. Tell me the days again with the full name of the one who covers, and I will ask again. Shall I send it');
    expect(out.say).not.toMatch(/could not find/i);
  });

  it('after the yes, is kept on the request as its stand-in and said', async () => {
    const { prisma, leave, ask } = world();
    const say = whatWasDone(await sendLeave(leave, prisma, reader, { ...dates, standIn: { userId: 'u-daniel', name: 'Daniel Ouma' } }));
    expect(ask).toHaveBeenCalledWith('o1', 'u-me', { ...dates, standInUserId: 'u-daniel' });
    expect(say).toBe('I have sent your leave request from Thursday 8 October to Friday 9 October to Wairimu. It is not approved until they decide, and you will see it under your leave. Daniel Ouma is named to cover your work while you are away.');
  });

  it('the model is asked for who covers, as they wrote the name', () => {
    const { theDraftAsChecked, READ_THE_REQUEST_PROMPT } = require('../assistant/a-request-read-by-the-model');
    expect(READ_THE_REQUEST_PROMPT).toContain('"Daniel can cover my stuff while im away"');
    expect(theDraftAsChecked({ startsOn: '2027-02-08', endsOn: '2027-02-12', standIn: ' Daniel ' }, new Date('2027-01-14T09:00:00Z')).standIn).toBe('Daniel');
  });
});
