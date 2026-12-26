import { whereAFileGoes, whatAFileIsFor, thePlaces, type WhereAFileCouldGo } from './what-a-file-is-for';

/**
 * A FORWARDED LETTER GOES TO THE CHECK-IN IT IS ABOUT (the 19 December demo run, issue 5, F1.3 and F5.F1.3).
 *
 * The lead forwarded a hearing invitation to the office address. She runs two check-ins and none was open, so the only places offered were
 * her history and the Desk, and she was asked "What is it for?". Now every check-in of hers is a place, said with what it is about, and the
 * model chooses the one whose work the letter is about. It asks only when it cannot tell. The model is stubbed: what is checked is what it is
 * offered and what the product does with its answer.
 */

const LETTER = { fileName: "Hearing invitation.pdf", named: true, caption: "FYI", words: 'Invitation to a public hearing on the 2027 budget estimates, Committee on Appropriations, 14 January 2027.' };
const could: WhereAFileCouldGo = {
  checkIn: null, receipt: null, report: false, desk: null, spending: false, history: { organisation: 'Halden' },
  theirCheckIns: [
    { groundId: 'g-bills', label: 'Bills and hearings', about: 'the bills before the Assembly and the hearings on them' },
    { groundId: 'g-office', label: 'Office running', about: 'supplies, the front desk and visitors' },
  ],
};

describe('a forward from somebody with check-ins but none open', () => {
  it('every one of their check-ins is a place, said with what it is about', () => {
    expect(thePlaces(could)).toContain('check-in');
  });

  it('the model is offered each check-in by number, and the one it names is where it goes', async () => {
    const extract = jest.fn(async () => ({ for: 'check-in 1' }));
    const went = await whereAFileGoes(extract, could, LETTER);
    expect(went).toEqual({ for: 'check-in', checkIn: could.theirCheckIns![0] });
    const content = (extract.mock.calls[0] as any)[1][0].content as string;
    expect(content).toContain('check-in 1 (on your check-in "Bills and hearings", which is about the bills before the Assembly and the hearings on them)');
    expect(content).toContain('check-in 2 (on your check-in "Office running"');
    expect((extract.mock.calls[0] as any)[0]).toContain('choose the one whose work the file is about');
    expect(await whatAFileIsFor(extract, could, LETTER)).toBe('check-in');
  });

  it('when the model cannot tell between two, it is not guessed', async () => {
    const went = await whereAFileGoes(jest.fn(async () => ({ for: 'unclear' })), could, LETTER);
    expect(went.checkIn).toBeUndefined();
  });

  it('with only one check-in of theirs and nothing to read, it goes there', async () => {
    const one = { ...could, theirCheckIns: [could.theirCheckIns![0]] };
    expect(await whereAFileGoes(undefined, one, { ...LETTER, caption: undefined, words: undefined })).toEqual({ for: 'check-in', checkIn: one.theirCheckIns[0] });
  });
});

/* The 21 December demo run, F1.9: the read of where a file goes waited 40 seconds behind board readings while Tunde waited for his reply. */
describe('where a file goes is a read a person waits on', () => {
  it('is asked as an answer, so it never queues behind background work', async () => {
    const extract = jest.fn(async () => ({ for: 'check-in 1' }));
    await whereAFileGoes(extract, could, LETTER);
    expect((extract.mock.calls[0] as any)[3]).toMatchObject({ anAnswer: true });
  });
});
