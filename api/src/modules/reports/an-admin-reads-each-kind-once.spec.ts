import { inOurWords } from './who-reads-their-exact-words';

/**
 * D-238 (20-day run, retest 9): an admin outside the check-in read "Musa Kiprono has reported progress." with "This is progress Musa
 * Kiprono reported." under it. The line in Groundwork's words says its kind, so it is marked `itsKindIsSaid` and the board says it once.
 */
describe('Who owns what, as an admin outside the check-in reads it', () => {
  it('says the kind once, in Groundwork\'s words, and never the words', () => {
    const served: any = inOurWords({
      whoOwnsWhat: [{ name: 'Musa Kiprono', items: [
        { type: 'PROGRESS', text: 'Booked 6 containers on the Tana for the Thursday sailing.' },
        { type: 'COMMITMENT', text: 'I will check the papers for the Wednesday vessel.' },
      ] }],
    } as any);
    expect(served.whoOwnsWhat[0].items).toEqual([
      { type: 'PROGRESS', text: 'Musa Kiprono has reported progress.', itsKindIsSaid: true },
      { type: 'COMMITMENT', text: 'Musa Kiprono has made a commitment here.', itsKindIsSaid: true },
    ]);
    expect(JSON.stringify(served)).not.toMatch(/containers|papers/);
  });
});

/**
 * D-238 and D-307A (20-day run): the record keeps Groundwork's short summary of each line, from the same read that stores it, and an admin
 * outside the check-in reads that summary after the kind, never the words. A term a person set out reads as a term, not as progress.
 */
describe('Who owns what, with the summary the record keeps', () => {
  it('reads the kind and then what it is about, in Groundwork\'s words', () => {
    /* Changed for D-354W: the summary is one whole sentence from the read, said as written, never after "It is about". */
    const served: any = inOurWords({
      whoOwnsWhat: [{ name: 'Halima Juma', items: [
        { type: 'TERM', text: 'We are quoting KES 12,000 a month, paid on the 5th.', summary: 'Halima Juma quoted a monthly fee and said when it is paid.' },
        { type: 'PROGRESS', text: 'Booked 6 containers on the Tana.' },
      ] }],
    } as any);
    expect(served.whoOwnsWhat[0].items).toEqual([
      { type: 'TERM', text: 'Halima Juma has set out a term. Halima Juma quoted a monthly fee and said when it is paid.', itsKindIsSaid: true },
      { type: 'PROGRESS', text: 'Halima Juma has reported progress.', itsKindIsSaid: true },
    ]);
    expect(JSON.stringify(served)).not.toMatch(/12,000|containers|Tana/);
  });
});

/* D-238, D-354W (day 02 retest 10): beside a progress line that says what it was about, a bare "has reported progress." told the admin nothing. */
describe('a line with no summary, beside one of the same kind that has one', () => {
  it('is left out, and a bare line stays only where it is all the record holds of its kind', () => {
    const served: any = inOurWords({
      whoOwnsWhat: [{ name: 'Musa Kiprono', items: [
        { type: 'PROGRESS', text: 'Booked 6 containers on the Tana.', summary: 'Musa Kiprono booked six containers on the Tana' },
        { type: 'PROGRESS', text: 'Papers done for two.' },
        { type: 'COMMITMENT', text: 'I will check the papers.' },
      ] }],
    } as any);
    expect(served.whoOwnsWhat[0].items.map((i: any) => i.text)).toEqual([
      'Musa Kiprono has reported progress. Musa Kiprono booked six containers on the Tana.',
      'Musa Kiprono has made a commitment here.',
    ]);
  });
});
