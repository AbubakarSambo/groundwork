import { theModelsTurn, theTimeMoved, aTimeSaid, NOTHING_YET, type ALiveCheckIn } from './a-check-in-set-up-by-talking';
import { theyAreInvitedToCheckIns } from './the-people-page-by-asking';
import { theWelcome } from '../whatsapp/what-goes-to-a-phone';
import { THE_REPLY_LINE } from '../email/the-direct-words';

/**
 * PEOPLE INVITED, WELCOMED AND A CHECK-IN MOVED, ALL BY MESSAGE (the 19 December demo run, issue 5). An admin's team list with names, numbers and areas
 * goes to the conversation that adds people to check-ins; a time she asks for is read onto the check-in she names; and each person invited
 * reads one welcome that says who asked, what for, when, and how to answer.
 */
describe('people are invited, welcomed and a check-in moved by message', () => {
  const federal: ALiveCheckIn = { id: 'g1', label: 'Federal requests', brief: 'Federal requests and their replies.', cadence: 'DAILY', opensAt: null, people: [] };

  it('a team given by name, number and area is for check-ins; addresses alone join the organisation', () => {
    expect(theyAreInvitedToCheckIns({ emails: [], toACheckIn: true }, 'Please invite our team.')).toBe(true);
    expect(theyAreInvitedToCheckIns({ emails: ['a@x.test'], toACheckIn: false }, 'Invite a@x.test')).toBe(false);
    /* No reading: a typed address is the organisation's invitation, anything else is asked about in the set-up. */
    expect(theyAreInvitedToCheckIns(null, 'Comfort Adaji, +234 803 000 0000, inventory')).toBe(true);
    expect(theyAreInvitedToCheckIns(null, 'Invite a@x.test')).toBe(false);
  });

  it('a time asked for on a check-in she may change is a change to it, said plainly', () => {
    const read = theModelsTurn({ reply: 'ok', plainlyAsked: true, changes: [{ checkIn: 1, opensAt: '09:00' }] }, NOTHING_YET, [], 'me', 'Send the Federal liaison question at 9am.', [federal]);
    expect(read?.so.changes[0]).toMatchObject({ checkInId: 'g1', opensAt: { to: '09:00', from: null } });
    expect(theTimeMoved('Federal requests', read!.so.changes[0].opensAt!, true)).toBe('Done. The "Federal requests" question will now go out at 9am instead of 8am, from its next check-in.');
  });

  it('a time that is not a time, or the same time, changes nothing', () => {
    expect(theModelsTurn({ reply: 'ok', changes: [{ checkIn: 1, opensAt: '9am' }] }, NOTHING_YET, [], 'me', 'x', [federal])?.so.changes).toEqual([]);
    expect(theModelsTurn({ reply: 'ok', changes: [{ checkIn: 1, opensAt: '08:00' }] }, NOTHING_YET, [], 'me', 'x', [federal])?.so.changes).toEqual([]);
    expect(aTimeSaid('13:30')).toBe('1:30pm');
  });

  it('the welcome says who asked, what for, when, and how to answer, in full sentences', () => {
    const w = theWelcome({ firstName: 'Tunde', label: 'Federal liaison', from: 'Patience', organisation: 'Halden', forWhat: 'Each weekday you tell Fatima what moved on federal requests.', schedule: 'It asks about Federal liaison every weekday, Monday to Friday, from 9am, and takes about ten minutes.', openNow: false });
    expect(w.text).toBe('Hi Tunde. Patience invited you to the Federal liaison check-in at Halden. Each weekday you tell Fatima what moved on federal requests. It asks about Federal liaison every weekday, Monday to Friday, from 9am, and takes about ten minutes. You can answer here with a message, a photo, a voice note or a document, and you can forward me a letter or a message too. I will write to you here when your first check-in opens.');
    expect(w.kind).toBe('welcome');
    expect(w.params).toEqual(['Halden', w.text]);
    /* Open now, it is that round's opening, so the opening is never sent a second time. */
    const open = theWelcome({ firstName: 'Tunde', label: 'Federal liaison', from: 'Patience', organisation: 'Halden', openNow: true });
    expect(open.kind).toBe('checkin-open');
    expect(open.text).toMatch(/Your first check-in is open now, so reply here whenever you are ready\.$/);
    expect(open.text).not.toMatch(/:/);
  });

  it('the email invitation says a photo, a document or a forwarded email works', () => {
    expect(THE_REPLY_LINE).toMatch(/attach a photo or a document, or forward an email/);
  });
});
