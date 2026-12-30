import { askGroundwork, textOf } from './request-92-harness';
import { rules, text } from './a-reply-is-a-payload-not-a-string';
import { CHECK_IN_SETUP_KIND } from './a-check-in-set-up-by-talking';

/**
 * NAFULA ASKS TO RESTART HER SITE SUPERVISORS' WEEKLY UPDATES (channels month, run 9, R9-15), AS SHE READS IT.
 *
 * She wrote "Yes, I would like to restart the weekly updates from my site supervisors, same as before", was asked "Shall I make this change?",
 * and ten days later thanked Groundwork for restarting it, to be told it was still on hold, waiting for her yes. Her own words were the yes. A
 * change to a check-in she runs that reaches nobody else is now done when she plainly asks for exactly it, and said as done. A change that
 * reaches other people is still said back first. And a say-back still waiting is said again, once, in her next reply about something else.
 */
const NAFULA = 'Yes, I would like to restart the weekly updates from my site supervisors, same as before.';

function nafula(model: Record<string, unknown>) {
  const h = askGroundwork({ engine: { extract: jest.fn(async () => model), respond: jest.fn(async () => '') } });
  const p: any = h.prisma;
  const rows: any[] = [];
  p.person.findFirst = jest.fn(async () => ({ id: 'p-nafula', externalId: 'nafula', displayName: 'Nafula Wekesa', active: true, linkedUserId: 'u-nafula', email: 'nafula@site.test', phone: '+254711200050' }));
  p.person.findMany = jest.fn(async () => []);
  p.ground.findMany = jest.fn(async () => [{ id: 'g-site', label: 'Site supervisors, weekly', brief: null, cadence: 'WEEKLY', cadenceAnchorDay: 1, status: 'PAUSED', checkIns: [], participants: [{ id: 'gp-1', userId: null, email: 'wanjiku@site.test', nameGiven: 'Wanjiku Kamau', user: null }] }]);
  p.organization.findUnique = jest.fn(async () => ({ whatsappAddOnOn: false }));
  p.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${rows.length + 1}`, state: 'PARKED', ...data }; rows.push(r); return r; });
  const writes: any[] = [];
  (h.service as any).changeALiveCheckIn = jest.fn(async (_o: string, _u: string, _r: string, c: any) => { writes.push(c); return [{ kind: 'started again', groundId: c.checkInId, label: c.label }]; });
  return { service: h.service as any, rows, writes, prisma: p };
}

describe('Nafula asks plainly to restart the check-in she runs', () => {
  it('is restarted at once and told so, with no question to answer', async () => {
    const n = nafula({ reply: 'I will start it again.', changes: [{ checkIn: 1, resume: true }], plainlyAsked: true });
    const said = textOf(await n.service.theNextSetUpTurn('org-a', 'nafula', null, NAFULA, false));
    console.log(`WHAT NAFULA READS\n${said}`);
    expect(said).toBe('I have started "Site supervisors, weekly" again, as it was. The people in it will be asked at its next check-in.');
    expect(said).not.toContain('Shall I');
    expect(n.writes).toEqual([expect.objectContaining({ checkInId: 'g-site', resume: true })]);
    expect(n.rows).toEqual([expect.objectContaining({ kind: CHECK_IN_SETUP_KIND, state: 'ACCEPTED' })]);
  });

  it('a change that reaches somebody else, such as an invitation, is still said back for her yes', async () => {
    const n = nafula({ reply: 'x', changes: [{ checkIn: 1, resume: true, addPeople: [{ name: 'Otieno Baraka', email: 'otieno@site.test' }] }], plainlyAsked: true });
    const said = textOf(await n.service.theNextSetUpTurn('org-a', 'nafula', null, `${NAFULA} Add Otieno Baraka, otieno@site.test.`, false));
    expect(said).toMatch(/Shall I make this change\?$/);
    expect(n.writes).toHaveLength(0);
  });

  it('when her words are not plain, it is said back for her yes', async () => {
    const n = nafula({ reply: 'x', changes: [{ checkIn: 1, resume: true }], plainlyAsked: false });
    const said = textOf(await n.service.theNextSetUpTurn('org-a', 'nafula', null, 'Maybe the site updates again?', false));
    expect(said).toBe('I will start "Site supervisors, weekly" again, as it was, and the people in it will be asked at its next check-in. Shall I make this change?');
    expect(n.writes).toHaveLength(0);
  });
});

describe('a say-back still waiting for her yes', () => {
  const waiting = { id: 'pr-1', kind: CHECK_IN_SETUP_KIND, state: 'PARKED', summary: 'I will start "Site supervisors, weekly" again ... Shall I make this change?', payload: { newOnes: [], changes: [{ checkInId: 'g-site', label: 'Site supervisors, weekly', add: [], resume: true }], asked: 'confirm', said: [] } };
  const LINE = 'Your change to "Site supervisors, weekly" still waits for your yes. Reply yes and I will do it, or tell me to leave it.';

  it('is said again in her next reply about something else, and not in the one after', async () => {
    const n = nafula({});
    /* Changed 12 December 2026 (R9-26): the one set-up read (theSetUpWaitingOn) reads her set-up rows with findMany, so the stand-in gives them there. */
    n.prisma.assistantProposal.findMany = jest.fn(async () => [waiting]);
    n.prisma.assistantTurn.findMany = jest.fn(async () => []);
    const next = textOf(await n.service.withASayBackStillWaiting('org-a', 'nafula', rules('what_can_you_do', text('Your next check-in is on Monday.'))));
    console.log(`WHAT NAFULA READS IN HER NEXT REPLY\n${next}`);
    expect(next).toBe(`Your next check-in is on Monday.\n${LINE}`);
    n.prisma.assistantTurn.findMany = jest.fn(async () => [{ content: next }]);
    expect(textOf(await n.service.withASayBackStillWaiting('org-a', 'nafula', rules('what_can_you_do', text('Nothing else is due.'))))).toBe('Nothing else is due.');
  });

  it('is not said when nothing waits at the say-back', async () => {
    const n = nafula({});
    n.prisma.assistantProposal.findMany = jest.fn(async () => [{ ...waiting, payload: { ...waiting.payload, asked: 'talking' } }]);
    expect(textOf(await n.service.withASayBackStillWaiting('org-a', 'nafula', rules('x', text('Hello.'))))).toBe('Hello.');
  });
});
