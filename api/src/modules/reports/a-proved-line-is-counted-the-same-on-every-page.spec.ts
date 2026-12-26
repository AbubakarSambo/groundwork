/**
 * A PROVED LINE IS COUNTED THE SAME ON EVERY PAGE (20-day run, D-105, Freight check-in 4).
 *
 * Achieng's team report read "Everything here is from memory. Nothing said was checked against a document." beside Thabo's line,
 * "attached the signed January rate quotes", which the record holds as proved and the board and the weekly report count.
 *
 * Changed in fix plan 16 (V2, D-12-R16-04): the confidence read counted its own lines and its own proved lines and said "1 of 6 lines is
 * proved, and the record shows it." beside the board's and the weekly report's sentence for the same count. It now reads the one count
 * (theLinesSaid and whatIsProvedOfTheLinesSaid, given to it as said and proved) and says it in the one proof sentence (theThingsWithProof).
 */
import { howMuchThereIsToGoOn } from './how-much-there-is-to-go-on';
import { theThingsWithProof } from './the-weekly-report';

const reasonsFor = (said: number, proved: number) => howMuchThereIsToGoOn({
  answered: 3, ofPeople: 3, proof: { said, proved },
  agreed: 1, stillOpen: 1, commitments: 0, commitmentsWithOwnerAndDate: 0, releaseOne: false,
}).reasons;

it('Achieng reads that one of the six things is proved, in the sentence the board and the weekly report say, never that everything is from memory', () => {
  const reasons = reasonsFor(6, 1);
  expect(reasons).toContain('1 of the 6 things people said has a photo or document behind it. The rest is from memory.');
  expect(reasons).toContain(`${theThingsWithProof(6, 1, false, '')!.says} The rest is from memory.`);
  expect(reasons.join(' ')).not.toMatch(/Everything here is from memory|lines (is|are) proved/);
});

it('nothing proved is said in the same sentence, and a well proved record says nothing of proof', () => {
  expect(reasonsFor(9, 0)).toContain('None of the 9 things people said have a photo or document behind them yet.');
  expect(reasonsFor(6, 4).join(' ')).not.toMatch(/photo or document/);
});
