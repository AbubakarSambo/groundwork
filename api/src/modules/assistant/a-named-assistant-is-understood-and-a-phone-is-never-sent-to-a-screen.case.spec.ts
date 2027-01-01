import { anOrganisationForAnExecutive } from '../outstanding/an-organisation-for-an-executive';
import { readAnAnswerAsAPersonWould } from '../team-loop/a-mind-that-reads-meaning';
import { askGroundwork, textOf } from './request-92-harness';
import { asATextMessage } from '../public-api/a-reply-reads-as-a-text-message';
import { forSomeoneWithNoScreen, NOT_SURE_WHAT_YOU_MEAN, NO_SCREEN_PROMPT } from './a-reply-for-someone-with-no-screen';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';
import { aHelloOnWhatsApp } from './the-router-is-deterministic';
import { AssistantService } from './assistant.service';
/* CHANGED 31 DECEMBER 2026: a refusal is now worded by the writer on the way out (why-not-is-said-by-the-writer.spec.ts). No writer runs here, so these
   read the reason itself as the code decides it and hands it over: who may, who may not, and why are held exactly as before. */
beforeEach(() => { jest.spyOn(AssistantService.prototype as any, 'whyNotSaidToThem').mockImplementation(async (_o: any, _p: any, _m: any, reply: any) => reply); });

/**
 * EBELE ROUND 1, GROUPS A AND B (issues I-01, I-02 and I-07). Everything a person reads is printed.
 *
 * I-07: "Zainab Musa zainab@ebele.test is my executive assistant. She can see what I see." was not understood, so the grant could not be made on WhatsApp.
 * Now the model's reading (stood in for here by a reader that works out who is named and in what role) points at the existing say-back, and only her own
 * yes, in any words that mean yes, writes the grant. I-01: where Ask does not know what was meant, a phone chat is never sent to a screen.
 */
const NOW = new Date('2026-11-10T09:00:00Z');
const ORG = 'org-a';
const GROUNDS = [{ id: 'g1', label: 'Sales team, Q3', initiatorId: 'lead-1', organizationId: 'org-a', participants: [] } as any];

/**
 * The model as a person would read: who is named as the one who acts for her, and whether a reply is a yes.
 * CHANGED 1 December 2026 (Halden round 3, group 5): what they mean is now part of the one reading of the message (what_the_message_is, `means`),
 * so this stand-in for the old second reading is handed that reading's question through theOneReadingAsTheOldFakeMeantIt.
 */
function theModelAsAPersonWould() {
  return theOneReadingAsTheOldFakeMeantIt({
    respond: async () => { throw new Error('the model is off for the plain answers in this test'); },
    extract: async (_system: string, history: { content: string }[], schema: { name: string }) => {
      const said = history[history.length - 1].content;
      if (schema.name === 'her_answer') return { answer: readAnAnswerAsAPersonWould(said.split('Her words:')[1]?.replace(/[<>\n]/g, ' ').trim() ?? said) };
      if (schema.name === 'what_they_mean') {
        const email = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(said)?.[0] ?? null;
        const role = /\b(?:executive assistant|assistant|ea|pa|secretary)\b|\bp\.a\./i.test(said);
        const name = /\b(Amina Yusuf)\b/.exec(said)?.[1] ?? null;
        if (role && (name || email)) return { kind: 'delegate', who: { name, email } };
        return { kind: 'update', parts: 1 };
      }
      return null;
    },
  });
}

const ASSISTANT_SAID: string[] = [
  'Amina Yusuf amina@example.com is my executive assistant. She can see what I see.',
  'Amina Yusuf is my executive assistant.',
  'amina@example.com is my PA.',
  'My assistant, Amina Yusuf, can see everything I see.',
  'Amina Yusuf works as my secretary and should be able to see what I see.',
  'I would like Amina Yusuf to be able to see what I see, she is my EA.',
  'Please let Amina Yusuf (amina@example.com) see my work. She is my personal assistant.',
  'Amina Yusuf is my P.A.',
  'Our executive assistant is Amina Yusuf.',
  'Amina Yusuf, my EA, should be able to see my work.',
];
const YES_IN_ANY_WORDS = ['Yes, go ahead.', 'Yes please.', 'Sure, please do.', 'Okay, do it.', "That's fine, carry on."];

