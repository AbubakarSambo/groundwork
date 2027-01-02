import { ConversationService } from './conversation.service';
/* Changed 3 November 2026 (Hafsah: no question limits and no forced close): there is no floor of answers before a finish, and none before Groundwork's own close. */
import * as closeReadinessModule from './close-readiness';
import * as howShort from './how-short-a-check-in-may-be';

/**
 * PILOTS, 13 OCTOBER 2026, PROBLEM 4. Kevin answered four questions on WhatsApp, wrote "Nothing else today.", then
 * "finish", and was told three times in a row "I need a little more from you before this check-in can close."
 * The plan wants three to five short messages. Since 3 November 2026 a person's own finish is honoured at any point
 * once anything real is said, and Groundwork closes when it has what it needs, on no count.
 */
const KEVIN = [
  'Visited both shops, Wema Mini Mart and Baraka Stores.',
  'Wema wants 8, quote sent today.',
  'I will call Baraka on Monday myself.',
  'Nothing else today.',
];

function kevinsCheckIn(answers: string[]) {
  const finished: any[] = [];
  const svc = Object.create(ConversationService.prototype) as any;
  svc.openTheDoor = jest.fn(async () => ({ id: 'c-4', groundId: 'g-1', participantId: 'p-kevin', isSelfCorrection: false, sessionNumber: 3 }));
  svc.prisma = {
    conversationTurn: { findMany: jest.fn(async () => answers.map((content) => ({ content }))) },
    ground: { findUnique: jest.fn(async () => ({ scenario: 'TEAM_DAILY' })) },
  };
  svc.itIsFinished = jest.fn(async () => undefined);
  svc.finishTheSession = jest.fn(async (c: any) => { finished.push(c.id); return { status: 'completed' }; });
  return { svc, finished };
}

describe("a person's finish is respected at any point", () => {
  it('Kevin, four answers and "finish": the check-in completes, and nothing asks him for more', async () => {
    const { svc, finished } = kevinsCheckIn(KEVIN);
    await expect(svc.complete('c-4', 'u-kevin', { waitForTheCard: false })).resolves.toEqual({ status: 'completed', groundId: 'g-1' });
    expect(finished).toEqual(['c-4']);
  });

  it('his "finish" on WhatsApp is answered at once: it never waits for the conversation to be read for the report', async () => {
    const { svc } = kevinsCheckIn(KEVIN);
    svc.logger = { warn: jest.fn() };
    svc.finishTheSession = jest.fn(() => new Promise(() => undefined));
    await expect(svc.complete('c-4', 'u-kevin', { waitForTheCard: false, theyAskedToFinish: true })).resolves.toEqual({ status: 'completed', groundId: 'g-1' });
    expect(svc.itIsFinished).toHaveBeenCalledWith('c-4');
    expect(svc.finishTheSession).toHaveBeenCalledTimes(1);
  });

  it('with two answers it completes too: no count holds it', async () => {
    const { svc, finished } = kevinsCheckIn(KEVIN.slice(0, 2));
    await expect(svc.complete('c-4', 'u-kevin', { waitForTheCard: false })).resolves.toEqual({ status: 'completed', groundId: 'g-1' });
    expect(finished).toEqual(['c-4']);
  });

  it('with one real answer and "I am done", what he said is kept', async () => {
    const { svc, finished } = kevinsCheckIn([KEVIN[0], 'I am done']);
    await expect(svc.complete('c-4', 'u-kevin', { waitForTheCard: false })).resolves.toEqual({ status: 'completed', groundId: 'g-1' });
    expect(finished).toEqual(['c-4']);
  });

  it('with nothing said, there is nothing to keep, and it stays open for when he comes back', async () => {
    const { svc } = kevinsCheckIn([]);
    await expect(svc.complete('c-4', 'u-kevin', { theyAskedToFinish: true })).rejects.toMatchObject({ response: { canContinue: true } });
  });

  it('no floor is left: neither "I need a little more from you" nor a count before Groundwork closes', () => {
    expect(Object.keys(closeReadinessModule)).not.toContain('tooFewAnswersToFinish');
    expect(Object.keys(closeReadinessModule)).not.toContain('NOT_ENOUGH_YET_TO_FINISH_HERE');
    expect(Object.keys(howShort)).not.toContain('theFloorFor');
  });
});

