import { countTheRecord } from '../board/the-counts-behind-this';
import { howThisHasMoved } from './how-this-has-moved';
import { withNames } from './party-labels';
import { aCommitmentThatSettled } from './the-weekly-report';
import { inTheOrganisationsDay } from '../../common/the-organisations-own-day';

/**
 * WHAT A PERSON READS, WHERE EACH PAGE READS THE FACT FROM ITS OWNER (retest 24, fix plan 24, DD3). Each case is the sentence as it is served.
 */
describe('retest 24: each page reads the fact from its owner', () => {
  it('D-12-R23-04: Grace\'s called-off promise is said as called off on the board\'s counts and in the weekly, never as not kept', () => {
    const counts = countTheRecord({ checkIns: [], commitments: [{ status: 'DROPPED' }], waits: [], proof: { said: 0, proved: 0 } });
    expect(counts.says).toContain('1 commitment was made, and it was called off.');
    const two = countTheRecord({ checkIns: [], commitments: [{ status: 'DROPPED' }, { status: 'DONE' }], waits: [], proof: { said: 0, proved: 0 } });
    expect(two.says).toContain('2 commitments were made. 1 was kept and 1 was called off.');
    expect(aCommitmentThatSettled({ participantId: 'p-grace', clause: 'forward the quote', status: 'DROPPED', whenSaid: null, settledBy: 'SAID' } as any, 'Grace Chelimo'))
      .toBe('Grace Chelimo committed to forward the quote, and it was called off.');
  });

  it('D-12-R24-08: a guest is named once, with who she answers for once', () => {
    const visible = new Map([['Participant F', 'Ruth Wambui (Chemka community water committee)']]);
    const said = withNames('The next step is for you to review the minute book photo from Participant F (Chemka community water committee) on Tuesday 19 January, and confirm with Participant F.', visible, ['Participant F']);
    expect(said).toBe('The next step is for you to review the minute book photo from Ruth Wambui (Chemka community water committee) on Tuesday 19 January, and confirm with Ruth Wambui (Chemka community water committee).');
  });

  it('D-08-R18-02: Over time dates a round by the day it ended where people read it, not the UTC day', () => {
    const moved = inTheOrganisationsDay('Africa/Nairobi', () => howThisHasMoved([{ round: 1, sharedPicture: 'People saw four things differently.', divergences: [1, 2, 3, 4], takenAt: new Date('2027-01-18T22:10:00Z') }]));
    expect(moved[0].takenAt).toBe('2027-01-19');
    const evening = inTheOrganisationsDay('Africa/Nairobi', () => howThisHasMoved([{ round: 1, sharedPicture: 'x.', divergences: [], takenAt: new Date('2027-01-18T19:35:37Z') }]));
    expect(evening[0].takenAt).toBe('2027-01-18');
  });
});
