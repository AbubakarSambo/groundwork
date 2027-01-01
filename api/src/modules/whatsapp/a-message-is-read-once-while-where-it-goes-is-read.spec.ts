import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { WhatsAppController } from './whatsapp.controller';
import { AssistantService } from '../assistant/assistant.service';

/**
 * WHERE A MESSAGE GOES AND WHAT IT IS, READ AT THE SAME TIME (31 December 2026; assistant/a-reading-started-ahead.ts). Halima waited for one
 * reading and then the other before a word of her reply was written, about eight seconds longer than she needed to. The door, Ask's own
 * readings and the controller here are the real ones; only the model is stood in, so what is counted is what it is asked, and when.
 */
const FROM = '2348012345678';
const NEWS = 'The ministry has confirmed the meeting for 21 January.';
const TWO = [{ id: 'ci-a', label: 'Port clearance' }, { id: 'ci-b', label: 'New starter' }];

function aDoor(where: any, open: any[] = TWO) {
  const h = anInboundHarness({ open, organisationName: 'Kestrel' });
  const asked: { tool: string; what: string }[] = [];
  const going: string[] = [];
  let atOnce = 0;
  const engine: any = {
    extract: jest.fn(async (_p: string, turns: any[], tool: any) => {
      asked.push({ tool: tool.name, what: turns[0].content });
      going.push(tool.name);
      if (going.includes('what_the_message_means') && going.includes('what_the_message_is')) atOnce++;
      await new Promise((r) => setTimeout(r, 40));
      going.splice(going.indexOf(tool.name), 1);
      return tool.name === 'what_the_message_means' ? where : { is: 'answer', check_in: 1, language: 'sw' };
    }),
  };
  const real: any = Object.create(AssistantService.prototype);
  Object.assign(real, { prisma: h.prisma, engine, prompts: { getActive: async () => null }, logger: { log: jest.fn(), warn: jest.fn() } });
  for (const m of ['whatTheMessageIs', 'whatItMeans', 'readAhead']) h.assistant[m] = jest.fn((...a: any[]) => real[m](...a));
  const count = (tool: string) => asked.filter((a) => a.tool === tool).length;
  /* Everything written on the person or on what waits for them, by the reading. */
  const languageWrites = () => h.prisma.person.update.mock.calls.filter((c: any[]) => 'language' in (c[0]?.data ?? {}));
  return { h, asked, count, atOnce: () => atOnce, languageWrites };
}
const settled = () => new Promise((r) => setTimeout(r, 150));

describe('two check-ins open in one organisation', () => {
  it('both are read at once, and what it is is read once and used', async () => {
    const d = aDoor({ means: 'the_check_in' });
    await d.h.service.handle('org-1', d.h.message(NEWS), 'ours');
    await settled();
    expect(d.atOnce()).toBeGreaterThan(0);
    expect(d.count('what_the_message_is')).toBe(1);
    expect(d.h.conversation.sendMessage).toHaveBeenCalledWith('ci-a', 'u-1', NEWS, expect.anything());
  });

  it('when they are moving to another, the early reading is never used: nothing is written by it, and nothing more is asked or said', async () => {
    const d = aDoor({ means: 'switch_check_in', checkInId: 'ci-b' });
    await d.h.service.handle('org-1', d.h.message('the new starter one please'), 'ours');
    await settled();
    expect(d.count('what_the_message_is')).toBe(1);
    expect(d.h.assistant.whatTheMessageIs).not.toHaveBeenCalled();
    expect(d.languageWrites()).toEqual([]);
    expect(d.h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(d.h.said).toHaveLength(1);
  });
});

describe('one check-in open in each of two organisations', () => {
  const twoPlaces = (where: any) => {
    const d = aDoor(where, [TWO[0]]);
    const orgs = [{ id: 'org-1', name: 'Kestrel' }, { id: 'org-2', name: 'Baridi' }];
    let pick: any = { phone: FROM, organizationId: 'org-1', pickPendingAt: null, heldMessage: null };
    const db: any = { ...d.h.prisma, whatsAppOrganisationPick: { findUnique: async () => pick, update: async (q: any) => (pick = { ...pick, ...q.data }), upsert: async (q: any) => (pick = { ...pick, ...q.update }) } };
    Object.assign(d.h.whatsapp, { isEnabled: async () => true, verifySignature: async () => undefined, whichOrganisations: async () => orgs });
    const handled = jest.spyOn(d.h.service, 'handle');
    const c = new WhatsAppController({ get: () => undefined } as any, db, d.h.whatsapp, d.h.service);
    const write = async (body: string) => { await c.receive({ rawBody: Buffer.from('{}'), headers: {}, body: d.h.message(body) } as any); await settled(); await settled(); };
    return { ...d, write, handled };
  };

  it('what it is is read beside which organisation it is for, and that one reading is the one used', async () => {
    const d = twoPlaces({ means: 'the_check_in' });
    await d.write(NEWS);
    expect(d.atOnce()).toBeGreaterThan(0);
    expect(d.count('what_the_message_is')).toBe(1);
    expect(d.h.conversation.sendMessage).toHaveBeenCalledWith('ci-a', 'u-1', NEWS, expect.anything());
  });

  it('news that looks like the other organisation\'s is asked about as before, and nothing was written here', async () => {
    const d = twoPlaces({ means: 'switch_organisation', organisationId: 'org-2', saysMore: true });
    await d.write(NEWS);
    expect(d.handled).not.toHaveBeenCalled();
    expect(d.h.assistant.whatTheMessageIs).not.toHaveBeenCalled();
    expect(d.languageWrites()).toEqual([]);
    expect(d.h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(d.h.said).toHaveLength(1);
    expect(d.h.said[0]).toMatch(/looks like it is for Baridi/);
  });
});
