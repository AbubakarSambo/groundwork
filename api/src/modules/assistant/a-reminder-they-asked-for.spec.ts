import { sendTheRemindersDue, theirRemindersSaid, whatTheyAskedOfTheirReminders, theMomentThere } from './a-reminder-they-asked-for';
import { itIsForACheckIn, whatTheMessageIs, whatTheModelReads } from './who-a-message-is-for';
import { FIRST_MESSAGES, BUSINESS_INITIATED } from '../whatsapp/a-message-outside-the-window';

/**
 * ONE REMINDER, ON THE DAY THEY CHOOSE, AND NOTHING THEY DID NOT ASK FOR (Hafsah, 31 December 2026). The model's reading is stood in; what is
 * proved is what is kept, what is said back, when it goes, that it goes once, and that nobody else ever reads it.
 */
const ORG = 'org-kestrel';
const AMARA = { externalId: 'amara', email: 'amara@kestrel.test', timezone: 'Africa/Lagos' };
const NOW = new Date('2027-01-04T09:00:00Z'); // Monday 4 January, 10:00 in Lagos

function aBed() {
  const todos: any[] = [];
  const settings = new Map<string, any>();
  const sent: { by: string; to: string; text: string; kind?: string }[] = [];
  const fits = (r: any, w: any): boolean => Object.entries(w ?? {}).every(([k, v]: [string, any]) => {
    if (v instanceof Date) return new Date(r[k]).getTime() === v.getTime();
    if (v && typeof v === 'object') return (!('startsWith' in v) || String(r[k] ?? '').startsWith(v.startsWith)) && (!v.gt || r[k] > v.gt) && (!v.lte || r[k] <= v.lte);
    return r[k] === v;
  });
  const people = [{ organizationId: ORG, active: true, phone: '+2348012345678', ...AMARA }, { organizationId: 'org-other', active: true, phone: '+2348099999999', externalId: 'amara', email: 'other@other.test' }];
  const prisma: any = {
    organization: { findUnique: async () => ({ timeZone: 'Africa/Lagos', country: 'NG' }), findMany: async () => [{ id: ORG }] },
    todo: {
      create: async ({ data }: any) => { const row = { id: `t-${todos.length + 1}`, state: 'OPEN', createdAt: NOW, ...data }; todos.push(row); return row; },
      findMany: async ({ where }: any) => todos.filter((t) => fits(t, where)).sort((a, b) => a.dueAt - b.dueAt),
      findFirst: async ({ where }: any) => todos.find((t) => fits(t, where)) ?? null,
      updateMany: async ({ where, data }: any) => { const hit = todos.filter((t) => fits(t, where)); hit.forEach((t) => Object.assign(t, data)); return { count: hit.length }; },
    },
    person: { findFirst: async ({ where }: any) => people.find((p) => fits(p, where)) ?? null },
    platformSetting: {
      create: async ({ data }: any) => { if (settings.has(data.key)) throw new Error('unique'); settings.set(data.key, data.value); return data; },
      deleteMany: async ({ where }: any) => ({ count: settings.delete(where.key) ? 1 : 0 }), findUnique: async () => null,
    },
  };
  const doors: any = {
    prisma, frontendUrl: '',
    whatsapp: { isEnabled: async () => true, whichOfTheseHaveItOn: async (ids: string[]) => new Set(ids), hasSaidStop: async () => false, sendFor: async (_o: string, to: string, text: string, c: any) => { sent.push({ by: 'whatsapp', to, text, kind: c.kind }); return { sent: true }; } },
    email: { sendTheMessageByEmail: async (to: string, subject: string, text: string) => { sent.push({ by: 'email', to, text: `${subject}. ${text}` }); return 'sent'; } },
  };
  const say = (reminders: any[], o: any = {}) => whatTheyAskedOfTheirReminders({ prisma, engine: { extract: async () => ({ reminders }) } },
    { organizationId: ORG, person: AMARA, message: 'x', before: [], channel: 'whatsapp', now: NOW, ...o });
  return { todos, sent, doors, prisma, say };
}

