import { answerFromTheDocuments, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';

/**
 * WHAT ASK IS GIVEN AND TOLD, FOR TWO ANSWERS IN THE CHANNELS MONTH, RUN 6. The model is not called: what it is given and told is printed.
 *
 * R6-21. Zawadi Achieng, the finance officer at Tumaini Water Services, asked on WhatsApp on Friday 29 January 2027 "How much did we pay the
 * courier last time?" and read "You asked how much was paid to the courier last time, and I can't share that with you. Ask Amani." with no
 * reason. The run's code was built before b5dbbec75, which gives the model the day the check-ins she is not in began and asks for the reason.
 * The only courier payment at Tumaini, KES 11,850 on 13 January, is in Amani's weekly update from each department, which she is not in and
 * which began on 11 January, so "last time" may be in it: she is told why she cannot have it, and whom to ask.
 *
 * R6-25 and R6-17. Amani read "On the record on 18 January, Halima Said said..." and "the only one who has answered on the record". The
 * prompt itself told the model to say "on the record" for a line from a check-in. It now asks for the day and who said it, as "On 18 January,
 * Halima said", and never "on the record". The prompt is the file's constant; no PromptVersion overrides it.
 */
const ZAWADI = { organizationId: 'org-tumaini', userId: 'u-zawadi', question: 'How much did we pay the courier last time?' };

function tumaini() {
  const prisma: any = {
    ground: {
      findMany: jest.fn(async ({ where }: any = {}) => (where?.NOT
        ? [{ createdAt: new Date('2027-01-11T05:00:00Z'), initiator: { firstName: 'Amani', lastName: 'Wekesa' } }]
        : [])),
    },
  };
  const asked: { system: string; said: string }[] = [];
  const engine = {
    extract: jest.fn(async (system: string, history: any[]) => {
      asked.push({ system, said: String(history[0]?.content ?? '') });
      return { found: false, whyNot: 'I can\'t find a courier payment in what has been sent here. Amani would know.' };
    }),
  };
  return { prisma, engine, asked };
}

describe('Zawadi asks how much was paid to the courier last time (R6-21)', () => {
  it('the model is given her question, who runs the check-ins she is not in and the day they began, and is told to say why', async () => {
    const t = tumaini();
    const reads = await answerFromTheDocuments({ prisma: t.prisma, engine: t.engine }, {
      ...ZAWADI,
      also: [{ fileName: 'WHAT YOU ASKED BEFORE, AND WHAT GROUNDWORK SAID', content: 'You asked what finance spent in December.' }],
    });
    const given = t.asked[t.asked.length - 1].said;
    console.log(`WHAT THE MODEL IS GIVEN FOR ZAWADI\n${given}\n\nWHAT ZAWADI READS, WHEN THE MODEL GIVES THE REASON IT IS TOLD TO\n${reads}`);
    expect(given).toContain('QUESTION: How much did we pay the courier last time?');
    expect(given).toContain('They are run by Amani Wekesa. The earliest of them began on Monday 11 January');
    expect(given).not.toMatch(/11,850|courier entry/);
    /* CHANGED for R11-15 (channels month, run 11): "so I can't share it with you" was a privacy note and a guess that something hidden
       exists, both banned. She is now told plainly who would know, and nothing about what is kept from her. */
    expect(t.asked[t.asked.length - 1].system).toContain('say plainly who would know, naming the person by first name, such as "I can\'t find a courier payment in what has been sent here. Hajiya would know."');
    expect(reads).toBe('I can\'t find a courier payment in what has been sent here. Amani would know.');
  });
});

describe('Ask names the day and who said it, never "on the record" (R6-25, R6-17)', () => {
  it('the prompt asks for "On 18 January, Halima said" and no longer for "on the record"', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('When it comes from "the record of" a check-in, say only the day and who said it, as "On 18 January, Halima said". Never write "on the record"');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).not.toContain('say "on the record" instead');
  });
});
