import { CHECK_IN_SETUP_PROMPT, saidBack } from './a-check-in-set-up-by-talking';
import { whatAParticipantIsToldAboutThis } from '../grounds/what-a-participant-is-told-about-this';

/*
 * THE BRIEF HOLDS NOBODY'S SHARE (D-341M, D-251M, day 02 retest 5). Kevin's say-back promised "Each of them will read what it is for in these
 * words, "Each Thursday you share ... with 6 for Aisha and 4 for Faith."" That brief is kept as what everybody in the check-in is told, and the
 * participant's "About this check-in" shows it as it is, so Aisha read Faith's 4. The brief now says what the check-in is for, and each person's
 * number is read from the owned targets, at the moment they read it.
 */
describe('the brief holds nobody’s share', () => {
  it('as Aisha: a brief with the shares in it is shown to her whole, with Faith’s number in it, which is why the brief may not hold one', () => {
    const leaked = whatAParticipantIsToldAboutThis(null, [], { told: 'Each Thursday you share how many search screens you finished, with 6 for Aisha and 4 for Faith.', readerParticipantId: 'p-aisha' });
    expect(leaked).toContain('4 for Faith');
  });

  it('as Aisha: the brief without shares, and her own target from the owned targets, so she reads her 6 and never Faith’s 4', () => {
    const t = whatAParticipantIsToldAboutThis(null, [{ name: 'Search screens finished', target: 6, ownerParticipantId: 'p-aisha' }], { told: 'Each Thursday you share how many search screens you finished.', readerParticipantId: 'p-aisha' });
    expect(t).toContain('Each Thursday you share how many search screens you finished.');
    expect(t).toContain('6');
    expect(t).not.toMatch(/Faith|\b4\b/);
  });

  it('the set-up is told the brief never holds a number or a share for one person', () => {
    expect(CHECK_IN_SETUP_PROMPT).toContain('it never holds a number or a share for one person');
  });

  it('the say-back promises the brief and each person’s own target, never everybody’s shares word for word', () => {
    const said = saidBack({ newOnes: [{
      name: 'D2V search Thursdays', updatesOn: 'search screens', brief: 'Each Thursday you share how many search screens you finished.', cadence: 'WEEKLY',
      people: [{ name: 'Aisha Abdi', email: 'aisha@kodilabs.test' }, { name: 'Faith Chepkoech', email: 'faith@kodilabs.test' }],
      targets: [{ name: 'Search screens finished', target: 6, whose: 'Aisha Abdi' }, { name: 'Search screens finished', target: 4, whose: 'Faith Chepkoech' }],
    }], changes: [], asked: 'talking', said: [] } as any);
    expect(said).toContain('Each of them will read what it is for in these words, "Each Thursday you share how many search screens you finished.", and each of them will read their own target.');
  });
});
