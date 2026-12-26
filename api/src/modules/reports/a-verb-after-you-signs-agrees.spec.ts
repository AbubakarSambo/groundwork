import { theVerbAgreesWithYou } from './party-labels';

/* D-332A: Kevin's agreement board read "starting on the first Tuesday after you signs". The report keeps "after the initiator signs";
   the verb after "you" agreed after "until", "once" and "when", but not after "after" or "before". */
describe('the verb after "you" agrees after "after" and "before" too', () => {
  it('reads "after you sign" and "before you sign"', () => {
    expect(theVerbAgreesWithYou('Service starts on the first Tuesday after you signs.')).toBe('Service starts on the first Tuesday after you sign.');
    expect(theVerbAgreesWithYou('Halima wants the price agreed before you signs the contract.')).toBe('Halima wants the price agreed before you sign the contract.');
  });

  it('leaves a sentence with nothing to change as it is', () => {
    expect(theVerbAgreesWithYou('The bins are emptied after you have signed.')).toBe('The bins are emptied after you have signed.');
  });
});
