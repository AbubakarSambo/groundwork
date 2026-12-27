import { AssistantService } from './assistant.service';
import { withNothing } from '../board/the-persons-record-bed';
import { aPromiseAsASentence } from './a-promise-as-a-sentence';
/* Retest 26, D-20-R26-01: each promise now starts with the day it was said ("On Monday 25 January, in ..."); the rest is unchanged. */
const withoutTheDay = (t: string) => t.replace(/(^|\n- )On [A-Z][a-z]+day \d{1,2} [A-Z][a-z]+, in /g, '$1In ');


/**
 * A "YOU" IN WHAT SOMEBODY PROMISED MEANT THE PERSON THEY WERE TALKING TO (channels month, run 6, R6-22).
 *
 * Halima Said, in billing at Tumaini Water Services, wrote in Amani's weekly check-in "I'll send you the aged debtors list by Wednesday". On
 * Thursday 28 January 2027 she asked on WhatsApp "what did I say I would do this week?" and read "you said you would send you the aged debtors
 * list by Wednesday". Her "you" was Amani, who runs the check-in, so she now reads "send Amani the aged debtors list". The model is not called.
 */
const ORG = 'org-tumaini';
const CHECK_IN = 'Updates on what each department achieved, is working on and needs help with';
const HALIMA = { id: 'pe-halima', externalId: 'halima', email: 'halima@tumaini.test', linkedUserId: 'u-halima' };
const HER_PROMISE = { id: 'c-debtors', participantId: 'p-halima', groundId: 'g-weekly', text: "I'll send you the aged debtors list by Wednesday", whenSaid: null, status: 'UNKNOWN', createdAt: new Date('2027-01-25T06:10:00Z'), ground: { label: CHECK_IN } };
const said = (reply: any) => (reply.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

function halimasAssistant(runBy: { initiatorId: string; firstName: string }) {
  const prisma = withNothing({
    person: { findFirst: jest.fn(async () => HALIMA), findMany: jest.fn(async () => []) },
    commitment: { findMany: jest.fn(async () => []) },
    todo: { findMany: jest.fn(async () => []) },
    groundCommitment: { findMany: jest.fn(async () => [HER_PROMISE]) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any = {}) => (where?.awaitingSeat ? [] : [{ id: 'p-halima', groundId: 'g-weekly', userId: 'u-halima', ground: { label: CHECK_IN, initiatorId: runBy.initiatorId, initiator: { firstName: runBy.firstName } } }])) },
    user: { findUnique: jest.fn(async () => ({ email: HALIMA.email })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })), findMany: jest.fn(async () => []) },
  });
  const svc: any = Object.create(AssistantService.prototype);
  Object.assign(svc, { prisma, waitingForYouToDecide: async () => [], compose: async (r: any) => r });
  return svc;
}

describe('Halima asks what she said she would do this week', () => {
  it('she reads that she would send Amani the aged debtors list, in "what did I say I would do" and in "what is due"', async () => {
    const svc = halimasAssistant({ initiatorId: 'u-amani', firstName: 'Amani' });
    const promised = said(await svc.myCommitments(ORG, HALIMA.id));
    const due = said(await svc.whatIsDue(ORG, HALIMA.externalId, HALIMA.linkedUserId));
    console.log(`HALIMA ASKS "what did I say I would do this week?" AND READS\n${promised}\n\nAND "what is due"\n${due}`);
    expect(promised).toMatch(/^On [A-Z][a-z]+day \d{1,2} [A-Z][a-z]+, in /);
    expect(withoutTheDay(promised)).toContain(`In "${CHECK_IN}", you said you would send Amani the aged debtors list by Wednesday.`);
    expect(due).toBe(`In "${CHECK_IN}", you said you would send Amani the aged debtors list by Wednesday.`);
    expect(`${promised}\n${due}`).not.toMatch(/send you/);
  });

  it('in a check-in she runs herself, nobody is named for her "you"', async () => {
    const svc = halimasAssistant({ initiatorId: 'u-halima', firstName: 'Halima' });
    expect(said(await svc.myCommitments(ORG, HALIMA.id))).not.toContain('Halima');
  });

  it('"your" becomes theirs too, and her own "my" stays hers', () => {
    expect(aPromiseAsASentence('I will share your figures with my team', 'Friday', null, 'Amani')).toBe("You said you would share Amani's figures with your team by Friday.");
    expect(aPromiseAsASentence('I will send the update', 'Friday')).toBe('You said you would send the update by Friday.');
  });
});
