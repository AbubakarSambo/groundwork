import { JwtService } from '@nestjs/jwt';

/** A SIGN-IN LASTS THIRTY DAYS ON THE SAME DEVICE (Hafsah, 30 December 2026). It was seven. Read from a token signed with the setting itself. */
describe('how long a sign-in lasts', () => {
  const was = process.env.JWT_EXPIRES_IN;
  afterEach(() => { if (was === undefined) delete process.env.JWT_EXPIRES_IN; else process.env.JWT_EXPIRES_IN = was; });

  const lasts = async () => {
    const { jwtConfig } = await import('./configuration');
    const jwt = new JwtService({ secret: 'a-test-secret', signOptions: { expiresIn: jwtConfig().expiresIn as any } });
    const { iat, exp } = jwt.verify(jwt.sign({ sub: 'rita' })) as { iat: number; exp: number };
    return (exp - iat) / 86_400;
  };

  it('is thirty days when nothing else is set', async () => {
    delete process.env.JWT_EXPIRES_IN;
    expect(await lasts()).toBe(30);
  });

  it('and is what the server says where it is set', async () => {
    process.env.JWT_EXPIRES_IN = '12h';
    expect(await lasts()).toBe(0.5);
  });
});
