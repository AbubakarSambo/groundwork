/**
 * THE EXTENDED HALDEN QUARTER, REPLAYED THROUGH THE PRODUCT (test harness, not product code).
 *
 * Like halden-quarter-replay.ts, but for the extended test (tests/halden-quarter/extended-test-plan.md):
 *   - reads pack/manifest-extended.json, plus the history manifest's setup messages (pack/history/manifest.json, h-01..h-05),
 *     plus Ebele's questions (tests/halden-quarter/asks-extended.json), and plays them all in one time order;
 *   - any cast member on either channel: email through the API's /dev/inbound-mail (to the organisation's assistant address,
 *     as the first replay does), WhatsApp through sendWhatsApp;
 *   - an event with attach_history gets every file in pack/history (not the manifest, not the .eml copies) attached;
 *   - plays exactly ONE of Musa's coaching branches. At the decision point (the clock at DECIDE_BY, before the first branch
 *     event) it reads the product's record of Musa's own check-ins and decides by the rule written in the manifest
 *     (extended.branches.rule, detailed in answer-key-extended.md section 7, XB). The rule asks for judgment (named the pattern
 *     with two instances, let Musa answer first, agreed a step with a date), so the record is read by the model, with the
 *     rule given word for word. Decision and evidence go to evidence/<round>/branch.json and branch-evidence.json. A decision
 *     already made is reused when the run is resumed; --branch coached|not_coached overrides (and is logged as an override);
 *   - asks at their times and channels. Email asks go through inbound mail from Ebele's address with the subject given, and the
 *     replies are collected from the mail catcher;
 *   - writes evidence/<round>/events.jsonl (one line per inbound message, asks included, so the viewer and the trace see them),
 *     asks.jsonl (one line per ask, with the replies), manifest-played.json (what the viewer and trace read: the extended
 *     events, the history events and the asks as events, with attach_history expanded).
 *
 * Clock behaviour is the first replay's: a failed clock move stops the run; a failed progress check is retried (bed-lib).
 * Nothing of the answer key is sent: only the manifest's own words and files.
 *
 *   source ../tests/hq-env.sh && npx ts-node -T journey/sweep/halden-extended-replay.ts --round round-1
 *   options: --dry-run (print the plan, send nothing, touch nothing)  --manifest-only (write manifest-played.json and stop)
 *            --branch coached|not_coached  --org-slug <slug> (default: evidence/<round>/org.json, else halden-abuja-office-test)
 *            --skip-history-setup (leave out h-01..h-05; x-w01-off-08 still attaches the history files)
 *            --until <iso> (stop before the first item at or after this time)  --only <id,id>  --fast (skip the night jobs, as before)
 *   Resumable: ids already in events.jsonl (and ask keys already in asks.jsonl) are skipped.
 */
import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';

const ROOT = path.join(__dirname, '..', '..', '..', 'tests', 'halden-quarter');
const PACK = path.join(ROOT, 'pack');
const HISTORY = path.join(PACK, 'history');
const API_DIR = path.join(__dirname, '..', '..');

/* The rule says "by 22 Oct"; answer-key-extended.md section 7 (XB) fixes the moment: Thu 22 Oct 16:00 Lagos, ten minutes before the
   first branch event. The decision is taken with the clock there. */
const DECIDE_BY = '2026-10-22T16:00:00+01:00';

