import { ConversationService } from './conversation.service';
import { ENGINE_RULES } from './prompt-library';
import { RoleFunction } from '../board/role-maps';
import { roleConfirmationQuestion } from '../board/function-detection';

/**
 * THE CLAIM IN FRONT OF IT IS ASKED ABOUT BEFORE THE ROLE (Msingi round 3, M16).
 *
 * On 9 November Lerato wrote "Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today." with no count sheet.
 * Groundwork answered: "Kisumu moving to live today changes the picture for that depot. It sounds like most of your work is ops, so how
 * would you describe your job, what you are responsible for, and what doing well looks like in it?" The count sheet was never asked for,
 * and two weeks later the variance report showed that half of Kisumu's lines had no count.
 *
 * The engine's own rule already said to ask first about the claim in front of it (ENGINE_RULES, group 12). The role block beside it said
 * "somewhere natural in this turn", and won. Now the role block says it waits behind what they just said, and the model reads whether
 * anything is still waiting for a question. Asked once, in its own words, as a line of its own.
 */

function aService(over: { confirmedAt?: Date | null; askedAtSession?: number | null } = {}) {
  const prisma: any = {
    groundParticipant: {
      findUnique: jest.fn(async () => ({ detectedFunctionConfirmedAt: over.confirmedAt ?? null, ground: { kindOfWork: null } })),
    },
    conversationTurn: {
      findFirst: jest.fn(async () => (over.askedAtSession == null ? null : { checkIn: { sessionNumber: over.askedAtSession } })),
    },
  };
  return Object.create(ConversationService.prototype, { prisma: { value: prisma } }) as any;
}

describe('what the check-in model is told about Lerato\'s role, on the turn after "Kisumu stock count done"', () => {
  it('the role question waits behind her claim, and is never put to her "this turn"', async () => {
    const block: string = await aService().roleConfirmationBlockFor('p-lerato', RoleFunction.OPS, 0.6, 1);
    expect(block).toContain('This waits behind what they have just told you.');
    expect(block).toContain('While something they said still needs asking about (a claim that something is done, a date, a number, or proof the record does not hold yet), ask about that, and leave this for a later turn of this check-in.');
    expect(block).not.toMatch(/this turn\b/);
  });

  it('when it is asked, it is one line of its own, and the offered words are an example, not a must', async () => {
    const block: string = await aService().roleConfirmationBlockFor('p-lerato', RoleFunction.OPS, 0.6, 1);
    /* Its own words are fine now (N-ROLE-ASKED): the turn it asks is known from its own mark, not from these words. */
    expect(block).toContain(`as a line of its own and not joined to any other question. Your own words are fine; for example: "${roleConfirmationQuestion(RoleFunction.OPS)}"`);
    expect(roleConfirmationQuestion(RoleFunction.OPS)).toBe('From what you have told me, most of your work is keeping the day-to-day work running. Is that right? If not, tell me in your own words what you do.');
    expect(block).toContain('If it has already been asked in this check-in, do not ask it again.');
  });

  it('the engine\'s own rule says the same thing: the claim first, everything else behind it', () => {
    expect(ENGINE_RULES).toContain('Ask first about what is in front of you: the claim they just made, a risk on their own work, or a\n  difference the record shows. Anything else the check-in needs waits behind it.');
  });

  it('asked once: nothing once she has answered, and nothing again after an unclear answer', async () => {
    expect(await aService({ confirmedAt: new Date('2026-11-09') }).roleConfirmationBlockFor('p-lerato', RoleFunction.OPS, 0.6, 2)).toBe('');
    expect(await aService({ askedAtSession: 1 }).roleConfirmationBlockFor('p-lerato', RoleFunction.OPS, 0.6, 2)).toBe('');
  });
});
