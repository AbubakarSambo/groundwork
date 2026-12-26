import { readFileSync } from 'fs';
import { join } from 'path';
import * as ASKED from './asked-twice-and-told-no-twice';

/**
 * D-03-R7-01 (20-day retest 7). Joan wrote "Nothing needed from you this time, that's my update", answered the one more question asked
 * before she went, and then read "Understood. Which part of the plan is yours to do?". The reply had asked her last question a third
 * time, and the note it is written again with said only "ask about something else". Whether she is done is the model's reading of what
 * she wrote; the note now lets it end the check-in.
 */
describe('a person who is done is not asked something new because a question came round three times', () => {
  /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): there is no note any more that tells the model to "ask about something else"
     when a question came round three times, so nothing pushes a new question on a person who is done. Their words in this conversation are
     handed to the model beside the thing they name, and whether they are done stays the model's reading. */
  it('no note of ours pushes a new question on them because a question came round three times', () => {
    expect((ASKED as any).ASKED_IT_TWICE_ALREADY).toBeUndefined();
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    expect(src).not.toMatch(/ASKED_IT_TWICE_ALREADY|askedItTwiceAlready\(/);
  });
});
