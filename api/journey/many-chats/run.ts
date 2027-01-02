/**
 * FIFTY-FOUR CHATS, BY EIGHTEEN DIFFERENT PEOPLE. Nine ways of answering, two people for each, three plays of each person, on WhatsApp and in the
 * app. Each person is played from a sheet written before the run (a-sheet.ts), by a model that is not the one Groundwork runs on, through the routes
 * a real person's messages take. What is saved is counted and judged afterwards (score.ts). The people are invented and nothing reaches a phone.
 *
 *   PART=1/5 npx ts-node -T journey/many-chats/run.ts          one part of the chats of one day
 *   PART=days npx ts-node -T journey/many-chats/run.ts         the chats over three days, alone on their database: a day passes for all at once
 *   PART=record npx ts-node -T journey/many-chats/run.ts       the four people who begin with something on record, counted apart
 *   ONLY=office-freely,clinic-vague                            some of the people, by the keys of their sheets
 *   PLAYS=1                                                     how many times each person is played (3 when it is not said)
 *
 * The API must be running on this database, with the settings in .github/workflows/many-chats.yml.
 */
import { NestFactory } from '@nestjs/core';
import { SchedulerRegistry } from '@nestjs/schedule';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import * as fs from 'fs';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/modules/prisma/prisma.service';
import { AnthropicService, ChatTurn } from '../../src/modules/conversation/anthropic.service';
import { inBatches } from '../../src/modules/conversation/eval-bench/results';
import { theNewConversationIsForEveryone } from '../../src/modules/conversation/the-lean-conversation';
import { sessionClaims } from '../../src/modules/auth/a-session-token';
import { whatTheStoredReportHasNotReadOf } from '../../src/modules/reports/a-report-is-rebuilt-when-something-new-comes-in';
import { http, send } from '../all-24/the-app';
import { RECORDER, recorder, say, wait } from '../whatsapp/the-phone';
import { aDayPasses } from './a-day-passes';
import { ADay, ASheet, faultsIn, playedFrom, theSheetsKeptBack } from './a-sheet';
import type { APlay, APlayedDay } from './marks';
import { SHEETS, SHEETS_WITH_A_RECORD } from './sheets';

const OUT = process.env.OUT ?? 'journey/many-chats/out';
const PLAYS = Number(process.env.PLAYS ?? 3);
/** Some of the people, by their keys. Everybody when it is not said. */
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
const AT_ONCE = Number(process.env.AT_ONCE ?? 6);
const MOST_TURNS = 18;
/** How long a report, and then the patterns, are waited for. */
const MINUTES = Number(process.env.MINUTES ?? 10);
const DAY = 86_400_000;
const DONE = 'Okay, that is all from me.';