describe('a reminder they asked for', () => {
  it('is set on the exact day, said back, and needs no yes; with no time it is the start of the morning', async () => {
    const b = aBed();
    expect(await b.say([{ does: 'set', what: 'call the bank', day: '2027-01-05' }])).toBe('I will remind you to call the bank at 8am on Tuesday 5 January, here on WhatsApp.');
    expect(b.todos).toHaveLength(1);
    expect(b.todos[0]).toMatchObject({ organizationId: ORG, personExternalId: 'amara', text: 'call the bank', dueAt: new Date('2027-01-05T07:00:00Z') });
  });

  it('goes once across two runs of the job, on its day, and not before', async () => {
    const b = aBed();
    await b.say([{ does: 'set', what: 'call the bank', day: '2027-01-05', time: '15:00' }], { channel: 'email' });
    await sendTheRemindersDue(b.doors, new Date('2027-01-05T13:55:00Z'));
    expect(b.sent).toHaveLength(0);
    const at = new Date('2027-01-05T14:00:00Z');
    await Promise.all([sendTheRemindersDue(b.doors, at), sendTheRemindersDue(b.doors, at)]);
    await sendTheRemindersDue(b.doors, new Date('2027-01-05T14:05:00Z'));
    expect(b.sent).toEqual([{ by: 'email', to: 'amara@kestrel.test', text: 'Your reminder to call the bank. You asked me to remind you to call the bank today. Tell me when it is done, or give me another day.' }]);
  });

  it('two at once each get their own', async () => {
    const b = aBed();
    const said = await b.say([{ does: 'set', what: 'call the bank', day: '2027-01-05', time: '09:30' }, { does: 'set', what: 'send the letter', day: '2027-01-07' }]);
    expect(b.todos.map((t) => t.text)).toEqual(['call the bank', 'send the letter']);
    expect(said).toMatch(/call the bank at 9:30am on Tuesday 5 January.*\n.*send the letter at 8am on Thursday 7 January/);
    /* Past a day from now WhatsApp may not take it, so they are told where it comes. */
    expect(said).toMatch(/I will send it to amara@kestrel\.test by email\.$/);
  });

  it('no day, or a day that has passed, is asked about in one question, and nothing is kept', async () => {
    const b = aBed();
    expect(await b.say([{ does: 'set', what: 'call the bank' }])).toBe('Which day should I remind you to call the bank?');
    expect(await b.say([{ does: 'set', what: 'call the bank', day: '2027-01-02' }])).toBe('Saturday 2 January has already passed. Which day should I remind you to call the bank?');
    expect(b.todos).toHaveLength(0);
  });

  it('moved, it goes on the new day at the same time and not on the old one', async () => {
    const b = aBed();
    await b.say([{ does: 'set', what: 'call the bank', day: '2027-01-05', time: '15:00' }]);
    expect(await b.say([{ does: 'move', which: 1, day: '2027-01-06' }])).toMatch(/^I have moved it\. I will remind you to call the bank at 3pm on Wednesday 6 January\./);
    await sendTheRemindersDue(b.doors, new Date('2027-01-05T14:00:00Z'));
    expect(b.sent).toHaveLength(0);
    await sendTheRemindersDue(b.doors, new Date('2027-01-06T14:00:00Z'));
    expect(b.sent).toHaveLength(1);
  });

  it.each([['cancel', /^I have cancelled your reminder to call the bank\.$/], ['done', /^I have marked it as done/]])('%s, it never goes', async (does, says) => {
    const b = aBed();
    await b.say([{ does: 'set', what: 'call the bank', day: '2027-01-05' }]);
    expect(await b.say([{ does }])).toMatch(says);
    await sendTheRemindersDue(b.doors, new Date('2027-01-05T07:00:00Z'));
    expect(b.sent).toHaveLength(0);
  });

  it('is never at night: a late hour is said as the next morning', async () => {
    const b = aBed();
    expect(await b.say([{ does: 'set', what: 'lock the store', day: '2027-01-04', time: '23:30' }])).toMatch(/at 7am on Tuesday 5 January/);
  });

  it('another person and another organisation never see it, change it or get it', async () => {
    const b = aBed();
    await b.say([{ does: 'set', what: 'call the bank', day: '2027-01-05' }]);
    expect(await theirRemindersSaid(b.prisma, ORG, 'her-lead', NOW)).toEqual([]);
    expect(await theirRemindersSaid(b.prisma, 'org-other', 'amara', NOW)).toEqual([]);
    expect(await b.say([{ does: 'cancel', which: 1 }], { person: { externalId: 'her-lead' } })).toBe('You have no reminder set, so there is nothing to change.');
    await sendTheRemindersDue(b.doors, new Date('2027-01-05T07:00:00Z'));
    expect(b.sent.map((s) => s.to)).toEqual([b.sent[0].by === 'whatsapp' ? '+2348012345678' : 'amara@kestrel.test']);
  });

  it('is not one of the day\'s messages, and STOP and the 24 hours still hold it', () => {
    expect(FIRST_MESSAGES.has('reminder')).toBe(false);
    expect(BUSINESS_INITIATED.has('reminder')).toBe(true);
  });

  it('is said by the one reading of a message, which is told the reminders they have; on its own it never goes into a check-in', async () => {
    const r: any = await whatTheMessageIs({ extract: async () => ({ is: 'note', reminder: true }) }, null, { message: 'make it Wednesday', channel: 'whatsapp', open: [] });
    expect(r.reminder).toBe(true);
    expect(itIsForACheckIn(r)).toBe(false);
    expect(itIsForACheckIn({ is: 'answer', checkInId: 'c', stops: false, reminder: true })).toBe(true);
    expect(whatTheModelReads({ message: 'done', channel: 'whatsapp', open: [], reminders: ['call the bank, sent at 8am on Tuesday 5 January'] }, [])).toContain('- call the bank, sent at 8am');
  });

  it('a time there is that time on their clock', () => {
    expect(theMomentThere('2027-07-01', '08:00', 'Europe/London').toISOString()).toBe('2027-07-01T07:00:00.000Z');
  });
});
