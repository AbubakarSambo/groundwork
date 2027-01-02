import { ConversationService } from './conversation.service';
import { aCheckIn } from './__fixtures__/a-check-in-with-a-stand-in-model';

/** On the web, by the API or by email, the same: one person's messages to one check-in are worked on one at a time, and each caller gets the reply that answered it. */
describe('two messages to one check-in, from a door with no line of its own', () => {
  const made = () => {
    const s: any = Object.create(ConversationService.prototype);
    s.openRoundReads = new Map(); s.readTheOpenRoundSoon = () => {};
    s.logger = { log: () => undefined, warn: () => undefined };
    s.prisma = { checkIn: { updateMany: async () => ({}), update: async () => ({}) } };
    s.aSessionUnderway = async (id: string) => ({ id, status: 'IN_PROGRESS' });
    const seen: { words: string; cameAt: Date }[] = [];
    s.answeredInEachCheckInItIsAbout = jest.fn(async (_c: any, _w: any, words: string, how: any) => {
      if (_c.id === 'c2') return { reply: 'at once', sessionComplete: false };
      seen.push({ words, cameAt: how.cameAt });
      const next = await Promise.race([new Promise((r) => setTimeout(() => r(null), 25)), how.line.comes().then(() => 'came')]);
      return next ? { reply: '', sessionComplete: false, gaveWay: true } : { reply: `to ${seen.map((x) => x.words).join(' | ')}`, sessionComplete: false };
    });
    return { s, seen };
  };
  it('both get the one reply that answers both', async () => {
    const { s, seen } = made();
    const [a, b] = await Promise.all([s.sendMessage('c1', 'u1', 'You missed me'), s.sendMessage('c1', 'u1', '*misred')]);
    expect(a.reply).toBe('to You missed me | *misred');
    expect(b.reply).toBe(a.reply);
    expect(seen.map((x) => x.words)).toEqual(['You missed me', '*misred']);
  });
  it('another person in another check-in is not held', async () => {
    const { s } = made();
    let first = false;
    const slow = s.sendMessage('c1', 'u1', 'one').then(() => { first = true; });
    expect((await s.sendMessage('c2', 'u2', 'two')).reply).toBe('at once');
    expect(first).toBe(false);
    await slow;
  });
});

describe('the check-in itself', () => {
  function patience() {
    const { service } = aCheckIn(['unused']);
    const s: any = service;
    const turns: any[] = [{ id: 't0', role: 'AI', content: 'Which requests are waiting on the ministry?', createdAt: new Date(Date.now() - 60_000) }];
    s.prisma.conversationTurn.create = jest.fn(async (a: any) => { const row = { id: `t${turns.length}`, createdAt: new Date(), ...a.data }; turns.push(row); return row; });
    const kept = (where: any) => turns.filter((t) => !where?.role || t.role === where.role);
    s.prisma.conversationTurn.findMany = jest.fn(async (q: any) => (q?.orderBy?.createdAt === 'desc' ? [...kept(q?.where)].reverse() : [...kept(q?.where)]));
    s.prisma.conversationTurn.findFirst = jest.fn(async (q: any) => [...kept(q?.where)].reverse()[0] ?? null);
    let asked = 0;
    let writing: () => void = () => undefined;
    const begun = new Promise<void>((r) => { writing = r; });
    const read: string[] = [];
    s.anthropic.respond = jest.fn(async (_system: string, history: any[]) => {
      const n = ++asked;
      writing();
      read.push(history.filter((h) => h.role === 'user').map((h) => h.content).join(' | '));
      if (n === 1) await new Promise((r) => setTimeout(r, 120));
      return n === 1 ? 'No problem. Which requests are waiting?' : 'I misread you, thank you. Which requests are waiting on the ministry?';
    });
    return { s, turns, begun, read };
  }

  it('a correction that comes while the reply is being written: both kept, in order, one reply saved, written with both in front of it', async () => {
    const { s, turns, begun, read } = patience();
    const one = s.sendMessage('ci1', 'user-1', 'You missed me');
    await begun;
    const two = s.sendMessage('ci1', 'user-1', '*misred');
    const [a, b] = await Promise.all([one, two]);
    await new Promise((r) => setTimeout(r, 150));
    expect(turns.map((t) => `${t.role} ${t.content}`).slice(1, 3)).toEqual(['PERSON You missed me', 'PERSON *misred']);
    expect(turns[2].createdAt.getTime()).toBeGreaterThan(turns[1].createdAt.getTime());
    expect(turns.filter((t) => t.role === 'AI')).toHaveLength(2);
    expect(read[read.length - 1]).toContain('You missed me');
    expect(read[read.length - 1]).toContain('*misred');
    expect(a.reply).toBe(b.reply);
  });

  it('a message saying they are done is acted on, and does not give way', async () => {
    const { s, begun } = patience();
    const one = s.sendMessage('ci1', 'user-1', "I'm done");
    await begun;
    const two = s.sendMessage('ci1', 'user-1', 'thanks').catch(() => null);
    /* One line is too little to finish on, so this is what they are told, and it is told to the message that said it. */
    expect((await one).reply).toContain('not quite enough to keep this check-in yet');
    await two;
  });
});
