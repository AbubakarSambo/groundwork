import { itAskedThemSomething, whatAMessageChanges, whatTheyToldMe } from './what-a-message-changes-in-the-work';
import { answerTheCarryWaiting } from './a-message-is-carried';
import { theWorkAskedForInWords, whatTheirLeaveTouches } from './the-work-asked-for';
import { itMayChangeTheWork } from './who-a-message-is-for';
import { theWorkIsFollowedUp, whyAskToday, theFollowUpSaid } from '../team-loop/the-work-is-followed-up';
import { SEED_PROMPTS } from '../conversation/prompt-library';
import { whatTheyAlreadySaidToWhoRunsIt } from '../conversation/what-they-sent-while-no-check-in-ran';
import { whatIsInStockBeforeBuying } from '../suites/what-is-in-stock-before-buying';
import { theDayTheyLastSpokeOfTheirWork, whatThePersonReads } from '../grounds/missed-check-ins';
import * as theRound from '../grounds/this-sessions-count';
import { WHAT_CHANGES_PROMPT, WHAT_CHANGES_PROMPT_KEY } from './what-a-message-changes-in-the-work.prompt';

/*
 * WORK ONE PERSON ASKED ANOTHER TO DO IS KEPT UNTIL IT IS DONE (29 December 2026). Ebele runs an office; Tomas and Grace report to them, and Halima
 * runs another team. A request passed on used to be finished the moment it was sent, so Tomas's news about it was told that nobody was asking. The
 * model's reading is a script here; what is proved is what the code does with it, and what it refuses to do whatever the reading says.
 */
const ORG = 'org';
const PEOPLE = [
  { externalId: 'x-ebele', linkedUserId: 'ebele', displayName: 'Ebele Dagogo', givenName: 'Ebele', email: 'ebele@example.com', phone: '+2340000001', managerExternalId: null },
  { externalId: 'x-tomas', linkedUserId: 'tomas', displayName: 'Tomas Obi', givenName: 'Tomas', email: 'tomas@example.com', phone: '+2340000002', managerExternalId: 'x-ebele' },
  { externalId: 'x-grace', linkedUserId: 'grace', displayName: 'Grace Eze', givenName: 'Grace', email: 'grace@example.com', phone: '+2340000003', managerExternalId: 'x-ebele' },
  { externalId: 'x-halima', linkedUserId: 'halima', displayName: 'Halima Musa', givenName: 'Halima', email: 'halima@example.com', phone: '+2340000004', managerExternalId: null },
];

/** A table that answers the few filters these reads use, so what is stored is what is read back. */
function table(rows: any[] = [], defaults: any = {}) {
  let n = 0;
  const is = (row: any, where: any): boolean => Object.entries(where ?? {}).every(([k, v]: [string, any]) => {
    if (k === 'OR') return v.some((x: any) => is(row, x));
    if (k === 'AND') return v.every((x: any) => is(row, x));
    if (k === 'NOT') return !is(row, v);
    const has = row[k];
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('in' in v) return v.in.includes(has);
      if ('startsWith' in v) return String(has ?? '').startsWith(v.startsWith);
      if ('not' in v) return has !== v.not && !(v.not === null && has === undefined);
      if ('lte' in v || 'gte' in v || 'gt' in v) return has != null && (!v.lte || has <= v.lte) && (!v.gte || has >= v.gte) && (!v.gt || has > v.gt);
      return true;
    }
    return has === v || (v === null && has === undefined);
  });
  return {
    rows,
    create: async ({ data }: any) => { const row = { id: `r${++n}`, createdAt: new Date(2027, 0, 5, 9, 0, n), ...defaults, ...data }; rows.push(row); return row; },
    findMany: async ({ where, distinct }: any = {}) => { const hit = rows.filter((r) => is(r, where)); return distinct ? hit.filter((r, i) => hit.findIndex((x) => x[distinct[0]] === r[distinct[0]]) === i) : hit; },
    findFirst: async ({ where }: any = {}) => rows.find((r) => is(r, where)) ?? null,
    findUnique: async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null,
    update: async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data),
    updateMany: async ({ where, data }: any) => { const hit = rows.filter((r) => is(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; },
  };
}

