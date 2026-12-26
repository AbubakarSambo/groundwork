/**
 * A ONE-TIME ASK IS NOT A FIELD (recording 18, F4.E2).
 *
 * The Federal requests brief ended "Tunde Adeyemi will also send the records he already has." The frame reader made that a field every answer
 * must hold, "What is the status of the records you already have to send?", so every check-in looked for records sent. On Friday Tunde wrote
 * "We also sent a new IDEC application to the ministry today, for the boiler parts." The field was filled from it, and he read "The boiler
 * parts application will need a duty value and a reply date alongside the copy you sent", though he had sent no copy. The frame reader is
 * told that something done once is not a field.
 */
import { READ_THE_FRAME } from './what-a-complete-answer-holds';

it('the frame reader is told that something to be done once, such as sending the papers they have, is not a field', () => {
  expect(READ_THE_FRAME).toContain('Something to be done once, such as sending the papers they already have, is not a field');
  expect(READ_THE_FRAME).toContain('a field is asked again in every check-in');
});
