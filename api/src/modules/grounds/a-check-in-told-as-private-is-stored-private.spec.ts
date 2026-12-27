import { GroundMode, GroundScenario } from '@prisma/client';
import { theModeAtTheSave, theLeadAskedForPrivacy } from './the-mode-at-the-save';
import { theTellingHolds, whatAParticipantIsToldAboutThis } from './what-a-participant-is-told-about-this';
import { whatSomeoneWhoDoesNotRunItReads } from './what-someone-who-does-not-run-it-reads';

/*
 * D-10-01 (20-day run, day 10, Amani's "S10 Break-in" and "S10 Kito and Wambui"). The people taking part were told "This is a one-time,
 * private check-in", the check-ins were stored SHARED from the situation's default, and People and setup said each other's check-ins are
 * seen with names once the report is shared. The mode is set once at the save, from the lead's own words first, and the telling never says
 * who sees the answers, so the page, which reads the stored mode, is the one place that says it.
 */
describe('D-10-01: a check-in the lead asked to keep private is stored private, and the telling never promises who sees what', () => {
  it('Amani asks for each account on its own: stored PRIVATE, whatever the situation’s default', () => {
    expect(theModeAtTheSave({ scenario: GroundScenario.ACUTE_SHOCK, brief: 'The break-in at the Malindi office. I want each person’s account privately, before we decide anything.' })).toBe(GroundMode.PRIVATE);
    expect(theModeAtTheSave({ scenario: GroundScenario.OPEN_READ, brief: 'Kito and Wambui see the client handover differently. Hear each one separately.' })).toBe(GroundMode.PRIVATE);
  });

  it('retest 1: her own words win over the mode set-up handed in, in the words she typed and in the brief written to the people', () => {
    const herWords = 'Set up R10 Studio break-in: Kito, Wambui and Baraka each tell me on their own what they noticed and what they need to keep working. Daily for the next two weeks. I don\'t want them reading each other\'s answers.';
    expect(theModeAtTheSave({ scenario: GroundScenario.ACUTE_SHOCK, mode: GroundMode.SHARED, leadsOwnWords: [herWords] })).toBe(GroundMode.PRIVATE);
    expect(theModeAtTheSave({ scenario: GroundScenario.ACUTE_SHOCK, mode: GroundMode.SHARED, brief: 'Each day you tell Amani on your own what you noticed about the studio break-in. Only Amani sees your answers.' })).toBe(GroundMode.PRIVATE);
    expect(theLeadAskedForPrivacy('Weekly stock counts for the Gulu store, with the totals on the board.')).toBe(false);
  });

  it('retest 1: the telling served to the people never says who sees the answers; the stored mode says it', () => {
    expect(whatSomeoneWhoDoesNotRunItReads({ toldToParticipants: 'Each day you tell Amani on your own what you noticed about the studio break-in and what you need to keep working. Only Amani sees your answers.', scenario: 'ACUTE_SHOCK' }))
      .toBe('Each day you tell Amani on your own what you noticed about the studio break-in and what you need to keep working.');
    expect(whatAParticipantIsToldAboutThis(null, [], { told: 'This is about the break-in. Only Amani sees your answers.' })).toBe('This is about the break-in.');
  });

  /* Changed in fix round 2 (D-10-01 retest 1): a handed-in SHARED used to beat the lead's words asking for privacy. Her words now win; a handed-in mode is kept only where they ask nothing. */
  it('a set-up that chose a mode keeps it where her words ask nothing, and words that ask nothing keep the situation’s default', () => {
    expect(theModeAtTheSave({ scenario: GroundScenario.ACUTE_SHOCK, mode: GroundMode.SHARED, brief: 'The break-in at the office.' })).toBe(GroundMode.SHARED);
    expect(theModeAtTheSave({ scenario: GroundScenario.COHORT_CHECK, brief: 'Weekly sales numbers.' })).toBe(GroundMode.PRIVATE);
    expect(theModeAtTheSave({ scenario: GroundScenario.OKR_ALIGNMENT, brief: 'Weekly sales numbers for the coast team.' })).toBe(GroundMode.SHARED);
  });

  it('Kito reads what the break-in check-in is about, and no promise of privacy', () => {
    const told = theTellingHolds('This is a one-time, private check-in about the break-in at the Malindi office. It is for setting out what you saw on the night of the break-in.', { about: 'break-in Malindi office night', rounds: 1 });
    expect(told).toBe('It is for setting out what you saw on the night of the break-in.');
  });
});
