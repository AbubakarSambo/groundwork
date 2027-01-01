import { anOrganisationToSetUp, ORG } from './an-organisation-to-set-up-for-specs';
import { WHAT_A_MESSAGE_IS_SCHEMA, A_STEP_WAITING_SCHEMA, itIsForACheckIn } from './who-a-message-is-for';
import { aSayBackWaitingFor, CHECK_IN_SETUP_KIND } from './a-check-in-set-up-by-talking';
import { theAnswerInItsShape } from './a-question-is-answered-from-the-documents';

/**
 * A REPLY TO A WAITING SET-UP STAYS WITH IT, ON EVERY DOOR (20-day run day 01, D-131 and D-132).
 *
 * Wanjiru, setting up leave on WhatsApp, was asked "What happens if the head of the team doesn't respond within two working days?" and wrote
 * "It comes to me after two days.". The reading took it for a note for the record, so it was offered to one of the check-ins she runs ("Which
 * check-in do you mean? February on-call rota, ...") and the set-up was lost two answers later. Beside her say-back, "If someone is off sick
 * for four days, do they need a doctor's note?" was answered "Nothing about sick leave ... has come to you here", while the say-back says
 * "Sick leave of more than two working days needs a sick note.". Both came from one cause: the one reader of waiting work said nothing waited
 * once the set-up was not the last thing said. Now a suite's set-up waits while it is parked, and what the reading would put in a check-in is
 * read beside it; a reply to it goes to Ask, where the set-up hears it. A read that fails counts as a reply, so the set-up stays waiting.
 */
const QUESTION = "What happens if the head of the team doesn't respond within two working days?";
const SAY_BACK = 'Here is how leave requests will work.\n\n- Each person has 18 days of annual leave a year.\n- Sick leave of more than two working days needs a sick note.\n\nShall I set it up like this? Nothing changes until you say yes.';

function grace(step: 'the_check_in' | 'ask' | 'fails', first: any = { is: 'note', checkInId: null, means: { kind: 'update' } }) {
  const engine = {
    respond: jest.fn(async () => ''),
    extract: jest.fn(async (_p: string, _h: any[], tool: any) => {
      if (tool?.name === WHAT_A_MESSAGE_IS_SCHEMA.name) return first;
      if (tool?.name === A_STEP_WAITING_SCHEMA.name) { if (step === 'fails') throw new Error('model off'); return { for: step }; }
      return null;
    }),
  };
  const o = anOrganisationToSetUp({ engine });
  (o.assistant as any).prompts = { getActive: async () => null };
  /* Something else was said to her after it, as after a side question: the set-up is not the last thing said. */
  o.prisma.assistantTurn.findMany = jest.fn(async () => [{ content: 'You have 12 days of annual leave left this year.' }]);
  return o;
}
const park = (o: ReturnType<typeof grace>, kind: string, summary: string) =>
  o.proposals.push({ id: 'pr-leave', state: 'PARKED', kind, personExternalId: 'p-grace', summary, payload: { suite: 'leave' }, createdAt: new Date() });
const read = (o: ReturnType<typeof grace>, message: string) => o.assistant.whatTheMessageIs(ORG, 'pid-grace', { message, channel: 'whatsapp', open: [] });