describe('naming her executive assistant in her own words is understood, said back, and written only on her own yes', () => {
  it.each(ASSISTANT_SAID)('%s', async (said) => {
    const o = anOrganisationForAnExecutive(NOW);
    (o.assistant as any).engine = theModelAsAPersonWould();
    const back = await o.says('u-ebele', said);
    console.log(`SHE SAYS "${said}" AND READS\n${back}`);
    expect(back).toContain('I will let Amina Yusuf act for you.');
    expect(back).toMatch(/Shall I do that\?$/);
    expect(o.tables.delegate.rows).toHaveLength(0);
  });

  it.each(YES_IN_ANY_WORDS)('her yes, "%s", gives the right, and nothing else does', async (yes) => {
    const o = anOrganisationForAnExecutive(NOW);
    (o.assistant as any).engine = theModelAsAPersonWould();
    await o.says('u-ebele', 'Amina Yusuf amina@example.com is my executive assistant. She can see what I see.');
    const back = await o.says('u-ebele', yes);
    console.log(`SHE SAYS "${yes}" AND READS\n${back}`);
    expect(back).toBe('Done. Amina Yusuf can now act for you. Amina Yusuf can prepare and change things for you, but cannot approve anything for you, because only your own word approves. Amina Yusuf receives the final version of your year-end report only if you name Amina Yusuf to receive it. To end it, tell me that Amina Yusuf can no longer act for you.');
    expect(o.tables.delegate.rows).toHaveLength(1);
  });

  it('a condition, a question or a no is not a yes, and the grant is not written', async () => {
    for (const said of ['Yes, but only for the outstanding list.', 'Who will see it?', 'No thank you.', 'Not yet.']) {
      const o = anOrganisationForAnExecutive(NOW);
      (o.assistant as any).engine = theModelAsAPersonWould();
      await o.says('u-ebele', 'Amina Yusuf amina@example.com is my executive assistant. She can see what I see.');
      /* The words are then answered as themselves; the small test organisation has no documents to answer from, so that step may throw. Only the grant matters here. */
      await o.says('u-ebele', said).catch(() => null);
      expect(o.tables.delegate.rows).toHaveLength(0);
    }
  });

  it('somebody with no standing of their own cannot name an assistant, in any words', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    (o.assistant as any).engine = theModelAsAPersonWould();
    const back = await o.says('u-ibrahim', 'Amina Yusuf is my executive assistant.');
    expect(back).toBe('Only a lead or an administrator can name somebody to act for them. Ask the person you work for to tell me who should act for them.');
    expect(o.tables.delegate.rows).toHaveLength(0);
  });

  it('with the model off, the words the rules know still work, exactly as before', async () => {
    const o = anOrganisationForAnExecutive(NOW);
    expect(await o.says('u-ebele', 'My EA is Amina Yusuf, Amina can do things for me.')).toContain('I will let Amina Yusuf act for you.');
    expect(await o.says('u-ebele', 'yes')).toBe('Done. Amina Yusuf can now act for you. Amina Yusuf can prepare and change things for you, but cannot approve anything for you, because only your own word approves. Amina Yusuf receives the final version of your year-end report only if you name Amina Yusuf to receive it. To end it, tell me that Amina Yusuf can no longer act for you.');
  });
});

/* ------------------------------------------------------------------------------------------------------------------------------- the phone */

const BANNED = /choose a file|add something|press |tap |click|button|menu|what am i on|what is on my list|tell me what you can see|open groundwork|on your check-in/i;
const MESSAGES = [
  'Hello, I got your email. Is this you?', 'Is Aminu performing well?', 'Who are you?', 'asdf ghjk', 'What is the weather like in Kano?', 'Thanks, but what now?',
  'Can you check the thing from yesterday?', 'Is the Kilele proof there?', 'Which one?', 'I do not understand', 'Hello', 'What did the Minister say?',
];

