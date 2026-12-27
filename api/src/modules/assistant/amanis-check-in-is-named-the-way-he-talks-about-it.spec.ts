import { CHECK_IN_SETUP_PROMPT, CHECK_IN_SETUP_PROMPT_KEY, CHECK_IN_SETUP_SCHEMA, NOTHING_YET, saidBack, theModelsTurn, theNameFor } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';
import { SEED_PROMPTS } from '../conversation/prompt-library';

/**
 * AMANI'S CHECK-IN IS CALLED THE MONDAY CHECK-IN (channels month, run 11, R11-4 and R11-6).
 *
 * Amani wrote "Every Monday ask each department head what they achieved last week, what they are working on and where they need my help", and
 * later "Has everyone answered the Monday one?". It opened as "Updates on what they achieved last week, what they are working on and where
 * they need help", and Halima's sessions began with that name. The model was told to leave the name out unless he named it, so the name was
 * built from its questions. Now the model names it from his own words, in the prompt and in the schema, so it holds whichever version runs.
 */
const HIS_WORDS = 'Every Monday ask each department head what they achieved last week, what they are working on and where they need my help. Start next week.';

describe('a check-in the lead did not name is named the way the lead talks about it', () => {
  it('the model is asked for the name he would use, from his own words, never one made from its questions, in the words that run', () => {
    expect(CHECK_IN_SETUP_PROMPT).toMatch(/When they did not, the short name they would use for it, from their own words/);
    expect(CHECK_IN_SETUP_PROMPT).toMatch(/"Monday check-in"/);
    expect(CHECK_IN_SETUP_PROMPT).toMatch(/Never a name made from the questions it asks\./);
    expect(CHECK_IN_SETUP_PROMPT).not.toMatch(/Leave it out if they did not name it/);
    const name = (CHECK_IN_SETUP_SCHEMA.input_schema.properties.newCheckIns.items.properties as any).name;
    expect(name.description).toMatch(/Monday check-in/);
    expect(SEED_PROMPTS.find((p) => p.key === CHECK_IN_SETUP_PROMPT_KEY)?.content).toBe(CHECK_IN_SETUP_PROMPT);
  });

  it('what Amani reads before his yes and after it names it "Monday check-in"', () => {
    const turn = theModelsTurn({
      reply: 'Who are your department heads?',
      newCheckIns: [{
        name: 'Monday check-in', updatesOn: 'what they achieved last week, what they are working on and where they need help',
        brief: 'Each Monday you tell me what you achieved last week, what you are working on and where you need help.', cadence: 'WEEKLY', day: 'MONDAY',
        people: [{ name: 'Halima Said', email: 'halima@tumaini.test', phone: '+254711200002' }],
      }],
    }, NOTHING_YET, [], 'amani', HIS_WORDS)!;
    const n = turn.so.newOnes[0];
    expect(theNameFor(n)).toBe('Monday check-in');
    const back = saidBack(turn.so);
    const done = whatWasDone({ kind: 'opened', groundId: 'g-monday', label: theNameFor(n), invited: [{ name: 'Halima Said', byEmail: true, onWhatsApp: true }], notInvited: [], numbersNotKept: [] });
    console.log(`WHAT AMANI READS BEFORE HIS YES\n${back}\nAND AFTER IT\n${done}`);
    expect(back).toMatch(/^Here is the check-in I will open\. It is called "Monday check-in", and it asks for updates on what they achieved last week/);
    /* Changed 15 December 2026 (round 4, group F, D-094): the done line says how each invitation went, from what the senders returned. */
    expect(done).toBe('I have opened "Monday check-in". Halima Said has been invited by email and on WhatsApp.');
    expect(done).not.toMatch(/Updates on/);
  });
});