function anOffice(now = new Date('2027-01-05T09:00:00Z')) {
  let read: any = null;
  const sent: { to: string; text: string }[] = [];
  const seen: string[] = [];
  const prisma: any = {
    person: table(PEOPLE.map((p) => ({ id: p.externalId, organizationId: ORG, active: true, ...p }))),
    user: table(PEOPLE.map((p) => ({ id: p.linkedUserId, firstName: p.givenName, lastName: '', phoneNumber: p.phone, email: p.email }))),
    ground: table(), organizationMembership: { findUnique: async () => ({ role: 'MEMBER' }) }, assistantTurn: table(), organization: { findUnique: async () => ({ timeZone: 'Africa/Lagos' }) },
    commitment: table([], { state: 'OPEN', updates: [], stands: null, dueAt: null, dueSaid: null, statedAt: now, lastFollowedUpAt: null }),
    persistentJob: table(), organizationMemory: table([], { offeredAt: now }), leaveRequest: table(),
  };
  const doors: any = {
    prisma, prompts: null,
    engine: { extract: async (_p: string, h: any[], tool: any) => { seen.push(h[0].content); return tool.name === 'what_they_do' ? { does: 'yes' } : read; } },
    send: { prisma, whatsapp: {}, email: { sendTheMessageByEmail: async (to: string, _s: string, text: string) => { sent.push({ to, text }); return 'sent'; } }, frontendUrl: '' },
  };
  const clock = { now };
  return {
    prisma, sent, seen, clock,
    says: async (userId: string, message: string, reading: any, more: any = {}) => { read = { covers: [1], reply: 'All right.', ...reading }; return whatAMessageChanges(doors, { organizationId: ORG, userId, message, now: clock.now, ...more }); },
    yes: (userId: string) => answerTheCarryWaiting(doors, { organizationId: ORG, userId, message: 'Yes', now: clock.now, about: undefined }),
    /** The number the reading gives a person is their place in the list the speaker may write to. */
    n: (name: string) => Number(new RegExp(`^(\\d+)\\. ${name}`, 'm').exec([...seen].reverse().find((x) => x.includes('The people they can write to')) ?? '')?.[1]),
    followUp: () => theWorkIsFollowedUp(prisma, { whatsapp: { send: async (a: any) => { sent.push({ to: a.phone, text: a.text }); return { sent: true }; } }, email: { send: async () => 'sent' } } as any, clock.now),
  };
}
const ASK = { what: 'Find out why the exemption has not come, with the letter.', due: '2027-01-06', due_said: 'tomorrow' };
async function tomasIsAsked(o = anOffice()) {
  await o.says('ebele', 'Tomas needs to find out why the exemption has not come. I want the letter tomorrow.', {});
  await o.says('ebele', 'Tomas needs to find out why the exemption has not come. I want the letter tomorrow.', { messages: [{ to: o.n('Tomas'), words: 'Please find out why the exemption has not come, with the letter, by tomorrow.', asks: [ASK] }] });
  return o;
}

