import { thePeopleNamed, thePersonNamed } from './the-role-map-said-in-chat';

/*
 * D-13-R4-02 (20-day run, day 13). Daniel named "Brian" to cover his visits and was told "I could not find Brian". Mwangaza has two
 * Brians; "Brian Mugisha" also failed, because only the stored "Brian Mugisha S13" matched. A name is found the way a person finds it.
 */
const people = [
  { userId: 'u-bm', name: 'Brian Mugisha S13', firstName: 'Brian' },
  { userId: 'u-bo', name: 'Brian Otieno', firstName: 'Brian' },
  { userId: 'u-cl', name: 'Clare Achieng', firstName: 'Clare' },
];

describe('the people a name could mean', () => {
  it('a first name two people share gives both, so the caller can narrow it or ask which', () => {
    expect(thePeopleNamed('Brian', people).map((p) => p.userId)).toEqual(['u-bm', 'u-bo']);
    expect(thePersonNamed('Brian', people)).toBeNull();
  });

  it('the first and last name finds the stored name with more words in it', () => {
    expect(thePersonNamed('Brian Mugisha', people)).toBe('u-bm');
    expect(thePersonNamed('brian mugisha s13', people)).toBe('u-bm');
    expect(thePersonNamed('Mugisha', people)).toBe('u-bm');
  });

  it('a name nobody here has finds nobody', () => {
    expect(thePeopleNamed('Danny', people)).toEqual([]);
  });
});
