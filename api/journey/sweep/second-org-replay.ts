/**
 * THE SECOND ORGANISATION'S SHORT RUN, REPLAYED THROUGH THE PRODUCT (test harness, not product code).
 *
 * The Halden replay's pattern (halden-extended-replay.ts), for a pack in the second-organisation format
 * (tests/second-org/pack/manifest.json: cast, events, lead_questions). No history, no branches.
 *   - every event at its time: email through the API's /dev/inbound-mail (to the organisation's assistant address), WhatsApp
 *     through the local recorder (sendWhatsApp); a cast member with no phone is never sent anything on WhatsApp;
 *   - a voice note is sent as its audio (.ogg, built with build_pack.py --audio), never as its transcript; a missing .ogg stops
 *     the run before anything is sent;
 *   - the lead's questions (lead_questions) at their times and channels, as asks;
 *   - writes <out>/events.jsonl, asks.jsonl, manifest-played.json, and logs "id from channel Ns wa:X mail:Y" per item.
 * Only the manifest's own words and the pack's own files are sent. answer-key.md and facts.json (beside the pack) are never
 * read; a file path that points at them, at a transcript or outside the pack stops the run.
 *
 *   source ../tests/hq-env.sh && SWEEP_DATABASE=gw_sweep_msingi npx ts-node -T journey/sweep/second-org-replay.ts --round round-2
 *   options: --pack <dir> (default tests/second-org/pack)  --out <dir> (default tests/second-org/evidence/<round>)
 *            --dry-run (print the plan, send nothing, touch nothing)  --manifest-only (write manifest-played.json and stop)
 *            --org-slug <slug> (default: <out>/org.json)  --until <iso>  --only <id,id>  --fast (skip the night jobs)
 *   Resumable: ids already in events.jsonl (and ask keys already in asks.jsonl) are skipped.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';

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

const REPO = path.join(__dirname, '..', '..', '..');
const args = process.argv.slice(2);
const arg = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const has = (k: string) => args.includes(k);
const ROUND = arg('--round') ?? 'round-dry';
const PACK = path.resolve(arg('--pack') ?? path.join(REPO, 'tests', 'second-org', 'pack'));
const OUT = path.resolve(arg('--out') ?? path.join(REPO, 'tests', 'second-org', 'evidence', ROUND));
const dry = has('--dry-run');
const manifestOnly = has('--manifest-only');
const fast = has('--fast');
const until = arg('--until');
const only = arg('--only')?.split(',');

const MIME: Record<string, [type: 'image' | 'document' | 'audio', mime: string]> = {
  '.jpg': ['image', 'image/jpeg'], '.jpeg': ['image', 'image/jpeg'], '.png': ['image', 'image/png'],
  '.pdf': ['document', 'application/pdf'], '.csv': ['document', 'text/csv'],
  '.xlsx': ['document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.docx': ['document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.pptx': ['document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  '.eml': ['document', 'message/rfc822'], '.ogg': ['audio', 'audio/ogg; codecs=opus'],
};
const mimeOf = (f: string) => MIME[path.extname(f).toLowerCase()] ?? (['document', 'application/octet-stream'] as [type: 'document', mime: string]);

type Who = { name: string; role?: string; phone: string | null; email: string };
interface Item {
  type: 'event' | 'ask'; id: string; at: string; t: number; from: string; channel: 'whatsapp' | 'email'; stream: string; kind: string;
  text: string; attachments: string[]; subject?: string; cc?: string[]; voice?: boolean; key?: string; raw: any;
}

const readJson = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));
const readJsonl = (p: string): any[] => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)) : []);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Only the pack's own files go out: never the answer key, the facts, a transcript, or anything outside the pack. */
function aPackFile(rel: string, id: string): string {
  const abs = path.resolve(PACK, rel);
  if (!abs.startsWith(PACK + path.sep)) throw new Error(`${id}: ${rel} is outside the pack.`);
  if (/answer-key|facts\.json$|\.transcript\.txt$/i.test(abs)) throw new Error(`${id}: ${rel} is hidden from the product and is never sent.`);
  return rel;
}

