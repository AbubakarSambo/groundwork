/**
 * THE WHATSAPP AND EMAIL EVALUATION, REPLAYED THROUGH THE PRODUCT (test harness, not product code).
 *
 * Modelled on second-org-replay.ts, for a pack in the channels-evaluation format (tests/channels-eval/pack/<stage>/manifest.json;
 * the plan is tests/channels-eval/PLAN.md). What it adds to the second organisation's replay:
 *   - a sender with no organisation: WhatsApp from a number nobody has, and email to the address the event names
 *     (`email_to_address`, where `{hello}` is the product's general address), so first contact is played as a stranger plays it;
 *   - several organisations in one run: an event names its organisation (`org`), and email goes to that organisation's assistant;
 *   - a person who answers what they were asked: an event with `answers` picks the first branch whose words appear in what
 *     Groundwork last sent that person, or its `otherwise`. No model is used for this, so a reply that does not fit is played
 *     as a person who did not understand, which is scored against guidance.
 * Only the manifest's own words and the pack's own files are sent. objectives.json (beside the manifest) is never read; a file path
 * that points at it, at a transcript or outside the pack stops the run.
 *
 *   npx ts-node -T journey/sweep/channels-eval-replay.ts --stage week-1 --dry-run
 *   options: --pack <dir> (default tests/channels-eval/pack/<stage>)  --out <dir> (default tests/channels-eval/evidence/<stage>)
 *            --dry-run (print the plan, send nothing, touch nothing)  --part A|B|R (only that part)  --only <id,id>
 *            --live (needed to send anything: the evaluation runs only after round 9 beats live on every release-bar measure)
 *            --orgs <json file> (organisation key to slug, written when the organisations are seeded)
 *   Resumable: ids already in events.jsonl are skipped.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import { theAssistantItself } from '../../src/modules/email/the-assistants-address';

const REPO = path.join(__dirname, '..', '..', '..');
const args = process.argv.slice(2);
const arg = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const has = (k: string) => args.includes(k);
const STAGE = arg('--stage') ?? 'week-1';
const PACK = path.resolve(arg('--pack') ?? path.join(REPO, 'tests', 'channels-eval', 'pack', STAGE));
const OUT = path.resolve(arg('--out') ?? path.join(REPO, 'tests', 'channels-eval', 'evidence', STAGE));
const dry = has('--dry-run');
const live = has('--live');
const part = arg('--part');
const only = arg('--only')?.split(',');

const MIME: Record<string, [type: 'image' | 'document' | 'audio', mime: string]> = {
  '.jpg': ['image', 'image/jpeg'], '.jpeg': ['image', 'image/jpeg'], '.png': ['image', 'image/png'],
  '.pdf': ['document', 'application/pdf'], '.csv': ['document', 'text/csv'],
  '.xlsx': ['document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.docx': ['document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.ogg': ['audio', 'audio/ogg; codecs=opus'],
};
const mimeOf = (f: string) => MIME[path.extname(f).toLowerCase()] ?? (['document', 'application/octet-stream'] as [type: 'document', mime: string]);

type Who = { name: string; role?: string; phone: string | null; email: string | null; orgs: string[]; account?: string };
type Answers = { branches: { when: string[]; text: string }[]; otherwise: string };
interface Item {
  id: string; day: number; at: string; t: number; from: string; channel: 'whatsapp' | 'email'; kind: string; text: string; journey: string;
  part: 'A' | 'B' | 'R'; org?: string; attachments: string[]; subject?: string; toAddress?: string; answers?: Answers; voice: boolean;
}

const readJson = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));
const readJsonl = (p: string): any[] => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)) : []);

/** Only the pack's own files go out: never the objectives, a transcript, or anything outside the pack. */
function aPackFile(rel: string, id: string, base: string = PACK): string {
  const abs = path.resolve(base, rel);
  if (!abs.startsWith(base + path.sep)) throw new Error(`${id}: ${rel} is outside the pack.`);
  if (/objectives\.json$|\.transcript\.txt$/i.test(abs)) throw new Error(`${id}: ${rel} is hidden from the product and is never sent.`);
  return rel;
}

/** The general address a stranger writes to: Groundwork itself, assistant@ on the assistant's mail domain (email/the-assistants-address.ts). hello@ is the company's own inbox. */
const theGeneralAddress = () => theAssistantItself();

