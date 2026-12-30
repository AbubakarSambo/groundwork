import { theLinesOf, theWordsOf } from './a-mail-as-it-is-read-for-specs';
import { theFirstTheyHearOfIt, whatTheLeadIsToldAboutMailFromOutside, WHERE_UPDATES_FROM_NO_CHECK_IN_GO, TOLD_WHERE_UPDATES_GO_KIND } from './a-forward-from-a-team-member';

/**
 * TOLD ONCE WHERE UPDATES FROM PEOPLE IN NO CHECK-IN GO (Hafsah, 11 December 2026). Each time somebody on the list who is in no running
 * check-in tells Groundwork about their work, their manager or the admins are mailed it. The first time a lead or admin gets one, the mail
 * says why it came to them and how to have it go to a check-in instead. It is recorded as said, so it is never said again. Read as the lead reads it.
 */
function aStore() {
  const rows: any[] = [];
  return {
    rows,
    assistantProposal: {
      findFirst: jest.fn(async ({ where }: any) => rows.find((r) => r.organizationId === where.organizationId && r.personExternalId === where.personExternalId && r.kind === where.kind) ?? null),
      create: jest.fn(async ({ data }: any) => { rows.push(data); return data; }),
    },
  };
}

const theMail = (theFirstTheyHear: boolean) => whatTheLeadIsToldAboutMailFromOutside({
  writtenBy: 'Juma Mwangi', address: '+254700000001', means: 'Juma says both Bamburi routes are waiting on keys.',
  files: [], checkIn: null, words: 'Bamburi routes waiting on keys', onTheRoster: true, onWhatsApp: true, theFirstTheyHear,
});

describe('the lead is told once where updates from people in no check-in go', () => {
  it('the first mail says it, in plain sentences, right after who it is from', () => {
    expect(theLinesOf(theMail(true))).toEqual([
      /* Changed 30 December 2026 (every email looks right): his words come first, then who it is from and why it came. */
      'A message from Juma Mwangi',
      'Bamburi routes waiting on keys',
      'Juma Mwangi, today',
      'Juma says both Bamburi routes are waiting on keys.',
      'They wrote on WhatsApp, from +254700000001. They aren’t in a check-in that is running, so I’m passing it to you.',
      'Updates from people who are not in a check-in that is running come to you. If you add somebody to a check-in, their updates go there instead.',
      'Want me to ask them for updates? Tell me and I’ll set up a check-in for them.',
    ]);
  });

  it('a later mail does not say it again', () => {
    expect(theWordsOf(theMail(false))).not.toContain(WHERE_UPDATES_FROM_NO_CHECK_IN_GO);
  });

  it('is true once for each lead or admin in an organisation, and recorded as said', async () => {
    const store = aStore();
    expect(await theFirstTheyHearOfIt(store, 'org-a', 'Amani@Baridi.test')).toBe(true);
    expect(await theFirstTheyHearOfIt(store, 'org-a', 'amani@baridi.test')).toBe(false);
    expect(await theFirstTheyHearOfIt(store, 'org-a', 'grace@baridi.test')).toBe(true);
    expect(await theFirstTheyHearOfIt(store, 'org-b', 'amani@baridi.test')).toBe(true);
    expect(store.rows.filter((r) => r.kind === TOLD_WHERE_UPDATES_GO_KIND)).toHaveLength(3);
  });

  it('a mail about somebody who is not on the list, or that went to a check-in, never says it', () => {
    const outside = whatTheLeadIsToldAboutMailFromOutside({ writtenBy: null, address: 'x@y.test', means: null, files: [], checkIn: null, onTheRoster: false, theFirstTheyHear: true });
    const kept = whatTheLeadIsToldAboutMailFromOutside({ writtenBy: 'Juma Mwangi', address: 'j@y.test', means: null, files: [], checkIn: 'Field sales', onTheRoster: true, theFirstTheyHear: true });
    expect(theWordsOf(outside)).not.toContain(WHERE_UPDATES_FROM_NO_CHECK_IN_GO);
    expect(theWordsOf(kept)).not.toContain(WHERE_UPDATES_FROM_NO_CHECK_IN_GO);
  });
});
