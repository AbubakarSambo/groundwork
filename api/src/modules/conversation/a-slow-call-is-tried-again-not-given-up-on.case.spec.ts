import { worthWaitingOut, tryAgainIfItIsJustBusy, withADeadline } from './anthropic.service';
import { THE_MODEL_PROFILES } from './the-model-profile';

/**
 * A CALL THAT RAN OUT OF TIME IS TRIED AGAIN. IT USED TO BE HANDED TO THE PERSON.
 *
 * Every call carried a ninety-second ceiling and not one of them was ever retried: the deadline
 * threw a plain Error whose words matched nothing the retry recognised, so it went straight past it.
 *
 * Measured on forty-one people answering at the same instant: one waited seventy seconds for a
 * reply while the other forty finished inside six. Nothing was broken and nothing was retried.
 */
describe('a slow call', () => {
  /* Msingi round 9 (R9-12): a call that ran out of its whole time is not asked again; it used to be asked twice more, and one report
     rewrite took 17 to 30 minutes. This test used to say every deadline was worth waiting out; it now says which are. */
  it('that ran out of its own time is not asked again, because it already had the whole wait', () => {
    for (const said of ['Gemini respond() timed out after 20s', 'Gemini extract() timed out after 300s', 'Gemini workItOut() timed out after 600s']) {
      expect(worthWaitingOut(new Error(said))).toBe(false);
    }
  });

  it('a live stream that did not open, or stopped before its first word, is still asked again', () => {
    for (const said of ['Gemini respondStream() did not open after 20s', 'Gemini respondStream() stalled mid-answer after 30s']) {
      expect(worthWaitingOut(new Error(said))).toBe(true);
    }
  });

  it('a busy answer and a dropped line are still waited out', () => {
    expect(worthWaitingOut({ status: 429 })).toBe(true);
    expect(worthWaitingOut({ status: 503 })).toBe(true);
    expect(worthWaitingOut(new Error('fetch failed'))).toBe(true);
    expect(worthWaitingOut(new Error('Resource exhausted. Please try again later.'))).toBe(true);
  });

  it('is still not retried when it is a fault asking again cannot fix', () => {
    expect(worthWaitingOut(new Error('Invalid JSON payload'))).toBe(false);
    expect(worthWaitingOut({ status: 400 })).toBe(false);
  });

  it('a busy answer gets asked again, and the person who typed once never sees the first try; a timeout is tried once', async () => {
    let tries = 0;
    const answer = await tryAgainIfItIsJustBusy(async () => {
      tries += 1;
      if (tries === 1) throw Object.assign(new Error('Resource exhausted'), { status: 429 });
      return 'the reply';
    });
    expect(answer).toBe('the reply');
    expect(tries).toBe(2);

    let slow = 0;
    await expect(tryAgainIfItIsJustBusy(async () => { slow += 1; throw new Error('Gemini extract() timed out after 300s'); })).rejects.toThrow(/timed out/);
    expect(slow).toBe(1);
  });

  it('waits, on every model, a length of time somebody will actually sit through, and long enough for that model to answer', () => {
    /* Ninety seconds was chosen when a missed deadline was a dead end. It is not one now. Twenty seconds suits gemini-2.5-flash and
       cut 84 gemini-4-neon replies in round 2, so the wait is each model's own (the-model-profile.ts). */
    for (const [, p] of Object.entries(THE_MODEL_PROFILES)) {
      expect(p.waits.aTurn).toBeGreaterThanOrEqual(20_000);
      expect(p.waits.aTurn).toBeLessThanOrEqual(60_000);
    }
    expect(THE_MODEL_PROFILES['gemini-4-neon'].waits.aTurn).toBeGreaterThan(20_000);
  });

  it('clears its timer, so a fast answer leaves nothing running behind it', async () => {
    const before = (process as any)._getActiveHandles?.().length ?? 0;
    await withADeadline(Promise.resolve('quick'), 10_000, 'nothing');
    expect((process as any)._getActiveHandles?.().length ?? 0).toBeLessThanOrEqual(before);
  });
});

/*
 * MSINGI ROUNDS 6 AND 7 (R6-7, R7-11): ten timeouts and four 429s in one run, Fatuma's replies 38 and 56 minutes late. A call cut off at its
 * deadline kept its request open, so the hung ones piled up beside the retries that replaced them. The request itself is now stopped, and
 * each try is a fresh request with its own signal.
 */
