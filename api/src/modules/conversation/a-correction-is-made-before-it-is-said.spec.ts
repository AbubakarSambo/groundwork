import { aCheckIn } from './__fixtures__/a-check-in-with-a-stand-in-model';
import { withTheReadingOf } from '../assistant/the-reading-of-this-message';
import { theFactsIn } from './the-facts-on-record';
import { A_NEW_FACT_IS_TAKEN_AS_GIVEN } from '../assistant/the-reply-to-a-correction';
import { RISK_KEPT } from '../board/the-risk-writer';

/**
 * WHAT A REPLY SAYS WAS CHANGED HAS BEEN CHANGED (31 December 2026). In an open check-in Halima wrote "forget the 4.2m, i made it up" and read "I have
 * taken the 4.2 million off Batch 8". Nothing had: the record was written from the next read of the conversation, 86 seconds later. Her
 * next message, "so what do you have from me today?", was answered from the record, which still had 4,200,000 at stake. Yusuf's day off, put right
 * by email, was "changed" the same way, with nothing on record to change. Read here with both messages, through the real sendMessage.
 */
const PAID = 'Batch 7 don pay. 4.2 million. No wait e never pay o, na Batch 8 dem pay';
const FORGET = 'forget the 4.2m, i made it up';
const NOW_SAYS = 'Batch 7 has not been paid, and no payment is known for Batch 8.';
const SAID_ON = new Date('2026-12-31T15:34:19.027Z');
const OTHER_ON = '2026-12-31T15:35:45.283Z';

function halimas(message: string, o: { onRecord?: boolean } = {}) {
  const it = aCheckIn(['Where does Batch 8 stand right now?', 'Where does Batch 8 stand right now?', 'Where does Batch 8 stand right now?']);
  const prisma: any = (it.service as any).prisma;
  const order: string[] = [];
  const row: any = {
    sessionReport: o.onRecord === false ? null : {
      kind: 'assessment', version: 1,
      about: { checkInId: 'ci1', groundId: 'g1', participantId: 'p1', who: 'Halima', isTheLead: false, sessionNumber: 1, endedAt: SAID_ON.toISOString() },
      messages: [{ n: 1, turnId: 'b1', where: 'check-in', at: null }],
      areas: [{ id: 'r1.areas.0', words: PAID, from: [1], saidIn: [1], item: 'Batch 8 was paid 4.2 million.', saidBack: 'You said Batch 7 has not been paid and Batch 8 was paid 4.2 million.', saidWordForWord: true }],
    },
  };
  const entries: any[] = o.onRecord === false ? [] : [{ id: 'e1', checkInId: 'ci1', participantId: 'p1', text: PAID, type: 'PROGRESS', createdAt: SAID_ON, replacedAt: null, disputedAt: null }];
  const from = (entryId: string, on: string, value: string) => ({ value, from: { by: 'p1', on, kind: 'a line', entryId, documentId: null } });
  const batch8: any = {
    id: 'w8', name: 'Batch 8', stage: 'Done',
    fields: {
      'Amount at stake': '4,200,000', 'What is asked': 'An officer is asking for 200,000.', 'Business unit': 'Kanem Cement',
      _from: { 'Amount at stake': [from('e1', SAID_ON.toISOString(), '4,200,000')], 'What is asked': [from('e2', OTHER_ON, 'An officer is asking for 200,000.')] },
      _stages: [{ by: 'check-in', on: SAID_ON.toISOString(), from: 'e1', stage: 'Done' }],
      [RISK_KEPT]: { key: 'k', actBy: '2026-12-31', inShort: 'Batch 8 could lose 4,200,000.' },
    },
  };
  const findCheckIn = prisma.checkIn.findUnique;
  prisma.checkIn.findUnique = jest.fn(async (q: any) => (q?.select?.sessionReport ? { ...((await findCheckIn?.(q)) ?? {}), ...row } : findCheckIn(q)));
  const updateCheckIn = prisma.checkIn.update;
  prisma.checkIn.update = jest.fn(async (q: any) => { if (q?.data?.sessionReport) Object.assign(row, { sessionReport: q.data.sessionReport }); return updateCheckIn?.(q); });
  prisma.recordEntry = {
    ...(prisma.recordEntry ?? {}),
    findMany: jest.fn(async (q: any) => entries.filter((e) => (!q?.where?.id?.in || q.where.id.in.includes(e.id)) && (q?.where?.replacedAt !== null || !e.replacedAt)).map((e) => ({ ...e, checkIn: { groundId: 'g1' } }))),
    update: jest.fn(async ({ where, data }: any) => { order.push('the line'); Object.assign(entries.find((e) => e.id === where.id), data); }),
    create: jest.fn(async ({ data }: any) => { const e = { id: `e${entries.length + 10}`, replacedAt: null, disputedAt: null, ...data }; entries.push(e); return e; }),
  };
  prisma.workItem = { ...(prisma.workItem ?? {}), findMany: jest.fn(async () => [structuredClone(batch8)]), update: jest.fn(async ({ data }: any) => { order.push('the item'); Object.assign(batch8, data); }) };
  prisma.conversationTurn.findMany = jest.fn(async (a: any) => [
    { id: 'a1', role: 'AI', content: 'What happened with the batches?' }, { id: 'b1', role: 'PERSON', content: PAID },
    { id: 'a2', role: 'AI', content: 'What is your next step on the Batch 2 test report?' }, { id: 'b2', role: 'PERSON', content: message },
  ].map((t, i) => ({ ...t, createdAt: new Date(Date.now() - (4 - i) * 60_000) })).filter((t) => !a?.where?.role || t.role === a.where.role));
  const anthropic: any = (it.service as any).anthropic;
  const respond = anthropic.respond;
  anthropic.respond = jest.fn(async (...a: any[]) => { order.push('the reply'); return respond(...a); });
  anthropic.extract = jest.fn(async (_p: string, _h: any[], tool: any) => (tool.name === 'the_correction_checked'
    ? { verdict: 'backed', found: 'You said Batch 8 was paid 4.2 million.', lines: [{ id: 'ci1#r1.areas.0', nowSays: NOW_SAYS, kind: 'PROGRESS' }] }
    : { kind: 'correction' }));
  (it.service as any).prompts.getActive = jest.fn(async () => null);
  const send = () => it.service.sendMessage('ci1', 'user-1', message) as Promise<any>;
  const checks = () => anthropic.extract.mock.calls.filter((c: any[]) => c[2].name === 'the_correction_checked').length;
  return { ...it, send, onWhatsApp: (kind = 'correction') => withTheReadingOf(message, { is: 'answer', checkInId: 'ci1', stops: false, means: { kind } } as any, send), row, entries, batch8, order, checks };
}

