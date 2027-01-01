import { AnthropicService } from './anthropic.service';
import { aReportWaitsForThis, asItIsWaitedFor, TheTwoLanes } from './a-person-never-waits-behind-a-report';
import { WhatsAppForAnOrganisationService } from '../public-api/whatsapp-for-an-organisation.service';
import { draftThePublicHolidays } from '../assistant/a-leave-policy-set-up-by-talking';
import { whatTheySayAgainstTheLead, THE_TIMES_IT_IS_ASKED } from './what-they-say-against-the-lead';

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({ models: {} })),
  ThinkingLevel: { LOW: 'LOW', MEDIUM: 'MEDIUM', HIGH: 'HIGH' },
  Type: {},
}));

/**
 * A PERSON NEVER WAITS BEHIND A REPORT (channels month, run 14, R14-12). Halima's correction timed out at 90 seconds while report
 * sections held the model. Here a model that answers only when told to: report sections pile up, and the check of her correction
 * still goes to the model at once and comes back, while the reports wait their turn.
 */
describe('a call a person waits on never queues behind report work', () => {
  function aModelThatWaits() {
    const asked: { tool: string; answer: () => void }[] = [];
    const client = {
      models: {
        generateContent: (req: any) => new Promise((resolve) => {
          const tool = req.config?.toolConfig?.functionCallingConfig?.allowedFunctionNames?.[0] ?? 'reply';
          asked.push({ tool, answer: () => resolve({ candidates: [{ content: { parts: [{ functionCall: { name: tool, args: { ok: 'yes' } } }] } }] }) });
        }),
      },
    };
    return { client, asked };
  }
  const tool = (name: string) => ({ name, description: name, input_schema: { type: 'object', properties: { ok: { type: 'string' } }, required: ['ok'] } });
  const aTick = () => new Promise((r) => setImmediate(r));

  it("Halima's correction is asked at once while six report sections are being written", async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const { client, asked } = aModelThatWaits();
    (svc as any).client = client;

    const sections = Array.from({ length: 6 }, () => svc.extract('write a section', [{ role: 'user', content: 'readings' }], tool('a_section_from_the_readings'), { long: true }));
    await aTick();
    /* At most three report calls go to the model at once. */
    expect(asked.map((a) => a.tool)).toEqual(['a_section_from_the_readings', 'a_section_from_the_readings', 'a_section_from_the_readings']);

    const correction = svc.extract('check the correction', [{ role: 'user', content: 'January closed at 15.92 million, not 16.4' }], tool('the_correction_checked'), { anAnswer: true });
    await aTick();
    /* Her check goes to the model at once, ahead of the three sections still waiting. */
    expect(asked.map((a) => a.tool)).toContain('the_correction_checked');
    asked.find((a) => a.tool === 'the_correction_checked')!.answer();
    await expect(correction).resolves.toEqual({ ok: 'yes' });

    /* While she waited no new section started; once she has her answer the reports carry on, a turn at a time. */
    expect(asked.filter((a) => a.tool === 'a_section_from_the_readings')).toHaveLength(3);
    for (let i = 0; i < 6; i++) {
      asked.filter((a) => a.tool === 'a_section_from_the_readings')[i].answer();
      await aTick(); await aTick();
    }
    await expect(Promise.all(sections)).resolves.toHaveLength(6);
  });

  /* 1 January 2027: a check-in's first question was ready in two seconds, and waited four minutes for the few words said before it. */
  it.each([
    ['the words that answer a first "Hi" on WhatsApp', 'courtesy', (svc: AnthropicService) => Object.assign(Object.create(WhatsAppForAnOrganisationService.prototype), { anthropic: svc }).withTheCourtesyOfAFirstMessage('Hi', 'What is open?')],
    ['the public holidays drafted while an admin sets up leave', 'the_holidays', (svc: AnthropicService) => draftThePublicHolidays(svc, null, 'Kenya', 2027)],
  ])('%s go to the model at once while reports are being written', async (_what, name, ask) => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const { client, asked } = aModelThatWaits();
    (svc as any).client = client;
    const reports = Array.from({ length: 6 }, () => svc.extract('write a section', [{ role: 'user', content: 'readings' }], tool('a_section_from_the_readings'), { long: true }));
    await aTick();
    const waited = ask(svc);
    await aTick();
    const sentAtOnce = asked.map((a) => a.tool);
    /* Everything is answered before the check, so nothing is left running behind it. */
    for (let i = 0; i < 7; i++) { asked[i]?.answer(); await aTick(); await aTick(); }
    await Promise.all([...reports, waited]);
    expect(sentAtOnce).toContain(name);
  });
});

