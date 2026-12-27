import { saidBack } from './a-check-in-set-up-by-talking';

/*
 * A SET-UP MADE IN ASK OR ON WHATSAPP SAYS WHICH BOARD IT GETS (Hafsah, 17 December 2026: never the generic board). The say-back names the
 * board in the set-up page's own sentence (entry/what-setup-knows.ts theBoardSaidBack), and says the lead can change it.
 */
const aSetUp = (n: Record<string, any>) => ({ newOnes: [{
  name: 'D2X2 Port Elizabeth rail', updatesOn: 'wagons that missed the rail slot', brief: 'Each fortnight you share how many wagons missed the Port Elizabeth rail slot.', cadence: 'FORTNIGHTLY',
  people: [{ name: 'Sophie Clarke', email: 'sophie@baraka.test' }, { name: 'Sipho Dlamini', email: 'sipho@transnet.test' }],
  ...n,
}], changes: [], asked: 'talking', said: [] } as any);

describe('a set-up made by talking says which board it gets', () => {
  it('as Thabo, setting up Port Elizabeth rail: the board read from it, by name, and that he can change it', () => {
    expect(saidBack(aSetUp({ kindOfWork: 'distribution operations', scenario: 'TEAM_UPDATES' }))).toContain(
      'It gets the board for distribution operations, because that fits what it tracks. You can change it on the People page. ',
    );
  });
  it('with no kind read yet: the board that fits is picked as soon as it is saved, never the generic one', () => {
    expect(saidBack(aSetUp({ scenario: 'TEAM_UPDATES' }))).toContain('Groundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.');
  });
  it('a new hire has a board of its own, so nothing is said about a board', () => {
    expect(saidBack(aSetUp({ scenario: 'NEW_HIRE' }))).not.toMatch(/board/);
  });
});