function thePlan() {
  const m = readJson(path.join(PACK, 'manifest.json'));
  const cast: Record<string, Who> = m.cast;
  const offsetH = Number((/([+-]\d{2}):(\d{2})/.exec(m.timezone ?? '') ?? [, '+00'])[1]);
  const items: Item[] = [];
  for (const e of m.events) {
    const files = (e.attachments ?? []).filter((f: string) => !/\.transcript\.txt$/i.test(f));
    /* A voice note is its audio. The manifest lists the .ogg as an attachment once it is built; if not, it is added here and its
       absence stops the run (never the transcript). */
    if (e.voice_note?.audio && e.voice_note.ogg && !files.includes(e.voice_note.ogg)) files.push(e.voice_note.ogg);
    items.push({ type: 'event', id: e.id, at: e.at, t: Date.parse(e.at), from: e.from, channel: e.channel, stream: e.stream, kind: e.kind,
      text: e.text ?? '', attachments: files.map((f: string) => aPackFile(f, e.id)), subject: e.email_subject, cc: e.email_cc, voice: !!e.voice_note?.audio, raw: e });
  }
  for (const q of m.lead_questions ?? []) {
    items.push({ type: 'ask', id: `ask-${q.id}`, key: q.id, at: q.at, t: Date.parse(q.at), from: q.from ?? 'lead', channel: q.channel, stream: 'lead', kind: 'ask',
      text: q.text, attachments: [], subject: q.email_subject, raw: q });
  }
  items.forEach((it, n) => ((it as any)._n = n));
  items.sort((a, b) => a.t - b.t || (a.type === 'ask' ? 0 : 1) - (b.type === 'ask' ? 0 : 1) || (a as any)._n - (b as any)._n);
  for (const it of items) {
    const who = cast[it.from];
    if (!who) throw new Error(`${it.id}: "${it.from}" is not in the cast.`);
    if (it.channel === 'whatsapp' && !who.phone) throw new Error(`${it.id}: ${who.name} has no WhatsApp number but the event is on WhatsApp.`);
    if (!Number.isFinite(it.t)) throw new Error(`${it.id}: bad time ${it.at}.`);
  }
  const missing = [...new Set(items.flatMap((i) => i.attachments))].filter((f) => !fs.existsSync(path.join(PACK, f)));
  return { m, cast, items, missing, offsetH };
}

function playedManifest(plan: ReturnType<typeof thePlan>) {
  const { m, items } = plan;
  return {
    ...Object.fromEntries(Object.entries(m).filter(([k]) => k !== 'events' && k !== 'lead_questions')),
    pack: `${m.pack}, as played (events + the lead's questions)`,
    written_by: 'api/journey/sweep/second-org-replay.ts',
    events: items.map((i) => ({
      id: i.id, at: i.at, week: i.raw.week ?? null, stream: i.stream, from: i.from, channel: i.channel, kind: i.kind, text: i.text, attachments: i.attachments,
      ...(i.subject ? { email_subject: i.subject } : {}), ...(i.type === 'ask' ? { source: 'lead_questions' } : {}), ...(i.voice ? { voice_note: true } : {}),
    })),
  };
}

