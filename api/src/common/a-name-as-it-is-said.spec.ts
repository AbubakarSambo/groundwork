import { asANameIsSaid } from './names-that-tell-people-apart';
import { theFirstNameOfAParticipant } from '../modules/reports/a-title-is-not-a-first-name';
import { nameToCall } from '../modules/engagement/a-name-to-call-them';

/** A name typed with a small letter is said with a capital, everywhere a name is said, and what is stored is never changed (31 December 2026). */
describe('a name as it is said', () => {
  it.each([['abu', 'Abu'], ['abu sani', 'Abu Sani'], ['élodie', 'Élodie'], ['eThekwini', 'eThekwini'], ['ADA', 'ADA'], ['ada@halden.test', 'ada@halden.test'], ['', '']])('"%s" is said "%s"', (typed, said) => {
    expect(asANameIsSaid(typed)).toBe(said);
  });
  it('in a morning summary and in a greeting, with the stored name left as it was typed', () => {
    const p = { user: { firstName: 'abu', lastName: 'sani' } };
    expect(theFirstNameOfAParticipant(p as any)).toBe('Abu');
    expect(nameToCall(p)).toBe('Abu');
    expect(p.user.firstName).toBe('abu');
  });
});
