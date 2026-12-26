import { AssistantService } from './assistant.service';
import { ExecutiveOnboardingService } from '../executive-onboarding/executive-onboarding.service';
import { WHAT_A_MESSAGE_IS_PROMPT, WHAT_A_MESSAGE_IS_PROMPT_KEY } from './who-a-message-is-for';
import { SEED_PROMPTS } from '../conversation/prompt-library';
import { GOAL_CHANGE_KIND } from './a-goal-changed-in-ask';

/**
 * 20-DAY RUN, DAY 02, D-194, AS ACHIENG. She runs "D2R Loads weekly", with Musa Kiprono in it, and "D2S Q1 border plan", with Musa Ibe in it.
 * In Add something on her Loads check-in she wrote "Musa has to have the February Kenya transit slots booked by 25 January. Proof is the slot
 * schedule." It was taken as a message to pass to Musa, she was asked which Musa, her "Kiprono." was read alone, and after four answers no
 * deadline was stored.
 *
 * Now the check-in's door (aCarryFromACheckIn) reads it as a deadline for somebody in a check-in she runs, and hands it to the one way a target
 * is kept: said back, written by the board's one writer on her yes in the same check-in, and said back from the row written. The model is a
 * stand-in that reads only what it is handed. What is checked is what Achieng reads at each step, and the row the board keeps.
 */

const HER_WORDS = 'Musa has to have the February Kenya transit slots booked by 25 January. Proof is the slot schedule.';
const ASKED = 'Is this for Musa Kiprono or for Musa Ibe?';

