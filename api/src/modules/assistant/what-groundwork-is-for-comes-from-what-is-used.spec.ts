import { askGroundwork, textOf } from './request-92-harness';
import { WHAT_YOU_CAN_DO_AS_A_COLLEAGUE, WHAT_YOU_CAN_DO_TOOL, whatTheirOrganisationUses, whatYouCanDoForTheModel } from './what-you-can-ask-here';
import type { TheReader } from './what-the-assistant-can-do';

/**
 * SOMEBODY WHO HAS FORGOTTEN WHAT GROUNDWORK IS FOR (channels month, runs 6 and 11, R6-3). An admin who signed up twenty days before and did
 * nothing wrote "Hi. I forgot what this was for honestly." and read "I can also set up how leave and spending work for your organisation",
 * which his organisation does not use. What Groundwork says it does now comes from what this person and their organisation actually use:
 * the model is told it, and told to offer from it.
 */
const FORGOT = 'Hi. I forgot what this was for honestly.';
const AN_IDLE_ADMIN: TheReader = { isAGuest: false, takesPartInOne: false, hasOneToUse: false, runsOne: false, isAnAdmin: true, leaveIsOn: false, spendingIsOn: false, contextIsHere: true };

describe('what Groundwork says it is for comes from what is used', () => {
  it('an admin whose organisation uses nothing is described as using nothing, and the model is told to offer only the first step', () => {
    const given = whatYouCanDoForTheModel(AN_IDLE_ADMIN, [], FORGOT);
    expect(given).toContain('What they already have in Groundwork: nothing yet.');
    expect(given).toContain('What their organisation uses Groundwork for: nothing yet. No check-in is running there, and leave requests, spending requests and time sheets are not switched on.');
    expect(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE).toContain('When they and their organisation use nothing yet, offer only the first step, a check-in with the people they work with.');
    expect(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE).toContain('Never offer a part of Groundwork their organisation does not use, unless they ask about it.');
  });

  it('what is in use is named, and nothing that is not', () => {
    expect(whatTheirOrganisationUses({ ...AN_IDLE_ADMIN, leaveIsOn: true }, 2)).toBe('What their organisation uses Groundwork for: 2 check-ins are running there, leave requests are switched on. Nothing else is in use there yet.');
    expect(whatTheirOrganisationUses(AN_IDLE_ADMIN, 1)).toBe('What their organisation uses Groundwork for: 1 check-in is running there. Nothing else is in use there yet.');
  });

  it('the check-ins they are in count as in use even when the count of the organisation could not be read', () => {
    expect(whatYouCanDoForTheModel(AN_IDLE_ADMIN, ['the check-in "Sales team, Q3", which they run'], FORGOT)).toContain('1 check-in is running there');
  });

  it('through Ask: the admin of an organisation with nothing running is answered from that, as the model reads it', async () => {
    const toTheModel: string[] = [];
    const extract = jest.fn(async (_system: string, history: any[], tool: any) => {
      if (tool?.name === WHAT_YOU_CAN_DO_TOOL.name) {
        toTheModel.push(String(history?.[0]?.content ?? ''));
        return { reply: 'I run short check-ins with the people you work with, so you all see the same picture of the work. Nothing is set up for you yet. Shall we set up your first check-in?' };
      }
      return { kind: 'help' };
    });
    const h = askGroundwork({ role: 'ADMIN', participants: [], grounds: [], engine: { extract, respond: jest.fn(async () => '') } });
    h.prisma.ground.count = jest.fn(async () => 0);
    const said = textOf(await (h.service as any).whatYouCanAsk('org-a', 'p1', 'lead-1', FORGOT));
    console.log(`WHAT THE ADMIN READS\n${said}\n\nWHAT THE MODEL IS GIVEN\n${toTheModel[0]}`);
    expect(toTheModel[0]).toContain('What their organisation uses Groundwork for: nothing yet.');
    expect(h.prisma.ground.count).toHaveBeenCalledWith({ where: expect.objectContaining({ organizationId: 'org-a' }) });
    expect(said).not.toMatch(/leave|spending/i);
  });

  /* D-19-R25-02 (retest 25, Zuri by email): offered "a short weekly check-in with Neema and Omari", which S20 Audit fieldwork, hers, already is. */
  it('a check-in they run is given with who is in it, so it is never offered again', async () => {
    const toTheModel: string[] = [];
    const extract = jest.fn(async (_system: string, history: any[], tool: any) => {
      if (tool?.name === WHAT_YOU_CAN_DO_TOOL.name) { toTheModel.push(String(history?.[0]?.content ?? '')); return { reply: 'ok' }; }
      return { kind: 'help' };
    });
    const h = askGroundwork({ role: 'ADMIN', participants: [], grounds: [], engine: { extract, respond: jest.fn(async () => '') } });
    h.prisma.ground.count = jest.fn(async () => 2);
    (h.prisma as any).groundParticipant.findMany = jest.fn(async () => [
      { partyType: 'INITIATOR', ground: { label: 'S20 Audit fieldwork', status: 'ACTIVE', participants: [{ partyType: 'PARTICIPANT', user: { firstName: 'Neema', lastName: 'Said' } }, { partyType: 'PARTICIPANT', user: { firstName: 'Omari', lastName: 'Juma' } }] } },
      { partyType: 'PARTICIPANT', ground: { label: 'S3-19 Partners', status: 'ACTIVE', participants: [{ partyType: 'PARTICIPANT', user: { firstName: 'Baraka', lastName: 'Mwangi' } }] } },
    ]);
    await (h.service as any).whatYouCanAsk('org-a', 'p1', 'lead-1', 'Hi, between check-ins I lose track of what Neema and Omari are doing on the audits. What can you do for me? Zuri');
    console.log(`WHAT THE MODEL IS GIVEN FOR ZURI\n${toTheModel[0]}`);
    expect(toTheModel[0]).toContain('What they already have in Groundwork: the check-in "S20 Audit fieldwork", which they run, with Neema Said and Omari Juma in it; the check-in "S3-19 Partners", which they answer.');
  });
});
