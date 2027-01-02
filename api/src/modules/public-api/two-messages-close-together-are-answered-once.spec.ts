import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';
import { InTheOrderTheyCame, GAVE_WAY } from '../../common/in-the-order-they-came';

/**
 * TWO MESSAGES CLOSE TOGETHER ARE TAKEN IN ORDER AND ANSWERED ONCE (live test, 31 December 2026). "You missed me" and "*misred", 1.5 seconds
 * apart, got two replies, and "*misred" was written down four seconds before "You missed me".
 */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (is: () => boolean) => { for (let i = 0; i < 200 && !is(); i++) await wait(5); };

function halima(opts: { firstReadingTakes?: number; says?: (words: string) => any } = {}) {
  const h = anInboundHarness({ open: [{ id: 'ci-1', label: 'Federal liaison' }] });
  const turns: { role: string; content: string; createdAt: Date }[] = [];
  const answered: string[] = [];
  let writing: (() => void) | null = null;
  h.prisma.conversationTurn.findFirst = jest.fn(async () => ({ ...turns[turns.length - 1], checkIn: { status: 'IN_PROGRESS' } }));
  h.prisma.conversationTurn.create = jest.fn(async (q: any) => { turns.push({ role: q.data.role, content: q.data.content, createdAt: q.data.createdAt ?? new Date() }); return q.data; });
  /* As the check-in answers: their words are kept, then the reply is written, and it gives way to the next message. */
  h.conversation.sendMessage = jest.fn(async (_id: string, _u: string, words: string, how: any) => {
    if (!how.theirTurnLeftWithoutAReply) turns.push({ role: 'PERSON', content: words, createdAt: how.cameAt });
    if (how.line.waits()) return GAVE_WAY;
    writing?.();
    if ((await Promise.race([wait(60), how.line.comes().then(() => 'came')])) === 'came') return GAVE_WAY;
    const since = turns.slice(turns.map((t) => t.role).lastIndexOf('AI') + 1).map((t) => t.content);
    turns.push({ role: 'AI', content: 'reply', createdAt: new Date() });
    answered.push(since.join(' | '));
    return { reply: `Reply to ${since.join(' | ')}`, sessionComplete: false };
  });
  let readings = 0;
  (h.service as any).whatAMessageIs = jest.fn(async (_o: string, _p: any, _u: any, words: string) => {
    if (readings++ === 0 && opts.firstReadingTakes) await wait(opts.firstReadingTakes);
    return opts.says?.(words) ?? { is: 'answer', checkInId: 'ci-1', stops: false };
  });
  const send = (words: string) => h.service.handle('org-1', h.message(words), 'ours');
  return { h, turns, answered, send, whenWriting: () => new Promise<void>((r) => { writing = r; }) };
}
const people = (t: { role: string; content: string }[]) => t.filter((x) => x.role === 'PERSON').map((x) => x.content);

