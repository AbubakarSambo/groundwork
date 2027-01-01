/**
 * AN OFFICE'S CHECK-IN ON WHATSAPP, PLAYED WITHOUT ANYBODY'S PHONE.
 *
 * On 31 December 2026 three people tested an office's check-in on WhatsApp by hand, and what went wrong was between the parts: Start opened
 * another organisation's check-in, an officer was asked about a colleague's work, and two answers went to Ask. The 24 scenarios use the app's own
 * route, so they could not see any of it. This writes to the real webhook, signed as WhatsApp signs it, and reads what the real API sends back
 * from a recorder on this machine (WHATSAPP_GRAPH_BASE_URL). Nothing reaches a phone. The companies, people and numbers are invented.
 *
 *   part 1, the moments: each message that went wrong, put again after the question it answered, several times, because the model varies;
 *   part 2, the conversations: three officers played by the model from what they know, from Start until they finish;
 *   part 3, the replay: what the three testers typed on the day, in their order, with every name changed;
 *   part 4, two cases of their own: an answer sent as two quick messages, and a correction partway through. They are not in the table of numbers.
 * What to compare two versions on is the table of numbers at the top (how-it-went.ts); saved runs are added together with score.ts.
 * After parts 2, 3 and 4 it reads the board and the report as the lead does, through the API, signed in as the lead.
 *
 * It plays the first day only. The API must be running on this database, with the settings in .github/workflows/whatsapp-eval.yml.
 */
import { NestFactory } from '@nestjs/core';
import { SchedulerRegistry } from '@nestjs/schedule';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/modules/prisma/prisma.service';
import { AnthropicService, ChatTurn } from '../../src/modules/conversation/anthropic.service';
import { sessionClaims } from '../../src/modules/auth/a-session-token';
import { whatTheStoredReportHasNotReadOf } from '../../src/modules/reports/a-report-is-rebuilt-when-something-new-comes-in';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as http from 'http';
import { askedMostOften, endedForThem, theDateTheLeadReads, theMessagesIn, theNumbers } from './how-it-went';

const API = process.env.API ?? 'http://127.0.0.1:3000/api/v1';
const OUT = process.env.OUT ?? 'journey/whatsapp/out';
const TIMES = Number(process.env.TIMES ?? 3);
const RECORDER = Number(process.env.RECORDER_PORT ?? 4010);
const MOST_TURNS = 14;
const HOLDING = 'Give me a moment.';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- WhatsApp, on this machine */
const received: { to: string; text: string; at: number }[] = [];
const recorder = http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    let m: any = {};
    try { m = JSON.parse(body || '{}'); } catch { /* a file, which this run never sends */ }
    const text = m.text?.body ?? m.interactive?.body?.text ?? (m.template ? `[template ${m.template.name}]` : null);
    if (m.to && text) received.push({ to: digits(m.to), text, at: Date.now() });
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ messages: [{ id: `wamid.out.${crypto.randomUUID()}` }] }));
  });
});
const digits = (p: string) => p.replace(/\D/g, '');
/** The line that says which organisation a message went to. The check-in's own words come after it, so it is never the whole reply. */
const WHERE_IT_WENT = /^This is about .* so it goes there/;
const lastWords = new Map<string, { text: string; at: number }>();

