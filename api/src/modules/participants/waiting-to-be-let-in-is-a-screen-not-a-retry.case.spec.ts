import { readFileSync } from 'fs';
import { join } from 'path';
import { WAITING_FOR_AN_ADMINS_YES } from './held-for-a-seat';

/**
 * WAITING TO BE LET IN IS A SCREEN, NOT A RETRY. A person queued for approval was signed in, sent to
 * the check-in, refused, and shown "This is usually a temporary issue" with a retry that could never
 * work. accept() knew; now it says, and the invite page renders the sentence.
 */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const service = strip(readFileSync(join(__dirname, 'participants.service.ts'), 'utf8'));
const page = strip(readFileSync(join(__dirname, '..', '..', '..', '..', 'client', 'src', 'pages', 'invite', 'InvitePage.tsx'), 'utf8'));

describe('accept', () => {
  it('returns whether they are queued, with the sentence', () => {
    /* Updated 15 December 2026 (group C third review): somebody who accepted an invitation to a check-in and waits for an admin's yes
       does their own check-in meanwhile, so they go to it and are told what opens once they are let in. "Almost in" is for somebody
       with no check-in to do (the organisation's own link). */
    expect(service).toMatch(/\.\.\.\(waiting \? \{ saying: WAITING_FOR_AN_ADMINS_YES \} : \{\}\),/);
    expect(service).not.toMatch(/queuedForApproval: true|WAITING_TO_BE_LET_IN/);
  });
  it('and an unknown token says the true thing, not "already been used"', () => {
    const link = strip(readFileSync(join(__dirname, 'an-invite-link-still-opens.ts'), 'utf8'));
    expect(link).not.toContain('This link has already been used');
    expect(link).toContain('I do not recognise that link.');
  });
});

describe('the invite page', () => {
  /*
   * U.3: the wait is its own page now, "Almost in" (/join/waiting), which can be opened again and says
   * who was asked. So the invite page no longer renders the sentence itself; it sends the queued person
   * there, first time and coming back alike, and never on to a check-in. The same promise, checked
   * where it now lives: the queued case goes to the waiting screen before any check-in navigation, and
   * that screen renders the wait and never navigates to a check-in.
   */
  it('sends a queued person to the waiting screen, never to a check-in that will refuse them', () => {
    const queued = page.search(/if \(res\.queuedForApproval\) \{\s*navigate\('\/join\/waiting'/);
    expect(queued).toBeGreaterThan(-1);
    const toACheckIn = page.indexOf('whereTheLinkGoes(checkInId, preview?.scenario), {', queued);
    expect(toACheckIn).toBeGreaterThan(queued);
    /* And coming back on the same browser, before the resumed path's own navigation. */
    const resumedQueued = page.search(/if \(\(res as any\)\.resumed && res\.queuedForApproval\) \{\s*navigate\('\/join\/waiting'/);
    const resumed = page.indexOf('if ((res as any).resumed) {');
    expect(resumedQueued).toBeGreaterThan(-1);
    expect(resumedQueued).toBeLessThan(resumed);
  });
  it('and the waiting screen renders the wait, and never sends them to a check-in', () => {
    const waiting = strip(readFileSync(join(__dirname, '..', '..', '..', '..', 'client', 'src', 'pages', 'join', 'WaitingForAnAdminPage.tsx'), 'utf8'));
    /* U.20: the screens workspace rebuilt this page from components/gw/ui (the invitation task) -
       AuthCard's `sub` became PageTitle's `subtitle`. Same sentence, same source, new markup. */
    expect(waiting).toMatch(/<PageTitle title="Almost in" subtitle=\{youAreFromOutside\(w\)\}/);
    expect(waiting).not.toMatch(/\/checkin\//);
    expect(waiting).not.toMatch(/navigate\(/);
  });
  it('the server says they are still waiting when they come back on the same browser', () => {
    /* Updated 15 December 2026 (group C third review): by the one reader of waiting, and straight to their own check-in. */
    expect(service).toMatch(/const waitingStill = await waitingForAnAdminsYesIn\(this\.prisma, ground\.organizationId, participant\.userId\);\s*return \{ resumed: true as const, groundId: participant\.groundId, checkInId: checkIn\?\.id \?\? null, \.\.\.\(waitingStill \? \{ saying: WAITING_FOR_AN_ADMINS_YES \} : \{\}\) \};/);
  });
  it('prints the server\'s sentence on failure when there is one', () => {
    /* The sentence is kept on the page as well as toasted (fix plan C7). */
    expect(page).toMatch(/const said = err\?\.response\?\.data\?\.message \?\? /);
    expect(page).toMatch(/setFailed\(said\)\s*toast\.error\(said\)/);
  });
});

describe('the sentence', () => {
  it('does not use the banned word', () => {
    /* Updated 15 December 2026 (group C fourth review): the sentence somebody waiting reads is WAITING_FOR_AN_ADMINS_YES; the old
       "one thing has to happen before you can start" sentence told somebody who may check in that they could not, and is gone. */
    expect(WAITING_FOR_AN_ADMINS_YES).not.toMatch(/\baccount\b/i);
    /* Updated 15 December 2026 (group C seventh review, item 5): "from your invitation" was untrue for somebody who came by a link and wrong
       on the check-in page itself, so the sentence ends without it. Still pinned whole, to its end. */
    expect(WAITING_FOR_AN_ADMINS_YES).toMatch(/You can do your own check-in in the meantime\.$/);
  });
});
