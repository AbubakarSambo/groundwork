import { GoogleGenAI } from '@google/genai';
import { THE_MODEL_PROFILES, THE_ONE_CALL_RUNS_ON, theModelProfile } from './the-model-profile';
import { MODELS_WE_HAVE_TERMS_FOR } from './a-preview-model-has-no-data-terms';
import { AnthropicService, thinkingFor } from './anthropic.service';
import { geminiConfig } from '../../config/configuration';

jest.mock('@google/genai', () => ({
  ...jest.requireActual('@google/genai'),
  GoogleGenAI: jest.fn().mockImplementation(() => ({ models: {}, caches: { create: jest.fn(async () => ({ name: 'c1' })), update: jest.fn() } })),
}));

/**
 * ONE MODEL PROFILE, KEYED BY MODEL NAME (Halden round 3 fix plan, group 2; R96, R77, R79). Every setting that depends on the model
 * is read from its profile, so changing GEMINI_MODEL changes all of them together, and a model with no profile does not start.
 */
const aService = (model: string) => new AnthropicService({ get: (k: string) => (k === 'gemini.model' ? model : undefined) } as any);

describe('the model profile', () => {
  it('every model we have terms for has a profile, and every profile is a model we have terms for', () => {
    expect(Object.keys(THE_MODEL_PROFILES).sort()).toEqual([...MODELS_WE_HAVE_TERMS_FOR].sort());
    /* And it answers where the reports model does: replies go through that one client. */
    for (const p of Object.values(THE_MODEL_PROFILES)) expect(THE_MODEL_PROFILES[p.aPersonTalksTo]?.region).toBe(p.region);
  });

  it('a model with no profile does not start, and says what to do', () => {
    expect(() => theModelProfile('gemini-9-ultra')).toThrow(/has no model profile.*switching-the-model\.md/);
    expect(() => theModelProfile('')).toThrow(/has no model profile/);
  });

  it('gemini-4-neon: the global region, a thinking level, no explicit cache, and a person talks to it too', () => {
    const neon = theModelProfile('gemini-4-neon');
    expect(neon.region).toBe('global');
    expect(neon.thinking).toBe('level');
    expect(neon.caches).toBe(false);
    expect(neon.aPersonTalksTo).toBe('gemini-4-neon');
    expect(thinkingFor('gemini-4-neon', neon.thinksOnATurn)).toEqual({ thinkingLevel: 'LOW' });
    /* Round 2 cut 84 replies at 20 seconds and 227 background reads at 180. */
    expect(neon.waits.aTurn).toBeGreaterThan(20_000);
    expect(neon.waits.aBackgroundRead).toBeGreaterThan(180_000);
    /* Its thinking cannot be capped, so a small read, Ask's answer among them, has room after it (recording 14, F2.8: 8,192 thought, none written). */
    expect(neon.room.aReading).toBeGreaterThanOrEqual(32_768);
  });

  it('gemini-3.8-flash: the United States, the lowest level whatever budget a call names, and a person talks to it too', () => {
    const flash = theModelProfile('gemini-3.8-flash');
    expect(flash).toMatchObject({ region: 'us', thinking: 'level', aPersonTalksTo: 'gemini-3.8-flash' });
    for (const budget of [0, 512, 2048]) expect(thinkingFor('gemini-3.8-flash', budget)).toEqual({ thinkingLevel: 'LOW' });
    expect(aService('gemini-3.8-flash').modelsInUse()).toEqual({ conversation: 'gemini-3.8-flash', reports: 'gemini-3.8-flash' });
  });

  it('gemini-2.5-pro keeps what it ran with: us-central1, a token budget, a cache, and flash for a person with no thinking on a turn', () => {
    const pro = theModelProfile('gemini-2.5-pro');
    expect(pro.region).toBe('us-central1');
    expect(pro.aPersonTalksTo).toBe('gemini-2.5-flash');
    expect(theModelProfile('gemini-2.5-flash').thinksOnATurn).toBe(0);
    expect(pro.waits).toEqual({ aTurn: 20_000, aReading: 20_000, anAnswer: 60_000, aBackgroundRead: 180_000, aWorkbook: 480_000 });
    expect(pro.room).toEqual({ aTurn: 8192, aReading: 8192, aRead: 32768, aLongRead: 65536 });
    expect(thinkingFor('gemini-2.5-pro', 2048)).toEqual({ thinkingBudget: 2048 });
  });

  it('the engine reads it: GEMINI_MODEL alone picks the region and the model a person talks to', () => {
    (GoogleGenAI as unknown as jest.Mock).mockClear();
    expect(aService('gemini-4-neon').modelsInUse()).toEqual({ conversation: 'gemini-4-neon', reports: 'gemini-4-neon' });
    expect((GoogleGenAI as unknown as jest.Mock).mock.calls[0][0]).toMatchObject({ vertexai: true, location: 'global' });
    (GoogleGenAI as unknown as jest.Mock).mockClear();
    expect(aService('gemini-2.5-pro').modelsInUse()).toEqual({ conversation: 'gemini-2.5-flash', reports: 'gemini-2.5-pro' });
    expect((GoogleGenAI as unknown as jest.Mock).mock.calls[0][0]).toMatchObject({ location: 'us-central1' });
  });

  /* The client stops any call at the longest wait in use, so a wait of the new conversation's must fit inside it. */
  it('every wait of the new conversation fits inside the longest call, which it does not lengthen for anybody', () => {
    const { aTurn, anAnswer } = theModelProfile(THE_ONE_CALL_RUNS_ON).waits;
    expect(aService('gemini-2.5-pro').theLongestCall).toBe(480_000);
    expect(Math.max(aTurn, anAnswer)).toBeLessThan(480_000);
  });

  describe('the one call names its own model, and nothing else moves with it', () => {
    const answers = (client: any) => { client.models.generateContent = jest.fn(async () => ({ candidates: [{ content: { parts: [{ text: 'ok' }, { functionCall: { name: 't', args: { a: 1 } } }] } }], text: 'ok' })); return client.models.generateContent as jest.Mock; };
    const tool = { name: 't', description: '', input_schema: { type: 'object', properties: {} } };
    const before = process.env.NEW_CONVERSATION_FOR;
    afterEach(() => { if (before === undefined) delete process.env.NEW_CONVERSATION_FOR; else process.env.NEW_CONVERSATION_FOR = before; });

    it('is asked in its own region, with its own room, and the reads beside it stay where they were', async () => {
      (GoogleGenAI as unknown as jest.Mock).mockClear();
      const s: any = aService('gemini-2.5-pro');
      const here = answers(s.client);
      const there = answers(s.clientIn('us'));
      await s.extract('S', [], tool, { model: THE_ONE_CALL_RUNS_ON, aPersonWaits: true, anAnswer: true, thinkingBudget: 512 });
      await s.respond('S', [], { model: THE_ONE_CALL_RUNS_ON });
      await s.respond('S', []);
      await s.extract('S', [], tool, { fast: true });
      await s.extract('S', [], tool, { theRecord: true });
      expect(there.mock.calls.map(([c]) => [c.model, c.config.maxOutputTokens, c.config.thinkingConfig])).toEqual([['gemini-3.8-flash', theModelProfile('gemini-3.8-flash').room.aRead, { thinkingLevel: 'LOW' }], ['gemini-3.8-flash', theModelProfile('gemini-3.8-flash').room.aTurn, { thinkingLevel: 'LOW' }]]);
      expect(here.mock.calls.map(([c]) => c.model)).toEqual(['gemini-2.5-flash', 'gemini-2.5-flash', 'gemini-2.5-pro']);
      expect((GoogleGenAI as unknown as jest.Mock).mock.calls.map(([c]) => c.location)).toEqual(['us-central1', 'us']);
    });

    it('is a model whose terms are read, and is on the health page and in its probe only where somebody has the one call', async () => {
      expect(MODELS_WE_HAVE_TERMS_FOR).toContain(THE_ONE_CALL_RUNS_ON);
      const s: any = aService('gemini-2.5-pro');
      const here = answers(s.client);
      const there = answers(s.clientIn('us'));
      delete process.env.NEW_CONVERSATION_FOR;
      await s.healthCheck();
      expect([here.mock.calls.length, there.mock.calls.length]).toEqual([1, 0]);
      expect(s.modelsInUse()).toEqual({ conversation: 'gemini-2.5-flash', reports: 'gemini-2.5-pro' });
      process.env.NEW_CONVERSATION_FOR = 'everyone';
      expect((await s.healthCheck()).ok).toBe(true);
      expect(there.mock.calls.map(([c]) => c.model)).toEqual(['gemini-3.8-flash']);
      expect(s.modelsInUse()).toMatchObject({ theOneCall: 'gemini-3.8-flash' });
      there.mockImplementation(async () => { throw new Error('not reached'); });
      expect((await s.healthCheck()).ok).toBe(false);
    });
  });

  it('a model that cannot cache is never asked to (R77: 76 refusals in round 2)', () => {
    const neon = aService('gemini-4-neon');
    neon.keepTheFixedInstructions('R'.repeat(30_000));
    expect((neon as any).client.caches.create).not.toHaveBeenCalled();
    const pro = aService('gemini-2.5-pro');
    pro.keepTheFixedInstructions('R'.repeat(30_000));
    expect((pro as any).client.caches.create).toHaveBeenCalledTimes(1);
  });

  it('the configuration reads the region and the model a person talks to from the profile, for the ops register', () => {
    const before = process.env.GEMINI_MODEL;
    process.env.GEMINI_MODEL = 'gemini-4-neon';
    try {
      expect(geminiConfig()).toMatchObject({ model: 'gemini-4-neon', location: 'global', conversationModel: 'gemini-4-neon' });
    } finally {
      if (before === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = before;
    }
  });

  it('every wait and every room in the engine comes from a profile: none of the old constants or numbers is left', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, 'anthropic.service.ts'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(src).not.toMatch(/A_CALL_WAITS|A_BACKGROUND_CALL_WAITS|A_HUNDRED_ACCOUNTS_WAIT|A_WORKBOOK_WAITS|OPENING_A_STREAM_WAITS/);
    /* The one number left is the health probe's own room for the word "ok", which is not a kind of call a person makes. */
    expect(src.replace('maxOutputTokens: 1024, thinkingConfig', '')).not.toMatch(/maxOutputTokens: \d/);
    expect(src).not.toMatch(/\b(8192|32768|65536)\b/);
    expect(src).not.toMatch(/\/\^gemini-2\\\./);
    expect(src).not.toMatch(/gemini\.(location|conversationModel|maxTokens)/);
  });
});
