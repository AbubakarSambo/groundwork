import { readFileSync } from 'fs';
import { join } from 'path';
import { BadRequestException } from '@nestjs/common';
import { addressesIn, namesIn, planFor } from './putting-a-whole-company-on';
import { aRoleToInviteAs, HOW_A_NEW_ORG_ADDS_PEOPLE } from './the-role-an-invitation-gives';

/**
 * "INVITE PEOPLE. One per line: a name and an email. Or paste a list from a spreadsheet." with the
 * role chosen underneath: Admin, Can open check-ins, Takes part. (A4 people.txt, U.4.)
 */
describe('a name and an email, one per line', () => {
  it('takes the address and keeps the name, written with a comma, a tab, or a space', () => {
    const pasted = 'Ada Obi, ada@x.com\nBen\tben@x.com\nChi Eze chi@x.com';
    expect(addressesIn(pasted)).toEqual(['ada@x.com', 'ben@x.com', 'chi@x.com']);
    expect([...namesIn(pasted)]).toEqual([['ada@x.com', 'Ada Obi'], ['ben@x.com', 'Ben'], ['chi@x.com', 'Chi Eze']]);
  });

  it('still splits a mail client\'s To field, and still reports a typo on its own row', () => {
    expect(addressesIn('a@x.com, b@x.com; c@x.com')).toEqual(['a@x.com', 'b@x.com', 'c@x.com']);
    expect(planFor('a@x.com, oops, b@x.com', () => false, null).map((r) => r.result)).toEqual(['invited', 'not an email', 'invited']);
    expect(namesIn('a@x.com, b@x.com').size).toBe(0);
  });
});

describe('the role an invitation gives', () => {
  /* The rule now also takes who is inviting and the organisation's two settings (Hafsah, 21 November 2026). These are an admin
     inviting under the defaults, which is what every invitation was before; what each expects is unchanged. */
  const anAdmin = (role: string | undefined) => aRoleToInviteAs(role, 'ADMIN', HOW_A_NEW_ORG_ADDS_PEOPLE);
  it('is one of the three the page offers, and a member when none is chosen', () => {
    expect(anAdmin('ADMIN')).toBe('ADMIN');
    expect(anAdmin('LEAD')).toBe('LEAD');
    expect(anAdmin(undefined)).toBe('MEMBER');
  });
  /* Updated 23 November 2026: guests may join by default now (Hafsah, 22 November), so the sentence names Guest too, and a
     guest is refused only where an admin switched guests off. */
  it('anything else is refused in a sentence, never read as a member', () => {
    expect(() => anAdmin('OWNER')).toThrow(new BadRequestException('Choose Admin, Can open check-ins, Takes part, or Guest.'));
    expect(anAdmin('GUEST')).toBe('GUEST');
    expect(() => aRoleToInviteAs('GUEST', 'ADMIN', { guestsMayJoin: false, whoMayAddPeople: 'ADMINS' })).toThrow(BadRequestException);
  });
  const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  it('reaches the account an invitation makes, and the membership of somebody who has one elsewhere', () => {
    const auth = strip(readFileSync(join(__dirname, '..', 'auth', 'auth.service.ts'), 'utf8'));
    /* Updated 15 December 2026 (group C third review): both are placed by the one owner of a place, which is handed the role. */
    expect(auth).toMatch(/theirPlaceHereOnceAdded\(tx as any, organizationId, lower, \{[^}]*seatsIncluded, role \}\)/);
    expect(auth).toMatch(/theirPlaceHereOnceAdded\(tx as any, inviterOrganizationId, lower, \{[^}]*seatsIncluded, role \}\)/);
    const users = strip(readFileSync(join(__dirname, 'users.service.ts'), 'utf8'));
    /* Changed 19 December 2026 (the 19 December demo run, F1.6): it also carries who is inviting, and whether a check-in's invitation welcomes them. */
    expect(users).toMatch(/this\.auth\.teamInvite\(orgName, row\.email, organizationId, \{ role, name: names\.get\(row\.email\) \?\? null, by: /);
  });
});

describe('the box\'s own "name, email, phone", with a first name alone (Hafsah, 26 November 2026)', () => {
  const pasted = 'Rhea, rhea@x.com, +254 700 100 001\nPerson 01, p01@x.com, +254 700 100 002\nperson 02, p02@x.com';
  it('keeps every name, and no line comes back as "Not an email address"', () => {
    expect(planFor(pasted, () => false, null)).toEqual([
      { email: 'rhea@x.com', result: 'invited', name: 'Rhea', phone: '+254 700 100 001' },
      { email: 'p01@x.com', result: 'invited', name: 'Person 01', phone: '+254 700 100 002' },
      { email: 'p02@x.com', result: 'invited', name: 'person 02' },
    ]);
  });
});

describe('a typo beside an address is still a typo', () => {
  it('"oops, b@x.com" is not somebody called Oops', () => {
    expect(namesIn('oops, b@x.com').size).toBe(0);
    expect(planFor('oops, b@x.com', () => false, 1).map((r) => r.result)).toEqual(['not an email', 'invited']);
  });
});