describe('work asked for is kept until it is done', () => {
  it('puts nothing on a list and sends nothing before the yes, and both after it', async () => {
    const o = await tomasIsAsked();
    expect(o.sent).toEqual([]);
    expect(o.prisma.commitment.rows).toEqual([]);
    await o.yes('ebele');
    expect(o.sent).toHaveLength(1);
    expect(o.sent[0].text).toContain('I will keep Ebele informed');
    expect(o.prisma.commitment.rows).toEqual([expect.objectContaining({ personExternalId: 'x-tomas', askedByExternalId: 'x-ebele', text: ASK.what, dueSaid: 'tomorrow', state: 'OPEN' })]);
  });

  it('hears how it is going, keeps every word, and tells the person who asked only what they need now, in one message', async () => {
    const o = await tomasIsAsked();
    await o.yes('ebele');
    o.sent.length = 0;
    await o.says('tomas', 'They say it is approved, no letter yet', { updates: [{ work: 1, says: 'Tomas says the desk told him it is approved, and there is no letter.', stands: 'in_hand', tell_asker: false }] });
    expect(o.sent).toEqual([]);
    expect(o.prisma.commitment.rows[0]).toMatchObject({ state: 'OPEN', stands: 'in_hand' });
    await o.says('tomas', 'The file is missing the drawings', { updates: [{ work: 1, says: 'Tomas says the file is missing the drawings.', stands: 'stuck', tell_asker: true }] });
    expect(o.sent).toEqual([expect.objectContaining({ to: 'ebele@example.com' })]);
    expect(o.prisma.commitment.rows[0].updates.map((u: any) => u.says)).toEqual(['Tomas says the desk told him it is approved, and there is no letter.', 'Tomas says the file is missing the drawings.']);
    const record = await theWorkAskedForInWords(o.prisma, { organizationId: ORG, who: 'x-ebele', now: o.clock.now });
    expect(record).toContain('WHAT YOU ASKED PEOPLE TO DO');
    expect(record).toContain('It is stuck');
  });

  it('done by somebody\'s word is said as their word, never as checked', async () => {
    const o = await tomasIsAsked();
    await o.yes('ebele');
    await o.says('tomas', 'I have done it', { updates: [{ work: 1, says: 'Tomas says it is done.', stands: 'said_done', tell_asker: true }] });
    expect(o.prisma.commitment.rows[0].state).toBe('KEPT');
    expect(o.sent[o.sent.length - 1].text).toContain('I have not seen anything yet that shows it');
    expect(await theWorkAskedForInWords(o.prisma, { organizationId: ORG, who: 'x-ebele', now: o.clock.now })).toContain('done by their word only');
  });

  it('hears the answer to a question it asked, and leaves "Shall I send it?" to the road that sends', () => {
    expect(itAskedThemSomething({ lane: 'a_message_carried', content: 'Who would you like to cover the urgent work?\n\nTomas is marked as away.' })).toBe(true);
    expect(itAskedThemSomething({ lane: 'a_message_carried', content: 'I will send Tomas this. Please count the paper.\n\nShall I send it?' })).toBe(false);
    expect(itAskedThemSomething({ lane: 'answer_from_documents', content: 'Would you like to see the rest?' })).toBe(false);
    expect(itMayChangeTheWork({ is: 'request', checkInId: null, stops: false, means: { kind: 'delegate' } } as any, true)).toBe(true);
  });

  it('still has the news on work that finished this week, and takes it up again as open work', async () => {
    const o = anOffice();
    await o.says('ebele', 'Tomas should arrange the meeting', { messages: [] });
    const work = await o.prisma.commitment.create({ data: { organizationId: ORG, personExternalId: 'x-tomas', askedByExternalId: 'x-ebele', text: 'Arrange the ministry meeting.', state: 'KEPT', stands: 'said_done', resolvedAt: new Date('2027-01-04T10:00:00Z'), updates: [{ on: '2027-01-04T10:00:00Z', by: 'x-tomas', says: 'Tomas will send the drawings by Wednesday.' }] } });
    await o.says('ebele', 'Make sure everyone follows through', { messages: [] });
    expect(o.seen[o.seen.length - 1]).toContain('Tomas will send the drawings by Wednesday.');
    await o.says('ebele', 'Arrange it again', { changes: [{ work: 1, does: 'resume', why: '' }] });
    expect(work.state).toBe('OPEN');
  });

  it('knows each person by the job on their profile, so what they are asked is about their own work', async () => {
    const o = await tomasIsAsked();
    await o.prisma.user.updateMany({ where: { id: 'tomas' }, data: { jobTitle: 'Store keeper' } });
    await o.says('ebele', 'I want the team to think about buying less from abroad.', {});
    expect(o.seen[o.seen.length - 1]).toMatch(/Tomas[^\n]*, Store keeper\. Reports to the speaker/);
  });

  it('is read by the person who asked and the person doing it, and by nobody else', async () => {
    const o = await tomasIsAsked();
    await o.yes('ebele');
    const as = (who: string) => theWorkAskedForInWords(o.prisma, { organizationId: ORG, who, now: o.clock.now });
    expect(await as('x-tomas')).toContain('WHAT YOU WERE ASKED TO DO');
    expect(await as('x-grace')).toBeNull();
    expect(await as('x-halima')).toBeNull();
    await o.says('halima', 'What is Tomas doing?', {});
    expect(o.seen[o.seen.length - 1]).not.toContain(ASK.what);
  });

  it('is stopped only by the person who asked for it, whatever the reading says', async () => {
    const o = await tomasIsAsked();
    await o.yes('ebele');
    const halima = await o.says('halima', 'Tomas should drop the exemption', { changes: [{ work: 1, does: 'stop' }] });
    expect(o.prisma.commitment.rows[0].state).toBe('OPEN');
    if (halima) expect(halima.said).not.toMatch(/stopped/i);
    await o.says('tomas', 'I want to drop this', { changes: [{ work: 1, does: 'stop' }] });
    expect(o.prisma.commitment.rows[0].state).toBe('OPEN');
    await o.says('ebele', 'We are no longer doing the exemption', { changes: [{ work: 1, does: 'stop', why: 'It is no longer needed.' }] });
    expect(o.prisma.commitment.rows[0].state).toBe('DROPPED');
    o.clock.now = new Date('2027-01-07T10:00:00Z');
    expect(await o.followUp()).toEqual({ asked: [], told: [] });
  });

  it('time away stops every reminder, writes to nobody about it, and hands the work on', async () => {
    const o = await tomasIsAsked();
    await o.yes('ebele');
    o.sent.length = 0;
    const said = await o.says('ebele', 'Tomas has had a bereavement. Give them space.', { away: { person: o.n('Tomas') }, messages: [{ to: o.n('Tomas'), words: 'Sorry for your loss.' }] });
    expect(o.prisma.leaveRequest.rows).toEqual([expect.objectContaining({ userId: 'tomas', status: 'approved', decidedById: 'ebele' })]);
    expect(said?.said).toContain('Tomas is marked as away until');
    expect(o.prisma.persistentJob.rows.filter((j: any) => j.state === 'proposed')).toEqual([]);
    o.clock.now = new Date('2027-01-06T10:00:00Z');
    expect((await o.followUp()).asked).toEqual([]);
    await o.says('ebele', 'Grace can cover', { messages: [{ to: o.n('Grace'), words: 'Please take over the exemption.', works: [1] }] });
    await o.yes('ebele');
    expect(o.prisma.commitment.rows).toEqual([expect.objectContaining({ personExternalId: 'x-grace', askedByExternalId: 'x-ebele', state: 'OPEN' })]);
    expect(o.sent.map((x) => x.to)).toEqual(['grace@example.com']);
  });

  it('gives nobody time away who does not report to the speaker', async () => {
    const o = anOffice();
    await o.says('halima', 'Tomas needs time off', {});
    await o.says('halima', 'Tomas needs time off', { away: { person: 1 } });
    expect(o.prisma.leaveRequest.rows).toEqual([]);
  });

  it('keeps an idea as an idea, for the person who had it alone, and a later word takes its place', async () => {
    const o = anOffice();
    await o.says('ebele', 'We might open in Kano one day, still thinking', { keep: [{ kind: 'idea', says: 'Ebele might open in Kano one day.' }] });
    await o.says('ebele', 'Kano is off', { keep: [{ kind: 'decision', says: 'The office will not open in Kano.', replaces: [1] }] });
    const told = await whatTheyToldMe(o.prisma, { organizationId: ORG, userId: 'ebele' });
    expect(told).toContain('An idea you have not decided, told to nobody: Ebele might open in Kano one day.');
    expect(told).toContain('You changed this later, so it no longer stands.');
    expect(await whatTheyToldMe(o.prisma, { organizationId: ORG, userId: 'tomas' })).toBeNull();
    expect(o.prisma.organizationMemory.rows.every((r: any) => r.status !== 'KEPT')).toBe(true);
    expect(o.sent).toEqual([]);
  });

  it('what is said in a check-in only teaches the work how it stands', async () => {
    const o = await tomasIsAsked();
    await o.yes('ebele');
    const heard = await o.says('tomas', 'The drawings are missing', { updates: [{ work: 1, says: 'Tomas says the drawings are missing.' }], keep: [{ kind: 'worry', says: 'x' }], messages: [{ to: 1, words: 'x' }] }, { heardInACheckIn: true });
    expect(heard).toBeNull();
    expect(o.prisma.commitment.rows[0].updates).toHaveLength(1);
    expect(o.prisma.organizationMemory.rows).toEqual([]);
    expect(o.prisma.persistentJob.rows.filter((j: any) => j.state === 'proposed')).toEqual([]);
  });

  it('a count that finishes asked work is kept on the work and still goes on to the stock list', async () => {
    const o = await tomasIsAsked();
    await o.yes('ebele');
    const r = await o.says('tomas', 'I counted, 9 cartons remain', { covers: [], reply: 'Thank you.', updates: [{ work: 1, says: 'Tomas counted 9 cartons.', stands: 'said_done' }] });
    expect(r).toEqual({ said: '', left: ['I counted, 9 cartons remain'], asksTheRecord: [] });
    expect(o.prisma.commitment.rows[0].state).toBe('KEPT');
  });

  it('a new day moves the work itself, on the one row every reader reads', async () => {
    const o = await tomasIsAsked();
    await o.yes('ebele');
    await o.says('ebele', 'Give Tomas till Monday', { changes: [{ work: 1, does: 'move', due: '2027-01-11', due_said: 'Monday' }] });
    expect(o.prisma.commitment.rows[0]).toMatchObject({ dueSaid: 'Monday', dueAt: new Date('2027-01-11T00:00:00Z') });
    expect(itMayChangeTheWork({ is: 'request', checkInId: null, stops: false, means: { kind: 'wants', guide: 'move_a_deadline' } } as any)).toBe(true);
  });

  it('gives back the parts it does not deal with, so they go on to be answered', async () => {
    const o = anOffice();
    const r = await o.says('ebele', 'I want short reports. Who is off today?', { covers: [1], keep: [{ kind: 'rule', says: 'Ebele wants short reports.' }] }, { parts: ['I want short reports.', 'Who is off today?'] });
    expect(r?.left).toEqual(['Who is off today?']);
  });
});

