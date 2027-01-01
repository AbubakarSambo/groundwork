import { theWorkPlan, theTimeline, type WhoIsReading, type ACommitment } from './the-switchboards-own-sections';
import { sinceADay } from '../engagement/the-direct-morning';
import { theFactSaid } from '../account/the-facts-said';
import { theWaitsAsTheAccountReadsThem } from '../account/the-account';

/**
 * R9-08, AS AMANI READS IT (20-day run, retest 13, D-08-R13-02). Three sentences on the brochure board were not whole:
 *  - "Zawadi Ochieng said they would the whole layout ready for their review by Friday 12 February": her words were a piece with no verb,
 *    and the record held what she meant, "Have the whole ... layout ready";
 *  - "On 16 January, Otieno Barasa made a commitment, which is in the record.": his "I expect both pages done by Tuesday 26 January if I
 *    get those." could not be said in Groundwork's voice, so the timeline said nothing;
 *  - "Faith has been waiting on you since 17 January", read on 17 January.
 */
const ZAWADI = 'p-zawadi';
const OTIENO = 'p-otieno';
const promise = (c: Partial<ACommitment>): ACommitment => ({
  id: 'c', participantId: ZAWADI, text: '', whenSaid: null, theySaidIt: true, status: 'UNKNOWN', source: 'CHECK_IN', statedInSession: null, saidAgainIn: [],
  settledBy: null, settledAt: null, saidWordForWord: true, whenSaidWordForWord: true, createdAt: new Date('2027-01-16T05:14:06Z'), ...c,
});
const amani: WhoIsReading = {
  meId: 'p-amani', mayReadEveryone: true, theLeadsId: 'p-amani',
  personMayBeRead: () => true, handoffMayBeRead: () => true, commitmentMayBeRead: () => true,
  nameOf: (id: string) => (id === ZAWADI ? 'Zawadi Ochieng' : id === OTIENO ? 'Otieno Barasa' : id === 'p-amani' ? 'You' : null), aColleague: () => 'A colleague',
} as WhoIsReading;

const LAYOUT = promise({ id: 'c-layout', text: 'the whole layout ready for their review', action: 'Have the whole Shela Dunes Guesthouse brochure layout ready for Shela Dunes Guesthouse review by Friday 12 February', whenSaid: 'by Friday 12 February' });
const BOTH_PAGES = promise({ id: 'c-both', participantId: OTIENO, text: 'I expect both pages done by Tuesday 26 January if I get those.', whenSaid: 'by Tuesday 26 January', createdAt: new Date('2027-01-16T16:37:57Z') });

describe('the R9-08 brochure board, as Amani reads it', () => {
  it("Zawadi's promise is a whole sentence with its verb, and her words beside it", () => {
    const [row] = theWorkPlan([LAYOUT], 1, amani);
    console.log(`WHAT AMANI READS IN THE PLAN\n${row.says}`);
    expect(row.says).toContain('Zawadi Ochieng said they would have the whole Shela Dunes Guesthouse brochure layout ready for Shela Dunes Guesthouse review by Friday 12 February.');
    expect(row.says).not.toMatch(/would the whole layout/);
  });

  it("Otieno's promise is on the timeline in his own words, never as a commitment that \"is in the record\"", () => {
    const events = theTimeline([BOTH_PAGES], [], [], null, amani);
    console.log(`WHAT AMANI READS ON THE TIMELINE\n${events.map((e) => e.says).join('\n')}`);
    expect(events.map((e) => e.says)).toEqual(['On 16 January 2027, Otieno Barasa said, "I expect both pages done by Tuesday 26 January if I get those."']);
    expect(JSON.stringify(events)).not.toMatch(/which is in the record/);
  });

  it('to a reader who does not read exact words, a promise that cannot be said in our voice is left to the work plan', () => {
    expect(theTimeline([BOTH_PAGES], [], [], null, { ...amani, readsExactWords: false } as WhoIsReading)).toEqual([]);
  });

  it("Faith's wait, read the day it began, is waiting since today, never since that day's own date", () => {
    expect(sinceADay('2027-01-17', '2027-01-17')).toBe('since today');
    expect(sinceADay('2027-01-16', '2027-01-17')).toBe('since yesterday');
    /* Said by the one renderer since 24 December (one-source plan, step 4, part 3): the day it began in full, never that day's figures. */
    const wait = { id: 'w-faith', fromParticipantId: 'p-faith', onParticipantId: 'p-amani', onLabel: null, what: 'the 2027 room rates, the child policy and the deposit terms', status: 'WAITING', createdAt: new Date('2027-01-17T08:00:00Z') };
    const said = theFactSaid({ fact: 'wait', ref: 'w-faith' }, { waits: theWaitsAsTheAccountReadsThem([wait]), items: [], people: [], asOf: new Date('2027-01-17T10:00:00Z') } as any, new Map([['p-faith', 'Faith'], ['p-amani', 'you']]));
    console.log(`WHAT AMANI READS IN HIS MORNING\n${said}`);
    expect(said).toBe('Faith is waiting on you for the 2027 room rates, the child policy and the deposit terms, since at least Sunday 17 January');
  });
});