/** The reply a person gives to what Groundwork last sent them: the first branch whose words appear in it, or `otherwise`. */
export function theReplyTo(lastSent: string, answers: Answers | undefined, scripted: string): { text: string; branch: number | 'otherwise' | 'scripted' } {
  if (!answers) return { text: scripted, branch: 'scripted' };
  const heard = (lastSent ?? '').toLowerCase();
  const i = answers.branches.findIndex((b) => b.when.some((w) => heard.includes(w.toLowerCase())));
  return i >= 0 ? { text: answers.branches[i].text, branch: i } : { text: answers.otherwise, branch: 'otherwise' };
}

function thePlan() {
  /* A later stage plays the earlier one first ("includes": "week-1"), so it starts from where that stage left the bed. */
  const own = readJson(path.join(PACK, 'manifest.json'));
  const earlierDir = own.includes ? path.resolve(PACK, '..', own.includes) : null;
  const earlier = earlierDir ? readJson(path.join(earlierDir, 'manifest.json')) : null;
  const m = { ...own, organisations: { ...(earlier?.organisations ?? {}), ...(own.organisations ?? {}) } };
  const cast: Record<string, Who> = { ...(earlier?.cast ?? {}), ...own.cast };
  const items: Item[] = [];
  const every = [...(earlier?.events ?? []).map((e: any) => ({ e, base: earlierDir! })), ...own.events.map((e: any) => ({ e, base: PACK }))];
  for (const { e, base } of every) {
    const files: string[] = [...(e.attachments ?? [])];
    if (e.voice_note?.audio && e.voice_note.ogg && !files.includes(e.voice_note.ogg)) files.push(e.voice_note.ogg);
    items.push({ id: e.id, day: e.day, at: e.at, t: Date.parse(e.at), from: e.from, channel: e.channel, kind: e.kind, text: e.text ?? '', journey: e.journey,
      part: e.part, org: e.org, attachments: files.map((f) => path.join(base, aPackFile(f, e.id, base))), subject: e.email_subject, toAddress: e.email_to_address, answers: e.answers,
      voice: !!e.voice_note?.audio });
  }
  items.sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    const who = cast[it.from];
    if (seen.has(it.id)) problems.push(`${it.id}: the id is used twice.`);
    seen.add(it.id);
    if (!who) { problems.push(`${it.id}: "${it.from}" is not in the cast.`); continue; }
    if (it.channel === 'whatsapp' && !who.phone) problems.push(`${it.id}: ${who.name} has no WhatsApp number but the event is on WhatsApp.`);
    if (it.channel === 'email' && !who.email) problems.push(`${it.id}: ${who.name} has no email address but the event is by email.`);
    if (!Number.isFinite(it.t)) problems.push(`${it.id}: bad time ${it.at}.`);
    if (it.org && !m.organisations?.[it.org]) problems.push(`${it.id}: organisation "${it.org}" is not in the pack.`);
    if (it.org && !who.orgs.includes(it.org)) problems.push(`${it.id}: ${who.name} is not in ${it.org}.`);
    if (it.channel === 'email' && !it.org && !it.toAddress) problems.push(`${it.id}: an email with no organisation needs email_to_address.`);
    if (it.voice && !it.attachments.some((f) => mimeOf(f)[0] === 'audio')) problems.push(`${it.id}: a voice note with no audio file.`);
  }
  const missing = [...new Set(items.flatMap((i) => i.attachments))].filter((f) => !fs.existsSync(f));
  return { m, cast, items, problems, missing };
}

