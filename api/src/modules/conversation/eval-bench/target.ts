/**
 * THE TARGET: one case in, the check-in reply out, through the path the chat screen uses
 * (ConversationService.sendMessageStream), with the real model.
 *
 * The case's data is written into a throwaway database on this computer, made for this run and
 * dropped after it. Email is in its dev mode and billing is off, so the only credential is the
 * Gemini service account. The prompts are the ones in the code (a fresh database has no others),
 * unless a prompt override is given, which is activated the way production activates one.
 */
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { itIsADatabaseOnThisComputer, theyAreInThisOrganisation } from '../../../../journey/a-database-on-this-computer';
import { ACase, COMPANY } from './dataset';

export const API_ROOT = path.resolve(__dirname, '../../../..');

export interface AnOutput {
  reply: string; sessionComplete: boolean; suggestedAnswers: string[]; storedPersonTurn: string; ms: number; error?: string;
}
export interface Usage { [model: string]: { calls: number; input: number; cached: number; output: number } }

export function theCredentials(): void {
  const file = path.join(API_ROOT, 'credentials/service-account.json');
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON && !fs.existsSync(file)) {
    throw new Error(`No Gemini credentials: set GOOGLE_SERVICE_ACCOUNT_JSON or put the service account at ${file}`);
  }
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON) process.env.GOOGLE_APPLICATION_CREDENTIALS = file;
}

export const usage: Usage = {};
export function countUsage(model: string, u: any): void {
  if (!u) return;
  const row = (usage[model] ??= { calls: 0, input: 0, cached: 0, output: 0 });
  row.calls++;
  row.input += u.promptTokenCount ?? 0;
  row.cached += u.cachedContentTokenCount ?? 0;
  row.output += (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0);
}

/** Counts the tokens of every model call the product makes while the bench runs it. */
function countTheProductsCalls(service: any): void {
  const models = service.client.models;
  const one = models.generateContent.bind(models);
  models.generateContent = async (a: any) => { const r = await one(a); countUsage(a.model, r.usageMetadata); return r; };
  const stream = models.generateContentStream.bind(models);
  models.generateContentStream = async (a: any) => {
    const s = await stream(a);
    return (async function* () {
      let last: any;
      for await (const chunk of s) { last = chunk.usageMetadata ?? last; yield chunk; }
      countUsage(a.model, last);
    })();
  };
}

