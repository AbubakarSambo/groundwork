import { theTargets, keepTheTargetsGiven } from './the-targets-given-at-set-up';
import { aTargetSaid } from './a-check-in-set-up-by-talking';

/* D-349M (20-day run, day 02, retest 6): Kevin's "Aisha 5 since she did the card flow, Faith 3" was said back without the reason and kept
   with assumes {}. The reason he gave is said back with Aisha's target and kept as what it assumes. */
describe('a reason given for a share at set-up is said back and kept', () => {
  const people = [{ name: 'Aisha Abdi' }, { name: 'Faith Chepkoech' }];
  const read = theTargets([
    { name: 'Payment screens done', target: 5, unit: 'screens', whose: 'Aisha Abdi', dueOn: '2027-03-19', because: 'she did the card flow.' },
    { name: 'Payment screens done', target: 3, unit: 'screens', whose: 'Faith Chepkoech', dueOn: '2027-03-19' },
  ], people);

  it('Kevin reads the reason beside Aisha’s target, and Faith’s has none', () => {
    expect(read.map(aTargetSaid)).toEqual([
      "Aisha Abdi's target is Payment screens done, 5 screens, due on Friday 19 March, because she did the card flow.",
      "Faith Chepkoech's target is Payment screens done, 3 screens, due on Friday 19 March.",
    ]);
  });

  it('the reason is kept on what Aisha’s target assumes', async () => {
    const kept: any[] = [];
    await keepTheTargetsGiven({ createObjective: async (_g, _u, dto) => { kept.push(dto); return {}; } }, 'g', 'u', read, [{ name: 'Aisha Abdi', participantId: 'p-a' }, { name: 'Faith Chepkoech', participantId: 'p-f' }]);
    expect(kept[0]).toMatchObject({ ownerParticipantId: 'p-a', target: 5, assumes: ['she did the card flow'] });
    expect(kept[1].assumes).toBeUndefined();
  });
});
