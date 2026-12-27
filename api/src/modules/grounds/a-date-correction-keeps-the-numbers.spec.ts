import { theChangeToMake } from './a-goal-changed-by-its-lead';
const numbersIn = (t: string) => (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

/*
 * D-367M (20-day run, day 02, retest 10, Kwabena on WhatsApp, D2U2 WHT credit notes). "Correction on D2U2 WHT credit notes. The 30 collected
 * credit notes are due 26 February, not 19 February. Nothing else changes." then "ok": the date moved, but Kojo's 12 and Yaw's 18 were stored
 * with no number, and the board read "Kojo Antwi collects 12 WHT credit notes from clients by 26 February should be met for Kojo Antwi."
 * A change changes only what it names; the number on record is carried.
 */
const SAID = 'Correction on D2U2 WHT credit notes. The 30 collected credit notes are due 26 February, not 19 February. Nothing else changes.';
const PEOPLE = [{ id: 'p-kojo', firstName: 'Kojo Antwi' }, { id: 'p-yaw', firstName: 'Yaw Darko' }];
const GOALS = [
  { id: 'o-team', name: 'WHT credit notes collected', target: 30, ownerParticipantId: null, dueOn: '2027-02-19' },
  { id: 'o-kojo', name: 'WHT credit notes collected', target: 12, ownerParticipantId: 'p-kojo', dueOn: '2027-02-19' },
  { id: 'o-yaw', name: 'WHT credit notes collected', target: 18, ownerParticipantId: 'p-yaw', dueOn: '2027-02-19' },
];
const hers = (n: number) => new Set(numbersIn(SAID)).has(n);

describe('D-367M: a date correction keeps every number', () => {
  it('Kojo’s 12 and Yaw’s 18 stay, with the new date', () => {
    const kojo = theChangeToMake({ replaces: ['o-kojo'], aim: 'WHT credit notes collected', target: 12, whose: 'Kojo Antwi', dueOn: '2027-02-26' } as any, GOALS, PEOPLE, hers);
    const yaw = theChangeToMake({ replaces: ['o-yaw'], aim: 'WHT credit notes collected', target: 18, whose: 'Yaw Darko', dueOn: '2027-02-26' } as any, GOALS, PEOPLE, hers);
    expect(kojo).toMatchObject({ target: 12, dueOn: '2027-02-26', ownerParticipantId: 'p-kojo' });
    expect(yaw).toMatchObject({ target: 18, dueOn: '2027-02-26', ownerParticipantId: 'p-yaw' });
  });
  it('a number nobody said and nothing holds is still never put on the goal', () => {
    expect(theChangeToMake({ replaces: ['o-kojo'], aim: 'WHT credit notes collected', target: 15, whose: 'Kojo Antwi', dueOn: '2027-02-26' } as any, GOALS, PEOPLE, hers)).toMatchObject({ target: null });
  });
});
