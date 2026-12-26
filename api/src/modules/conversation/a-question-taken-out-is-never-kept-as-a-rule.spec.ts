import { THE_ASSESSMENT_SCHEMA } from './the-assessment';

/**
 * A QUESTION TAKEN OUT IS NEVER KEPT AS A RULE (the 21 December demo run, F2.9). The set-up of "Federal requests" kept its three questions as
 * the check-in's questions, and its reading also wrote them as a way of working: "Tunde Adeyemi is asked whether any federal request moved
 * today, when the federal request was sent, when a reply is due, and what the federal request is worth in naira." Patience took out "What is
 * it worth in naira?" and the question was closed, but the rule still said he is asked it, and every check-in reads the rules. The questions
 * have one owner, the check-in's questions; the reading is told never to write them again as a rule.
 */
describe('the set-up reading keeps the questions in one place', () => {
  it('tells the model a rule never repeats the questions the check-in asks', () => {
    const rule = JSON.stringify((THE_ASSESSMENT_SCHEMA as any).input_schema.properties.setup.properties.rules);
    expect(rule).toContain('Never the questions the check-in asks people');
    expect(rule).toContain('a rule repeating them would keep asking a question she took out');
  });
});
