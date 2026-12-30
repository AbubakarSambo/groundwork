import { askGroundwork, textOf } from './request-92-harness';
import { CHECK_IN_SETUP_KIND, CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { ANSWER_PROMPT } from '../executive-onboarding/her-answer';

/**
 * WAIRIMU'S YES, A WEEK LATER, BY EMAIL (channels month, run 6, R6-12), AS SHE READS IT.
 *
 * She asked by email for a Friday spending-report check-in with Zawadi and got the say-back, "Shall I open it?". A week later she wrote back,
 * greeting and name included. Her yes was 22 words, and only answers of 14 words or fewer were ever read against the question, so it was handed
 * to the set-up model, which said it all back again: "Just say the word to go ahead." Now every reply is read against the question it answers.
 * The stand-in answers the yes-or-no reading as Gemini did for her words (probed 11 December 2026: yes, 3 of 3).
 */
const SAID_BACK = 'Here is the check-in I will open. It asks for updates on spending reports. Zawadi Achieng (zawadi@kijani.test, +254711200005) will be in it, and they will be invited by email and on WhatsApp. They will read what it is for in these words, "Every Friday you share your spending report for the week." They will check in every Friday, from 8 in the morning, starting on Friday 22 January. You can tell me more people to add at any time. Shall I open it?';
const HER_YES = 'Good morning,\n\nApologies, I missed your last email. Yes, please open it. Fridays are fine, and Zawadi knows it is coming.\n\nWairimu';
const HER_CHANGE = 'Good morning,\n\nApologies, I missed your last email. Yes, but make it Thursdays instead, and add Halima Said as well please.\n\nWairimu';
const AGAIN = 'Good morning, Wairimu. Everything is ready to check in with Zawadi Achieng every Friday on spending reports, starting Friday 22 January. Just say the word to go ahead.';

function wairimu() {
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      const content = String(h[0].content);
      if (prompt === UNDERSTAND_PROMPT) return { kind: 'agreement' };
      if (prompt === ANSWER_PROMPT) return { answer: content.includes('Yes, please open it') ? 'yes' : 'other' };
      if (prompt === CHECK_IN_SETUP_PROMPT) return { reply: AGAIN };
      return null;
    }),
  };
  const h = askGroundwork({ userId: 'wairimu-u', role: 'ADMIN', displayName: 'Wairimu Ndegwa', engine });
  const kept: any[] = [{
    id: 'pr-setup', kind: CHECK_IN_SETUP_KIND, state: 'PARKED', organizationId: 'org-a', personExternalId: 'wairimu', summary: SAID_BACK,
    createdAt: new Date(Date.now() - 7 * 86_400_000),
    payload: { asked: 'confirm', changes: [], said: [{ asked: null, words: 'Please ask my finance team for their spending reports every Friday starting next week. Zawadi Achieng does the finance for us.' }],
      newOnes: [{ updatesOn: 'spending reports', brief: 'Every Friday you share your spending report for the week.', cadence: 'WEEKLY', day: 5, startsOn: '2027-01-22', people: [{ id: 'zawadi', name: 'Zawadi Achieng', email: 'zawadi@kijani.test', phone: '+254711200005' }] }] },
  }];
  const matches = (r: any, where: any = {}) => Object.entries(where).every(([k, v]) => (v === null || typeof v !== 'object' ? r[k] === v : true));
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any = {}) => [...kept].reverse().find((r) => matches(r, where)) ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async ({ where }: any = {}) => kept.filter((r) => matches(r, { state: where?.state })));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async ({ where, data }: any) => { const hit = kept.filter((r) => matches(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; });
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p-wairimu', externalId: 'wairimu', displayName: 'Wairimu Ndegwa', active: true, linkedUserId: 'wairimu-u', email: 'wairimu@kijani.test', phone: null }));
  h.prisma.person.findMany = jest.fn(async ({ where }: any) => (where?.active === false ? [] : [{ externalId: 'zawadi', displayName: 'Zawadi Achieng', email: 'zawadi@kijani.test', phone: '+254711200005' }]));
  h.prisma.ground.findMany = jest.fn(async () => []);
  h.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Kijani Grants Trust', whatsappAddOnOn: true, whatsappFreeUntil: null }));
  h.prisma.user.findUnique = jest.fn(async () => ({ role: 'ADMIN', organizationId: 'org-a', phoneNumber: null }));
  h.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'pp-lead-new', groundId: 'g-new-1' }));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'wairimu' }, sessions: { value: [] } }) };
  const written = { opened: [] as any[], invited: [] as any[] };
  (h.service as any).grounds = {
    mayOpenHere: async () => ({ may: true, waits: false }),
    create: jest.fn(async (_o: string, _u: string, dto: any) => { written.opened.push(dto); return { id: `g-new-${written.opened.length}` }; }),
    addParticipant: jest.fn(async (g: string, _o: string, _u: string, dto: any) => { written.invited.push({ g, ...dto }); return { id: `pp-${written.invited.length}` }; }),
    addTheirWhatsAppNumber: jest.fn(async () => ({ said: 'kept' })),
  };
  const byEmail = async (m: string) => textOf(await h.service.respondByEmail('org-a', 'p-wairimu', m));
  return { byEmail, kept, written };
}

describe('Wairimu says yes by email a week after the say-back', () => {
  it('her yes, with her greeting, apology and name, opens it, and she is told so', async () => {
    const w = wairimu();
    const said = await w.byEmail(HER_YES);
    expect(said).toBe('I have opened "Updates on spending reports". Zawadi Achieng has been invited.');
    expect(said).not.toMatch(/Just say the word|Shall I open it/);
    expect(w.written.opened).toHaveLength(1);
    expect(w.written.invited.map((i) => i.displayName)).toEqual(['Zawadi Achieng']);
    expect(w.kept.find((r) => r.id === 'pr-setup').state).toBe('ACCEPTED');
  });

  it('a yes with a change in it opens nothing and goes to the set-up as a change', async () => {
    const w = wairimu();
    expect(await w.byEmail(HER_CHANGE)).toBe(AGAIN);
    expect(w.written.opened).toEqual([]);
  });
});
