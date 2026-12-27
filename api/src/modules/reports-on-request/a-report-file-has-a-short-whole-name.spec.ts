import { aReportFileName, theReportFiles } from './the-report-files';

/**
 * MONTH RUN 13, R13-17. Amani's January report came as "Tumaini Water Services January 2027 Operations Report (1 to 31 January 2027) and.docx"
 * and, after he asked for a page more, "...Report January 2027 (1 to 31 January.docx": the title was cut at 80 characters, in the middle of a
 * phrase. The file's name is the title without its period in brackets, and never ends part-way through a phrase.
 */
const written = (title: string): any => ({ title, summary: [], knowFirst: [], patterns: [], sections: [], decisions: [], register: [], gaps: [], evidence: [], sources: [] });

describe('a report file has a short, whole name from its title', () => {
  it('the files Amani reads are named from the title without the bracketed period', async () => {
    const files = await theReportFiles(written('Tumaini Water Services Operations and Spend Report: January 2027 (1 to 31 January 2027)'), new Date('2027-02-12T09:00:00+03:00'));
    expect(files.map((f) => f.filename)).toEqual([
      'Tumaini Water Services Operations and Spend Report January 2027.docx',
      'Tumaini Water Services Operations and Spend Report January 2027 - actions register and evidence.xlsx',
    ]);
  });
  it('a long title ends at a whole word, never on "and" or inside a bracket', () => {
    const name = aReportFileName('Tumaini Water Services January 2027 Operations Report (1 to 31 January 2027) and Spend Against the Quarterly Budget for Every Department');
    expect(name).toBe('Tumaini Water Services January 2027 Operations Report and Spend');
    expect(name.length).toBeLessThanOrEqual(70);
    expect(aReportFileName('Tumaini Water Services Operations Report January 2027 (1 to 31 January')).toBe('Tumaini Water Services Operations Report January 2027');
  });
  it('a title with nothing usable is called Report', () => {
    expect(aReportFileName('')).toBe('Report');
    expect(aReportFileName('(1 to 31 January 2027)')).toBe('Report');
  });
});