import { readFileSync } from 'fs';
import { join } from 'path';
import { askedToFinish } from './close-readiness';
import { alreadyAskedTwice, anAnsweredQuestionAskedAgain, withoutTheQuestionAskedAgain } from './asked-twice-and-told-no-twice';
import { endingOnTheClose } from './the-close-says-what-comes-next';

describe('a person saying they are done closes the check-in, whatever the model wrote', () => {
  it('David\'s "I told you ... I am done." and Kevin\'s "Done for today." are both read as finishing', () => {
    expect(askedToFinish(['I told you, the title search came back yesterday. It is not blocked. I am done.'])).toBe(true);
    expect(askedToFinish(['The Wema quote. Done for today.'])).toBe(true);
    expect(askedToFinish(['I have to go to court now.'])).toBe(true);
  });

  it('the reply David got loses its question and ends on the close, so he is asked nothing more', () => {
    const closed = endingOnTheClose('Understood. What is the date you will have an answer by?', 'whatsapp');
    expect(closed).toBe('Understood.\n\nReply "finish" to close this check-in, and your report will come here.');
    expect(closed).not.toContain('?');
  });

  it('the product closes on their word at any point, not only when the model stops asking', () => {
    const src = withoutComments(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
    /* Changed 3 November 2026: no count of answers before their word is honoured, and no close on a count of Groundwork's own. */
    expect(src).toContain('(heard as TheOneTurn).ends && !answeringAnOffer : !theyAskedUs && !answeringAnOffer && theySaidTheyAreDone;');
    /* Changed 2 January 2027: and only on their word. The model's own mark no longer closes one; proved through sendMessage in a-turn-that-neither-asks-nor-closes-is-never-sent.spec.ts. */
    expect(src).not.toMatch(/timeToClose|leavingEarly\b/);
    expect(src).toContain("let sessionComplete = close.ready;");
  });
});

describe('a question already answered is not asked again', () => {
  const ASKED = 'Last time you said delivery for Kilele Hotel was happening on Wednesday. Did that happen?';
  const AGAIN = 'You said delivery for Kilele Hotel was happening on Wednesday. Did that happen?';
  const KEVIN_SESSION = [
    { role: 'AI' as const, content: ASKED },
    { role: 'PERSON' as const, content: 'Delivered Kilele today. Also visited both shops, Wema Mini Mart and Baraka Stores.' },
    { role: 'AI' as const, content: 'What is the specific next action for Wema Mini Mart or Baraka Stores, and by when?' },
    { role: 'PERSON' as const, content: 'Wema wants a quote for 8 units by Friday. Baraka will call me next week.' },
  ];

  it('Kevin\'s Kilele question, asked again after "Delivered Kilele today", is caught', () => {
    expect(anAnsweredQuestionAskedAgain(KEVIN_SESSION, AGAIN, () => true)).toEqual({ ask: ASKED, answer: KEVIN_SESSION[1].content });
  });

  it('and when it cannot be moved on, the question and the sentence it rests on come out together', () => {
    expect(withoutTheQuestionAskedAgain(`Thanks. ${AGAIN}`, [ASKED])).toBe('Thanks.');
  });

  it('a third ask with a short question is caught too', () => {
    expect(alreadyAskedTwice(AGAIN, [ASKED, 'Something else entirely, is it?', ASKED])).toBe(true);
  });

  it('a different question with the same short ending is not', () => {
    expect(anAnsweredQuestionAskedAgain(KEVIN_SESSION, 'You said Wema wants a quote for 8 units by Friday. Did that happen?', () => true)).toBeNull();
  });
});

import { asksAboutWhatTheyCorrected } from './asked-twice-and-told-no-twice';
import { aCheckIn } from './__fixtures__/a-check-in-with-a-stand-in-model';

/* Comments are taken out before anything is matched, so a sentence in a comment cannot satisfy a check (a-guard-that-a-comment-satisfies-is-not-a-guard). */
const withoutComments = (t: string): string => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');


describe('a correction in the chat is taken, and the corrected thing is not asked again (Hafsah’s principle)', () => {
  const LAST = 'For the title search you mentioned, what have you done to unblock it so far?';
  const DAVID = 'I told you, the title search came back yesterday. It is not blocked.';
  it('the unblock question, and its follow-up for a date, are caught; a question about something else is not', () => {
    expect(asksAboutWhatTheyCorrected(DAVID, 'Thanks. What have you done to unblock the title search?', LAST)).toBe(true);
    expect(asksAboutWhatTheyCorrected(DAVID, 'Understood. What is the date you will have an answer by?', LAST)).toBe(true);
    expect(asksAboutWhatTheyCorrected(DAVID, 'Good. What is left on the Lakeview lease documents?', LAST)).toBe(false);
  });

  /* Ladi put the date right, the acceptance was written twice and cut twice, and only "What specifically do they want?" was sent (2 January 2027). */
  const ACCEPTED = 'So the Senate Committee wants the figures by Friday 15 January. What specifically do they want?';
  const ladi = async (kind: string | null, writes = ACCEPTED) => {
    const h = aCheckIn([writes], {}, { user: { firstName: 'Ladi', lastName: 'Danjuma' } });
    const s: any = h.service;
    const turns: any[] = [
      { id: 'a0', role: 'AI', content: 'Which letters, hearings, petitions, or bills are you tracking now?' },
      { id: 'b0', role: 'PERSON', content: 'The Senate Committee on Trade wrote to Kanem Sugar today. They want our production figures for 2026 by Wednesday 13 January. I sent the letter to headquarters this morning.' },
      { id: 'a1', role: 'AI', content: 'Which chamber is this coming from?' },
    ];
    s.prisma.conversationTurn.findMany = jest.fn(async (q: any) => turns.filter((t) => !q?.where?.role || t.role === q.where.role).map((t) => ({ createdAt: new Date(), ...t })));
    s.whatTheyMean = jest.fn(async () => { if (kind === 'fails') throw new Error('the reading failed'); return kind ? { kind } : null; });
    s.whatTheirCorrectionChanged = jest.fn(async () => '');
    const out: any = await s.sendMessage('ci1', 'user-1', 'You have the date wrong. The Senate Committee wants the figures by Friday 15 January, not Wednesday 13 January.');
    return { reply: out.reply as string, read: s.whatTheyMean.mock.calls.length as number };
  };
  it('the acceptance reaches the person, though the model puts no mark on its reply', async () => {
    expect((await ladi('correction')).reply).toBe(ACCEPTED);
  });
  it('the same words handed back to somebody who corrected nothing still come out, and so they do where the reading failed', async () => {
    for (const kind of ['update', null, 'fails']) expect((await ladi(kind)).reply).toBe('What specifically do they want?');
  });
  it('and the message is read no more often for it', async () => {
    expect((await ladi('correction')).read).toBe((await ladi('update')).read);
  });
});

describe('once they say it is not blocked, nothing asks what is holding it up', () => {
  it('Chidi’s "What specifically is the hold-up with Kasarani?" is caught (local run, 14 October)', () => {
    expect(asksAboutWhatTheyCorrected('I told you, the title search came back yesterday. It is not blocked.', 'My mistake. So the title search is back and it is not blocked. What specifically is the hold-up with Kasarani?', 'What specific input do you need from that other team?')).toBe(true);
  });
});

describe('a correction pointing at proof already sent is accepted (reviewer, 14 October)', () => {
  it('Grace is not asked to describe the screenshot Kevin sent', () => {
    const grace = 'I told you, Kevin already sent the M-Pesa screenshot.';
    expect(asksAboutWhatTheyCorrected(grace, 'Thanks. Can you describe what the screenshot shows, the amount and the date?', 'What shows the Kilele payment came in?')).toBe(true);
    expect(asksAboutWhatTheyCorrected(grace, 'Good. What is next for Bahari Cafe this week?', 'What shows the Kilele payment came in?')).toBe(false);
  });
});

describe('the question just asked is never the next one (reviewer, 14 October)', () => {
  const { repeatsTheLastAskWordForWord, withoutTheQuestionAskedAgain } = require('./asked-twice-and-told-no-twice');
  it('Mercy is not asked the same question twice in a row', () => {
    const last = 'What is the next step for Greenfield, and by when?';
    const again = 'Understood. What is the next step for Greenfield, and by when?';
    expect(repeatsTheLastAskWordForWord(again, last)).toBe(true);
    expect(withoutTheQuestionAskedAgain(again, [last])).toBe('Understood.');
  });
  it('and the conversation takes it out whether or not it was answered', () => {
    const src = withoutComments(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
    expect(src).toContain('if (lastAskHere && (repeatsTheLastAskWordForWord(screened.text, lastAskHere) || asksItAgainAfterTheAnswer(lastAskHere, screened.text))) {');
  });
});

import * as aFinishTooSoonModule from './a-finish-too-soon-is-said-plainly';
import { NOTHING_KEPT_YET_COME_BACK } from './a-finish-too-soon-is-said-plainly';
import { askedToFinish as leaving, isTheWordFinish as theWord } from './close-readiness';

/* REVIEWER, 14 OCTOBER: "I am done" and "I have to go" early close the check-in, and nothing more is asked. Since 3 November the bare word
   "finish" is leaving too: no answers are asked for first. */
describe('leaving early is honoured', () => {
  it('"I am done", "I have to go" and the bare word "finish" are all leaving', () => {
    for (const m of ['I am done', 'I have to go']) { expect(leaving([m])).toBe(true); expect(theWord(m)).toBe(false); }
    expect(theWord('finish')).toBe(true);
    expect(leaving(['finish'])).toBe(true);
  });
  it('with nothing said, what they read is one plain sentence with no question', () => {
    expect(NOTHING_KEPT_YET_COME_BACK).not.toMatch(/\?/);
    expect(Object.keys(aFinishTooSoonModule)).not.toContain('WHAT_YOU_SAID_IS_KEPT');
  });
  it('the conversation puts that sentence in place of the model\'s question only when nothing real was said', () => {
    const src = withoutComments(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
    expect(src).toMatch(/if \(theyAreLeaving && !close\.ready\) \{[\s\S]{0,600}if \(nothingRealWasSaid\([\s\S]{0,300}content: NOTHING_KEPT_YET_COME_BACK/);
  });
});

import { nothingRealWasSaid } from './a-finish-too-soon-is-said-plainly';
import { almostNothingHereYet as theRecordsGate } from './how-short-a-check-in-may-be';

/*
 * PILOT RE-RUN, 14 OCTOBER: full answers ending "That's all." were told "That is not quite enough to keep this check-in yet".
 * That sentence is only for a check-in where nothing was said at all.
 */
describe('"That\'s all." after a real answer is never told it is not enough', () => {
  const MERCY = ['Mama Pima wants 12 units of the 50kg bags at 12,000 each, and I visit her again on Thursday.', "Greenfield has gone quiet since last week. That's all."];
  const KEVIN = ["Kilele Hotel paid for 40 units today, and the M-Pesa confirmation QJK7Y2LM is in my last message. That's all."];
  it('a full answer and an M-Pesa proof are something said; "I am done" alone is not', () => {
    expect(nothingRealWasSaid(MERCY)).toBe(false);
    expect(nothingRealWasSaid(KEVIN)).toBe(false);
    expect(nothingRealWasSaid(['I am done'])).toBe(true);
    expect(nothingRealWasSaid(["That's all.", 'ok'])).toBe(true);
  });
  it('Mercy\'s two full answers pass the record\'s own gate, so "That\'s all." closes with what she said', () => {
    expect(theRecordsGate(MERCY, false)).toBe(false);
  });
  it('the "not enough" sentence is used only when nothing was said, and otherwise the conversation carries on as before', () => {
    const src = withoutComments(readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8'));
    expect(src).toMatch(/if \(nothingRealWasSaid\(theirTurns\.length \? theirTurns : \[message\]\)\)/);
    /* Changed in the Halden round 3, group 12 review: the check after the close is "a turn they can answer" (nobody-is-left-looking-at-a-paragraph),
       which holds isADeadEnd and an empty turn too, since a guard can now leave a turn empty; the early leaver is still never reached by it. */
    expect(src).toMatch(/if \(!sessionComplete && !leavingEarlyHandled && !aTurnTheyCanAnswer\(/);
  });
});