function theBed(o: { sureAtOnce: boolean; musaNotJoined?: boolean; readAs?: string }) {
  const proposals: any[] = [];
  const turns: any[] = [];
  const kept: any[] = [];
  const goalReads: string[] = [];
  const grounds = [
    {
      id: 'g-loads', label: 'D2R Loads weekly', objectives: [],
      participants: [
        { id: 'p-achieng', partyType: 'INITIATOR', nameGiven: null, user: { id: 'u-achieng', firstName: 'Achieng', lastName: 'Otieno' } },
        o.musaNotJoined
          ? { id: 'p-kiprono', partyType: 'PARTICIPANT', nameGiven: null, email: 'musa@baraka-logistics.test', user: null }
          : { id: 'p-kiprono', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-kiprono', firstName: 'Musa', lastName: 'Kiprono' } },
      ],
    },
    {
      id: 'g-border', label: 'D2S Q1 border plan', objectives: [],
      participants: [
        { id: 'p-achieng-2', partyType: 'INITIATOR', nameGiven: null, user: { id: 'u-achieng', firstName: 'Achieng', lastName: 'Otieno' } },
        { id: 'p-ibe', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-ibe', firstName: 'Musa', lastName: 'Ibe' } },
      ],
    },
  ];
  const prisma: any = {
    checkIn: { findUnique: async () => ({ id: 'c-achieng', groundId: 'g-loads', participant: { userId: 'u-achieng' }, ground: { organizationId: 'org-d2', label: 'D2R Loads weekly', initiatorId: 'u-achieng' } }) },
    conversationTurn: { findMany: async () => [...turns].reverse() },
    persistentJob: { findMany: async () => [] },
    person: { findFirst: async () => ({ externalId: 'x-achieng', linkedUserId: 'u-achieng' }) },
    assistantTurn: { findMany: async () => [] },
    ground: { findMany: async ({ where }: any) => grounds.filter((g) => !where?.id || g.id === where.id) },
    /* Where the name of somebody invited and not joined yet is kept: their membership of the organisation. */
    organizationMembership: { findMany: async () => [{ user: { email: 'musa@baraka-logistics.test', firstName: 'Musa', lastName: 'Kiprono' } }] },
    assistantProposal: {
      create: async ({ data }: any) => { const row = { id: `pr${proposals.length + 1}`, createdAt: new Date(), ...data }; proposals.push(row); return row; },
      update: async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data),
      findFirst: async ({ where }: any) => proposals.find((p) => p.id === where.id) ?? null,
      findMany: async ({ where }: any) => proposals.filter((p) => p.personExternalId === where.personExternalId && p.kind === where.kind && p.state === where.state),
    },
  };
  const engine = {
    extract: async (system: string, messages: any[], tool: any) => {
      const content = String(messages?.[0]?.content ?? '');
      if (tool?.name === 'what_the_message_is') {
        expect(system).toBe(WHAT_A_MESSAGE_IS_PROMPT);
        return { is: o.readAs ?? 'request' };
      }
      if (tool?.name === 'a_goal_change') {
        goalReads.push(content);
        /* The people she can name are listed as the record tells them apart: "Musa Kiprono", never a bare "Musa". */
        expect(content).toContain('Musa Kiprono');
        const knows = o.sureAtOnce || /She answered: Kiprono\./.test(content) && content.includes(HER_WORDS);
        if (content.includes('Malaba')) return { changes: true, adds: [{ checkIn: 'D2R Loads weekly', aim: 'Malaba customs bond papers sent, with the stamped copy as proof', target: null, whose: 'Musa Kiprono', dueOn: '2027-01-27' }] };
        return knows
          ? { changes: true, adds: [{ checkIn: 'D2R Loads weekly', aim: 'February Kenya transit slots booked, with the slot schedule as proof', target: null, whose: 'Musa Kiprono', dueOn: '2027-01-25' }] }
          : { changes: false };
      }
      if (tool?.name === 'what_they_do') return { does: 'yes' };
      return null;
    },
  };
  const assistant: any = Object.create(AssistantService.prototype);
  Object.assign(assistant, {
    logger: { warn: () => undefined, log: () => undefined, error: () => undefined }, prompts: null, engine, prisma,
    board: { createObjective: async (groundId: string, _userId: string, dto: any) => { const row = { id: `o${kept.length + 1}`, groundId, name: dto.name, target: dto.target ?? null, unit: dto.unit ?? null, ownerParticipantId: dto.ownerParticipantId ?? null, dueOn: dto.dueOn ? new Date(`${dto.dueOn}T00:00:00Z`) : null, direction: dto.direction ?? 'AIM' }; kept.push(row); return row; } },
    signedInAs: async () => 'u-achieng',
  });
  const door: any = Object.create(ExecutiveOnboardingService.prototype);
  Object.assign(door, {
    prisma, engine, logger: { log: () => undefined, warn: () => undefined },
    theCarrysDoors: async () => ({ prisma, engine, prompts: { getActive: async () => null }, send: {} }),
    thePrompts: async () => null,
    theAssistant: async () => assistant,
  });
  /* What the check-in does with a message the door answers: both turns are kept (conversation.service.ts). */
  const say = async (message: string) => {
    const reply = await door.aCarryFromACheckIn({ checkInId: 'c-achieng', message });
    turns.push({ role: 'PERSON', content: message });
    if (reply) turns.push({ role: 'AI', content: reply });
    return reply as string | null;
  };
  return { say, turns, kept, proposals, goalReads };
}

describe('Achieng sets Musa Kiprono a deadline from her check-in, and it is kept (D-194)', () => {
  it('the reading that runs tells a message to pass on apart from a deadline on somebody\'s record, and the seed stores it', () => {
    expect(WHAT_A_MESSAGE_IS_PROMPT).toContain('A deadline or a target that the person who runs a check-in sets for somebody in it');
    expect(WHAT_A_MESSAGE_IS_PROMPT).toContain('is request, not carry');
    expect(SEED_PROMPTS.find((p) => p.key === WHAT_A_MESSAGE_IS_PROMPT_KEY)?.content).toBe(WHAT_A_MESSAGE_IS_PROMPT);
  });

  it('from Add something, through "Kiprono.", to "Yes": the deadline is on Musa Kiprono, due 25 January, said back from the row', async () => {
    const bed = theBed({ sureAtOnce: false });
    /* Her Add something; the model could not tell which Musa, so the door leaves it to the check-in, which asks. */
    expect(await bed.say(HER_WORDS)).toBeNull();
    bed.turns.push({ role: 'AI', content: ASKED });

    const back = await bed.say('Kiprono.');
    console.log(`WHAT ACHIENG READS AFTER "Kiprono."\n${back}`);
    expect(bed.goalReads[1]).toContain(HER_WORDS);
    expect(back).toBe('I will add this target to “D2R Loads weekly”, and the board will track it. Musa Kiprono\'s target is February Kenya transit slots booked, with the slot schedule as proof, due on Monday 25 January. Is that right?');
    expect(bed.kept).toHaveLength(0);
    expect(bed.proposals[0]).toMatchObject({ kind: GOAL_CHANGE_KIND, state: 'PARKED' });
    expect(bed.proposals[0].payload.checkInId).toBe('c-achieng');

    const done = await bed.say('Yes');
    console.log(`WHAT ACHIENG READS AFTER "Yes"\n${done}`);
    expect(bed.kept).toHaveLength(1);
    expect(bed.kept[0]).toMatchObject({ groundId: 'g-loads', ownerParticipantId: 'p-kiprono', target: null });
    expect(bed.kept[0].dueOn.toISOString().slice(0, 10)).toBe('2027-01-25');
    expect(done).toBe('Done. I have added the target to “D2R Loads weekly”, and the board now tracks it. Musa Kiprono\'s target is February Kenya transit slots booked, with the slot schedule as proof, due on Monday 25 January.');
    expect(done).not.toMatch(/Musa Ibe|\bMusa's\b/);
    expect(bed.proposals[0].state).toBe('ACCEPTED');
  });

  it('when the record already shows which Musa, nobody is asked: her Add something is said back for Musa Kiprono at once', async () => {
    const bed = theBed({ sureAtOnce: true });
    const back = await bed.say(HER_WORDS);
    expect(back).toContain('Musa Kiprono\'s target is February Kenya transit slots booked');
    expect(back).not.toContain(ASKED);
    await bed.say('Yes');
    expect(bed.kept[0]).toMatchObject({ ownerParticipantId: 'p-kiprono' });
  });

  /*
   * D-273W, day 02 retest 4. Musa Kiprono was invited to D2R Loads weekly by address and had not joined, so the check-ins she runs named him
   * nowhere: her deadline was read as setting nothing, the check-in's own reply said "Both of those are ready for Musa Kiprono's next
   * check-in.", and no row was kept. He is named from the organisation now, and her words are said back and kept on her yes.
   */
  it('her real words for Musa Kiprono, invited and not joined yet, are said back and kept on her yes (D-273W)', async () => {
    const bed = theBed({ sureAtOnce: true, musaNotJoined: true });
    const back = await bed.say('Musa has to send the Malaba customs bond papers by 27 January. Proof is the stamped copy.');
    console.log(`WHAT ACHIENG READS (D-273W)\n${back}`);
    expect(back).toContain('Musa Kiprono\'s target is');
    expect(back).toMatch(/Is that right\?$/);
    const done = await bed.say('Yes');
    console.log(`WHAT ACHIENG READS AFTER "Yes" (D-273W)\n${done}`);
    expect(bed.kept).toHaveLength(1);
    expect(bed.kept[0]).toMatchObject({ groundId: 'g-loads', ownerParticipantId: 'p-kiprono' });
    expect(done).toMatch(/^Done\. I have added the target to “D2R Loads weekly”/);
  });

  /* D-273W (retest 6): "the Naivasha ICD clearance report is due from Musa by 19 February. I want the stamped report." was read as an answer to
     the check-in, never reached the goal reader, and Achieng was told she could not put it on his list. The goal reader decides, however it is read. */
  it('a deadline read as an answer to the check-in still reaches the goal reader and is said back at once', async () => {
    const bed = theBed({ sureAtOnce: true, readAs: 'answer' });
    const back = await bed.say('No. And one more for him: the Naivasha ICD clearance report is due from Musa by 19 February. I want the stamped report.');
    expect(bed.goalReads).toHaveLength(1);
    expect(back).toMatch(/^I will add this target to “D2R Loads weekly”, and the board will track it\. Musa Kiprono's target is /);
    expect(back).not.toMatch(/has to agree|cannot put/);
  });
});
