import { theGuestsQuestionAnswered } from './a-guest-asks-about-their-own-record';

/*
 * D-12-R28-03, D-01-R25-01, D-01-R27-01. Ruth's "What does Lilian's record say now about the minute book photo I was going to send?" was refused
 * because the guest answer tool had no name: extract() throws on a tool with no name, so every guest question fell back to the refusal or the
 * list of what can be asked. The engine below refuses a nameless tool the same way the real one does.
 */
describe('a guest\'s question reaches the model with a named tool', () => {
  it('Ruth reads the model\'s answer from her own record', async () => {
    const engine = {
      extract: async (_p: string, _h: any[], tool: any) => {
        if (!tool?.name?.trim()) throw new Error('extract() was given a tool with no name, so the call could never succeed.');
        expect(tool.input_schema.properties.reply).toBeDefined();
        return { reply: 'You called off the photo of the minute book on Tuesday 19 January. Mzee Kibor brings the minutes instead.' };
      },
    };
    const record: any = { firstName: 'Ruth', today: 'Friday 22 January 2027', lines: [], promises: [], documents: [], waits: [], facts: [] };
    expect(await theGuestsQuestionAnswered(engine, null, 'What does the record say about the minute book photo?', record))
      .toBe('You called off the photo of the minute book on Tuesday 19 January. Mzee Kibor brings the minutes instead.');
  });
});
