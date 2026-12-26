import { theInvitationDirectly } from './the-direct-words';
import { whenItAsks } from '../participants/when-it-asks';

/**
 * AN INVITATION CARRIES THE START AND THE WORDS THE LEAD WAS SHOWN (20-day run day 02, D-187, D-213, D-207). Patrick was told his people
 * would read "Each Tuesday you share progress on the Q1 field plan ..." starting on Tuesday 19 January; Grace read "About ten minutes every
 * Tuesday, from 8am, until 31 March" and none of those words.
 */
describe('Grace’s invitation to D2R Field plan, as she reads it', () => {
  const schedule = whenItAsks({ cadence: 'WEEKLY', cadenceAnchorDay: 2, label: null, starts: new Date('2027-01-19T05:00:00Z'), until: new Date('2027-03-31T12:00:00Z'), timeZone: 'Africa/Nairobi' });
  const forWhat = 'Each Tuesday you share progress on the Q1 field plan. Nobody travels without a signed advance form.';
  const mail = theInvitationDirectly({ hello: '<p>Hi Grace,</p>', from: 'Patrick', label: 'D2R Field plan', schedule, forWhat, joining: '', noteHtml: '', url: 'https://x', whatsApp: '', stopLine: '' });
  const text = mail.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  it('says when it starts, and its end', () => {
    expect(schedule).toMatch(/^It asks every Tuesday, from 8am, starting on Tuesday 19 January( 2027)?, until 31 March( 2027)?, and takes about ten minutes\.$/);
    expect(text).toContain('starting on Tuesday 19 January');
  });

  it('carries the words Patrick was told she would read', () => {
    expect(text).toContain(forWhat);
  });

  it('with no start still to come and no words, it reads as before', () => {
    const plain = theInvitationDirectly({ hello: '', from: 'Kevin', label: 'D2R build Mondays', schedule: null, joining: '', noteHtml: '', url: 'https://x', whatsApp: '', stopLine: '' });
    expect(plain).not.toContain('starting on');
    /* Changed for D-312A: the invitation mail says the invitation page's own sentence ("X invited you to the Y check-in"), never "what you are seeing ... from where you sit". */
    expect(plain).toContain('Kevin invited you to the D2R build Mondays check-in.');
  });
});
