import { inOurVoice } from './what-the-record-shows-over-time';

/* D-02-R15-05, D-02-R18-02: Achieng read "You committed to send you Powerline's written explanation" and "You committed to give you the
   reefer downtime hours". Said back to its maker, their own "you" is somebody else, so the line is quoted rather than turned. */
describe('a promise said back to its maker never makes them their own "you"', () => {
  it('leaves a promise to "send you" unturned for its maker', () => {
    expect(inOurVoice("I'll send you Powerline's written explanation for the genset", 'you')).toBeNull();
    expect(inOurVoice('I will give you the reefer downtime hours', 'you')).toBeNull();
  });
  it('still turns it for somebody else, whose "you" it is', () => {
    expect(inOurVoice('I will speak to you on Tuesday', 'them')).toBe('speak to you on Tuesday');
  });
  it('still turns a promise with no "you" in it for its maker', () => {
    expect(inOurVoice('I will send my timesheets by Friday', 'you')).toBe('send your timesheets by Friday');
  });
});