async function main() {
  const plan = thePlan();
  const { cast, items } = plan;
  if (dry) return printThePlan(plan);
  if (plan.missing.length) throw new Error(`Missing pack files (the voice note needs build_pack.py --audio): ${plan.missing.join(', ')}`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'manifest-played.json'), JSON.stringify(playedManifest(plan), null, 1));
  if (manifestOnly) { console.log(`Wrote ${path.join(OUT, 'manifest-played.json')}`); return; }

  /* The bed is only reached past this point. */
  const { theBed } = require('./the-test-bed');
  const { sendWhatsApp, moveTheClock, clockNow, sentToNumber, mailTo, theEngineWasDown } = require('./bed-lib');
  const bed = theBed();
  const orgFile = path.join(OUT, 'org.json');
  const ORG_SLUG = arg('--org-slug') ?? (fs.existsSync(orgFile) ? readJson(orgFile).slug : undefined);
  if (!ORG_SLUG) throw new Error(`No organisation: pass --org-slug or write ${orgFile} (the signup step does).`);
  console.log(`START ${new Date().toISOString()} database ${bed.database} org ${ORG_SLUG} pack ${PACK}`);

  const eventsPath = path.join(OUT, 'events.jsonl');
  const asksPath = path.join(OUT, 'asks.jsonl');
  const done = new Set<string>([...readJsonl(eventsPath).map((r) => r.id), ...readJsonl(asksPath).map((r) => `ask-${r.key}`)]);
  const sincePath = path.join(OUT, 'since.json');
  const since: Record<string, number> = fs.existsSync(sincePath) ? readJson(sincePath) : {};
  const seenPath = path.join(OUT, 'mail-seen.json');
  const mailSeen = new Set<number>(fs.existsSync(seenPath) ? readJson(seenPath) : []);
  const log = (file: string, rec: unknown) => fs.appendFileSync(file, JSON.stringify(rec) + '\n');
  const keyOf = (who: Who) => Object.keys(cast).find((k) => cast[k] === who)!;

  const everythingSentSince = async () => {
    const out: Record<string, any[]> = {};
    for (const [who, c] of Object.entries(cast)) {
      if (!c.phone) continue;
      const got = await sentToNumber(bed, c.phone, since[who] ?? 0);
      if (got.length) { out[who] = got; since[who] = got[got.length - 1].n; }
    }
    return out;
  };
  const freshMail = async () => {
    const out: Record<string, any[]> = {};
    for (const [k, c] of Object.entries(cast)) {
      const got = ((await mailTo(bed, c.email).catch(() => [])) as any[]).filter((g) => !mailSeen.has(g.id));
      got.forEach((g) => mailSeen.add(g.id));
      if (got.length) out[k] = got.map((g) => ({ id: g.id, received: g.received, subject: g.subject, text: (g.text ?? '').slice(0, 8000), links: g.links, attachments: g.attachments ?? [] }));
    }
    return out;
  };
  const mailCount = async (address: string) => ((await mailTo(bed, address).catch(() => [])) as any[]).filter((g) => !mailSeen.has(g.id)).length;
  /** Waits for Groundwork to answer an email: the first new mail (or WhatsApp message, if they have a number) to the sender, then quiet. */
  const waitAfterEmail = async (who: Who, maxMs: number) => {
    const t0 = Date.now(); let lastChange = 0; let count = -1;
    while (Date.now() - t0 < maxMs) {
      const mailN = await mailCount(who.email);
      const waN = who.phone ? (await sentToNumber(bed, who.phone, since[keyOf(who)] ?? 0)).length : 0;
      const n = mailN + waN;
      if (n !== count) { count = n; lastChange = Date.now(); }
      if (count > 0 && Date.now() - lastChange >= 20_000) return;
      if (count === 0 && Date.now() - t0 >= 60_000 && maxMs <= 120_000) return;
      await sleep(2000);
    }
  };
  const move = async (to: string) => {
    const now = await clockNow(bed);
    if (new Date(now.apiNow).getTime() >= new Date(to).getTime()) return { ran: 0 };
    const r = await moveTheClock(bed, { to: new Date(to).toISOString(), ...(fast ? { skip: ['PatternsCron', 'ReportsService', 'synthesisBackstop'] } : {}) });
    if (r?.error) throw new Error(`The clock move to ${to} failed: ${JSON.stringify(r.error).slice(0, 300)}`);
    return r;
  };
  const sendEmail = async (who: Who, it: Item) => {
    const attachments = it.attachments.map((a) => ({ filename: path.basename(a), contentType: mimeOf(a)[1], contentBase64: fs.readFileSync(path.join(PACK, a)).toString('base64') }));
    /* node:http, not fetch: fetch gives up after five minutes without headers, while the server is still reading a
       long invoice and answers in its own time (R6-8). This waits for the server's answer, however long it takes. */
    const res = await postAndWait(`${bed.api}/dev/inbound-mail`, JSON.stringify({ from: who.email, organizationSlug: ORG_SLUG, subject: it.subject ?? '', text: it.text, attachments }));
    return { email: res.status, subject: it.subject ?? '', attachments: it.attachments, body: res.body.slice(0, 500) };
  };
  const sendWa = async (who: Who, it: Item, quietMs: number, maxMs: number) => {
    const sent: any[] = [];
    const files = it.attachments;
    if (!files.length || (it.text && files.every((f) => mimeOf(f)[0] === 'audio'))) {
      if (it.text) { const r = await sendWhatsApp(bed, who.phone, it.text, { wait: { quietMs, maxMs } }); sent.push({ text: it.text, status: r.status, replies: r.replies }); }
    }
    for (const [i, f] of files.entries()) {
      const [type, mime] = mimeOf(f);
      const caption = type !== 'audio' && i === 0 && it.text ? it.text : undefined;
      const r = await sendWhatsApp(bed, who.phone, { type, file: path.join(PACK, f), mime, ...(caption ? { caption } : {}) }, { wait: { quietMs, maxMs: Math.max(maxMs, 180_000) } });
      sent.push({ file: f, type, caption: caption ?? null, status: r.status, replies: r.replies });
    }
    return sent;
  };

  /* The model's reachability, read from the API's own probe in its log, between one message and the next (R88). */
  let logAt = fs.existsSync(bed.logFile) ? fs.statSync(bed.logFile).size : 0;
  const sentWhileDown: string[] = [];

  for (const it of items) {
    if (until && it.t >= Date.parse(until)) { console.log(`UNTIL ${until}: stopping before ${it.id}`); break; }
    if (only && !only.includes(it.id)) continue;
    /* --only names ids to send again, done or not: an event sent while the model was down is replayed that way. */
    if (done.has(it.id) && !only) continue;
    const t0 = Date.now();
    const clock = await move(it.at);
    const unprompted = await everythingSentSince();
    const mailBefore = await freshMail();
    const who = cast[it.from];
    const heavy = it.kind === 'report_request' || it.kind === 'report_revision' || it.type === 'ask';
    let sent: any[] = [];
    if (it.channel === 'email') {
      sent.push(await sendEmail(who, it));
      await waitAfterEmail(who, heavy ? 420_000 : 180_000);
    } else {
      sent = await sendWa(who, it, heavy ? 15_000 : 8000, heavy ? 420_000 : 120_000);
    }
    const replies = await everythingSentSince();
    const mail = await freshMail();
    const engine = theEngineWasDown(bed, logAt); logAt = engine.position;
    if (engine.failures.length) { sentWhileDown.push(it.id); console.log(`OUTAGE ${it.id}: the model could not be reached while it was sent (${engine.failures.length} failed probe(s)).`); }
    const rec = { id: it.id, type: it.type, at: it.at, from: it.from, channel: it.channel, stream: it.stream, kind: it.kind, clock: clock?.error ?? 'moved',
      ...(it.cc?.length ? { cc_not_carried: it.cc } : {}), unprompted, mailBeforeSend: mailBefore, sent: sent.map(({ replies: _r, ...s }) => s), replies, mail,
      seconds: Math.round((Date.now() - t0) / 1000), ...(engine.failures.length ? { outage: engine.failures } : {}) };
    log(eventsPath, rec);
    if (it.type === 'ask') {
      log(asksPath, { key: it.key, channel: it.channel, asked: it.text, subject: it.subject ?? null, at: it.at, seconds: rec.seconds,
        replies: (replies[it.from] ?? []).map((x: any) => x.text), mail_replies: (mail[it.from] ?? []).map((x: any) => ({ id: x.id, subject: x.subject, text: x.text, attachments: x.attachments })) });
    }
    fs.writeFileSync(sincePath, JSON.stringify(since));
    fs.writeFileSync(seenPath, JSON.stringify([...mailSeen]));
    console.log(`${it.id} ${it.from} ${it.channel} ${rec.seconds}s wa:${Object.values(replies).flat().length} mail:${Object.values(mail).flat().length}`);
  }
  if (sentWhileDown.length) console.log(`SENT WHILE THE MODEL WAS DOWN (marked "outage" in events.jsonl): ${sentWhileDown.join(',')}. Send them again with --only ${sentWhileDown.join(',')}`);
}

