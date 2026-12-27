import { readFileSync } from 'fs';
import { join } from 'path';
import { whatIsConcreteIn, THE_ONE_CONCRETE_THING, isAnAcknowledgement, asAQuestion, ONE_MORE_QUESTION } from './the-close-is-held-once';
import { numbersNobodySaid, screen, SentenceGate, askInsteadOfInventing, hitLogLine } from './nothing-invented-reaches-them';
import { buildRoleProbeBlock, MIN_COACHING_CONFIDENCE } from '../board/role-maps';

describe('the close bar reads the last answer for one concrete thing', () => {
  it('a bare yes carries nothing', () => {
    expect(whatIsConcreteIn('yes that is everything', false)).toEqual([]);
  });
  it('a date, a number, a document or an attachment each count', () => {
    expect(whatIsConcreteIn('I will send it by Friday', false)).toContain('a date');
    expect(whatIsConcreteIn('two transfers waited', false)).toContain('a number');
    expect(whatIsConcreteIn('My number is N38m.', false)).toContain('a number');
    expect(whatIsConcreteIn('Value would be around $400,000 in the first year.', false)).toContain('a number');
    expect(whatIsConcreteIn('it is in the tracker', false)).toContain('a document');
    expect(whatIsConcreteIn('here you go', true)).toEqual(['an attachment']);
  });
  it('the one question is a question, and short', () => {
    expect(THE_ONE_CONCRETE_THING.split(/[.!?]/).filter((x) => x.trim()).length).toBeLessThanOrEqual(2);
    expect(THE_ONE_CONCRETE_THING).not.toMatch(/[–—]/);
  });
});

describe('a number nobody said is dropped like a name nobody said', () => {
  const SAID = ['two of our transfers waited on 30 August', 'I emailed on the 14th'];
  it('lets their own figures through, digits only, in any punctuation', () => {
    expect(numbersNobodySaid('So 30 August was the second wait?', SAID)).toEqual([]);
    expect(numbersNobodySaid('You wrote on the 14th.', SAID)).toEqual([]);
  });
  it('catches a figure that appears nowhere', () => {
    /*
     * THE 2 IS THE SECOND OF SEPTEMBER AND IT IS NO LONGER REPORTED.
     *
     * A day of the month is a figure the person did not say by construction - the product worked it
     * out - and reporting it deleted the sentence. That deletion is what stopped "End of the year,
     * so 31 December 2026?" reaching anybody for two days. See a-date-is-not-an-invention.
     *
     * The 45 is the point of this test and is still caught: a duration is not a date, however close
     * it sits to one.
     */
    expect(numbersNobodySaid('Three transfers waited 45 minutes on 2 September.', SAID)).toEqual(['45']);
  });
  it('a list marker is not a claim', () => {
    expect(numbersNobodySaid('1. What happened next?', SAID)).toEqual([]);
  });
  it('screen() names the sentence and says why', () => {
    /* Noted rather than removed - see DELETES_WHAT_IT_FINDS. The check and the offending figure are
       what this file is about, and both are asserted unchanged. */
    const r = screen('That waited 45 minutes. What happened after the email?', SAID);
    expect(r.dropped).toEqual(['That waited 45 minutes. ']);
    expect(r.hits).toEqual([{ sentence: 'That waited 45 minutes. ', check: 'a number nobody said', offending: ['45'] }]);
  });
  it('the stream gate records the same hits', () => {
    const g = new SentenceGate(SAID);
    g.push('That waited 45 minutes. What happened after the email?');
    g.flush();
    expect(g.hits.map((h) => h.check)).toEqual(['a number nobody said']);
  });
  it('a roster name in the known words is not an invention', () => {
    const r = screen('Did Hafsah reply to the email?', SAID.concat(['Hafsah', 'Jumare']));
    expect(r.hits).toEqual([]);
    expect(screen('Did Hafsah reply to the email?', SAID).hits[0].check).toBe('a name nobody said');
  });
  it('the second try names the thing and asks for a question instead', () => {
    const line = askInsteadOfInventing([{ sentence: 'x', check: 'a number nobody said', offending: ['45'] }]);
    expect(line).toContain('"45"');
    expect(line).toMatch(/ask for it/i);
  });
  it('the log line is greppable and carries the outcome', () => {
    const line = hitLogLine('ci1', { sentence: 'x. ', check: 'a name nobody said', offending: ['Alex'] }, 'dropped live');
    expect(line).toMatch(/^invention-gate check-in=ci1 check="a name nobody said" offending=\["Alex"\] outcome="dropped live"/);
  });
});

