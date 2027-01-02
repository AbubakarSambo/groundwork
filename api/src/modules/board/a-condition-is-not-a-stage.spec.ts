import { theRecordsPrompt } from './the-kind-of-work';

/**
 * A CONDITION IS NOT A STAGE (20-day run, fix round 5, D-12-R3-02). Lilian's kiosk handover board said "Work on Chemka 2 is under way",
 * which nobody said. The only line was "None of them is handed over yet. We hand over all four together once Chemka 2 is fixed and
 * Chemka 4 is inspected", and the records reader gave Chemka 2 the stage "In progress" from "once Chemka 2 is fixed". The reader is not a
 * stored prompt (it is built from the kind of work each time), so the words below are the ones that run.
 */
describe('the records reader is told that a condition says nothing about a stage', () => {
  it.each(["an office's open items", 'a funded project', 'client delivery'] as const)('for %s', (kind) => {
    const prompt = theRecordsPrompt(kind as any);
    /* Changed in fix plan 9, L2: the stage is read from the latest line about the thing, so the sentence it was asked by now says so. */
    expect(prompt).toContain('Its stage is where the latest line about it says it stands now, read for what it means');
    expect(prompt).toContain('from "We hand over all four together once Chemka 2 is fixed", Chemka 2 has no stage, because the line does not say anybody is working on it.');
  });
});

/**
 * EACH ITEM AND ITS DATE ARE READ FROM THE WHOLE RECORD (fix plan 9, L2: D-12-R3-02, D-08-R9-02, D-03-R9-02, D-03-R7-02). Chemka 2 stayed
 * "In progress" after "Chemka 2 failed because the tap stand is leaking"; the rooms and the restaurant read "Nobody has given a date" while
 * another line dated the shoot 20 January, and that date went on the hotel; "15 tanks", "the other 9" and each repaired site became items
 * of their own. One owner, the records reader, is told to read every line about a thing before its stage and its date.
 */
describe('the records reader reads each thing from every line about it', () => {
  it.each(["an office's open items", 'a funded project', 'client delivery', 'distribution operations'] as const)('for %s', (kind) => {
    const prompt = theRecordsPrompt(kind as any);
    expect(prompt).toContain('a count, a figure or a list of places inside a line ("15 tanks", "the other 9", "Delivered 5, Accepted 1", the sites where the work was done, "the other three clinics") says more about the thing the line is about');
    expect(prompt).toContain('from "Chemka 2 failed because the tap stand is leaking", it waits on the repair, so give the stage for waiting on somebody else where there is one, and otherwise none; it is under way only where a line says somebody has started the work.');
    expect(prompt).toContain('Its due date is the day any line about it gives');
    expect(prompt).toContain('A date belongs to the thing that is due that day, never to the person or the company who said it.');
    expect(prompt).not.toContain('Give a due date only when the line says one');
  });
});

/**
 * A LINE IN ANOTHER CHECK-IN, AND HOW IT STANDS, IS READ WITH THE ITEM (fix plan 10, M2: D-12-R3-02). Reading Peter's check-in alone, the
 * reader saw his "The committee has not opened the bank account" and never Mercy's line, in her own open check-in, that the bank's letter
 * proves the account opened; the bank account went back to "Waiting on someone else" at every re-read. This is what the reader is given.
 */