describe('the two lanes', () => {
  it('lets one background call run while somebody waits, and three when nobody does', async () => {
    const lanes = new TheTwoLanes(3, 1);
    const gates: (() => void)[] = [];
    const work = () => new Promise<void>((r) => gates.push(r));
    const done = lanes.aPersonStartsWaiting();
    const bg = [lanes.inTheBackground(work), lanes.inTheBackground(work), lanes.inTheBackground(work)];
    await new Promise((r) => setImmediate(r));
    expect(lanes.now).toEqual({ peopleWaiting: 1, background: 1, queued: 2 });
    done();
    done();
    await new Promise((r) => setImmediate(r));
    expect(lanes.now).toEqual({ peopleWaiting: 0, background: 3, queued: 0 });
    gates.forEach((g) => g());
    await Promise.all(bg);
    expect(lanes.now).toEqual({ peopleWaiting: 0, background: 0, queued: 0 });
  });

  /* The report's calls came in one at a time behind five to ten pattern reads for each person, so reports took minutes longer (27 December 2026). */
  it('a report section goes ahead of the pattern reads already waiting, and they still run once it is in', async () => {
    const lanes = new TheTwoLanes(1, 1);
    const ran: string[] = [];
    const work = (name: string) => async () => { ran.push(name); };
    await Promise.all([
      lanes.inTheBackground(work('pattern 1'), true),
      lanes.inTheBackground(work('pattern 2'), true),
      lanes.inTheBackground(work('pattern 3'), true),
      lanes.inTheBackground(work('report 1')),
      lanes.inTheBackground(work('report 2')),
    ]);
    expect(ran).toEqual(['pattern 1', 'report 1', 'report 2', 'pattern 2', 'pattern 3']);
    expect(lanes.now).toEqual({ peopleWaiting: 0, background: 0, queued: 0 });
  });

  /* Six reads no report needs were ahead of each of a report's calls, so three check-ins had no report after five minutes (29 December 2026). */
  it('every step a report waits for goes ahead of the other background work, a step reached later included, and never ahead of a person', async () => {
    const lanes = new TheTwoLanes(1, 1);
    const ran: string[] = [];
    const work = (name: string) => async () => { ran.push(name); await new Promise((r) => setImmediate(r)); };
    const done = lanes.aPersonStartsWaiting();
    const others = ['their summary', 'the risks', 'the patterns'].map((n) => lanes.inTheBackground(work(n), n === 'the patterns'));
    const report = aReportWaitsForThis(async () => {
      await lanes.inTheBackground(work('the promises'));
      await lanes.inTheBackground(work('the draft'));
    });
    const reply = lanes.aPersonWaits(work('a reply'));
    await Promise.all([reply, report, ...others]);
    done();
    /* One was already running. The reply never queued, and the promises went ahead of the two that were waiting before them. */
    expect(ran.indexOf('a reply')).toBeLessThan(2);
    expect(ran.filter((n) => n !== 'a reply' && n !== 'the draft')).toEqual(['their summary', 'the promises', 'the risks', 'the patterns']);
    expect(ran.indexOf('the draft')).toBeLessThan(ran.indexOf('the patterns'));
    expect(lanes.now).toEqual({ peopleWaiting: 0, background: 0, queued: 0 });
  });

  it('work a report starts to wait for while it is queued goes first from then on', async () => {
    const lanes = new TheTwoLanes(1, 1);
    const ran: string[] = [];
    const work = (name: string) => async () => { ran.push(name); await new Promise((r) => setImmediate(r)); };
    const how = { aReportWaits: false };
    const all = [lanes.inTheBackground(work('running')), lanes.inTheBackground(work('the risks')), asItIsWaitedFor(how, () => lanes.inTheBackground(work('the rewrite')))];
    how.aReportWaits = true;
    await Promise.all(all);
    expect(ran).toEqual(['running', 'the rewrite', 'the risks']);
  });

  /* Reads of the record, minutes each, held reports to one call at a time for 434 of the 524 seconds of a run (29 December 2026). */
  it('while the record is read a report keeps all its room and other work keeps one; while a person waits both keep one', async () => {
    const letIn = async (beside: (l: TheTwoLanes, w: () => Promise<void>) => Promise<void>, forAReport: boolean) => {
      const lanes = new TheTwoLanes(3, 1);
      const gates: (() => void)[] = [];
      const work = () => new Promise<void>((r) => gates.push(r));
      const all = [beside(lanes, work)];
      const three = async () => { for (let i = 0; i < 3; i++) all.push(lanes.inTheBackground(work)); };
      await (forAReport ? aReportWaitsForThis(three) : three());
      await new Promise((r) => setImmediate(r));
      const { background } = lanes.now;
      while (gates.length) { gates.shift()!(); await new Promise((r) => setImmediate(r)); }
      await Promise.all(all);
      return background;
    };
    expect(await letIn((l, w) => l.theRecordIsRead(w), true)).toBe(3);
    expect(await letIn((l, w) => l.theRecordIsRead(w), false)).toBe(1);
    expect(await letIn((l, w) => l.aPersonWaits(w), true)).toBe(1);
    expect(await letIn((l, w) => l.aPersonWaits(w), false)).toBe(1);
  });
});

