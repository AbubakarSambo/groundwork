import { whatTheyMayNotRead, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';

/**
 * "I CAN'T SHARE IT" ONLY WHERE IT COULD BE TRUE, AND WITH ITS REASON (channels month, run 6, R6-9).
 *
 * Zawadi Achieng, the finance officer at Tumaini Water Services, asked on WhatsApp on Wednesday 13 January 2027 "What did finance spend in
 * December?". Nothing she may read held it, and the only check-in she is not in, Amani's weekly update from each department, began on Monday
 * 11 January 2027. She read "You asked what finance spent in December, and I can't share that with you. Ask Amani.": no reason, and untrue,
 * since nothing from December could be in a check-in that began in January. The model is now told the day the earliest began, and told to
 * give the reason, or to say there is no record when what was asked is from before that day.
 */
describe('what Zawadi may not read in Tumaini', () => {
  it('names who runs it and the day the earliest began, and nothing of what is in it', async () => {
    const prisma: any = { ground: { findMany: jest.fn(async () => [
      { createdAt: new Date('2027-01-11T05:00:00Z'), initiator: { firstName: 'Amani', lastName: 'Wekesa' } },
      { createdAt: new Date('2027-01-12T09:00:00Z'), initiator: { firstName: 'Amani', lastName: 'Wekesa' } },
    ]) } };
    const block = await whatTheyMayNotRead(prisma, { organizationId: 'org-tumaini', userId: 'u-zawadi' });
    console.log(`WHAT THE MODEL IS TOLD ZAWADI MAY NOT READ\n${block!.content}`);
    expect(block!.content).toMatch(/^There are check-ins in the organisation that you are not in, so nothing said in them is yours to read\. They are run by Amani Wekesa\. The earliest of them began on Monday 11 January( 2027)?, so nothing from before that day is in them\.$/);
    expect(prisma.ground.findMany.mock.calls[0][0].select).toEqual({ createdAt: true, initiator: { select: { firstName: true, lastName: true } } });
  });

  it('the model is told to give the reason, and to say there is no record for what is older than all of them', () => {
    /* CHANGED for R11-15: the reason is now who would know, never that something is kept from her or can't be shared. */
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('"I can\'t find a courier payment in what has been sent here. Hajiya would know."');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('When what they ask about is from before the earliest day given, it cannot be in them: say there is no record of it in Groundwork.');
  });
});