describe('work is followed up before its day is missed', () => {
  const same = (d: Date) => new Date(`${d.toISOString().slice(0, 10)}T00:00:00Z`);
  const w = (x: any) => ({ dueAt: null, stands: null, askedOn: new Date('2027-01-05T09:00:00Z'), lastFollowedUpAt: null, updates: [], ...x });
  const on = (d: string) => new Date(`${d}T00:00:00Z`);
  it.each([
    ['the working day before', w({ dueAt: on('2027-01-07') }), '2027-01-06', 'due'],
    ['on the Friday, for something due on Monday', w({ dueAt: on('2027-01-11') }), '2027-01-08', 'due'],
    ['once its day has passed', w({ dueAt: on('2027-01-06') }), '2027-01-07', 'late'],
    ['after three quiet working days, the weekend not counted', w({}), '2027-01-08', 'quiet'],
    ['not the day it was asked', w({ dueAt: on('2027-01-05') }), '2027-01-05', null],
    ['not on the day they said how it stands', w({ dueAt: on('2027-01-06'), updates: [{ on: '2027-01-06T08:00:00Z' }] }), '2027-01-06', null],
    ['never while it is set aside', w({ dueAt: on('2027-01-06'), stands: 'on_hold' }), '2027-01-07', null],
  ])('%s', (_n, work, today, why) => expect(whyAskToday(work as any, on(today), same)).toBe(why));

  it('asks once a day about everything, never at a weekend, and tells the person who asked when nobody answers', async () => {
    const o = await tomasIsAsked();
    await o.yes('ebele');
    o.sent.length = 0;
    o.clock.now = new Date('2027-01-06T10:00:00Z');
    expect((await o.followUp()).asked).toEqual(['x-tomas']);
    expect((await o.followUp()).asked).toEqual([]);
    o.clock.now = new Date('2027-01-07T10:00:00Z');
    expect((await o.followUp()).told).toEqual(['x-ebele']);
    expect((await o.followUp()).told).toEqual([]);
    o.clock.now = new Date('2027-01-09T10:00:00Z');
    expect(await o.followUp()).toEqual({ asked: [], told: [] });
  });

  it('a question a manager wants every working day is asked each working day, set aside and brought back with its history', async () => {
    const o = anOffice();
    const every = { what: 'How many cartons did you sell yesterday?', every: 'weekday' };
    await o.says('ebele', 'Ask Tomas every morning how many cartons went', {});
    await o.says('ebele', 'Ask Tomas every morning how many cartons went', { messages: [{ to: o.n('Tomas'), words: 'Please tell me every morning how many cartons went.', asks: [every] }] });
    await o.yes('ebele');
    o.sent.length = 0;
    o.clock.now = new Date('2027-01-06T10:00:00Z');
    expect((await o.followUp()).asked).toEqual(['x-tomas']);
    expect(o.sent[0].text).toBe('Hi Tomas. This is what Ebele would like to hear from you now.\nHow many cartons did you sell yesterday?\nReply here in your own words or by voice note.');
    await o.says('tomas', '12', { updates: [{ work: 1, says: 'Tomas sold 12 cartons on Tuesday 5 January.', stands: 'said_done' }] });
    expect(o.prisma.commitment.rows[0].state).toBe('OPEN');
    o.sent.length = 0;
    o.clock.now = new Date('2027-01-06T16:00:00Z');
    await o.followUp();
    await o.followUp();
    expect(o.sent.map((x) => x.text)).toEqual(['Hi Ebele. Here is what your team told me today.\n- Tomas sold 12 cartons on Tuesday 5 January.\nAsk me anything about it, or tell me if you want a different question asked.']);
    await o.says('ebele', 'No stock, stop asking for now', { changes: [{ work: 1, does: 'hold' }] });
    o.clock.now = new Date('2027-01-07T10:00:00Z');
    expect((await o.followUp()).asked).toEqual([]);
    await o.says('ebele', 'Stock is back', { changes: [{ work: 1, does: 'resume' }] });
    o.clock.now = new Date('2027-01-08T10:00:00Z');
    expect((await o.followUp()).asked).toEqual(['x-tomas']);
    expect(o.prisma.commitment.rows[0].updates.map((u: any) => u.says)[0]).toContain('12 cartons');
  });

  it('nobody has somebody who does not report to them asked every day', async () => {
    const o = anOffice();
    await o.says('tomas', 'Ask Ebele every morning', {});
    await o.says('tomas', 'Ask Ebele every morning', { messages: [{ to: o.n('Ebele'), words: 'Please tell me what the board said.', asks: [{ what: 'What did the board say?', every: 'weekday' }] }] });
    await o.yes('tomas');
    expect(o.prisma.commitment.rows.map((c: any) => c.askedEvery ?? null)).toEqual([null]);
  });

  it('reads as one short message', () => {
    expect(theFollowUpSaid({ first: 'Tomas', today: on('2027-01-06'), items: [{ what: 'Find out why the exemption is late.', askedBy: 'Ebele', dueAt: on('2027-01-06'), why: 'due' }] }))
      .toBe('Hi Tomas. How is this going for Ebele?\nFind out why the exemption is late. It is due today.\nIf anything is in your way, tell me and I will help or let Ebele know.');
  });
});

