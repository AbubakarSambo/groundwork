import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * "0 OF 3 CHECKED IN" PRINTED ABOVE A REPORT BUILT FROM THREE ACCOUNTS.
 *
 * Found on a live ground where Eric, Nate and Sahar had all completed session 1. The report body was
 * right - two gaps, both stakes named, a recommended next conversation. The header above it said
 * "Picture forming - 0 of 3 checked in. You haven't checked in yet for this round", to somebody who
 * had checked in minutes earlier.
 *
 * The cause was not a race. Completing session 1 creates the session 2 rows immediately, and this
 * counted the HIGHEST session any row existed for - so it flipped to session 2, where nobody had
 * answered yet, while the report described session 1. The count was accurate about a round nobody had
 * been asked to do, and useless about the one on screen.
 *
 * A leader cannot act on a page that contradicts itself, so this is pinned.
 */
const SRC = readFileSync(join(__dirname, 'grounds.service.ts'), 'utf8');
const CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const fn = CODE.slice(CODE.indexOf('async getSessionProgress('), CODE.indexOf('async getSessionProgress(') + 2600);

describe('the round counted is the round answered', () => {
  /*
   * CHANGED 20 DECEMBER 2026 (20-day run, retest 12, D-02-R12-03): the round is the team's session, read from the one owner the board's
   * header, the check-in's page and Ask read (this-sessions-count.ts), in the team's numbering. Its own working-out, the highest session
   * anybody had finished, counted the lead's sixteenth check-in as the round and kept Wairimu, who had answered the team's first, waiting.
   * The rule these tests pinned still holds there: a session begins when somebody starts it or its day comes, so next week's rows,
   * written ahead and not started, never move the count on (whichRoundIsOpen).
   */
  it('reads the session and its count from the one owner, never a round of its own', () => {
    /* CHANGED 20 December 2026 (R4): through the owner's own loader, theRoundOn, which counts with theSessionAndItsCount. */
    expect(fn).toContain('theRoundOn(');
    expect(fn).not.toMatch(/_max: \{ sessionNumber: true \}/);
  });

  it('a row written ahead for next week is not the round', () => {
    const { whichRoundIsOpen } = require('../board/which-round-is-open');
    const rows = [
      { participantId: 'eric', sessionNumber: 1, status: 'COMPLETED' }, { participantId: 'nate', sessionNumber: 1, status: 'COMPLETED' },
      { participantId: 'eric', sessionNumber: 2, status: 'NOT_STARTED', availableFrom: '2099-01-01T00:00:00Z' },
    ];
    expect(whichRoundIsOpen(rows, new Date('2026-12-20T00:00:00Z'))).toBe(1);
  });
});

describe('who the denominator counts', () => {
  /* CHANGED 11 OCTOBER (decision 133): the lead, managing-only or not, is counted in a session only
     when they answered it, the same as the release rule; the rule is whoASessionCounts now. */
  it('counts the lead only in a session they answered, the same as the release rule', () => {
    /**
     * They give session 1 like everybody else and are waited on for it (waitsOnAManagingOnlyLead);
     * from session 2 they give no account and counting them made "2 of 3" unreachable. Read off
     * Hafsah's own ground, 21 Sep 2026: "1 of 1 checked in" beside a roster of two.
     */
    /* Asked of the one count now rather than copied here; the clause lives in how-many-have-answered (whoHasAnswered), which the session's
       one owner reads (CHANGED 20 December 2026, D-02-R12-03), through its loader theRoundOn since R4. */
    expect(fn).toContain('theRoundOn(');
    const theRule = require('fs').readFileSync(require('path').join(__dirname, '..', 'reports', 'how-many-have-answered.ts'), 'utf8');
    /* CHANGED 1 NOVEMBER 2026: the rule is the one pure function now, not a where clause (how-many-have-answered.ts). */
    expect(theRule).toContain('if (checksInOnlyWhenTheyChoose(p, people) && !did) continue;');
  });

  it('and still counts anyone who has actually completed this round', () => {
    const theRuleToo = require('fs').readFileSync(require('path').join(__dirname, '..', 'reports', 'how-many-have-answered.ts'), 'utf8');
    /* Everybody on the check-in is read, and whoever answered is counted whatever else holds them out (1 November 2026). Everybody is read
       through the round's one owner, which reads the check-in's every person and row (R4, 20 December 2026). */
    expect(theRuleToo).toContain('theRoundOn(prisma, groundId');
    expect(theRuleToo).toContain('if (did) {');
  });
});
