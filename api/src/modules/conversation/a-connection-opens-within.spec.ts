import { execFile } from 'child_process';
import * as net from 'net';
import * as path from 'path';
import { BACKOFF_MS, tryAgainIfItIsJustBusy } from './anthropic.service';

/*
 * A CONNECTION THAT HAS NOT OPENED IN THREE SECONDS IS DEAD (channels month, run 8). About one connection in fifteen to Google never
 * opened, and each waited ten seconds, so three tries failed Kevin's answer.
 */
describe('a connection that does not open is given up in three seconds and tried again at once', () => {
  /*
   * Proved on Node's real fetch, in a process of its own: Jest gives each file its own global, and Node's fetch keeps its connections on
   * the process's. The server takes the connection and never answers its handshake, as a dropped connect looks from here.
   */
  it('a real fetch to a connection that never opens fails at three seconds, not ten, as a connect timeout', async () => {
    const held: net.Socket[] = [];
    const server = net.createServer((s) => { held.push(s); });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const port = (server.address() as net.AddressInfo).port;
    const script = `
      require('ts-node').register({ transpileOnly: true });
      const { aConnectionOpensWithin, A_CONNECTION_OPENS_WITHIN_MS } = require(${JSON.stringify(path.join(__dirname, 'a-connection-opens-within.ts'))});
      const { whatWentWrong } = { whatWentWrong: (e) => { const p = []; for (let x = e; x; x = x.cause) p.push((x.code ? x.code + ' ' : '') + x.message); return p.join(', because '); } };
      (async () => {
        const set = await aConnectionOpensWithin(A_CONNECTION_OPENS_WITHIN_MS, 600_000);
        const t0 = Date.now();
        const err = await fetch('https://127.0.0.1:${port}/').then(() => null, (e) => e);
        console.log(JSON.stringify({ set, took: Date.now() - t0, said: whatWentWrong(err) }));
      })();`;
    try {
      const out: string = await new Promise((resolve, reject) => execFile(process.execPath, ['-e', script], { timeout: 20_000 }, (e, stdout) => (e ? reject(e) : resolve(stdout))));
      const r = JSON.parse(out.trim().split('\n').pop() as string);
      expect(r.set).toBe(true);
      expect(r.said).toMatch(/^fetch failed, because UND_ERR_CONNECT_TIMEOUT Connect Timeout Error .*timeout: 3000ms/);
      expect(r.took).toBeGreaterThanOrEqual(2_900);
      expect(r.took).toBeLessThan(6_000);
    } finally {
      held.forEach((s) => s.destroy());
      await new Promise<void>((r) => server.close(() => r()));
    }
  }, 30_000);

  /* The 20-day rebuild on 3ec7c5025: the synthesis was given 480 seconds and cut at undici's own 300 ("stream timeout after 300000"). */
  it('a stream is waited for as long as the call\'s deadline, which is the one clock: a body that stalls ends at that deadline, not at undici\'s own', async () => {
    const http = await import('http');
    const server = http.createServer((_q, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.write('a'); });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const port = (server.address() as net.AddressInfo).port;
    const script = `
      require('ts-node').register({ transpileOnly: true });
      const { aConnectionOpensWithin } = require(${JSON.stringify(path.join(__dirname, 'a-connection-opens-within.ts'))});
      (async () => {
        await aConnectionOpensWithin(3000, 1500);
        const t0 = Date.now();
        const err = await fetch('http://127.0.0.1:${port}/').then((r) => r.text()).then(() => null, (e) => e);
        console.log(JSON.stringify({ took: Date.now() - t0, code: err && (err.cause && err.cause.code || err.code) }));
      })();`;
    try {
      const out: string = await new Promise((resolve, reject) => execFile(process.execPath, ['-e', script], { timeout: 20_000 }, (e, stdout) => (e ? reject(e) : resolve(stdout))));
      const r = JSON.parse(out.trim().split('\n').pop() as string);
      expect(r.code).toBe('UND_ERR_BODY_TIMEOUT');
      expect(r.took).toBeGreaterThanOrEqual(1_400);
      expect(r.took).toBeLessThan(5_000);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((r) => server.close(() => r()));
    }
  }, 30_000);

  it('the model service gives the transport its longest call deadline, the same value its client stops a call at', async () => {
    const opens = await import('./a-connection-opens-within');
    const spy = jest.spyOn(opens, 'aConnectionOpensWithin').mockResolvedValue(true);
    const { AnthropicService } = await import('./anthropic.service');
    const svc = new AnthropicService({ get: () => undefined } as any);
    (svc as any).probeTheEngine = jest.fn(async () => undefined);
    await svc.onApplicationBootstrap();
    expect(svc.theLongestCall).toBe(480_000);
    expect(spy).toHaveBeenCalledWith(3_000, svc.theLongestCall);
    expect((svc as any).client.apiClient.clientOptions.httpOptions.timeout).toBe(svc.theLongestCall);
    spy.mockRestore();
  });

  const dropped = () => Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('Connect Timeout Error'), { code: 'UND_ERR_CONNECT_TIMEOUT' }) });

  it('a call whose connection never opened is asked again at once, within the retries it already has', async () => {
    let tries = 0;
    const t0 = Date.now();
    const out = await tryAgainIfItIsJustBusy(async () => { tries++; if (tries < 3) throw dropped(); return 'answered'; });
    expect(out).toBe('answered');
    expect(tries).toBe(3);
    expect(Date.now() - t0).toBeLessThan(BACKOFF_MS[0]);
  });

  it('is never tried a fourth time', async () => {
    let tries = 0;
    await expect(tryAgainIfItIsJustBusy(async () => { tries++; throw dropped(); })).rejects.toThrow('fetch failed');
    expect(tries).toBe(BACKOFF_MS.length + 1);
  });
});
