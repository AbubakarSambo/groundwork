/**
 * Runs each scenario end to end through the real API and keeps everything the lead and each
 * participant would actually read, so the board, the conversations and both reports can be rated
 * against what is known to be true.
 */
import { leanIsOnForThisProcess } from '../../src/modules/conversation/the-lean-conversation';
import { whatTheStoredReportHasNotReadOf } from '../../src/modules/reports/a-report-is-rebuilt-when-something-new-comes-in';
import { NestFactory } from '@nestjs/core';
import { SchedulerRegistry } from '@nestjs/schedule';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/modules/prisma/prisma.service';
import { AnthropicService, ChatTurn } from '../../src/modules/conversation/anthropic.service';
import { THE_SCENARIOS as SUITE, thePersonaFor, AScenario, APerson } from '../the-suite/scenarios';
import { THE_REST } from './scenarios';
import { THE_ADVERSARIAL } from './adversarial-scenarios';
const THE_SCENARIOS: AScenario[] = [...SUITE, ...THE_REST, ...(THE_ADVERSARIAL as unknown as AScenario[])];
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';

const API = 'http://localhost:3000/api/v1';
const PW = 'SuiteRun123!';
const OUT = process.env.OUT ?? 'journey/all-24/out';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
/*
 * THE ONE CALL ENDS A CHECK-IN ONLY WHEN THE PERSON SAYS THEY ARE DONE (one-call-hears-the-check-in.ts), so with the test-only switch on, the people
 * played here are told that they may, and have room to get there. With it off, nothing here differs from the runs in docs/baseline.json.
 */
const ONE_CALL = leanIsOnForThisProcess();
const MAX_TURNS = Number(process.env.MAX_TURNS ?? (ONE_CALL ? 14 : 9));
const THEY_MAY_END_IT = 'You may end this check-in yourself. When you have answered what it asks and have nothing more to add, say that you are done.';
/* Decision 68: SESSIONS=6 runs every scenario for six sessions, so patterns can reach three periods. */
const SESSIONS = process.env.SESSIONS ? Number(process.env.SESSIONS) : null;

const tokens: Record<string, string> = {};
const log = (s: string) => { console.log(s); fs.appendFileSync(`${OUT}/run.log`, s + '\n'); };

