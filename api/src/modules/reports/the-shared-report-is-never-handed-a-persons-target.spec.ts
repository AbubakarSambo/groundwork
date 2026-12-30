import { theWholeCheckIn } from './the-whole-check-in-is-read';
import { withoutTheAimsAnswer } from '../grounds/what-a-participant-is-told-about-this';

/*
 * D-02-R4-01 (day 2, retest 10). D2U2 Kitengela yard, where each person sees only their own target. The report everybody in the check-in
 * reads opened "Container stuffing has no update beyond the starting 14 of 60 sealed containers due by 26 March." while Achieng's board
 * read 60 of 60. The writer was handed the lead's brief, whose answer about the aims holds Hamid's own target and where it started. The
 * targets reach the writer from the target rows alone (whereEachTargetStandsNow, which whoSeesTargets decides), so the brief's copy goes.
 */
const KITENGELA_BRIEF = 'The Kitengela yard team is tracking container stuffing, insurance renewal, reefer downtime, and yard overtime through 26 March. When asked who is part of this, the answer was taken to mean this. Hamid Qureshi, Musa Kiprono, and Wairimu Kamau at the Kitengela yard. When asked what this is aiming at, the answer was taken to mean these 4 things. Hamid Qureshi to reach 60 containers stuffed and sealed at Kitengela by 26 March (14 done so far). Musa Kiprono to renew the yard insurance certificate by 12 February and send the PDF. Wairimu Kamau to keep reefer plug-in downtime to no more than 4 hours a week. Keep yard overtime for the whole team under 900 dollars a week.';
const AN_INCIDENT = { id: 'i-1', kind: 'incident', name: 'Wednesday night KPLC outage', stage: null, dueAt: null, fields: { Site: 'cold room' }, ownerLabel: null };

describe('the report everybody reads is never handed a person’s own target from the brief (D-02-R4-01)', () => {
  it('as everybody in D2U2 Kitengela yard: the writer reads what the check-in tracks and who is in it, never Hamid’s 60 or his starting 14', () => {
    const handed = theWholeCheckIn([{ ...AN_INCIDENT, stands: null }], { brief: KITENGELA_BRIEF }, 10);
    expect(handed).toContain('The Kitengela yard team is tracking container stuffing, insurance renewal, reefer downtime, and yard overtime through 26 March.');
    expect(handed).toContain('Hamid Qureshi, Musa Kiprono, and Wairimu Kamau at the Kitengela yard.');
    expect(handed).not.toMatch(/14 done so far|60 containers|no more than 4 hours|900 dollars/);
  });

  it('a brief with no answers from setup is handed whole, so what Ebele asked to be told still reaches the writer', () => {
    const ebele = 'Tracking National Assembly matters for Halden with Ibrahim Danladi. Tell me plainly when a bill could cost a business unit money, even if Ibrahim does not flag it.';
    expect(withoutTheAimsAnswer(ebele)).toBe(ebele);
  });

  it('the answer about what the questions should focus on stays; only the aims answer goes', () => {
    const brief = 'Kiosk handover. When asked what this is aiming at, the answer was taken to mean this. Peter to hand over 4 kiosks. When asked what the questions should focus on, the answer was taken to mean this. Tell me when a bank account is late.';
    expect(withoutTheAimsAnswer(brief)).toBe('Kiosk handover. When asked what the questions should focus on, the answer was taken to mean this. Tell me when a bank account is late.');
  });
});