/*
 * THE READ THAT WRITES THE RECORD IS ONE SOMEBODY WAITS ON (the 21 December demo run, F5.E5, F5.E6, F5.E7). It went to the front of the
 * background queue (fix round 2, C1) and still waited for a slot held by a pattern read, while Hajiya Fatima's answer waited five minutes
 * for it. It now goes to the model at once, whatever is running or queued, and holds the reports to one at a time while it runs.
 */
describe('the read that writes the record never queues behind report work', () => {
  function aModelThatWaits() {
    const asked: { tool: string; answer: () => void }[] = [];
    const client = {
      models: {
        generateContent: (req: any) => new Promise((resolve) => {
          const tool = req.config?.toolConfig?.functionCallingConfig?.allowedFunctionNames?.[0] ?? 'reply';
          asked.push({ tool, answer: () => resolve({ candidates: [{ content: { parts: [{ functionCall: { name: tool, args: { ok: 'yes' } } }] } }] }) });
        }),
      },
    };
    return { client, asked };
  }
  const tool = (name: string) => ({ name, description: name, input_schema: { type: 'object', properties: { ok: { type: 'string' } }, required: ['ok'] } });
  const aTick = () => new Promise((r) => setImmediate(r));
  /* Every call a test starts is answered before it ends (29 December 2026). One left waiting reached its 180 second limit after its own test
     was over, and its error failed whichever test was running then (the visitors' addresses, on pull request 533). */
  const answerThemAll = async (asked: { answer: () => void }[]) => {
    for (let i = 0; i < asked.length; i++) { asked[i].answer(); await aTick(); await aTick(); }
  };

  it('the read of Tunde\'s emails starts at once while eight pattern reads hold every slot, and the reports wait for it', async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const { client, asked } = aModelThatWaits();
    (svc as any).client = client;

    const patterns = Array.from({ length: 8 }, () => svc.extract('read the patterns', [{ role: 'user', content: 'items' }], tool('emit_pattern_signals')));
    await aTick();
    expect(asked.filter((a) => a.tool === 'emit_pattern_signals')).toHaveLength(3);

    const read = svc.extract('read what was said', [{ role: 'user', content: 'Done. The ministry has replied on the packaging machinery.' }], tool('emit_the_assessment'), { patient: true, theRecord: true });
    await aTick();
    expect(asked.map((a) => a.tool)).toContain('emit_the_assessment');

    /* While it runs, a pattern read that finishes lets no new one in beyond the one slot. */
    asked.filter((a) => a.tool === 'emit_pattern_signals').slice(0, 3).forEach((a) => a.answer());
    await aTick(); await aTick();
    expect(asked.filter((a) => a.tool === 'emit_pattern_signals')).toHaveLength(4);

    asked.find((a) => a.tool === 'emit_the_assessment')!.answer();
    await expect(read).resolves.toEqual({ ok: 'yes' });
    for (let i = 0; i < 8; i++) {
      asked.filter((a) => a.tool === 'emit_pattern_signals')[i]?.answer();
      await aTick(); await aTick();
    }
    await expect(Promise.all(patterns)).resolves.toHaveLength(8);
  });

  /* The assessment waits for it, and the report for the assessment. */
  it('what is said against the lead is asked at once, all three times, while pattern reads hold every slot', async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const { client, asked } = aModelThatWaits();
    (svc as any).client = client;
    const patterns = Array.from({ length: 8 }, () => svc.extract('read the patterns', [{ role: 'user', content: 'items' }], tool('emit_pattern_signals'), { nothingWaitsForIt: true }));
    await aTick();
    const against = whatTheySayAgainstTheLead((i, m, schema, o) => svc.extract<any>(i, m, schema, o), {
      lead: 'Fatima Bello', turns: [{ role: 'person', content: 'Fatima never answers me.', n: 1 }], said: new Map([[1, 'Fatima never answers me.']]),
    });
    await aTick();
    expect(asked.filter((a) => a.tool === 'record_what_is_said_against_the_lead')).toHaveLength(THE_TIMES_IT_IS_ASKED);
    await answerThemAll(asked);
    await Promise.all([against, ...patterns]);
  });

  /* Fix round 25, cause F (D-01-R25-02): Grace's first answer by email waited 21 minutes for the read of what a complete answer holds,
     which queued behind pattern reads of seventeen minutes each. A read a reply waits for starts at once. */
  it("the read of the brief Grace's first answer waits for starts at once while pattern reads hold every slot", async () => {
    const svc = new AnthropicService({ get: () => undefined } as any);
    const { client, asked } = aModelThatWaits();
    (svc as any).client = client;
    const patterns = Array.from({ length: 8 }, () => svc.extract('read the patterns', [{ role: 'user', content: 'items' }], tool('emit_pattern_signals')));
    await aTick();
    const frame = svc.extract('read the frame', [{ role: 'user', content: 'Toner quote' }], tool('what_a_complete_answer_holds'), { aPersonWaits: true });
    await aTick();
    expect(asked.map((a) => a.tool)).toContain('what_a_complete_answer_holds');
    asked.find((a) => a.tool === 'what_a_complete_answer_holds')!.answer();
    await expect(frame).resolves.toEqual({ ok: 'yes' });
    await answerThemAll(asked);
    await expect(Promise.all(patterns)).resolves.toHaveLength(8);
  });

  it('the conversation asks for the brief\'s frame and subjects as reads a person waits for', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, 'conversation.service.ts'), 'utf8');
    for (const schema of ['READ_THE_FRAME_SCHEMA as any,\n      { aPersonWaits: true }', 'READ_THE_BRIEF_SCHEMA as any,\n      { aPersonWaits: true }']) expect(src).toContain(schema);
    expect(src.match(/\{ aPersonWaits: true \}/g)).toHaveLength(3);
  });
});
