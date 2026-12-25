import { UNDERSTAND_PROMPT, UNDERSTAND_SCHEMA } from './ask-understands-with-the-model';
import { WHAT_A_MESSAGE_IS_SCHEMA } from './who-a-message-is-for';

/**
 * FOR SPECS ONLY (Halden round 3, group 5). A message used to be read twice: once for where it goes, then again inside Ask for what it means.
 * Specs wrote their stand-in model for the second reading ("You read one message ...", what_they_mean). There is one reading now, and it carries
 * what they mean as `means`. This hands the one reading's question to such a stand-in, word for word as the second reading was asked, and says
 * what the message is from what it meant: a question, a request for a report, a note for the record, or anything else Ask is asked to do.
 * Every other call reaches the stand-in unchanged.
 */
export function theOneReadingAsTheOldFakeMeantIt<E>(given: E): E {
  const engine = given as any;
  if (!engine || typeof engine.extract !== 'function') return given;
  const mocked = (engine.extract as any)._isMockFunction === true;
  const own = mocked ? (engine.extract as any).getMockImplementation() : engine.extract.bind(engine);
  if (!own) return given;
  const extract = (...a: any[]) => own(...a);
  const wrapped = async (system: string, history: any[], tool: any, options?: any) => {
    if (tool?.name !== WHAT_A_MESSAGE_IS_SCHEMA.name) return extract(system, history, tool, options);
    const content = String(history?.[0]?.content ?? '');
    const message = content.slice(content.lastIndexOf('Their message: ') + 'Their message: '.length);
    const guide = content.includes('What Groundwork can do, as key') ? content.slice(content.indexOf('\nThey are '), content.lastIndexOf('\n\nTheir message: ')) : '';
    const means = await extract(UNDERSTAND_PROMPT, [{ role: 'user', content: `${message}${guide ? `\n${guide}` : ''}` }], UNDERSTAND_SCHEMA, options);
    if (!means || typeof means !== 'object' || !means.kind) return null;
    const is = means.kind === 'question' ? 'question' : means.kind === 'report' ? 'document' : means.kind === 'correction' || means.kind === 'update' ? 'note' : 'request';
    return { is, means };
  };
  if (mocked) (engine.extract as any).mockImplementation(wrapped);
  else engine.extract = wrapped;
  return given;
}
