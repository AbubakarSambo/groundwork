import { theCorrectionAsked, theVerdictMadeSafe, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';
import { keepTheCorrectionOnItsItem } from '../conversation/a-correction-is-kept-on-its-item';
import { theFactsIn, aFactAsALine } from '../conversation/the-facts-on-record';

/**
 * A CORRECTION IS READ WHERE AND WHEN IT WAS SAID (retest 22, D-12-R22-06 and D-12-R22-01).
 *
 * Grace said on Monday 18 January, in the pump check-in, that the Chemka 2 controller board had burnt and the fundi quoted 11,200. On
 * Tuesday 19 January she took it back in Ask. Lilian asked Ask who had withdrawn what, and read "On Monday 18 January, Grace Chelimo
 * withdrew the earlier report": the item now said the withdrawal, and was still dated by the line it withdrew. And Daniel's correction
 * check was handed his lines from two check-ins with no check-in on them, so it read his pump check-in lines as S3-12's.
 */
const thePumpCheckIn = () => ({
  kind: 'assessment', version: 1,
  about: { checkInId: 'c-pump', groundId: 'g-pump', participantId: 'p-grace', who: 'Grace Chelimo', isTheLead: false, checkIn: 'Chemka 2 pump controller', sessionNumber: 1, startedAt: null, endedAt: '2027-01-18T09:40:00.000Z', channel: 'web', howItEnded: 'finished by the person' },
  workUpdates: [{ id: 'w1', words: 'The controller board at Chemka 2 got burnt when the power came back on Sunday night. The fundi in Eldoret quoted 11,200 shillings.', from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }],
  messages: [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-18T09:30:00.000Z' }],
});
/** The day as Lilian's Ask says it, in Nairobi. */
const aDaySaidInFull = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Nairobi' }).replace(',', '');
const aDb = () => {
  let column: any = thePumpCheckIn();
  return {
    get column() { return column; },
    checkIn: { findUnique: async () => ({ sessionReport: column }), update: async ({ data }: any) => { column = data.sessionReport; return {}; } },
  };
};

describe('A correction is read where and when it was said', () => {
  it('what Lilian reads of Grace’s withdrawal is dated Tuesday 19 January, the day she took it back, not the Monday of the line', async () => {
    const db = aDb();
    const before = theFactsIn(db.column, { kind: 'the lead', judgements: false });
    expect(aFactAsALine(before[0], aDaySaidInFull)).toContain('Monday 18 January, Grace Chelimo said');
    await keepTheCorrectionOnItsItem(db, {
      checkInId: 'c-pump', itemId: 'w1', backed: true, by: 'u-grace', on: new Date('2027-01-19T01:54:25.000Z'),
      nowSays: 'Grace withdrew her earlier note about the Chemka 2 board burning and the 11,200 shilling quote. Daniel checked it with his meter and it is not the board.',
    });
    const line = aFactAsALine(theFactsIn(db.column, { kind: 'the lead', judgements: false })[0], aDaySaidInFull);
    expect(line).toBe('- Tuesday 19 January, Grace Chelimo said, work updates, their word: Grace withdrew her earlier note about the Chemka 2 board burning and the 11,200 shilling quote. Daniel checked it with his meter and it is not the board.');
  });

  it('a line not corrected keeps the day it was said', () => {
    expect(theFactsIn(thePumpCheckIn() as any, { kind: 'the lead', judgements: false })[0].on).toBe('2027-01-18T09:30:00.000Z');
  });

  it('the correction check reads each of Daniel’s lines with the check-in it was said in', () => {
    const r: WhatTheRecordHolds = {
      promises: [], lines: [], numbers: [], documents: [], waits: [], firstName: 'Daniel',
      facts: [
        { id: 'c-pump#w2', says: 'The controller is fine, the pressure switch is the broken part.', who: 'You', on: 'Monday 18 January', checkIn: 'Chemka 2 pump controller' },
        { id: 'c-kiosk#w3', says: 'A shop in Eldoret has one for 8,500 shillings.', who: 'You', on: 'Monday 18 January', checkIn: 'S3-12 Chemka kiosk handover' },
      ],
    };
    const asked = theCorrectionAsked('Please correct my kiosk check-in, it is the pressure switch.', r);
    expect(asked).toContain('- c-pump#w2: You said "The controller is fine, the pressure switch is the broken part." in Chemka 2 pump controller on Monday 18 January');
    expect(asked).toContain('- c-kiosk#w3: You said "A shop in Eldoret has one for 8,500 shillings." in S3-12 Chemka kiosk handover on Monday 18 January');
  });
});

describe('A correction of one sentence replaces the line that holds it (retest 22, D-12-R22-01)', () => {
  const kiosk = () => ({
    kind: 'assessment', version: 1,
    about: { checkInId: 'c-kiosk', groundId: 'g-kiosk', participantId: 'p-daniel', who: 'Daniel Kipkorir', isTheLead: false, checkIn: 'S3-12 Chemka kiosk handover', sessionNumber: 1, startedAt: null, endedAt: '2027-01-18T09:40:00.000Z', channel: 'web', howItEnded: 'finished by the person' },
    blockers: [{ id: 'b1', words: 'A shop in Eldoret has one for 8,500 shillings.', from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }],
    messages: [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-18T09:30:00.000Z' }],
  });
  it('Daniel’s line now reads the pressure switch, with the rest of what he said, and the old line is replaced', async () => {
    let column: any = kiosk();
    const lines: any[] = [{ id: '9f265292', participantId: 'p-daniel', checkInId: 'c-kiosk', type: 'WORRY', text: 'I went to the county stores last Wednesday and they told me there is no controller in stock. A shop in Eldoret has one for 8,500 shillings. Lilian, can you approve the 8,500 so I can buy it by Friday? Then Chemka 2 can pump again.', replacedAt: null, disputedAt: null }];
    const db: any = {
      checkIn: { findUnique: async () => ({ sessionReport: column }), update: async ({ data }: any) => { column = data.sessionReport; return {}; } },
      recordEntry: {
        findMany: async ({ where }: any) => lines.filter((l) => l.checkInId === where.checkInId && !l.replacedAt && !l.disputedAt),
        update: async ({ where, data }: any) => Object.assign(lines.find((l) => l.id === where.id), data),
        create: async ({ data }: any) => { lines.push({ id: `new-${lines.length}`, ...data }); return {}; },
      },
    };
    await keepTheCorrectionOnItsItem(db, { checkInId: 'c-kiosk', itemId: 'b1', nowSays: 'A shop in Eldoret has a pressure switch for 8,500 shillings.', backed: true, by: 'u-daniel', on: new Date('2027-01-19T02:01:04Z') });
    expect(lines[0].replacedAt).toEqual(new Date('2027-01-19T02:01:04Z'));
    expect(lines.filter((l) => !l.replacedAt).map((l) => l.text)).toEqual([
      'I went to the county stores last Wednesday and they told me there is no controller in stock. A shop in Eldoret has a pressure switch for 8,500 shillings. Lilian, can you approve the 8,500 so I can buy it by Friday? Then Chemka 2 can pump again.',
    ]);
  });
});

describe('The lead corrects an item’s name on her board in words (retest 22, D-08-R22-01)', () => {
  const amani = (runsIt: boolean): WhatTheRecordHolds => ({
    promises: [], lines: [], numbers: [], documents: [], waits: [], facts: [], firstName: 'Amani',
    items: [
      { id: '918a4b1b', name: 'Thursday', kind: 'stakeholder', keeper: 'you', stage: null, stages: [], checkIn: 'R9-08 Shela Dunes brochure', runsIt, groundId: 'g-r908' },
      { id: 'm-thursday', name: 'Thursday', kind: 'milestone', keeper: 'Baraka Mwangi', stage: 'In progress', stages: ['Not started', 'In progress', 'Done'], checkIn: 'R9-08 Shela Dunes brochure', runsIt, groundId: 'g-r908' },
    ],
    people: runsIt ? [{ id: 'p-amani', name: 'Amani Wekesa', checkIn: 'R9-08 Shela Dunes brochure' }, { id: 'p-baraka', name: 'Baraka Mwangi', checkIn: 'R9-08 Shela Dunes brochure' }] : [],
  });

  it('the check is handed the stakeholder called Thursday, with who keeps it, and the people who may keep it', () => {
    const asked = theCorrectionAsked('Rename the Thursday stakeholder to Shela Dunes Guesthouse owner.', amani(true));
    expect(asked).toContain('- 918a4b1b: the stakeholder "Thursday", in R9-08 Shela Dunes brochure, kept by you.');
    expect(asked).toContain('- m-thursday: the milestone "Thursday", in R9-08 Shela Dunes brochure, kept by Baraka Mwangi, now at In progress. Its stages are Not started, In progress, Done.');
    expect(asked).toContain('The people in the check-ins they run, who may keep an item there:\n- p-amani: Amani Wekesa, in R9-08 Shela Dunes brochure');
  });

  it('a backed rename in a check-in she runs is written; a keeper only from its people; nothing for somebody who does not run it', () => {
    const raw = { verdict: 'backed', found: 'I have renamed the stakeholder Thursday to Shela Dunes Guesthouse owner.', items: [{ id: '918a4b1b', name: 'Shela Dunes Guesthouse owner' }, { id: 'm-thursday', keeper: 'p-somebody-else' }] };
    expect(theVerdictMadeSafe(raw, amani(true))!.items).toEqual([{ id: '918a4b1b', name: 'Shela Dunes Guesthouse owner' }]);
    expect(theVerdictMadeSafe(raw, amani(false))!.items).toEqual([]);
  });
});
