import { ServiceUnavailableException } from '@nestjs/common';
import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';
import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { SomebodyNewWritesService } from './somebody-new-writes.service';
import { ACheckInACustomerCanRunService } from './a-check-in-a-customer-can-run.service';
import { AN_ANSWER_IS_LATE, THE_ANSWER_IS_LATE } from '../conversation/a-late-answer-is-sent-when-ready';
import { AN_EMAIL_ANSWER_IS_LATE_AFTER_MS } from './a-forward-from-a-team-member.service';

/**
 * A SLOW MODEL NEVER LOSES A MESSAGE, AT ANY DOOR (20-day run, fix round 5, F1: D-18-R4-01, D-03-R4-03).
 *
 * The check-in's one reply entry says THE_ANSWER_IS_LATE when the model was late twice and her words are kept (conversation/
 * a-slow-model-never-loses-a-message.spec.ts). Here, what each door does with it: WhatsApp and the API say it, the email door sends it, and
 * somebody new on WhatsApp has their words kept before the model is asked, read as a person waiting, and answered as soon as it can.
 */
const late = () => new ServiceUnavailableException(THE_ANSWER_IS_LATE);

describe('WhatsApp, in a check-in', () => {
  it('Ruth reads that her answer is late and will come, never that she should send it again', async () => {
    const h = anInboundHarness({ open: [{ id: 'ruth-1', label: 'Masindi vaccine fridges', status: 'IN_PROGRESS' }], thread: { checkInId: 'ruth-1' } });
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'answer', checkInId: 'ruth-1' }));
    h.conversation.sendMessage = jest.fn(async () => { throw late(); });
    await h.service.handle('org-1', h.message('The technician comes on Monday to replace the thermostat.'), 'ours');
    console.log(`WHAT RUTH READS ON WHATSAPP\n${h.said.join('\n')}`);
    expect(h.said.join('\n')).toContain(THE_ANSWER_IS_LATE);
    expect(h.said.join('\n')).not.toMatch(/send it again|try again/i);
  });
});

