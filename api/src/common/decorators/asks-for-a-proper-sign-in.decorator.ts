import { SetMetadata } from '@nestjs/common';

/**
 * This route, or every change on this controller, is refused to somebody who came in from a button in an email until they sign
 * in properly (guards/an-email-button-opens-pages-only.guard.ts). Deleting needs no mark: the guard reads the method. `false`
 * on one route takes it back out of its controller's mark.
 */
export const ASKS_FOR_A_PROPER_SIGN_IN = 'asksForAProperSignIn';
export const AsksForAProperSignIn = (asks = true) => SetMetadata(ASKS_FOR_A_PROPER_SIGN_IN, asks);