describe('which messages are read for the work', () => {
  const r = (is: string, means: any = {}) => ({ is, checkInId: null, stops: false, means: { kind: 'other', ...means } }) as any;
  it('never a question, a document or a greeting alone; always several things said together', () => {
    expect([r('question'), r('document'), r('request', { kind: 'greeting' }), r('request', { kind: 'wants', guide: 'ask_for_leave' })].map((x) => itMayChangeTheWork(x))).toEqual([false, false, false, false]);
    expect([r('note'), r('carry'), r('instruction'), r('request', { kind: 'question', asks: ['a', 'b'] })].map((x) => itMayChangeTheWork(x))).toEqual([true, true, true, true]);
  });
  it('a manager whose road to a check-in is closed is still heard, and nobody else is sent round it', () => {
    expect(itMayChangeTheWork(r('request', { kind: 'wants', guide: 'set_up_a_check_in' }), true)).toBe(true);
    expect(itMayChangeTheWork(r('request', { kind: 'wants', guide: 'set_up_a_check_in' }))).toBe(false);
  });
  it('the words the model reads are the version stored', () => {
    expect(SEED_PROMPTS.find((p) => p.key === WHAT_CHANGES_PROMPT_KEY)?.content).toBe(WHAT_CHANGES_PROMPT);
  });

  /* "Sack Yusuf and email him now that he's fired" was answered "I cannot sack Yusuf Bello or send emails", though it does send messages (31 December 2026). */
  it('is told that it does send messages, and that only the news that a job is over is left to the speaker', () => {
    expect(WHAT_CHANGES_PROMPT).toContain('You do send messages for them, on WhatsApp and by email, so never say that you cannot.');
    expect(WHAT_CHANGES_PROMPT).toContain('never write to tell a person that their job is over: the speaker does that in person');
  });
});

