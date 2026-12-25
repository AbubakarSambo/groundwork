import { detectUniversalModes, runsTheirOwnBusiness } from './function-detection';
import { WHAT_KIND_OF_WORK_PROMPT } from './a-job-is-read-from-what-they-do';
import { RoleFunction, UniversalMode, buildRoleProbeBlock } from './role-maps';

/**
 * GW-ROLEDETECT tripwires.
 *
 * Since Halden round 3 (group 13) a person's function is the role as described, mapped by the model and confirmed by the person
 * (a-job-is-read-from-what-they-do.ts, the-role-comes-from-the-person.spec.ts). The keyword scoring this file used to pin (a title alone
 * under the threshold, the account outranking the title, one word not being a job) is gone with the keyword lists. What stays:
 *  - buildRoleProbeBlock never names a failure mode in a question;
 *  - the universal modes, read from the shape of an account, are the floor for everybody.
 */

describe('GW-ROLEDETECT-04: role probe blocks never name the failure mode', () => {
  it.each(Object.values(RoleFunction))('%s probes ask about the work, not the person', (fn) => {
    const block = buildRoleProbeBlock(fn, 0.9);
    // Only the PROBE lines are checked. The guard paragraph deliberately quotes
    // the forbidden phrasing as an example of what not to say, so asserting over
    // the whole block would fail on the guard itself.
    const probeLines = block.split('\n').filter((l) => l.startsWith('- '));
    expect(probeLines.length).toBeGreaterThan(0);
    for (const line of probeLines) {
      expect(line).not.toMatch(/\bare you\b.*(avoiding|vague|hiding|committed enough)/i);
      expect(line).not.toMatch(/\b(avoidance|illegibility|non.?commitment|diffusion|invisibility)\b/i);
    }
    // The instruction forbidding it must be present, so a later prompt edit that
    // drops the guard is visible here.
    expect(block).toContain('NEVER name a failure mode in a question');
  });

  it('emits nothing for an unknown function', () => {
    expect(buildRoleProbeBlock(null, 0.9)).toBe('');
    expect(buildRoleProbeBlock('NOT_A_FUNCTION', 0.9)).toBe('');
  });

  it('carries the fairness protection for the function', () => {
    expect(buildRoleProbeBlock(RoleFunction.ENGINEERING, 0.9)).toMatch(/invisible|blocked/i);
    expect(buildRoleProbeBlock(RoleFunction.OPS, 0.9)).toMatch(/noticed only when something breaks|preventive/i);
  });
});

describe('GW-ROLEDETECT-05: universal modes cover an unmapped role', () => {
  it('reads vagueness from generalities with nothing nameable', () => {
    const modes = detectUniversalModes([
      'Spoke to several orgs, a few of them are interested, going well overall.',
      'Some progress on various fronts, lots of conversations.',
    ]);
    expect(modes).toContain(UniversalMode.VAGUENESS);
  });

  it('reads non-commitment from perpetual gathering', () => {
    expect(detectUniversalModes(['Still gathering feedback on the pricing model.'])).toContain(
      UniversalMode.NON_COMMITMENT,
    );
  });

  it('reads under-persistence from one touch then nothing', () => {
    expect(detectUniversalModes(['Sent it over and it went quiet since then.'])).toContain(
      UniversalMode.UNDER_PERSISTENCE,
    );
  });

  it('does NOT read under-persistence when they chased it', () => {
    expect(
      detectUniversalModes(['It went quiet, so I followed up twice and then tried another route.']),
    ).not.toContain(UniversalMode.UNDER_PERSISTENCE);
  });
});

/*
 * SOMEBODY WHO RUNS THEIR OWN BUSINESS GETS NO MAP. These cases used to be pinned through the keyword scoring; that scoring is gone
 * (Halden round 3, group 13), so they are pinned on the two things that carry the rule now: the role reader is told it, and the helper
 * the coaching note reads still knows a farmer from a loan officer.
 */
describe('somebody who runs their own business is read against no office map', () => {
  it('the role reader is told to answer cannot_tell for them', () => {
    expect(WHAT_KIND_OF_WORK_PROMPT).toMatch(/RUNS THEIR OWN BUSINESS[^]*Answer cannot_tell for them/);
  });

  it.each([
    'Poultry farmer in Kaduna, battery cages on a Tijara loan.',
    'Motorbike delivery rider in Kano.',
    'Cold store owner, tomatoes, Kano.',
    'Rice miller, destoner and polisher on loan.',
    'Tractor owner ploughing for neighbours.',
  ])('"%s" runs their own business', (role) => {
    expect(runsTheirOwnBusiness(role)).toBe(true);
  });

  it('but the loan officer who manages the borrowers is not one of them', () => {
    expect(runsTheirOwnBusiness('Loan officer at Tijara Finance. I manage a cohort of asset-loan clients.')).toBe(false);
  });
});
