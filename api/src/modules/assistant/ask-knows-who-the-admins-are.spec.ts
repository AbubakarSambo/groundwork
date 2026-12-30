import { AssistantService } from './assistant.service';

/**
 * 20-day retest 5, D-18-R5-01. Omari, a member, asked "Who is the admin for Outside Firm on Groundwork?" and read "the record does not name who
 * the admins are". Who the admins are is read from the memberships, the one record of it, beside everything else Ask reads for every reader.
 */
function aService() {
  const service: any = Object.create(AssistantService.prototype);
  service.logger = { log: () => undefined, warn: () => undefined };
  service.prisma = {
    organizationMembership: {
      findMany: jest.fn(async ({ where }: any) => (where.role === 'ADMIN' ? [{ userId: 'u-zuri', user: { firstName: 'Zuri', lastName: 'Achieng' } }] : [])),
      findUnique: jest.fn(async () => null),
    },
  };
  return service;
}

const theBlock = async (userId: string) => {
  const read: { fileName: string; content: string }[] = await aService().whereYouStand('org-outside', `p-${userId}`, userId, 'Who is the admin here?');
  return read.find((d) => d.fileName === 'WHO THE ADMINS OF YOUR ORGANISATION ARE IN GROUNDWORK')?.content;
};

describe('Ask knows who the organisation\'s admins are (D-18-R5-01)', () => {
  it.each(['u-omari', 'u-lydia'])('a member or a lead (%s) is given the admins by name', async (userId) => {
    expect(await theBlock(userId)).toBe('The admin is Zuri Achieng. An admin can change the plan and what Groundwork costs, and can switch parts of Groundwork on or off.');
  });

  it('an admin is told she is one', async () => {
    expect(await theBlock('u-zuri')).toBe('The admin is Zuri Achieng (you). An admin can change the plan and what Groundwork costs, and can switch parts of Groundwork on or off.');
  });
});