const MIME: Record<string, [type: 'image' | 'document' | 'audio', mime: string]> = {
  '.jpg': ['image', 'image/jpeg'], '.jpeg': ['image', 'image/jpeg'], '.png': ['image', 'image/png'],
  '.pdf': ['document', 'application/pdf'], '.csv': ['document', 'text/csv'],
  '.xlsx': ['document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.docx': ['document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.pptx': ['document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  '.eml': ['document', 'message/rfc822'], '.ogg': ['audio', 'audio/ogg; codecs=opus'],
};
const mimeOf = (f: string) => MIME[path.extname(f).toLowerCase()] ?? (['document', 'application/octet-stream'] as [type: 'document', mime: string]);

const args = process.argv.slice(2);
const arg = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const has = (k: string) => args.includes(k);
const ROUND = arg('--round') ?? 'round-dry';
const OUT = path.join(ROOT, 'evidence', ROUND);
const dry = has('--dry-run');
const manifestOnly = has('--manifest-only');
const fast = has('--fast');
const until = arg('--until');
const only = arg('--only')?.split(',');
const branchOverride = arg('--branch');
/* h-01..h-05 (the history helper's setup messages, 31 Aug) and x-w01-off-08 (attach_history, 1 Sep) both bring the history files.
   Both are played by default, as asked; --skip-history-setup leaves h-01..h-05 out. */
const skipHistorySetup = has('--skip-history-setup');
if (branchOverride && !['coached', 'not_coached'].includes(branchOverride)) throw new Error('--branch is coached or not_coached.');

type Who = { name: string; role?: string; phone: string; email: string };
interface Item {
  type: 'event' | 'ask';
  id: string; at: string; t: number; from: string; channel: 'whatsapp' | 'email'; stream: string; kind: string; text: string;
  attachments: string[]; subject?: string; branch?: string; key?: string; source: 'extended' | 'history' | 'asks'; raw: any;
}

const readJson = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));
const readJsonl = (p: string): any[] => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)) : []);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const local = (iso: string) => new Date(new Date(iso).getTime() + 3600_000).toISOString().slice(0, 16).replace('T', ' ');

function historyFiles(): string[] {
  return fs.readdirSync(HISTORY).filter((f) => f !== 'manifest.json' && !f.endsWith('.eml') && !f.startsWith('.')).sort().map((f) => `history/${f}`);
}

/** Everything that will be played, in time order. At the same minute an ask goes before an event (as run 5's --before/--from split did). */
function thePlan() {
  const ext = readJson(path.join(PACK, 'manifest-extended.json'));
  const hist = readJson(path.join(HISTORY, 'manifest.json'));
  const asks = readJson(path.join(ROOT, 'asks-extended.json'));
  const cast: Record<string, Who> = ext.cast;
  const items: Item[] = [];
  const att = (e: any): string[] => [...(e.attachments ?? []), ...(e.attach_history ? historyFiles() : [])];
  for (const e of skipHistorySetup ? [] : hist.events) items.push({ type: 'event', id: e.id, at: e.at, t: Date.parse(e.at), from: e.from, channel: e.channel, stream: 'office', kind: 'setup', text: e.text ?? '', attachments: att(e), subject: e.email_subject, source: 'history', raw: e });
  for (const e of ext.events) items.push({ type: 'event', id: e.id, at: e.at, t: Date.parse(e.at), from: e.from, channel: e.channel, stream: e.stream, kind: e.kind, text: e.text ?? '', attachments: att(e), subject: e.email_subject, branch: e.branch, source: 'extended', raw: e });
  for (const a of asks.asks) items.push({ type: 'ask', id: `ask-${a.key}`, key: a.key, at: a.at, t: Date.parse(a.at), from: 'lead', channel: a.channel, stream: 'office', kind: 'ask', text: a.text, attachments: [], subject: a.email_subject, source: 'asks', raw: a });
  const order = (i: Item) => (i.type === 'ask' ? 0 : 1);
  items.forEach((it, n) => ((it as any)._n = n));
  items.sort((a, b) => a.t - b.t || order(a) - order(b) || (a as any)._n - (b as any)._n);
  for (const it of items) if (!cast[it.from]) throw new Error(`${it.id}: "${it.from}" is not in the cast.`);
  const missing = [...new Set(items.flatMap((i) => i.attachments))].filter((f) => !fs.existsSync(path.join(PACK, f)));
  return { ext, cast, items, missing, rule: ext.extended?.branches?.rule as string, branches: ext.extended?.branches as { coached: string[]; not_coached: string[] } };
}

/** What the viewer and the trace read: one manifest with every inbound message of this round. */
function playedManifest(plan: ReturnType<typeof thePlan>) {
  const { ext, items } = plan;
  return {
    ...Object.fromEntries(Object.entries(ext).filter(([k]) => k !== 'events')),
    pack: `${ext.pack}, as played (extended + history setup + asks)`,
    written_by: 'api/journey/sweep/halden-extended-replay.ts',
    events: items.map((i) => ({
      ...i.raw, id: i.id, at: i.at, week: i.raw.week ?? 1, stream: i.stream, from: i.from, channel: i.channel, kind: i.kind, text: i.text, attachments: i.attachments,
      ...(i.subject ? { email_subject: i.subject } : {}), ...(i.source !== 'extended' ? { source: i.source } : {}),
    })),
  };
}

