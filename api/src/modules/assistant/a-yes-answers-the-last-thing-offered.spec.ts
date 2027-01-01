/**
 * A YES ANSWERS THE LAST THING OFFERED, AND A ONE-PARAGRAPH UPDATE CARRIES THE RECORD (20-day run, D-046 and D-047).
 *
 * D-046. Achieng's report ended with an offer to set up check-ins for its gaps. She then asked for a one-paragraph update and was answered.
 * The offer was still waiting, so her "Yes, write it." went to it, two replies back, and she was shown check-ins to open. Once Groundwork
 * answers a question, the answer is the last thing it said: what waited for a yes is let go, and the reading is given what was said in Ask
 * just before, so a yes is read against the last thing Groundwork said.
 *
 * D-047. The answer to "a one-paragraph update" goes whole in the lead, but only the lead's first sentence was kept, so she read one thin
 * sentence with no figures. The lead is kept whole, and each of its sentences is checked on its own.
 */
import { askGroundwork, textOf } from './request-92-harness';
import { theAnswerInItsShape, theAnswerWithItsFiguresChecked, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { WHAT_A_MESSAGE_IS_PROMPT } from './who-a-message-is-for';

const GAPS = 'Shall I set up check-ins to ask the people who can close the gaps in "Freight operations report" for the updates?';
const PARAGRAPH_ASKED = 'Give me a one-paragraph update on freight operations over the last four weeks. Just one paragraph, nothing else.';
const PARAGRAPH = 'Over the four weekly check-ins from 14 December to 4 January, Thabo Ndlovu reported 14, 16, 6 and 11 Johannesburg loads, with 2 late in the first week because of the Durban backlog. Wairimu Kamau cleared 22, 19, 12 and 18 shipments in Kenya. The bill of lading for the 31 December vessel is still not fixed, and Musa Kiprono has not confirmed it with the shipping line.';

describe('D-046: a yes answers the last thing offered', () => {
  const anAsk = () => {
    const extract = jest.fn(async (prompt: string) => (prompt === WHAT_A_MESSAGE_IS_PROMPT ? { is: 'question', means: { kind: 'question', about: 'freight operations' } } : null));
    const h = askGroundwork({ userId: 'lead-1', engine: { extract, respond: jest.fn(async () => { throw new Error('off'); }) }, parked: { id: 'gaps', kind: 'report_gaps_check_ins', state: 'PARKED', summary: GAPS, payload: { requestId: 'r1' }, createdAt: new Date() } });
    h.prisma.assistantProposal.updateMany = jest.fn(async () => ({ count: 1 }));
    h.prisma.assistantTurn.findMany = jest.fn(async () => [
      { role: 'assistant', content: `Here is your report, "Freight operations report". ... ${GAPS}`, createdAt: new Date() },
      { role: 'person', content: 'Write me a report on how freight operations have gone.', createdAt: new Date(Date.now() - 1000) },
    ]);
    const answered = jest.spyOn(h.service as any, 'aQuestionAnsweredFromTheDocuments').mockResolvedValue({ lane: 'answer_from_documents', composedBy: 'rules', blocks: [{ type: 'text', body: PARAGRAPH }] });
    return { ...h, extract, answered };
  };

  it('answering her question lets go of the offer that waited, so her next yes cannot reach it', async () => {
    const a = anAsk();
    jest.spyOn(a.service as any, 'theReadingOf').mockResolvedValue({ is: 'question', checkInId: null, stops: false });
    const said = textOf(await a.service.respond('org-a', 'p1', PARAGRAPH_ASKED));
    console.log(`ACHIENG ASKS\n${PARAGRAPH_ASKED}\nSHE READS\n${said}`);
    expect(a.answered).toHaveBeenCalled();
    expect(said).toBe(PARAGRAPH);
    expect(a.prisma.assistantProposal.updateMany).toHaveBeenCalledWith({
      /* Changed (ff49ad791, D-200): a set-up draft belongs to one channel, so what is let go is anything waiting that is not a set-up, or a
         set-up from this channel (Ask, on the web). A draft from WhatsApp is not this conversation's to let go. */
      where: {
        organizationId: 'org-a', personExternalId: 'u-1', state: 'PARKED', kind: { notIn: expect.arrayContaining(['context_turn']) },
        /* CHANGED (D-287M): a goal change said back on one channel waits on that channel, as a set-up does. */
        OR: [{ kind: { notIn: ['check_in_setup', 'goal_change'] } }, { kind: 'check_in_setup', payload: { path: ['channel'], equals: 'web' } }, { kind: 'goal_change', payload: { path: ['channel'], equals: 'web' } }],
      },
      data: { state: 'DROPPED', resolvedAt: expect.any(Date) },
    });
  });

  it('the reading is given what was said in Ask just before, oldest first', async () => {
    const a = anAsk();
    await a.service.respond('org-a', 'p1', 'Yes, write it.');
    const read: any = (a.extract.mock.calls as any[]).find((c) => c[0] === WHAT_A_MESSAGE_IS_PROMPT);
    const given = String((read?.[1] as any)?.[0]?.content ?? '');
    expect(given).toContain('Said just before, oldest first:');
    expect(given.indexOf('They: Write me a report')).toBeLessThan(given.indexOf('Groundwork: Here is your report'));
  });
});

describe('D-047: a one-paragraph update carries the figures the record holds', () => {
  it('the whole paragraph is kept, not its first sentence', () => {
    const said = theAnswerInItsShape({ lead: PARAGRAPH, points: [] });
    console.log(`ACHIENG READS\n${said}`);
    expect(said).toBe(PARAGRAPH);
    expect(said).toContain('14, 16, 6 and 11 Johannesburg loads');
    expect(said).toContain('22, 19, 12 and 18 shipments');
  });

  it('a sentence whose figure the record cannot carry is left out alone, and the rest of the paragraph stays', () => {
    const lead = `Thabo Ndlovu reported 14 Johannesburg loads in the first week. Freight cost KES 9,999,999 in December. Musa Kiprono has not confirmed the bill of lading.`;
    const docs = [{ fileName: 'Freight operations, weekly', content: 'Thabo Ndlovu: 14 Johannesburg loads, 2 late. Musa Kiprono: bill of lading not confirmed.', mayBeQuoted: [] }] as any;
    const { checked, notChecked } = theAnswerWithItsFiguresChecked({ found: true, lead, points: [] }, docs, PARAGRAPH_ASKED);
    expect(notChecked).toEqual(['KES 9,999,999']);
    expect(checked.lead).toBe('Thabo Ndlovu reported 14 Johannesburg loads in the first week. Musa Kiprono has not confirmed the bill of lading.');
  });

  it('the answer is told a paragraph carries the figures and facts the record holds', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('a full paragraph of several sentences, the answer first, carrying the figures and facts the record holds');
  });
});
