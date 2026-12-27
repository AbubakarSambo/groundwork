import { askGroundwork } from './request-92-harness';
import { whoAnUpdateGoesTo } from './what-somebody-in-no-check-in-sends';
import { CHECK_IN_SETUP_KIND } from './a-check-in-set-up-by-talking';

/**
 * NOBODY IS PASSED THEIR OWN MESSAGE (channels month, run 10, R10-5).
 *
 * Amani is Tumaini's only admin, and his Monday set-up waited for his yes. He wrote "Morning. Joseph's email is joseph@tumaini.test and Faith is
 * faith@tumaini.test", read "Thank you. You are not in a check-in that is running, so I have passed this to Amani Otieno", and was emailed "A
 * message from Amani Otieno" about his own message. An admin is who such messages go to, so it is not passed on, and his message goes on to his
 * set-up. Everybody else is passed on as before, a lead with a set-up waiting included (run 11, R11-1).
 */
const AMANI = { id: 'p-amani', externalId: 'amani', email: 'amani@tumaini.test', linkedUserId: 'u-amani', managerExternalId: null };
const HALIMA = { id: 'p-halima', externalId: 'halima', email: 'halima@tumaini.test', linkedUserId: 'u-halima', managerExternalId: null };
const ADMINS = [{ id: 'u-amani', firstName: 'Amani', lastName: 'Otieno', email: 'amani@tumaini.test' }];

function aRoster(me: any, setUps: any[] = []) {
  return {
    person: { findFirst: jest.fn(async ({ where }: any) => (where.id ? me : null)) },
    user: { findMany: jest.fn(async () => ADMINS) },
    assistantProposal: { findMany: jest.fn(async () => setUps) },
  };
}

describe('who an update from somebody in no check-in goes to', () => {
  it('is nobody for the admin it would go to', async () => {
    expect(await whoAnUpdateGoesTo(aRoster(AMANI), 'org-t', 'p-amani')).toEqual([]);
  });

  it('is still the admin for somebody whose set-up waits on them: whether a message is for the set-up is the reading\'s to say (R11-1)', async () => {
    /* Halima had asked how often to get updates, and her billing update by email then reached nobody, and she read "the people who run Groundwork". */
    const waiting = [{ id: 'pr1', kind: CHECK_IN_SETUP_KIND, state: 'PARKED', payload: { newOnes: [{ people: [] }], changes: [], asked: 'talking', said: [] } }];
    expect(await whoAnUpdateGoesTo(aRoster(HALIMA, waiting), 'org-t', 'p-halima')).toEqual([{ first: 'Amani', name: 'Amani Otieno', email: 'amani@tumaini.test' }]);
  });

  it('is still the admin for somebody else in no check-in', async () => {
    expect(await whoAnUpdateGoesTo(aRoster(HALIMA), 'org-t', 'p-halima')).toEqual([{ first: 'Amani', name: 'Amani Otieno', email: 'amani@tumaini.test' }]);
  });
});

describe('Amani gives Joseph\'s and Faith\'s addresses while his Monday set-up waits', () => {
  it('is not told it was passed to himself, and nobody is emailed', async () => {
    const h = askGroundwork();
    const p: any = h.prisma;
    p.person.findFirst = jest.fn(async () => ({ ...AMANI, displayName: 'Amani Otieno', phone: '+254711200001' }));
    p.user.findMany = jest.fn(async () => ADMINS);
    const sent = jest.fn(async () => undefined);
    (h.service as any).email = { sendTheAssistantsReply: sent };
    const said = await (h.service as any).passedToWhoTheyReportTo('org-t', 'p-amani', "Morning. Joseph's email is joseph@tumaini.test and Faith is faith@tumaini.test");
    expect(said).toBeNull();
    expect(sent).not.toHaveBeenCalled();
  });
});
