import { howTheNumbersSit } from './do-the-parts-add-up-to-the-whole';
import { askWhoCarriesWhichPart } from '../conversation/who-carries-which-part';
import { theOneThingToDoBetter } from '../conversation/what-this-session-is-missing';

/*
 * ONLY AN AIM IS MADE OF PARTS (20-day run, D-06-R25-01). Thandiwe set up S3-06 with two limits, "no payment held more than five days"
 * and "the held total below 2 million rand", and nothing to reach. The report was handed "the objective is 5 Days a payment is held, and
 * nobody in this check-in has a number of their own against it", and its question read "Who will carry each part of the 5 Days a
 * payment is held objective and report every held supplier payment toward the two million Held payments total each weekday?"
 * A limit is kept by everybody. Nobody carries a part of it, so neither the report nor the lead's check-in is told to split it.
 */
const S3_06 = [
  { name: 'Days a payment is held', target: 5, ownerParticipantId: null, direction: 'LIMIT' },
  { name: 'Held payments total', target: 2000000, ownerParticipantId: null, direction: 'LIMIT' },
];

describe('a limit is never split between people', () => {
  it('the report is not told that nobody carries a part of a limit, so it never names one as an objective to divide', () => {
    expect(howTheNumbersSit(S3_06, 2).says).toBeNull();
  });

  it('the lead is not asked who carries which part of a limit', () => {
    expect(askWhoCarriesWhichPart({ sharedNumbers: S3_06, peopleWithANumberOfTheirOwn: 0, peopleNamed: ['Nandi Zungu', 'Pule Mabena'], theyRunIt: true, alreadyAsked: false })).toBeNull();
  });

  it('the lead is not told at the close to decide who carries how much of a limit', () => {
    expect(theOneThingToDoBetter({ objectives: S3_06, peopleInIt: 2, theyRunIt: true, anythingDocumented: false, answersSoFar: 3, alreadySaidThisSession: [] } as any)).toBeNull();
  });

  it('an aim beside the limits is still the one that is split, and it is the only one named', () => {
    const withAnAim = [...S3_06, { name: 'held payments cleared', target: 40, ownerParticipantId: null, direction: 'AIM' }];
    const says = howTheNumbersSit(withAnAim, 2).says!;
    console.log(`WHAT THE REPORT WRITER IS HANDED\n${says}`);
    expect(says).toMatch(/^THE NUMBERS: the objective is 40 held payments cleared, and nobody in this check-in has a number of their own against it\./);
    expect(says).not.toMatch(/Days a payment is held|Held payments total/);
    const asked = askWhoCarriesWhichPart({ sharedNumbers: withAnAim, peopleWithANumberOfTheirOwn: 0, peopleNamed: ['Nandi Zungu', 'Pule Mabena'], theyRunIt: true, alreadyAsked: false })!;
    expect(asked).toMatch(/aiming at 40 for "held payments cleared"/);
    expect(theOneThingToDoBetter({ objectives: withAnAim, peopleInIt: 2, theyRunIt: true, anythingDocumented: false, answersSoFar: 3, alreadySaidThisSession: [] } as any)).toMatch(/aiming at 40 and nobody/);
  });

  it('a number whose kind nobody has said is still summed, as before', () => {
    expect(howTheNumbersSit([{ name: 'units of tea', target: 10000, ownerParticipantId: null }], 3).says).toMatch(/the objective is 10,000 units of tea/);
  });
});