describe('a call cut off at its deadline is stopped', () => {
  it('aborts the request it was waiting for', async () => {
    const stop = new AbortController();
    await expect(withADeadline(new Promise(() => {}), 10, 'Gemini extract() timed out', stop)).rejects.toThrow(/timed out/);
    expect(stop.signal.aborted).toBe(true);
  });

  it('leaves a request that answered in time alone', async () => {
    const stop = new AbortController();
    await withADeadline(Promise.resolve('here'), 1000, 'nope', stop);
    expect(stop.signal.aborted).toBe(false);
  });

  /*
   * Msingi round 9 (R9-12) said a call that ran out of its time is not asked again. A check-in turn is read while a person waits, so since
   * fix round 5 (F1, D-03-R4-03) it is asked once more, as Ask's answer always was; each try is stopped at its own deadline.
   */
  it('a check-in turn that hung is stopped at its deadline and asked once more, never a third time', async () => {
    const { AnthropicService } = require('./anthropic.service');
    const s: any = Object.create(AnthropicService.prototype);
    const signals: AbortSignal[] = [];
    s.standIn = false;
    /* log too since 13 December 2026: every model call now writes one line with how long it took (R12-21). */
    s.logger = { log: () => {}, warn: () => {}, error: () => {} };
    s.noteSuccess = () => {}; s.noteFailure = () => {};
    s.conversationModel = 'gemini-4-neon';
    s.talking = { ...THE_MODEL_PROFILES['gemini-4-neon'], waits: { ...THE_MODEL_PROFILES['gemini-4-neon'].waits, aTurn: 20 } };
    s.reports = s.talking;
    s.fixedInstructions = { for: () => null };
    s.client = { models: { generateContent: ({ config }: any) => {
      signals.push(config.abortSignal);
      return new Promise(() => {});
    } } };
    await expect(s.respond('system', [{ role: 'user', content: 'Week 2 total is KES 300,600.' }])).rejects.toThrow();
    expect(signals).toHaveLength(2);
    expect(signals.every((x) => x.aborted)).toBe(true);
  });

  it('a check-in turn that hung once is answered by the second try', async () => {
    const { AnthropicService } = require('./anthropic.service');
    const s: any = Object.create(AnthropicService.prototype);
    s.standIn = false;
    s.logger = { log: () => {}, warn: () => {}, error: () => {} };
    s.noteSuccess = () => {}; s.noteFailure = () => {};
    s.conversationModel = 'gemini-4-neon';
    s.talking = { ...THE_MODEL_PROFILES['gemini-4-neon'], waits: { ...THE_MODEL_PROFILES['gemini-4-neon'].waits, aTurn: 20 } };
    s.reports = s.talking;
    s.fixedInstructions = { for: () => null };
    let tries = 0;
    s.client = { models: { generateContent: () => {
      tries += 1;
      return tries === 1 ? new Promise(() => {}) : Promise.resolve({ candidates: [{ content: { parts: [{ text: 'Thank you. When does the technician come?' }] } }] });
    } } };
    expect(await s.respond('system', [{ role: 'user', content: 'The fridge reads 9 degrees.' }])).toBe('Thank you. When does the technician come?');
    expect(tries).toBe(2);
  });

  it('a fast read of a reply (a yes to an approval) that hung once is answered by the second try', async () => {
    const { AnthropicService } = require('./anthropic.service');
    const s: any = Object.create(AnthropicService.prototype);
    s.standIn = false;
    s.logger = { log: () => {}, warn: () => {}, error: () => {} };
    s.noteSuccess = () => {}; s.noteFailure = () => {};
    s.conversationModel = 'gemini-4-neon';
    s.model = 'gemini-4-neon';
    const p = THE_MODEL_PROFILES['gemini-4-neon'];
    s.talking = { ...p, waits: { ...p.waits, aReading: 20 } };
    s.reports = s.talking;
    s.convertTool = (t: any) => t;
    let tries = 0;
    s.client = { models: { generateContent: () => {
      tries += 1;
      return tries === 1 ? new Promise(() => {}) : Promise.resolve({ candidates: [{ content: { parts: [{ functionCall: { name: 'her_answer', args: { answer: 'yes' } } }] } }] });
    } } };
    const got = await s.extract('system', [{ role: 'user', content: 'Yes that one' }], { name: 'her_answer', description: '', input_schema: { type: 'object', properties: { answer: { type: 'string' } } } }, { fast: true });
    expect(got).toEqual({ answer: 'yes' });
    expect(tries).toBe(2);
  });
});

