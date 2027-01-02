import { AnthropicService, houseStyle, ChatTurn, BACKOFF_MS, whatWentWrong } from './anthropic.service';

// Avoid constructing the real Vertex client / touching credentials in unit tests.
jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({ models: {} })),
}));

describe('houseStyle (typography normalizer)', () => {
  it('normalizes every banned house-style character to its plain form', () => {
    expect(houseStyle('call logs—CRM')).toBe('call logs-CRM'); // em dash
    expect(houseStyle('3–5 sentences')).toBe('3-5 sentences'); // en dash
    expect(houseStyle('“quote”')).toBe('"quote"'); // curly double quotes
    expect(houseStyle("it’s")).toBe("it's"); // curly apostrophe
    expect(houseStyle('wait… more')).toBe('wait... more'); // ellipsis char
    expect(houseStyle('a b')).toBe('a b'); // non-breaking space
    expect(houseStyle('a--b')).toBe('a-b'); // double hyphen collapse
  });
});

describe('AnthropicService.respondStream — streamed deltas are normalized (boundary guard)', () => {
  function streamOf(...deltas: string[]) {
    return {
      models: {
        generateContentStream: async () => ({
          async *[Symbol.asyncIterator]() {
            for (const text of deltas) {
              yield { candidates: [{ content: { parts: [{ text }] } }] };
            }
          },
        }),
      },
    };
  }

  it('passes each streamed delta through houseStyle before yielding', async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    // Real fragments seen in stored AI output that carried banned typography:
    (svc as any).client = streamOf('the data you have—call logs', ', pipeline reviews… and “more”');

    const deltas: string[] = [];
    for await (const d of svc.respondStream('sys', [{ role: 'user', content: 'hi' } as ChatTurn])) {
      deltas.push(d);
    }
    const streamed = deltas.join('');

    // No banned character survives to the user, live.
    expect(streamed).not.toMatch(/[—–“”‘’… ]/);
    expect(streamed).toContain('the data you have-call logs');
    expect(streamed).toContain('pipeline reviews... and "more"');
  });
});

/**
 * STEADINESS PLUMBING (Hafsah, 30 September 2026, step 2): the pattern detector needs a way to ask
 * both its calls for the model's steadiest setting - temperature 0 and a fixed seed - without
 * changing what every other caller of respond()/extract() gets, since neither took an options
 * argument before. Nobody sets these by default; see the long comment above `temperature` in
 * extract() and PATTERN_DETECTION_STEADY_OPTIONS in patterns.service.ts for why.
 */
describe('respond() and extract() forward temperature and seed only when a caller asks for them', () => {
  function generateContentSpy(fnCall?: { name: string; args: any }) {
    return jest.fn(async () => ({
      candidates: [{
        content: {
          parts: fnCall
            ? [{ functionCall: { name: fnCall.name, args: fnCall.args } }]
            : [{ text: 'a plain reply' }],
        },
      }],
    }));
  }

  it('respond() sends no temperature or seed when the caller passes none (every existing caller)', async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = generateContentSpy();
    (svc as any).client = { models: { generateContent } };

    await svc.respond('sys', [{ role: 'user', content: 'hi' } as ChatTurn]);

    const config = (generateContent.mock.calls[0] as any[])[0].config;
    expect(config.temperature).toBeUndefined();
    expect(config.seed).toBeUndefined();
  });

  it('respond() forwards temperature and seed straight into the Gemini call when a caller passes them', async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = generateContentSpy();
    (svc as any).client = { models: { generateContent } };

    await svc.respond('sys', [{ role: 'user', content: 'hi' } as ChatTurn], { temperature: 0, seed: 20260930 });

    const config = (generateContent.mock.calls[0] as any[])[0].config;
    expect(config.temperature).toBe(0);
    expect(config.seed).toBe(20260930);
  });

  it('extract() sends no temperature or seed when the caller passes none', async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = generateContentSpy({ name: 'a_tool', args: { ok: true } });
    (svc as any).client = { models: { generateContent } };

    await svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], { name: 'a_tool', description: 'd', input_schema: {} });

    const config = (generateContent.mock.calls[0] as any[])[0].config;
    expect(config.temperature).toBeUndefined();
    expect(config.seed).toBeUndefined();
  });

  it('extract() forwards temperature and seed straight into the Gemini call when a caller passes them', async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = generateContentSpy({ name: 'a_tool', args: { ok: true } });
    (svc as any).client = { models: { generateContent } };

    await svc.extract(
      'sys', [{ role: 'user', content: 'hi' } as ChatTurn], { name: 'a_tool', description: 'd', input_schema: {} },
      { temperature: 0, seed: 20260930 },
    );

    const config = (generateContent.mock.calls[0] as any[])[0].config;
    expect(config.temperature).toBe(0);
    expect(config.seed).toBe(20260930);
  });
});