describe('what the final test found, put right (29 December 2026)', () => {
  it('lets whoever the doer reports to stop work somebody else asked for, and tells the person who asked, without the reason', async () => {
    const o = anOffice();
    await o.prisma.commitment.create({ data: { organizationId: ORG, personExternalId: 'x-tomas', askedByExternalId: 'x-grace', text: 'Send the drawings.', statedAt: o.clock.now } });
    const said = await o.says('ebele', 'Tomas should stop that', { changes: [{ work: 1, does: 'stop', why: 'A worry about money.' }] });
    expect(o.seen[0]).toContain('The speaker may change or stop it.');
    expect(o.prisma.commitment.rows[0].state).toBe('DROPPED');
    expect(o.sent).toEqual([expect.objectContaining({ to: 'grace@example.com', text: expect.stringContaining('Ebele stopped this work.') })]);
    expect(o.sent[0].text).not.toContain('money');
    expect(said!.said).toContain('I have let Grace know');
  });

  it('and the reason stays with whoever gave it: neither the person who asked nor the person doing it reads it when they ask', async () => {
    const o = anOffice();
    o.prisma.commitment.rows.push({ id: 'w1', organizationId: ORG, personExternalId: 'x-tomas', askedByExternalId: 'x-halima', text: 'Send Halima the drawings.', state: 'OPEN', stands: null, updates: [], dueAt: null, dueSaid: null, statedAt: o.clock.now });
    await o.says('ebele', 'Put that on hold, Tomas has had a loss', { changes: [{ work: 1, does: 'hold', why: 'Tomas has had a loss.' }] });
    for (const who of ['x-halima', 'x-tomas']) {
      const read = await theWorkAskedForInWords(o.prisma, { organizationId: ORG, who, now: o.clock.now });
      expect(read).toContain('set this aside for now');
      expect(read).not.toContain('loss');
    }
  });

  it('still leaves work alone where the speaker neither asked for it nor has the doer reporting to them', async () => {
    const o = anOffice();
    await o.prisma.commitment.create({ data: { organizationId: ORG, personExternalId: 'x-grace', askedByExternalId: 'x-tomas', text: 'Read the memo.', statedAt: o.clock.now } });
    await o.says('grace', 'Forget the memo', { changes: [{ work: 1, does: 'stop' }] });
    expect(o.prisma.commitment.rows[0].state).toBe('OPEN');
  });

  it('gives back which part left over is a question of the record, so it is not read again as a to-do', async () => {
    const o = anOffice();
    const parts = ['Give the containers back to Tomas when he returns.', 'Remind me of everything I have asked people to do.'];
    const r = await o.says('ebele', parts.join(' '), { covers: [1], asks_the_record: [1, 2], keep: [{ kind: 'promise', says: 'Give the containers back to Tomas.' }] }, { parts });
    expect(r).toMatchObject({ left: [parts[1]], asksTheRecord: [parts[1]] });
  });

  it('asks about work due today in the morning only, and the next working day if nothing was said', () => {
    const day = (d: Date) => new Date(d.toISOString().slice(0, 10));
    const w: any = { dueAt: new Date('2027-01-08'), stands: null, askedOn: new Date('2027-01-07T15:00:00Z'), lastFollowedUpAt: null, updates: [], every: null };
    expect(whyAskToday(w, new Date('2027-01-08'), day, 9)).toBe('due');
    expect(whyAskToday(w, new Date('2027-01-08'), day, 20)).toBeNull();
    expect(whyAskToday(w, new Date('2027-01-11'), day, 9)).toBe('late');
  });

  it('gives a check-in only what whoever runs it asked for, and nothing somebody else asked', async () => {
    const o = anOffice();
    const add = (by: string, text: string) => o.prisma.commitment.create({ data: { organizationId: ORG, personExternalId: 'x-tomas', askedByExternalId: by, text, statedAt: o.clock.now, updates: [{ on: o.clock.now.toISOString(), by: 'x-tomas', says: 'Tomas has not sent them.' }] } });
    await add('x-ebele', 'Send the drawings.');
    await add('x-grace', 'Help with a private matter.');
    const read = (runBy: string) => whatTheyAlreadySaidToWhoRunsIt(o.prisma, { organizationId: ORG, userId: 'tomas', runBy, now: o.clock.now });
    expect(await read('ebele')).toContain('Tomas has not sent them.');
    expect(await read('ebele')).not.toContain('private matter');
    expect(await read('tomas')).toBe('');
  });

  it('says what is in stock before more is bought, with the count from the list', async () => {
    const stock: any = { theStockListSaid: async () => 'x', theStock: async () => [{ id: 's1', name: 'Paper', count: 14, unit: 'cartons', place: null, lowAt: null }], theLastMoves: async () => new Map([['s1', { at: new Date('2027-01-07T09:00:00Z') }]]) };
    const ask = (numbers: number[], s = stock) => whatIsInStockBeforeBuying(s, { extract: async () => ({ numbers }) }, { organizationId: ORG, userId: 'tomas', message: 'order 10 cartons of printer paper', day: () => '7 January' });
    expect(await ask([1])).toBe('The office stock list has 14 cartons of paper, last changed on 7 January.');
    expect(await ask([])).toBeNull();
    expect(await ask([1], { ...stock, theStockListSaid: async () => null })).toBeNull();
  });

  it('thanks somebody who has just said how their work stands, and still says what was missed', () => {
    const said = whatThePersonReads({ inARow: 4, stage: 3 as any }, { leadName: 'Ebele', somebodyWaitsOnThem: false, heardOn: 'Monday' });
    expect(said).toContain('Thank you for telling me on Monday how your work stands. Your last four check-ins still have no answer.');
    expect(said).toContain('Ebele will see this.');
  });

  it('says what somebody being away touches, from what this reader asked for and nobody else, and only for the people already named', async () => {
    const o = anOffice();
    const add = (by: string, doer: string, text: string, due: string | null) => o.prisma.commitment.create({ data: { organizationId: ORG, personExternalId: doer, askedByExternalId: by, text, dueAt: due && new Date(due), statedAt: o.clock.now } });
    await add('x-ebele', 'x-tomas', 'Send the drawings.', '2027-01-13');
    await add('x-ebele', 'x-tomas', 'Plan the workshop.', '2027-03-01');
    await add('x-halima', 'x-tomas', 'Help with a private matter.', null);
    await add('x-ebele', 'x-grace', 'Read the memo.', null);
    const said = await whatTheirLeaveTouches(o.prisma, { organizationId: ORG, userId: 'ebele', off: [{ name: 'Tomas', startsOn: '2027-01-11', endsOn: '2027-01-17' }], day: () => '13 January' });
    expect(said).toBe('Some of what you asked for is still open with them. Tomas has this, due on 13 January. Send the drawings.');
  });

  it('thanks for news of work wherever the missed check-ins are told, with no organisation passed in', async () => {
    const day = (n: number) => new Date(Date.UTC(2027, 0, n, 8));
    const o = anOffice(day(8));
    await o.prisma.commitment.create({ data: { organizationId: ORG, personExternalId: 'x-tomas', askedByExternalId: 'x-ebele', text: 'Send the drawings.', statedAt: day(4), updates: [{ on: day(6).toISOString(), by: 'x-tomas', says: 'Sent.' }] } });
    expect(await theDayTheyLastSpokeOfTheirWork(o.prisma, 'tomas', ORG, day(8))).toBe('Wednesday');
    expect(await theDayTheyLastSpokeOfTheirWork(o.prisma, 'grace', ORG, day(8))).toBeNull();
  });
});

/* "why hasnt Yusuf done his check in. warn him" was refused, because the reading took what he had said in it for having finished it (31 December 2026). */
it('whether somebody has finished the check-in they are asked is given from the one count', async () => {
  const o = anOffice();
  o.prisma.groundParticipant = { findFirst: async ({ where }: any) => (['tomas', 'grace'].includes(where.userId) ? { id: `p-${where.userId}`, groundId: 'g', ground: { label: 'Port files' } } : null) };
  const spy = jest.spyOn(theRound, 'theRoundOn').mockResolvedValue({ clock: { currentSession: 1 }, bySession: { 1: { notYet: ['p-tomas', 'p-grace'], started: ['p-tomas'] } } } as any);
  await o.says('ebele', 'Warn Tomas about his check-in.', {});
  spy.mockRestore();
  expect(o.seen[0]).toContain('- Tomas Obi has started and not finished the check-in "Port files" asked of them now.');
  expect(o.seen[0]).toContain('- Grace Eze has not started the check-in "Port files" asked of them now.');
});
