import { ValidationPipe } from '@nestjs/common';
import { CreateFeedbackDto, FeedbackController } from './feedback.controller';

/** Read as the running server reads it: a field it does not know is refused. */
const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
const send = async (body: unknown) => {
  const create = jest.fn(async (d: any) => d);
  await new FeedbackController({ create } as any).create(await pipe.transform(body, { type: 'body', metatype: CreateFeedbackDto }));
  return create.mock.calls[0][0];
};

describe('what a person sends as feedback is kept', () => {
  it('from the website, in the words they pressed', async () => {
    expect(await send({ tab: 'reaction', pill: 'This could work for me.', text: 'A note', source: 'marketing' })).toEqual({ tab: 'reaction', pill: 'This could work for me.', text: 'A note' });
  });
  it('from the app, in the words they pressed', async () => {
    expect(await send({ tab: 'something_went_wrong', pill: 'Something went wrong', text: 'It stopped' })).toEqual({ tab: 'something_went_wrong', pill: 'Something went wrong', text: 'It stopped' });
  });
  it.each([
    ['a tab nobody offers', { tab: 'other', pill: 'x' }],
    ['no option', { tab: 'reaction', pill: '' }],
    ['an option longer than any button', { tab: 'reaction', pill: 'x'.repeat(121) }],
    ['a field nobody sends', { tab: 'reaction', pill: 'x', status: 'resolved' }],
  ])('refuses %s', async (_what, body) => { await expect(send(body)).rejects.toThrow(); });
});