describe('a reply to a waiting set-up stays with it', () => {
  it('her answer to the set-up question goes to Ask, not into a check-in (D-132)', async () => {
    const o = grace('the_check_in');
    park(o, 'suite_setup', QUESTION);
    const r = await read(o, 'It comes to me after two days.');
    expect(r.is).toBe('request');
    expect(itIsForACheckIn(r)).toBe(false);
  });

  /* The Brightwater demo, 30 December: "Yes" to "Shall I log 7 hours ... and send it to an admin to approve?" was read as finishing a check-in, and
     read "Your check-in is finished", with no hours kept. */
  it('a plain yes read as finishing a check-in goes to the question that waits for it', async () => {
    const o = grace('the_check_in', { is: 'request', checkInId: null, means: { kind: 'finished' } });
    const asked = 'Shall I log 7 hours on Atlas for Tuesday 29 December 2026 and send it to an admin to approve?';
    o.prisma.assistantTurn.findMany = jest.fn(async () => [{ content: asked }]);
    park(o, 'hours_entry', asked);
    const r: any = await read(o, 'Yes');
    expect(r.is).toBe('request');
    expect(r.means).toBeUndefined();
    /* With nothing waiting, "I'm done" still finishes the check-in. */
    o.proposals.length = 0;
    expect(((await read(o, "I'm done")) as any).means?.kind).toBe('finished');
  });

  it('when the read of her reply fails, the set-up still hears it', async () => {
    const o = grace('fails');
    park(o, 'suite_setup', QUESTION);
    expect((await read(o, 'Then it goes to me.')).is).toBe('request');
  });

  it('news about something else, beside the set-up, still goes where news goes', async () => {
    const o = grace('ask');
    park(o, 'suite_setup', QUESTION);
    expect((await read(o, 'The office move is done, we are in the new building.')).is).toBe('note');
  });

  it('with nothing waiting, news is news', async () => {
    const o = grace('the_check_in');
    expect((await read(o, 'The office move is done, we are in the new building.')).is).toBe('note');
  });

  it('the say-back waits after a side question, with every line of it, so Ask answers from it (D-131)', async () => {
    const o = grace('the_check_in');
    park(o, 'suite_setup_confirm', SAY_BACK);
    const waiting = await aSayBackWaitingFor(o.prisma, ORG, 'p-grace');
    expect(waiting?.said).toContain('Sick leave of more than two working days needs a sick note.');
    expect(waiting?.line).toBe(`You have not answered this yet. ${SAY_BACK}`);
  });

  it('an answer beside a waiting set-up only answers: the set-up\'s own line says the next step, not an offer in the answer', () => {
    const read = { lead: 'Sick leave of more than two working days needs a sick note.', points: ['Each person has 10 days of paid sick leave a year.'], offer: 'Shall I set it up like this?' };
    expect(theAnswerInItsShape(read, { all: 2000 })).toContain('Shall I set it up like this?');
    expect(theAnswerInItsShape(read, { all: 2000, offers: false })).toBe('Sick leave of more than two working days needs a sick note.\n\nEach person has 10 days of paid sick leave a year.');
  });

  /* The Busara run, B3.4: Subira was asked which days are her session days; on WhatsApp the reading did not see that a set-up asked on WhatsApp waited. */
  it('her answer to a question about a check-in she is setting up goes to it, on the door it was asked on', async () => {
    const o = grace('the_check_in');
    const setUp = { id: 'pr-lab', state: 'PARKED', kind: CHECK_IN_SETUP_KIND, personExternalId: 'p-grace', summary: 'Which days are your session days?', payload: { asked: 'talking', channel: 'whatsapp' }, createdAt: new Date() };
    (o.prisma.assistantProposal as any).findMany = jest.fn(async ({ where }: any) => (where?.payload?.equals === setUp.payload.channel && (!where.state || where.state === setUp.state) ? [setUp] : []));
    expect((await read(o, 'Tuesdays and Thursdays.')).is).toBe('request');
    /* Set aside, it holds nothing back: news is news. */
    setUp.state = 'DROPPED';
    expect((await read(o, 'The office move is done.')).is).toBe('note');
  });

  it('a check-in waiting for them to confirm it is among what the reading sees, with its client', async () => {
    const o = grace('ask');
    o.prisma.ground = { ...(o.prisma.ground ?? {}), findMany: jest.fn(async ({ where }: any) => (where?.status === 'AWAITING_LEAD' ? [{ id: 'g-savings', label: 'Savings groups' }] : [])) };
    o.prisma.workItem = { ...((o.prisma as any).workItem ?? {}), findMany: jest.fn(async () => [{ groundId: 'g-savings', fields: { Client: 'Mavuno Demo Trust' } }]) };
    o.prisma.person.findFirst = jest.fn(async () => ({ externalId: 'p-grace', linkedUserId: 'u-grace', email: 'grace@demo.test' }));
    (o.prisma.assistantProposal as any).findMany = jest.fn(async () => []);
    const seen: string[] = [];
    (o.assistant as any).engine.extract = jest.fn(async (_p: string, h: any[], tool: any) => { if (tool?.name === WHAT_A_MESSAGE_IS_SCHEMA.name) { seen.push(h[0].content); return { is: 'request' }; } return null; });
    await read(o, 'I confirm the Mavuno project.');
    expect(seen[0]).toContain('- (ask) The check-in "Savings groups", for the client Mavuno Demo Trust, was set up for them to run, and waits for them to confirm it. Nobody in it is invited until they do.');
  });
});
