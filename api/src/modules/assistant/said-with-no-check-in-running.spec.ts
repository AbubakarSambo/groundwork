import { saidWithNoCheckInRunning, SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT } from './said-with-no-check-in-running';

/*
 * A HELLO IS READ AGAINST WHAT IT WAS LAST ASKED (the 21 December demo run, F3.3 and F4.D1). Comfort was asked for her stock list in her welcome,
 * said "Hi", and read "You have no check-in waiting for you right now". The writer is now handed the last thing Ask said to her, and told that a
 * hello after a question is somebody coming back to it.
 */
describe('a hello with no check-in running reads what Ask last said to them', () => {
  const engine = (reply: string) => { const calls: any[] = []; return { calls, extract: jest.fn(async (system: string, messages: any[]) => { calls.push({ system, content: messages[0].content }); return { reply }; }) }; };

  it('the writer is handed what Ask last asked her, and told to come back to it', async () => {
    const e = engine('Hello Comfort. Please send me your current stock list, as a spreadsheet, a photo of the paper list, or typed out, and I will set it up.');
    const said = await saidWithNoCheckInRunning(e, {
      happened: 'They said hello on WhatsApp. Nothing is waiting for an answer from them now.',
      whereTheyStand: 'You are in no check-in yet.',
      saidToThemLast: 'Hi Comfort. Abubakar has asked you to keep the stock list at Halden. Please send me your current stock list.',
      theirWords: 'Hi',
      fallback: 'Hello, I am here.',
    });
    expect(e.calls[0].content).toContain('What you said to them last: Hi Comfort. Abubakar has asked you to keep the stock list at Halden. Please send me your current stock list.');
    expect(SAID_WITH_NO_CHECK_IN_RUNNING_PROMPT).toContain('A hello after you asked them something is them coming back to it, so meet it with what you asked, unless where they stand shows it is already done');
    expect(said).toContain('stock list');
  });

  it('with nothing said to them before, it says so, and the plain line stands when the model is not reached', async () => {
    const e = engine('');
    expect(await saidWithNoCheckInRunning(e, { happened: 'They said hello.', theirWords: 'Hi', fallback: 'Hello, I am here.' })).toBe('Hello, I am here.');
    expect(e.calls[0].content).toContain('What you said to them last: nothing yet');
  });
});