function printThePlan(plan: ReturnType<typeof thePlan>) {
  const { items, cast, missing, problems, m } = plan;
  const local = (iso: string) => iso.slice(0, 16).replace('T', ' ');
  const count = (list: Item[], f: (i: Item) => string) => list.reduce<Record<string, number>>((acc, i) => ((acc[f(i)] = (acc[f(i)] ?? 0) + 1), acc), {});
  console.log(`DRY RUN: nothing is sent, the bed is not touched. Pack ${PACK}. Evidence folder would be ${OUT}`);
  console.log(`Items: ${items.length}. Times are ${m.timezone}.`);
  for (const it of items) {
    const who = cast[it.from];
    const addr = it.channel === 'email' ? (it.toAddress ? `${who?.email} -> ${it.toAddress.replace('{hello}', theGeneralAddress())}` : `${who?.email} -> assistant of ${it.org ?? '(their organisation)'}`) : who?.phone;
    const files = it.attachments.length ? ` +${it.attachments.map((f) => `${path.basename(f)}${missing.includes(f) ? ' MISSING' : ''}`).join(', ')}` : '';
    const branches = it.answers ? ` [answers: ${it.answers.branches.length} branch(es) and otherwise]` : '';
    console.log(`${local(it.at)}  ${it.part}  ${it.id.padEnd(16)} ${it.from.padEnd(16)} ${it.channel.padEnd(8)} ${String(addr).padEnd(54)} ${it.kind} (${it.journey})${files}${branches}`);
  }
  console.log('\nSUMMARY');
  console.log(`  by part: ${JSON.stringify(count(items, (i) => i.part))}`);
  console.log(`  by channel: ${JSON.stringify(count(items, (i) => i.channel))}`);
  console.log(`  by person: ${JSON.stringify(count(items, (i) => i.from))}`);
  console.log(`  strangers (no organisation): ${Object.entries(cast).filter(([, c]) => !c.orgs.length).map(([k]) => k).join(', ')}`);
  console.log(`  in two organisations: ${Object.entries(cast).filter(([, c]) => c.orgs.length > 1).map(([k]) => k).join(', ') || 'none'}`);
  console.log(`  replies that branch on what Groundwork asked: ${items.filter((i) => i.answers).length}`);
  console.log(`  voice notes sent as audio: ${items.filter((i) => i.voice).map((i) => i.id).join(', ') || 'none'}`);
  console.log(`  missing from the pack: ${missing.length ? missing.join(', ') : 'none'}`);
  console.log(`  problems: ${problems.length ? '\n    ' + problems.join('\n    ') : 'none'}`);
  console.log('  objectives.json: not read (hidden from the product)');
  return problems.length ? 1 : 0;
}

/** A POST with no time limit on the answer: the server answers an inbound email only once it has read it all. */
function postAndWait(url: string, body: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (text += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: text }));
    });
    req.setTimeout(0);
    req.on('error', reject);
    req.end(body);
  });
}

