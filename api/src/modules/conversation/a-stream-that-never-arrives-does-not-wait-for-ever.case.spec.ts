/**
 * A STREAM THAT NEVER ARRIVES DOES NOT WAIT FOR EVER.
 *
 * respond() has had a ninety-second ceiling since the hour when every model call failed while
 * /health still said ok. respondStream() - the path the chat actually uses, both in a check-in and
 * in the entry flow - had none. Not on opening the stream, not between chunks.
 *
 * Watched live: an answer typed into a check-in sat for over ten minutes with the typing dots
 * still going. Nothing was ever going to give up, and both controllers already know how to say
 * "that did not send" when the generator throws - they were just never given anything to catch.
 *
 * Two clocks, because there are two ways to hang. A stream that never opens, and a stream that
 * opens and stalls halfway through a sentence - the second never trips a total budget that a long
 * healthy answer would also trip.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { withADeadline, A_CHUNK_WAITS } from './anthropic.service';
import { THE_MODEL_PROFILES } from './the-model-profile';

describe('a promise with a clock on it', () => {
  it('gives back the answer when the work finishes in time', async () => {
    await expect(withADeadline(Promise.resolve('here'), 1000, 'nope')).resolves.toBe('here');
  });

  it('throws when it does not, naming what failed and how long it waited', async () => {
    const never = new Promise<never>(() => {});
    await expect(withADeadline(never, 20, 'The stream did not open')).rejects.toThrow(
      /The stream did not open after 0s/,
    );
  });

  it('passes a real failure through rather than turning it into a timeout', async () => {
    await expect(withADeadline(Promise.reject(new Error('refused')), 1000, 'nope')).rejects.toThrow('refused');
  });

  it('clears its timer, so a chat does not leave one dangling per answer', async () => {
    /* The version that leaks is the one that looks right, so this is held rather than trusted. */
    const cleared: unknown[] = [];
    const realClear = global.clearTimeout;
    (global as any).clearTimeout = (t: unknown) => { cleared.push(t); return realClear(t as any); };
    try {
      await withADeadline(Promise.resolve(1), 5000, 'nope');
      expect(cleared.length).toBeGreaterThan(0);
    } finally {
      (global as any).clearTimeout = realClear;
    }
  });
});

describe('what the streaming path does with them', () => {
  const CODE = readFileSync(join(__dirname, 'anthropic.service.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const body = CODE.slice(CODE.indexOf('async *respondStream('), CODE.indexOf('keepTheFixedInstructions(fixed'));

  it('puts a clock on opening the stream', () => {
    expect(body).toMatch(/withADeadline\(\s*\n?\s*this\.client\.models\.generateContentStream/);
    expect(body).toMatch(/this\.talking\.waits\.aTurn/);
  });

  it('and another between chunks, which a total budget would not catch', () => {
    expect(body).toMatch(/withADeadline\(chunks\.next\(\), A_CHUNK_WAITS/);
    /* The plain for-await cannot be raced, which is why the iterator is stepped by hand. */
    expect(body).not.toMatch(/for await \(const chunk of stream\)/);
  });

  it('waits long enough for a real answer and nothing like ten minutes', () => {
    for (const [, p] of Object.entries(THE_MODEL_PROFILES)) {
      expect(p.waits.aTurn).toBeLessThanOrEqual(60_000);
      expect(p.waits.aTurn).toBeGreaterThanOrEqual(20_000);
    }
    expect(A_CHUNK_WAITS).toBeLessThanOrEqual(60_000);
  });
});

/*
 * MSINGI ROUND 4 (2 December 2026): Baraka's first setup turn did not open within 45 seconds, and setup showed him an error, because only
 * the check-in fell back when a stream did not open. The opening is now asked again inside respondStream, for every caller.
 */
describe('a stream that did not open is asked again, for every caller', () => {
  it('opens on the second try and gives the whole reply once', async () => {
    const { AnthropicService } = require('./anthropic.service');
    const s: any = Object.create(AnthropicService.prototype);
    let tries = 0;
    s.standIn = false;
    s.logger = { warn: () => {} };
    s.conversationModel = 'gemini-4-neon';
    s.talking = { ...THE_MODEL_PROFILES['gemini-4-neon'], waits: { ...THE_MODEL_PROFILES['gemini-4-neon'].waits, aTurn: 20 } };
    s.fixedInstructions = { for: () => null };
    s.client = { models: { generateContentStream: () => {
      tries += 1;
      if (tries === 1) return new Promise(() => {});
      return Promise.resolve((async function* () { yield { candidates: [{ content: { parts: [{ text: 'Morning, Baraka.' }] } }] }; })());
    } } };
    let said = '';
    for await (const t of s.respondStream('system', [{ role: 'user', content: 'hi' }])) said += t;
    expect(tries).toBe(2);
    expect(said).toBe('Morning, Baraka.');
  });
});

/*
 * MSINGI ROUND 6 (R6-1): Baraka's first spend-setup message was read, the stream opened, and no answer came. Only an opening that failed was
 * asked again. Now a stream that ends or stalls before the first word of the answer is asked again too; one that has started is not.
 */
describe('a reply that never comes is asked again, for every caller', () => {
  function aService(streams: (() => AsyncGenerator<any>)[]) {
    const { AnthropicService } = require('./anthropic.service');
    const s: any = Object.create(AnthropicService.prototype);
    let tries = 0;
    s.standIn = false;
    s.logger = { warn: () => {} };
    s.conversationModel = 'gemini-4-neon';
    s.talking = THE_MODEL_PROFILES['gemini-4-neon'];
    s.fixedInstructions = { for: () => null };
    s.client = { models: { generateContentStream: () => Promise.resolve(streams[Math.min(tries++, streams.length - 1)]()) } };
    return { s, tries: () => tries };
  }
  const say = (text: string, thought = false) => ({ candidates: [{ content: { parts: [{ text, ...(thought ? { thought: true } : {}) }] } }] });

  it('a stream that opens, thinks and ends with no answer is asked again, and the person reads one reply', async () => {
    const { s, tries } = aService([
      async function* () { yield say('weighing it up', true); },
      async function* () { yield say('Morning, Baraka. '); yield say('What did the depots spend this week?'); },
    ]);
    let said = '';
    for await (const t of s.respondStream('system', [{ role: 'user', content: 'Fatuma sends me the spend' }])) said += t;
    expect(tries()).toBe(2);
    expect(said).toBe('Morning, Baraka. What did the depots spend this week?');
  });

  it('a stream that breaks after the answer began is not asked again, so nothing is said twice', async () => {
    const { s, tries } = aService([
      async function* () { yield say('Morning, Baraka. '); throw new Error('fetch failed'); },
      async function* () { yield say('Morning, Baraka. Again.'); },
    ]);
    let said = '';
    await expect((async () => { for await (const t of s.respondStream('system', [{ role: 'user', content: 'hi' }])) said += t; })()).rejects.toThrow('fetch failed');
    expect(tries()).toBe(1);
    expect(said).toBe('Morning, Baraka. ');
  });
});