describe('the records reader reads the other check-ins and each line as it stands', () => {
  it("Peter's check-in is read beside Mercy's proved line, and only Peter's lines can give records", async () => {
    const { BoardListener } = require('./board.listener');
    const mercy = [{ text: 'the committee opened its account at the Kabarnet branch of the cooperative bank on Wednesday.', participantId: 'p-mercy', createdAt: new Date('2027-01-14T22:36:50Z'), standing: 'proved', anchoredDocumentId: 'd-bank-letter' }];
    const peter = [
      { id: 'e-tap', text: 'Chemka 2 failed because the tap stand is leaking', participantId: 'p-peter', createdAt: new Date('2027-01-14T22:38:22Z'), anchoredDocumentId: null, standing: 'said' },
      { id: 'e-bank', text: 'The committee has not opened the bank account, the chairman is still waiting for the ID copies from two members.', participantId: 'p-peter', createdAt: new Date('2027-01-14T22:38:22Z'), anchoredDocumentId: null, standing: 'said' },
    ];
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ kindOfWork: "an office's open items", workStages: null, organizationId: null, participants: [
        { id: 'p-mercy', partyType: 'MEMBER', user: { firstName: 'Mercy', lastName: 'Jeptoo' } },
        { id: 'p-peter', partyType: 'MEMBER', user: { firstName: 'Peter', lastName: 'Kiprop' } },
      ] })) },
      checkIn: { findMany: jest.fn(async () => [{ id: 'c-peter' }]), findUnique: jest.fn(async () => null) },
      recordEntry: { findMany: jest.fn(async ({ where }: any) => (where.checkInId === 'c-peter' ? peter : where.OR?.some((o: any) => o.checkInId?.not === 'c-peter') ? mercy : [])) },
      workItem: { findMany: jest.fn(async () => []), create: jest.fn(async () => ({ id: 'w' })), update: jest.fn(async () => ({})) },
    };
    const extract = jest.fn(async () => ({ records: [] }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-s3-12' });
    const asked = String((extract.mock.calls[0] as any[])[1][0].content);
    console.log(`WHAT THE RECORDS READER IS GIVEN:\n${asked}`);
    expect(asked).toContain('Lines said in the other check-ins, to read only (give no record for them):');
    expect(asked).toContain('Mercy Jeptoo said: the committee opened its account at the Kabarnet branch of the cooperative bank on Wednesday. (proved, with a document behind it)');
    expect(asked).toMatch(/\[e-bank\] On .*, Peter Kiprop said: The committee has not opened the bank account/);
    /* Mercy's line carries no id, so it can give no record of its own. */
    expect(asked).not.toMatch(/\[[^\]]+\] On [^\n]*Mercy Jeptoo said/);
  });

  /* Changed 20 December (one-source audit, R2 leftover): since R2 a line its recipient confirmed is marked "(proved, confirmed by the
     person who received it)", never as proved by a document, so the rule is about any proved line, as the owner of proof marks it. */
  it('a proved line outranks a later line that is only said, and a failed inspection waits for its repair', () => {
    const prompt = theRecordsPrompt("an office's open items" as any);
    expect(prompt).toContain('A line marked as proved, however it was proved, says where a thing stands over a line that is only somebody\'s word, even a later one');
    expect(prompt).not.toMatch(/proved by a document/);
    expect(prompt).toContain('In progress (a line says somebody has started working on it and nothing is sent yet; what is wrong with it, that nobody has it, or what somebody will do about it later has started nothing)');
    expect(prompt).toContain('it failed a check or an inspection and waits for a repair or a fix');
  });
});

/**
 * A READ THAT FAILS IS NEVER TAKEN AS A READING (fix plan 10, left from M1). A records read that came back with nothing (no tool call on the
 * model's own two tries, or a timeout) was kept as "no records", and the items silently kept an older reading's stages.
 */
describe('a failed records read is asked once more, then logged as failed and changes nothing', () => {
  const bed = (answers: any[]) => {
    const { BoardListener } = require('./board.listener');
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ kindOfWork: "an office's open items", workStages: null, organizationId: null, participants: [{ id: 'p-peter', partyType: 'MEMBER', user: { firstName: 'Peter', lastName: 'Kiprop' } }] })) },
      checkIn: { findMany: jest.fn(async () => [{ id: 'c-peter' }]), findUnique: jest.fn(async () => null) },
      recordEntry: { findMany: jest.fn(async ({ where }: any) => (where.checkInId === 'c-peter' ? [{ id: 'e-tap', text: 'Chemka 2 failed because the tap stand is leaking', participantId: 'p-peter', createdAt: new Date('2027-01-14T22:38:22Z'), standing: 'said' }] : [])) },
      workItem: {
        findMany: jest.fn(async () => [{ id: 'w-chemka-2', kind: 'office item', name: 'Chemka 2', stage: 'Waiting on someone else', fields: { _stages: [{ stage: 'Waiting on someone else', on: '2027-01-14T22:38:22.000Z', by: 'check-in' }] }, ownerParticipantId: null }]),
        create: jest.fn(async () => ({ id: 'w' })), update: jest.fn(async () => ({})),
      },
    };
    const extract = jest.fn(async (_p: string, _m: any, tool: any) => { if (tool?.name !== 'emit_work_records') return null; const a = answers.shift(); if (a instanceof Error) throw a; return a; });
    const listener = new BoardListener(prisma, { extract } as any);
    const warned: string[] = [];
    (listener as any).logger = { log: () => undefined, warn: (m: string) => warned.push(m) };
    const reads = () => extract.mock.calls.filter((c: any[]) => c[2]?.name === 'emit_work_records').length;
    return { prisma, extract, listener, warned, reads };
  };

  it('nothing back twice: Chemka 2 keeps its stage, and the failure is said', async () => {
    const b = bed([null, new Error('Gemini extract() timed out')]);
    await b.listener.onKindOfWorkRead({ groundId: 'g-s3-12' });
    expect(b.reads()).toBe(2);
    expect(b.prisma.workItem.update).not.toHaveBeenCalled();
    expect(b.warned.join('\n')).toContain('Reading the records for check-in c-peter failed: the reader gave no answer on two tries, so the items are kept as they were and nothing was read');
  });

  it('nothing back once, then a reading: the reading is used', async () => {
    const b = bed([null, { records: [{ lineId: 'e-tap', kind: 'office item', name: 'Chemka 2', stage: 'Waiting on someone else', sameAs: 'w-chemka-2' }] }]);
    await b.listener.onKindOfWorkRead({ groundId: 'g-s3-12' });
    expect(b.reads()).toBe(2);
    expect(b.prisma.workItem.update).toHaveBeenCalled();
  });
});