/*
 * A FAST READ THINKS AS LITTLE AS A CONVERSATION TURN (3 November 2026). The suggested answers, the
 * session plan and Ask's reading of a question ran on the fast model with its own default thinking and
 * took 2 to 12 seconds while a person waited. The default is set once, here, for every fast caller.
 */
describe('extract() on the fast model', () => {
  const tool = { name: 'a_tool', description: 'd', input_schema: {} };
  function svcWith() {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = jest.fn(async () => ({ candidates: [{ content: { parts: [{ functionCall: { name: 'a_tool', args: { ok: true } } }] } }] }));
    (svc as any).client = { models: { generateContent } };
    return { svc, config: () => (generateContent.mock.calls[0] as any[])[0] };
  }

  it('thinks no more than a conversation turn when the caller names no budget', async () => {
    const { svc, config } = svcWith();
    await svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool, { fast: true });
    expect(config().model).toBe('gemini-2.5-flash');
    expect(config().config.thinkingConfig).toEqual({ thinkingBudget: 0 });
  });

  it('keeps a budget its caller names', async () => {
    const { svc, config } = svcWith();
    await svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool, { fast: true, thinkingBudget: 256 });
    expect(config().config.thinkingConfig).toEqual({ thinkingBudget: 256 });
  });

  /* Changed 24 December 2026 (the 20-day rebuild on 3ec7c5025): a report read no longer keeps the model's own thinking, which on a check-in
     of 31 items used all 32,768 tokens of the risk writer's room twice and wrote nothing. Every read's thinking now leaves its answer room. */
  it('and a report read, which is not fast, thinks at most its room less what its answer needs, sized from the request', async () => {
    const { svc, config } = svcWith();
    await svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool);
    expect(config().model).toBe('gemini-2.5-pro');
    expect(config().config.maxOutputTokens).toBe(32768);
    expect(config().config.thinkingConfig).toEqual({ thinkingBudget: 24576 });
    /* A request of 31 items, about 120,000 characters, leaves its answer half the room. */
    const big = svcWith();
    await big.svc.extract('sys', [{ role: 'user', content: 'x'.repeat(120_000) } as ChatTurn], tool);
    expect(big.config().config.thinkingConfig).toEqual({ thinkingBudget: 16384 });
    /* A budget its caller names above that is cut to it; a long read has the long room, and thinks no more than the model takes. */
    const named = svcWith();
    await named.svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool, { thinkingBudget: 40_000 });
    expect(named.config().config.thinkingConfig).toEqual({ thinkingBudget: 24576 });
    const long = svcWith();
    await long.svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool, { long: true });
    expect(long.config().config).toMatchObject({ maxOutputTokens: 65536, thinkingConfig: { thinkingBudget: 32768 } });
  });
});

/*
 * A HUNG CALL IS LET GO (channels month, run 7, R7-1). Amani's set-up reply waited on a read that hung for three and a half minutes, because
 * the read was waited for as a background report (five minutes). A read a person waits on is waited for as an answer; when its time is up
 * the request itself is stopped and it is asked once more. A line that drops ("fetch failed") is asked again at once.
 */