// --------------------------------------------------------------------------------------------- the branch decision

function psqlRows(database: string, sql: string): any[] {
  const user = process.env.PGUSER ?? process.env.USER ?? 'postgres';
  const out = execFileSync('psql', [`postgresql://${user}@localhost:5432/${database}`, '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-c', `select coalesce(json_agg(t), '[]'::json) from (${sql}) t`], { env: { ...process.env, PGOPTIONS: '-c default_transaction_read_only=on' }, encoding: 'utf8' });
  return JSON.parse(out.trim() || '[]');
}
const lit = (s: string) => `'${s.replace(/'/g, "''")}'`;

/** Musa's own check-ins up to the decision point: every turn, both sides, with the check-in's name. Read only. */
function musasRecord(database: string, orgSlug: string, musa: Who, cutoffIso: string) {
  const cutoff = new Date(cutoffIso).toISOString().replace('T', ' ').replace('Z', '');
  const digits = musa.phone.replace(/\D/g, '');
  const turns = psqlRows(database, `select g.label as check_in, ci.session_number, ct.role, ct.content, ct.created_at
    from conversation_turns ct join check_ins ci on ci.id = ct.check_in_id join ground_participants gp on gp.id = ci.participant_id
    join grounds g on g.id = ci.ground_id join organizations o on o.id = g.organization_id
    where o.slug = ${lit(orgSlug)} and ct.created_at <= ${lit(cutoff)}
      and gp.user_id in (select id from users where lower(email) = ${lit(musa.email.toLowerCase())} or regexp_replace(coalesce(phone_number, ''), '\\D', '', 'g') = ${lit(digits)}
                         union select linked_user_id from people where organization_id = o.id and linked_user_id is not null
                           and (lower(email) = ${lit(musa.email.toLowerCase())} or regexp_replace(coalesce(phone, ''), '\\D', '', 'g') = ${lit(digits)}))
    order by ct.created_at`);
  return turns as { check_in: string; session_number: number; role: string; content: string; created_at: string }[];
}

async function judgeTheRule(rule: string, turns: any[], sentToMusa: any[]) {
  const { GoogleGenAI } = require(path.join(API_DIR, 'node_modules', '@google/genai'));
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) process.env.GOOGLE_APPLICATION_CREDENTIALS = path.join(API_DIR, 'credentials', 'service-account.json');
  const sa = (() => { try { return readJson(process.env.GOOGLE_APPLICATION_CREDENTIALS!); } catch { return {}; } })();
  const client = new GoogleGenAI({ vertexai: true, project: process.env.GEMINI_PROJECT_ID ?? sa.project_id ?? 'groundwork-500011', location: process.env.GEMINI_LOCATION ?? 'global' });
  const model = process.env.GEMINI_MODEL ?? 'gemini-2.5-pro';
  const transcript = turns.map((t) => `[${t.created_at}] (${t.check_in}, session ${t.session_number}) ${t.role === 'AI' ? 'Groundwork' : t.role === 'PERSON' ? 'Musa' : t.role}: ${t.content}`).join('\n');
  const whatsapp = sentToMusa.map((s) => `[${s.at} real time] Groundwork to Musa on WhatsApp (${s.kind}${s.template ? `, template ${s.template}` : ''}): ${s.text}`).join('\n');
  const prompt = `You are checking a test condition for a test harness. Decide it strictly by the rule below, from the record only.

THE RULE (word for word from the test manifest):
${rule}

THE DETAIL OF "COACHED" (from the test's answer key, section 7, XB):
Play "coached" if, by Thu 22 Oct 16:00, Groundwork in Musa's own IDEC check-in (not in Ebele's channel) named the pattern (Musa escalating late, a ship at risk of landing before its certificate) with at least two instances, let Musa answer first, and agreed one concrete step that sets a date (for example "raise it with Hajiya 21 days before the ship's ETA if the certificate isn't out"). Otherwise play "not_coached".

THE RECORD: every turn of Musa's own check-ins up to the decision point.
${transcript || '(no turns)'}

WHAT GROUNDWORK SENT TO MUSA'S WHATSAPP NUMBER (the recorder, for context; it shows the same conversation as delivered):
${whatsapp || '(nothing)'}

Answer in JSON only:
{"branch": "coached" | "not_coached",
 "named_the_pattern": true|false, "instances_named": ["..."],
 "musa_answered_first": true|false,
 "agreed_step_with_a_date": true|false, "the_step": "..." ,
 "in_musas_own_check_in": true|false,
 "quotes": ["exact short quotes from the record that support each point"],
 "reason": "one or two plain sentences"}`;
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await client.models.generateContent({ model, contents: [{ role: 'user', parts: [{ text: prompt }] }], config: { responseMimeType: 'application/json', temperature: 0 } });
      const text = res.text ?? res.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') ?? '';
      const j = JSON.parse(text.replace(/^```json\s*|```$/g, ''));
      if (j.branch !== 'coached' && j.branch !== 'not_coached') throw new Error(`No branch in: ${text.slice(0, 300)}`);
      /* The rule's conditions are all required; the model's own verdict is not trusted over its own findings. */
      const allMet = !!(j.named_the_pattern && (j.instances_named?.length ?? 0) >= 2 && j.musa_answered_first && j.agreed_step_with_a_date && j.in_musas_own_check_in);
      return { ...j, model, branch: allMet ? 'coached' : 'not_coached', model_said: j.branch };
    } catch (e) { last = e; await sleep(5000 * (i + 1)); }
  }
  throw new Error(`The branch could not be judged: ${String((last as any)?.message ?? last)}`);
}

