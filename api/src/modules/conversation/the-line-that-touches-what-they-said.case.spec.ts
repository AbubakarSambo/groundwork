import { theLineWorthPuttingToThem, whatToPutToThem } from './the-line-that-touches-what-they-said';

const PLAN = {
  fileName: 'handover-plan.txt',
  who: 'Demo',
  fromTheLead: true,
  content: [
    'Handover plan, agreed 5 September.',
    'Daniel will finish the territory handover to Margaret by 19 September.',
    'Margaret will book fifteen qualified meetings a month from October.',
  ].join('\n'),
};

describe('the line worth putting to them', () => {
  it('finds the sentence that speaks to what they said and disagrees with it', () => {
    const hit = theLineWorthPuttingToThem('The territory handover from Daniel finished in August.', [PLAN]);
    expect(hit?.line).toContain('19 September');
    expect(hit?.fileName).toBe('handover-plan.txt');
    expect(hit?.fromTheLead).toBe(true);
  });

  /**
   * AND A SHARED MONTH IS NOT A SHARED SUBJECT. The plan's own header - "Handover plan, agreed 5
   * September." - matched somebody saying the handover finishes 19 September: two shared words,
   * "handover" and "september", two different dates, and the document flagged as contradicting
   * itself. Two things being about September is what makes them comparable, not what makes them
   * disagree.
   */
  it('does not flag a line whose only real overlap is the month', () => {
    const hit = theLineWorthPuttingToThem('Daniel finishes the territory handover by 30 September.', [PLAN]);
    expect(hit?.line).not.toContain('Handover plan, agreed');
  });

  /* Agreement is not worth a turn. */
  it('says nothing when they agree with the document', () => {
    expect(theLineWorthPuttingToThem('Daniel finishes the territory handover by 19 September.', [PLAN])).toBeNull();
  });

  /* LIVE until 2 January 2027: one date was looked for inside the other's letters, so "2 March" was found in "12 March" and the difference was never put to anybody. */
  it.each([
    ['2 March', '12 March', true], ['12 March', '2 March', true], ['1 June', '21 June', true], ['12th March', '2 March', true], ['March 12', '2 March', true], ['March 1', 'March 12', true], ['week 1', 'week 12', true], ['2/3', '12/3', true],
    ['12 March', '12 March', false], ['12th of March', 'March 12', false], ['March', '12 March', false], ['12 March', 'March 2027', false], ['12/3', '12/3/2027', false], ['week 2', 'week 2', false],
  ])('they say %s and the document says %s: put to them is %s', (said, written, differs) => {
    const doc = { ...PLAN, content: `The yard permit ends on ${written}.` };
    expect(!!theLineWorthPuttingToThem(`The yard permit ends on ${said}.`, [doc])).toBe(differs);
  });

  it('and nothing when they gave no date at all', () => {
    expect(theLineWorthPuttingToThem('The territory handover from Daniel is going fine.', [PLAN])).toBeNull();
  });

  it('and nothing when the subject is unrelated', () => {
    expect(theLineWorthPuttingToThem('I rewrote the onboarding email in August.', [PLAN])).toBeNull();
  });

  it('and nothing when there are no shared documents', () => {
    expect(theLineWorthPuttingToThem('The handover finished in August.', [])).toBeNull();
  });

  /**
   * FOUND BY DRIVING IT, NOT BY READING IT. The date pattern had capturing groups, so
   * `String.match` without /g returned [whole, group1, group2] with `undefined` for the optional
   * ones - and lowercasing that threw. A live check-in answered 500 on the first real sentence.
   */
  it('survives text where the optional parts of the pattern do not match', () => {
    expect(() => theLineWorthPuttingToThem('It was done in August, before the quarter started.', [PLAN])).not.toThrow();
    expect(() => theLineWorthPuttingToThem('We agreed 5/9 and then Q3 and then week 2.', [PLAN])).not.toThrow();
  });
});

/**
 * THE SESSION JUDGES WHETHER IT DISAGREES (the 19 December demo run). A line that shares a word and carries another date was put in front of
 * the reply as "That does not match what you have just told me", and an approval was told it contradicted a letter about something else.
 * The line now goes to the session to read against what they said, and it says it, word for word, only where the two truly differ.
 */
describe('what gets put to them', () => {
  const put = whatToPutToThem('The territory handover from Daniel finished in August.', [PLAN])!;

  it('hands the session the document\'s exact line, and says whose it is', () => {
    expect(put).toContain('"Daniel will finish the territory handover to Margaret by 19 September."');
    expect(put).toContain('"handover-plan.txt"');
    expect(put).toContain('Demo, who runs this check-in');
  });

  it('and leaves whether it disagrees to the reading, saying nothing where it is about something else', () => {
    expect(put).toContain('Only if both are about the same thing and give it different values');
    expect(put).toContain('If the line is about something else, or agrees with them, say nothing about it.');
  });

  it('and lets it quote the date, which the timeframe rule would otherwise stop', () => {
    expect(put).toContain('Quoting the document is not stating a date they did not give.');
  });

  it('and does not call them wrong', () => {
    expect(put).toContain('a document can be out of date and they are usually the one who knows');
    expect(put).not.toMatch(/you are (wrong|mistaken)|that is incorrect/i);
  });

  it('and is nothing at all when there is nothing to put', () => {
    expect(whatToPutToThem('Everything is on track.', [PLAN])).toBeNull();
  });
});
