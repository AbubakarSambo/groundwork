import * as fs from 'fs';
import * as path from 'path';
import { theOutboxKey, mayItGo } from './the-one-outbox';

/**
 * THE SAME MESSAGE NEVER GOES TWICE (fix plan, pattern 6; quarter test). The whole pattern: two paths, two timers or two copies of the
 * server each decide to send the same thing. These tests hold one key per message and that both senders claim it before sending.
 */
function anOutbox() {
  const keys = new Set<string>();
  /* Updated 15 December 2026 (group C eighth review): the claim is one insert that skips a key already held, as the database does it. */
  return { outboxClaim: { createMany: async ({ data }: any) => { const k = data[0].key; if (keys.has(k)) return { count: 0 }; keys.add(k); return { count: 1 }; } } };
}
const AT = new Date('2026-11-20T08:54:00Z');

describe('one key per message', () => {
  it('"your check-in is open" for the same check-in goes once a day, even four minutes apart', async () => {
    const db = anOutbox();
    const open = (at: Date) => theOutboxKey({ channel: 'whatsapp', to: '+254722000002', kind: 'checkin-open', about: 'ci-1', text: 'Hi Brian, your check-in is open.', at });
    expect(await mayItGo(db, open(AT))).toBe(true);
    expect(await mayItGo(db, open(new Date(AT.getTime() + 4 * 60_000)))).toBe(false);
  });

  it('one apology in half an hour, however many messages come in while the model is out', async () => {
    const db = anOutbox();
    const sorry = 'The conversation could not be reached just now, so this session cannot continue this minute.';
    const go = await Promise.all([0, 9, 18].map((s) => mayItGo(db, theOutboxKey({ channel: 'whatsapp', to: '+254722000002', text: sorry, at: new Date(AT.getTime() + s * 1000) }))));
    expect(go).toEqual([true, false, false]);
  });

  /* Changed 14 December 2026 (20-day run, D-049): a second check-in's invitation the same day was held back, so Kevin never got Mercy's
     "Launch campaign photos" while Mercy was told he had been invited. Each check-in's invitation goes; the same one twice is still one. */
  it('an invitation goes to a person once a day for each check-in, and every check-in\'s invitation goes', async () => {
    const db = anOutbox();
    const invite = (about: string, kind = 'sendParticipantInvite') => theOutboxKey({ channel: 'email', to: 'kevin@kodilabs.test', kind, about, text: 'Mercy would like your take', at: AT });
    expect(await mayItGo(db, invite('g-app-release'))).toBe(true);
    expect(await mayItGo(db, invite('g-launch-photos'))).toBe(true);
    /* The same check-in's invitation again that day, by either path, is the same mail. */
    expect(await mayItGo(db, invite('g-launch-photos'))).toBe(false);
    expect(await mayItGo(db, invite('g-launch-photos', 'PARTICIPANT_INVITE'))).toBe(false);
  });

  it('being added to the organisation is not an invitation to a check-in, so Olu gets both on the same evening (bug 17)', async () => {
    const db = anOutbox();
    const key = (kind: string, about: string | null) => theOutboxKey({ channel: 'email', to: 'olu@partnerco.test', kind, about, text: 'x', at: AT });
    /* As the mail door keys them: the sender's name is the kind. */
    expect(await mayItGo(db, key('sendUserInvite', null))).toBe(true);
    expect(await mayItGo(db, key('sendParticipantInvite', 'g-sales'))).toBe(true);
    /* Changed 14 December 2026 (D-049): a second check-in's invitation the same day goes too. */
    expect(await mayItGo(db, key('sendParticipantInvite', 'g-ward'))).toBe(true);
    /* And a notice to a lead about an invitation is its own mail. */
    expect(await mayItGo(db, theOutboxKey({ channel: 'email', to: 'olu@partnerco.test', kind: 'sendInviteBounced', about: 'p-1', text: 'y', at: AT }))).toBe(true);
  });

  it('a reply to what somebody wrote is never held, unless the very same words go twice in a minute', async () => {
    const db = anOutbox();
    const reply = (text: string, s: number) => theOutboxKey({ channel: 'whatsapp', to: '+254722000002', kind: 'reply', text, at: new Date(AT.getTime() + s * 1000) });
    expect(await mayItGo(db, reply('Noted.', 0))).toBe(true);
    expect(await mayItGo(db, reply('What did Njeri say about it?', 5))).toBe(true);
    expect(await mayItGo(db, reply('Noted.', 10))).toBe(false);
    expect(await mayItGo(db, reply('Noted.', 120))).toBe(true);
  });

  it('a key it cannot claim for another reason lets the message go', async () => {
    expect(await mayItGo({ outboxClaim: { createMany: async () => { throw new Error('connection reset'); } } }, 'k')).toBe(true);
    expect(await mayItGo({}, 'k')).toBe(true);
  });
});

describe('both senders claim the key before anything goes', () => {
  const src = (f: string) => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  /* Updated 29 October: the claim moved from the top of each sender down to the one door to each provider (Wanjiru's summary went three
     times by a path that skipped the top). the-one-door.spec.ts holds that nothing else reaches either provider. */
  it('WhatsApp and email, at their one door', () => {
    const wa = src('../modules/whatsapp/whatsapp.service.ts');
    expect(wa).toMatch(/private async toMeta\([\s\S]*?mayItGo\(this\.prisma, key as string\)/);
    expect(wa).toMatch(/theOutboxKey\(\{ channel: 'whatsapp'/);
    expect(src('../modules/email/email.service.ts')).toMatch(/private async deliverNow\([\s\S]*?mayItGo\(this\.prisma, key\)/);
    expect(src('../modules/email/email.service.ts')).toMatch(/theOutboxKey\(\{ channel: 'email'/);
  });
});
