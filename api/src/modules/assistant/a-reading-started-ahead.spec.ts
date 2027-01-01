import { ReadingsStartedAhead } from './a-reading-started-ahead';

const TOOL = { name: 'what_the_message_is' };
const asks = (words: string): [string, any[], any, any] => ['prompt', [{ role: 'user', content: words }], TOOL, { fast: true }];

describe('a reading started ahead', () => {
  it('is taken by the door that asks the same, and the model is asked once', async () => {
    const engine = { extract: jest.fn(async () => ({ is: 'answer' })) };
    const ahead = new ReadingsStartedAhead();
    void ahead.toStart(engine)!.extract!(...asks('We sent it on Monday.'));
    expect(await ahead.toRead(engine)!.extract!(...asks('We sent it on Monday.'))).toEqual({ is: 'answer' });
    expect(engine.extract).toHaveBeenCalledTimes(1);
  });

  it('is never used for anything asked differently, and is taken once only', async () => {
    const engine = { extract: jest.fn(async (_p: string, h: any[]) => ({ read: h[0].content })) };
    const ahead = new ReadingsStartedAhead();
    void ahead.toStart(engine)!.extract!(...asks('one, with nothing open'));
    expect(await ahead.toRead(engine)!.extract!(...asks('one, with a check-in open'))).toEqual({ read: 'one, with a check-in open' });
    await ahead.toRead(engine)!.extract!(...asks('one, with nothing open'));
    await ahead.toRead(engine)!.extract!(...asks('one, with nothing open'));
    expect(engine.extract).toHaveBeenCalledTimes(3);
  });

  it('that failed is asked again by the door, never thrown', async () => {
    const engine = { extract: jest.fn().mockRejectedValueOnce(new Error('busy')).mockResolvedValue({ is: 'note' }) };
    const ahead = new ReadingsStartedAhead();
    await ahead.toStart(engine)!.extract!(...asks('hello'));
    expect(await ahead.toRead(engine)!.extract!(...asks('hello'))).toBeNull();
    expect(await ahead.toRead(engine)!.extract!(...asks('hello'))).toEqual({ is: 'note' });
  });
});