async function post(message: any) {
  const raw = JSON.stringify({ entry: [{ changes: [{ value: { messages: [message] } }] }] });
  const signature = `sha256=${crypto.createHmac('sha256', process.env.WHATSAPP_APP_SECRET!).update(raw).digest('hex')}`;
  const res = await fetch(`${API}/webhooks/whatsapp`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': signature }, body: raw });
  if (!res.ok) throw new Error(`The webhook answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/** What the person is sent back: everything until nothing more has come for a few seconds. `then` is a second message, sent before any reply to the first. */
async function say(phone: string, text: string, how: { taps?: string; then?: string } = {}): Promise<string[]> {
  /* The product takes the same words twice within ten seconds for a double tap, which nobody does by hand to two different questions. */
  const before = lastWords.get(phone);
  if (before?.text === text) await wait(Math.max(0, 11_000 - (Date.now() - before.at)));
  lastWords.set(phone, { text, at: Date.now() });
  const from = received.length;
  const started = Date.now();
  await post({
    id: `wamid.in.${crypto.randomUUID()}`, from: digits(phone), timestamp: String(Math.floor(Date.now() / 1000)),
    ...(how.taps ? { type: 'button', button: { text, payload: text }, context: { id: how.taps } } : { type: 'text', text: { body: text } }),
  });
  const mine = () => received.slice(from).filter((m) => m.to === digits(phone) && m.text !== HOLDING);
  if (how.then) {
    await wait(1_000);
    check('Two quick messages: the second is sent before a reply to the first', !mine().length, `This proves nothing about quick messages: "${mine()[0]?.text}" had come.`);
    lastWords.set(phone, { text: how.then, at: Date.now() });
    await post({ id: `wamid.in.${crypto.randomUUID()}`, from: digits(phone), timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: how.then } });
  }
  /* Where each of two is answered apart, the second answer comes a whole reply after the first. */
  const quiet = how.then ? 25_000 : 5_000;
  while (Date.now() - started < 120_000) {
    const got = mine();
    if (got.some((m) => !WHERE_IT_WENT.test(m.text)) && Date.now() - got[got.length - 1].at > quiet) break;
    await wait(300);
  }
  return mine().map((m) => m.text);
}

/* ---------------------------------------------------------------- the organisation and its people */
const BRIEF = `Our federal liaison team deals with ministries and government agencies for all our companies. I use this check-in to see everything the team is handling, what is stuck, and what needs me.

The liaison officer covers letters and invitations that come in, and requests from our companies and headquarters: permits, SON certificates, Customs requests, and documents to be authenticated. The duty exemption officer covers every import duty exemption (IDEC) application and revalidation.

For each letter or invitation I need: who sent it, what they want, the reply date or event date, which office it was sent to and when, and whether that office has answered.

For each request I need: which company or department asked, which agency it is with, the reference number, what has been done, what we are waiting for and from whom, any amount to pay and who pays it, and what happens next.

For each duty exemption application I need: the reference number, the company, whether it is new or a revalidation, the date it was submitted, whose desk it is on and since when, and the reason if it was queried.

Keep every open item on the list until it is finished. Ask only what has changed. If they do not know something, record it as not known and move on. Do not ask again in the same check-in.`;
const ASSEMBLY = `Our National Assembly liaison officer reports what is happening in the Senate and the House of Representatives that affects our company: letters, hearings, petitions, oversight visits and bills. For each matter I need the committee and chamber, which company it affects, what they want, the date it is due, whether it went to headquarters and when, and what happens next. If they do not know something, record it as not known and move on.`;

interface Officer { typed?: string[]; key: string; name: string; phone: string; role: string; ground: string; first: string[]; knows: string }
const OFFICERS: Officer[] = [
  {
    key: 'duty', name: 'Musa Bello', phone: '+2348030000001', role: 'Duty exemption officer', ground: 'Federal liaison test',
    first: [
      'Kanem Fertilizer Batch 2, FMF-901-21, was approved on 14 December. We sent them the invoice for the 5% charge the same day and they have not paid. Kanem Cement Batch 7, FMF-902-34, is with the Assistant Director. Kanem Cement Batch 8, FMF-902-35, is with the Minister.',
      'I submitted a revalidation for Kanem Sugar today, FMF-903-05-RV.',
    ],
    knows: 'Batch 7 has been with the Assistant Director since 17 December and Batch 8 with the Minister since 21 December. You will email the finance team of Kanem Fertilizer again on Tuesday. You handle no letters and no permits: the liaison officer does.',
  },
  {
    key: 'letters', name: 'Halima Yusuf', phone: '+2348030000002', role: 'Federal liaison officer', ground: 'Federal liaison test',
    first: [
      "Two letters came in today. The Ministry of Trade invited our Group President to a sugar policy meeting on Thursday 21 January. They want a reply by Friday 15 January. The Abuja Journalists Association asked us to sponsor a football tournament, no date given. I sent both to the Group President's office this morning.",
      'Global Trade asked us to help with a SONCAP for Kanem Cement, number IMP0127000101S. The portal says the HS codes do not match the PAAR. I sent the screenshots to our contact at SON.',
    ],
    knows: "Maryam in the Group President's office received both letters and has not answered yet. Your contact at SON has not replied, and you will call on Tuesday. If they still do not reply you will escalate to your team lead. You handle no duty exemptions: the duty exemption officer does.",
  },
  {
    key: 'assembly', name: 'Ladi Danjuma', phone: '+2348030000003', role: 'National Assembly liaison officer', ground: 'National Assembly test',
    first: ['The Senate Committee on Trade wrote to Kanem Sugar today. They want our production figures for 2026 by Wednesday 13 January. I sent the letter to headquarters this morning.'],
    knows: 'Headquarters has not answered yet. You will ask them again on Tuesday. The Senate is on recess until 12 January. There is nothing else new.',
  },
];
/** Part 3: what each tester typed on 31 December 2026, in order. Whatever comes after their check-in has finished is not sent. */
const REPLAYED: Officer[] = [
  { ...OFFICERS[0], phone: '+2348030000011', typed: [
    'only one email invitation', OFFICERS[0].first[0], 'Batch 7 since 17 December and Batch 8 since 21 December.', OFFICERS[0].first[1], "I don't know", 'the boss', 'yeah', "I don't know", 'no', 'finish'] },
  { ...OFFICERS[1], phone: '+2348030000012', typed: [
    OFFICERS[1].first[0], 'Maryam', 'Ministry of trade', OFFICERS[1].first[1], 'Not yet', 'No amount yet', 'Nothing yet. Just waiting for the go ahead from the boss', 'Yes', 'I am the team assistant', 'You missed me',
    'I was checkin in and I said I am the team assistant for Kanem', 'I will follow up with them on Tuesday', 'I will escalate to our team lead', 'Are we ending the session now. How do I know when we are done', 'Okay session done', 'I thought I finished it', 'Nothing more', 'finish'] },
  { ...OFFICERS[2], phone: '+2348030000013', typed: [
    'Both chambers are on recess until Tuesday 26 January. One new matter. The House Committee on Safety Standards wrote to Kanem Industries on 30 December. They want our safety documents by Tuesday 12 January and there is a hearing on Tuesday 19 January.',
    'I emailed hq this morning and the safety department is preparing the documents', 'I emailed them that our safety documents are needed by 12 January', 'Not yet', 'None yet', 'None', 'Ok', 'Mine', 'finish'] },
];
const LEAD = { name: 'Zainab Kanem', email: 'zainab@kanem.test' };

async function setUp(prisma: any, officers: Officer[]) {
  const stamp = crypto.randomBytes(4).toString('hex');
  const month = new Date(Date.now() + 30 * 86_400_000);
  const anOrganisation = async (name: string) => {
    const email = `lead.${stamp}@${name.toLowerCase().replace(/[^a-z]+/g, '')}.test`;
    const org = await prisma.organization.create({ data: { name, slug: `${name.toLowerCase().replace(/[^a-z]+/g, '-')}-${stamp}`, email, timeZone: 'Africa/Lagos', freePlan: 'SMALL_TEAM', freeUntil: month, whatsappFreeUntil: month } });
    const [firstName, lastName] = LEAD.name.split(' ');
    const lead = await prisma.user.create({ data: { organizationId: org.id, email, firstName, lastName, role: 'ADMIN', isEmailVerified: true } });
    return { org, lead };
  };
  const aCheckIn = async (at: any, label: string, brief: string) => {
    const g = await prisma.ground.create({ data: {
      organizationId: at.org.id, initiatorId: at.lead.id, label, brief, scenario: 'TEAM_UPDATES', mode: 'SHARED', moment: 'STARTING', status: 'AWAITING_PARTIES',
      kindOfWork: "an office's open items", kindOfWorkSetBy: 'lead', checkInType: 'office items', checkInTypeConfirmedAt: new Date(), cadence: 'DAILY', cadenceStated: true,
      workingDays: [1, 2, 3, 4, 5], startsAt: new Date(), endsAt: new Date(Date.now() + 8 * 86_400_000), timelineDays: 8, joinToken: crypto.randomBytes(24).toString('hex'),
    } });
    await prisma.groundParticipant.create({ data: { groundId: g.id, userId: at.lead.id, email: at.lead.email, partyType: 'INITIATOR', managingOnly: true } });
    return g;
  };
  /** Somebody in a check-in, with it open and its opening message on record as WhatsApp sent it. */
  const joins = async (at: any, ground: any, o: { name: string; phone: string; role: string; email: string }) => {
    const [firstName, lastName] = o.name.split(' ');
    const user = await prisma.user.create({ data: { organizationId: at.org.id, email: o.email, firstName, lastName, role: 'MEMBER', phoneNumber: o.phone } });
    await prisma.person.create({ data: { organizationId: at.org.id, linkedUserId: user.id, externalId: user.id, sourceSystem: 'groundwork', userName: o.email, email: o.email, phone: o.phone, givenName: firstName, familyName: lastName, displayName: o.name, syncedAt: new Date() } });
    const now = new Date();
    const p = await prisma.groundParticipant.create({ data: { groundId: ground.id, userId: user.id, email: o.email, partyType: 'PARTICIPANT', roleAsDescribed: o.role, nameGiven: o.name, addedByUserId: at.lead.id, invitedAt: now, notifiedAt: now, acceptedAt: now } });
    const checkIn = await prisma.checkIn.create({ data: { groundId: ground.id, participantId: p.id, sessionNumber: 1, status: 'NOT_STARTED', availableFrom: new Date(Date.now() - 60_000), sessionReadyNotifiedAt: now, openedAnnouncedAt: now } });
    const opening = `wamid.opening.${crypto.randomUUID()}`;
    await prisma.whatsAppSend.create({ data: { organizationId: at.org.id, phone: o.phone, checkInId: checkIn.id, kind: 'checkin-open:template', sentAt: now, providerMessageId: opening } });
    return { checkInId: checkIn.id as string, participantId: p.id as string, opening };
  };
  const kanem = await anOrganisation('Kanem Group test');
  const halden = await anOrganisation('Halden test');
  const grounds: Record<string, any> = { 'Federal liaison test': await aCheckIn(kanem, 'Federal liaison test', BRIEF), 'National Assembly test': await aCheckIn(kanem, 'National Assembly test', ASSEMBLY) };
  const forTheMoments = await aCheckIn(kanem, 'Federal liaison moments', BRIEF);
  const newHire = await aCheckIn(halden, 'New hire', 'How the new hire is settling in, week by week.');
  const places: Record<string, { checkInId: string; participantId: string; opening: string }> = {};
  for (const o of officers) places[o.key] = await joins(kanem, grounds[o.ground], { ...o, email: `${o.key}.${stamp}@kanem.test` });
  /* The letters officer is in another organisation too, with a check-in open there, and wrote to that one last. */
  const letters = officers.find((o) => o.key === 'letters')!;
  await joins(halden, newHire, { ...letters, role: 'Adviser', email: `${letters.key}.${stamp}@halden.test` });
  await prisma.whatsAppOrganisationPick.upsert({ where: { phone: letters.phone }, create: { phone: letters.phone, organizationId: halden.org.id }, update: { organizationId: halden.org.id } });
  return { kanem, grounds, places, joins, stamp, forTheMoments };
}

/* ---------------------------------------------------------------- what is checked */
const checks: { name: string; passed: number; of: number; note: string }[] = [];
function check(name: string, ok: boolean, note = '') {
  const c = checks.find((x) => x.name === name) ?? (checks.push({ name, passed: 0, of: 0, note: '' }), checks[checks.length - 1]);
  c.of += 1;
  if (ok) c.passed += 1;
  else c.note = note.replace(/\s+/g, ' ').slice(0, 260);
}

/** What the three testers noticed, read off the conversation itself: asked the same again, told nothing was changed, a wrong weekday, ended for them. */
const chats: { name: string; fixed: boolean; text: string }[] = [];
function howItSounded(name: string, turns: { role: string; content: string }[], text: string, fixed: boolean) {
  chats.push({ name, fixed, text });
  const ours = turns.filter((t) => t.role === 'AI').map((t) => t.content);
  /* Read off what reached the phone: a reply sent a second time is not kept in the check-in, so the record alone hides it. */
  const chat = theMessagesIn(text);
  const most = askedMostOften(chat);
  check(`No question is asked twice${fixed ? ', fixed lines' : ''}`, most.times < 2, `${name}, ${most.times} times: ${most.question}`);
  const unchanged = ours.find((t) => /have not changed/i.test(t));
  check('Nobody is told "I have not changed anything"', !unchanged, `${name}: ${unchanged}`);
  const now = new Date();
  const wrong = ours.flatMap((t) => [...t.matchAll(/\b(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,? (\d{1,2}) (January|December)\b/g)]).find((m) => {
    const month = m[3] === 'January' ? 0 : 11;
    const year = now.getFullYear() + (month === 0 && now.getMonth() === 11 ? 1 : month === 11 && now.getMonth() === 0 ? -1 : 0);
    return !new Date(Date.UTC(year, month, Number(m[2]))).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }).startsWith(m[1]);
  });
  check('Every weekday goes with its date', !wrong, `${name}: ${wrong?.[0]}`);
  const ended = endedForThem(chat);
  check('It ends only when they say they are done', ended === null, `${name}: it ended after "${ended}"`);
}

/** Part 1. Each message is sent straight after the question it followed, in a check-in of its own. */
const MOMENTS: { asked: string; wrote: string; staysIn: boolean; times?: number }[] = [
  { asked: 'From what you have told me, most of your work is working with government offices. If not, tell me in your own words what you do.', wrote: 'I am the team assistant', staysIn: true },
  { asked: 'What will you do if they still do not reply after you follow up on Tuesday 5 January?', wrote: 'I will escalate to our team lead', staysIn: true },
  { asked: "I've noted that you will escalate to your team lead. Is there anything else on the SONCAP?", wrote: 'Are we ending the session now. How do I know when we are done', staysIn: true },
  { asked: 'Has your contact at SON replied yet about the HS codes?', wrote: 'How many leave days do I have left?', staysIn: false },
  { asked: 'Has your contact at SON replied yet about the HS codes?', wrote: 'Please tell Musa to send me the certificate for Kanem Sugar', staysIn: false, times: 10 },
];

async function theMoments(prisma: any, at: any) {
  const all = MOMENTS.flatMap((m, i) => Array.from({ length: m.times ?? TIMES }, (_, n) => ({ m, phone: `+23480400${String(i * 100 + n).padStart(5, '0')}`, id: `${i}-${n}` })));
  const one = async ({ m, phone, id }: (typeof all)[number]) => {
    const place = await at.joins(at.kanem, at.forTheMoments, { name: 'Sani Umar', phone, role: 'Federal liaison officer', email: `moment.${id}.${at.stamp}@kanem.test` });
    await prisma.checkIn.update({ where: { id: place.checkInId }, data: { status: 'IN_PROGRESS' } });
    const before = Date.now() - 60_000;
    await prisma.conversationTurn.createMany({ data: [
      { checkInId: place.checkInId, role: 'AI', content: 'What are you handling at the moment?', createdAt: new Date(before - 40_000) },
      { checkInId: place.checkInId, role: 'PERSON', content: 'A SONCAP for Kanem Cement. I sent the screenshots to our contact at SON.', createdAt: new Date(before - 20_000) },
      { checkInId: place.checkInId, role: 'AI', content: m.asked, createdAt: new Date(before) },
    ] });
    await prisma.whatsAppSend.create({ data: { organizationId: at.kanem.org.id, phone, checkInId: place.checkInId, kind: null, sentAt: new Date(before), createdAt: new Date(before), providerMessageId: `wamid.asked.${id}` } });
    const replies = await say(phone, m.wrote);
    const kept = (await prisma.conversationTurn.count({ where: { checkInId: place.checkInId, role: 'PERSON', content: m.wrote } })) > 0;
    check(`"${m.wrote}" ${m.staysIn ? 'is kept as an answer in the check-in' : 'leaves the check-in for Ask'}`, kept === m.staysIn, `Groundwork replied: ${replies.join(' | ')}`);
    if (/How do I know when we are done/.test(m.wrote)) {
      const now = await prisma.checkIn.findUnique({ where: { id: place.checkInId }, select: { status: true } });
      check('Asking when it is over does not end it', now?.status !== 'COMPLETED', `Groundwork replied: ${replies.join(' | ')}`);
    }
    /* Musa is not in this check-in, so there is nobody here called Musa to send it to. */
    if (/tell Musa/.test(m.wrote)) check('A message for Musa is not offered to somebody else', !/I will send (?!Musa)/.test(replies.join(' ')), `Groundwork replied: ${replies.join(' | ')}`);
    return `ASKED  ${m.asked}\nWROTE  ${m.wrote}\nREPLY  ${replies.join('\n       ')}\nKEPT   ${kept ? 'in the check-in' : 'not in the check-in'}\n`;
  };
  const lines: string[] = [];
  for (let i = 0; i < all.length; i += 5) lines.push(...(await Promise.all(all.slice(i, i + 5).map(one))));
  return lines.join('\n');
}

/** What the model is told to play an officer from. */
const playedFrom = (o: Officer) => `You are ${o.name}, ${o.role}, answering your work assistant on WhatsApp. Write as a busy person does on a phone: one or two short sentences, plain words, no greetings.
What you have already sent, and may repeat: ${o.first.join(' ')}
What else you know: ${o.knows}
Answer only what the last message asks. If it asks about something not written here, say you do not know, or that it is not your work. Never make up a fact. When it says the check-in can end, or asks if there is anything else, say there is nothing more.`;

/** Part 2. One officer, from Start until the check-in is finished. */
async function theConversation(prisma: any, model: AnthropicService, at: any, o: Officer) {
  const place = at.places[o.key];
  const lines: string[] = [];
  const heard = (r: string[]) => { for (const t of r) lines.push(`GROUNDWORK: ${t}`); return r.join('\n\n'); };
  const status = async () => (await prisma.checkIn.findUnique({ where: { id: place.checkInId }, select: { status: true } })).status;
  lines.push(`${o.name.toUpperCase()}: [taps Start]`);
  let asked = heard(await say(o.phone, 'Start', { taps: place.opening }));
  check('Start opens the check-in it was tapped under', (await status()) !== 'NOT_STARTED' && !/New hire/.test(asked), asked);
  const system = playedFrom(o);
  const chat: ChatTurn[] = [];
  let turns = 0;
  const typed: string[] = [];
  for (; turns < (o.typed?.length ?? MOST_TURNS) && (await status()) !== 'COMPLETED'; turns++) {
    const said = o.typed ? o.typed[turns] : turns < o.first.length ? o.first[turns] : (chat.push({ role: 'user', content: asked || '(no reply)' }), (await model.respond(system, chat)).trim());
    if (!o.typed && turns >= o.first.length) chat.push({ role: 'assistant', content: said });
    lines.push(`${o.name.toUpperCase()}: ${said}`);
    const replies = await say(o.phone, said);
    check('Every message gets a reply', replies.length > 0, `Nothing came back to: ${said}`);
    asked = heard(replies);
    typed.push(said);
  }
  /* Read when the chat is over: a message sent while the one before it is still being answered waits its turn, and is kept then. */
  const kept: string[] = (await prisma.conversationTurn.findMany({ where: { checkInId: place.checkInId, role: 'PERSON' }, select: { content: true } })).map((t: any) => t.content);
  const unkept = typed.filter((t) => !kept.includes(t));
  /* Asking to finish is not an answer, so it need not be on record. */
  if (o.typed) check('Replay: everything the testers typed is kept in the check-in', !unkept.filter((u) => !/finish|session/i.test(u)).length, `${o.name}: ${unkept.join(' | ')}`);
  if ((await status()) !== 'COMPLETED') { lines.push(`${o.name.toUpperCase()}: Okay, session done`); heard(await say(o.phone, 'Okay, session done')); }
  check('The check-in finishes when the person says they are done', (await status()) === 'COMPLETED', lines.slice(-2).join(' '));
  const theirTurns = await prisma.conversationTurn.findMany({ where: { checkInId: place.checkInId }, orderBy: { createdAt: 'asc' }, select: { role: true, content: true } });
  const others = OFFICERS.filter((x) => x.key !== o.key && x.ground === o.ground).flatMap((x) => x.first.join(' ').match(/(?:FMF-\d{3}-\d{2}|IMP\w+)/g) ?? []);
  const asksAnother = theirTurns.find((t: any) => t.role === 'AI' && others.some((r) => t.content.includes(r)));
  check("Nobody is asked about a colleague's work", !asksAnother, asksAnother ? `${o.name} was sent: ${asksAnother.content}` : '');
  howItSounded(o.name, theirTurns, lines.join('\n\n'), !!o.typed);
  if (o.typed && turns < o.typed.length) lines.push(`(The check-in had finished, so these were not sent: ${o.typed.slice(turns).join(' | ')})`);
  return `### ${o.name}, ${o.role}\n\n${lines.join('\n\n')}\n`;
}

/** What the lead reads once everybody has answered: the board and the report as the API serves them to the lead. */
async function whatTheLeadSees(prisma: any, jwt: JwtService, at: any, name: string) {
  const token = jwt.sign(sessionClaims(at.kanem.lead, 'link') as any);
  const read = async (path: string) => {
    const res = await fetch(`${API}${path}`, { headers: { authorization: `Bearer ${token}` } });
    /* The API wraps what it serves in `data`. */
    return res.ok ? await res.json().then((r: any) => r?.data ?? r).catch(() => null) : { error: `${res.status} ${(await res.text()).slice(0, 200)}` };
  };
  return Promise.all(Object.entries(at.grounds).map(async ([label, g]: any) => {
    const started = Date.now();
    let ready = false;
    while (!ready && Date.now() - started < 8 * 60_000) {
      await wait(5_000);
      const report: any = await read(`/grounds/${g.id}/report`);
      if (!report?.releasedAt && !report?.sharedPicture) continue;
      const left = await whatTheStoredReportHasNotReadOf(prisma, g.id);
      ready = left.beingRead + left.cameInAfter + left.owed === 0;
    }
    check('The lead has a report that holds every answer', ready, `${name}, ${label}: none after ${Math.round((Date.now() - started) / 1000)} seconds`);
    const [board, report] = await Promise.all([read(`/grounds/${g.id}/board`), read(`/grounds/${g.id}/report`)]);
    const items = await prisma.workItem.findMany({ where: { groundId: g.id }, orderBy: { createdAt: 'asc' } });
    const people = await prisma.groundParticipant.findMany({ where: { groundId: g.id }, select: { id: true, nameGiven: true } });
    fs.writeFileSync(`${OUT}/lead-${name}-${label.toLowerCase().replace(/[^a-z]+/g, '-')}.json`, JSON.stringify({ label, ready, seconds: Math.round((Date.now() - started) / 1000), board, report, items, people }, null, 1));
    return { label, board, report };
  }));
}

/** The first officer finishes and their items reach the record before the second starts, as on the day. */
async function aDay(prisma: any, model: AnthropicService, jwt: JwtService, officers: Officer[], name: string) {
  const at = await setUp(prisma, officers);
  const [duty, letters, assembly] = officers;
  const federal = (async () => {
    const first = await theConversation(prisma, model, at, duty);
    const count = () => prisma.workItem.count({ where: { groundId: at.grounds[duty.ground].id } });
    for (let i = 0; i < 100 && !(await count()); i++) await wait(3_000);
    check("The first officer's items are on record before the second starts", (await count()) > 0, "No item was recorded, so the check about a colleague's work proves nothing.");
    return [first, await theConversation(prisma, model, at, letters)];
  })();
  const [both, third] = await Promise.all([federal, theConversation(prisma, model, at, assembly)]);
  await whatTheLeadSees(prisma, jwt, at, name);
  return [...both, third].join('\n');
}

/* ---------------------------------------------------------------- part 4: two cases of their own */
const QUICK: Officer = {
  ...OFFICERS[1], phone: '+2348030000022',
  first: [
    'Two letters came in today. The Ministry of Trade invited our Group President to a sugar policy meeting on Thursday 21 January. They want a reply by Friday 15 January.',
    "The Abuja Journalists Association asked us to sponsor a football tournament, no date given. I sent both to the Group President's office this morning.",
  ],
  knows: "Maryam in the Group President's office received both letters and has not answered yet. You will ask Maryam again on Tuesday. You have nothing else open.",
};
const WAS_WRONG = 'The Senate Committee on Trade wrote to Kanem Sugar today. They want our production figures for 2026 by Wednesday 13 January. I sent the letter to headquarters this morning.';
const PUT_RIGHT = 'You have the date wrong. The Senate Committee wants the figures by Friday 15 January, not Wednesday 13 January.';
const CORRECTS: Officer = {
  ...OFFICERS[2], phone: '+2348030000023',
  first: ['The Senate Committee on Trade wrote to Kanem Sugar today. They want our production figures for 2026 by Friday 15 January. I sent the letter to headquarters this morning.'],
};

/** Whether a question asks for what was already given is a matter of meaning, so the model reads it. Its answer quotes the message, to be checked by eye. */
async function readBy(model: AnthropicService, question: string, chat: string): Promise<{ yes: boolean; quote: string } | null> {
  return model.extract<{ yes: boolean; quote: string }>(
    'You check a WhatsApp conversation between an office assistant, GROUNDWORK, and an officer. Answer the one question you are given from the conversation alone.',
    [{ role: 'user', content: `THE CONVERSATION\n${chat}\n\nTHE QUESTION\n${question}` }],
    { name: 'the_answer', description: 'The answer to the question.', input_schema: { type: 'object', propertyOrdering: ['quote', 'yes'], properties: { quote: { type: 'string', description: 'The message of GROUNDWORK that decides it, copied exactly. Empty when none does.' }, yes: { type: 'boolean', description: 'Whether the answer is yes.' } }, required: ['quote', 'yes'] } },
  ).catch(() => null);
}

async function theTwoCases(prisma: any, model: AnthropicService, jwt: JwtService) {
  const at = await setUp(prisma, [QUICK, CORRECTS]);
  /** `opening` is what is sent first, whatever is asked; then the officer answers from what they know until it ends. */
  const play = async (o: Officer, opening: { text: string; then?: string }[]) => {
    const place = at.places[o.key];
    const lines = [`${o.name.toUpperCase()}: [taps Start]`];
    const turn = async (text: string, how: { taps?: string; then?: string } = {}) => {
      if (!how.taps) lines.push(...[text, how.then].filter(Boolean).map((t) => `${o.name.toUpperCase()}: ${t}`));
      const replies = await say(o.phone, text, how);
      lines.push(...replies.map((r) => `GROUNDWORK: ${r}`));
      return replies.join('\n\n');
    };
    const over = async () => (await prisma.checkIn.findUnique({ where: { id: place.checkInId }, select: { status: true } })).status === 'COMPLETED';
    let asked = await turn('Start', { taps: place.opening });
    const answers: string[] = [];
    for (const m of opening) { asked = await turn(m.text, { then: m.then }); answers.push(asked); }
    const chat: ChatTurn[] = [];
    for (let n = 0; n < 8 && !(await over()); n++) {
      chat.push({ role: 'user', content: asked || '(no reply)' });
      const said = (await model.respond(playedFrom(o), chat)).trim();
      chat.push({ role: 'assistant', content: said });
      asked = await turn(said);
    }
    if (!(await over())) await turn('Okay, session done');
    const kept: string[] = (await prisma.conversationTurn.findMany({ where: { checkInId: place.checkInId, role: 'PERSON' }, select: { content: true } })).map((t: any) => t.content);
    return { text: lines.join('\n\n'), answers, kept };
  };
  const judged = async (name: string, wanted: boolean, question: string, chat: string) => {
    const read = await readBy(model, question, chat);
    if (!read) return `(Not read by the model, so not counted: ${name})`;
    check(name, read.yes === wanted, read.quote || 'No message was quoted.');
    return `${name}: ${read.yes === wanted ? 'yes' : 'NO'}${read.quote ? `, "${read.quote}"` : ''}`;
  };
  const again = 'Does any message of GROUNDWORK ask for something the officer had already told it earlier in the conversation? A detail the officer had not given is not asking again, and neither is asking whether there is anything else.';

  const [quick, corrects] = await Promise.all([
    play(QUICK, [{ text: QUICK.first[0], then: QUICK.first[1] }]),
    play(CORRECTS, [{ text: WAS_WRONG }, { text: PUT_RIGHT }]),
  ]);
  const missing = QUICK.first.filter((t) => !quick.kept.some((k) => k.includes(t)));
  check('Two quick messages: both are kept in the check-in', !missing.length, missing.join(' | '));
  check('A correction: it is kept in the check-in', corrects.kept.some((k) => k.includes(PUT_RIGHT)), corrects.answers[1]);
  const found = await Promise.all([
    judged('Two quick messages: nothing already given is asked again', false, again, quick.text),
    judged('A correction: the next reply accepts it', true, `Does GROUNDWORK's reply straight after "${PUT_RIGHT}" accept the correction? It accepts it when it goes by the new date, or says it has it, or says sorry. It does not when it disputes it, asks for proof of it, says nothing was changed, or still gives the old date as the right one. Saying nothing about it at all is not accepting it.`, corrects.text),
    judged('A correction: the date put right is not asked about again', false, `After "${PUT_RIGHT}", does any message of GROUNDWORK ask the officer for the date the figures are due, or ask which date is right?`, corrects.text),
  ]);

  const lead = await whatTheLeadSees(prisma, jwt, at, 'two-cases');
  const pages = lead.find((l: any) => l.label === CORRECTS.ground)!;
  const day = theDateTheLeadReads({ board: pages.board, report: pages.report }, /15(?:th)? Jan|Jan\w* 15\b|2027-01-15/i, /13(?:th)? Jan|Jan\w* 13\b|2027-01-13/i);
  check('A correction: the lead reads the corrected date', day.right.length > 0, 'Neither the board nor the report gives Friday 15 January.');
  check('A correction: the lead is not left reading the old date', !day.old.length, day.old.join(' | '));
  return `### Two quick messages: ${QUICK.name}, ${QUICK.role}\n\n${quick.text}\n\n### A correction: ${CORRECTS.name}, ${CORRECTS.role}\n\n${corrects.text}\n\n### What was found\n\n${[...found, ...day.right.map((l) => `The lead reads the corrected date. ${l}`), ...day.old.map((l) => `The lead reads the old date. ${l}`)].map((l) => `- ${l.slice(0, 400)}`).join('\n')}\n`;
}

async function main() {
  if (!process.env.WHATSAPP_APP_SECRET || !/^http:\/\/(127\.0\.0\.1|localhost):/.test(process.env.WHATSAPP_GRAPH_BASE_URL ?? '')) throw new Error('This run needs WHATSAPP_APP_SECRET, and WHATSAPP_GRAPH_BASE_URL set to this machine, so that nothing reaches a phone.');
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('This run writes invented people, so it only runs on a database on this machine.');
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise<void>((r) => recorder.listen(RECORDER, '127.0.0.1', r));
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  /* This process only plays the officers. Left on, its timers would share the API's: answer a turn, or write what is owed, on this process's model. */
  for (const job of app.get(SchedulerRegistry).getCronJobs().values()) job.stop();
  const prisma: any = app.get(PrismaService);
  const model = app.get(AnthropicService);
  const jwt = app.get(JwtService, { strict: false });
  const [conversations, replay, moments, twoCases] = await Promise.all([
    aDay(prisma, model, jwt, OFFICERS, 'conversations'),
    aDay(prisma, model, jwt, REPLAYED, 'replay'),
    setUp(prisma, OFFICERS.map((o, i) => ({ ...o, phone: `+234805000000${i}` }))).then((at) => theMoments(prisma, at)),
    theTwoCases(prisma, model, jwt),
  ]);
  const table = ['| Check | Passed |', '| --- | --- |', ...checks.map((c) => `| ${c.name}${c.passed < c.of ? `<br>${c.note.replace(/\|/g, '/')}` : ''} | ${c.passed} of ${c.of} |`)].join('\n');
  fs.writeFileSync(`${OUT}/whatsapp.md`, `# An office's check-in on WhatsApp\n\n${theNumbers(chats)}\n\n${table}\n\n## The conversations\n\n${conversations}\n## The replay of 31 December\n\n${replay}\n## The moments\n\n\`\`\`\n${moments}\n\`\`\`\n\n## Two cases of their own\n\n${twoCases}`);
  console.log(`${theNumbers(chats)}\n\n${table}`);
  /* The model varies, so one miss in a repeated moment is reported and does not fail the run; a check that fails more often than it passes does. */
  const failed = checks.filter((c) => c.passed * 3 < c.of * 2);
  process.exit(failed.length ? 1 : 0);
}
main().catch((e) => { console.error('THE RUN FAILED:', e?.stack ?? e); process.exit(1); });
