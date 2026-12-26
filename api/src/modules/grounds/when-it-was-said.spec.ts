import { whenItWasSaid } from './when-it-was-said';

/* D-335W (day 02 retest 10): Achieng read "In check-in 3, you said ..." from her own extra check-in on a board at "Check-in 1 of 11". */
describe('when something was said', () => {
  const rows = [
    { participantId: 'p-achieng', sessionNumber: 1, isSetup: true, optional: true, completedAt: '2027-01-13T05:00:00Z' },
    { participantId: 'p-achieng', sessionNumber: 3, optional: true, completedAt: '2027-01-14T05:12:00Z' },
    { participantId: 'p-wairimu', sessionNumber: 1, completedAt: '2027-01-14T09:00:00Z' },
  ];
  it('cites a team session by its number', () => {
    expect(whenItWasSaid(1, 'p-wairimu', rows)).toBe('In check-in 1');
  });
  it('cites a lead\'s own extra check-in by its day, never as the team\'s check-in 3', () => {
    expect(whenItWasSaid(3, 'p-achieng', rows)).toBe('On 14 January');
  });
  it('keeps the number where no row is known', () => {
    expect(whenItWasSaid(2, 'p-musa', rows)).toBe('In check-in 2');
  });
});
