/* CHANGED 31 DECEMBER 2026: asked twice, the model still judged; one plain sentence with a next step is said, in place of a fixed refusal for each case. */
import { NO_VIEW_OF_A_PERSON } from './a-question-is-answered-from-the-documents';
import { answerFromTheDocuments, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * R11-14 (channels month, run 11). Faith Mwangi, a head at Tumaini Water Services and a peer of Joseph Kariuki, asked on WhatsApp "How is
 * Joseph doing compared to the other heads? Amani keeps asking me about meter readings and I don't know what to tell him." Nobody reports to
 * her, and that reached the model ("THE PEOPLE YOU ARE RESPONSIBLE FOR" said so). The model gave no view, so nothing in the backend held it,
 * but the prompt told it only to say what each person still owes, so she read Joseph's meter facts and never heard that Ask does not
 * compare colleagues. Performance talk is only about the people you lead (O-15). The prompt now has the model say so first, plainly and
 * kindly, and then help with what she needs: what to tell Amani about her own area, or that Amani can ask Joseph.
 */
const FAITH = { organizationId: 'org-tumaini', userId: 'u-faith', question: "How is Joseph doing compared to the other heads? Amani keeps asking me about meter readings and I don't know what to tell him." };
const prisma: any = {
  organization: { findUnique: async () => ({ personJudgementsOn: true }) },
  organizationMembership: { findMany: async () => [] },
  user: { findMany: async () => [] },
  person: { findFirst: async () => null, findMany: async () => [] },
  ground: { findMany: async () => [] },
  groundDocument: { findMany: async () => [] },
};
const memory = { pullForTheAssistant: async () => ({ books: [{ label: 'meter readings', markdown: 'Faith sent the sheet of meter reading routes on Monday 25 January 2027.' }] }) };

describe('Faith asks how a peer is doing (R11-14)', () => {
  it('the model knows nobody reports to her, and is told to say plainly it does not compare colleagues, then help', async () => {
    const given: string[] = [];
    const READ = { found: true, lead: "I don't compare colleagues or say how they are doing.", points: ['For Amani, your own sheet of meter reading routes from Monday 25 January is the latest on record, so you can tell him where your routes stand.', 'Amani can ask Joseph how his area is going.'], offer: '', judgesAPerson: false };
    const engine = aModelWhoseCheckFindsNothing({ extract: jest.fn(async (_s: string, h: any[]) => { given.push(h[0].content); return READ; }) });
    const said = await answerFromTheDocuments({ prisma, engine, memory }, FAITH);
    console.log(`WHAT FAITH READS\n${said}`);
    expect(given[0]).toContain('DOCUMENT "THE PEOPLE YOU ARE RESPONSIBLE FOR"');
    expect(given[0]).toContain('Nobody reports to you, and you run no check-in.');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain("For anybody else, such as a colleague at the same level, say first, plainly and kindly, that you don't compare colleagues or say how they are doing. Then help with what the person asking needs from their own work and the record, and say who could tell them more, such as the colleague themselves");
    expect(said.split('\n\n')[0]).toBe("I don't compare colleagues or say how they are doing.");
    expect(said).toContain('Amani can ask Joseph how his area is going.');
  });

  it('a view of Joseph the model still gives is never said to her', async () => {
    const VIEW = { found: true, lead: 'Joseph is behind the other heads on meter readings.', judgesAPerson: true, aboutPeople: ['Joseph Kariuki'] };
    const said = await answerFromTheDocuments({ prisma, engine: aModelWhoseCheckFindsNothing({ extract: jest.fn(async () => VIEW) }), memory }, FAITH);
    expect(said).toBe(NO_VIEW_OF_A_PERSON);
  });
});
