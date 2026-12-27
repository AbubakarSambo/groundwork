/**
 * THE WHATSAPP RECORDER (user journey sweep, 7 October 2026). Meta's Graph API, on this computer.
 *
 * The API is started with WHATSAPP_GRAPH_BASE_URL pointing here, so every message Groundwork sends goes
 * here and to nobody's phone. It keeps what was sent, in order, and is read over HTTP by `bed.ts` and by
 * tests. It also serves media (a photo or a document a person "sends") the way Meta does, so the API can
 * fetch it.
 *
 *   POST /graph/<phoneNumberId>/messages      what the API calls to send (recorded); a document carries the id of a file uploaded before
 *   POST /graph/<phoneNumberId>/media         a file the API uploads before it sends it as a document (multipart, as Meta takes it)
 *   GET  /graph/<phoneNumberId>               "is it connected": the test number's name
 *   GET  /graph/<media id>, GET /file/<id>    media the API fetches
 *   GET  /_sent?to=+254...&since=<n>          what was sent (to one number, after sequence number n)
 *   GET  /_mark                               the sequence number now, to read "since" from
 *   POST /_clear                              forget everything
 *   POST /_media {name,mime,base64}           make a piece of media; answers its id
 *
 * Run by `bed.ts up`, or by hand:  SWEEP=a npx ts-node -T journey/sweep/recorder.ts
 */
import * as http from 'http';
import * as crypto from 'crypto';
import { TEMPLATES, fill } from '../../src/modules/whatsapp/a-message-outside-the-window';
import { TEST_WHATSAPP, theBed } from './the-test-bed';

export interface Recorded { n: number; at: string; to: string; kind: 'text' | 'template' | 'interactive' | 'image' | 'document' | 'other'; text: string; template?: string; phoneNumberId: string; authorizedAs: string; raw: unknown; /** A document's file, fetched at /file/<id>. */ file?: { id: string; filename: string; mime: string; size: number } }

/** The file in a multipart upload: its name, its type and its bytes. Null when there is none. */
function theFileIn(body: Buffer, contentType: string): { filename: string; mime: string; bytes: Buffer } | null {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType);
  if (!boundary) return null;
  const sep = Buffer.from(`--${boundary[1] ?? boundary[2]}`);
  let at = body.indexOf(sep);
  while (at >= 0) {
    const next = body.indexOf(sep, at + sep.length);
    if (next < 0) break;
    const part = body.subarray(at + sep.length + 2, next - 2);
    const split = part.indexOf('\r\n\r\n');
    const head = part.subarray(0, split).toString('utf8');
    const name = /filename="([^"]*)"/.exec(head);
    if (name) return { filename: name[1], mime: /content-type:\s*([^\r\n]+)/i.exec(head)?.[1]?.trim() ?? 'application/octet-stream', bytes: Buffer.from(part.subarray(split + 4)) };
    at = next;
  }
  return null;
}

