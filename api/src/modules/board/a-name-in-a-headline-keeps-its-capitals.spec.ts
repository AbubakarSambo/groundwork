import { theHeadlineQuestion, type ATeamAim } from './the-headline-and-where-each-target-stands';

/*
 * D-08-R8-02 (20-day run, retest 8, Amani on R7-08). "So far it is 0 of the 520,000 malindi Sands hotel brochure fee.": the aim's first
 * letter was put in lower case to sit inside a sentence, and Malindi is a name. An ordinary first word still reads in lower case.
 */
const aim = (over: Partial<ATeamAim> = {}): ATeamAim => ({
  id: 'o-fee', name: 'Malindi Sands hotel brochure fee', target: 520000, count: 0, start: null, direction: null as any, journeyDirection: 'up', word: null, unit: 'shillings', ...over,
});

describe('a name in a target keeps its capitals in the headline', () => {
  it('Amani reads Malindi Sands as written', () => {
    const h = theHeadlineQuestion([aim()], new Date('2027-03-25T12:00:00Z'), new Date('2027-01-16T12:00:00Z'));
    const read = JSON.stringify(h);
    console.log(`AMANI READS\n${h?.question}\n${h?.answer}`);
    expect(read).toContain('Malindi Sands hotel brochure fee');
    expect(read).not.toContain('malindi Sands');
  });
  it('an ordinary first word still reads in lower case inside the sentence', () => {
    const h = theHeadlineQuestion([aim({ name: 'Final photos for the brochure', target: 60, unit: 'photos' })], new Date('2027-03-25T12:00:00Z'), new Date('2027-01-16T12:00:00Z'));
    expect(JSON.stringify(h)).not.toContain('Final photos');
  });
});
