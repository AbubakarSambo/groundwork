import { theVerdictMadeSafe, checkTheCorrection, CORRECTION_PROMPT, CORRECTION_SCHEMA, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';
import { ConversationService } from '../conversation/conversation.service';
import { AssistantService } from './assistant.service';

/*
 * A CORRECTION THAT CHANGES NOTHING IS NOT TOLD IT CHANGED SOMETHING (the 21 December demo run, F1.10, F4.D5 and F5.D5).
 *
 * Tunde wrote "the ministry's letter is dated 14 October 2026, not 4 January". What Groundwork held already said 14 October; only the day
 * the photo came was 4 January. He read "You're right, Tunde ... I have changed the date ... from 4 January to 14 October 2026". The check now
 * has a verdict for what the record already holds: it writes nothing anywhere, and the reply he reads says what is held, never that he is
 * right or that anything changed.
 */
describe('a correction the record already holds', () => {
  const tunde: WhatTheRecordHolds = {
    promises: [], numbers: [], firstName: 'Tunde',
    lines: [{ id: 'line-1', text: 'The spare parts letter came from the Ministry of Finance.', checkIn: 'Federal requests', on: 'Monday 4 January', proof: true }],
    facts: [{ id: 'ci-1#item-1', says: 'The ministry acknowledged the spare parts application of 14 October 2026.', who: 'Tunde', on: 'Monday 4 January' }],
    items: [{ id: 'item-1', name: 'Sugar refinery spare parts', stage: 'Waiting on the ministry', stages: ['Waiting on the ministry', 'Approved'], checkIn: 'Federal requests' }],
    documents: [{ name: "your photo of the ministry's letter about the spare parts, 4 January", on: 'Monday 4 January at 10:28 in the morning', says: 'Ministry of Finance. 14 October 2026. Re: IDEC for sugar refinery spare parts.' }],
  } as any;
  const HELD = 'Your letter from the Ministry of Finance is dated 14 October 2026, and that is the date I have for it.';
  const everything = { found: HELD, lines: [{ id: 'ci-1#item-1', nowSays: 'x' }], linesOff: ['line-1'], items: [{ id: 'item-1', stage: 'Approved' }] };

  it('the check is told what a correction of something already held is', () => {
    expect((CORRECTION_SCHEMA as any).input_schema.properties.verdict.enum).toContain('already_held');
    expect(CORRECTION_PROMPT).toContain('- already_held: what Groundwork holds already says what they say');
    /* Changed 22 December (BB4, D-02-R22-01): the check no longer writes the reply, so it is told never to say anything changed in what it found;
       the reply is written after the writes (the-reply-to-a-correction.ts). */
    expect(CORRECTION_PROMPT).toContain('Never tell them they are right, as if Groundwork had it wrong.');
    expect(CORRECTION_PROMPT).toContain('never that anything was or will be changed, noted, marked, settled, ended or kept');
  });

  it('already held writes nothing: no line, no item, not even a line kept as unproven', () => {
    const held = theVerdictMadeSafe({ verdict: 'already_held', ...everything }, tunde)!;
    expect(held).toMatchObject({ verdict: 'already_held', found: HELD, lines: [], linesOff: [], items: [], promises: [], settled: [], received: [] });
    /* The same answer called backed would still write, so the verdict is what decides. */
    expect(theVerdictMadeSafe({ verdict: 'backed', ...everything }, tunde)!.lines).toHaveLength(1);
  });

  it('what Tunde reads in Ask is what the record holds, and his record is not touched', async () => {
    const engine = { extract: async () => ({ verdict: 'already_held', ...everything }) };
    const checked = (await checkTheCorrection(engine as any, null as any, "One correction. The ministry's letter about the spare parts is dated 14 October 2026, not 4 January.", tunde))!;
    expect(checked.found).toBe(HELD);
    const touched: string[] = [];
    const svc = Object.create(AssistantService.prototype) as any;
    svc.prisma = new Proxy({}, { get: (_t, table) => new Proxy({}, { get: (_u, op) => async () => { touched.push(`${String(table)}.${String(op)}`); return null; } }) });
    await svc.putTheCorrectionOnRecord(tunde, checked, 'u-tunde');
    expect(touched).toEqual([]);
  });

  it('in a check-in read-back, a correction the record already holds closes it, as a backed one does', async () => {
    const svc = Object.create(ConversationService.prototype) as any;
    svc.prisma = {
      checkIn: { findUnique: async () => ({ closeHeldAt: new Date(), sessionReport: { readBack: [{ id: 'ci-1#item-1', says: 'The letter is dated 14 October 2026.' }] } }), update: async () => { throw new Error('nothing is written'); } },
      conversationTurn: { findFirst: async () => ({ content: 'Is anything wrong?' }) },
    };
    svc.whatTheyMean = async () => ({ kind: 'correction' });
    svc.anthropic = { extract: async () => ({ verdict: 'already_held', found: HELD, lines: [{ id: 'ci-1#item-1', nowSays: 'x' }] }) };
    svc.prompts = null;
    const said = await svc.aCorrectionOfTheReadBack({ id: 'ci-1', participant: { user: { firstName: 'Tunde' } } }, 'turn-1', 'The letter is dated 14 October 2026.');
    expect(said.startsWith('Your record already says this, so I have not changed anything.')).toBe(true);
    expect(said).toContain('[[SESSION_COMPLETE]]');
  });
});
