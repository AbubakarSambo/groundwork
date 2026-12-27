import { AuthService } from './auth.service';

/**
 * THE SAME ANSWER FOR EVERY ADDRESS, EVEN ON A DEVELOPMENT MACHINE. U.2 review.
 *
 * forgot-password and member-signin answered with a `devUrl` when the email service was in
 * development mode, and only when the address had an account, since only then was a link made. So
 * the answer said which addresses were registered. Hafsah's rule (26 September): signing in and
 * signing up never reveal whether an address has an account, and a setting that would reveal it is
 * off outside tests. The link now goes only to the server log, where the email service writes every
 * link it would have sent, and the two answers are identical.
 */
const ACCOUNT = { id: 'u1', email: 'wairimu@baridi.test', firstName: 'Wairimu', isActive: true, deletedAt: null };

function service(user: any, listed: any[] = []) {
  const prisma: any = {
    user: { findUnique: jest.fn(async () => user) },
    /* Who an organisation listed (SCIM) and has never signed in (D-102). */
    person: { findMany: jest.fn(async () => listed) },
    pendingSignup: { upsert: jest.fn(async () => ({})) },
    emailVerificationToken: {
      updateMany: jest.fn(async () => ({})),
      create: jest.fn(async () => ({})),
      findFirst: jest.fn(async () => null),
    },
  };
  /* The email service in development mode: it hands back the link it would have sent. */
  const email: any = {
    sendPasswordResetEmail: jest.fn(async () => ({ devUrl: 'http://localhost:5173/reset-password?token=secret' })),
    sendSignInLinkEmail: jest.fn(async () => ({ devUrl: 'http://localhost:5173/verify-email?token=secret' })),
    sendMagicLinkEmail: jest.fn(async () => undefined),
  };
  const svc = new AuthService(prisma, {} as any, { get: () => undefined } as any, email, {} as any, {} as any, { emit: () => undefined } as any);
  (svc as any).email = email;
  return svc;
}

describe('forgot-password', () => {
  it('answers an address with an account exactly as one without', async () => {
    const withAccount = await service(ACCOUNT).forgotPassword({ email: 'wairimu@baridi.test' } as any);
    const without = await service(null).forgotPassword({ email: 'nobody@baridi.test' } as any);
    expect(withAccount).toEqual(without);
    expect(JSON.stringify(withAccount)).not.toMatch(/devUrl|token/);
  });
});

describe('member-signin', () => {
  it('answers an address with an account exactly as one without, apart from echoing the address typed', async () => {
    const withAccount = await service(ACCOUNT).memberSignin({ email: 'wairimu@baridi.test' } as any);
    const without = await service(null).memberSignin({ email: 'wairimu@baridi.test' } as any);
    expect(withAccount).toEqual(without);
    expect(JSON.stringify(withAccount)).not.toMatch(/devUrl|token/);
  });
});

describe('member-signin for somebody their organisation listed and who has never signed in (D-102)', () => {
  it('sends them a sign-in link, named as the directory names them, and answers exactly as for anybody', async () => {
    const jabari = service(null, [{ id: 'p-jabari', organizationId: 'org-tana', email: 'jabari@tanariver.test', active: true, linkedUserId: null, displayName: 'Jabari Mwangi' }]);
    const said = await jabari.memberSignin({ email: 'jabari@tanariver.test' } as any);
    expect(said).toEqual(await service(null).memberSignin({ email: 'jabari@tanariver.test' } as any));
    expect((jabari as any).email.sendMagicLinkEmail).toHaveBeenCalledWith('jabari@tanariver.test', 'Jabari', expect.any(String));
  });

  it('and nothing to an address nobody listed, or one a company switched off', async () => {
    const nobody = service(null);
    await nobody.memberSignin({ email: 'nobody@tanariver.test' } as any);
    const left = service(null, [{ id: 'p-left', organizationId: 'org-tana', email: 'left@tanariver.test', active: false, linkedUserId: null, displayName: 'Left Person' }]);
    await left.memberSignin({ email: 'left@tanariver.test' } as any);
    expect((nobody as any).email.sendMagicLinkEmail).not.toHaveBeenCalled();
    expect((left as any).email.sendMagicLinkEmail).not.toHaveBeenCalled();
  });
});
