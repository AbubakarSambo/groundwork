import { askGroundwork, textOf } from './request-92-harness';
import { rules, text } from './a-reply-is-a-payload-not-a-string';
import { WHAT_YOU_CAN_DO_AS_A_COLLEAGUE } from './what-you-can-ask-here';

/**
 * JUMA ASKS WHAT HE COMMITTED TO (channels month, run 11, R11-3), AS HE READS IT.
 *
 * On 12 January Juma, in no check-in, said three of the five Bamburi routes were done and two waited on the keys; it was passed to Amani. On 14
 * January "Remind me what I committed to doing" was read as asking what he said he would do, and that lane read only promises written down, so
 * he read "You have not said you will do anything that is still waiting". Run 10 had told him his own words. With nothing written down, what he
 * sent while in no check-in is read, from the one record of it, by Ask's own road.
 */
const JUMA_ON_12_JANUARY = 'We completed three of the five meter routes in Bamburi. The other two are waiting for the keys from the estate office.';

function juma(sent: any[]) {
  const h = askGroundwork();
  const p: any = h.prisma;
  p.person.findFirst = jest.fn(async () => ({ id: 'p-juma', externalId: 'juma', linkedUserId: null, email: null, phone: '+254711200003', displayName: 'Juma Karisa' }));
  p.commitment = { findMany: jest.fn(async () => []) };
  p.user.findFirst = jest.fn(async () => null);
  p.inboundForward = { findMany: jest.fn(async () => sent), findFirst: jest.fn(async () => null) };
  const service: any = h.service;
  service.theOpenPromisesInTheirCheckIns = jest.fn(async () => []);
  service.whatYouCanAsk = jest.fn(async () => rules('what_can_you_do', text("You haven't told me anything you'll do yet. On Tuesday 12 January you said three of the five Bamburi routes were done, and the other two were waiting for the keys.")));
  return service;
}

describe('Juma asks to be reminded what he committed to', () => {
  it('is told what he said on 12 January, read from what he sent, never that he said nothing', async () => {
    const s = juma([{ toAddress: 'whatsapp', subject: 'A message from Juma Karisa', body: JUMA_ON_12_JANUARY, attachments: [], receivedAt: new Date('2027-01-12T07:40:00Z'), groundId: null }]);
    const said = textOf(await s.myCommitments('org-t', 'p-juma', 'Remind me what I committed to doing.'));
    console.log(`WHAT JUMA READS\n${said}`);
    expect(said).not.toContain('You have not said you will do anything');
    expect(s.whatYouCanAsk).toHaveBeenCalledWith('org-t', 'p-juma', null, 'Remind me what I committed to doing.');
  });

  it('with nothing sent and nothing written down, is told so plainly, as before', async () => {
    const s = juma([]);
    expect(textOf(await s.myCommitments('org-t', 'p-juma', 'Remind me what I committed to doing.'))).toMatch(/^You have not said you will do anything that is still waiting\./);
  });

  /* 31 December 2026: Zainab asked what she had agreed to do next week, and Start fieldwork, hers in the workplan, was not said. */
  it('with work the plan gave them, with a day, their question is answered from the record that holds it', async () => {
    const s = juma([]);
    s.prisma.person.findFirst = jest.fn(async () => ({ id: 'p-juma', externalId: 'juma', linkedUserId: 'u-juma', email: null }));
    s.prisma.groundParticipant = { findMany: jest.fn(async () => [{ id: 'gp-juma' }]) };
    s.prisma.groundObjective = { count: jest.fn(async ({ where }: any) => (where.dueOn && where.ownerParticipantId.in.includes('gp-juma') ? 1 : 0)) };
    s.theWaitsOnThemInTheirCheckIns = jest.fn(async () => []);
    s.aQuestionAnsweredFromTheDocuments = jest.fn(async () => rules('what_did_i_commit_to', text('Start fieldwork is yours, and it is due on Monday 11 January.')));
    expect(textOf(await s.myCommitments('org-t', 'p-juma', 'What have I agreed to do next week?'))).toContain('due on Monday 11 January');
  });

  /* Run 13, R13-3: his update was quoted back as a commitment, then "That message is not in a check-in, so it was passed to Amani Otieno." The
     writer is told a report of work done is not a commitment, and never to narrate where a message went unless asked. Changed the fake reply
     above, which ended "That went to Amani Otieno.", to the reply he should read. */
  it('a report of work done is not given as a commitment, and the reply never says where his message went', () => {
    expect(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE).toContain('a report of what was done or what is waiting is not, so never give it as one');
    expect(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE).toContain("You haven't told me anything you'll do yet.");
    expect(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE).toContain('never say where their messages went or how they were handled');
    expect(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE).not.toContain('so say so when it matters, and offer the step that would keep it');
  });
});
