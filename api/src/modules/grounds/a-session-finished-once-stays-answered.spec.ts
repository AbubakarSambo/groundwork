import { isAnAnswer } from './an-answer-includes-a-refusal';
import { A_FINISH_WORD } from '../public-api/a-whatsapp-message-is-routed';

/** Gap list, 12 December: adding between check-ins, and END after a check-in closed. */
describe('a session finished once', () => {
  it('stays answered when they add to it, so the board is not shut on them', () => {
    expect(isAnAnswer({ status: 'IN_PROGRESS', completedAt: new Date() })).toBe(true);
    expect(isAnAnswer({ status: 'IN_PROGRESS', completedAt: null })).toBe(false);
    expect(isAnAnswer({ status: 'COMPLETED' })).toBe(true);
    expect(isAnAnswer({ status: 'DECLINED' })).toBe(true);
    expect(isAnAnswer({ status: 'NOT_STARTED' })).toBe(false);
  });
});

describe('the one list of finish words', () => {
  it('holds every word WhatsApp and Ask each knew', () => {
    for (const w of ['end', 'END', 'finish', 'close', 'complete', 'end session', 'end check-in', 'end the check-in', 'stop the session', 'end it.'])
      expect(A_FINISH_WORD.test(w)).toBe(true);
    /* "Done." answers what it was asked about, and is read by the model (the 19 December demo recording, issue 3). */
    for (const w of ['the end of the month', 'done the routes', 'close the ticket for Kilele', 'I am done.', 'done', 'Done.'])
      expect(A_FINISH_WORD.test(w)).toBe(false);
  });
});