describe('"forget the 4.2m, i made it up"', () => {
  it('on WhatsApp, the line and the item are changed first, and the reply is told exactly that, in one draft', async () => {
    const h = halimas(FORGET);
    await h.onWhatsApp();
    expect(h.order.slice(0, 3)).toEqual(['the line', 'the item', 'the reply']);
    expect(h.systems[0]).toContain('THE RECORD HAS BEEN CHANGED FOR IT ALREADY');
    expect(h.systems[0]).toContain('"4,200,000" is taken off "Batch 8"');
    expect(h.systems[0]).toContain('"Batch 8" is no longer kept as "Done".');
  });

  it('so what "so what do you have from me today?" is answered from holds no 4.2 million: the line, the item, its risk and the assessment', async () => {
    const h = halimas(FORGET);
    await h.onWhatsApp();
    expect(h.entries.filter((e) => !e.replacedAt).map((e) => e.text)).toEqual([NOW_SAYS]);
    expect(h.batch8.fields['Amount at stake']).toBeUndefined();
    expect(JSON.stringify(h.batch8)).not.toMatch(/4,200,000|4\.2/);
    expect(h.batch8.stage).toBeNull();
    /* What another line gave, and a detail kept with no source, stay. */
    expect(h.batch8.fields).toMatchObject({ 'What is asked': 'An officer is asking for 200,000.', 'Business unit': 'Kanem Cement' });
    expect(theFactsIn(h.row.sessionReport, { kind: 'the person', participantId: 'p1' }).map((f) => f.words)).toEqual([FORGET, NOW_SAYS]);
  });

  it('in the app, where no door read it, the reply that is sent is the one written after the change', async () => {
    const h = halimas(FORGET);
    await h.send();
    expect(h.order.indexOf('the item')).toBeLessThan(h.order.lastIndexOf('the reply'));
    expect(h.systems[h.systems.length - 1]).toContain('"4,200,000" is taken off "Batch 8"');
  });

  it('an ordinary answer is checked for nothing and changes nothing', async () => {
    const h = halimas('The Batch 2 report is with the lab.');
    await h.onWhatsApp('update');
    expect(h.checks()).toBe(0);
    expect(h.batch8.fields['Amount at stake']).toBe('4,200,000');
    expect(h.systems[0]).not.toMatch(/PUT SOMETHING RIGHT|PUTTING SOMETHING RIGHT/);
  });
});

describe('"I said I\'m going to be off TUESDAY 12 january. fix it", with nothing on record yet', () => {
  it('the reply is told that nothing has been changed, so it cannot say a day was', async () => {
    const h = halimas("I never said friday. I said I'm going to be off TUESDAY 12 january. fix it", { onRecord: false });
    await h.onWhatsApp();
    expect(h.checks()).toBe(0);
    expect(h.systems[0]).toContain('NOTHING ON THE RECORD HAS BEEN CHANGED FOR IT');
    expect(h.systems[0]).toContain('Never say that you have changed, corrected, moved, taken off or added anything');
    /* And what may truthfully be said: his fact, whose decision it is, and the offer the product keeps. Never "which line do you mean". */
    expect(h.systems[0]).toContain(A_NEW_FACT_IS_TAKEN_AS_GIVEN);
  });
});
