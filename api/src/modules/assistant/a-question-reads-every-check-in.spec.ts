import { answerFromTheDocuments, NOT_OPENED, WHICH_TO_OPEN_PROMPT } from './a-question-is-answered-from-the-documents';
import { ONE_READ } from '../documents/what-a-document-says';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * HALDEN ROUND 3, GROUP 5. Ask read one 60,000-character slice chosen by word overlap, so "What is costing the Group money?" left out the
 * ₦105m demurrage and the ₦174m levy, and "I could not read" was said of files it held. Four check-ins, each with a record of about 40,000
 * characters: where each one stands is read for every question, the model picks what to open whole, and the answer cites all four.
 */
const OFFICES = [
  { id: 'g-ports', label: 'Ports and shipping', item: { name: 'Demurrage on the Kribi Star', Amount: '₦105m', Due: '12 December' } },
  { id: 'g-levy', label: 'State levies', item: { name: 'Levy arrears, Ogun', Amount: '₦174m', Due: '20 December' } },
  { id: 'g-fed', label: 'Federal permits', item: { name: 'Import permit renewal', Amount: '₦12m', Due: '5 January' } },
  { id: 'g-fin', label: 'Finance', item: { name: 'Bank charges on the cash book', Amount: '₦41,265.64', Due: '31 December' } },
];
const FILES = Array.from({ length: 640 }, (_, i) => ({ fileName: `weekly-cash-position-and-shipping-schedule-${String(i).padStart(4, '0')}.xlsx`, createdAt: new Date('2026-11-02T10:00:00Z') }));

function anOrganisation(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: { findMany: jest.fn(async ({ where }: any) => (where?.NOT ? [] : OFFICES.map((o) => ({ id: o.id, label: o.label, initiatorId: 'u-ebele' })))) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => [{ id: `p-${where.groundId}`, groundId: where.groundId, userId: 'u-baraka', email: 'baraka@halden.test', nameGiven: null }]) },
    user: { findMany: jest.fn(async () => [{ id: 'u-baraka', firstName: 'Baraka', lastName: 'Okafor' }]) },
    checkIn: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async ({ where }: any) => { const o = OFFICES.find((x) => x.id === where.groundId)!; return [{ id: `w-${o.id}`, kind: 'office item', name: o.item.name, stage: 'Open', fields: { Amount: o.item.Amount, Due: o.item.Due }, ownerParticipantId: `p-${o.id}` }]; }) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async ({ where }: any) => (where?.participantId ? FILES : [])) },
  };
}

describe('a question reads every check-in', () => {
  it('where each check-in stands is read, the model opens what it picks, and the answer cites all four', async () => {
    const asked: any[] = [];
    const extract = jest.fn(async (system: string, history: any[], tool: any) => {
      asked.push({ system, content: history[0].content, tool: tool.name });
      if (tool.name === 'which_to_open') return { open: [2] };
      return {
        found: true,
        lead: 'Four things are costing the Group money now.',
        /* Each office item's amount and day said as a pointer to its check-in's account, as Ask now writes them (one-source plan, step 4, part 5). */
        /* Changed again (the correction of direction): each point is the writer's whole sentence, in the record's words, listing its item. */
        points: OFFICES.map((o) => [{ about: [{ fact: 'detail', ref: `w-${o.id}`, label: 'Amount' }, { fact: 'detail', ref: `w-${o.id}`, label: 'Due' }], says: `For ${o.item.name}, the amount is ${o.item.Amount} and the due is ${o.item.Due}, and that money is at stake until then.` }]),
        offer: 'I can go through each one.',
      };
    });
    const said = await answerFromTheDocuments({ prisma: anOrganisation(), engine: aModelWhoseCheckFindsNothing({ extract }) }, { organizationId: 'o', userId: 'u-ebele', question: 'What is costing the Group money?' });
    console.log(`EBELE READS\n${said}`);

    const pick = asked.find((a) => a.tool === 'which_to_open');
    expect(pick.system).toBe(WHICH_TO_OPEN_PROMPT);
    for (const o of OFFICES) expect(pick.content).toContain(`the record of ${o.label}`);

    const answer = asked.find((a) => a.tool === 'answer_from_the_documents');
    for (const o of OFFICES) {
      expect(answer.content).toContain(`the record of ${o.label}, where things stand`);
      expect(answer.content).toContain(o.item.Amount);
    }
    /* The one picked is opened whole; the others are named, never said to be unreadable. */
    expect(answer.content).toContain('DOCUMENT "the record of State levies":');
    expect(answer.content).toContain(NOT_OPENED);
    expect(answer.content).not.toMatch(/did not fit in this read|could not read/i);
    expect(answer.content.length).toBeLessThan(ONE_READ + 40_000);

    for (const amount of ['₦105m', '₦174m', '₦12m', '₦41,265.64']) expect(said).toContain(amount);
    expect(said).not.toMatch(/…|could not read/);
  });

  it('when all of it fits one read, all of it is read whole and nothing is picked', async () => {
    const small = anOrganisation();
    small.groundDocument.findMany = jest.fn(async () => []);
    const extract = jest.fn(async (_s: string, _h: any[], tool: any) => (tool.name === 'which_to_open' ? { open: [] } : { found: true, lead: 'The ₦105m demurrage costs the most.' }));
    await answerFromTheDocuments({ prisma: small, engine: aModelWhoseCheckFindsNothing({ extract }) }, { organizationId: 'o', userId: 'u-ebele', question: 'What is costing the Group money?' });
    expect(extract.mock.calls.map((c: any[]) => c[2].name)).toEqual(['answer_from_the_documents']);
  });
});

describe('what the asker may not read is said, with nothing of what is in it', () => {
  it('Baraka is told the check-ins he is not in exist and who runs them, never what they hold', async () => {
    const prisma = anOrganisation();
    prisma.ground.findMany = jest.fn(async ({ where }: any) => (where?.NOT
      ? [{ initiator: { firstName: 'Hajiya', lastName: 'Bello' } }]
      : [{ id: 'g-fin', label: 'Finance', initiatorId: 'u-ebele' }]));
    const extract = jest.fn(async (_s: string, _h: any[], tool: any) => (tool.name === 'which_to_open' ? { open: [] } : { found: false, lead: '', whyNot: "I can't share that with you. Ask Hajiya." }));
    const said = await answerFromTheDocuments({ prisma, engine: aModelWhoseCheckFindsNothing({ extract }) }, { organizationId: 'o', userId: 'u-baraka', question: 'Where does the Kano permit stand?' });
    console.log(`BARAKA READS\n${said}`);
    const content = (extract.mock.calls.find((c: any[]) => c[2].name === 'answer_from_the_documents') as any[])[1][0].content;
    expect(content).toContain('WHAT YOU MAY NOT READ');
    expect(content).toContain('They are run by Hajiya Bello.');
    expect(said).toMatch(/^I can't share that with you\. Ask Hajiya\./);
    expect(said).not.toMatch(/nothing on record|not in them/i);
  });
});