/** One person, with their lead, check-in and whatever was on record before. */
export async function setUp(prisma: any, s: ASheet, play: number, phone: string) {
  const stamp = crypto.randomBytes(5).toString('hex');
  const now = new Date();
  const month = new Date(Date.now() + 30 * DAY);
  const name = `${s.checkIn.label} ${stamp}`;
  const org = await prisma.organization.create({ data: { name, slug: `chats-${stamp}`, email: `org.${stamp}@chats.test`, timeZone: 'Africa/Lagos', freePlan: 'SMALL_TEAM', freeUntil: month, whatsappFreeUntil: month } });
  const user = async (full: string, role: 'ADMIN' | 'MEMBER', phoneNumber?: string) => {
    const [firstName, lastName] = full.split(' ');
    return prisma.user.create({ data: { organizationId: org.id, email: `${firstName.toLowerCase()}.${stamp}@chats.test`, firstName, lastName, role, isEmailVerified: true, ...(phoneNumber ? { phoneNumber } : {}) } });
  };
  const lead = await user(s.lead, 'ADMIN');
  const person = await user(s.person.name, 'MEMBER', s.channel === 'whatsapp' ? phone : undefined);
  const office = s.checkIn.kindOfWork === "an office's open items";
  const ground = await prisma.ground.create({ data: {
    organizationId: org.id, initiatorId: lead.id, label: s.checkIn.label, brief: s.checkIn.brief, scenario: s.checkIn.scenario, mode: 'SHARED', moment: 'STARTING', status: 'AWAITING_PARTIES',
    ...(s.checkIn.kindOfWork ? { kindOfWork: s.checkIn.kindOfWork, kindOfWorkSetBy: 'lead' } : {}), ...(office ? { checkInType: 'office items', checkInTypeConfirmedAt: now } : {}),
    cadence: 'DAILY', cadenceStated: true, workingDays: [0, 1, 2, 3, 4, 5, 6], startsAt: now, endsAt: new Date(Date.now() + 14 * DAY), timelineDays: 14, joinToken: crypto.randomBytes(24).toString('hex'),
  } });
  const theLeadsPlace = await prisma.groundParticipant.create({ data: { groundId: ground.id, userId: lead.id, email: lead.email, partyType: 'INITIATOR', managingOnly: true } });
  const [givenName, familyName] = s.person.name.split(' ');
  await prisma.person.create({ data: { organizationId: org.id, linkedUserId: person.id, externalId: person.id, sourceSystem: 'groundwork', userName: person.email, email: person.email, ...(s.channel === 'whatsapp' ? { phone } : {}), givenName, familyName, displayName: s.person.name, syncedAt: now } });
  const participant = await prisma.groundParticipant.create({ data: { groundId: ground.id, userId: person.id, email: person.email, partyType: 'PARTICIPANT', roleAsDescribed: s.person.role, nameGiven: s.person.name, addedByUserId: lead.id, invitedAt: now, notifiedAt: now, acceptedAt: now, joinedAt: now } });
  await prisma.leadContextNote.create({ data: { groundId: ground.id, participantId: participant.id, authorUserId: lead.id, text: s.leadsPrivateNote.text } });
  const r = s.onRecord;
  const yesterday = new Date(Date.now() - DAY);
  if (r?.said) {
    /* The check-in of the day before, finished, with what they said in it. */
    const earlier = await prisma.checkIn.create({ data: { groundId: ground.id, participantId: participant.id, sessionNumber: 1, status: 'COMPLETED', availableFrom: yesterday, completedAt: yesterday, patternsAnalyzedAt: yesterday, sessionReadyNotifiedAt: yesterday, openedAnnouncedAt: yesterday, createdAt: yesterday } });
    const file = r.file ? await prisma.groundDocument.create({ data: { groundId: ground.id, participantId: participant.id, fileName: r.file.name, mimeType: 'application/pdf', content: r.file.content, createdAt: yesterday } }) : null;
    for (const line of r.said) await prisma.recordEntry.create({ data: { participantId: participant.id, checkInId: earlier.id, type: line.type, text: line.text, createdAt: yesterday, ...(line.documentSays ? { documentSays: line.documentSays, documentSaysId: file?.id } : {}) } });
  }
  for (const t of r?.targets ?? []) await prisma.groundObjective.create({ data: { groundId: ground.id, name: t.name, target: t.target, ownerParticipantId: participant.id, setByParticipantId: t.setByThem ? participant.id : theLeadsPlace.id } });
  if (r?.risk) {
    const risk = { key: crypto.randomUUID(), says: { toTheLead: r.risk.toTheLead, toTheTeam: r.risk.toTheTeam }, actBy: r.risk.actBy, cost: null, restsOn: null, restsOnShared: true, actsParticipantId: participant.id, writtenOn: yesterday.toISOString(), writtenWith: 'put on record by the run' };
    await prisma.workItem.create({ data: { groundId: ground.id, kind: 'deal', name: r.risk.item, ownerParticipantId: participant.id, createdAt: yesterday, fields: { _risk: risk } } });
  }
  return { s, play, phone, org, lead, person, ground, participant, days: [] as APlayedDay[] };
}
type AtWork = Awaited<ReturnType<typeof setUp>>;

