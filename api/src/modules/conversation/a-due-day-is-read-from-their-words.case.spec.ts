import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * A DUE DAY IS READ FROM THEIR WORDS AGAINST TODAY'S DATE (D-336W, retest 7). Achieng set Musa Kiprono's "Mtwapa customs bond renewal,
 * with the bond receipt as proof" for "the 12th of next month". The fixed reading refused the words, so no due date was kept and People
 * and setup and My work showed none. The model now gives the day it reads (dueDay), with today's date in front of it, and the fixed
 * reading stays only where it gives none.
 */
describe('a due day read from their words', () => {
  const { EXPECTATION_PROMPT, EXPECTATION_SCHEMA } = require('./prompt-library');
  const SOURCE = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');

  it('the model is asked for the day and told today\'s date', () => {
    expect(JSON.stringify(EXPECTATION_SCHEMA)).toContain('"dueDay"');
    expect(EXPECTATION_PROMPT).toContain('dueDay: the one day dueSaid means, as YYYY-MM-DD');
    expect(SOURCE).toContain("content: `Today's date is ${saidOn.toISOString().slice(0, 10)}.");
  });

  it('the day it reads is the due date kept, before the fixed reading', () => {
    expect(SOURCE).toContain('const dueDate = aDayTheModelRead((e as any).dueDay) ?? theDayTheyMeant(dueSaid, saidOn);');
  });
});