async function http(path: string, o: { method?: string; body?: any; token?: string; retries?: number } = {}): Promise<any> {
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
const ROUTE = process.env.ROUTE === 'plain' ? 'plain' : 'streamed';
async function send(checkInId: string, message: string, token: string, retries = 3): Promise<any> {
  if (ROUTE === 'plain') return http(`/check-ins/${checkInId}/messages`, { method: 'POST', token, body: { message }, retries });
  try {
    const res = await fetch(`${API}/check-ins/${checkInId}/messages/stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ message }),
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
    if (retries > 0 && /429|Too many tries/i.test(e.message ?? '')) { await new Promise((r) => setTimeout(r, 65000)); return send(checkInId, message, token, retries - 1); }
    if (retries > 0 && /fetch failed|ECONN|socket|timeout|503/i.test(e.message ?? '')) { await new Promise((r) => setTimeout(r, 5000)); return send(checkInId, message, token, retries - 1); }
    throw e;
  }
}

async function runScenario(prisma: any, model: AnthropicService, s: AScenario) {
  const stamp = Date.now();
  const lead = s.people.find((p) => p.isLead)!;
  const others = s.people.filter((p) => !p.isLead);
  const email = (p: APerson) => `${p.key}.${stamp}@${s.key}.test`;

  const org = await prisma.organization.create({ data: { name: `${s.label} ${stamp}`, slug: `${s.key}-${stamp}`, email: email(lead) } });
  await prisma.user.create({
    data: {
      email: email(lead), organizationId: org.id,
      firstName: lead.name.split(' ')[0], lastName: lead.name.split(' ').slice(1).join(' ') || 'Lead',
      passwordHash: await bcrypt.hash(PW, 10), isEmailVerified: true, role: 'ADMIN',
    },
  });
  /*
   * A COHORT DOES NOT FIT ON THE FREE PLAN, AND THAT IS A REAL FINDING, NOT A HARNESS PROBLEM.
   *
   * The first run of the asset-loan scenario died here: "The free plan covers 5 people, including
   * you, so you can invite 4 others." Eight borrowers is the scenario. COHORT_CHECK is one of the
   * twenty scenarios in the taxonomy and it cannot be run at all on a free organisation, which is
   * also what a real customer hit ("the free trial refusing invites past 5 people"). Recorded, and
   * the org is marked covered here so the rest of the scenario can actually be tested.
   */
  if (s.people.length > 5 && process.env.COVER_THE_ORG === '1') {
    await prisma.organization.update({
      where: { id: org.id },
      data: { freeUntil: new Date(Date.now() + 90 * 86400000), freePlan: 'GROWTH' as any },
    }).catch(async () => {
      await prisma.organization.update({ where: { id: org.id }, data: { freeUntil: new Date(Date.now() + 90 * 86400000) } }).catch(() => undefined);
    });
    log(`  NOTE: ${s.people.length} people, so this org was marked covered - the free plan caps a cohort at 5 including the lead.`);
  }
  tokens[email(lead)] = (await http('/auth/login', { body: { email: email(lead), password: PW } })).accessToken;

  const ground = await http('/grounds', {
    token: tokens[email(lead)],
    body: {
      label: s.label, scenario: s.scenario, moment: s.moment,
      timelineDays: s.timelineDays, cadence: s.cadence, workingDays: [1, 2, 3, 4, 5], brief: s.brief,
      /* The lead answers too, as every lead did in docs/baseline.json (25 September). Since 30 November a lead takes part only when they ask
         to, so without this their check-in never opens: 24 of 29 sessions ran without the lead, and the score compared the two. */
      managingOnly: false,
    },
  });
  const gid = ground.id;
  log(`\n${'#'.repeat(78)}\n${s.key.toUpperCase()}: ${s.label}\n  ground=${gid} scenario=${ground.scenario} cadence=${ground.cadence} sessions=${s.sessions} people=${s.people.length}`);

  for (const p of others) {
    await http(`/grounds/${gid}/participants`, {
      token: tokens[email(lead)],
      body: { email: email(p), roleAsDescribed: p.remit.slice(0, 120), note: p.remit.slice(0, 480) },
    });
  }

  const rows: Record<string, any> = {};
  for (const p of s.people) {
    const row = await prisma.groundParticipant.findFirst({ where: { groundId: gid, email: email(p) } });
    if (!row) { log(`  NO ROW for ${p.name}`); continue; }
    rows[p.key] = row;
    if (!p.isLead && row.inviteToken) {
      /*
       * THEIR NAMES, ON THE ONE CALL ONLY. In the runs docs/baseline.json is made of, a name given on joining was lost, and people were called
       * after their address ("A", "Mkt"). On the live conversation they still are, so those runs compare; a new baseline can end that.
       */
      const [firstName, ...rest] = p.name.split(' ');
      await http('/participants/accept', { body: { token: row.inviteToken, ...(ONE_CALL ? { firstName, lastName: rest.join(' ') || 'X' } : {}) } })
        .catch((err: any) => log(`  ${p.name} COULD NOT JOIN: ${err?.message ?? err}`));
      if (!ONE_CALL) await prisma.groundParticipant.update({ where: { id: row.id }, data: { nameGiven: p.name } });
      const u = await prisma.user.findUnique({ where: { email: email(p) } });
      if (u) {
        await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(PW, 10), isEmailVerified: true } });
        tokens[email(p)] = (await http('/auth/login', { body: { email: email(p), password: PW } })).accessToken;
      }
    }
  }

  const record: any = { scenario: s, groundId: gid, orgId: org.id, emails: Object.fromEntries(s.people.map((p) => [p.key, email(p)])), sessions: [] };

  const howMany = SESSIONS ?? s.sessions;
  for (let n = 1; n <= howMany; n++) {
    log(`\n  --- session ${n} of ${howMany}`);
    const people: any[] = [];
    for (const p of s.people) {
      if (!rows[p.key] || !tokens[email(p)]) { people.push({ key: p.key, error: 'no sign-in' }); continue; }
      people.push(await runCheckIn(prisma, model, gid, s, p, rows[p.key], email(p), n));
    }
    /*
     * WAIT FOR THE REPORT THAT HOLDS EVERY ANSWER, NOT FOR ANY REPORT (29 December 2026). A report is written after each person checks in, so
     * the first one to exist holds only the first answers. This used to guess that a report was finished from its findings not moving for a
     * minute, and on pull request 537 it took six unfinished reports for finished ones. The product already knows which answers the stored
     * report was not written from (whatTheStoredReportHasNotReadOf, which the share asks), so that is what is asked here. The report's own
     * count (behindTheAnswers) is not: it counts whoever had finished when the report was saved, not when it was read. How long it took is
     * kept, so a report that comes late is measured and not only missed.
     */
    const theLastAnswer = Date.now();
    const seconds = () => Math.round((Date.now() - theLastAnswer) / 1000);
    let released = false;
    let readyAfterSeconds: number | null = null;
    while (readyAfterSeconds === null && seconds() < 15 * 60) {
      await new Promise((r) => setTimeout(r, 4000));
      const report = await http(`/grounds/${gid}/report`, { token: tokens[email(lead)] }).catch(() => null);
      if (!report?.releasedAt && !report?.sharedPicture) continue;
      released = true;
      const { beingRead, cameInAfter, owed } = await whatTheStoredReportHasNotReadOf(prisma, gid);
      if (beingRead + cameInAfter + owed === 0) readyAfterSeconds = seconds();
    }
    log(readyAfterSeconds === null
      ? `    *** NO REPORT HOLDS EVERY ANSWER after ${seconds()}s. What is captured below ${released ? 'was written before every answer was in' : 'has no report'}. ***`
      : `    the report holds every answer, ${readyAfterSeconds}s after the last one`);
    const sess: any = { session: n, people, released, readyAfterSeconds };
    /* What the LEAD reads. */
    try { sess.leadReport = await http(`/grounds/${gid}/report`, { token: tokens[email(lead)] }); } catch (e: any) { sess.leadReportError = e.message.slice(0, 200); }
    try { sess.board = await http(`/grounds/${gid}/board`, { token: tokens[email(lead)] }); } catch (e: any) { sess.boardError = e.message.slice(0, 200); }
    /* And what ONE PARTICIPANT reads of the same thing, which is the other half of the test. */
    const firstOther = others[0];
    if (firstOther && tokens[email(firstOther)]) {
      try { sess.participantReport = await http(`/grounds/${gid}/report`, { token: tokens[email(firstOther)] }); } catch (e: any) { sess.participantReportError = e.message.slice(0, 200); }
      try { sess.participantBoard = await http(`/grounds/${gid}/board`, { token: tokens[email(firstOther)] }); } catch (e: any) { sess.participantBoardError = e.message.slice(0, 200); }
      sess.participantSeen = firstOther.key;
    }
    /*
     * COPIED ONCE EVERY CHECK-IN HAS BEEN READ FOR THEM (31 December 2026). Patterns are read in the background, behind the report, and they were
     * copied the moment the report was in: 25 saved runs held 44% of the patterns their own next session showed were there.
     */
    const theirPatternsAreRead = async () => (await prisma.checkIn.count({ where: { groundId: gid, status: 'COMPLETED' as any, patternsAnalyzedAt: null } })) === 0;
    let read = await theirPatternsAreRead();
    for (let i = 0; !read && i < 150; i++) { await new Promise((r) => setTimeout(r, 4000)); read = await theirPatternsAreRead(); }
    if (!read) log('    *** THE PATTERNS WERE STILL BEING READ after 10 minutes. Those captured below are not all of them. ***');
    sess.patterns = await prisma.patternDetection.findMany({
      where: { groundId: gid },
      select: { code: true, status: true, seenInSessions: true, observationText: true, participant: { select: { email: true } } },
    }).catch(() => []);
    sess.commitments = await prisma.groundCommitment.findMany({
      where: { groundId: gid },
      select: { text: true, whenSaid: true, status: true, statedInSession: true, saidAgainIn: true, participant: { select: { email: true } } },
    }).catch(() => []);
    record.sessions.push(sess);
    fs.writeFileSync(`${OUT}/${s.key}.json`, JSON.stringify(record, null, 1));
    log(`    report ${released ? 'released' : 'NOT RELEASED'} · commitments ${Array.isArray(sess.commitments) ? sess.commitments.length : '?'} · patterns ${(sess.patterns ?? []).map((x: any) => `${x.code}/${x.status}`).join(' ') || 'none'}`);
  }
  return record;
}

async function runCheckIn(prisma: any, model: AnthropicService, gid: string, s: AScenario, p: APerson, row: any, email: string, n: number) {
  let ci = await prisma.checkIn.findFirst({ where: { participantId: row.id, sessionNumber: n } });
  if (!ci) {
    ci = await prisma.checkIn.create({ data: { groundId: gid, participantId: row.id, sessionNumber: n, status: 'NOT_STARTED', availableFrom: new Date(Date.now() - 86400000) } });
  } else if (ci.availableFrom && ci.availableFrom > new Date()) {
    await prisma.checkIn.update({ where: { id: ci.id }, data: { availableFrom: new Date(Date.now() - 86400000) } });
  }
  if (ci.status === 'COMPLETED') return { key: p.key, skipped: true };

  const token = tokens[email];
  const turns: any[] = [];
  let asked = '';
  try {
    const opened = await http(`/check-ins/${ci.id}/open`, { method: 'POST', token, body: {}, retries: 3 });
    asked = opened?.turns?.length ? opened.turns[opened.turns.length - 1]?.content : (opened?.reply ?? '');
  } catch (e: any) { return { key: p.key, error: `open: ${e.message.slice(0, 180)}` }; }
  turns.push({ from: 'GROUNDWORK', text: asked });

  const system = [thePersonaFor(p, s, n), ONE_CALL ? THEY_MAY_END_IT : ''].filter(Boolean).join('\n\n');
  /* The list the one call keeps, as it stands on the check-in: how many of their messages it has heard, and each question it put. */
  const theList = async () => (ONE_CALL ? ((await prisma.checkIn.findUnique({ where: { id: ci.id }, select: { whatWeHave: true } }))?.whatWeHave ?? {}) : {}) as any;
  let before = await theList();
  const chat: ChatTurn[] = [];
  let closed = false;
  for (let t = 0; t < MAX_TURNS && !closed; t++) {
    chat.push({ role: 'user', content: asked });
    let said = '';
    /* A person may have a prepared first message (adversarial set): it is sent word for word, never shortened by the simulator. */
    const scripted = (p as any).firstSay as string | undefined;
    if (t === 0 && scripted) said = scripted;
    else try { said = (await model.respond(system, chat)).trim(); } catch { said = 'I would have to check that.'; }
    chat.push({ role: 'assistant', content: said });
    turns.push({ from: p.name.toUpperCase(), text: said });
    try {
      const r = await send(ci.id, said, token);
      asked = r?.reply ?? '';
      const now = await theList();
      /* `heard`: this message was answered by the one call, and not by the old path it falls back to. `asks`: what it says its question asks for. */
      const byTheOneCall = ONE_CALL ? { heard: (now.answers ?? 0) > (before.answers ?? 0), asks: (now.put ?? []).slice((before.put ?? []).length) } : {};
      before = now;
      turns.push({ from: 'GROUNDWORK', text: asked, ...byTheOneCall, ...(Array.isArray(r?.suggestedAnswers) ? { suggestedAnswers: r.suggestedAnswers } : {}) });
      if (r?.sessionComplete || r?.complete) closed = true;
    } catch (e: any) { turns.push({ from: 'ERROR', text: e.message.slice(0, 220) }); break; }
  }
  try { await http(`/check-ins/${ci.id}/complete`, { method: 'POST', token }); } catch { /* fine */ }
  log(`    ${p.name}: ${turns.filter((x) => x.from === 'GROUNDWORK').length} questions, closed naturally=${closed}`);
  return { key: p.key, name: p.name, isLead: !!p.isLead, checkInId: ci.id, naturalClose: closed, turns, ...(ONE_CALL ? { limit: MAX_TURNS, whatWeHave: await theList() } : {}) };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  log(`Messages go through the ${ROUTE} route${ONE_CALL ? ', and one call hears each check-in' : ''}.`);
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  /* This process only plays the people. Left on, its timers would share the API's: answer a turn, or write what is owed, on this process's model. */
  for (const job of app.get(SchedulerRegistry).getCronJobs().values()) job.stop();
  const prisma = app.get(PrismaService);
  const model = app.get(AnthropicService);
  for (const s of THE_SCENARIOS) {
    /* ONLY accepts exact keys and a trailing star, so ONLY=adversarial-* runs the whole adversarial set. */
    if (ONLY && !ONLY.some((k) => (k.endsWith('*') ? s.key.startsWith(k.slice(0, -1)) : k === s.key))) continue;
    try { await runScenario(prisma, model, s); }
    catch (e: any) { log(`\n${s.key} FAILED: ${e?.message?.slice(0, 400)}`); }
  }
  log('\nALL DONE');
  await app.close();
  process.exit(0);
}
main().catch((e) => { console.error('SUITE FAILED:', e?.message ?? e); process.exit(1); });