describe('on a phone chat, Ask never sends anyone to a screen', () => {
  it.each(MESSAGES)('with the model off, "%s" is answered with a plain line that names no control and offers no menu', async (said) => {
    const { service } = askGroundwork({ grounds: GROUNDS });
    const reply: any = await service.respondOnWhatsApp(ORG, 'p1', said);
    const text = asATextMessage(reply);
    console.log(`SHE SAYS "${said}" ON WHATSAPP AND READS\n${text}`);
    expect(text).not.toMatch(BANNED);
    expect(text).not.toContain('\n- ');
    /* A question with the model off was told "I could not find that in what you have sent me", which was untrue: it was not looked for. Now it is
       told plainly the answer could not be worked out just now (change B). */
    /* CHANGED in channels month, run 8: "Please ask me again in a minute" was one of the two. A question the model could not be reached for
       now says nothing, and is kept to be answered later. */
    if (reply.notReached) expect(text).toBe('');
    /* CHANGED for the 21 December demo run, F4.D1: a hello with nothing running is answered from where they stand, not shrugged, so the door
       with no screen keeps it; with the model off that is the plain hello line, which still names no control and offers no menu. */
    else if (said === 'Hello') expect(text).toBe(aHelloOnWhatsApp([]));
    else expect(text).toBe(NOT_SURE_WHAT_YOU_MEAN);
  });

  /*
   * CHANGED 1 December 2026 (Halden round 3, group 5): a question now always reaches Ask's one road, which reads where the person stands (their next
   * check-in) as well as the record, so "Is this you?" is answered from there and no longer reaches the shrug this test is about. The words that
   * reach the shrug are now ones that ask nothing.
   */
  it('where the model can be asked, it writes the reply from what was said, and the same web words are still the web answer', async () => {
    const said = 'Hello, I got your email. This is Ebele from the Abuja office.';
    const respond = jest.fn(async (..._a: any[]) => 'Yes, this is me. I am your Groundwork assistant, and I put your work together from what you forward to me. What would you like to send me first?');
    const { service } = askGroundwork({ grounds: GROUNDS, engine: { respond, extract: async () => null } });
    const onThePhone: any = await service.respondOnWhatsApp(ORG, 'p1', said);
    expect(asATextMessage(onThePhone)).toBe('Yes, this is me. I am your Groundwork assistant, and I put your work together from what you forward to me. What would you like to send me first?');
    /* The assistant is told its own name, the one askName decides (the 19 December demo run, issue 12). */
    expect(respond.mock.calls[0][0]).toBe(`${NO_SCREEN_PROMPT}\n\nYOUR NAME: Ask Baridi.`);
    expect(JSON.stringify(respond.mock.calls[0][1])).toContain(said);
    const { service: web } = askGroundwork({ grounds: GROUNDS, engine: { respond: jest.fn(async () => { throw new Error('off'); }), extract: async () => null } });
    const onTheWeb = textOf(await web.respond(ORG, 'p1', said));
    console.log(`THE SAME WORDS ON THE WEB READ\n${onTheWeb}`);
    expect(onTheWeb).toMatch(/Choose a file|I cannot answer that one yet|Hello/);
  });

  it('words with a bracketed blank, or a long ramble, are not sent: the fixed line is', async () => {
    const reply = { lane: 'unplaced', composedBy: 'rules', blocks: [{ type: 'text', body: 'I cannot answer that one yet.' }, { type: 'picker', options: [{ key: 'a', label: 'What am I on?' }] }] } as any;
    for (const bad of ['Dear [Name], I will help.', 'x'.repeat(900)]) {
      const out = await forSomeoneWithNoScreen({ respond: async () => bad } as any, null, reply, 'hmm');
      expect(asATextMessage(out)).toBe(NOT_SURE_WHAT_YOU_MEAN);
    }
  });

  it('a reply that was not the shrug is left alone', async () => {
    const reply = { lane: 'what_is_due', composedBy: 'rules', blocks: [{ type: 'text', body: 'Nothing is due.' }] } as any;
    expect(await forSomeoneWithNoScreen({ respond: async () => 'x' } as any, null, reply, 'what is due')).toBe(reply);
  });
});
