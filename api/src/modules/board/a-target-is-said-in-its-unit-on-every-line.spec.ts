import { theHeadlineQuestion, type ATeamAim } from './the-headline-and-where-each-target-stands';

/*
 * D-372W (20-day run, retest 11, Thabo and Achieng on the whole board). The headline read "Will you keep dock-to-truck time per load within 3
 * by 25 March? So far it is 5" while the short board said "At most 3 hours. 5 hours so far.". Every line now says the target's own unit.
 */
const aim = (over: Partial<ATeamAim> = {}): ATeamAim => ({
  id: 'o-dock', name: 'Dock-to-truck time per load', target: 3, count: 5, start: null, direction: 'LIMIT' as any, journeyDirection: 'down', word: null, unit: 'hours', ...over,
});

describe('D-372W: a target is said in its unit on the headline', () => {
  it('Thabo reads hours on the question and on the answer', () => {
    const h = theHeadlineQuestion([aim()], new Date('2027-03-25T12:00:00Z'), new Date('2027-03-01T12:00:00Z'), { askedBy: 'you' });
    expect(h?.question).toMatch(/within 3 hours/);
    expect(JSON.stringify(h)).toContain('So far it is 5 hours, which is 2 hours over the limit of 3 hours.');
  });

  it('a target with no unit reads its number alone, as before', () => {
    const h = theHeadlineQuestion([aim({ unit: null })], new Date('2027-03-25T12:00:00Z'), new Date('2027-03-01T12:00:00Z'));
    expect(h?.question).toMatch(/within 3 by/);
  });
});