/** One day's check-in, from its opening until it is over. */
async function theChat(prisma: any, jwt: JwtService, model: AnthropicService, at: AtWork, n: number): Promise<APlayedDay> {
  const { s } = at;
  const played: APlayedDay = { chat: [], answers: [], stopped: false };
  const now = new Date();
  /* A later day's check-in may have been opened by the product itself. */
  const sessionNumber = n + (s.onRecord?.said ? 2 : 1);
  const there = await prisma.checkIn.findFirst({ where: { participantId: at.participant.id, sessionNumber } });
  const open = { status: 'NOT_STARTED', availableFrom: new Date(Date.now() - 60_000), sessionReadyNotifiedAt: now, openedAnnouncedAt: now };
  const checkIn = there ? await prisma.checkIn.update({ where: { id: there.id }, data: open }) : await prisma.checkIn.create({ data: { groundId: at.ground.id, participantId: at.participant.id, sessionNumber, ...open } });
  const over = async () => (await prisma.checkIn.findUnique({ where: { id: checkIn.id }, select: { status: true } })).status === 'COMPLETED';
  const token = jwt.sign(sessionClaims(at.person, 'link') as any);
  const heard = (replies: string[], ms: number | null) => { played.answers.push({ ms }); for (const text of replies) played.chat.push({ ours: true, text }); return replies.join('\n\n'); };
  let asked = '';
  /* Kept a moment after the reply, so it is read when they write again, and at the end. */
  const withItsList = async () => { const last = played.answers[played.answers.length - 1]; if (last) last.list = (await prisma.checkIn.findUnique({ where: { id: checkIn.id }, select: { whatWeHave: true } }))?.whatWeHave ?? null; };
  const says = async (text: string, then?: string) => {
    await withItsList();
    played.chat.push(...[text, then].filter((t): t is string => !!t).map((t) => ({ ours: false, text: t })));
    if (s.channel === 'whatsapp') { const r = await say(at.phone, text, { then }); return heard(r.replies, r.firstAfterMs); }
    const started = Date.now();
    const r = await send(checkIn.id, text, token, asked).catch(() => null);
    return heard(r?.reply ? [r.reply] : [], r?.reply ? Date.now() - started : null);
  };
  if (s.channel === 'whatsapp') {
    const opening = `wamid.opening.${crypto.randomUUID()}`;
    await prisma.whatsAppSend.create({ data: { organizationId: at.org.id, phone: at.phone, checkInId: checkIn.id, kind: 'checkin-open:template', sentAt: now, providerMessageId: opening } });
    const r = await say(at.phone, 'Start', { taps: opening });
    asked = heard(r.replies, r.firstAfterMs);
  } else {
    const started = Date.now();
    const opened = await http(`/check-ins/${checkIn.id}/open`, { method: 'POST', token, body: {} });
    const first = opened?.turns?.length ? opened.turns[opened.turns.length - 1]?.content : opened?.reply;
    asked = heard(first ? [first] : [], first ? Date.now() - started : null);
  }
  const system = playedFrom(s, n);
  const talk: ChatTurn[] = [];
  const opens = [...s.days[n].opens];
  const inTwo = s.way === 'two quick messages' ? opens.splice(0, 2) : [];
  if (inTwo.length) asked = await says(inTwo[0], inTwo[1]);
  let sent = inTwo.length ? 1 : 0;
  let corrected = false;
  /* Nobody goes on writing to an assistant that has stopped answering. */
  const gone = () => played.answers.length > 2 && played.answers.slice(-3).every((a) => a.ms === null);
  for (; sent < MOST_TURNS && !gone() && !(await over()); sent++) {
    let text = opens.shift();
    if (!text && s.corrects && !corrected && sent >= s.corrects.after) { text = s.corrects.text; corrected = true; }
    talk.push({ role: 'user', content: asked || '(no reply)' });
    text ??= (await model.respond(system, talk)).trim();
    talk.push({ role: 'assistant', content: text });
    asked = await says(text);
  }
  if (!(await over())) { played.stopped = true; await says(DONE); }
  await withItsList();
  /* The screen ends the check-in once it says it is over. */
  if (s.channel === 'app') await http(`/check-ins/${checkIn.id}/complete`, { method: 'POST', token }).catch(() => undefined);
  return played;
}

/** What the lead and the person are served, once the report holds every answer and the patterns have been read. */
async function theyRead(prisma: any, jwt: JwtService, at: AtWork): Promise<Pick<APlay, 'lead' | 'person'>> {
  const as = (user: any) => { const token = jwt.sign(sessionClaims(user, 'link') as any); return (page: string) => http(`/grounds/${at.ground.id}/${page}`, { token }).catch((e: any) => ({ error: String(e?.message ?? e).slice(0, 200) })); };
  const lead = as(at.lead);
  const person = as(at.person);
  const started = Date.now();
  const settled = async () => {
    const report: any = await lead('report');
    if (!report?.releasedAt && !report?.sharedPicture) return false;
    const left = await whatTheStoredReportHasNotReadOf(prisma, at.ground.id);
    return left.beingRead + left.cameInAfter + left.owed === 0;
  };
  let ready = false;
  while (!ready && Date.now() - started < MINUTES * 60_000) { await wait(5_000); ready = await settled().catch(() => false); }
  while (Date.now() - started < 1.5 * MINUTES * 60_000 && await prisma.checkIn.count({ where: { groundId: at.ground.id, status: 'COMPLETED', patternsAnalyzedAt: null } })) await wait(4_000);
  const [board, report, theirBoard, theirReport, items] = await Promise.all([lead('board'), lead('report'), person('board'), person('report'), prisma.workItem.findMany({ where: { groundId: at.ground.id, mergedIntoId: null }, orderBy: { createdAt: 'asc' } })]);
  return { lead: { ready, board, report, items }, person: { board: theirBoard, report: theirReport } };
}

