import { AssistantService } from './assistant.service';
import { byEmail } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/**
 * THE 21 DECEMBER DEMO RUN, F5.E5, AS HAJIYA FATIMA, BY EMAIL. Her answer on number 2 ended "Would you like me to go through the sugar
 * refinery spare parts application next, which has ₦185,000,000 in duty value at stake?". She replied "Yes, please." and read only
 * "Understood, thank you.": the model that meets a short yes was told nothing waited for her answer and to offer nothing, so the offer it had
 * just made was dropped. Her yes is now read beside what was last said, and a yes that takes up an offer is the question she now asks,
 * answered on Ask's one road. A yes to something that offered nothing is still met in a few words, and nothing is answered for it.
 *
 * The model is a stand-in that reads what it is handed: it says what she now asks only when the last thing said offered to go through
 * something. What is checked is what she reads, and which question the one road was asked.
 */
const THE_ANSWER_ON_NUMBER_2 = [
  'Number 2 is the Import Duty Exemption Certificate application for packaging machinery, sent on Tuesday 3 November 2026, which puts ₦92,500,000 in duty value at stake because the Ministry of Finance reply expected by Tuesday 5 January 2027 is overdue.',
  'The application covers 2 form-fill-seal packaging machines with a duty value of ₦61,000,000 and 3 carton erectors and sealers with a duty value of ₦31,500,000, making ₦92,500,000 in total.',
  'x'.repeat(1400),
  'Would you like me to go through the sugar refinery spare parts application next, which has ₦185,000,000 in duty value at stake?',
].join('\n');

function theBed(lastSaid: string) {
  const asked: string[] = [];
  const prisma: any = {
    person: { findFirst: async () => null, findMany: async () => [] },
    ground: { findMany: async () => [] },
    assistantTurn: { findMany: async () => [{ content: lastSaid }] },
    assistantProposal: { findFirst: async () => null, findMany: async () => [] },
  };
  const engine = {
    extract: async (_system: string, messages: any[]) => {
      const content = String(messages?.[0]?.content ?? '');
      return /go through the sugar refinery spare parts application next/.test(content)
        ? { reply: '', asks: 'Go through the sugar refinery spare parts application with me.' }
        : { reply: 'Good, thank you.' };
    },
  };
  const service: any = Object.create(AssistantService.prototype);
  Object.assign(service, {
    prisma, engine, prompts: { getActive: async () => null }, logger: { log: () => undefined, warn: () => undefined, error: () => undefined },
    whatSheRuns: async () => ({ live: [] }),
    /* No direction waits for her agreement here (wip/r11 reads that before a short yes). */
    theDirectionWaitingFor: async () => [],
    aQuestionAnsweredFromTheDocuments: async (_o: string, _w: string, _u: string, _g: string | null, question: string) => {
      asked.push(question);
      return { lane: 'answer_from_documents', composedBy: 'model', blocks: [{ type: 'text', body: 'The sugar refinery spare parts application, reference TED/IDEC/2026/0418, puts ₦185,000,000 in duty value at stake.' }] };
    },
  });
  return { service, asked };
}

const whatTheyRead = (reply: any) => reply.blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

describe('A yes to an offer is read against the offer (the 21 December demo run, F5.E5)', () => {
  it('Hajiya Fatima\'s "Yes, please." to "go through the spare parts next?" is answered with the spare parts, by email', async () => {
    const { service, asked } = theBed(THE_ANSWER_ON_NUMBER_2);
    const reply = await byEmail(() => service.anAgreementAnswered('org-halden', 'person-f', 'x-fatima', 'u-fatima', 'Yes, please.'), THE_ANSWER_ON_NUMBER_2);
    const reads = whatTheyRead(reply);
    console.log(`WHAT HAJIYA FATIMA READS\n${reads}`);
    expect(asked).toEqual(['Go through the sugar refinery spare parts application with me.']);
    expect(reads).toBe('The sugar refinery spare parts application, reference TED/IDEC/2026/0418, puts ₦185,000,000 in duty value at stake.');
    expect(reads).not.toMatch(/Understood|thank you/i);
  });

  it('the offer at the end of a long answer is the part the model reads', async () => {
    const seen: string[] = [];
    const { service } = theBed(THE_ANSWER_ON_NUMBER_2);
    const extract = service.engine.extract;
    service.engine = { extract: async (s: string, m: any[]) => { seen.push(String(m?.[0]?.content ?? '')); return extract(s, m); } };
    await service.anAgreementAnswered('org-halden', 'person-f', 'x-fatima', 'u-fatima', 'Yes, please.');
    expect(seen[0]).toContain('Would you like me to go through the sugar refinery spare parts application next');
  });

  it('a yes to something that offered nothing is met in a few words, and no question is answered for it', async () => {
    const { service, asked } = theBed('I have passed your message to Abubakar.');
    const reply = await service.anAgreementAnswered('org-halden', 'person-f', 'x-fatima', 'u-fatima', 'Ok.');
    expect(asked).toEqual([]);
    expect(reply.lane).toBe('an_agreement');
    expect(whatTheyRead(reply)).toBe('Good, thank you.');
  });

  it('a yes to an offer to follow up with somebody becomes that instruction, with the words shown before anything goes', async () => {
    const { service, asked } = theBed('No car has been booked yet. Shall I follow up with Patience on the ministry confirmation and your car?');
    const INSTRUCTION = 'Ask Patience whether the ministry has confirmed and whether the car is booked.';
    const SAID_BACK = 'I will send Patience this. Please tell Ebele whether the ministry has confirmed and whether the car is booked. Shall I send it?';
    const heard: string[] = [];
    service.engine = { extract: async () => ({ reply: '', asks: INSTRUCTION, to_be_done: true }) };
    service.executive = { whatItChanges: async ({ message }: any) => { heard.push(message); return { said: SAID_BACK, left: [] }; } };
    const reply = await service.anAgreementAnswered('org-halden', 'person-f', 'x-ebele', 'u-ebele', 'Yes');
    expect(heard).toEqual([INSTRUCTION]);
    expect(asked).toEqual([]);
    expect(whatTheyRead(reply)).toBe(SAID_BACK);
  });
});
