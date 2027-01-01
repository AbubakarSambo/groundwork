import { askGroundwork, textOf } from './request-92-harness';
import { CHECK_IN_SETUP_KIND, CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';

/* The usual end of a check-in is said back before the yes (D-165), worked out from today, so the day is read as a day here. */
const withTheUsualEnd = (s: string) => s.replace(/runs until \w+ \d+ \w+ \d{4}\./g, 'runs until (the usual end).');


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
    /* Ebele runs both, as her own row in each says (added for the 21 December demo run, F1.4: a hand-over names who stops running it). */
    id: 'idec', label: 'IDEC', brief: 'Each week you tell me where each IDEC application stands.', cadence: 'WEEKLY', initiatorId: 'ebele',
    participants: [
      { id: 'pp-ebele', userId: 'ebele', email: 'ebele@halden.test', user: { firstName: 'Ebele', lastName: 'Dagogo' }, partyType: 'INITIATOR', cameThroughTheLink: false, acceptedAt: null, checkIns: [] },
      { id: 'pp-musa', userId: 'musa', email: 'musa@halden.test', user: { firstName: 'Musa', lastName: 'Bello' }, partyType: 'CONTRIBUTOR', cameThroughTheLink: false, acceptedAt: new Date('2026-12-01'), checkIns: [] },
      { id: 'pp-ngozi', userId: null, email: 'ngozi@halden.test', nameGiven: 'Ngozi Eze', partyType: 'CONTRIBUTOR', cameThroughTheLink: false, acceptedAt: null, checkIns: [] },
    ],
  },
  {
    id: 'finance', label: 'Finance', brief: 'Each week you tell me what was paid and what is owed.', cadence: 'WEEKLY', initiatorId: 'ebele',
    participants: [
      { id: 'pp-ebele-f', userId: 'ebele', email: 'ebele@halden.test', user: { firstName: 'Ebele', lastName: 'Dagogo' }, partyType: 'INITIATOR', cameThroughTheLink: false, acceptedAt: null, checkIns: [] },
      { id: 'pp-patience', userId: 'patience', email: 'patience@halden.test', user: { firstName: 'Patience', lastName: 'Okafor' }, partyType: 'CONTRIBUTOR', cameThroughTheLink: false, acceptedAt: new Date('2026-12-01'), checkIns: [] },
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
  'Musa should lead the IDEC one, not me': { reply: '', changes: [{ checkIn: 1, lead: { name: 'Musa Bello' } }] },
  'Ngozi should run IDEC': { reply: '', changes: [{ checkIn: 1, lead: { name: 'Ngozi Eze' } }] },
  'Musa should run both of mine': { reply: '', changes: [{ checkIn: 1, lead: { name: 'Musa Bello' } }, { checkIn: 2, lead: { name: 'Musa Bello' } }] },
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
  /* WhatsApp is on for Halden's invitations, so how each goes is read as the sender decides it (howTheInvitationGoes). */
  const h = askGroundwork({ userId: 'ebele', role: 'MEMBER', engine, whatsAppIsOn: true });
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
  h.prisma.person.findMany = jest.fn(async ({ where }: any) => {
    /* A number on record for an address, as the invitation's sender reads it (theNumberOnRecord): only that person's own entry. */
    if (where?.phone) { const emails = (where.OR ?? []).map((x: any) => String(x.email?.equals ?? '').toLowerCase()); return ROSTER.filter((r: any) => r.phone && emails.includes(String(r.email).toLowerCase())); }
    return where?.active === false ? [] : ROSTER;
  });
  h.prisma.ground.findMany = jest.fn(async () => LIVE);
  h.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Halden', whatsappAddOnOn: o.whatsappOn === true, whatsappFreeUntil: null }));
  h.prisma.user.findUnique = jest.fn(async () => ({ role: 'MEMBER', organizationId: 'org-a', phoneNumber: null }));
  h.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'pp-lead-new', groundId: 'g-new-1' }));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'ebele-x' }, sessions: { value: [] } }) };
  const written = { opened: [] as any[], invited: [] as any[], numbers: [] as any[], changed: [] as any[], handed: [] as any[], welcomed: [] as any[] };
  (h.service as any).grounds = {
    mayOpenHere: async () => ({ may: true, waits: false }),
    create: jest.fn(async (_o: string, _u: string, dto: any) => { written.opened.push(dto); return { id: `g-new-${written.opened.length}` }; }),
    /* What each sender did: the mail went, and the opening went to each number given (D-094: the done line says this, from them). */
    /* Changed 20 December 2026: a number now goes with the invitation itself (the 19 December demo run, issue 5), so addParticipant keeps it and
       sends the WhatsApp half, as the real writer does. The invitation's own fields are recorded as before, the number beside them. */
    addParticipant: jest.fn(async (g: string, _o: string, _u: string, { phone, ...dto }: any) => { written.invited.push({ g, ...dto }); if (phone) written.numbers.push({ groundId: g, phone }); return { id: `pp-${written.invited.length}`, invitedAt: new Date(), onWhatsApp: !!phone }; }),
    addTheirWhatsAppNumber: jest.fn(async (i: any) => { written.numbers.push(i); return { said: 'kept', onWhatsApp: !!i.participantId?.startsWith('pp-') && i.participantId !== 'pp-lead-new' }; }),
    updateTimeline: jest.fn(async (g: string, u: string, dto: any) => { written.changed.push({ g, u, ...dto }); return {}; }),
    handTheCheckInTo: jest.fn(async (i: any) => { written.handed.push(i); return { groundId: i.groundId, label: 'IDEC', to: 'Musa Bello', toUserId: 'musa' }; }),
    /* Added 20 December 2026 (the 20 December demo run, F4.D2): the new lead is welcomed once, after every hand-over asked at once. */
    welcomeTheNewLead: jest.fn(async (...a: any[]) => { written.welcomed.push(a); }),
  };
  const say = async (m: string) => textOf(await h.service.respondOnWhatsApp('org-a', 'p1', m));
  const draft = () => [...kept].reverse().find((r) => r.kind === CHECK_IN_SETUP_KIND);
  const nothingWritten = () => Object.values(written).every((w) => w.length === 0);
  return { h, say, draft, kept, turns, written, nothingWritten };
}

