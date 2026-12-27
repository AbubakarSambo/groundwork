import { theSessionAndItsCount } from './this-sessions-count';

/**
 * THE COUNT READS WHO HAS STARTED, NOT ONLY WHO HAS FINISHED (D-01-R5-01, D-02-R4-01). Kevin's board read "No check-in is done yet. Nobody
 * has checked in yet." while Wanza's emailed answers were being read. The one count already knew she had started; the sentence now says it.
 */
const NOW = new Date('2027-01-15T11:40:00Z');
const person = (id: string, over: any = {}) => ({
  id, userId: `u-${id}`, partyType: 'PARTICIPANT', managingOnly: false, cameThroughTheLink: false, acceptedAt: new Date('2027-01-14'),
  invitedAt: new Date('2027-01-14'), inviteTokenExpiresAt: null, nameGiven: null, email: `${id}@office.test`,
  user: { firstName: id.charAt(0).toUpperCase() + id.slice(1), lastName: 'Kioko' }, ...over,
});
const row = (participantId: string, status: string, answered: boolean, over: any = {}) => ({
  participantId, sessionNumber: 1, status, isSetup: false, availableFrom: new Date('2027-01-15T08:00:00Z'), startedAt: answered ? new Date('2027-01-15T11:20:00Z') : null,
  completedAt: status === 'COMPLETED' ? new Date('2027-01-15T11:30:00Z') : null, closedReason: null,
  turns: answered ? [{ id: `t-${participantId}`, role: 'PERSON', createdAt: new Date('2027-01-15T11:21:00Z') }] : [], ...over,
});
const GROUND = { scenario: 'PULSE_CHECK', timelineDays: 7, cadence: 'WEEKLY', runsUntilEnded: false };
const KEVIN = person('kevin', { partyType: 'INITIATOR' });
const said = (people: any[], rows: any[]) => theSessionAndItsCount({ sent: null, participants: people, checkIns: rows, ...GROUND }, { now: NOW, names: { readerUserId: 'u-kevin' } }).count.says;

describe('the count, as the lead reads it, while somebody has answered and not finished', () => {
  it('Kevin reads that Wanza has started, never that nobody has checked in', () => {
    const says = said([KEVIN, person('wanza')], [{ ...row('kevin', 'COMPLETED', true), isSetup: true }, row('wanza', 'IN_PROGRESS', true)]);
    expect(says).toBe('The one person in it has started the first check-in and not finished yet.');
  });
  it('with more than one, the lead reads who has started by name', () => {
    const says = said([KEVIN, person('wanza'), person('baraka')], [{ ...row('kevin', 'COMPLETED', true), isSetup: true }, row('wanza', 'IN_PROGRESS', true), row('baraka', 'NOT_STARTED', false)]);
    expect(says).toBe('Nobody has finished the first check-in yet; Wanza has started and not finished yet, and Baraka hasn’t started yet.');
  });
  it('nobody with an answer of their own still reads that nobody has checked in', () => {
    expect(said([KEVIN, person('wanza')], [{ ...row('kevin', 'COMPLETED', true), isSetup: true }, row('wanza', 'NOT_STARTED', false)])).toBe('Nobody has answered the first check-in yet.');
  });
});
