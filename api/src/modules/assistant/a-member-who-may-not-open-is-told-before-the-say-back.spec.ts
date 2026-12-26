import { askGroundwork, textOf } from './request-92-harness';
import { CANNOT_OPEN } from '../grounds/who-may-open-a-check-in';

/**
 * A MEMBER WHO MAY NOT OPEN A CHECK-IN IS TOLD SO BEFORE ANYTHING IS SAID BACK (20-day run day 01, D-090), AS MERCY READS IT.
 *
 * Mercy is a member of Kodi Labs, where only named leads open check-ins. On WhatsApp she asked for a one-time check-in with Kevin about the
 * newsletter draft, read the whole say-back ending "Shall I open it?", said yes, and only then read "I could not open". The one rule on who
 * may open a check-in (GroundsService.mayOpenHere) is now read before the say-back, so she reads the refusal first and nothing waits for a
 * yes that cannot be given.
 */
const HER_WORDS = 'Can you set up a one-time check-in with Kevin about the newsletter draft? I want his view by Wednesday.';
const NEWSLETTER = { name: 'Newsletter draft', updatesOn: 'the newsletter draft', people: [{ name: 'Kevin Mutua', email: 'kevin@kodilabs.test' }], cadence: 'ONE_TIME' };

function mercy(rule: { may: true; waits: boolean } | { may: false; because: string }) {
  const mayOpenHere = jest.fn(async () => rule);
  const h = askGroundwork({ groundsService: { mayOpenHere }, engine: { extract: jest.fn(async () => ({ reply: 'Who else?', newCheckIns: [NEWSLETTER] })), respond: jest.fn(async () => '') } });
  const p: any = h.prisma;
  const rows: any[] = [];
  p.person.findFirst = jest.fn(async () => ({ id: 'p-mercy', externalId: 'mercy', displayName: 'Mercy Wambui', active: true, linkedUserId: 'u-mercy', email: 'mercy@kodilabs.test' }));
  p.person.findMany = jest.fn(async () => [{ externalId: 'kevin', displayName: 'Kevin Mutua', email: 'kevin@kodilabs.test', phone: null, title: null, department: null, managerExternalId: null }]);
  p.ground.findMany = jest.fn(async () => []);
  p.organization.findUnique = jest.fn(async () => ({ whatsappAddOnOn: false }));
  p.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${rows.length + 1}`, state: 'PARKED', ...data }; rows.push(r); return r; });
  const service: any = h.service;
  service.theSituationAndKindSheMeans = jest.fn(async () => ({}));
  return { service, rows, mayOpenHere };
}

describe('Mercy, a member, asks for a check-in where only named leads open them', () => {
  it('reads the refusal first, with no say-back and nothing waiting for her yes', async () => {
    const m = mercy({ may: false, because: CANNOT_OPEN });
    const said = textOf(await m.service.theNextSetUpTurn('org-kodi', 'mercy', null, HER_WORDS, false));
    console.log(`WHAT MERCY READS\n${said}`);
    expect(said).toBe(CANNOT_OPEN);
    expect(said).not.toMatch(/Shall I open it|I will open/);
    expect(m.mayOpenHere).toHaveBeenCalledWith('org-kodi', 'u-mercy');
    expect(m.rows[0].payload.asked).toBe('talking');
    expect(m.rows[0].payload.newOnes).toEqual([]);
    /* The refused set-up stays the thing her next words are read beside, so "Yes, that's right, go ahead." is answered with the refusal, not
       taken into her check-in or as a message to pass on (group D, proved on a copy of the bed: what-group-d-reads-after.txt). */
    expect(m.rows[0].state).toBe('PARKED');
  });

  it('and a lead who may open one still gets the say-back, as before', async () => {
    const m = mercy({ may: true, waits: true });
    const said = textOf(await m.service.theNextSetUpTurn('org-kodi', 'mercy', null, HER_WORDS, false));
    expect(said).toMatch(/^Here is the check-in I will open\./);
    expect(said).toMatch(/Shall I open it\?$/);
    expect(m.rows[0].payload.asked).toBe('confirm');
    expect(m.rows[0].state).toBe('PARKED');
  });

  /* D-19-R25-01 (retest 25, Omari): asked before he had named anybody, he read "Yes, right here" and was refused only on his next message. */
  it('reads the refusal at once when he has not named anybody yet', async () => {
    const m = mercy({ may: false, because: CANNOT_OPEN });
    m.service.engine.extract = jest.fn(async () => ({ reply: 'Yes, right here. Who is on the Kilifi client team?', newCheckIns: [{ name: 'Kilifi audit', updatesOn: 'the Kilifi audit', people: [], cadence: 'WEEKLY' }] }));
    const said = textOf(await m.service.theNextSetUpTurn('org-kodi', 'mercy', null, 'I want to start a weekly check-in with the Kilifi client team for the audit. Can I set that up?', false));
    console.log(`WHAT OMARI READS (D-19-R25-01)\n${said}`);
    expect(said).toBe(CANNOT_OPEN);
  });
});
