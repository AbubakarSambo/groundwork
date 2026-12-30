import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ASKS_FOR_A_PROPER_SIGN_IN } from '../decorators/asks-for-a-proper-sign-in.decorator';

/** The code the client knows to send the person to sign in by, rather than show a refusal. */
export const SIGN_IN_PROPERLY = 'SIGN_IN_PROPERLY';

/**
 * A BUTTON IN AN EMAIL OPENS A PAGE. It signs its reader in for reading and answering, and an email is forwarded and left open, so
 * a session it made ('email-button') may not delete anything, change what is billed, or change how somebody signs in. Global, after
 * the session guard, so a delete written next year is covered by its method alone.
 */
@Injectable()
export class AnEmailButtonOpensPagesOnly implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    if (req?.user?.signedInVia !== 'email-button' || req.method === 'GET') return true;
    const marked = this.reflector.getAllAndOverride<boolean>(ASKS_FOR_A_PROPER_SIGN_IN, [ctx.getHandler(), ctx.getClass()]);
    if (req.method !== 'DELETE' && !marked) return true;
    throw new ForbiddenException({
      code: SIGN_IN_PROPERLY,
      message: 'You came in from a button in an email, so sign in first, then do this again. Nothing has changed.',
    });
  }
}
