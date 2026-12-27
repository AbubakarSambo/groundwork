import { whatWasPassedOnInTheCheckIn, theMessagesSentThroughGroundwork } from './what-was-sent-through-groundwork';
import { theRoom } from '../reports/the-judgement-over-the-answers';

/**
 * A MESSAGE PASSED THROUGH GROUNDWORK IS SOMETHING ITS SENDER SAID IN THAT CHECK-IN (20-day run, retest 17, D-12-R17-04).
 *
 * On S3-12 Lilian answered Mercy about the float form only by a message passed through Groundwork: "I will retype it on Monday and carry it to
 * the sub-county finance officer on Tuesday." The risk writer read it; the judgement and What to do did not, and told Lilian that Mercy was
 * waiting for her to decide. Only the sender, the receiver and the check-in's lead may read it.
 */

const LILIAN = { id: 'p-lilian', userId: 'u-lilian', leftAt: null };
const MERCY = { id: 'p-mercy', userId: 'u-mercy', leftAt: null };
const PETER = { id: 'p-peter', userId: 'u-peter', leftAt: null };
const GROUND = { organizationId: 'org-s3', participants: [LILIAN, MERCY, PETER] };
const WORDS = 'I will retype it on Monday and carry it to the sub-county finance officer on Tuesday.';
const CARRIES = [
  { id: 'c1', kind: 'carry:1', state: 'done', organizationId: 'org-s3', principalUserId: 'u-lilian', createdAt: new Date('2027-01-17T11:00:00Z'), details: { words: WORDS, to: { userId: 'u-mercy' }, went: 'whatsapp' } },
  /* One to somebody outside this check-in is not said in it. */
  { id: 'c2', kind: 'carry:2', state: 'done', organizationId: 'org-s3', principalUserId: 'u-lilian', createdAt: new Date('2027-01-17T12:00:00Z'), details: { words: 'See you at the depot.', to: { userId: 'u-elsewhere' }, went: 'whatsapp' } },
];

/* The where clause as the database applies it. */
function matches(c: any, where: any): boolean {
  if (where.organizationId && c.organizationId !== where.organizationId) return false;
  if (where.state && c.state !== where.state) return false;
  if (where.kind?.startsWith && !c.kind.startsWith(where.kind.startsWith)) return false;
  if (where.principalUserId && c.principalUserId !== where.principalUserId) return false;
  if (Array.isArray(where.OR)) return where.OR.some((o: any) => (o.principalUserId ? c.principalUserId === o.principalUserId : c.details?.to?.userId === o.details?.equals));
  return true;
}
const db: any = {
  persistentJob: { findMany: async (q: any) => CARRIES.filter((c) => matches(c, q.where)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()) },
  scheduledEmail: { findMany: async () => [] },
};

describe('a message passed through Groundwork is something its sender said in that check-in (D-12-R17-04)', () => {
  it('is read for the check-in by who sent it and who it went to, both people in it', async () => {
    expect(await whatWasPassedOnInTheCheckIn(db, GROUND)).toEqual([
      /* Changed 26 December: each carries the message's id, so the item's reading can name the message that ends a wait on an item. */
      { id: 'c1', byParticipantId: 'p-lilian', toParticipantId: 'p-mercy', on: new Date('2027-01-17T11:00:00Z'), words: WORDS },
    ]);
  });

  it('the lead reads it in her judgement, in the block of the person who said it', () => {
    const room = theRoom([
      { who: 'you', isLead: true, role: null, finding: null, patterns: [], openCommitments: [], passedOn: [`on 17 January, to Mercy: "${WORDS}"`] },
      { who: 'Mercy', isLead: false, role: null, finding: null, patterns: [], openCommitments: [] },
    ], [], 1);
    expect(room).toContain('what they passed to somebody in this check-in through Groundwork, which is something they said in it:');
    expect(room).toContain(`on 17 January, to Mercy: "${WORDS}"`);
    expect(room.indexOf(WORDS)).toBeLessThan(room.indexOf('--- Mercy'));
  });

  it('the sender and the receiver read it as their own, and another participant never does', async () => {
    expect((await theMessagesSentThroughGroundwork(db, { organizationId: 'org-s3', withUserId: 'u-lilian' })).map((m) => m.words)).toContain(WORDS);
    expect((await theMessagesSentThroughGroundwork(db, { organizationId: 'org-s3', withUserId: 'u-mercy' })).map((m) => m.words)).toEqual([WORDS]);
    expect(await theMessagesSentThroughGroundwork(db, { organizationId: 'org-s3', withUserId: 'u-peter' })).toEqual([]);
  });
});
