import { readFileSync } from 'fs';
import { join } from 'path';
import { A_CORRECTION_IS_NOT_A_SCOLDING } from './prompt-library';

/*
 * D-305A (20-day run, day 01, retest 13). Groundwork put "Saturday 16 January" to Halima, which nobody had said. She was the one quoting
 * and said "Nobody ever said 16 January, that came from you. Please put 6 February", and was asked twice to send her updated quote.
 * The instruction every check-in turn carries now says a word that came from Groundwork is dropped for theirs, and an offer is the
 * offerer's own word. It is a file constant composed in code on every turn, never a stored PromptVersion, so this is the version that runs.
 */
describe('what the quoter says about her own quote is the evidence', () => {
  it('reads the conversation when they say a date came from Groundwork, and takes theirs', () => {
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).toContain('IF THEY SAY A DATE, A NUMBER OR A WORD CAME FROM YOU, READ THIS CONVERSATION.');
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).toContain('Never put to them a date nobody in the conversation or a shared document gave.');
  });
  it('never asks somebody to send or prove their own offer', () => {
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).toContain('never ask them to send or prove their own offer.');
  });
  /* D-02-R3-01: Achieng's "That date is wrong, Musa sent them on Wednesday the 13th" was not said back. Every correction is said back now. */
  it('says a correction back in their words, never only one clause or nothing', () => {
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).toContain('Say back in one plain sentence what is right now, in their words');
    expect(A_CORRECTION_IS_NOT_A_SCOLDING).not.toContain('One clause of acknowledgement at most');
  });
  it('is in the rules every turn is given', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    expect(src.match(/VOCABULARY_RULE, A_CORRECTION_IS_NOT_A_SCOLDING/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });
});
