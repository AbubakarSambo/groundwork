import { readFileSync } from 'fs';
import { join } from 'path';
import { byEmail, theMailAnswersAnotherCheckIn } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/*
 * D-346M (20-day run, day 02, retest 7, Kwabena by email). Groundwork asked on "Re: Onboarding targets" whether to keep a reason with Kojo's
 * target on D2Z Onboarding files. His next mail, a reply on "Efua asked you to lead a check-in: D2X2 Payroll filings" ("Looked through it.
 * Fine by me, please start it."), was taken as his yes to the reason, and D2X2 was not started. A mail that answers one check-in is never the
 * answer to a step waiting on another; that step keeps waiting.
 */
describe('a mail that answers one check-in never answers a step waiting on another', () => {
  it('a reply about D2X2 Payroll filings is not the answer to a step about D2Z Onboarding files', async () => {
    expect(await byEmail(async () => theMailAnswersAnotherCheckIn('g-onboarding'), 'Re: Efua asked you to lead a check-in: D2X2 Payroll filings', 'g-payroll')).toBe(true);
  });
  it('a reply about the same check-in, or a mail about none, may answer it', async () => {
    expect(await byEmail(async () => theMailAnswersAnotherCheckIn('g-onboarding'), 'Re: Onboarding targets', 'g-onboarding')).toBe(false);
    expect(await byEmail(async () => theMailAnswersAnotherCheckIn('g-onboarding'), 'Re: Onboarding targets', null)).toBe(false);
    expect(theMailAnswersAnotherCheckIn('g-onboarding')).toBe(false);
  });
  /* Changed for D-360M: the rule is given the step itself, so a set-up draft is read for the check-ins it is about. */
  it('Ask reads it before a waiting step is answered, and keeps the step waiting', () => {
    const src = readFileSync(join(__dirname, 'assistant.service.ts'), 'utf8');
    const at = src.indexOf('if (parked && theMailAnswersAnotherCheckIn(parked)) parked = null;');
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(src.indexOf('if (parked) return this.resolveParked(organizationId, personId, who, parked, message, { groundId, userId, forceAddContext });'));
  });

  /*
   * D-360M (retest 8, Kwabena by email). The Engagement fees draft waited on "Re: New check-in". "One more thing on this one: please add Kojo
   * Antwi to D2W2 VAT returns as well.", a reply on the VAT thread, got the whole Engagement fees draft back with "Shall I do all of this?", and
   * one "Yes, both." did two things. A draft of new check-ins only is about none of the live ones, so it keeps waiting on its own thread.
   */
  it('a draft of a new check-in is not the answer to a mail on the VAT thread; a draft that changes D2W2 VAT returns is', async () => {
    const engagement = { kind: 'check_in_setup', payload: { newOnes: [{ label: 'D2W2 Engagement fees' }], changes: [] } };
    const addKojo = { kind: 'check_in_setup', payload: { newOnes: [], changes: [{ checkInId: 'g-vat', label: 'D2W2 VAT returns', add: [] }] } };
    const onVat = (step: any) => byEmail(async () => theMailAnswersAnotherCheckIn(step), 'Re: Efua asked you to lead a check-in: D2W2 VAT returns', 'g-vat');
    expect(await onVat(engagement)).toBe(true);
    expect(await onVat(addKojo)).toBe(false);
    expect(await byEmail(async () => theMailAnswersAnotherCheckIn(engagement), 'Re: New check-in', null)).toBe(false);
  });
  it('the set-up reads the same rule before it carries a draft on', () => {
    const src = readFileSync(join(__dirname, 'assistant.service.ts'), 'utf8');
    expect(src).toContain('const waiting: any = found && theMailAnswersAnotherCheckIn(found) ? null : found;');
  });
});
