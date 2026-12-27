import { theLeadActions, type WhoIsReading } from './the-switchboards-own-sections';

/**
 * (Final check, 9 October.) Today read "You need to find out who can provide what happens if the person you are handing over to is not on
 * the ward that A colleague is waiting for": the plain words for somebody the reader may not name were put into the middle of the
 * sentence with their capital. Inside a sentence they are "a colleague", and at the start of one they are "A colleague".
 */
const reader = (name: string | null): WhoIsReading => ({
  meId: 'p-lead', mayReadEveryone: true, theLeadsId: 'p-lead',
  personMayBeRead: () => true, handoffMayBeRead: () => true, commitmentMayBeRead: () => true,
  nameOf: (id) => (id === 'p-aisha' ? name : null),
  aColleague: () => 'A colleague',
});
const wait: any = { id: 'd1', fromParticipantId: 'p-aisha', onParticipantId: null, onLabel: null, what: 'the escalation process', status: 'WAITING', triedSaid: null, escalatedAt: null, dueSaid: null, dueOn: null, clearedAt: null, createdAt: '2026-09-16T09:00:00Z' };

describe('somebody the reader may not name, inside a sentence', () => {
  it('is "a colleague", and not "A colleague", after "that"', () => {
    const says = theLeadActions([], [wait], 1, [], reader(null)).map((a) => a.says);
    expect(says).toEqual(['You need to find out who can provide the escalation process that a colleague is waiting for, because nobody has been named yet.']);
  });
  it('is a name, as written, where the reader may name them', () => {
    const says = theLeadActions([], [wait], 1, [], reader('Aisha Wanjiku')).map((a) => a.says);
    expect(says).toEqual(['You need to find out who can provide the escalation process that Aisha Wanjiku is waiting for, because nobody has been named yet.']);
  });
});

/* Retest 14, D-08-R14-01 (R9-08). Kamau and Neema wait on Amani for the one dhow details; the waits writer names the thing once, so the lead
   reads one row naming both, under the first wait, which the thing's risk is about. A different thing is its own row. */
describe('two people waiting on the lead for one thing', () => {
  const amani: WhoIsReading = {
    meId: 'p-amani', mayReadEveryone: true, theLeadsId: 'p-amani',
    personMayBeRead: () => true, handoffMayBeRead: () => true, commitmentMayBeRead: () => true,
    nameOf: (id) => ({ 'p-kamau': 'Kamau Njoroge', 'p-neema': 'Neema Mwakio', 'p-nia': 'Nia Wekesa' } as Record<string, string>)[id] ?? null,
    aColleague: () => 'A colleague',
  };
  const on = (id: string, from: string, what: string, at: string): any => ({ ...wait, id, fromParticipantId: from, onParticipantId: 'p-amani', what, createdAt: at });
  it('is one row naming both, and another thing is its own row', () => {
    const actions = theLeadActions([], [
      on('d-neema', 'p-neema', 'the dhow trip prices and the sunset tour times', '2027-01-17T08:47:00Z'),
      on('d-kamau', 'p-kamau', 'the dhow trip prices and the sunset tour times', '2027-01-16T08:51:00Z'),
      on('d-nia', 'p-nia', "Baraka's reshoot of the sunset photos", '2027-01-16T13:24:00Z'),
    ], 1, [], amani);
    expect(actions.map((a) => [a.id, a.says])).toEqual([
      ['waiting-on-the-lead-d-kamau', 'You need to get back to Kamau Njoroge and Neema Mwakio, who are waiting on you for the dhow trip prices and the sunset tour times.'],
      ['waiting-on-the-lead-d-nia', "You need to get back to Nia Wekesa, who is waiting on you for Baraka's reshoot of the sunset photos."],
    ]);
  });
});
