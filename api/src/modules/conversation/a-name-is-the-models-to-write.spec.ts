import { screen, SentenceGate } from './nothing-invented-reaches-them';
import { whatIsNotPlainIn } from '../reports/a-product-sentence-is-plain';
import { ENGINE_RULES } from './prompt-library';
import { PLAIN_WORDS } from './plain-words';
import { contextChatPrompt } from '../grounds/the-context-chat';

/**
 * A NAME IS THE MODEL'S TO WRITE (Msingi rounds 6 and 7, R6-5). A pass after the model took every "he", "she", "him" or "her" about a
 * named person and wrote a name in its place, picking the name as the last capital word said. Each round it garbled a name in front of
 * the reader, and each fix added words to a list: "for all Pesa's sales", "of Bay", "in She's court", "Joseph is still dragging Joseph's
 * feet", "sent Cafe's a quote", "Fresh makes the decision", "where Bello sends the week's total", "I will ask Fatuma's each Friday".
 *
 * The pass and its lists are gone. Both prompts that talk to a person tell the model a name does not tell a pronoun, so it writes the
 * name or "they" itself. What the model wrote reaches the reader as it wrote it: these are the sentences that came out garbled, read now
 * through the same screen every reply goes through, check-in and setup alike.
 */
const SAID = [
  'Their names are Collins Odhiambo in Homa Bay, Hassan Mwenda in Kisii and Amina Otieno, who runs our stock.',
  'I want Collins to point at an M-Pesa code for every kit, and a signed order from the Kendu Bay women\'s group.',
  'Joseph is still dragging his feet with the samples for Tuskys Westgate.',
  'I sent Jane Mwende at Savannah Cafe the price list.',
  'Esther at Kawangware Fresh has a budget of KES 15,000 for 3 units.',
  'Amani Wekesa', 'Jamie Okafor', 'Rukia Hassan', 'Wanjiru', 'Joseph Kariuki', 'Kawangware Fresh',
];

describe('what the reader reads is the sentence the model wrote, names whole', () => {
  it.each([
    ['Rukia', 'Amani said the cookers go out on 9 October. Did Amani say who signs for them?'],
    ['Rukia', 'So, for Collins, you expect M-Pesa codes for all of the sales they report.'],
    ['Rukia', 'What do you expect of Collins here?'],
    ['Mercy', 'You mentioned Joseph is still dragging their feet with the samples for Tuskys Westgate.'],
    ['Joseph', 'That means the ball is in Wanjiru\'s court.'],
    ['Mercy', 'So you sent Jane a quote for 6 units.'],
    ['Mercy', 'So Esther at Kawangware Fresh has a budget of KES 15,000 for 3 units, and Esther makes the decision.'],
    ['Rukia', 'Amani told you "she will sign on Friday". What would Amani need from you?'],
  ])('%s reads "%s"', (reader, said) => {
    expect(screen(said, SAID, reader, []).text).toBe(said);
  });

  it('the stream gives the same, sentence by sentence', () => {
    const gate = new SentenceGate(SAID, 'Rukia', []);
    expect(gate.push('Jamie sent the plan. Did Jamie say when? ') + gate.push('Okay. ') + gate.flush()).toBe('Jamie sent the plan. Did Jamie say when? Okay. ');
  });

  it('nothing in a reply is swapped for a name: what the model wrote is what is read', () => {
    const baraka = ['Fatuma Bello, our finance officer, sends me the spend for the week every Friday, with her sheet.'];
    const said = "I have set it up with Fatuma Bello, who sends the week's total each Friday. Each Friday, Fatuma is asked for the week's spend.";
    const out = screen(said, baraka, 'Baraka', []).text;
    console.log(`WHAT BARAKA READS\n${out}`);
    expect(out).toBe(said);
  });
});

describe('the model is told to write the name, in both prompts that talk to a person', () => {
  /* Changed 11 December 2026: the rule moved into PLAIN_WORDS, which every reply reads, from a section some turns leave out (round 9, mail 47). */
  it('the check-in prompt', () => {
    expect(ENGINE_RULES).toContain("Never guess somebody's pronoun from their name");
    expect(PLAIN_WORDS).toContain("Never guess somebody's pronoun from their name");
  });
  it('the setup chat prompt, which is not a stored prompt, so the file is the one that runs', () => {
    expect(contextChatPrompt('Spend', 'TEAM_CHECK_IN', [])).toContain('CALL PEOPLE BY THEIR NAMES. A name does not tell you which pronoun somebody uses');
  });
});

describe('the plain-sentence check still names a guessed pronoun in a report sentence', () => {
  const pronounRules = (t: string) => whatIsNotPlainIn(t).filter((r) => r.rule.startsWith('a gendered pronoun'));
  it('and not one inside somebody\'s quotes', () => {
    expect(pronounRules('Did she sign the order?').length).toBe(1);
    expect(pronounRules('Amani said "she will sign".')).toEqual([]);
    expect(pronounRules('Did Amani sign the order?')).toEqual([]);
  });
});