describe('the role map is there from turn one, provisionally', () => {
  /* Since Halden round 3 (group 13) the first read is the model's reading of the role as described, not a title matcher. */
  it('a read the model is only probably sure of hedges the block as provisional', () => {
    expect(buildRoleProbeBlock('PROJECT_MANAGEMENT', 0.45)).toMatch(/PROVISIONAL/);
    expect(0.45).toBeLessThan(MIN_COACHING_CONFIDENCE);
  });
});

/*
 * BOTH ENDINGS IN ONE MESSAGE, READ LIVE:
 *
 *   "Your report is ready now, and nothing in it needs acting on today. Speak soon.
 *
 *    One more before this closes. Put a date or a number on that, or name where it is written down."
 */
describe('a refused close does not keep its goodbye', () => {
  const { withoutTheGoodbye } = require('./the-close-is-held-once');

  it('takes the farewell out and leaves what they said', () => {
    const out = withoutTheGoodbye(
      'That is 1,200 units toward the goal. Your report is ready now, and nothing in it needs acting on today. Speak soon.',
    );
    expect(out).toBe('That is 1,200 units toward the goal.');
  });

  it('and hands back nothing rather than half a farewell when that is all there was', () => {
    expect(withoutTheGoodbye('Your report is ready now. Speak soon.')).toBe('');
  });

  it('and leaves an ordinary turn exactly as it was', () => {
    const asked = 'What specifically is making it slower, and what had you expected by now?';
    expect(withoutTheGoodbye(asked)).toBe(asked);
  });

  it('is applied at both close sites, not only the one that was read', () => {
    const src = require('fs')
      .readFileSync(require('path').join(__dirname, 'conversation.service.ts'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    /* The turn path and the stream path append the held question separately; fixing one leaves the
       other reading exactly as it did before. */
    expect((src.match(/withoutTheGoodbye\(/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

/**
 * THE WHOLE SESSION IS READ FOR THE CONCRETE THING, AND A ONE-TIME SESSION IS NEVER HELD.
 * Adversarial run, 20 September 2026: "One more before this closes. Put a date or a number on that"
 * went to a rep who had said "N38m" two turns earlier, to a person who had said "No.", to a business
 * owner in a one-time discovery session, and "That did not come out right" answered a bare "Ok.".
 */
describe('the bar, since 20 September 2026', () => {
  const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const service = strip(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
  /* Changed 3 November 2026 (Hafsah: no forced close): the close is no longer held for a concrete thing, on any session, one-time or not. */
  it('holds no close for a date, a number or a document, on any session', () => {
    const mayClose = service.slice(service.indexOf('private async mayClose('), service.indexOf('private closesInOtherWords('));
    expect(mayClose).not.toMatch(/whatIsConcreteIn\(|THE_ONE_CONCRETE_THING|NO_DECISION_YET|closeReadiness/);
    expect(service).not.toContain('return { ready: false, ask: THE_ONE_CONCRETE_THING };');
  });
  it('answers a bare acknowledgement rather than saying it did not come out right', () => {
    /* Changed 16 November 2026 (fix plan group 2): the choice is whatIsSaidWhenNothingIsLeft, which says a thank-you on the turn that closes; its own spec reads what it says. */
    /* Changed (round 3, whole suite): 7eb6b9e62 (group 12 review) took whatIsSaidWhenNothingIsLeft off the reply on purpose. A reply the
       screen emptied is sent as nothing to the turn's own decision, which asks the model once more and never puts in fixed words, so a bare
       "Ok." is never told it did not come out right. a-turn-that-neither-asks-nor-closes-is-never-sent.spec.ts reads what they get. */
    expect(service).toContain('reply = screened.text;');
    expect(service).not.toMatch(/whatIsSaidWhenNothingIsLeft\(|That did not come out right/);
    expect(service).toMatch(/askOnceMore\(askedOnceMoreBecause\(whyTheGuardsCut,/);
    expect(isAnAcknowledgement('Ok.')).toBe(true);
    expect(isAnAcknowledgement('No.')).toBe(true);
    expect(isAnAcknowledgement('It is on the system.')).toBe(false);
  });
});

/* Changed 3 November 2026 (Hafsah: no forced close): the product no longer holds a close with "I have one more question before we finish."
   The thing the session was for is still asked as one plain question when the conversation asks it (a refusal moving on, for one). */
describe('the thing the session was for is one plain question, and never a held close', () => {
  it('says it to the person, first sentence only', () => {
    /* A question, not a label after a colon (Hafsah, 21 Sep 2026: "the conversation had weird colons"). */
    expect(asAQuestion('how they are making their number. Not the total: what kind of sales or work, on what terms, with whom.')).toBe('How are you making your number?');
    expect(asAQuestion('what they need from other people')).toBe('What do you need from other people?');
    expect(asAQuestion('what they are answerable for')).toBe('What are you answerable for?');
    expect(asAQuestion('the part of the plan that is theirs to do')).toBe('Which part of the plan is yours to do?');
  });
  it('the check-in never puts "I have one more question before we finish" under a close', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    expect(src).not.toMatch(/ONE_MORE_QUESTION|theOneThingNeverAsked|THE_CLOSE_WAS_HELD/);
    expect(ONE_MORE_QUESTION).toBe('I have one more question before we finish.');
  });
});

describe('a goodbye without the marker, and a thank-you', () => {
  const { saysGoodbye, isAnAcknowledgement } = require('./the-close-is-held-once');
  it('the farewell is the close signal', () => {
    expect(saysGoodbye('Your report is ready now, and nothing in it needs acting on today. Speak soon.')).toBe(true);
    expect(saysGoodbye('What connects those two things?')).toBe(false);
    expect(saysGoodbye('Your report is ready once you answer this. What is the number?')).toBe(false);
  });
  it('"Ok, thank you." is an acknowledgement', () => {
    for (const t of ['Ok, thank you.', 'Understood.', 'Thanks!', 'Yes. Thank you.', 'Alright, noted.']) expect(isAnAcknowledgement(t)).toBe(true);
    expect(isAnAcknowledgement('Ok, but the diesel is N90,000 more a month.')).toBe(false);
  });
});

describe('no homework in a one-time session', () => {
  const { withoutTheHomework } = require('./the-close-is-held-once');
  it('the question comes out and the rest stands', () => {
    const r = withoutTheHomework('Three weeks for a proposal that shapes your board\'s options. What will you do about this, and by when?');
    expect(r.cut).toBe(true);
    expect(r.text).toBe("Three weeks for a proposal that shapes your board's options.");
    expect(withoutTheHomework('What would you need to have in place by March?').cut).toBe(false);
  });
});

/**
 * THE HOMEWORK QUESTION HAS A BUDGET, AND THE LEAD'S IS A DECISION. Run 7, 21 Sep 2026: Funmi was asked
 * "what will you do about this, and by when?" in every session; Halima had it four times in one.
 */
describe('the homework question, budgeted', () => {
  const { withinTheHomeworkBudget, THE_LEADS_DECISION } = require('./the-close-is-held-once');
  const ask = 'That is a real answer. What will you do about this, and by when?';
  it('a participant keeps it twice and loses it the third time', () => {
    expect(withinTheHomeworkBudget(ask, [], false)).toEqual({ text: ask, changed: 'kept' });
    expect(withinTheHomeworkBudget(ask, ['Before we close: what will you do about this, and by when?'], false).changed).toBe('kept');
    const third = withinTheHomeworkBudget(ask, ['What will you do about this, and by when?', 'So what is the first thing you will do about that, and when?'], false);
    expect(third.changed).toBe('cut');
    expect(third.text).toBe('That is a real answer.');
  });
  /*
   * IT USED TO BECOME "That goes on this record as you put it."
   *
   * Read five times in one live check-in on 23 September 2026, three of them as the whole reply to
   * a question. Hafsah: "you used on the record alot which is fucking annoying." A cut that empties
   * the reply now asks for the next thing instead of announcing a filing, and the wording rotates
   * so the same conversation never uses it twice running. See the-same-sentence-five-times.
   */
  /*
   * Changed (round 3, whole suite): the cut puts in no fixed words. Its plain acknowledgement had lost its question in group 12, so it
   * was a fragment, and the net after every cut put the whole homework question back: a bare third ask was sent a third time. Now
   * the cut leaves nothing, and the turn is asked of the model once more where every turn with nothing to answer is decided (7eb6b9e62).
   * The promise is the same, read as the person reads it: never the record line, and a question to answer.
   */
  it('a bare third ask becomes a plain acknowledgement and a question, never the record line', async () => {
    const out = withinTheHomeworkBudget('What will you do about this, and by when?', ['what will you do about this, and by when?', 'what will you do about it and by when?'], false);
    expect(out).toEqual({ text: '', changed: 'cut' });
    const { aCheckIn } = require('./__fixtures__/a-check-in-with-a-stand-in-model');
    const { NOT_SENT, WHY_IT_WAS_CUT } = require('./nobody-is-left-looking-at-a-paragraph');
    const homework = 'What will you do about this, and by when?';
    const { service, systems } = aCheckIn([homework, homework, 'Who will correct the voucher register, and on which day?']);
    const at = (s: number) => new Date(Date.now() - s * 1000);
    service.prisma.conversationTurn.findMany = jest.fn(async () => [
      { id: 'e1', role: 'AI', content: homework, createdAt: at(60) },
      { id: 'e2', role: 'PERSON', content: 'I will fix it.', createdAt: at(50) },
      { id: 'e3', role: 'AI', content: 'So what will you do about it, and by when?', createdAt: at(40) },
      { id: 'e4', role: 'PERSON', content: 'Soon.', createdAt: at(30) },
    ]);
    const reads: any = await service.sendMessage('ci1', 'user-1', 'I corrected PV-0323 in the cash book this morning.');
    console.log(`WHAT PATIENCE READS AFTER A THIRD HOMEWORK ASK\n${reads.reply}`);
    expect(reads.reply).toBe('Who will correct the voucher register, and on which day?');
    expect(reads.reply).not.toMatch(/record|What will you do about this|That is down\./i);
    expect(reads.reply).toMatch(/\?$/);
    expect(systems[systems.length - 1]).toContain(NOT_SENT);
    expect(systems[systems.length - 1]).toContain(WHY_IT_WAS_CUT.askedAgain);
  });

  /* And two of them in a row are not the same words. */
  /* Changed (round 3, whole suite): there are no fixed words left to repeat. The cut leaves nothing, every time, and what the person
     reads is the model's own next question (above), so two turns cannot read the same filler. */
  it('and the wording moves with the turn, so it cannot repeat', () => {
    const asked = 'what will you do about this, and by when?';
    const cutOnce = withinTheHomeworkBudget('What will you do about this, and by when?', [asked, asked], false).text;
    const cutAgain = withinTheHomeworkBudget('What will you do about this, and by when?', [asked, asked, 'anything else?'], false).text;
    expect(cutOnce).toBe('');
    expect(cutAgain).toBe('');
    /* The lead's too: a bare ask after the decision question was asked leaves nothing fixed. */
    expect(withinTheHomeworkBudget('What will you do about this, and by when?', [THE_LEADS_DECISION], true)).toEqual({ text: '', changed: 'cut' });
  });
  /* Pip, run 8: the lead read "One thing From everything you have said, what have you decided?" */
  it('"One thing before we close:" goes with the question it introduced, so no half of it is left', () => {
    const out = withinTheHomeworkBudget('You will be sending Nathan an invite for this meeting. One thing before we close: what will you do about this, and by when?', [], true);
    expect(out.text).toBe(`You will be sending Nathan an invite for this meeting. ${THE_LEADS_DECISION}`);
  });
  it('the lead gets the decision question once, then nothing', () => {
    const first = withinTheHomeworkBudget(ask, [], true);
    expect(first.changed).toBe('decision');
    expect(first.text).toBe(`That is a real answer. ${THE_LEADS_DECISION}`);
    const again = withinTheHomeworkBudget(ask, [first.text], true);
    expect(again.changed).toBe('cut');
    expect(again.text).toBe('That is a real answer.');
  });
});

/** 21 Sep 2026, live: a close held twice recited "You said you will do some research online..." three times. */
describe('a held close does not recite what was already said', () => {
  const { withoutWhatWasAlreadySaid } = require('./the-close-is-held-once');
  it('drops a sentence already in an earlier turn and keeps the rest', () => {
    const earlier = ['You will do some research online to find these people, and that will be done by October 31, 2026.\n\nOne more before this closes, because it is what this check-in is for: what you are answerable for.'];
    expect(withoutWhatWasAlreadySaid('The signed contracts. You said you will do some research online to find these people, and that will be done by October 31, 2026.', earlier)).toBe('The signed contracts.');
    expect(withoutWhatWasAlreadySaid('You will do some research online to find these people, and that will be done by October 31, 2026.', earlier)).toBe('');
  });
});
