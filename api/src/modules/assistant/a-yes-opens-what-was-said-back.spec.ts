import { askGroundwork, textOf } from './request-92-harness';
import { CHECK_IN_SETUP_KIND, theReadyPart, aSayBackWaitingFor } from './a-check-in-set-up-by-talking';

/**
 * WAIRIMU'S YES OPENS WHAT WAS SAID BACK (channels month, run 10, R10-6), AS SHE READS IT.
 *
 * She asked for Zawadi Achieng's spending reports every Friday. A second check-in "on progress across the three projects", read from her first
 * email, sat in the same set-up with nobody in it, so nothing was said back, and her "Yes, please open it. Fridays are fine" was met with
 * "Do you still want to include a weekly check-in on progress across the three projects?". Nothing opened. Now what has all it needs is said
 * back on its own, her yes opens it, and the other is asked about once, after.
 */
const HER_WORDS = 'Please ask my finance team for their spending reports every Friday starting next week. Zawadi Achieng does the finance for us, zawadi@kijani.test.';
const ZAWADI = { updatesOn: 'spending reports', people: [{ name: 'Zawadi Achieng', email: 'zawadi@kijani.test' }], cadence: 'WEEKLY', day: 'Friday' };
const PROJECTS = { updatesOn: 'progress across the three projects', people: [], cadence: 'WEEKLY' };

function wairimu(newCheckIns: any[] = [ZAWADI, PROJECTS]) {
  const h = askGroundwork({ engine: { extract: jest.fn(async () => ({ reply: 'For the check-in on progress across the three projects, who should be in it?', newCheckIns })), respond: jest.fn(async () => '') } });
  const p: any = h.prisma;
  const rows: any[] = [];
  p.person.findFirst = jest.fn(async () => ({ id: 'p-wairimu', externalId: 'wairimu', displayName: 'Wairimu Ndegwa', active: true, linkedUserId: 'u-wairimu', email: 'wairimu@kijani.test' }));
  p.person.findMany = jest.fn(async () => []);
  p.ground.findMany = jest.fn(async () => []);
  p.organization.findUnique = jest.fn(async () => ({ whatsappAddOnOn: false }));
  p.organizationMembership = { findUnique: jest.fn(async () => ({ role: 'ADMIN' })) };
  p.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${rows.length + 1}`, state: 'PARKED', ...data }; rows.push(r); return r; });
  const service: any = h.service;
  service.theSituationAndKindSheMeans = jest.fn(async () => ({}));
  const opened: any[] = [];
  service.openANewCheckIn = jest.fn(async (_o: string, _u: string, _s: any, n: any) => { opened.push(n); return { kind: 'opened', groundId: 'g-1', label: 'Updates on spending reports', invited: [{ name: 'Zawadi Achieng', byEmail: true, onWhatsApp: false }], notInvited: [], numbersNotKept: [] }; });
  return { service, rows, opened };
}

describe('Wairimu asks for Zawadi\'s Friday spending reports, with a second check-in still missing its people', () => {
  it('says back Zawadi\'s check-in alone, for her yes', async () => {
    const w = wairimu();
    const said = textOf(await w.service.theNextSetUpTurn('org-k', 'wairimu', null, HER_WORDS, false));
    console.log(`WHAT WAIRIMU READS\n${said}`);
    expect(said).toMatch(/^Here is the check-in I will open\. It asks for updates on spending reports\./);
    expect(said).toContain('Zawadi Achieng (zawadi@kijani.test) will be in it');
    expect(said).toMatch(/Shall I open it\?$/);
    expect(said).not.toContain('three projects');
    expect(w.rows[0].payload.asked).toBe('confirm');
  });

  it('a question she typed is said back in her words, and one she never typed is left out (the Busara brief, B1.6)', async () => {
    const asks = 'Which projects are you working on, and what is your part in each?';
    const said = textOf(await wairimu([{ ...ZAWADI, questions: [asks, 'Is anybody unhappy?'] }]).service.theNextSetUpTurn('org-k', 'wairimu', null, `${HER_WORDS} The first question is: ${asks}`, false));
    expect(said).toContain(`Everybody in it is asked "${asks}" in those words.`);
    expect(said).not.toContain('unhappy');
  });

  it('her yes keeps that question on the check-in, for everybody in it, by the one writer of its questions', async () => {
    const w = wairimu();
    delete w.service.openANewCheckIn;
    const keep = jest.fn(async () => 1);
    w.service.inviteToIt = jest.fn(async () => ({ invited: [], notInvited: [] }));
    w.service.grounds = { ...w.service.grounds, mayOpenHere: async () => ({ may: true, waits: false }), create: jest.fn(async () => ({ id: 'g-1' })), keepTheQuestionsSetUpAsked: keep };
    await w.service.openANewCheckIn('org-k', 'u-wairimu', [{ words: HER_WORDS, asked: null }], { ...ZAWADI, questions: ['Which projects are you working on?'] });
    expect(keep).toHaveBeenCalledWith('g-1', 'u-wairimu', [{ who: 'everyone', question: 'Which projects are you working on?', sheSaidYes: true }]);
  });

  it('her yes opens Zawadi\'s check-in, and only then asks about the other one, once', async () => {
    const w = wairimu();
    const said = textOf(await w.service.writeTheCheckInSetUp('org-k', 'wairimu', { newOnes: [ZAWADI, PROJECTS], changes: [], asked: 'confirm', said: [{ words: HER_WORDS, asked: null }] }));
    console.log(`WHAT WAIRIMU READS AFTER HER YES\n${said}`);
    expect(w.opened).toEqual([ZAWADI]);
    expect(said).toContain('You also talked about "Updates on progress across the three projects". If you still want it, I still need to know who should be in it.');
    expect(w.rows).toEqual([expect.objectContaining({ kind: CHECK_IN_SETUP_KIND, state: 'DROPPED', payload: expect.objectContaining({ newOnes: [PROJECTS] }) })]);
  });

  it('the line that says a say-back still waits names the one said back', async () => {
    const prisma: any = { assistantProposal: { findMany: jest.fn(async () => [{ id: 'pr1', kind: CHECK_IN_SETUP_KIND, state: 'PARKED', payload: { newOnes: [ZAWADI, PROJECTS], changes: [], asked: 'confirm', said: [] } }]) } };
    expect((await aSayBackWaitingFor(prisma, 'org-k', 'wairimu'))?.line).toBe('The check-in "Updates on spending reports" you asked me to open still waits for your yes. Reply yes and I will do it, or tell me to leave it.');
    expect(theReadyPart({ newOnes: [PROJECTS] as any, changes: [], asked: 'talking', said: [] }).ready.newOnes).toEqual([]);
  });
});