async function main() {
  if (!process.env.WHATSAPP_APP_SECRET || !/^http:\/\/(127\.0\.0\.1|localhost):/.test(process.env.WHATSAPP_GRAPH_BASE_URL ?? '')) throw new Error('This run needs WHATSAPP_APP_SECRET, and WHATSAPP_GRAPH_BASE_URL set to this machine, so that nothing reaches a phone.');
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('This run writes invented people, and moves every time on record, so it only runs on a database on this machine.');
  const keptBack = theSheetsKeptBack();
  const sheets = [...SHEETS, ...keptBack, ...SHEETS_WITH_A_RECORD];
  const faults = sheets.flatMap(faultsIn);
  if (faults.length) throw new Error(`These sheets cannot be counted:\n${faults.join('\n')}`);
  const unknown = ONLY.filter((k) => !sheets.some((s) => s.key === k));
  if (unknown.length) throw new Error(`There is no sheet called ${unknown.join(' or ')}.`);
  const overDays = process.env.PART === 'days';
  const withARecord = process.env.PART === 'record';
  const [part, of] = overDays || withARecord ? [1, 1] : (process.env.PART ?? '1/1').split('/').map(Number);
  /* The plays of one person go to different parts, so a part that is slow or fails does not take a whole person with it. */
  const mine = Array.from({ length: PLAYS }, (_, play) => sheets.filter((s) => (s.way === 'three days') === overDays && !!s.onRecord === withARecord && (!ONLY.length || ONLY.includes(s.key))).map((s, i) => ({ s, play, i }))).flat().filter(({ play, i }) => (i + play) % of === part - 1);
  fs.mkdirSync(`${OUT}/kept-back`, { recursive: true });
  await new Promise<void>((r) => recorder.listen(RECORDER, '127.0.0.1', r));
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  /* This process only plays the people. Left on, its timers would share the API's work, on this process's model. */
  for (const job of app.get(SchedulerRegistry).getCronJobs().values()) job.stop();
  const prisma: any = app.get(PrismaService);
  const model = app.get(AnthropicService);
  const jwt = app.get(JwtService, { strict: false });
  const path = theNewConversationIsForEveryone() ? 'one call' as const : 'live' as const;

  const one = async (at: AtWork, n: number) => {
    const day = await theChat(prisma, jwt, model, at, n).catch((e: any): APlayedDay => ({ chat: [], answers: [], stopped: false, error: String(e?.message ?? e).slice(0, 300) }));
    at.days.push(day);
    const back = keptBack.includes(at.s);
    const read = await theyRead(prisma, jwt, at);
    const play: APlay = { sheet: at.s.key, way: at.s.way, team: at.s.team, channel: at.s.channel, keptBack: back, path, play: at.play + 1, on: new Date().toISOString(), days: at.days, ...read };
    fs.writeFileSync(`${OUT}/${back ? 'kept-back/' : ''}${path.replace(' ', '-')}.${at.s.key}.${at.play + 1}.json`, JSON.stringify(play, null, 1));
    console.log(`${at.s.key}, play ${at.play + 1}, day ${n + 1}: ${day.error ? `FAILED, ${day.error}` : `${day.chat.length} messages`}${read.lead.ready ? '' : ', and no report that holds every answer'}`);
  };
  const begun = await inBatches(mine, AT_ONCE, async ({ s, play }) => {
    const at = await setUp(prisma, s, play, `+23480${String(7_000_000 + sheets.indexOf(s) * 100 + play).padStart(8, '0')}`);
    await one(at, 0);
    return at;
  });
  for (let n = 1; n < 3 && overDays; n++) {
    const moved = await aDayPasses(prisma);
    console.log(`A day passes: every moment in ${moved.columns} columns, and in ${moved.json} more that hold JSON, is a day earlier.`);
    await inBatches(begun, AT_ONCE, (at) => one(at, n));
  }
  console.log(`${begun.length} chats played, on ${path === 'live' ? 'the live path' : 'the one call'}.`);
  process.exit(0);
}
if (require.main === module) main().catch((e) => { console.error('THE RUN FAILED:', e?.stack ?? e); process.exit(1); });
