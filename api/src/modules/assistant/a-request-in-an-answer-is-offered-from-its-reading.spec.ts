import { readFileSync } from 'fs';
import { join } from 'path';
import { whatTheMessageIs, WHAT_A_MESSAGE_IS_PROMPT, WHAT_A_MESSAGE_IS_SCHEMA } from './who-a-message-is-for';
import { withTheReadingOf, theReadingOfThisMessage, theReadingAlreadyMade } from './the-reading-of-this-message';
import { theCarrySaidBack } from './a-message-is-carried';
import { endingOnTheClose } from '../conversation/the-close-says-what-comes-next';

/**
 * A REQUEST IN AN ANSWER IS OFFERED FROM THE READING OF THE MESSAGE (20-day run, retest 13, D-08-R13-01). Faith answered her first R9-08
 * check-in by email, asked Amani for the 2027 room rates, the child policy, the deposit terms and a jetty photo by Friday the 22nd, and said
 * "That is all from me this week". The offer to pass it on rested only on a mark the model put on its reply, and the closing reply left it
 * off, so she read only "Understood. Your check-in is finished ...". Whether there is something to pass on is now the one reading's, made
 * once by the door (or, in the app, by the check-in's carry), and kept for the whole answer.
 */
const FAITH = 'It is Halima again, the same as for Otieno. Amani, please could you ask her for the 2027 room rates, the child policy and the deposit terms, and if you are passing the jetty, a phone photo of the Shela jetty sign would do. I need them by Friday the 22nd to have the insert ready. That is all from me this week.';
const engine = (read: any) => ({ extract: jest.fn(async () => read) });
const open = [{ id: 'ci-faith', label: 'R9-08 Shela Dunes brochure' }];

describe("Faith's request to Amani, inside her answer", () => {
  it('the reading says it is her answer, and that it asks Amani for something', async () => {
    const r = await whatTheMessageIs(engine({ is: 'answer', check_in: 1, passes_on: true }), null, { message: FAITH, channel: 'email', open });
    expect(r).toMatchObject({ is: 'answer', checkInId: 'ci-faith', passesOn: true });
    expect(WHAT_A_MESSAGE_IS_PROMPT).toContain('Say passes_on as true only for an answer');
    expect((WHAT_A_MESSAGE_IS_SCHEMA.input_schema.properties as any).passes_on.type).toBe('boolean');
  });

  it('only an answer passes something on this way: a message to carry goes by the carry, and news asks nobody for anything', async () => {
    expect((await whatTheMessageIs(engine({ is: 'carry', passes_on: true }), null, { message: FAITH, channel: 'email', open })).passesOn).toBeUndefined();
    expect((await whatTheMessageIs(engine({ is: 'answer', check_in: 1 }), null, { message: 'The directions page has its route text done.', channel: 'email', open })).passesOn).toBeUndefined();
  });

  it('in the app, the reading the carry makes is kept for the rest of the answer, so it is made once and the check-in reads it', async () => {
    const read = jest.fn(async () => ({ is: 'answer', checkInId: 'ci-faith', stops: false, passesOn: true }) as any);
    const kept = await withTheReadingOf(FAITH, null, async () => {
      await theReadingOfThisMessage(FAITH, read);
      return theReadingAlreadyMade(FAITH);
    });
    expect(await kept).toMatchObject({ passesOn: true });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('the check-in reads whether to offer from that reading, and the model\'s own mark only where no door read the message', () => {
    const conversation = readFileSync(join(__dirname, '../conversation/conversation.service.ts'), 'utf8');
    expect(conversation).toContain("passItOn = !heard && read && read.is !== 'unclear' && read.is !== 'unread' ? read.passesOn === true : theModelSaidPassItOn(rawReply);");
    expect(conversation).toContain('return theReadingAlreadyMade(read) ? inTheirLine() : withTheReadingOf(read, null, inTheirLine);');
    expect(readFileSync(join(__dirname, '../executive-onboarding/executive-onboarding.service.ts'), 'utf8')).toContain('await theReadingOfThisMessage(a.message, () => whatTheMessageIs(');
  });

  it('what Faith reads: her close, and under it the offer naming what she asked for, which waits for her yes', () => {
    const offer = theCarrySaidBack({ first: 'Faith', to: 'Amani', words: FAITH, lines: [], share: false, exact: true });
    const reads = `${endingOnTheClose('Understood.', 'email')}\n\n${offer}`;
    console.log(`WHAT FAITH READS (D-08-R13-01)\n${reads}`);
    expect(reads).toContain('Your check-in is finished, and what you said is saved.');
    expect(reads).toContain('Faith, I will send Amani your message, as you wrote it.');
    expect(reads).toContain('2027 room rates, the child policy and the deposit terms');
    expect(reads).toMatch(/Shall I send it\?$/);
  });
});