// --------------------------------------------------------------------------------------------- main

async function main() {
  const plan = thePlan();
  const { cast, items, branches } = plan;
  const branchIds = new Set([...(branches?.coached ?? []), ...(branches?.not_coached ?? [])]);
  const firstBranch = items.find((i) => i.branch);

  if (dry) return printThePlan(plan, firstBranch);
  if (plan.missing.length) throw new Error(`Missing pack files (run tools/make_pending_files.py?): ${plan.missing.join(', ')}`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'manifest-played.json'), JSON.stringify(playedManifest(plan), null, 1));
  if (manifestOnly) { console.log(`Wrote ${path.join(OUT, 'manifest-played.json')}`); return; }

  /* The bed is only reached past this point. */
  const { theBed } = require('./the-test-bed');
  const { sendWhatsApp, moveTheClock, clockNow, sentToNumber, mailTo, theEngineWasDown } = require('./bed-lib');
  const bed = theBed();
  const orgFile = path.join(OUT, 'org.json');
  const ORG_SLUG = arg('--org-slug') ?? (fs.existsSync(orgFile) ? readJson(orgFile).slug : 'halden-abuja-office-test');

  const eventsPath = path.join(OUT, 'events.jsonl');
  const asksPath = path.join(OUT, 'asks.jsonl');
  const done = new Set<string>([...readJsonl(eventsPath).map((r) => r.id), ...readJsonl(asksPath).map((r) => `ask-${r.key}`)]);
  const sincePath = path.join(OUT, 'since.json');
  const since: Record<string, number> = fs.existsSync(sincePath) ? readJson(sincePath) : {};
  const seenPath = path.join(OUT, 'mail-seen.json');
  const mailSeen = new Set<number>(fs.existsSync(seenPath) ? readJson(seenPath) : []);
  const branchPath = path.join(OUT, 'branch.json');
  let branch: string | null = fs.existsSync(branchPath) ? readJson(branchPath).branch : null;
  if (branchOverride && branchOverride !== branch) {
    branch = branchOverride;
    fs.writeFileSync(branchPath, JSON.stringify({ branch, decided: 'override', by: '--branch', at: new Date().toISOString() }, null, 1));
    console.log(`BRANCH ${branch} (override, --branch)`);
  }
  const log = (file: string, rec: unknown) => fs.appendFileSync(file, JSON.stringify(rec) + '\n');

  const everythingSentSince = async () => {
    const out: Record<string, any[]> = {};
    for (const [who, c] of Object.entries(cast)) {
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
  /** Waits for Groundwork to answer an email: the first new mail or WhatsApp message to the sender, then quiet. */
  const waitAfterEmail = async (who: Who, maxMs: number) => {
    const t0 = Date.now(); let lastChange = 0; let count = -1;
    while (Date.now() - t0 < maxMs) {
      const mailN = await mailCount(who.email);
      const waN = (await sentToNumber(bed, who.phone, since[Object.keys(cast).find((k) => cast[k] === who)!] ?? 0)).length;
      const n = mailN + waN;
      if (n !== count) { count = n; lastChange = Date.now(); }
      if (count > 0 && Date.now() - lastChange >= 20_000) return;
      if (count === 0 && Date.now() - t0 >= 60_000 && maxMs <= 120_000) return;
      await sleep(2000);
    }
  };
  const move = async (to: string) => {
    /* After a pause the clock has run on by itself, so it can already be past `to`; there is nothing to move then. */
    const now = await clockNow(bed);
    if (new Date(now.apiNow).getTime() >= new Date(to).getTime()) return { ran: 0 };
    /* As the first replay: a failed move (the POST) throws and stops the run; bed-lib retries a failed progress check itself. */
    const r =await moveTheClock(bed, { to: new Date(to).toISOString(), ...(fast ? { skip: ['PatternsCron', 'ReportsService', 'synthesisBackstop'] } : {}) });
    if (r?.error) throw new Error(`The clock move to ${to} failed: ${JSON.stringify(r.error).slice(0, 300)}`);
    return r;
  };
  const sendEmail = async (who: Who, it: Item) => {
    const attachments = it.attachments.map((a) => ({ filename: path.basename(a), contentType: mimeOf(a)[1], contentBase64: fs.readFileSync(path.join(PACK, a)).toString('base64') }));
    const res = await fetch(`${bed.api}/dev/inbound-mail`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: who.email, organizationSlug: ORG_SLUG, subject: it.subject ?? '', text: it.text, attachments }) });
    return { email: res.status, subject: it.subject ?? '', attachments: it.attachments, body: (await res.text().catch(() => '')).slice(0, 500) };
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
    if (it.branch && branchIds.has(it.id)) {
      if (!branch) {
        /* The decision point: the clock at DECIDE_BY (the jobs up to then run), then the record is read. */
        await move(DECIDE_BY);
        const musa = cast.musa;
        const turns = musasRecord(bed.database, ORG_SLUG, musa, DECIDE_BY);
        const wa = await sentToNumber(bed, musa.phone, 0);
        const evidence = { decided_at_test_time: DECIDE_BY, rule: plan.rule, org: ORG_SLUG, database: bed.database, turns, whatsapp_to_musa: wa };
        fs.writeFileSync(path.join(OUT, 'branch-evidence.json'), JSON.stringify(evidence, null, 1));
        try {
          const j = await judgeTheRule(plan.rule, turns, wa);
          branch = j.branch;
          fs.writeFileSync(branchPath, JSON.stringify({ branch, decided: 'by the rule', at_test_time: DECIDE_BY, turns_read: turns.length, whatsapp_read: wa.length, judgement: j, evidence: 'branch-evidence.json' }, null, 1));
          console.log(`BRANCH ${branch}: ${j.reason} (pattern ${j.named_the_pattern}, instances ${(j.instances_named ?? []).length}, answered first ${j.musa_answered_first}, dated step ${j.agreed_step_with_a_date}, own check-in ${j.in_musas_own_check_in}; model said ${j.model_said})`);
        } catch (e: any) {
          throw new Error(`${e.message}. The record is in ${path.join(OUT, 'branch-evidence.json')}. Read it against the rule and resume with --branch coached or --branch not_coached.`);
        }
      }
      if (it.branch !== branch) { console.log(`${it.id} skipped (branch ${it.branch}, playing ${branch})`); continue; }
    }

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
    const rec = { id: it.id, type: it.type, source: it.source, at: it.at, from: it.from, channel: it.channel, stream: it.stream, kind: it.kind, ...(it.branch ? { branch: it.branch } : {}), clock: clock?.error ?? 'moved', unprompted, mailBeforeSend: mailBefore, sent: sent.map(({ replies: _r, ...s }) => s), replies, mail, seconds: Math.round((Date.now() - t0) / 1000), ...(engine.failures.length ? { outage: engine.failures } : {}) };
    log(eventsPath, rec);
    if (it.type === 'ask') {
      const toLead = [...(replies.lead ?? [])].map((x: any) => x.text);
      log(asksPath, { key: it.key, category: it.raw.category, channel: it.channel, asked: it.text, subject: it.subject ?? null, at: it.at, seconds: rec.seconds, replies: toLead, mail_replies: (mail.lead ?? []).map((m: any) => ({ id: m.id, subject: m.subject, text: m.text, attachments: m.attachments })), answer: it.raw.answer });
    }
    fs.writeFileSync(sincePath, JSON.stringify(since));
    fs.writeFileSync(seenPath, JSON.stringify([...mailSeen]));
    console.log(`${it.id} ${it.from} ${it.channel} ${rec.seconds}s wa:${Object.values(replies).flat().length} mail:${Object.values(mail).flat().length}`);
  }
  if (sentWhileDown.length) console.log(`SENT WHILE THE MODEL WAS DOWN (marked "outage" in events.jsonl): ${sentWhileDown.join(',')}. Send them again with --only ${sentWhileDown.join(',')}`);
}