async function playLive(plan: ReturnType<typeof thePlan>) {
  const { cast, items } = plan;
  if (plan.problems.length || plan.missing.length) throw new Error(`The pack is not ready: ${[...plan.problems, ...plan.missing.map((f) => `missing ${f}`)].join('; ')}`);
  const orgsFile = arg('--orgs');
  const slugs: Record<string, string> = orgsFile ? readJson(orgsFile) : {};
  fs.mkdirSync(OUT, { recursive: true });
  const { theBed } = require('./the-test-bed');
  const { sendWhatsApp, moveTheClock, clockNow, sentToNumber, mailTo } = require('./bed-lib');
  const bed = theBed();
  console.log(`START ${new Date().toISOString()} database ${bed.database} pack ${PACK}`);
  const eventsPath = path.join(OUT, 'events.jsonl');
  const done = new Set<string>(readJsonl(eventsPath).map((r) => r.id));
  const since: Record<string, number> = {};
  const lastSentTo = async (who: Who) => {
    const wa = who.phone ? ((await sentToNumber(bed, who.phone, 0)) as any[]) : [];
    const mail = who.email ? ((await mailTo(bed, who.email).catch(() => [])) as any[]) : [];
    const newestWa = wa.length ? wa[wa.length - 1] : null;
    const newestMail = mail.length ? mail[0] : null;
    const waAt = newestWa ? Date.parse(newestWa.at) : 0;
    const mailAt = newestMail ? Date.parse(newestMail.received) : 0;
    return waAt >= mailAt ? newestWa?.text ?? '' : newestMail?.text ?? '';
  };
  for (const it of items) {
    if (part && it.part !== part) continue;
    if (only && !only.includes(it.id)) continue;
    if (done.has(it.id) && !only) continue;
    const t0 = Date.now();
    const now = await clockNow(bed);
    if (new Date(now.apiNow).getTime() < it.t) await moveTheClock(bed, { to: new Date(it.at).toISOString() });
    const who = cast[it.from];
    const before = await lastSentTo(who);
    /* Only the mail that came after this event is filed under it, as the WhatsApp is (R6-15: Joseph's first reply was filed again under his
       second email, and read as two replies to one email). */
    const mailBefore = who.email ? Math.max(0, ...((await mailTo(bed, who.email).catch(() => [])) as any[]).map((g) => Number(g.id) || 0)) : 0;
    /* And only the WhatsApp sent after this event (R9-32): what reached them between their events (a pass-on when somebody else wrote) was
       filed under their next question, and read as Groundwork sending it again with the answer. It is kept apart, as `between`. */
    const between = who.phone ? await sentToNumber(bed, who.phone, since[it.from] ?? 0) : [];
    if (between.length) since[it.from] = between[between.length - 1].n;
    const reply = theReplyTo(before, it.answers, it.text);
    /* Timed from the send, not from the clock move: moving the clock runs every scheduled job in between, and a night's jobs took 22 minutes
       before Peter's email was even sent, so his reply read as 1,333 seconds when it came within the minute (channels month, run 9, R9-11). */
    const tSent = Date.now();
    let sent: any;
    if (it.channel === 'email') {
      const to = it.toAddress ? it.toAddress.replace('{hello}', theGeneralAddress()) : undefined;
      const organizationSlug = !to && it.org ? slugs[it.org] : undefined;
      if (!to && !organizationSlug && it.org) throw new Error(`${it.id}: no slug for ${it.org}; pass --orgs.`);
      const attachments = it.attachments.map((a) => ({ filename: path.basename(a), contentType: mimeOf(a)[1], contentBase64: fs.readFileSync(a).toString('base64') }));
      const res = await postAndWait(`${bed.api}/dev/inbound-mail`, JSON.stringify({ from: who.email, ...(to ? { to } : { organizationSlug }), subject: it.subject ?? '', text: reply.text, attachments }));
      sent = { email: res.status, to: to ?? organizationSlug, body: res.body.slice(0, 300) };
      await new Promise((r) => setTimeout(r, 60_000));
    } else if (it.voice) {
      const f = it.attachments.find((a) => mimeOf(a)[0] === 'audio')!;
      const r = await sendWhatsApp(bed, who.phone, { type: 'audio', file: f, mime: mimeOf(f)[1] }, { wait: { quietMs: 25_000, maxMs: 180_000 } });
      sent = { file: f, status: r.status };
    } else {
      const r = await sendWhatsApp(bed, who.phone, reply.text, { wait: { quietMs: 25_000, maxMs: 120_000 } });
      sent = { status: r.status };
    }
    const after: Record<string, any[]> = {};
    if (who.phone) { const got = await sentToNumber(bed, who.phone, since[it.from] ?? 0); if (got.length) { after.whatsapp = got; since[it.from] = got[got.length - 1].n; } }
    if (who.email) after.mail = ((await mailTo(bed, who.email).catch(() => [])) as any[]).filter((g) => Number(g.id) > mailBefore).slice(0, 5).map((g) => ({ id: g.id, received: g.received, subject: g.subject, text: (g.text ?? '').slice(0, 8000) }));
    /* Until the last thing they were sent, not until the bed stopped waiting (an email always waits a full minute). */
    const lastReply = Math.max(0, ...Object.values(after).flat().map((m: any) => Date.parse(m.at ?? m.received ?? '')).filter((t) => Number.isFinite(t)));
    const rec = { id: it.id, at: it.at, part: it.part, journey: it.journey, from: it.from, channel: it.channel, org: it.org ?? null, kind: it.kind,
      said: reply.text, branch: reply.branch, heardBefore: before.slice(0, 2000), sent, after, ...(between.length ? { between } : {}),
      seconds: Math.round(((lastReply > tSent ? lastReply : Date.now()) - tSent) / 1000), clockSeconds: Math.round((tSent - t0) / 1000) };
    fs.appendFileSync(eventsPath, JSON.stringify(rec) + '\n');
    console.log(`${it.id} ${it.from} ${it.channel} ${rec.seconds}s (clock ${rec.clockSeconds}s) branch:${reply.branch}`);
  }
}

async function main() {
  const plan = thePlan();
  if (dry) process.exit(printThePlan(plan));
  if (!live) {
    console.log('Nothing was sent. The evaluation runs only after round 9 beats live on every release-bar measure (tests/channels-eval/PLAN.md). Use --dry-run to check the pack, and --live when it is time.');
    process.exit(2);
  }
  await playLive(plan);
}

if (require.main === module) main().catch((e) => { console.error(e?.stack ?? e); process.exit(1); });
