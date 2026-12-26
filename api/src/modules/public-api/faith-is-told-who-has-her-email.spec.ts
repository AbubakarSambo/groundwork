import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT } from '../conversation/a-files-own-reply';

/**
 * WHO HAS IT, BY NAME, FOR A COLLEAGUE (channels month, run 6, R6-10).
 *
 * Tumaini Water Services (test). Faith Mwende, a customer care officer nobody had added yet, emailed on Friday 15 January 2027: "Hello, this
 * is Faith from customer care. Can I just send you updates whenever something happens? Today we closed 14 complaints and 3 are still open."
 * She read "I have passed it on to the person it is for." She works there, so she is told who has it, by name. A supplier writing the same
 * way is still told nothing from the record (30 November 2026).
 */
const TUMAINI = { id: 'org-tumaini', name: 'Tumaini Water Services', slug: 'tumaini' };
const FAITHS_EMAIL = {
  subject: 'Customer care today',
  text: 'Hello, this is Faith from customer care. Can I just send you updates whenever something happens? Today we closed 14 complaints and 3 are still open.',
  attachments: [],
};
/* Changed 13 December 2026 (run 13, R13-5): "Anything you send reaches the organisation" did not say who gets it. */
const FOR_FAITH = 'Yes, you can send updates here whenever something happens, and I will pass each one on as I did this one.';
/* What the one pass-on writer gives back, only when it is told who has it (run 12, R12-4). */
const PASSED_ON = 'Thank you, Faith. You closed 14 complaints today and 3 are still open, and I have passed this to Amani.';
const theModel = (colleague: boolean) => (system: string, content: string) => system !== AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT ? null
  : content.includes('14 complaints')
    ? { forTheLead: 'Faith from customer care says 14 complaints were closed today and 3 are still open, and asks whether she can send updates whenever something happens.', somethingAtStake: false, writersFirstName: 'Faith', aColleague: colleague, forTheWriter: FOR_FAITH, ...(content.includes('it is passed on to Amani') ? { passed_on: PASSED_ON } : {}) }
    : { forTheLead: '', somethingAtStake: false };

function tumaini(colleague: boolean) {
  return aWorldForMail({
    org: TUMAINI,
    users: [{ id: 'u-amani', organizationId: TUMAINI.id, email: 'amani@tumaini.test', firstName: 'Amani', role: 'ADMIN', deletedAt: null, isEmailVerified: true }],
    checkIns: [],
    placeOutsideMailIn: null,
    model: theModel(colleague),
  });
}

describe('Faith is told who has her email', () => {
  it('she works at Tumaini, so she reads that Amani has it', async () => {
    const w = tumaini(true);
    await w.mail('Faith Mwende <faith@tumaini.test>', FAITHS_EMAIL);
    const toFaith = w.sent.find((x) => x.to === 'faith@tumaini.test')!;
    console.log(`WHAT FAITH READS\n${toFaith.text}`);
    /* Changed 13 December 2026 (run 12, R12-4): her update and her question in one email read the old fixed line, because the reading was never
       told who has it. It is now told, so she reads what the one pass-on writer wrote, then the answer. */
    expect(toFaith.text).toBe(`Hello Faith,\n\n${PASSED_ON} ${FOR_FAITH}`);
    expect(toFaith.text).not.toContain('You are not in a check-in that is running');
  });

  it('somebody outside the organisation writing the same way is told nothing from the record', async () => {
    const w = tumaini(false);
    await w.mail('Faith <faith@supplier.test>', FAITHS_EMAIL);
    const toThem = w.sent.find((x) => x.to === 'faith@supplier.test')!;
    expect(toThem.text).toContain('and I have passed it on to the person it is for.');
    expect(toThem.text).not.toMatch(/Amani/);
    expect(toThem.text).not.toContain(PASSED_ON);
  });

  /* Run 13, R13-5: Faith read "What you send reaches the organisation." The answer says each one is passed on as this one was, right after the
     line that says who has it; it never names anybody itself, since somebody outside reads it too. */
  it('the answer to her question says who gets what she sends, never "the organisation", and names nobody', () => {
    expect(AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT).toContain('who gets what they send');
    expect(AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT).toContain('never name anybody here');
    expect(AN_OUTSIDE_EMAIL_FOR_THE_LEAD_PROMPT).not.toMatch(/that what they send reaches the organisation/);
  });
});
