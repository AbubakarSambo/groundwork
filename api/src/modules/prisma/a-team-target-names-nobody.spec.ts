import { aTeamTargetNamesNobody, aTeamTargetsName, theNamesInTheCheckIn } from './a-team-target-names-nobody';

/* D-344M, reopened in retest 10: the team's target on D2R build Mondays held each person's share in its name. */
const PEOPLE = theNamesInTheCheckIn([
  { nameGiven: null, user: { firstName: 'Kevin', lastName: 'Mutua' } },
  { nameGiven: 'Aisha Abdi', user: { firstName: 'Aisha', lastName: 'Abdi' } },
  { nameGiven: 'Faith', user: null },
  { nameGiven: 'Halima Juma (Safi Cleaners)', user: null },
]);

describe("a team target's name names nobody", () => {
  it('keeps what the team counts and drops the split between people', () => {
    expect(aTeamTargetsName('The team ships 12 screens by 26 February, split with Aisha taking 8 and Faith taking 4.', PEOPLE))
      .toBe('The team ships 12 screens by 26 February.');
  });

  it('leaves a name that is about somebody, with no share of theirs, as it is', () => {
    expect(aTeamTargetsName('Kevin is aiming to confirm with Peter Otieno that the fee is 180,000 shillings a month.', PEOPLE)).toBe('Kevin is aiming to confirm with Peter Otieno that the fee is 180,000 shillings a month.');
    expect(aTeamTargetsName('No more than 5 stuck trucks a week across Kevin, Aisha and Faith.', PEOPLE)).toBe('No more than 5 stuck trucks a week across Kevin, Aisha and Faith.');
    expect(aTeamTargetsName('The team ships 9 screens by 26 February, with Aisha shipping 5 and Faith shipping 4.', PEOPLE)).toBe('The team ships 9 screens by 26 February.');
  });

  it('leaves a name with nobody in it as it is, and a company in brackets is not a person', () => {
    expect(aTeamTargetsName('Screens repaired', PEOPLE)).toBe('Screens repaired');
    expect(aTeamTargetsName('Safi Cleaners agree a price by Friday', PEOPLE)).toBe('Safi Cleaners agree a price by Friday');
  });

  it('is kept on every write of a team target, and never touches a person’s own', async () => {
    const readNames = async () => PEOPLE;
    const team = { groundId: 'g', name: 'Ship 12 screens; Aisha takes 8', target: 12, ownerParticipantId: null };
    const theirs = { groundId: 'g', name: 'Aisha takes 8 screens', target: 8, ownerParticipantId: 'p-aisha' };
    const p: any = await aTeamTargetNamesNobody({ model: 'GroundObjective', action: 'createMany', args: { data: [team, theirs] } }, readNames, async () => null);
    expect(p.args.data.map((r: any) => r.name)).toEqual(['Ship 12 screens', 'Aisha takes 8 screens']);
    const u: any = await aTeamTargetNamesNobody({ model: 'GroundObjective', action: 'update', args: { where: { id: 'o1' }, data: { name: 'Ship 12, Faith 4' } } }, readNames, async () => ({ groundId: 'g', ownerParticipantId: null }));
    expect(u.args.data.name).toBe('Ship 12');
  });
});