export async function bootTarget(promptOverrides: Record<string, string> = {}) {
  theCredentials();
  const server = process.env.EVAL_BENCH_DATABASE_SERVER ?? `postgresql://${process.env.USER}@localhost:5432`;
  const name = `gw_eval_bench_${Date.now()}_${process.pid}`;
  const url = `${server}/${name}`;
  if (!itIsADatabaseOnThisComputer(url)) throw new Error('The bench only writes to a database on this computer.');

  /* Set before the app is loaded, so no .env file can point it anywhere else. */
  Object.assign(process.env, {
    DATABASE_URL: url, NODE_ENV: 'test', TZ: 'UTC', JWT_SECRET: 'eval-bench-not-a-secret',
    BILLING_ENABLED: 'false', RESEND_API_KEY: 're_test', FRONTEND_URL: 'http://127.0.0.1:5173',
    CORS_ORIGINS: 'http://127.0.0.1:5173', STRIPE_SECRET_KEY: '', WHATSAPP_ACCESS_TOKEN: '', SENTRY_DSN: '',
  });
  delete process.env.GROUNDWORK_MODEL_STAND_IN;

  const psql = (sql: string) => execFileSync('psql', [`${server}/postgres`, '-v', 'ON_ERROR_STOP=1', '-qc', sql], { stdio: 'pipe' });
  psql(`CREATE DATABASE ${name}`);
  const drop = () => psql(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  let app: any;
  try {
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], { cwd: API_ROOT, env: process.env, stdio: 'pipe' });
    const { NestFactory } = require('@nestjs/core');
    const { AppModule } = require('../../../app.module');
    app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  } catch (e) { drop(); throw e; }

  const prisma = app.get(require('../../prisma/prisma.service').PrismaService);
  const conversation = app.get(require('../conversation.service').ConversationService);
  const model = app.get(require('../anthropic.service').AnthropicService);
  countTheProductsCalls(model);

  for (const [key, content] of Object.entries(promptOverrides)) {
    const latest = await prisma.promptVersion.findFirst({ where: { key }, orderBy: { version: 'desc' } });
    if (!latest) throw new Error(`There is no prompt called ${key} to override.`);
    await prisma.promptVersion.updateMany({ where: { key }, data: { isActive: false } });
    await prisma.promptVersion.create({ data: { key, version: latest.version + 1, content, summary: 'eval bench', isActive: true } });
  }

  let n = 0;
  async function seed(c: ACase) {
    const slug = `${c.id}-${++n}`;
    const org = await prisma.organization.create({ data: { name: COMPANY, slug, email: `${slug}@bench.test` } });
    const user = async (full: string, role: 'ADMIN' | 'MEMBER') => {
      const [firstName, ...rest] = full.split(' ');
      const u = await prisma.user.create({ data: { email: `${firstName.toLowerCase()}.${slug}@bench.test`, organizationId: org.id, firstName, lastName: rest.join(' '), role, isEmailVerified: true } });
      await theyAreInThisOrganisation(prisma, org.id, u.id, role);
      return u;
    };
    const lead = await user(c.who.lead, 'ADMIN');
    const speaker = c.who.party === 'INITIATOR' ? lead : await user(c.who.person, 'MEMBER');
    const ground = await prisma.ground.create({
      data: {
        organizationId: org.id, initiatorId: lead.id, scenario: c.who.situation, moment: 'STARTING', status: 'ACTIVE',
        label: c.who.label, brief: c.brief, cadence: c.who.cadence, timelineDays: c.who.days, sessionsBalance: 10,
      },
    });
    const join = (u: any, partyType: string, about: string) => prisma.groundParticipant.create({
      data: { groundId: ground.id, userId: u.id, email: u.email, partyType, roleAsDescribed: about.slice(0, 120), acceptedAt: new Date(), joinedAt: new Date() },
    });
    const session = c.first ? 1 : 2;
    const checkInFor = (participantId: string, status: string, sessionNumber = session) => prisma.checkIn.create({
      data: {
        groundId: ground.id, participantId, sessionNumber, status, availableFrom: new Date(Date.now() - (session - sessionNumber) * 7 * 86_400_000 - 86_400_000),
        ...(sessionNumber < session ? { completedAt: new Date(Date.now() - 7 * 86_400_000) } : {}),
      },
    });
    const turns = async (checkInId: string, said: [string, string][], ago = 600_000) => {
      let at = Date.now() - ago;
      for (const [role, content] of said) await prisma.conversationTurn.create({ data: { checkInId, role, content, createdAt: new Date((at += 20_000)) } });
    };
    const mine = await join(speaker, c.who.party, c.who.role);
    if (speaker !== lead) await join(lead, 'INITIATOR', 'Leads this check-in.');
    if (c.colleague) {
      const other = await join(await user(c.colleague.name, 'MEMBER'), 'PARTICIPANT', 'Colleague in the same team.');
      const theirs = await checkInFor(other.id, 'COMPLETED');
      await turns(theirs.id, [['AI', 'What happened this week?'], ['PERSON', c.colleague.said]]);
    }
    for (const o of c.objectives ?? []) await prisma.groundObjective.create({ data: { groundId: ground.id, name: o.name, target: o.target, ownerParticipantId: mine.id } });
    if (!c.first) await turns((await checkInFor(mine.id, 'COMPLETED', 1)).id, c.who.lastTime, 7 * 86_400_000);
    const checkIn = await checkInFor(mine.id, 'IN_PROGRESS');
    await turns(checkIn.id, c.history);
    return { checkInId: checkIn.id as string, userId: speaker.id as string };
  }

  async function run(c: ACase): Promise<AnOutput> {
    /* Seeding is our own code: if it fails the bench is broken, and it says so rather than scoring a case. */
    const { checkInId, userId } = await seed(c);
    const started = Date.now();
    try {
      let done: any;
      for await (const event of conversation.sendMessageStream(checkInId, userId, c.message)) if (event.type === 'done') done = event;
      if (!done) throw new Error('the reply stream ended without a reply');
      const stored = await prisma.conversationTurn.findMany({ where: { checkInId, role: 'PERSON' }, orderBy: { createdAt: 'desc' }, take: 1 });
      return { reply: done.reply ?? '', sessionComplete: !!done.sessionComplete, suggestedAnswers: done.suggestedAnswers ?? [], storedPersonTurn: stored[0]?.content ?? '', ms: Date.now() - started };
    } catch (e: any) {
      return { reply: '', sessionComplete: false, suggestedAnswers: [], storedPersonTurn: '', ms: Date.now() - started, error: String(e?.message ?? e).slice(0, 300) };
    }
  }

  return {
    run,
    app, prisma,
    model: model.modelsInUse().conversation as string,
    close: async () => { await app.close().catch(() => undefined); drop(); },
  };
}
