import { askGroundwork } from './request-92-harness';
import { CARRY } from '../conversation/what-was-sent-through-groundwork';

/**
 * MERCY'S ASK KNOWS WHAT LILIAN PASSED TO HER (20-day run, retest 16, D-12-R16-09). On 17 January Lilian's answer about the float form was
 * passed to Mercy through Groundwork, and Ask then offered Mercy "a reminder to call Lilian Chebet about the float form": her Ask facts read
 * only the messages she sent. They read the messages passed to her too, which are her own, and never somebody else's.
 */
const MERCY = 'u-mercy';
const LILIAN = 'u-lilian';
const ROWS = [
  { id: 'c1', principalUserId: LILIAN, createdAt: new Date('2027-01-17T09:10:00Z'), details: { words: 'The float form was retyped on Monday and I carried it to finance on Tuesday.', to: { userId: MERCY }, went: 'whatsapp', confirmedAt: '2027-01-17T09:10:00Z' } },
  { id: 'c2', principalUserId: MERCY, createdAt: new Date('2027-01-16T07:00:00Z'), details: { words: 'Please ask Janet to send her leave form.', to: { userId: LILIAN }, went: 'whatsapp', confirmedAt: '2027-01-16T07:00:00Z' } },
  { id: 'c3', principalUserId: LILIAN, createdAt: new Date('2027-01-17T09:20:00Z'), details: { words: 'Brian, the till count is short by 300.', to: { userId: 'u-brian' }, went: 'whatsapp', confirmedAt: '2027-01-17T09:20:00Z' } },
];

function mercysAsk() {
  const h = askGroundwork({ userId: MERCY, displayName: 'Mercy Jeptoo' });
  const p: any = h.prisma;
  const asked: any[] = [];
  p.persistentJob = {
    findMany: jest.fn(async (q: any) => {
      asked.push(q.where);
      const whose = q.where.OR ?? [];
      const mine = (r: any) => whose.some((w: any) => (w.principalUserId && r.principalUserId === w.principalUserId) || (w.details && r.details.to.userId === w.details.equals));
      return ROWS.filter((r) => q.where.kind?.startsWith === CARRY ? mine(r) : false);
    }),
  };
  p.user.findMany = jest.fn(async () => [{ id: MERCY, firstName: 'Mercy', lastName: 'Jeptoo' }, { id: LILIAN, firstName: 'Lilian', lastName: 'Chebet' }, { id: 'u-brian', firstName: 'Brian', lastName: 'Ouma' }]);
  return { service: h.service as any, asked };
}

describe('what Mercy\'s Ask reads about messages through Groundwork', () => {
  it('holds Lilian\'s answer passed to her, and what she sent, and nothing passed to anybody else', async () => {
    const { service } = mercysAsk();
    const blocks = await service.whereYouStand('org-a', 'u-1', MERCY, 'What do I still need to do about the float form?');
    const block = blocks.find((b: any) => /WHAT PEOPLE TOLD YOU THROUGH IT/.test(b.fileName));
    console.log(`WHAT MERCY'S ASK READS\n${block?.content}`);
    expect(block?.content).toContain('Lilian Chebet told you through Groundwork: "The float form was retyped on Monday and I carried it to finance on Tuesday."');
    expect(block?.content).toContain('you told Lilian Chebet: "Please ask Janet to send her leave form."');
    expect(block?.content).toContain('You have sent 1 message through Groundwork.');
    expect(block?.content).not.toContain('till count');
  });
});
