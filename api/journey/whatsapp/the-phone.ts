/**
 * WHATSAPP, PLAYED ON THIS MACHINE: what Groundwork sends goes to the recorder (WHATSAPP_GRAPH_BASE_URL), and what a person writes goes to the real
 * webhook, signed as WhatsApp signs it. Nothing reaches a phone.
 */
import * as crypto from 'crypto';
import * as http from 'http';

export const API = process.env.API ?? 'http://127.0.0.1:3000/api/v1';
export const RECORDER = Number(process.env.RECORDER_PORT ?? 4010);
export const HOLDING = 'Give me a moment.';
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const received: { to: string; text: string; at: number }[] = [];
export const recorder = http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    let m: any = {};
    try { m = JSON.parse(body || '{}'); } catch { /* a file, which this run never sends */ }
    const text = m.text?.body ?? m.interactive?.body?.text ?? (m.template ? `[template ${m.template.name}]` : null);
    if (m.to && text) received.push({ to: digits(m.to), text, at: Date.now() });
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ messages: [{ id: `wamid.out.${crypto.randomUUID()}` }] }));
  });
});
const digits = (p: string) => p.replace(/\D/g, '');
/** The line that says which organisation a message went to. The check-in's own words come after it, so it is never the whole reply. */
const WHERE_IT_WENT = /^This is about .* so it goes there/;
/** Sent when an answer is late. The answer itself still comes, so this is part of the chat and not the reply. */
const STILL_TO_COME = /^I have your message, and my answer is taking longer/;
const lastWords = new Map<string, { text: string; at: number }>();

async function post(message: any) {
  const raw = JSON.stringify({ entry: [{ changes: [{ value: { messages: [message] } }] }] });
  const signature = `sha256=${crypto.createHmac('sha256', process.env.WHATSAPP_APP_SECRET!).update(raw).digest('hex')}`;
  const res = await fetch(`${API}/webhooks/whatsapp`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': signature }, body: raw });
  if (!res.ok) throw new Error(`The webhook answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/** What the person is sent back: everything until nothing more has come for a few seconds. `then` is a second message, sent before any reply to the first. */
export async function say(phone: string, text: string, how: { taps?: string; then?: string; beforeTheSecond?: (came?: string) => void } = {}): Promise<{ replies: string[]; firstAfterMs: number | null }> {
  /* The product takes the same words twice within ten seconds for a double tap, which nobody does by hand to two different questions. */
  const before = lastWords.get(phone);
  if (before?.text === text) await wait(Math.max(0, 11_000 - (Date.now() - before.at)));
  lastWords.set(phone, { text, at: Date.now() });
  const from = received.length;
  const started = Date.now();
  await post({
    id: `wamid.in.${crypto.randomUUID()}`, from: digits(phone), timestamp: String(Math.floor(Date.now() / 1000)),
    ...(how.taps ? { type: 'button', button: { text, payload: text }, context: { id: how.taps } } : { type: 'text', text: { body: text } }),
  });
  const isTheReply = (m: { text: string }) => !WHERE_IT_WENT.test(m.text) && !STILL_TO_COME.test(m.text);
  const mine = () => received.slice(from).filter((m) => m.to === digits(phone) && m.text !== HOLDING);
  if (how.then) {
    await wait(1_000);
    how.beforeTheSecond?.(mine()[0]?.text);
    lastWords.set(phone, { text: how.then, at: Date.now() });
    await post({ id: `wamid.in.${crypto.randomUUID()}`, from: digits(phone), timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: how.then } });
  }
  /* Where each of two is answered apart, the second answer comes a whole reply after the first. */
  const quiet = how.then ? 25_000 : 5_000;
  while (Date.now() - started < 120_000) {
    const got = mine();
    if (got.some(isTheReply) && Date.now() - got[got.length - 1].at > quiet) break;
    await wait(300);
  }
  const first = mine().find(isTheReply);
  return { replies: mine().map((m) => m.text), firstAfterMs: first ? first.at - started : null };
}
