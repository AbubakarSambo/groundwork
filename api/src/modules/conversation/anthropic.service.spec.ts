import { AnthropicService, houseStyle, ChatTurn } from './anthropic.service';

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

  it('and a report read, which is not fast, keeps the model its own thinking', async () => {
    const { svc, config } = svcWith();
    await svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool);
    expect(config().model).toBe('gemini-2.5-pro');
    expect(config().config.thinkingConfig).toBeUndefined();
  });
});

/*
 * THE THINKING FIELD FOLLOWS THE MODEL'S FAMILY (22 December 2026). 2.5 takes a token budget; the 3
 * and 4 models refuse it with "Thinking budget is not supported for this model. Use thinking level
 * instead." (400) and take a named level instead, and on them reasoning is NOT drawn from
 * maxOutputTokens, so that ceiling bounds nothing. `respondWithMedia` sent a budget to `this.model`,
 * so any deployment whose GEMINI_MODEL is a 4 model has every document read refused by the provider.
 *
 * The 3/4 cases go through theThinking() directly, not through extract(): a 3 or 4 model is not in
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

  const thinkingFor = (model: string, budget?: number, cfg: Record<string, string | undefined> = {}) =>
    (new AnthropicService({ get: (k: string) => cfg[k] } as any) as any).theThinking(model, budget);

  it('sends a 4 model a level, never a budget, even when a budget is passed', () => {
    // The spend this was opened for: on gemini-4 an unset budget means the family's default level
    // with nothing bounding it. Measured 22 December: 12,000-18,000 thinking tokens a call.
    expect(thinkingFor('gemini-4-neon')).toEqual({ thinkingConfig: { thinkingLevel: 'LOW' } });
    expect(thinkingFor('gemini-4-neon', 2048)).toEqual({ thinkingConfig: { thinkingLevel: 'LOW' } });
    expect(thinkingFor('gemini-4-neon', 2048).thinkingConfig).not.toHaveProperty('thinkingBudget');
  });

  it('honours GEMINI_THINKING_LEVEL when one is set', () => {
    expect(thinkingFor('gemini-4-neon', undefined, { 'gemini.thinkingLevel': 'high' }))
      .toEqual({ thinkingConfig: { thinkingLevel: 'HIGH' } });
  });

  it('sends 2.5 a budget, never a level, so the fix cannot regress by swapping the field for every model', () => {
    expect(thinkingFor('gemini-2.5-pro', 2048)).toEqual({ thinkingConfig: { thinkingBudget: 2048 } });
    expect(thinkingFor('gemini-2.5-flash', 0)).toEqual({ thinkingConfig: { thinkingBudget: 0 } });
    expect(thinkingFor('gemini-2.5-pro', 2048).thinkingConfig).not.toHaveProperty('thinkingLevel');
  });

  it('leaves 2.5 with no thinking field at all when no budget is named', () => {
    // Unset is deliberate on 2.5: pro's own default, and reasoning comes out of maxOutputTokens.
    expect(thinkingFor('gemini-2.5-pro')).toEqual({});
  });

  it('a 2.5 report read is unchanged end to end: still no thinking field', async () => {
    const { svc, sent } = svcWith();

    await svc.extract('sys', [{ role: 'user', content: 'hi' } as ChatTurn], tool);

    expect(sent().model).toBe('gemini-2.5-pro');
    expect(sent().config.thinkingConfig).toBeUndefined();
  });

  it('a 2.5 document read keeps its 2048 budget end to end', async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const generateContent = jest.fn(async () => ({ candidates: [{ content: { parts: [{ text: 'read' }] } }] }));
    (svc as any).client = { models: { generateContent } };

    await svc.respondWithMedia('sys', 'what is in this', { mimeType: 'application/pdf', base64: 'AA==' });

    expect((generateContent.mock.calls[0] as any[])[0].config.thinkingConfig).toEqual({ thinkingBudget: 2048 });
  });
});
