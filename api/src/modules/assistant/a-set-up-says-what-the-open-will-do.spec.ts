import { saidBack, theModelsTurn, NOTHING_YET } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';

/**
 * WHAT THE LEAD READS, BEFORE AND AFTER HER YES (20-day run, day 2: D-161, D-170, D-162, D-156, D-166).
 * The say-back reads the same invitation outcome the open will have, each person is named on their own, and the targets she gave are said
 * back and kept for each person they belong to.
 */
const way = { byEmail: true, onWhatsApp: true, whatsAppWaits: true };
const people = [
  { name: 'Faith Chepkoech', email: 'faith@kodilabs.test', phone: '+254711300005', invited: way },
  { name: 'Aisha Abdi', email: 'aisha@kodilabs.test', phone: '+254711300003', invited: way },
];
const sprint = { name: 'D2 sprint check', asks: 'how the sprint is going', brief: 'Each week you tell me how the sprint is going.', people, cadence: 'WEEKLY' as const };

describe('the say-back promises only what the open will do (D-161)', () => {
  it('says an admin has to accept it first, and never "invited by email now", where check-ins wait for an admin', () => {
    const back = saidBack({ ...NOTHING_YET, newOnes: [{ ...sprint, waitsForAnAdmin: true }], asked: 'confirm' });
    expect(back).toContain('Faith Chepkoech (faith@kodilabs.test, +254 711 300 005) and Aisha Abdi (aisha@kodilabs.test, +254 711 300 003) will be in it. An admin has to accept this check-in before anybody is invited, and then each of them will be invited by email and on WhatsApp.');
    expect(back).not.toMatch(/now/);
  });

  it('still says "by email now" where nothing waits', () => {
    expect(saidBack({ ...NOTHING_YET, newOnes: [sprint], asked: 'confirm' })).toContain('each of them will be invited by email now, and on WhatsApp at 7 in the morning.');
  });
});

describe('after the yes, each person waiting for an admin is named once (D-161, D-170)', () => {
  it('names the three Babatundes separately, with one line that it waits for an admin', () => {
    const said = whatWasDone({ kind: 'opened', groundId: 'g', label: 'D2 quality inspectors', invited: [], notInvited: [], numbersNotKept: [], waitingForAnAdmin: ['Babatunde Adeleke', 'Babatunde Nwankwo', 'Babatunde Abubakar'] });
    expect(said).toBe('I have opened "D2 quality inspectors". It waits for an admin to accept it, and nobody is invited before then. Babatunde Adeleke, Babatunde Nwankwo and Babatunde Abubakar will be invited as soon as an admin accepts it.');
    expect(said).not.toMatch(/could not be invited|Babatunde will/);
  });
});

describe('a check-in nobody else is in', () => {
  const alone = { kind: 'opened' as const, groundId: 'g', label: 'Portfolio sales', invited: [], notInvited: [], numbersNotKept: [], waitingForAnAdmin: [] };
  it('is opened, and waits for an admin where it does, and nobody is said to have been left out', () => {
    expect(whatWasDone({ ...alone, waits: true })).toBe('I have opened "Portfolio sales". It waits for an admin to accept it.');
    expect(whatWasDone(alone)).toBe('I have opened "Portfolio sales".');
    expect(whatWasDone({ ...alone, notInvited: ['Aisha was not invited. The invitation did not send.'] })).toContain('none of those people could be invited. Aisha was not invited.');
  });
});

describe('targets given at set-up (D-162, D-156, D-166)', () => {
  const roster = [
    { externalId: 'p-faith', displayName: 'Faith Chepkoech', email: 'faith@kodilabs.test', phone: '+254711300005' },
    { externalId: 'p-aisha', displayName: 'Aisha Abdi', email: 'aisha@kodilabs.test', phone: '+254711300003' },
  ];
  const turn = (targets: any[]) => theModelsTurn({ reply: 'ok', newCheckIns: [{ name: 'D2 sprint check', updatesOn: 'the sprint', people: [{ id: 'p-faith', name: 'Faith' }, { id: 'p-aisha', name: 'Aisha' }], cadence: 'WEEKLY', targets }] }, NOTHING_YET, roster as any, 'me', 'x', [])!.so.newOnes[0];

  it('keeps a split for each person, by the name People gives, and says both back', () => {
    const n = turn([{ name: 'Onboarding screens finished', target: 4, unit: 'screens', whose: 'aisha' }, { name: 'Onboarding screens finished', target: 2, unit: 'screens', whose: 'Faith' }]);
    expect(n.targets).toEqual([
      { name: 'Onboarding screens finished', target: 4, unit: 'screens', whose: 'Aisha Abdi' },
      { name: 'Onboarding screens finished', target: 2, unit: 'screens', whose: 'Faith Chepkoech' },
    ]);
    const back = saidBack({ ...NOTHING_YET, newOnes: [{ ...n, asks: 'how the sprint is going' }], asked: 'confirm' });
    expect(back).toContain("The board will track these targets.\nAisha Abdi's target is Onboarding screens finished, 4 screens.\nFaith Chepkoech's target is Onboarding screens finished, 2 screens.");
  });

  it('reads "each" as a target of their own for every person, and an unknown name as the team', () => {
    const n = turn([{ name: 'Billable hours a week', target: 30, unit: 'hours', whose: 'each' }, { name: 'Screens', target: 6, whose: 'Brian' }]);
    expect(n.targets?.map((t) => t.whose)).toEqual(['each', 'team']);
    expect(saidBack({ ...NOTHING_YET, newOnes: [{ ...n, asks: 'how it goes' }], asked: 'confirm' })).toContain('Each of them has their own target of Billable hours a week, 30 hours, counted against what each person does.');
  });

  it('says after the yes that the board tracks them', () => {
    expect(whatWasDone({ kind: 'opened', groundId: 'g', label: 'D2 sprint check', invited: [{ name: 'Aisha Abdi', byEmail: true, onWhatsApp: false }], notInvited: [], numbersNotKept: [], targetsKept: 2 }))
      .toBe('I have opened "D2 sprint check". Aisha Abdi has been invited by email. The board now tracks the 2 targets you gave.');
  });
});
