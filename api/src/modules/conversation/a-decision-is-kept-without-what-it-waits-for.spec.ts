import { THE_ASSESSMENT_SCHEMA } from './the-assessment';

/**
 * D-01-R2-02 (20-day run, fix round 4). The standing item "Whether to sign with Tumaini Cleaning Services ... once Grace Wekesa answers
 * the four questions" kept its condition after Grace answered: the set-up's waiting decisions are kept word for word (grounds.service.ts,
 * openDecisions), and the schema asked only for "The decision.", so the model wrote what it waited for into it. The schema asks for the
 * decision alone. It is the code's own words and no PromptVersion stores it, so what runs is this.
 */
describe('a decision the set-up keeps', () => {
  const decision = (THE_ASSESSMENT_SCHEMA as any).input_schema.properties.decisions.items.properties.decision.description as string;
  it('is asked for as the decision only', () => {
    expect(decision).toContain('The decision only');
  });
  it('is asked for without what it waits for or when, because that ends when it happens', () => {
    expect(decision).toContain('never what it waits for or when it will be made');
  });
});