describe('Ebele sets up and changes her check-ins on WhatsApp, in one conversation', () => {
  /* The WhatsApp invitation is said as it goes: in the organisation's night it waits for seven in the morning (D-138). These tests read the
     day's wording, so they run at ten in the morning UTC, whatever hour the suite is run at; they failed every night before. */
  beforeAll(() => jest.useFakeTimers({ now: new Date(`${new Date().toISOString().slice(0, 10)}T10:00:00Z`), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));
  afterAll(() => jest.useRealTimers());
  it('the set-up reads the check-ins she runs, with who is in each and whether they joined, never an address', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const turn = e.turns[0];
    expect(turn).toContain('The check-ins they run now:');
    expect(turn).toContain('1. "IDEC", every week, has not asked anybody anything yet, its question goes out at 8am. What it is for: "Each week you tell me where each IDEC application stands."');
    /* Changed for the 21 December demo run, F1.4: the fixture now says Ebele runs it (initiatorId), as her real row would, so she reads as who runs it. */
    expect(turn).toContain('People in it: 1. Ebele Dagogo (them), who runs it; 2. Musa Bello, joined; 3. Ngozi Eze, not joined yet');
    expect(turn).toContain('2. "Finance"');
    expect(turn).not.toContain('musa@halden.test');
  });

  it('"four check-ins please" opens four, each with the name she gave it, said back first and opened only on her yes', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const back = await e.say(FOUR);
    expect(withTheUsualEnd(back)).toBe([
      'Here is the check-in I will open. It is called "NASS", and it asks for updates on the bills before the National Assembly.\n\nAmal Yusuf (amal@halden.test) will be in it, and Amal will be invited by email.\n\nThey will read what it is for in these words, "You check in every week with your updates on the bills before the National Assembly."\n\nThey will check in every week, from 8 in the morning, and it runs until (the usual end). Tell me if you want it to end on another day.\n\nGroundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.',
      'Here is another check-in I will open. It is called "Federal", and it asks for updates on letters from federal bodies.\n\nMusa Bello (musa@halden.test, +234 803 000 0001) will be in it, and Musa will be invited by email and on WhatsApp.\n\nThey will read what it is for in these words, "You check in every week with your updates on letters from federal bodies."\n\nThey will check in every week, from 8 in the morning, and it runs until (the usual end). Tell me if you want it to end on another day.\n\nGroundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.',
      'Here is another check-in I will open. It is called "Lagos office", and it asks for updates on the Lagos office\'s open items.\n\nPatience Okafor (patience@halden.test) will be in it, and Patience will be invited by email.\n\nThey will read what it is for in these words, "You check in every week with your updates on the Lagos office\'s open items."\n\nThey will check in every week, from 8 in the morning, and it runs until (the usual end). Tell me if you want it to end on another day.\n\nGroundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.',
      'Here is another check-in I will open. It is called "Customs", and it asks for updates on import duty exemptions.\n\nAmal Yusuf (amal@halden.test) will be in it, and Amal will be invited by email.\n\nThey will read what it is for in these words, "You check in every week with your updates on import duty exemptions."\n\nThey will check in every week, from 8 in the morning, and it runs until (the usual end). Tell me if you want it to end on another day.\n\nGroundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.',
      'Your own WhatsApp number is not on record, so your check-ins will reach you by email. Tell me your number if you want them on WhatsApp as well.',
      'You can tell me more people to add at any time. Shall I do all of this?',
    ].join('\n\n'));
    expect(back).not.toMatch(/one at a time|Updates on finance/);
    expect(e.nothingWritten()).toBe(true);
    /* Changed 15 December 2026 (round 4, group F, D-094): the done line says how each person was invited, from what the senders returned. */
    expect(await e.say('yes')).toBe('I have opened "NASS". Amal Yusuf has been invited by email. I have opened "Federal". Musa Bello has been invited by email and on WhatsApp. I have opened "Lagos office". Patience Okafor has been invited by email. I have opened "Customs". Amal Yusuf has been invited by email.');
    expect(e.written.opened.map((g) => g.label)).toEqual(['NASS', 'Federal', 'Lagos office', 'Customs']);
  });

  it('"change the finance check-in so the statement is due in three working days" changes Finance, never starts a fifth one', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const back = await e.say('Change the finance check-in so the statement is due in three working days');
    expect(back).toBe('In "Finance", the people in it will read what it is for in these words, "Each week you tell me what was paid and what is owed. The bank statement is due within three working days of the month end." Shall I make this change?');
    expect(e.nothingWritten()).toBe(true);
    expect(await e.say('yes')).toBe('I have changed what "Finance" is for.');
    expect(e.written.changed).toEqual([{ g: 'finance', u: 'ebele', brief: 'Each week you tell me what was paid and what is owed. The bank statement is due within three working days of the month end.' }]);
    expect(e.written.opened).toEqual([]);
  });

  it('"Musa should lead the IDEC one" is said back with who reads what, and handed over only on her yes', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const back = await e.say('Musa should lead the IDEC one, not me');
    /* Changed for the 21 December demo run, F1.4 and F4.F1.4: "it reports to them" left Abubakar unable to tell who "them" was (himself), so
       who stops running it and who can still read it are said by name (the seventh recording, F1.4: only what is true, no reporting line), "you" to the reader. */
    expect(back).toBe('I will make Musa Bello the person who runs "IDEC". Musa Bello gets what the person who runs it gets, for this check-in only, and is not asked the questions the others answer. I will tell Musa Bello so. You will no longer be one of the people in it. You can still read all of it. Shall I make this change?');
    expect(e.written.handed).toEqual([]);
    expect(await e.say('yes')).toBe('Musa Bello now runs "IDEC" and has been told so. You are no longer one of the people in it. You can still read all of it.');
    expect(e.written.handed).toEqual([{ groundId: 'idec', organizationId: 'org-a', userId: 'ebele', to: { participantId: 'pp-musa', name: 'Musa Bello' } }]);
  });

  /* The 20 December demo run, F4.D2 and F5.D2: Hajiya Fatima, handed both check-ins at once, was told once for each, on WhatsApp and by email.
     Every hand-over is written first, and the new lead is welcomed once after the last, so the one welcome names all they run. */
  it('two check-ins handed to one person at once welcome them once, after both are handed over', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    /* The 21 December demo run, F1.4: what is handed to one person is said once, with both check-ins, before and after. */
    const back = await e.say('Musa should run both of mine');
    console.log(`EBELE READS\n${back}`);
    expect(back).toContain('I will make Musa Bello the person who runs "IDEC" and "Finance". Musa Bello gets what the person who runs a check-in gets, for these check-ins only');
    expect(back.match(/gets what the person who runs/g)).toHaveLength(1);
    expect(e.written.welcomed).toEqual([]);
    const done = await e.say('yes');
    console.log(`EBELE READS\n${done}`);
    expect(done.match(/now runs/g)).toHaveLength(1);
    expect(e.written.handed.map((h) => h.groundId)).toEqual(['idec', 'finance']);
    expect(e.written.welcomed).toEqual([['org-a', 'musa', 'ebele']]);
  });

  /* Changed with the 19 December demo run, issue 6: "Make Fatima the lead" fell to adding her as somebody who answers, because only somebody who
     had joined could be handed a check-in. Somebody in it who has not joined yet is handed it now, given their sign-in, and told they run it. */
  it('somebody in it who has not joined yet can be handed it, on her yes', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    expect(await e.say('Ngozi should run IDEC')).toContain('I will make Ngozi Eze the person who runs "IDEC".');
    expect(e.written.handed).toEqual([]);
    await e.say('yes');
    expect(e.written.handed).toEqual([{ groundId: 'idec', organizationId: 'org-a', userId: 'ebele', to: { participantId: 'pp-ngozi', name: 'Ngozi Eze' } }]);
  });

  it('a team list with names and numbers is added to IDEC, with each number kept, never "which check-in" or "done on the web"', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    const back = await e.say(TEAM);
    expect(back).toBe('I will add Tunde Bakare (tunde@halden.test, +234 803 000 0002) and Garba Sani (garba@halden.test, +234 803 000 0003) to "IDEC", and each of them will be invited by email and on WhatsApp. Shall I make this change?');
    expect(back).not.toMatch(/Which check-in|on the web/);
    /* Changed 15 December 2026 (round 4, group F, D-094): the done line says how each person was invited, from what the senders returned. */
    expect(await e.say('yes')).toBe('I have added Tunde Bakare and Garba Sani to "IDEC". Tunde Bakare and Garba Sani have been invited by email and on WhatsApp.');
    expect(e.written.invited).toEqual([{ g: 'idec', email: 'tunde@halden.test', displayName: 'Tunde Bakare' }, { g: 'idec', email: 'garba@halden.test', displayName: 'Garba Sani' }]);
    expect(e.written.numbers.map((n) => n.phone)).toEqual(['+234 803 000 0002', '+234 803 000 0003']);
  });

  it('her own WhatsApp number is asked for when it is not on record, and kept through the one writer for a lead\'s number', async () => {
    const e = ebele({ whatsappOn: true });
    await e.say('Set up a check-in');
    expect(e.turns[0]).toContain('Their own WhatsApp number: not on record.');
    expect(await e.say('A check-in for the Abuja office please, Amal, weekly')).toMatch(/Your own WhatsApp number is not on record, so your check-ins will reach you by email\. Tell me your number if you want them on WhatsApp as well\.\n\nYou can tell me more people to add at any time\. Shall I open it\?$/);
    const back = await e.say('It is +234 803 111 2222');
    expect(back).toMatch(/I will keep \+234 803 111 2222 as your own WhatsApp number, so your check-ins reach you there as well as by email\.\n\nYou can tell me more people to add at any time\. Shall I do all of this\?$/);
    /* Changed 15 December 2026 (round 4, group F, D-094): the done line says how each person was invited, from what the senders returned. */
    expect(await e.say('yes')).toBe('I have opened "Abuja office". Amal Yusuf has been invited by email. Your own WhatsApp number is kept, so your check-ins reach you there as well.');
    expect(e.written.numbers).toEqual([expect.objectContaining({ groundId: 'g-new-1', participantId: 'pp-lead-new', phone: '+234 803 111 2222' })]);
  });

  it('the draft is one row while it talks, the say-back its own row, and a message read as something else lets it go', async () => {
    const e = ebele();
    await e.say('Set up a check-in');
    await e.say('Change the finance check-in so the statement is due in three working days');
    /* Changed for B3 (D-20-06): the say-back is stored as its own item, and the draft row it replaced is closed, so one row waits. */
    expect(e.kept.filter((r) => r.kind === CHECK_IN_SETUP_KIND && r.state === 'PARKED')).toHaveLength(1);
    expect(e.draft().state).toBe('PARKED');
    await e.h.service.whatTheMessageIs('org-a', 'p1', { message: 'Did that actually work?', channel: 'whatsapp', open: [] });
    expect(e.draft().state).toBe('DROPPED');
    expect(e.nothingWritten()).toBe(true);
  });
});
