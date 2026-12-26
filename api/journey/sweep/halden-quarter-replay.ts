/**
 * THE HALDEN QUARTER, REPLAYED THROUGH THE PRODUCT (test harness, not product code).
 *
 * Reads tests/halden-quarter/pack/manifest.json and, in time order, moves the bed's clock to each event,
 * then sends it the way the person would: WhatsApp (text, photos, documents, voice notes) to Groundwork's
 * number, or an email to the organisation's assistant address. Everything Groundwork sends back, to anyone,
 * is written to tests/halden-quarter/evidence/run/.
 *
 *   source ../tests/hq-env.sh && npx ts-node -T journey/sweep/halden-quarter-replay.ts --weeks 1-2 [--fast]
 */
import * as fs from 'fs';
import * as path from 'path';
import { theBed } from './the-test-bed';
import { sendWhatsApp, moveTheClock, sentToNumber, mailTo } from './bed-lib';

const ROOT = path.join(__dirname, '..', '..', '..', 'tests', 'halden-quarter');
const PACK = path.join(ROOT, 'pack');
const OUT = path.join(ROOT, 'evidence', 'run');
const ORG_SLUG = 'halden-abuja-office-test';
const CAST: Record<string, { phone: string; email: string }> = {
  lead: { phone: '+2347000100001', email: 'ebele@halden-abuja.test' },
  patience: { phone: '+2347000100002', email: 'patience@halden-abuja.test' },
  musa: { phone: '+2347000100003', email: 'musa@halden-abuja.test' },
  chinedu: { phone: '+2347000100004', email: 'chinedu@halden-abuja.test' },
  zainab: { phone: '+2347000100005', email: 'zainab@halden-abuja.test' },
  ibrahim: { phone: '+2347000100006', email: 'ibrahim@halden-abuja.test' },
  abubakar: { phone: '+2347000100007', email: 'abubakar@halden-abuja.test' },
  amal: { phone: '+2347000100008', email: 'amal@halden-abuja.test' },
  cement: { phone: '+2347000100009', email: 'tunde@halden-cement.test' },
  fertilizer: { phone: '+2347000100010', email: 'ngozi@halden-fertilizer.test' },
  sugar: { phone: '+2347000100011', email: 'garba@halden-sugar.test' },
};
const MIME: Record<string, [type: 'image' | 'document' | 'audio', mime: string]> = {
  '.jpg': ['image', 'image/jpeg'], '.jpeg': ['image', 'image/jpeg'], '.png': ['image', 'image/png'],
  '.pdf': ['document', 'application/pdf'], '.csv': ['document', 'text/csv'],
  '.xlsx': ['document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.eml': ['document', 'message/rfc822'], '.ogg': ['audio', 'audio/ogg; codecs=opus'],
};

const args = process.argv.slice(2);
const arg = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const [w0, w1] = (arg('--weeks') ?? '1-13').split('-').map(Number);
const fast = args.includes('--fast');
const only = arg('--only');
const before = arg('--before');
const from = arg('--from');

async function everythingSentSince(bed: ReturnType<typeof theBed>, since: Record<string, number>) {
  const out: Record<string, any[]> = {};
  for (const [who, c] of Object.entries(CAST)) {
    const got = await sentToNumber(bed, c.phone, since[who] ?? 0);
    if (got.length) out[who] = got;
    if (got.length) since[who] = got[got.length - 1].n;
  }
  return out;
}

async function main() {
  const bed = theBed();
  fs.mkdirSync(OUT, { recursive: true });
  const m = JSON.parse(fs.readFileSync(path.join(PACK, 'manifest.json'), 'utf8'));
  const events = (m.events as any[]).filter((e) => e.week >= w0 && e.week <= (w1 ?? w0) && (!only || e.id === only) && (!before || new Date(e.at) < new Date(before)) && (!from || new Date(e.at) >= new Date(from))).sort((a, b) => a.at.localeCompare(b.at));
  const sincePath = path.join(OUT, 'since.json');
  const since: Record<string, number> = fs.existsSync(sincePath) ? JSON.parse(fs.readFileSync(sincePath, 'utf8')) : {};
  const mailSeen = new Set<string>(fs.existsSync(path.join(OUT, 'mail-seen.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'mail-seen.json'), 'utf8')) : []);
  const log = (rec: unknown) => fs.appendFileSync(path.join(OUT, 'events.jsonl'), JSON.stringify(rec) + '\n');

  for (const e of events) {
    const t0 = Date.now();
    const clock = await moveTheClock(bed, { to: new Date(e.at).toISOString(), ...(fast ? { skip: ['PatternsCron', 'ReportsService', 'synthesisBackstop'] } : {}) });
    /* What Groundwork sent anyone while the clock moved (reminders, the lead's morning, alerts). */
    const unprompted = await everythingSentSince(bed, since);
    const who = CAST[e.from];
    const sent: any[] = [];
    if (e.channel === 'email') {
      const attachments = (e.attachments ?? []).map((a: string) => ({ filename: path.basename(a), contentType: (MIME[path.extname(a).toLowerCase()] ?? ['document', 'application/octet-stream'])[1], contentBase64: fs.readFileSync(path.join(PACK, a)).toString('base64') }));
      const res = await fetch(`${bed.api}/dev/inbound-mail`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: who.email, organizationSlug: ORG_SLUG, subject: e.email_subject ?? '', text: e.text, attachments }) });
      sent.push({ email: res.status, body: await res.text().catch(() => '') });
      await new Promise((r) => setTimeout(r, 45_000));
    } else {
      const files: string[] = e.attachments ?? [];
      if (!files.length || (e.text && files.every((f) => MIME[path.extname(f).toLowerCase()]?.[0] === 'audio'))) {
        if (e.text) { const r = await sendWhatsApp(bed, who.phone, e.text, { wait: { quietMs: 8000, maxMs: 120_000 } }); sent.push({ text: e.text, status: r.status }); }
      }
      for (const [i, f] of files.entries()) {
        const [type, mime] = MIME[path.extname(f).toLowerCase()] ?? ['document', 'application/octet-stream'];
        const caption = type !== 'audio' && i === 0 && e.text ? e.text : undefined;
        const r = await sendWhatsApp(bed, who.phone, { type, file: path.join(PACK, f), mime, ...(caption ? { caption } : {}) }, { wait: { quietMs: 8000, maxMs: 180_000 } });
        sent.push({ file: f, type, caption: caption ?? null, status: r.status });
      }
    }
    const replies = await everythingSentSince(bed, since);
    /* New mail anyone got. */
    const mail: Record<string, any[]> = {};
    for (const [k, c] of Object.entries(CAST)) {
      const got = (await mailTo(bed, c.email).catch(() => [])) as any[];
      const fresh = got.filter((g) => !mailSeen.has(`${g.received}|${g.subject}`));
      fresh.forEach((g) => mailSeen.add(`${g.received}|${g.subject}`));
      if (fresh.length) mail[k] = fresh.map((g) => ({ received: g.received, subject: g.subject, text: (g.text ?? '').slice(0, 6000), links: g.links }));
    }
    log({ id: e.id, at: e.at, from: e.from, stream: e.stream, kind: e.kind, clock: (clock as any)?.error ?? 'moved', unprompted, sent, replies, mail, seconds: Math.round((Date.now() - t0) / 1000) });
    fs.writeFileSync(sincePath, JSON.stringify(since));
    fs.writeFileSync(path.join(OUT, 'mail-seen.json'), JSON.stringify([...mailSeen]));
    console.log(`${e.id} ${e.from} ${Math.round((Date.now() - t0) / 1000)}s replies:${Object.values(replies).flat().length}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
