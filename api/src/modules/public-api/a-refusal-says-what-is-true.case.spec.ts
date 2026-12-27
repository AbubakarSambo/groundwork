import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { GroundsByApiService } from './grounds-by-api.service';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';

/**
 * A REFUSAL SAYS WHAT IS TRUE (D-135, day 1 retest 5).
 *
 * Aisha was invited by POST /grounds a minute before and had not opened her invitation. Reading the report as her said "That check-in
 * could not be found", which is untrue of a check-in that has asked her. A key token on a route that takes a person's sign-in was told
 * "Your sign-in is no longer active", and a key token never was a sign-in.
 */
const aService = (participants: { email: string | null; userId: string | null }[], get = jest.fn(async () => ({ read: true }))) => {
  const prisma: any = {
    person: { findFirst: jest.fn(async () => ({ email: 'aisha@kodi.test', displayName: 'Aisha Njeri', active: true })) },
    user: { findFirst: jest.fn(async () => ({ id: 'u-aisha', email: 'aisha@kodi.test' })) },
    ground: { findFirst: jest.fn(async () => ({ id: 'g1', participants })) },
  };
  return { s: new GroundsByApiService(prisma, {} as any, { get } as any, {} as any, {} as any), get };
};

describe('the report read as somebody invited and not joined', () => {
  it('says they were invited and have not opened the invitation yet', async () => {
    const { s, get } = aService([{ email: 'kevin@kodi.test', userId: 'u-kevin' }, { email: 'Aisha@kodi.test', userId: null }]);
    await expect(s.report('org', 'g1', 'aisha')).rejects.toThrow(new NotFoundException(
      'Aisha Njeri was invited to this check-in and has not opened the invitation yet, so there is no report to read as them. Once they open it and answer, their report is written.'));
    expect(get).not.toHaveBeenCalled();
  });

  it('and somebody who has joined reads the report as before', async () => {
    const { s, get } = aService([{ email: 'aisha@kodi.test', userId: 'u-aisha' }]);
    await expect(s.report('org', 'g1', 'aisha')).resolves.toEqual({ read: true });
    expect(get).toHaveBeenCalledWith('g1', 'u-aisha', 'org');
  });

  it('and somebody the check-in never asked is left to the report read, which says it cannot be found', async () => {
    const { s, get } = aService([{ email: 'kevin@kodi.test', userId: 'u-kevin' }]);
    await s.report('org', 'g1', 'aisha');
    expect(get).toHaveBeenCalled();
  });
});

describe('a key token on a route that takes a person', () => {
  const strategy = new JwtStrategy({ get: () => 'a-secret' } as any, { user: { findUnique: jest.fn(async () => null) } } as any);

  it('is told the route needs a person signed in, not that a sign-in ended', async () => {
    await expect(strategy.validate({ sub: 'gwc_1', org: 'o1', typ: 'machine' } as any)).rejects.toThrow(new UnauthorizedException(
      'This call needs a person signed in to Groundwork, and a key token is not a sign-in. Use the routes that take a key token, listed on the Connect page.'));
  });

  it('and a person whose sign-in ended is still told that', async () => {
    await expect(strategy.validate({ sub: 'u-gone', email: 'a@b.test', organizationId: 'o1', role: 'MEMBER' })).rejects.toThrow('Your sign-in is no longer active, so sign in again.');
  });
});
