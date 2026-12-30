import { Cadence } from '@prisma/client';
import { theTimeACheckInOpens, whenTheFirstRoundOpens, whenTheRoundCloses } from './the-check-ins-own-schedule';
import { whenAQuietSessionCloses } from '../whatsapp/a-check-in-left-halfway';
import { rememberWhatTheMorningSaid, theNumberedThingsSheWasSent, theDirectMorningsKey, aNumberedThing } from '../engagement/what-the-morning-said';
import { whenItAsks } from '../participants/when-it-asks';

/*
 * Halden ABUJA RECORDING, ISSUE 3 AND 8. A check-in opened at a fixed 8 in the morning, closed after twelve quiet hours whatever the day, and
 * the lead's "Tell me more about number 2" had no numbered list to point at. These read what a person sees: the hour it opens, the hour it
 * says it asks, when a quiet session closes, and the list a number points at.
 */
const LAGOS = 'Africa/Lagos';
const weekdays = (opensAt: string | null) => ({ cadence: Cadence.DAILY, workingDays: [1, 2, 3, 4, 5], startedAt: new Date('2027-01-04T10:00:00Z'), zone: LAGOS, opensAt });

describe('a check-in opens at its own time', () => {
  it('opens at 8 in the morning where the office is when no time was set, and at the time set when one was', () => {
    expect(whenTheFirstRoundOpens(weekdays(null)).toISOString()).toBe('2027-01-04T07:00:00.000Z');
    expect(whenTheFirstRoundOpens(weekdays('09:00')).toISOString()).toBe('2027-01-04T08:00:00.000Z');
    expect(whenTheFirstRoundOpens(weekdays('16:30')).toISOString()).toBe('2027-01-04T15:30:00.000Z');
  });

  it('closes each round when the next opens, at that same time', () => {
    expect(whenTheRoundCloses(weekdays('09:00'), new Date('2027-01-05T08:00:00Z'))!.toISOString()).toBe('2027-01-06T08:00:00.000Z');
  });

  it('reads anything that is not a time as 8, and a check-in with no rhythm as having no hour', () => {
    expect(theTimeACheckInOpens(Cadence.DAILY, 'nine')).toEqual({ hour: 8, minute: 0 });
    expect(theTimeACheckInOpens(Cadence.DAILY, '25:00')).toEqual({ hour: 8, minute: 0 });
    expect(theTimeACheckInOpens(Cadence.ONE_TIME, '09:00')).toBeNull();
  });

  it('says the time it asks in the invitation', () => {
    expect(whenItAsks({ cadence: Cadence.DAILY, workingDays: [1, 2, 3, 4, 5], opensAt: '09:00' })).toMatch(/from 9am/);
    expect(whenItAsks({ cadence: Cadence.DAILY, workingDays: [1, 2, 3, 4, 5], opensAt: '16:30' })).toMatch(/from 4:30pm/);
    expect(whenItAsks({ cadence: Cadence.DAILY, workingDays: [1, 2, 3, 4, 5] })).toMatch(/from 8am/);
  });
});

describe('a quiet session closes once its day is over', () => {
  it('never while the person is still expected to answer that day', () => {
    /* Last word at 9 in the morning in Lagos: twelve hours is 9 at night, the day ends at midnight. */
    expect(whenAQuietSessionCloses(new Date('2027-01-05T08:00:00Z'), LAGOS).toISOString()).toBe('2027-01-05T23:00:00.000Z');
  });
  it('and still after twelve quiet hours when the last word came late', () => {
    expect(whenAQuietSessionCloses(new Date('2027-01-05T20:00:00Z'), LAGOS).toISOString()).toBe('2027-01-06T08:00:00.000Z');
  });
});

describe('the numbered list a reply points at', () => {
  const store = () => {
    const rows = new Map<string, any>();
    return {
      platformSetting: {
        findUnique: async ({ where }: any) => rows.get(where.key) ?? null,
        create: async ({ data }: any) => { rows.set(data.key, data); return data; },
        update: async ({ where, data }: any) => { rows.set(where.key, { ...rows.get(where.key), ...data }); return data; },
        findMany: async ({ where, take }: any) => [...rows.entries()].filter(([k]) => k.startsWith(where.key.startsWith) && (where.key.lte ? k <= where.key.lte : k < where.key.lt))
          .sort(([a], [b]) => b.localeCompare(a)).slice(0, take ?? Infinity).map(([key, r]) => ({ ...r, key })),
      },
    };
  };

  it('is the latest morning she was sent, today or the last one that went, in the order it numbered them', async () => {
    const prisma = store();
    /* Kept as {n, ref} since 24 December (one-source plan, step 4, part 3); a number with no record of its own keeps its words. */
    const numbered = [aNumberedThing(1, 'g-assembly', 'risk-customs', 'The Customs bill comments are due on 19 January.'), aNumberedThing(2, 'g-federal', null, 'The packaging machinery reply was due on 5 January.')];
    await rememberWhatTheMorningSaid(prisma, theDirectMorningsKey('u-fatima', '2027-01-07'), ['a', 'b'], numbered);
    expect(await theNumberedThingsSheWasSent(prisma, 'u-fatima', '2027-01-08')).toEqual({
      day: '2027-01-07',
      /* Changed 24 December 2026 (recording 9, F4.E4): a risk's number keeps that it is the risk on its item.
         Changed 25 December 2026 (recording 10, F4): and the words she read, so the number is always the one she read. */
      numbered: [{ n: 1, groundId: 'g-assembly', item: 'customs', risk: true, words: 'The Customs bill comments are due on 19 January.' }, { n: 2, groundId: 'g-federal', words: 'The packaging machinery reply was due on 5 January.' }],
      sentAt: expect.any(String),
    });
    expect(await theNumberedThingsSheWasSent(prisma, 'u-somebody-else', '2027-01-08')).toBeNull();
    /* Monday reads Friday's list, the last morning that went (the DIL recording); the weekend sent nothing. Changed: it read only today and the
       calendar day before. */
    await rememberWhatTheMorningSaid(prisma, theDirectMorningsKey('u-fatima', '2027-01-08'), ['c'], [aNumberedThing(1, 'g-federal', null, 'The IDEC letter is due today.')]);
    expect((await theNumberedThingsSheWasSent(prisma, 'u-fatima', '2027-01-11'))?.day).toBe('2027-01-08');
  });
});
