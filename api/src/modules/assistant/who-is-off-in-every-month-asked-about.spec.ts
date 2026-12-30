import { thePeriodAskedAbout } from './the-period-asked-about';
import { whoIsAwaySaid } from './your-own-requests-asked-about';

/**
 * WHO IS OFF IN EVERY MONTH ASKED ABOUT, AND WHO STANDS IN (fix round 27, AB: D-13-R27-01). Clare asked "Who from field operations is off
 * in June and July, and who is covering Daniel's Apac visits?" and read only June, with nothing on Brian standing in for Daniel on both.
 */
const TODAY = new Date('2027-01-21T09:00:00Z');

describe('who is off in June and July', () => {
  it('the period is both months, said as both', () => {
    const p = thePeriodAskedAbout('Who from field operations is off in June and July, and who is covering Daniel\'s Apac visits?', TODAY);
    expect(p.from.toISOString().slice(0, 10)).toBe('2027-06-01');
    expect(p.to.toISOString().slice(0, 10)).toBe('2027-07-31');
    expect(p.said).toBe('in June and July');
  });
  it('one month named is that month, as before', () => {
    const p = thePeriodAskedAbout('Who is off in July?', TODAY);
    expect([p.from.toISOString().slice(0, 10), p.to.toISOString().slice(0, 10), p.said]).toEqual(['2027-07-01', '2027-07-31', 'in July']);
  });
  it('Clare reads both stretches of Daniel\'s leave and who stands in for him', () => {
    const p = thePeriodAskedAbout('Who is off in June and July?', TODAY);
    expect(whoIsAwaySaid([
      { name: 'Daniel Ochieng', startsOn: '2027-06-14', endsOn: '2027-06-18', standIn: 'Brian Mugisha' },
      { name: 'Daniel Ochieng', startsOn: '2027-07-07', endsOn: '2027-07-08', standIn: 'Brian Mugisha' },
    ], p, 'your team')).toBe([
      'One person is off in June and July, from approved leave.',
      'Daniel Ochieng is off from Monday 14 June to Friday 18 June. Brian Mugisha is standing in for Daniel.',
      'Daniel Ochieng is off from Wednesday 7 July to Thursday 8 July. Brian Mugisha is standing in for Daniel.',
    ].join('\n'));
  });
});
