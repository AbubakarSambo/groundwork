import { readFileSync } from 'fs';
import { join } from 'path';
import { alreadyAskedTwice } from './asked-twice-and-told-no-twice';
import * as ASKED from './asked-twice-and-told-no-twice';

/**
 * A QUESTION THAT MAY BE ASKED A THIRD TIME IS JUDGED BY THE MODEL, AND THE PRODUCT NEVER WRITES THE NEXT QUESTION ITSELF
 * (the 21 December demo run, F1.10, F2.4, F4.E3, F5.E3).
 *
 * In a check-in about three IDEC files at the Ministry of Finance every question shares "ministry", "finance", "IDEC" and "parts", so the
 * shared-words test called nearly every reply a third ask. The product then wrote the reply itself, "Understood." and a question from the
 * plan written before the conversation: Tunde was asked what he had done to push the spare parts approval he had just reported, who above
 * him knew a wait the record had cleared, and whether he had the files he had just sent. Now the words only raise the suspicion; the model is
 * shown the two earlier questions, reads the conversation and decides, and its second reply is not judged by the words again.
 */
const TUNDE_ASKED = [
  'Tunde, two things are open from last time. The reply on the TED/IDEC/2026/0418 sugar refinery spare parts was due on Monday 30 November. The reply on the Import Duty Exemption Certificate for the packaging machinery was due on Tuesday 5 January. Has a reply arrived on the sugar refinery spare parts or on the packaging machinery?',
  'That lands on the day demurrage starts at Apapa Port. Can you share the Ministry of Finance approval letter for the sugar refinery spare parts IDEC here?',
  'That adds the boiler parts to the two already with the Ministry of Finance. What is it worth in naira?',
  'When is a reply from the Ministry of Finance due on the boiler parts IDEC?',
];

describe('a question that may be asked a third time', () => {
  /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): the note a reply was asked again with, and the list of earlier asks it carried,
     are gone. What they have said in this conversation is now handed to the model every turn beside the thing it names (the account's
     saidSince, in where-the-check-ins-work-stands.ts), so the model reads it there instead of from a note. */
  it('is only a suspicion in a check-in where every question shares its words', () => {
    const reply = 'That leaves only the boiler parts waiting at the Ministry of Finance. Who at the ministry is handling the boiler parts IDEC?';
    expect(alreadyAskedTwice(reply, TUNDE_ASKED)).toBe(true);
  });

  it('leaves the decision to the model, with no note of ours handed to it', () => {
    expect((ASKED as any).ASKED_IT_TWICE_ALREADY).toBeUndefined();
    expect((ASKED as any).askedItTwiceAlready).toBeUndefined();
    expect((ASKED as any).theAsksItMayRepeat).toBeUndefined();
  });

  it('still catches a word-for-word copy of the last question, and the old three-in-a-row case', () => {
    const q = 'How many more acres are you able to farm on your own land now, and how many are you covering for your neighbours?';
    expect(alreadyAskedTwice(q, [q])).toBe(true);
    expect(alreadyAskedTwice("How does this objective connect to the company's overall direction?", [
      'How does that objective of 500 contracts by year-end connect to the company direction as you understand it?',
      'How does that overall objective of 500 contracts by year-end connect to the company direction?',
    ])).toBe(true);
  });
});

describe('the check-in never writes the next question itself when a question is let go', () => {
  const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  it('has no fixed "Understood." with a question from the plan written before the conversation', () => {
    expect(src).not.toContain('recordAndMoveOn(');
    expect(src).not.toContain('howToMoveOn(');
  });

  /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): the note a reply was asked again with, and the list of earlier asks it carried,
     are gone. What they have said in this conversation is now handed to the model every turn beside the thing it names (the account's
     saidSince, in where-the-check-ins-work-stands.ts), so the model reads it there instead of from a note. A second try that may ask a third time is still not kept. */
  it('never asks the model again with a note of earlier questions, and the second reply is not judged by the words again', () => {
    expect(src).not.toContain('askedItTwiceAlready(');
    expect(src).toContain('!opensByRepeatingThem(message, second.text) && !alreadyAskedTwice(second.text, earlierAsks)');
    expect(src).toContain("if (lastAsk && asksTheSameThingAgain(lastAsk, screened.text) && !secondLook) {");
    expect(src).toContain("? await theChecks(second, async () => { stillFails = true; return ''; }, true)");
  });

  it('still takes a word-for-word copy of the last question out, on both looks', () => {
    expect(src).toMatch(/if \(lastAskHere && \(repeatsTheLastAskWordForWord\(screened\.text, lastAskHere\)/);
  });
});