/*
 * MSINGI ROUND 9 (R9-12): extract()'s two second tries (the model did not call the tool; it called it with every item empty) were bare
 * calls with no deadline, on the reports model whatever the first try used. They are now the same request as the first try, clock included.
 */
describe('a second try of a read is the same request as the first, with the same clock', () => {
  function aService(answers: ((config: any) => Promise<any>)[]) {
    const { AnthropicService } = require('./anthropic.service');
    const s: any = Object.create(AnthropicService.prototype);
    const asked: any[] = [];
    s.standIn = false;
    /* log too since 13 December 2026: every model call now writes one line with how long it took (R12-21). */
    s.logger = { log: () => {}, warn: () => {}, error: () => {} };
    s.noteSuccess = () => {}; s.noteFailure = () => {};
    s.model = 'gemini-4-neon';
    s.conversationModel = 'gemini-2.5-flash';
    const p = THE_MODEL_PROFILES['gemini-4-neon'];
    s.reports = { ...p, waits: { ...p.waits, aBackgroundRead: 20 } };
    s.talking = { ...THE_MODEL_PROFILES['gemini-2.5-flash'], waits: { ...THE_MODEL_PROFILES['gemini-2.5-flash'].waits, aReading: 20 } };
    s.client = { models: { generateContent: (req: any) => { asked.push(req); return answers[Math.min(asked.length - 1, answers.length - 1)](req.config); } } };
    /* These two profiles answer in different regions, which no real pair does; the one stand-in client answers for both. */
    s.clientIn = () => s.client;
    return { s, asked };
  }
  const tool = { name: 'emit', description: 'd', input_schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' } } } } } } };

  it('a second try after no tool call that hangs is cut off at the same deadline, and the read ends', async () => {
    const { s, asked } = aService([
      async () => ({ candidates: [{ content: { parts: [{ text: 'I would rather write prose.' }] } }] }),
      () => new Promise(() => {}),
    ]);
    const started = Date.now();
    expect(await s.extract('system', [{ role: 'user', content: 'read it' }], tool)).toBeNull();
    expect(Date.now() - started).toBeLessThan(2000);
    expect(asked).toHaveLength(2);
    expect(asked[1].config.abortSignal.aborted).toBe(true);
    expect(asked[1].model).toBe(asked[0].model);
    expect(asked[1].config.maxOutputTokens).toBe(asked[0].config.maxOutputTokens);
  });

  it('a fast read is asked again on the same fast model, with the same thinking', async () => {
    const { s, asked } = aService([
      async () => ({ candidates: [{ content: { parts: [{ text: 'prose' }] } }] }),
      async () => ({ candidates: [{ content: { parts: [{ functionCall: { name: 'emit', args: { items: [{ text: 'Fatuma sent the spend on Monday.' }] } } }] } }] }),
    ]);
    const got = await s.extract('system', [{ role: 'user', content: 'read it' }], tool, { fast: true });
    expect(got).toEqual({ items: [{ text: 'Fatuma sent the spend on Monday.' }] });
    expect(asked.map((a) => a.model)).toEqual(['gemini-2.5-flash', 'gemini-2.5-flash']);
    expect(asked[1].config.thinkingConfig).toEqual(asked[0].config.thinkingConfig);
  });

  it('the second try for empty items that hangs is cut off too, and the first answer stands', async () => {
    const { s, asked } = aService([
      async () => ({ candidates: [{ content: { parts: [{ functionCall: { name: 'emit', args: { items: [{ text: '' }] } } }] } }] }),
      () => new Promise(() => {}),
    ]);
    const got = await s.extract('system', [{ role: 'user', content: 'read it' }], tool);
    expect(asked).toHaveLength(2);
    expect(asked[1].config.abortSignal.aborted).toBe(true);
    expect(got).toEqual({ items: [] });
  });
});