function printThePlan(plan: ReturnType<typeof thePlan>) {
  const { items, missing, cast, offsetH, m } = plan;
  const local = (iso: string) => new Date(Date.parse(iso) + offsetH * 3600_000).toISOString().slice(0, 16).replace('T', ' ');
  const count = (list: Item[], f: (i: Item) => string) => list.reduce<Record<string, number>>((acc, i) => ((acc[f(i)] = (acc[f(i)] ?? 0) + 1), acc), {});
  console.log(`DRY RUN: nothing is sent, the bed is not touched. Pack ${PACK}. Round folder would be ${OUT}`);
  console.log(`Items: ${items.length} (${items.filter((i) => i.type === 'event').length} messages, ${items.filter((i) => i.type === 'ask').length} asks). Times are ${m.timezone}.`);
  for (const it of items) {
    const who = cast[it.from];
    const addr = it.channel === 'email' ? who.email : who.phone;
    const files = it.attachments.length ? ` +${it.attachments.map((f) => `${path.basename(f)}${it.voice && mimeOf(f)[0] === 'audio' ? ' (voice note, audio)' : ''}${missing.includes(f) ? ' MISSING' : ''}`).join(', ')}` : '';
    const subj = it.channel === 'email' ? ` "${it.subject ?? ''}"` : '';
    const cc = it.cc?.length ? ` (cc ${it.cc.join(', ')} not carried)` : '';
    const textNote = it.text ? '' : ' [no text]';
    console.log(`${local(it.at)}  ${it.type === 'ask' ? 'ASK  ' : 'EVENT'} ${it.id.padEnd(14)} ${it.from.padEnd(10)} ${it.channel.padEnd(8)} ${String(addr).padEnd(22)} ${it.stream.padEnd(5)} ${it.kind}${textNote}${files}${subj}${cc}`);
  }
  console.log('\nSUMMARY');
  console.log(`  by sender/channel: ${JSON.stringify(count(items, (i) => `${i.from}/${i.channel}`))}`);
  console.log(`  by stream/channel (messages): ${JSON.stringify(count(items.filter((i) => i.type === 'event'), (i) => `${i.stream}/${i.channel}`))}`);
  console.log(`  asks by channel: ${JSON.stringify(count(items.filter((i) => i.type === 'ask'), (i) => i.channel))}`);
  console.log(`  no WhatsApp number (email only): ${Object.entries(cast).filter(([, c]) => !c.phone).map(([k]) => k).join(', ')}`);
  console.log(`  voice notes sent as audio: ${items.filter((i) => i.voice).map((i) => `${i.id} ${i.attachments.filter((f) => mimeOf(f)[0] === 'audio').join(', ')}`).join('; ') || 'none'}`);
  console.log(`  transcripts sent: none (never)`);
  console.log(`  attachments: ${items.reduce((n, i) => n + i.attachments.length, 0)} in ${items.filter((i) => i.attachments.length).length} messages; missing from the pack: ${missing.length ? missing.join(', ') : 'none'}`);
}

main().catch((e) => { console.error(e?.stack ?? e); process.exit(1); });
