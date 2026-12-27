import 'reflect-metadata';
import { EventEmitter } from 'events';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Reflector } from '@nestjs/core';
import { MachineTokenGuard } from './machine-token.guard';
import { PublicApiController } from './public-api.controller';
import { GroundsByApiService } from './grounds-by-api.service';

/**
 * THE DEVELOPER'S WAY IN (20-day run day 01, retest 3: D-085, D-086).
 *
 * Connect's "Your system signs in and sends something" step ticked at the token swap, before
 * anything was sent; the guide named no scope and not the fields that open a check-in; a wrong
 * cadence came back as "the wrong shape"; and the reference's JSON copy was open to anybody.
 */
function aCall(method: string) {
  const update = jest.fn(() => ({ catch: () => undefined }));
  const prisma: any = {
    apiCall: { count: jest.fn(async () => 0), create: jest.fn(() => ({ catch: () => undefined })) },
    apiCredential: { findUnique: jest.fn(async () => ({ revokedAt: null })), update },
  };
  const jwt: any = { verifyAsync: jest.fn(async () => ({ typ: 'machine', sub: 'client-1', org: 'org-1', scopes: ['subjects:write'] })) };
  const reflector: any = { getAllAndOverride: jest.fn(() => 'subjects:write') };
  const res: any = Object.assign(new EventEmitter(), { statusCode: 200 });
  const req: any = { headers: { authorization: 'Bearer t' }, method, url: '/api/org/v1/subjects', res };
  const ctx: any = { switchToHttp: () => ({ getRequest: () => req }), getHandler: () => ({}), getClass: () => ({}) };
  return { guard: new MachineTokenGuard(jwt, reflector as Reflector, prisma), ctx, res, update };
}

describe('the key records that it sent something only once the send was taken', () => {
  it('writes nothing when the call is let in, only when it has been answered as taken', async () => {
    const { guard, ctx, res, update } = aCall('POST');
    await guard.canActivate(ctx);
    expect(update).not.toHaveBeenCalled();
    res.emit('finish');
    expect(update).toHaveBeenCalledWith({ where: { clientId: 'client-1' }, data: { lastUsedAt: expect.any(Date) } });
  });

  it('and not for a send that was refused', async () => {
    const { guard, ctx, res, update } = aCall('POST');
    await guard.canActivate(ctx);
    res.statusCode = 400;
    res.emit('finish');
    expect(update).not.toHaveBeenCalled();
  });

  it('and not for a read, which sends nothing', async () => {
    const { guard, ctx, res, update } = aCall('GET');
    await guard.canActivate(ctx);
    res.emit('finish');
    expect(update).not.toHaveBeenCalled();
  });

  it('and the token swap no longer writes it', () => {
    const controller = readFileSync(join(__dirname, 'public-api.controller.ts'), 'utf8');
    const token = controller.slice(controller.indexOf('async token'), controller.indexOf('signAsync', controller.indexOf('async token')));
    expect(token).not.toMatch(/lastUsedAt|stampUse/);
  });
});

describe('the guide names what each call needs', () => {
  const guide: any = PublicApiController.prototype.howToConnect.call({});
  const step = (call: string) => guide.sequence.find((s: any) => s.call === call);

  it('names the scope each call declares, read off the route itself', () => {
    expect(step('POST /scim/v2/Users').scope).toBe('graph:write');
    expect(step('POST /subjects').scope).toBe('subjects:write');
    expect(step('POST /grounds').scope).toBe('grounds:write');
    expect(step('POST /grounds/:groundId/objectives').scope).toBe('grounds:write');
    expect(step('PUT /evidence').scope).toBe('graph:write');
    /* Step 2 now names the call that sends a person their sign-in link (D-102). It takes no key, so it has no scope. */
    expect(step('POST /api/v1/auth/member-signin  { email }').scope).toBeUndefined();
  });

  it('and the calls after the six, which a developer met first as refusals (D-102)', () => {
    const after = (call: string) => guide.andAfterThat.find((s: any) => s.call === call);
    expect(after('POST /objective-drafts').scope).toBe('graph:write');
    expect(after('POST /objective-drafts/:id/contributions').scope).toBe('graph:write');
    expect(after('POST /objective-drafts/:id/seed').scope).toBe('graph:write');
    expect(after('POST /findings/run').scope).toBe('proposals:write');
    expect(after('GET /findings').scope).toBe('findings:read');
    expect(after('GET /grounds/:groundId/sense-check').scope).toBe('findings:read');
    expect(after('GET /grounds/:groundId/report').scope).toBe('reports:read');
    expect(after('GET /grounds/:groundId/report').fields.as).toMatch(/^Required, in the query\./);
    expect(JSON.stringify(guide)).not.toMatch(/\baccount\b/i);
  });

  it('names who opens a check-in, who leads it, who is asked, and the cadence values', () => {
    const fields = step('POST /grounds').fields;
    for (const f of ['actingPersonExternalId', 'leadPersonExternalId', 'participants', 'cadence']) expect(fields[f]).toBeTruthy();
    expect(guide.vocabulary.cadence).toEqual(expect.arrayContaining(['WEEKLY', 'MONTHLY']));
    expect(step('POST /grounds/:groundId/objectives').fields['objectives[].dueSaid']).toBeTruthy();
  });

  it('says the panel routes are called as a signed-in person, never with a key', () => {
    expect(guide.thePanel.whoCalls).toMatch(/signed-in person/);
  });

  it('never says "account"', () => {
    expect(JSON.stringify(guide)).not.toMatch(/\baccount\b/i);
  });
});

describe('each refusal names what is missing', () => {
  const svc = () => new GroundsByApiService({} as any, {} as any, {} as any, {} as any, {} as any);
  const dto = (over: Record<string, unknown> = {}) => ({ actingPersonExternalId: 'p-1', label: 'Check-in', scenario: 'TEAM_UPDATES', moment: 'STARTING', ...over }) as any;

  it('a cadence we do not have names the field and the values it takes', async () => {
    const err = await svc().open('org', dto({ cadence: 'every week' })).catch((e) => e);
    expect(err.message).toBe('"every week" is not a cadence we have. Send one of: DAILY, WEEKLY, FORTNIGHTLY, MONTHLY, SEQUENTIAL, ONE_TIME.');
  });

  it('a missing opener says what the field is', async () => {
    const err = await svc().open('org', dto({ actingPersonExternalId: undefined })).catch((e) => e);
    expect(err.message).toMatch(/your id for the person opening the check-in/);
  });
});

describe('the whole reference is behind the one-hour link', () => {
  it('serves its JSON and YAML under the gated path, not beside it', () => {
    const main = readFileSync(join(__dirname, '../../main.ts'), 'utf8');
    expect(main).toMatch(/jsonDocumentUrl: 'api\/docs\/json'/);
    expect(main).toMatch(/yamlDocumentUrl: 'api\/docs\/yaml'/);
    expect(main).toMatch(/app\.use\('\/api\/docs'/);
  });
});