describe('email, in a check-in', () => {
  it('Ruth is sent that her answer is late and will come, and her mail is kept on her check-in so the answer goes to the same thread', async () => {
    const w = aWorldForMail({
      org: { id: 'org-m', name: 'Mwangaza Health Alliance', slug: 'mwangaza' },
      users: [
        { id: 'u-patrick', organizationId: 'org-m', email: 'patrick@mwangaza.test', firstName: 'Patrick', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
        { id: 'u-ruth', organizationId: 'org-m', email: 'ruth@mwangaza.test', firstName: 'Ruth', deletedAt: null, isEmailVerified: true },
      ],
      checkIns: [{ id: 'g-fridges', label: 'Masindi vaccine fridges', lead: 'u-patrick', on: [{ participantId: 'gp-ruth', email: 'ruth@mwangaza.test', userId: 'u-ruth' }] }],
      sessions: [{ id: 'ruth-1', participantId: 'gp-ruth', sessionNumber: 1, status: 'IN_PROGRESS', availableFrom: null }],
    } as any);
    w.at('2027-01-15T08:14:33Z');
    (w.service as any).conversation.sendMessage = async () => { throw late(); };
    expect(await w.mail('Ruth Namubiru <ruth@mwangaza.test>', { subject: 'Re: Masindi vaccine fridges', text: 'The district cold chain technician is coming on Monday to replace the thermostat.' })).toBe('kept');
    const toRuth = w.sent.filter((x) => x.to === 'ruth@mwangaza.test');
    console.log(`WHAT RUTH READS BY EMAIL\n${toRuth.map((x) => x.text).join('\n---\n')}`);
    expect(toRuth).toHaveLength(1);
    expect(toRuth[0].text).toContain(THE_ANSWER_IS_LATE);
    expect(w.forwards.map((f) => ({ status: f.status, checkInId: f.checkInId }))).toEqual([{ status: 'KEPT', checkInId: 'ruth-1' }]);
  });
});

/* D-01-R7-03 (20-day run, retest 7): Neema's first emailed answer was answered eleven minutes later with nothing before it, because the model was
   slow and never gave up. The late sentence now goes at five minutes (recording 18, F5: a minute was before almost every emailed answer) while the answer is still on its way, once, and the answer follows. */
describe('email, in a check-in, while the answer is slow', () => {
  it('Neema is told at five minutes that her answer is coming, then gets the answer, and the late sentence is never sent twice', async () => {
    const w = aWorldForMail({
      org: { id: 'org-k', name: 'Kodi Labs', slug: 'kodi' },
      users: [
        { id: 'u-kevin', organizationId: 'org-k', email: 'kevin@kodilabs.test', firstName: 'Kevin', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
        { id: 'u-neema', organizationId: 'org-k', email: 'neema@majibora.test', firstName: 'Neema', deletedAt: null, isEmailVerified: true },
      ],
      checkIns: [{ id: 'g-water', label: 'Water dispenser contract', lead: 'u-kevin', on: [{ participantId: 'gp-neema', email: 'neema@majibora.test', userId: 'u-neema' }] }],
      sessions: [{ id: 'neema-1', participantId: 'gp-neema', sessionNumber: 1, status: 'IN_PROGRESS', availableFrom: null }],
    } as any);
    w.at('2027-01-16T00:14:50Z');
    let answer: (v: any) => void = () => undefined;
    (w.service as any).conversation.sendMessage = () => new Promise((resolve) => { answer = resolve; });
    const real = global.setTimeout;
    const timers: (() => void)[] = [];
    (global as any).setTimeout = (fn: () => void, ms: number) => { if (ms === AN_EMAIL_ANSWER_IS_LATE_AFTER_MS) { timers.push(fn); return { unref() {} } as any; } return real(fn, ms); };
    try {
      const kept = w.mail('Neema Wambui <neema@majibora.test>', { subject: 'Re: Water dispenser contract', text: 'We can deliver 40 dispensers by the end of February at KES 3,200 each.' });
      await new Promise((r) => real(r, 50));
      timers.forEach((fn) => fn());
      await new Promise((r) => real(r, 10));
      answer({ reply: 'Thank you. Is the KES 3,200 with delivery or without?' });
      expect(await kept).toBe('kept');
    } finally {
      (global as any).setTimeout = real;
    }
    const toNeema = w.sent.filter((x) => x.to === 'neema@majibora.test').map((x) => x.text);
    console.log(`WHAT NEEMA READS BY EMAIL\n${toNeema.join('\n---\n')}`);
    expect(toNeema).toHaveLength(2);
    expect(toNeema[0]).toContain(THE_ANSWER_IS_LATE);
    expect(toNeema[1]).toContain('Is the KES 3,200 with delivery or without?');
  });
});

/* D-12-R8-03 (20-day run, retest 8): Peter's signed checklists, sent by email with a file, were answered after about eight minutes with nothing
   before them; the late sentence was on the road of words alone. One holding line (the-holding-line.ts) now covers every road. */
describe('email with a file, in a check-in, while the read is slow', () => {
  it('Peter is told at five minutes that the answer is coming, then gets what was read, and nothing after it', async () => {
    const w = aWorldForMail({
      org: { id: 'org-m', name: 'Mavuno Water', slug: 'mavuno' },
      users: [
        { id: 'u-lilian', organizationId: 'org-m', email: 'lilian@mavuno-water.go.test', firstName: 'Lilian', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
        { id: 'u-peter', organizationId: 'org-m', email: 'peter@mavuno-water.go.test', firstName: 'Peter', deletedAt: null, isEmailVerified: true },
      ],
      checkIns: [{ id: 'g-s312', label: 'S3-12 Chemka kiosk handover', lead: 'u-lilian', on: [{ participantId: 'gp-peter', email: 'peter@mavuno-water.go.test', userId: 'u-peter' }] }],
      sessions: [{ id: 'peter-2', participantId: 'gp-peter', sessionNumber: 2, status: 'IN_PROGRESS', availableFrom: null }],
    } as any);
    w.at('2027-01-16T02:00:00Z');
    let read: (v: any) => void = () => undefined;
    (w.service as any).conversation.documentReceived = () => new Promise((resolve) => { read = resolve; });
    const real = global.setTimeout;
    const timers: (() => void)[] = [];
    (global as any).setTimeout = (fn: () => void, ms: number) => { if (ms === AN_EMAIL_ANSWER_IS_LATE_AFTER_MS) { timers.push(fn); return { unref() {} } as any; } return real(fn, ms); };
    try {
      const kept = w.mail('Peter Langat <peter@mavuno-water.go.test>', {
        subject: 'Chemka inspection checklists',
        text: 'Lilian, here are the signed checklists for Chemka 1 and Chemka 3, both passed. Peter',
        attachments: [{ id: 'a1', filename: 'inspection-checklists.txt', content_type: 'text/plain', content: Buffer.from('Chemka 1 passed 12 January 2027. Chemka 3 passed 13 January 2027.').toString('base64') }],
      });
      await new Promise((r) => real(r, 50));
      expect(timers).toHaveLength(1);
      timers.forEach((fn) => fn());
      await new Promise((r) => real(r, 10));
      read({ reply: 'I have your checklist for Chemka 1 and Chemka 3. Both kiosks passed inspection on 12 and 13 January 2027.' });
      expect(await kept).toBe('kept');
    } finally {
      (global as any).setTimeout = real;
    }
    const toPeter = w.sent.filter((x) => x.to === 'peter@mavuno-water.go.test').map((x) => x.text);
    console.log(`WHAT PETER READS BY EMAIL\n${toPeter.join('\n---\n')}`);
    expect(toPeter).toHaveLength(2);
    expect(toPeter[0]).toContain(THE_ANSWER_IS_LATE);
    expect(toPeter[1]).toContain('Both kiosks passed inspection on 12 and 13 January 2027.');
  });
});

/* D-12-R8-03 again (retest 9): the holding line started only once the mail reached its check-in, and Peter's minutes went before that, in
   deciding where each file goes. It starts when the email arrives now. */
describe('email with a file, while deciding where the file goes is slow', () => {
  it('Peter is told at five minutes that the answer is coming, before the file is even placed, and then gets what was read', async () => {
    const w = aWorldForMail({
      org: { id: 'org-m', name: 'Mavuno Water', slug: 'mavuno' },
      users: [
        { id: 'u-lilian', organizationId: 'org-m', email: 'lilian@mavuno-water.go.test', firstName: 'Lilian', role: 'ADMIN', deletedAt: null, isEmailVerified: true },
        { id: 'u-peter', organizationId: 'org-m', email: 'peter@mavuno-water.go.test', firstName: 'Peter', deletedAt: null, isEmailVerified: true },
      ],
      checkIns: [{ id: 'g-s312', label: 'S3-12 Chemka kiosk handover', lead: 'u-lilian', on: [{ participantId: 'gp-peter', email: 'peter@mavuno-water.go.test', userId: 'u-peter' }] }],
      people: [{ id: 'p-peter', organizationId: 'org-m', externalId: 'participant:gp-peter', email: 'peter@mavuno-water.go.test', givenName: 'Peter', familyName: 'Langat', displayName: 'Peter Langat', active: true, linkedUserId: 'u-peter' }],
      sessions: [{ id: 'peter-2', participantId: 'gp-peter', sessionNumber: 2, status: 'IN_PROGRESS', availableFrom: null }],
    } as any);
    w.at('2027-01-16T05:30:00Z');
    let placed: (v: any) => void = () => undefined;
    (w.service as any).assistant.aFileArrived = () => new Promise((resolve) => { placed = resolve; });
    (w.service as any).conversation.documentReceived = async () => ({ reply: 'I have your stamped checklists for Chemka 1 and Chemka 3. Both kiosks passed inspection.' });
    const real = global.setTimeout;
    const timers: (() => void)[] = [];
    (global as any).setTimeout = (fn: () => void, ms: number) => { if (ms === AN_EMAIL_ANSWER_IS_LATE_AFTER_MS) { timers.push(fn); return { unref() {} } as any; } return real(fn, ms); };
    try {
      const kept = w.mail('Peter Langat <peter@mavuno-water.go.test>', {
        subject: 'Stamped Chemka checklists',
        text: 'Lilian, sending the stamped checklists for Chemka 1 and Chemka 3 again in case the first copy did not reach you. Peter',
        attachments: [{ id: 'a1', filename: 'inspection-checklists-stamped.txt', content_type: 'text/plain', content: Buffer.from('Chemka 1 passed 12 January 2027. Chemka 3 passed 13 January 2027. Countersigned by Joseph Kiprono.').toString('base64') }],
      });
      await new Promise((r) => real(r, 50));
      expect(timers).toHaveLength(1);
      timers.forEach((fn) => fn());
      await new Promise((r) => real(r, 10));
      placed({ for: 'check-in' });
      expect(await kept).toBe('kept');
    } finally {
      (global as any).setTimeout = real;
    }
    const toPeter = w.sent.filter((x) => x.to === 'peter@mavuno-water.go.test').map((x) => x.text);
    console.log(`WHAT PETER READS BY EMAIL\n${toPeter.join('\n---\n')}`);
    expect(toPeter).toHaveLength(2);
    expect(toPeter[0]).toContain(THE_ANSWER_IS_LATE);
    expect(toPeter[1]).toContain('Both kiosks passed inspection.');
  });
});

describe('the API, in a check-in', () => {
  it('answers with the same sentence, so the caller can show it', async () => {
    const conversation: any = { sendMessage: jest.fn(async () => { throw late(); }) };
    const door: any = new ACheckInACustomerCanRunService({} as any, conversation, {} as any, {} as any, {} as any, {} as any, {} as any);
    door.actingAs = async () => 'u-ruth';
    const err = await door.say('org-m', 'p-ruth', 'ruth-1', 'The technician comes on Monday.').catch((e: any) => e);
    expect(err.message).toBe(THE_ANSWER_IS_LATE);
    expect(conversation.sendMessage).toHaveBeenCalledWith('ruth-1', 'u-ruth', 'The technician comes on Monday.', { door: 'api' });
  });
});

describe('WhatsApp, from a number nobody has yet', () => {
  function aStranger() {
    const rows: any[] = [];
    const writes: any[][] = [];
    const prisma: any = {
      firstConversation: {
        upsert: async ({ create }: any) => { let r = rows.find((x) => x.address === create.address); if (!r) rows.push((r = { id: 'fc1', ...create, turns: [] })); return r; },
        update: async ({ where, data }: any) => { const r = rows.find((x) => x.id === where.id)!; r.turns = data.turns; writes.push(data.turns); return r; },
        findMany: async () => [],
        findUnique: async () => null,
      },
      user: { findUnique: async () => null },
    };
    const emitted: any[] = [];
    const sent: string[] = [];
    let turnsWhenTheModelWasAsked: any[] | null = null;
    const anthropic: any = { extract: jest.fn(async () => { turnsWhenTheModelWasAsked = rows[0]?.turns ?? null; throw new Error('Gemini extract() timed out after 90s'); }) };
    const events: any = { emit: (name: string, payload: any) => emitted.push({ name, payload }) };
    const whatsapp: any = { sendMessage: async (_to: string, text: string) => { sent.push(text); return { sent: true }; } };
    const service = new SomebodyNewWritesService(prisma, anthropic, events, whatsapp, {} as any);
    return { service, rows, emitted, sent, anthropic, theTurns: () => turnsWhenTheModelWasAsked };
  }

  it('Kwame\'s words are kept before the model is asked, read as a person waiting, and answered as soon as the model can', async () => {
    const k = aStranger();
    const said = 'Good evening, my manager Zuri said I should message here about my hours. I\'m Kwame from Outside Firm.';
    expect(await k.service.onWhatsApp('+233244990418', said, null)).toBeNull();
    /* Kept before anything was asked, so nothing is lost while the model is slow. */
    expect(k.theTurns()).toEqual([expect.objectContaining({ role: 'user', content: said })]);
    /* Read in the lane where a person waits, with its one second try, never behind report work. */
    expect(k.anthropic.extract.mock.calls[0][3]).toEqual({ anAnswer: true });
    /* Still kept, and the answer is asked for as soon as the model can. */
    expect(k.rows[0].turns).toEqual([expect.objectContaining({ role: 'user', content: said })]);
    expect(k.emitted).toEqual([{ name: AN_ANSWER_IS_LATE, payload: { channel: 'whatsapp', address: '+233244990418' } }]);
    /* Nothing is bounced back to him: no "write again". */
    expect(k.sent.join('\n')).not.toMatch(/write again|send it again|try again/i);
  });
});
