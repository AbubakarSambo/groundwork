import { SubjectsService } from './subjects.service';
import { OnboardingService } from '../grounds/onboarding.service';

/**
 * D-103, day 1 retest 4. Each refusal says what is true and names what is missing. A subject sent with no type was refused as
 * 'Unknown subject type "undefined"', and asking where somebody from another organisation is in their onboarding was answered
 * "They do not hold a role here" as if they worked here.
 */
describe('a refusal names what is missing', () => {
  const subjects = new SubjectsService({} as any);

  it('a subject with no type is told type is required', async () => {
    await expect(subjects.push('org-a', { externalId: 'x', sourceSystem: 'jira', title: 'Ship it' } as any))
      .rejects.toThrow('type is required. Send it as one of objective, project, decision, counterparty.');
  });

  it('and one with a type we do not have is told so, in its own words', async () => {
    await expect(subjects.push('org-a', { type: 'epic', externalId: 'x', sourceSystem: 'jira', title: 'Ship it' } as any))
      .rejects.toThrow('"epic" is not a subject type we have. Send type as one of objective, project, decision, counterparty.');
  });

  it('somebody who is not in this directory is nobody here, not somebody here with no role', async () => {
    const prisma: any = { roleAssignment: { findFirst: async () => null }, person: { findFirst: async () => null } };
    await expect(new OnboardingService(prisma).statusFor('org-tana', 'aisha'))
      .rejects.toThrow('Nobody with the id "aisha" is in your directory here.');
  });

  it('and somebody here with no role is still told so', async () => {
    const prisma: any = { roleAssignment: { findFirst: async () => null }, person: { findFirst: async () => ({ id: 'p-aisha' }) } };
    expect((await new OnboardingService(prisma).statusFor('org-kodi', 'aisha')).why)
      .toBe('They do not hold a role here, so there is nothing they are onboarding into.');
  });
});
