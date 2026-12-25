import { askGroundwork, textOf } from './request-92-harness';
import { CHECK_IN_SETUP_KIND, CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';

/**
 * SET-UP BY WHATSAPP IS ONE CONVERSATION OVER THE LIVE CHECK-INS (Halden round 3, group 6), AS EBELE READS IT.
 *
 * Ebele runs two check-ins already, IDEC (Musa Bello and Ngozi Eze are in it) and Finance (Patience Okafor). On WhatsApp she asks for four
 * check-ins at once, changes Finance so the statement is due in three working days, adds her team to IDEC with their numbers, hands IDEC to
 * Musa, and gives her own number when it is asked for. The model is stubbed with what Gemini gives back for each message; what is checked is
 * what she reads, that nothing is written before her yes, that each yes is written through the screen's own writers, and that what she reads
 * afterwards comes from what those writers returned.
 */
const LIVE = [
  {
    id: 'idec', label: 'IDEC', brief: 'Each week you tell me where each IDEC application stands.', cadence: 'WEEKLY',
    participants: [
      { id: 'pp-ebele', userId: 'ebele', email: 'ebele@halden.test', user: { firstName: 'Ebele', lastName: 'Dagogo' } },
      { id: 'pp-musa', userId: 'musa', email: 'musa@halden.test', user: { firstName: 'Musa', lastName: 'Bello' } },
      { id: 'pp-ngozi', userId: null, email: 'ngozi@halden.test', nameGiven: 'Ngozi Eze' },
    ],
  },
  {
    id: 'finance', label: 'Finance', brief: 'Each week you tell me what was paid and what is owed.', cadence: 'WEEKLY',
    participants: [
      { id: 'pp-ebele-f', userId: 'ebele', email: 'ebele@halden.test', user: { firstName: 'Ebele', lastName: 'Dagogo' } },
      { id: 'pp-patience', userId: 'patience', email: 'patience@halden.test', user: { firstName: 'Patience', lastName: 'Okafor' } },
    ],
  },
];

const ROSTER = [
  { externalId: 'ebele-x', displayName: 'Ebele Dagogo', email: 'ebele@halden.test', phone: null, managerExternalId: null },
  { externalId: 'musa-x', displayName: 'Musa Bello', email: 'musa@halden.test', phone: '+2348030000001', managerExternalId: 'ebele-x' },
  { externalId: 'patience-x', displayName: 'Patience Okafor', email: 'patience@halden.test', phone: null, managerExternalId: 'ebele-x' },
  { externalId: 'amal-x', displayName: 'Amal Yusuf', email: 'amal@halden.test', phone: null, managerExternalId: 'ebele-x' },
];

const FOUR = 'Four check-ins please. NASS for Amal on the bills before the Assembly, Federal for Musa on federal letters, the Lagos office for Patience, and Customs for Amal. All weekly.';
const TEAM = 'Add these to IDEC: Tunde Bakare tunde@halden.test +234 803 000 0002, Garba Sani garba@halden.test +234 803 000 0003';

/** What Gemini gives back for each of her messages, as the one set-up conversation. */
const GEMINI: Record<string, any> = {
  'Set up a check-in': { reply: 'Happy to. What do you want to set up or change?' },
  [FOUR]: {
    reply: '',
    newCheckIns: [
      { name: 'NASS', updatesOn: 'the bills before the National Assembly', people: [{ id: 'amal-x', name: 'Amal' }], cadence: 'WEEKLY' },
      { name: 'Federal', updatesOn: 'letters from federal bodies', people: [{ id: 'musa-x', name: 'Musa' }], cadence: 'WEEKLY' },
      { name: 'Lagos office', updatesOn: "the Lagos office's open items", people: [{ id: 'patience-x', name: 'Patience' }], cadence: 'WEEKLY' },
      { name: 'Customs', updatesOn: 'import duty exemptions', people: [{ id: 'amal-x', name: 'Amal' }], cadence: 'WEEKLY' },
    ],
  },
  'Change the finance check-in so the statement is due in three working days': {
    reply: '',
    changes: [{ checkIn: 2, brief: 'Each week you tell me what was paid and what is owed. The bank statement is due within three working days of the month end.' }],
  },
  'Musa should lead the IDEC one, not me': { reply: '', changes: [{ checkIn: 1, handTo: 2 }] },
  'Ngozi should run IDEC': { reply: 'Ngozi Eze has not joined IDEC yet, so she cannot run it yet. Do you want to hand it to somebody else?', changes: [{ checkIn: 1, handTo: 3 }] },
  [TEAM]: {
    reply: '',
    changes: [{ checkIn: 1, addPeople: [{ name: 'Tunde Bakare', email: 'tunde@halden.test', phone: '+234 803 000 0002' }, { name: 'Garba Sani', email: 'garba@halden.test', phone: '+234 803 000 0003' }] }],
  },
  'A check-in for the Abuja office please, Amal, weekly': { reply: 'What is your own WhatsApp number, so your check-ins reach you there too?', newCheckIns: [{ name: 'Abuja office', updatesOn: "the Abuja office's open items", people: [{ id: 'amal-x', name: 'Amal' }], cadence: 'WEEKLY' }] },
  'It is +234 803 111 2222': { reply: '', myPhone: '+234 803 111 2222' },
};

function ebele(o: { whatsappOn?: boolean } = {}) {
  const turns: string[] = [];
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      /* The one reading: "Did that actually work?" is a question; everything else is left to the set-up waiting. */
      if (prompt === UNDERSTAND_PROMPT) return /^Did that actually work\?/.test(String(h[0].content)) ? { kind: 'question' } : null;
      if (prompt !== CHECK_IN_SETUP_PROMPT) return null;
      const content = String(h[0].content);
      turns.push(content);
      const m = /Their new message: ([\s\S]*)$/.exec(content)?.[1] ?? '';
      return GEMINI[m] ?? { reply: 'Go on.' };
    }),
  };
  const h = askGroundwork({ userId: 'ebele', role: 'MEMBER', engine });
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any = {}) => [...kept].reverse().find((r) => r.state === 'PARKED' && (!where?.kind || r.kind === where.kind)) ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async () => kept.filter((r) => r.state === 'PARKED'));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async ({ where, data }: any) => {
    const hit = kept.filter((r) => (!where.id || r.id === where.id) && (!where.state || r.state === where.state) && (!where.kind || r.kind === where.kind) && (where.summary === undefined || r.summary === where.summary));
    for (const r of hit) Object.assign(r, data);
    return { count: hit.length };
  });
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'ebele-x', displayName: 'Ebele Dagogo', active: true, linkedUserId: 'ebele', email: 'ebele@halden.test', phone: null }));
  h.prisma.person.findMany = jest.fn(async ({ where }: any) => (where?.active === false ? [] : ROSTER));
  h.prisma.ground.findMany = jest.fn(async () => LIVE);
  h.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Halden' }));
  /* WhatsApp is part of every plan, so the platform's one switch is what says it is on. */
  (h.service as any).whatsapp = { ...(h.service as any).whatsapp, isEnabled: async () => o.whatsappOn === true };
  h.prisma.user.findUnique = jest.fn(async () => ({ role: 'MEMBER', organizationId: 'org-a', phoneNumber: null }));
  h.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'pp-lead-new', groundId: 'g-new-1' }));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'ebele-x' }, sessions: { value: [] } }) };
  const written = { opened: [] as any[], invited: [] as any[], numbers: [] as any[], changed: [] as any[], handed: [] as any[] };
  (h.service as any).grounds = {
    create: jest.fn(async (_o: string, _u: string, dto: any) => { written.opened.push(dto); return { id: `g-new-${written.opened.length}` }; }),
    addParticipant: jest.fn(async (g: string, _o: string, _u: string, dto: any) => { written.invited.push({ g, ...dto }); return { id: `pp-${written.invited.length}` }; }),
    addTheirWhatsAppNumber: jest.fn(async (i: any) => { written.numbers.push(i); return { said: 'kept' }; }),
    updateTimeline: jest.fn(async (g: string, u: string, dto: any) => { written.changed.push({ g, u, ...dto }); return {}; }),
    handTheCheckInTo: jest.fn(async (i: any) => { written.handed.push(i); return { groundId: i.groundId, label: 'IDEC', to: 'Musa Bello', toUserId: 'musa' }; }),
  };
  const say = async (m: string) => textOf(await h.service.respondOnWhatsApp('org-a', 'p1', m));
  const draft = () => [...kept].reverse().find((r) => r.kind === CHECK_IN_SETUP_KIND);
  const nothingWritten = () => Object.values(written).every((w) => w.length === 0);
  return { h, say, draft, kept, turns, written, nothingWritten };
}