describe('extract() when the line hangs or drops', () => {
  const tool = { name: 'a_tool', description: 'd', input_schema: {} };
  const answered = { candidates: [{ content: { parts: [{ functionCall: { name: 'a_tool', args: { ok: true } } }] } }] };
  afterEach(() => jest.useRealTimers());

  it('a read a person waits on is let go at the answer wait, its request stopped, and asked once more', async () => {
    jest.useFakeTimers();
    const svc = new AnthropicService({ get: () => undefined } as any);
    const signals: AbortSignal[] = [];
    const generateContent = jest.fn((req: any) => { signals.push(req.config.abortSignal); return signals.length === 1 ? new Promise(() => undefined) : Promise.resolve(answered); });
    (svc as any).client = { models: { generateContent } };
    const read = svc.extract('sys', [{ role: 'user', content: 'Set up a check-in for my drivers.' } as ChatTurn], tool, { thinkingBudget: 1024, anAnswer: true });
    const answerWait = (svc as any).reports.waits.anAnswer as number;
    expect(answerWait).toBeLessThan((svc as any).reports.waits.aBackgroundRead);
    await jest.advanceTimersByTimeAsync(answerWait - 1);
    expect(generateContent).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1 + BACKOFF_MS[0]);
    expect(signals[0].aborted).toBe(true);
    await expect(read).resolves.toEqual({ ok: true });
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it('an answer that runs out twice is given up, so the caller says its own reply; it is not asked a third time', async () => {
    jest.useFakeTimers();
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = jest.fn(() => new Promise(() => undefined));
    (svc as any).client = { models: { generateContent } };
    const read = svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool, { anAnswer: true }).then(() => 'answered', () => 'given up');
    const answerWait = (svc as any).reports.waits.anAnswer as number;
    await jest.advanceTimersByTimeAsync(answerWait * 2 + BACKOFF_MS[0] + 1);
    await expect(read).resolves.toBe('given up');
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  /* One line of a report took 272 seconds to be written again, and the lead's report was not there (1 January 2027). */
  it('a read not worth a long wait is let go at the answer wait, and not asked again', async () => {
    jest.useFakeTimers();
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = jest.fn(() => new Promise(() => undefined));
    (svc as any).client = { models: { generateContent } };
    const read = svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool, { notWorthALongWait: true }).then(() => 'answered', () => 'given up');
    await jest.advanceTimersByTimeAsync((svc as any).reports.waits.anAnswer + 1);
    await expect(read).resolves.toBe('given up');
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it('a background read that runs out is still not asked again (R9-12, report rewrites)', async () => {
    jest.useFakeTimers();
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = jest.fn(() => new Promise(() => undefined));
    (svc as any).client = { models: { generateContent } };
    const read = svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool).then(() => 'answered', () => 'given up');
    await jest.advanceTimersByTimeAsync((svc as any).reports.waits.aBackgroundRead + 10_000);
    await expect(read).resolves.toBe('given up');
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it('a dropped line is asked again within seconds, and the second answer is used', async () => {
    jest.useFakeTimers();
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = jest.fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(answered);
    (svc as any).client = { models: { generateContent } };
    const read = svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool, { anAnswer: true });
    await jest.advanceTimersByTimeAsync(BACKOFF_MS[0]);
    await expect(read).resolves.toEqual({ ok: true });
    expect(generateContent).toHaveBeenCalledTimes(2);
  });
});

/*
 * WHAT "FETCH FAILED" WAS (channels month, run 8). Node's fetch says only "fetch failed" and keeps the reason in err.cause. The error is
 * the one Node really throws for a connection that never opened, so the log line is proved on the real thing, not a stand-in.
 */
describe('a failed model call is logged with what was underneath it', () => {
  it('names the connect timeout under "fetch failed", with its code', () => {
    const real = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('Connect Timeout Error (attempted address: aiplatform.googleapis.com:443, timeout: 10000ms)'), { code: 'UND_ERR_CONNECT_TIMEOUT' }),
    });
    expect(whatWentWrong(real)).toBe('fetch failed, because UND_ERR_CONNECT_TIMEOUT Connect Timeout Error (attempted address: aiplatform.googleapis.com:443, timeout: 10000ms)');
  });

  it('says a plain error as it is, and never repeats a code the message already carries', () => {
    expect(whatWentWrong(new Error('Gemini extract() timed out after 45s'))).toBe('Gemini extract() timed out after 45s');
    expect(whatWentWrong(Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:443'), { code: 'ECONNREFUSED' }))).toBe('connect ECONNREFUSED 127.0.0.1:443');
  });

  it('reads a real fetch that cannot connect', async () => {
    /* A port that was just free and is closed again, so nothing answers on it. */
    const server = require('net').createServer();
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const port = server.address().port;
    await new Promise<void>((r) => server.close(() => r()));
    const err = await fetch(`http://127.0.0.1:${port}/`).then(() => null, (e) => e);
    expect(whatWentWrong(err)).toBe(`fetch failed, because connect ECONNREFUSED 127.0.0.1:${port}`);
  });
});

/*
 * THE THINKING FIELD FOLLOWS THE MODEL'S FAMILY (22 December 2026). 2.5 takes a token budget; the 3
 * and 4 models refuse it with "Thinking budget is not supported for this model. Use thinking level
 * instead." (400) and take a named level instead, and on them reasoning is NOT drawn from
 * maxOutputTokens, so that ceiling bounds nothing. `respondWithMedia` sent a budget to `this.model`,
 * so any deployment whose GEMINI_MODEL is a 4 model has every document read refused by the provider.
 *
 * The 3/4 cases go through thinkingFor() directly, not through extract(): a 3 or 4 model is not in
 * MODELS_WE_HAVE_TERMS_FOR, so the service refuses to construct on one at all, and a test that got
 * past that would have to put a preview model on the data-terms list to do it. The mirror hazard -
 * sending a level to 2.5, which fails the other way - is checked end to end, where it can be.
 */
describe('the thinking field follows the model family', () => {
  const tool = { name: 'a_tool', description: 'd', input_schema: {} };

  function svcWith(cfg: Record<string, string | undefined> = {}) {
    const svc = new AnthropicService({ get: (k: string) => cfg[k] } as any);
    const generateContent = jest.fn(async () => ({
      candidates: [{ content: { parts: [{ functionCall: { name: 'a_tool', args: { ok: true } } }] } }],
    }));
    (svc as any).client = { models: { generateContent } };
    return { svc, sent: () => (generateContent.mock.calls[0] as any[])[0] };
  }

  /* The level, the budget and the setting are checked in a-thinking-budget-as-each-model-takes-it.spec.ts. Changed on 26 December 2026: a 2.5
     read now names a budget that leaves its answer room (theThinkingThatLeavesRoom), where it named none and could think the whole room. */
  it('a 2.5 report read is sent a budget that leaves its answer room, and never a level', async () => {
    const { svc, sent } = svcWith();

    await svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool);

    expect(sent().model).toBe('gemini-2.5-pro');
    expect(sent().config.thinkingConfig).not.toHaveProperty('thinkingLevel');
    expect(sent().config.thinkingConfig.thinkingBudget).toBeLessThan(sent().config.maxOutputTokens);
  });

  it('a 2.5 document read keeps its 2048 budget end to end', async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = jest.fn(async () => ({ candidates: [{ content: { parts: [{ text: 'read' }] } }] }));
    (svc as any).client = { models: { generateContent } };

    await svc.respondWithMedia('sys', 'what is in this', { mimeType: 'application/pdf', base64: 'AA==' });

    expect((generateContent.mock.calls[0] as any[])[0].config.thinkingConfig).toEqual({ thinkingBudget: 2048 });
  });
});
