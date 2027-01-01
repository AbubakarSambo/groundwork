import { execFile } from 'child_process';
import * as path from 'path';

/*
 * THE FAST CONNECT TIMEOUT KEEPS CONNECTIONS REUSED (month run 11, R11-11). Two model calls failed with "read EADDRNOTAVAIL", which
 * reads like the computer running out of local ports, as if every call opened a new socket since the connect timeout was set on Node's
 * fetch (a-connection-opens-within). It does not: the Agent that replaces Node's own is built the same way, with keep-alive, and 50
 * calls open as few sockets through it as through Node's own. Proved on Node's real fetch in processes of their own, because Jest gives
 * each file its own global and Node's fetch keeps its pool on the process's.
 */
const SCRIPT = (dispatcher: 'nodes-own' | 'three-seconds', pattern: 'one-after-another' | 'ten-at-once') => `
  const http = require('http');
  require('ts-node').register({ transpileOnly: true });
  const { aConnectionOpensWithin, A_CONNECTION_OPENS_WITHIN_MS } = require(${JSON.stringify(path.join(__dirname, 'a-connection-opens-within.ts'))});
  (async () => {
    let opened = 0;
    const server = http.createServer((req, res) => { req.resume(); req.on('end', () => setTimeout(() => res.end('{"ok":true}'), 20)); });
    server.on('connection', () => opened++);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    if (${JSON.stringify(dispatcher)} === 'three-seconds') await aConnectionOpensWithin(A_CONNECTION_OPENS_WITHIN_MS, 600_000);
    const call = () => fetch(url, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } }).then((r) => r.text());
    if (${JSON.stringify(pattern)} === 'ten-at-once') for (let i = 0; i < 5; i++) await Promise.all(Array.from({ length: 10 }, call));
    else for (let i = 0; i < 50; i++) await call();
    console.log(JSON.stringify({ opened }));
    process.exit(0);
  })();`;

const socketsFor50Calls = (dispatcher: 'nodes-own' | 'three-seconds', pattern: 'one-after-another' | 'ten-at-once'): Promise<number> =>
  new Promise((resolve, reject) =>
    execFile(process.execPath, ['-e', SCRIPT(dispatcher, pattern)], { timeout: 20_000, cwd: path.join(__dirname, '..', '..', '..') }, (e, stdout) =>
      e ? reject(e) : resolve(JSON.parse(stdout.trim().split('\n').pop() as string).opened)));

describe('fifty calls to the model reuse their connections', () => {
  it('one after another, they share one or two sockets, as with Node\'s own Agent', async () => {
    const own = await socketsFor50Calls('nodes-own', 'one-after-another');
    const set = await socketsFor50Calls('three-seconds', 'one-after-another');
    expect(set).toBeLessThanOrEqual(2);
    expect(set).toBe(own);
  }, 30_000);

  it('ten at a time, they open no more sockets than Node\'s own Agent does', async () => {
    const own = await socketsFor50Calls('nodes-own', 'ten-at-once');
    const set = await socketsFor50Calls('three-seconds', 'ten-at-once');
    expect(set).toBeLessThanOrEqual(20);
    /* Changed 1 January 2027: it asked for the same number, and failed in a busy full run where Node's own opened 20 and ours 19. Fewer is as good. */
    expect(set).toBeLessThanOrEqual(own);
  }, 30_000);
});