describe('what one person writes on WhatsApp in quick succession', () => {
  it('two texts, the first read more slowly: both kept in order, at the time each came, and one reply', async () => {
    /* The time each came, and not the time its reading ended. Changed 2 January 2027: the bounds were 15 and 55 ms, which a busy machine can miss. */
    const p = halima({ firstReadingTakes: 600 });
    const t0 = Date.now();
    const one = p.send('You missed me'); await wait(20); const two = p.send('*misred');
    await Promise.all([one, two]);
    expect(people(p.turns)).toEqual(['You missed me', '*misred']);
    expect(p.turns[0].createdAt.getTime() - t0).toBeLessThan(300);
    expect(p.turns[1].createdAt.getTime() - t0).toBeLessThan(400);
    expect(p.h.said).toEqual([expect.stringContaining('Reply to You missed me | *misred')]);
  });

  it('three texts, one reply', async () => {
    const p = halima({ firstReadingTakes: 40 });
    await Promise.all(['one thing', 'another thing', 'a third thing'].map(async (w, i) => { await wait(i * 5); return p.send(w); }));
    expect(people(p.turns)).toEqual(['one thing', 'another thing', 'a third thing']);
    expect(p.answered).toEqual(['one thing | another thing | a third thing']);
    expect(p.h.said).toHaveLength(1);
  });

  it('a message that comes while the reply is being written is answered with the first', async () => {
    const p = halima();
    const writing = p.whenWriting();
    const one = p.send('The letter went on Friday'); await writing; const two = p.send('sorry, on Thursday');
    await Promise.all([one, two]);
    expect(p.answered).toEqual(['The letter went on Friday | sorry, on Thursday']);
    expect(p.h.said).toHaveLength(1);
  });

  it('where the next message is a question for Ask, both are answered: nothing the first said is left without a reply', async () => {
    const p = halima({ firstReadingTakes: 40, says: (w) => (/overdue/.test(w) ? { is: 'question', checkInId: null, stops: false } : { is: 'answer', checkInId: 'ci-1', stops: false }) });
    const one = p.send('The letter went on Friday'); await wait(10); const two = p.send('What is overdue?');
    await Promise.all([one, two]);
    expect(p.answered).toEqual(['The letter went on Friday']);
    expect(p.h.said).toHaveLength(2);
    expect(p.h.said.join('\n')).toContain('Ask Groundwork answered.');
  });

  it('two texts for Ask are read as one message and answered once', async () => {
    const p = halima({ firstReadingTakes: 40, says: () => ({ is: 'question', checkInId: null, stops: false }) });
    const one = p.send('What is overdue'); await wait(10); const two = p.send('for the port I mean');
    await Promise.all([one, two]);
    expect((p.h.service as any).whatAMessageIs.mock.calls.pop()[3]).toBe('What is overdue\nfor the port I mean');
    expect(p.h.said).toHaveLength(1);
  });

  it('a text and then a photo: the words are kept before the photo, and the one reply is about both', async () => {
    const p = halima({ firstReadingTakes: 40 });
    (p.h.service as any).aFileHasArrived = jest.fn(async () => ({ said: false, fetched: { buffer: Buffer.from('x'), mimeType: 'image/jpeg' } }));
    (p.h.service as any).documents = { upload: jest.fn(async () => ({ id: 'doc-1' })) };
    p.h.conversation.documentReceived = jest.fn(async () => { p.turns.push({ role: 'AI', content: 'file', createdAt: new Date() }); return { reply: 'It shows the stamped letter.' }; });
    const one = p.send('Here is the letter'); await wait(10);
    const photo = p.h.service.handle('org-1', { entry: [{ changes: [{ value: { messages: [{ from: '2348012345678', id: 'wamid.photo', type: 'image', image: { id: 'm-1', mime_type: 'image/jpeg' } }] } }] }] }, 'ours');
    await Promise.all([one, photo]);
    expect(people(p.turns)).toEqual(['Here is the letter']);
    expect(p.answered).toEqual([]);
    expect(p.h.said).toEqual([expect.stringContaining('It shows the stamped letter.')]);
  });

  it('a photo and then words about it: the words go with the photo, as a caption does', async () => {
    const p = halima();
    (p.h.service as any).aFileHasArrived = jest.fn(async () => { await wait(40); return { said: false, fetched: { buffer: Buffer.from('x'), mimeType: 'image/jpeg' } }; });
    (p.h.service as any).documents = { upload: jest.fn(async () => ({ id: 'doc-1' })) };
    p.h.conversation.documentReceived = jest.fn(async () => ({ reply: 'It shows the stamped letter.' }));
    const photo = p.h.service.handle('org-1', { entry: [{ changes: [{ value: { messages: [{ from: '2348012345678', id: 'wamid.photo2', type: 'image', image: { id: 'm-1', mime_type: 'image/jpeg' } }] } }] }] }, 'ours');
    await wait(10); const words = p.send('that is the SON letter');
    await Promise.all([photo, words]);
    expect(people(p.turns)).toEqual(['that is the SON letter']);
    expect(p.h.said).toHaveLength(1);
  });

  it('STOP is heard while an earlier message is still being read, and another person or organisation never waits', async () => {
    const p = halima({ firstReadingTakes: 150 });
    let firstDone = false;
    const one = p.send('The letter went on Friday').then(() => { firstDone = true; });
    await wait(10);
    await p.send('STOP');
    expect(p.h.whatsapp.stopOrResume).toHaveBeenCalledWith('org-1', expect.any(String), 'stopped');
    const other: any = p.h.message('Mine is done');
    other.entry[0].changes[0].value.messages[0].from = '2348099999999';
    await p.h.service.handle('org-1', other, 'ours');
    await p.h.service.handle('org-2', p.h.message('Elsewhere'), 'ours');
    expect(firstDone).toBe(false);
    await one;
  });
});

describe('a line of messages', () => {
  it('goes on after one fails, and stands each by when it came', async () => {
    const line = new InTheOrderTheyCame<string>();
    const done: string[] = [];
    const go = (n: string, at: number, fails = false) => line.inTurn('k', n, async () => { await wait(5); if (fails) throw new Error(n); done.push(n); }, new Date(at));
    const all = [go('a', 1, true).catch(() => undefined), go('c', 3), go('b', 2)];
    await Promise.all(all);
    expect(done).toEqual(['b', 'c']);
  });
  it('where every message is owed a reply of its own, one that gave way gets the reply that answered it', async () => {
    const line = new InTheOrderTheyCame();
    const work = (n: string) => line.answered<any>('k', null, async (l) => ((await Promise.race([wait(20), l.comes().then(() => 'came')])) === 'came' ? GAVE_WAY : { reply: n }));
    const one = work('one'); const two = work('two');
    expect(await one).toEqual({ reply: 'two' });
    expect(await two).toEqual({ reply: 'two' });
  });
});