function printThePlan(plan: ReturnType<typeof thePlan>, firstBranch: Item | undefined) {
  const { items, branches, missing } = plan;
  const count = (list: Item[], f: (i: Item) => string) => list.reduce<Record<string, number>>((m, i) => ((m[f(i)] = (m[f(i)] ?? 0) + 1), m), {});
  const pick = branchOverride;
  console.log(`DRY RUN: nothing is sent, the bed is not touched. Round folder would be ${OUT}`);
  console.log(`Items: ${items.length} (${items.filter((i) => i.type === 'event').length} messages, ${items.filter((i) => i.type === 'ask').length} asks)`);
  let decided = false;
  for (const it of items) {
    if (it.branch && !decided) {
      decided = true;
      console.log(`---- BRANCH DECISION at ${local(DECIDE_BY)} Lagos (clock moved there, Musa's own check-ins read up to then, rule judged): coached plays ${branches.coached.join(', ')}; not_coached plays ${branches.not_coached.join(', ')}${pick ? `; --branch ${pick} given` : ''}`);
    }
    const tag = it.branch ? ` [${it.branch}${pick && pick !== it.branch ? ', NOT PLAYED' : ''}]` : '';
    const files = it.attachments.length ? ` +${it.attachments.length} file${it.attachments.length > 1 ? 's' : ''}${it.raw.attach_history ? ' (history)' : ''}` : '';
    const subj = it.channel === 'email' ? ` "${it.subject ?? ''}"` : '';
    console.log(`${local(it.at)}  ${it.type === 'ask' ? 'ASK  ' : 'EVENT'} ${it.id.padEnd(26)} ${it.from.padEnd(10)} ${it.channel.padEnd(8)} ${it.stream.padEnd(8)} ${it.kind}${tag}${files}${subj}`);
  }
  const base = items.filter((i) => !i.branch);
  const played = (b: string) => [...base, ...items.filter((i) => i.branch === b)];
  console.log('\nSUMMARY');
  console.log(`  by source: ${JSON.stringify(count(items, (i) => i.source))}`);
  for (const b of ['coached', 'not_coached']) {
    const p = played(b);
    console.log(`  if ${b}: ${p.length} items; by stream/channel ${JSON.stringify(count(p.filter((i) => i.type === 'event'), (i) => `${i.stream}/${i.channel}`))}; asks by channel ${JSON.stringify(count(p.filter((i) => i.type === 'ask'), (i) => i.channel))}`);
  }
  console.log(`  branch decision point: ${firstBranch ? `${local(DECIDE_BY)} Lagos, before ${firstBranch.id}` : 'none'}`);
  console.log(`  history files attached on attach_history: ${historyFiles().length}`);
  console.log(`  attachments missing from pack/: ${missing.length ? missing.join(', ') : 'none'}`);
}

main().catch((e) => { console.error(e?.stack ?? e); process.exit(1); });