export function startRecorder(port: number): Promise<http.Server> {
  const sent: Recorded[] = [];
  const media = new Map<string, { buffer: Buffer; mime: string; filename?: string }>();
  const bytes = (req: http.IncomingMessage) => new Promise<Buffer>((ok) => { const b: Buffer[] = []; req.on('data', (c) => b.push(c)); req.on('end', () => ok(Buffer.concat(b))); });
  const read = async (req: http.IncomingMessage) => (await bytes(req)).toString('utf8');
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const json = (code: number, v: unknown) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(v)); };
    try {
      if (req.method === 'POST' && /\/media$/.test(url.pathname)) {
        const f = theFileIn(await bytes(req), String(req.headers['content-type'] ?? ''));
        if (!f) return json(400, { error: { message: 'No file in the upload' } });
        const id = `media-${crypto.randomBytes(6).toString('hex')}`;
        media.set(id, { buffer: f.bytes, mime: f.mime, filename: f.filename });
        return json(200, { id });
      }
      if (req.method === 'POST' && /\/messages$/.test(url.pathname)) {
        const body = JSON.parse((await read(req)) || '{}');
        let kind: Recorded['kind'] = 'other'; let text = ''; let template: string | undefined;
        if (body.type === 'text') { kind = 'text'; text = body.text?.body ?? ''; }
        else if (body.type === 'template') {
          kind = 'template'; template = body.template?.name;
          const params: string[] = (body.template?.components?.[0]?.parameters ?? []).map((p: any) => p.text);
          const t = Object.values(TEMPLATES).find((x) => x.name === template);
          text = t ? fill(t.body, params) : `[template ${template}] ${params.join(' | ')}`;
        } else if (body.type === 'interactive') {
          kind = 'interactive';
          const rows = body.interactive?.action?.sections?.flatMap((s: any) => s.rows) ?? [];
          const buttons = body.interactive?.action?.buttons?.map((b: any) => ({ title: b.reply?.title })) ?? [];
          text = `${body.interactive?.body?.text ?? ''}\n${[...rows, ...buttons].map((r: any) => `[${r.title}]`).join(' ')}`.trim();
        } else if (body.type === 'image' || body.type === 'document') { kind = body.type; text = body[body.type]?.caption ?? ''; }
        const held = (body.type === 'image' || body.type === 'document') ? media.get(String(body[body.type]?.id ?? '')) : undefined;
        if ((body.type === 'image' || body.type === 'document') && body[body.type]?.id && !held) return json(400, { error: { message: 'Unknown media id' } });
        const n = sent.length + 1;
        const file = held ? { id: String(body[body.type].id), filename: String(body[body.type]?.filename ?? held.filename ?? ''), mime: held.mime, size: held.buffer.length } : undefined;
        sent.push({ n, at: new Date().toISOString(), to: `+${String(body.to).replace(/^\+/, '')}`, kind, text, template, phoneNumberId: url.pathname.split('/').slice(-2)[0], authorizedAs: String(req.headers.authorization ?? ''), raw: body, ...(file ? { file } : {}) });
        return json(200, { messaging_product: 'whatsapp', messages: [{ id: `wamid.out.${n}` }] });
      }
      if (req.method === 'GET' && url.pathname === '/_sent') {
        const to = url.searchParams.get('to'); const since = Number(url.searchParams.get('since') ?? 0);
        const digits = (v: string) => v.replace(/\D/g, '');
        return json(200, sent.filter((s) => s.n > since && (!to || digits(s.to) === digits(to))));
      }
      if (req.method === 'GET' && url.pathname === '/_mark') return json(200, { mark: sent.length });
      if (req.method === 'POST' && url.pathname === '/_clear') { const n = sent.length; sent.length = 0; return json(200, { cleared: n }); }
      if (req.method === 'POST' && url.pathname === '/_media') {
        const b = JSON.parse((await read(req)) || '{}');
        const id = `media-${crypto.randomBytes(6).toString('hex')}`;
        media.set(id, { buffer: Buffer.from(b.base64, 'base64'), mime: b.mime ?? 'application/octet-stream' });
        return json(200, { id });
      }
      if (req.method === 'GET' && url.pathname === '/_health') return json(200, { ok: true, sent: sent.length });
      const asked = url.pathname.match(/\/graph\/(media-[\w-]+)$/);
      if (req.method === 'GET' && asked) {
        const f = media.get(asked[1]);
        return f ? json(200, { url: `http://127.0.0.1:${port}/file/${asked[1]}`, mime_type: f.mime, file_size: f.buffer.length }) : json(404, {});
      }
      const file = url.pathname.match(/\/file\/(media-[\w-]+)$/);
      if (req.method === 'GET' && file && media.get(file[1])) { res.setHeader('content-type', media.get(file[1])!.mime); return void res.end(media.get(file[1])!.buffer); }
      const number = url.pathname.match(/\/graph\/(\d+)$/);
      if (req.method === 'GET' && number) {
        return json(200, { display_phone_number: TEST_WHATSAPP.displayNumber, verified_name: 'Groundwork', id: number[1] });
      }
      json(404, {});
    } catch (e: any) { json(500, { error: String(e?.message ?? e) }); }
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (require.main === module) {
  const bed = theBed();
  startRecorder(bed.recorderPort).then(() => console.log(`WhatsApp recorder for copy ${bed.name} on ${bed.recorder}`));
}
