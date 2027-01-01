/**
 * THE PART OF AN ADDRESS THAT IS SOMEBODY'S NAME.
 *
 * Somebody added by email and nothing else has to be called something, and the only thing to hand is
 * the local part. `jane.okafor@` is Jane; `t_bakare@` is T.
 *
 * WHAT THIS EXISTS FOR IS THE PLUS. `anna+chidi@gmail.com` is one real mailbox addressed twice, and
 * it is how anybody tests a product where the whole point is several people answering separately -
 * one inbox, as many participants as you like. Sign-up already handled it: `auth.service` turns the
 * separators into spaces and takes the first word, so that person is Anna. The invite path did not,
 * and put "Anna+chidi" on the roster, in the report, and in every sentence the check-in wrote about
 * them.
 *
 * Not only a testing concern - plus-addressing is ordinary mail routing and people use it at work -
 * but testing is where it shows up twenty times in an afternoon.
 *
 * SAME RULE AS SIGN-UP, DELIBERATELY. Two places deriving a name from an address by different rules
 * is how the same person ends up with two names depending on which door they came through.
 */
export function aNameOutOfAnAddress(email: string): string {
  const local = (email.split('@')[0] ?? '').replace(/[._\-+]/g, ' ').trim();
  const first = local.split(/\s+/)[0] ?? '';
  if (!first) return 'there';
  return (first.charAt(0).toUpperCase() + first.slice(1)).slice(0, 40);
}

/**
 * THE FIRST NAME THEY GAVE, OR NULL WHERE NOBODY GAVE ONE. Sign-up keeps a piece of the address where no name was typed, so somebody at
 * hjumare@ was greeted "Hello Hjumare" (31 December 2026). A first name that only repeats the address, with no last name beside it, was not
 * given by anybody, and a greeting with no name is better than a wrong one.
 */
export function theNameTheyGave(u: { firstName?: string | null; lastName?: string | null; email?: string | null }): string | null {
  const first = u.firstName?.trim() ?? '';
  if (!first || first === 'there') return null;
  if (u.lastName?.trim()) return first;
  const local = (u.email ?? '').split('@')[0].toLowerCase();
  return first.toLowerCase() === local || first === aNameOutOfAnAddress(u.email ?? '') ? null : first;
}