describe('Ebele sets up and changes her check-ins on WhatsApp, in one conversation', () => {
  it('the set-up reads the check-ins she runs, with who is in each and whether they joined, never an address', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const turn = e.turns[0];
    expect(turn).toContain('The check-ins they run now:');
    expect(turn).toContain('1. "IDEC", every week. What it is for: "Each week you tell me where each IDEC application stands."');
    expect(turn).toContain('People in it: 1. Ebele Dagogo (them), joined; 2. Musa Bello, joined; 3. Ngozi Eze, not joined yet');
    expect(turn).toContain('2. "Finance"');
    expect(turn).not.toContain('musa@halden.test');
  });

  it('"four check-ins please" opens four, each with the name she gave it, said back first and opened only on her yes', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const back = await e.say(FOUR);
    expect(back).toBe([
      'Here is the check-in I will open. It is called "NASS", and it asks for updates on the bills before the National Assembly. I will run it as a check-in to keep a read on live work. Amal Yusuf (amal@halden.test) will be in it, and they will be emailed an invitation. They will read what it is for in these words, "You check in every week with your updates on the bills before the National Assembly." They will check in every week.',
      'Here is another check-in I will open. It is called "Federal", and it asks for updates on letters from federal bodies. I will run it as a check-in to keep a read on live work. Musa Bello (musa@halden.test) will be in it, and they will be emailed an invitation. They will read what it is for in these words, "You check in every week with your updates on letters from federal bodies." They will check in every week.',
      'Here is another check-in I will open. It is called "Lagos office", and it asks for updates on the Lagos office\'s open items. I will run it as a check-in to keep a read on live work. Patience Okafor (patience@halden.test) will be in it, and they will be emailed an invitation. They will read what it is for in these words, "You check in every week with your updates on the Lagos office\'s open items." They will check in every week.',
      'Here is another check-in I will open. It is called "Customs", and it asks for updates on import duty exemptions. I will run it as a check-in to keep a read on live work. Amal Yusuf (amal@halden.test) will be in it, and they will be emailed an invitation. They will read what it is for in these words, "You check in every week with your updates on import duty exemptions." They will check in every week.',
      'Shall I do all of this?',
    ].join(' '));
    expect(back).not.toMatch(/one at a time|Updates on finance/);
    expect(e.nothingWritten()).toBe(true);
    expect(await e.say('yes')).toBe('I have opened "NASS". Amal Yusuf has been invited. I have opened "Federal". Musa Bello has been invited. I have opened "Lagos office". Patience Okafor has been invited. I have opened "Customs". Amal Yusuf has been invited.');
    expect(e.written.opened.map((g) => g.label)).toEqual(['NASS', 'Federal', 'Lagos office', 'Customs']);
  });

  it('"change the finance check-in so the statement is due in three working days" changes Finance, never starts a fifth one', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const back = await e.say('Change the finance check-in so the statement is due in three working days');
    expect(back).toBe('In "Finance", the people in it will read what it is for in these words, "Each week you tell me what was paid and what is owed. The bank statement is due within three working days of the month end." Shall I make this change?');
    expect(e.nothingWritten()).toBe(true);
    expect(await e.say('yes')).toBe('I have changed "Finance". The people in it now read the new words about what it is for.');
    expect(e.written.changed).toEqual([{ g: 'finance', u: 'ebele', brief: 'Each week you tell me what was paid and what is owed. The bank statement is due within three working days of the month end.' }]);
    expect(e.written.opened).toEqual([]);
  });

  it('"Musa should lead the IDEC one" is said back with who reads what, and handed over only on her yes', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const back = await e.say('Musa should lead the IDEC one, not me');
    expect(back).toBe('I will hand "IDEC" to Musa Bello to run. You stay on it as the person it reports to, and you still read all of it. Musa Bello will read it as the person who runs it does, for this check-in only. Shall I make this change?');
    expect(e.written.handed).toEqual([]);
    expect(await e.say('yes')).toBe('Musa Bello now runs "IDEC". You are still on it as the person it reports to, and you still read all of it.');
    expect(e.written.handed).toEqual([{ groundId: 'idec', organizationId: 'org-a', userId: 'ebele', participantId: 'pp-musa' }]);
  });

  it('somebody who has not joined is never handed a check-in, whatever the model says', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    expect(await e.say('Ngozi should run IDEC')).toBe('Ngozi Eze has not joined IDEC yet, so she cannot run it yet. Do you want to hand it to somebody else?');
    expect(e.draft().payload.changes).toEqual([]);
    expect(e.written.handed).toEqual([]);
  });

  it('a team list with names and numbers is added to IDEC, with each number kept, never "which check-in" or "done on the web"', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const back = await e.say(TEAM);
    expect(back).toBe('I will add Tunde Bakare (tunde@halden.test, +234 803 000 0002) and Garba Sani (garba@halden.test, +234 803 000 0003) to "IDEC", and each of them will be emailed an invitation. Shall I make this change?');
    expect(back).not.toMatch(/Which check-in|on the web/);
    expect(await e.say('yes')).toBe('I have added Tunde Bakare and Garba Sani to "IDEC", and they have each been invited.');
    expect(e.written.invited).toEqual([{ g: 'idec', email: 'tunde@halden.test', displayName: 'Tunde Bakare' }, { g: 'idec', email: 'garba@halden.test', displayName: 'Garba Sani' }]);
    expect(e.written.numbers.map((n) => n.phone)).toEqual(['+234 803 000 0002', '+234 803 000 0003']);
  });

  it('her own WhatsApp number is asked for when it is not on record, and kept through the one writer for a lead\'s number', async () => {
    const e = ebele({ whatsappOn: true });
    await e.say('Set up a check-in');
    expect(e.turns[0]).toContain('Their own WhatsApp number: not on record.');
    expect(await e.say('A check-in for the Abuja office please, Amal, weekly')).toMatch(/Your own WhatsApp number is not on record, so your check-ins will reach you by email\. Tell me your number if you want them on WhatsApp as well\. Shall I open it\?$/);
    const back = await e.say('It is +234 803 111 2222');
    expect(back).toMatch(/I will keep \+234 803 111 2222 as your own WhatsApp number, so your check-ins reach you there as well as by email\. Shall I do all of this\?$/);
    expect(await e.say('yes')).toBe('I have opened "Abuja office". Amal Yusuf has been invited. Your own WhatsApp number is kept, so your check-ins reach you there as well.');
    expect(e.written.numbers).toEqual([expect.objectContaining({ groundId: 'g-new-1', participantId: 'pp-lead-new', phone: '+234 803 111 2222' })]);
  });

  it('the draft is one row, carried on in place, and a message read as something else lets it go', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    await e.say('Change the finance check-in so the statement is due in three working days');
    expect(e.kept.filter((r) => r.kind === CHECK_IN_SETUP_KIND)).toHaveLength(1);
    expect(e.draft().state).toBe('PARKED');
    await e.h.service.whatTheMessageIs('org-a', 'p1', { message: 'Did that actually work?', channel: 'whatsapp', open: [] });
    expect(e.draft().state).toBe('DROPPED');
    expect(e.nothingWritten()).toBe(true);
  });
});
