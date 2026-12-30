import * as fs from 'fs';
import * as path from 'path';
import { AnthropicService } from '../conversation/anthropic.service';
import { THE_JUDGEMENT_SCHEMA, THE_ROOM_JUDGEMENT_SCHEMA } from './the-judgement-over-the-answers';

/**
 * A MOVE IS NEVER EMPTY (Halden round 3, group 15; R67).
 *
 * The lead read a "what to do" line with nothing in it. The judgement's schema let a move be an empty string, and a filter afterwards kept
 * any move whose reason named somebody, so an empty move came through on the strength of its reason. The move is now non-empty in the
 * schema, as a limit Gemini is sent and must meet, and the filter afterwards is gone (rule 2: replaced, not guarded).
 */
const convert = (schema: any) => (Object.create(AnthropicService.prototype) as any).convertSchema(schema);
const theMove = (schema: any) => schema.input_schema.properties.whatToDo.items.properties.move;

describe('a move in the judgement', () => {
  it.each([['the judgement over the answers', THE_JUDGEMENT_SCHEMA], ['the judgement over a room', THE_ROOM_JUDGEMENT_SCHEMA]])('must say something in %s', (_name, schema) => {
    expect(theMove(schema).minLength).toBe(1);
    expect(schema.input_schema.properties.whatToDo.items.required).toContain('move');
  });

  it('is sent to Gemini with its limit, not dropped on the way', () => {
    const sent = convert(THE_ROOM_JUDGEMENT_SCHEMA.input_schema);
    expect(sent.properties.whatToDo.items.properties.move).toMatchObject({ type: 'STRING', minLength: 1 });
  });

  it('is not filtered after the model writes it', () => {
    const source = fs.readFileSync(path.join(__dirname, 'reports.service.ts'), 'utf8');
    expect(source).not.toMatch(/whatToDo: \(judgement\.whatToDo \?\? \[\]\)\.filter\(/);
  });
});
