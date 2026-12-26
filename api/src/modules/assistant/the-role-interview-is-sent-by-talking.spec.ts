import { AssistantService } from './assistant.service';
import { RoleInterviewService } from '../suites/the-role-interview.service';
import { GUIDE_BY_KEY } from './what-the-assistant-can-do';

/**
 * 20-day run, D-16-03 and D-16-R4-01. Janet, an admin, said "Send the role interview to Collins Kipkemboi." and read that nothing about a role
 * interview had come to her; "Could Groundwork interview him about what he actually does now and write it up?" was offered the role map, which
 * was already on. The role interview now has its own lane: said back by name, and sent on the yes by RoleInterviewService.send.
 */
function aService(role: string) {
  const service: any = Object.create(AssistantService.prototype);
  service.logger = { log: () => undefined, warn: () => undefined };
  const created: any[] = [];
  service.prisma = {
    person: { findMany: jest.fn(async () => [{ externalId: 'p-collins', displayName: 'Collins Kipkemboi' }, { externalId: 'p-janet', displayName: 'Janet Wairimu' }]) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role })) },
    assistantProposal: { create: jest.fn(async (a: any) => { created.push(a.data); return { id: 'pr-1' }; }), update: jest.fn(async () => ({})) },
  };
  service.signedInAs = jest.fn(async () => 'u-janet');
  return { service, created };
}

afterEach(() => jest.restoreAllMocks());

describe('The role interview is sent by talking (D-16-03, D-16-R4-01)', () => {
  it('is a thing Ask does for an admin, said back first', () => {
    expect(GUIDE_BY_KEY.get('send_the_role_interview')).toMatchObject({ doneByTellingMe: true, who: ['admin'] });
  });

  it('Janet, an admin, is told what will happen to Collins and asked for her yes', async () => {
    const { service, created } = aService('ADMIN');
    const r = await service.doItForYou('org', 'p-janet', 'janet', 'u-janet', 'send_the_role_interview', 'Could Groundwork interview him about what he actually does now and write it up?', 'Collins Kipkemboi');
    expect(r.blocks[0].body).toBe('I will send the role interview to Collins Kipkemboi. Groundwork will ask Collins in Ask about what Collins actually does now, and you will read the answers on the role map. Shall I send it?');
    expect(created[0]).toMatchObject({ kind: 'role_interview_send', payload: { personId: 'p-collins' } });
  });

  it('on her yes it is sent by the one sender, and she reads where it waits', async () => {
    const { service } = aService('ADMIN');
    const send = jest.spyOn(RoleInterviewService.prototype, 'send').mockResolvedValue({ sent: [{ personId: 'p-collins', name: 'Collins Kipkemboi', roleName: 'Field engineer' }], notSent: [] });
    const r = await service.resolveParkedRoleInterview('org', 'janet', { id: 'pr-1', payload: { personId: 'p-collins', name: 'Collins Kipkemboi' } }, 'accept');
    expect(send).toHaveBeenCalledWith({ userId: 'u-janet', organizationId: 'org' }, { personId: 'p-collins' });
    expect(r.blocks[0].body).toBe('I have sent the role interview to Collins Kipkemboi, about the role Field engineer. It waits for Collins in Ask, and nothing is sent by email. You will read the answers on the role map.');
  });

  it('a person with no role yet is told so, in the sender\'s own words', async () => {
    const { service } = aService('ADMIN');
    jest.spyOn(RoleInterviewService.prototype, 'send').mockRejectedValue(Object.assign(new Error('That person does not hold a role yet, so there is nothing to ask them about. Say which role the interview is about.'), { status: 400 }));
    const r = await service.resolveParkedRoleInterview('org', 'janet', { id: 'pr-1', payload: { personId: 'p-collins', name: 'Collins Kipkemboi' } }, 'accept');
    expect(r.blocks[0].body).toBe('I have not sent it. That person does not hold a role yet, so there is nothing to ask them about. Say which role the interview is about.');
  });

  it('a member is told only an admin sends it, and nothing waits', async () => {
    const { service, created } = aService('MEMBER');
    const r = await service.doItForYou('org', 'p-collins', 'collins', 'u-collins', 'send_the_role_interview', 'Send the role interview to Janet.', 'Janet');
    expect(r.blocks[0].body).toBe('Only an admin sends the role interview. Ask an admin in your organisation, and they can ask me. Nothing has been sent.');
    expect(created).toEqual([]);
  });
});
