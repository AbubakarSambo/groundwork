/** THE APP'S OWN ROUTES, as the screens call them. */
const API = process.env.API ?? 'http://localhost:3000/api/v1';

export async function http(path: string, o: { method?: string; body?: any; token?: string; retries?: number } = {}): Promise<any> {
  const retries = o.retries ?? 4;
  try {
    const res = await fetch(`${API}${path}`, {
      method: o.method ?? (o.body !== undefined ? 'POST' : 'GET'),
      headers: { 'content-type': 'application/json', ...(o.token ? { authorization: `Bearer ${o.token}` } : {}) },
      ...(o.body !== undefined ? { body: JSON.stringify(o.body) } : {}),
    });
    const text = await res.text();
    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
    if (!res.ok) { const e: any = new Error(`${res.status} ${path} :: ${JSON.stringify(json)?.slice(0, 350)}`); e.status = res.status; throw e; }
    return json && typeof json === 'object' && 'success' in json && 'data' in json ? json.data : json;
  } catch (e: any) {
    /* THE LOGIN THROTTLE IS A MINUTE, NOT FIVE SECONDS. Six shards signing in at once trip it, and
       a 5s retry just trips it again - so a 429 waits out the window and everything else does not. */
    if (retries > 0 && /429|Too many tries/i.test(e.message ?? '')) {
      await new Promise((r) => setTimeout(r, 65000));
      return http(path, { ...o, retries: retries - 1 });
    }
    if (retries > 0 && /fetch failed|ECONN|socket|timeout|503/i.test(e.message ?? '')) {
      await new Promise((r) => setTimeout(r, 5000));
      return http(path, { ...o, retries: retries - 1 });
    }
    throw e;
  }
}

/*
 * THE RUNS GO THROUGH THE ROUTE PEOPLE USE. Hafsah, 28 September 2026: the screen sends every
 * message through the streamed route, and until today this runner used the plain one, so the runs
 * measured a route nobody used. The streamed route now runs the plain route's own code; this reads
 * it the way ChatPage does: the draft arrives in pieces, and `done` carries the reply the screen is
 * left showing, which is what is stored. ROUTE=plain keeps the old route, for comparison only.
 */
export const ROUTE = process.env.ROUTE === 'plain' ? 'plain' : 'streamed';
/* `answering` is the last thing on their screen, as ChatPage sends it: without it the same words twice running are a second press, and the old reply
   comes back (2 January 2027: one question was "asked" 17 times to somebody who kept saying "I do not know."). */
export async function send(checkInId: string, message: string, token: string, answering: string, retries = 3): Promise<any> {
  const body = answering ? { message, answering } : { message };
  if (ROUTE === 'plain') return http(`/check-ins/${checkInId}/messages`, { method: 'POST', token, body, retries });
  try {
    const res = await fetch(`${API}/check-ins/${checkInId}/messages/stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) { const e: any = new Error(`${res.status} /messages/stream :: ${(await res.text()).slice(0, 350)}`); e.status = res.status; throw e; }
    const text = await res.text();
    let done: any = null;
    for (const line of text.split('\n')) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6).trim();
      if (!data || data === '[DONE]') continue;
      let evt: any; try { evt = JSON.parse(data); } catch { continue; }
      if (evt?.type === 'error') throw new Error(`stream error: ${evt.code ?? ''} ${evt.message ?? ''}`);
      if (evt?.type === 'done') done = evt;
    }
    if (!done) throw new Error('stream ended with no done event');
    return done;
  } catch (e: any) {
    if (retries > 0 && /429|Too many tries/i.test(e.message ?? '')) { await new Promise((r) => setTimeout(r, 65000)); return send(checkInId, message, token, answering, retries - 1); }
    if (retries > 0 && /fetch failed|ECONN|socket|timeout|503/i.test(e.message ?? '')) { await new Promise((r) => setTimeout(r, 5000)); return send(checkInId, message, token, answering, retries - 1); }
    throw e;
  }
}
