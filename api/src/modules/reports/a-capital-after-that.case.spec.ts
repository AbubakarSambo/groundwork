import { aCapitalAfterThat } from './a-capital-after-that';

describe('a capital after "that" is only the start of what somebody said (D-239)', () => {
  it('reads "reported that the Tana cleared", and keeps a name as written', () => {
    expect(aCapitalAfterThat({ sharedPicture: 'On 21 December, Musa Kiprono reported that The Tana cleared the port. The papers came after.' }).sharedPicture)
      .toBe('On 21 December, Musa Kiprono reported that the Tana cleared the port. The papers came after.');
    expect(aCapitalAfterThat(['Achieng said that Musa booked 6 containers.'])).toEqual(['Achieng said that Musa booked 6 containers.']);
  });
});
