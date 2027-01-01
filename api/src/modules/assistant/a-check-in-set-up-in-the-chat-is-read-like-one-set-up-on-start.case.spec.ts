import { PartyType } from '@prisma/client';
import { askGroundwork, textOf } from './request-92-harness';
import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';
import { ConversationService } from '../conversation/conversation.service';
import { EXPECTATION_PROMPT } from '../conversation/prompt-library';
import { boardAs, person } from '../board/the-switchboards-sections-harness';
import { theCollectionsBoardFor } from '../board/the-collections-board.service';
import { whatThisPersonShouldRaise } from '../board/raising-invoices-on-time';
import { theTypeOnRecord } from '../board/the-switchboard';
import { CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';

/* The usual end of a check-in is said back before the yes (D-165), worked out from today, so the day is read as a day here. */
const withTheUsualEnd = (s: string) => s.replace(/runs until \w+ \d+ \w+ \d{4}\./g, 'runs until (the usual end).');


/**
 * A CHECK-IN SET UP IN THE CHAT IS READ LIKE ONE SET UP ON /start (Hafsah, in the browser, 22 November 2026: "it didn't hold").
 *
 * Msingi Foods' lead set up "Updates on sales of 8 freezers and activation of 4 Drop Access points" by talking to Groundwork. It was
 * opened as "a regular read on live work" with no kind of work, none of her targets went on record, and its board said "Nothing is on
 * this board yet". The chat opened it through GroundsService.create and nothing else: her words were never read.
 *
 * Here the lead sets it up in the chat, word for word as she would, and says yes. The model is stubbed with what Gemini returns: the one
 * reading of her words (a sales team), and her set-up's assessment (each agent's 8 freezers and 4 points, as the team's aims). Then the
 * board is served as the lead, as Kito who checks in, and as an admin.
 */
const PEOPLE = [
  person('p-lead', 'u-lead', 'Neema', 'Achieng', PartyType.INITIATOR),
  person('p-kito', 'u-kito', 'Kito', 'Dube'),
  person('p-lerato', 'u-lerato', 'Lerato', 'Nkosi'),
];

const WHAT_SHE_SAID = 'Set up a check-in for my 2 reps. They each sell 8 freezers and activate 4 Drop Access points a week.';

/** What Gemini's assessment of her set-up returns: the team's aims, in her words, with their numbers. */
const aTarget = (aim: string, words: string, target: number) => ({ id: `t-${target}`, aim, words, target, whose: 'The team', saidWordForWord: true });
const HER_SETUP_ASSESSED = [
  aTarget('Each rep sells 8 freezers a week.', 'They each sell 8 freezers', 8),
  aTarget('Each rep activates 4 Drop Access points a week.', 'activate 4 Drop Access points a week', 4),
];

/** The model, as Gemini answers each call this path makes. */
function gemini() {
  return {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, history: any[]) => {
      /* The one reading of the situation and the kind (which-situation-this-is.ts). */
      if (/say which situation it is, how sure you are/.test(prompt)) return { scenario: 'PULSE_CHECK', confidence: 'low', kind: 'sales team' };
      /*
       * The set-up's turn (a-check-in-set-up-by-talking.ts). Changed 24 November 2026: the set-up is led by the model, which reads the whole
       * conversation and writes each reply, so this answers as Gemini would for each thing she says, instead of reading one answer into a slot.
       */
      if (prompt === CHECK_IN_SETUP_PROMPT) {
        const said = /Their new message: ([\s\S]*)$/.exec(String(history?.[0]?.content ?? ''))?.[1] ?? '';
        /* Changed 17 December 2026 (D-247W): a set-up's targets are kept by its one writer, from the set-up's own reading of them, as Gemini gives them. */
        if (/freezers/.test(said)) return { reply: 'Who are your two reps? Give me an email address for each of them.', newCheckIns: [{ updatesOn: 'sales of 8 freezers and activation of 4 Drop Access points', targets: [{ name: 'Freezers sold a week', target: 8, unit: 'freezers', whose: 'each' }, { name: 'Drop Access points activated a week', target: 4, unit: 'points', whose: 'each' }] }] };
        if (/kito@/.test(said)) return { reply: 'How often should they check in?', newCheckIns: [{ people: [{ name: 'Kito Dube', email: 'kito@msingi.test' }, { name: 'Lerato Nkosi', email: 'lerato@msingi.test' }] }] };
        if (/Every week/.test(said)) return { reply: '', newCheckIns: [{ cadence: 'WEEKLY' }] };
        return null;
      }
      /* Each person's own number: nobody is named in what she typed, so nobody's own. */
      if (prompt === EXPECTATION_PROMPT) return { expectations: [] };
      return null;
    }),
  };
}

function theChat() {
  const db = { ground: null as any, objectives: [] as any[], held: [] as any[], setupWords: null as any, kindRead: null as any };
  const engine = gemini();
  const h = askGroundwork({ userId: 'u-lead', role: 'MEMBER', engine, participants: [{ groundId: 'g-old', partyType: 'INITIATOR' }] });
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async () => [...kept].reverse().find((r) => r.state === 'PARKED') ?? null);
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'u-lead', displayName: 'Neema Achieng', active: true, linkedUserId: 'u-lead' }));
  h.prisma.person.findMany = jest.fn(async ({ where }: any) => (where?.active === false ? [] : [{ externalId: 'u-lead', displayName: 'Neema Achieng', managerExternalId: null, active: true, email: 'neema@msingi.test' }]));
  /* The new check-in, as the database would hold it once opened. */
  h.prisma.ground.findUnique = jest.fn(async () => db.ground);
  h.prisma.groundParticipant.findFirst = jest.fn(async ({ where }: any) => (where?.userId === 'u-lead' ? { id: 'p-lead' } : null));
  h.prisma.checkIn.findFirst = jest.fn(async () => ({ id: 'c-lead-1', sessionNumber: 1 }));
  h.prisma.leadSetupWords = { upsert: jest.fn(async ({ create }: any) => { db.setupWords = create; return create; }), findUnique: jest.fn(async () => db.setupWords) };
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'u-lead' }, sessions: { value: [] } }) };

  /* GroundsService's writers, as the chat calls them. */
  (h.service as any).grounds = {
    mayOpenHere: async () => ({ may: true, waits: false }),
    create: jest.fn(async (_o: string, _u: string, dto: any) => {
      db.ground = { id: 'g-new', initiatorId: 'u-lead', organizationId: 'org-a', peopleWorkTogether: true, participants: PEOPLE, scenario: dto.scenario, kindOfWork: dto.kindOfWork ?? null, label: dto.label };
      return { id: 'g-new' };
    }),
    addParticipant: jest.fn(async (_g: string, _o: string, _u: string, dto: any) => ({ id: dto.email.startsWith('kito') ? 'p-kito' : 'p-lerato' })),
    addTheirWhatsAppNumber: jest.fn(async () => ({ said: 'kept' })),
    keepWhatSetupGave: jest.fn(async () => undefined),
  };

  /* The conversation's own writers, the real ones, on the same record. */
  const conversationDb: any = new Proxy({
    ground: { findUnique: jest.fn(async () => ({ ...db.ground, organization: { release1SalesBoardOn: true } })) },
    organization: { findUnique: jest.fn(async () => ({ release1SalesBoardOn: true })) },
    conversationTurn: { findMany: jest.fn(async () => []) },
    groundObjective: {
      count: jest.fn(async () => db.objectives.length), findMany: jest.fn(async () => db.objectives.map((o) => ({ ...o }))),
      createMany: jest.fn(async (a: any) => { db.objectives.push(...a.data); return { count: a.data.length }; }),
      create: jest.fn(async (a: any) => { db.objectives.push(a.data); return a.data; }), update: jest.fn(async () => ({})),
    },
    planProposal: { findMany: jest.fn(async () => db.held.map((x) => ({ fields: x.fields }))), create: jest.fn(async (a: any) => { db.held.push(a.data); return a.data; }) },
  }, {
    get(target: any, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !prop.startsWith('$')) {
        target[prop] = { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0), create: jest.fn(async (a: any) => a), update: jest.fn(async (a: any) => a), createMany: jest.fn(async () => ({ count: 0 })), updateMany: jest.fn(async () => ({ count: 0 })), upsert: jest.fn(async (a: any) => a.create) };
      }
      return target[prop];
    },
  });
  const conversation: any = new ConversationService(conversationDb, {} as any, engine as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
  /* Her set-up's assessment is Gemini's, stubbed; what is kept from it is the conversation's own writer. */
  conversation.assessAndThenRead = jest.fn(async (checkIn: any, how: any) => {
    await conversation.keepTheAimsTheySaid(checkIn, { about: { isTheLead: true, who: 'Neema Achieng', checkInId: checkIn.id, groundId: checkIn.groundId, participantId: checkIn.participantId }, targets: HER_SETUP_ASSESSED }, how.setup);
  });
  (h.service as any).conversation = conversation;
  /* The board's writer of a target, which the set-up's one writer keeps her targets through. */
  (h.service as any).board = { createObjective: jest.fn(async (_g: string, _u: string, dto: any) => { const o = { ...dto, setByParticipantId: 'p-lead' }; db.objectives.push(o); return o; }) };
  h.prisma.groundParticipant.findMany = jest.fn(async () => [{ id: 'p-kito', email: 'kito@msingi.test' }, { id: 'p-lerato', email: 'lerato@msingi.test' }]);
  (h.service as any).events = { emit: jest.fn() };

  const say = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
  /* What runs after the reply (nothing holds it) has finished. */
  const settled = async () => { for (let i = 0; i < 50; i++) await new Promise((r) => setImmediate(r)); };
  return { say, settled, db, grounds: (h.service as any).grounds, conversation };
}

async function theBoardAs(db: any, userId: string, role: string) {
  const objectives = db.objectives.map((o: any, i: number) => ({ id: `o-${i}`, groundId: 'g-1', count: 0, prevCount: 0, sortOrder: i, addedAtSession: null, ...o }));
  return boardAs({ people: PEOPLE, initiatorId: 'u-lead', label: db.ground?.label, scenario: db.ground?.scenario, objectives, checkIns: [], kindOfWork: db.ground?.kindOfWork ?? null }, userId, role);
}

describe('a check-in set up in the chat, as Neema at Msingi Foods sets it up', () => {
  async function setItUp() {
    const chat = theChat();
    const said: string[] = [];
    said.push(await chat.say(WHAT_SHE_SAID));
    said.push(await chat.say('Kito Dube kito@msingi.test\nLerato Nkosi lerato@msingi.test'));
    said.push(await chat.say('Every week'));
    said.push(await chat.say('yes'));
    await chat.settled();
    return { ...chat, said };
  }

  it('is said back and opened as a sales team, with her words kept, and her targets on record with nothing waiting for a card', async () => {
    const { said, grounds, db, conversation } = await setItUp();
    expect(withTheUsualEnd(said[2])).toBe('Here is the check-in I will open. It asks for updates on sales of 8 freezers and activation of 4 Drop Access points.\n\nKito Dube (kito@msingi.test) and Lerato Nkosi (lerato@msingi.test) will be in it, and each of them will be invited by email.\n\nEach of them will read what it is for in these words, "You check in every week with your updates on sales of 8 freezers and activation of 4 Drop Access points."\n\nThey will check in every week, from 8 in the morning, and it runs until (the usual end). Tell me if you want it to end on another day.\n\nThe board will track these targets.\nEach of them has their own target of Freezers sold a week, 8 freezers, counted against what each person does.\nEach of them has their own target of Drop Access points activated a week, 4 points, counted against what each person does.\n\nIt gets the board for sales team, because that fits what it tracks. You can change it on the People page.\n\nYou can tell me more people to add at any time. Shall I open it?');
    expect(said[3]).toBe('I have opened "Updates on sales of 8 freezers and activation of 4 Drop Access points". Kito Dube and Lerato Nkosi have been invited. The board now tracks the 4 targets you gave.');
    expect(grounds.create.mock.calls[0][2]).toEqual(expect.objectContaining({ scenario: 'OKR_ALIGNMENT', kindOfWork: 'sales team', cadence: 'WEEKLY' }));
    expect(db.setupWords?.text).toContain('They each sell 8 freezers and activate 4 Drop Access points a week.');
    /* Read as /start reads a set-up: assessed as set-up, her targets read from her words, then what else set-up gave. */
    expect(conversation.assessAndThenRead).toHaveBeenCalledWith(expect.objectContaining({ id: 'c-lead-1', participantId: 'p-lead', groundId: 'g-new' }), expect.objectContaining({ howItEnded: 'setup saved', setup: expect.objectContaining({ words: expect.arrayContaining([WHAT_SHE_SAID]) }) }));
    expect(grounds.keepWhatSetupGave).toHaveBeenCalledWith('g-new', 'u-lead', 'c-lead-1');
    expect(db.held).toEqual([]);
    /* One target of their own for each rep, with their name on it; the set-up's assessment keeps none beside them (D-247W). */
    expect(db.objectives.map((o: any) => [o.name, o.target, o.ownerParticipantId])).toEqual([
      ['Freezers sold a week', 8, 'p-kito'],
      ['Freezers sold a week', 8, 'p-lerato'],
      ['Drop Access points activated a week', 4, 'p-kito'],
      ['Drop Access points activated a week', 4, 'p-lerato'],
    ]);
  });

  it('the lead, Kito and an admin each read a sales board with her two targets, and nobody reads that nothing is on it', async () => {
    const { db } = await setItUp();
    for (const [userId, role] of [['u-lead', 'MEMBER'], ['u-kito', 'MEMBER'], ['u-admin', 'ADMIN']] as const) {
      const b = await theBoardAs(db, userId, role);
      const served = JSON.stringify(b);
      expect(b.kindOfWork).toBe('sales team');
      const names = (b.objectives ?? []).map((o: any) => o.name);
      if (userId === 'u-kito') expect(names).toEqual(expect.arrayContaining(['Freezers sold a week should reach 8 for you.', 'Drop Access points activated a week should reach 4 for you.']));
      else expect(names).toEqual(['Freezers sold a week should reach 8 for Kito Dube.', 'Freezers sold a week should reach 8 for Lerato Nkosi.', 'Drop Access points activated a week should reach 4 for Kito Dube.', 'Drop Access points activated a week should reach 4 for Lerato Nkosi.']);
      expect(served).not.toContain('Nothing is on this board yet');
      expect(served).not.toContain('No targets set yet');
    }
  });
});

/*
 * SOMEBODY ADDED WITH THEIR OWN PART LEAVES WHAT IT IS FOR AS IT IS (20-day run, retest 14, D-08-R14-04). Amani asked Ask to bring Faith into
 * the Shela Dunes brochure check-in, "She is doing the rates insert and the directions page", and the set-up rewrote what everybody in it reads
 * with Faith's two pages, so Neema's invitation said the check-in is about the rates insert and the directions page. The set-up is told that
 * adding somebody with their part is an add alone.
 */
describe('adding somebody with their own part', () => {
  it('is an add alone: the set-up is told what it is for stays as it is for everybody in it', () => {
    expect(CHECK_IN_SETUP_PROMPT).toContain("never one person's own part: somebody added with the pages or the jobs they will do is addPeople alone, and what the check-in is for stays as it is for everybody in it.");
  });
});

/**
 * A SIGNED CONTRACT SENT TO ASK IS SET UP AS ITS PROJECT (the Busara brief, item 6). Amina runs the sales check-in, and forwards the contract
 * she signed. The model is stubbed with what Gemini reads of it; the money, the invoices and the deal are the product's own.
 */
describe('a signed contract, as Amina forwards it to Ask', () => {
  let OWED_BRIEF = '';
  const THE_CONTRACT_SENT = 'Contract between Savanna Trust and the organisation for a savings study in Uganda. Total KES 6,000,000. Inception report 15 January 2027, 30%. Field data 30 April 2027, 40%. Final report 15 July 2027, 30%. Invoices are payable within 30 days. Pay to Equity Bank account number 0123456789012.';
  const AS_READ = {
    name: 'Savings study', brief: 'Each week you say how the savings study for Savanna Trust is going, and what is in the way.',
    contract: { client: 'Savanna Trust', country: 'Uganda', value: 6000000, currency: 'KES', paymentDays: 30, milestones: [
      { name: 'the inception report', due: '2027-01-15', share: 30 }, { name: 'the field data', due: '2027-04-30', share: 40 }, { name: 'the final report', due: '2027-07-15', share: 30 }] },
  };

  function aminasChat(read: any = AS_READ, more: { collects?: boolean; deals?: any[]; bills?: any[] } = {}) {
    const engine = { respond: jest.fn(async () => { throw new Error('no composing here'); }), extract: jest.fn(async (prompt: string, history: any[]) => {
      if (/Say what the file is for/.test(prompt)) return { for: 'set-up' };
      /* What Gemini read live: sure of the situation, with a kind of work that situation does not have. */
      if (/say which situation it is, how sure you are/.test(prompt)) return { scenario: 'COLLECTIONS', confidence: 'high', kind: "an office's open items", workDescribed: true };
      if (prompt === CHECK_IN_SETUP_PROMPT && /Their new message: Set up a check-in/.test(String(history[0].content))) return { reply: '', newCheckIns: [{ name: 'Client invoices', updatesOn: 'what is owed to us', brief: OWED_BRIEF, cadence: 'WEEKLY', day: 'Monday', people: [{ id: 'u-amina', name: 'Amina Diallo' }] }] };
      if (prompt === CHECK_IN_SETUP_PROMPT) { asked.push(String(history[0].content)); return { reply: 'What is missing?', newCheckIns: [read] }; }
      return null;
    }) };
    const asked: string[] = [];
    const h = askGroundwork({ userId: 'u-amina', role: 'MEMBER', engine });
    const kept: any[] = [];
    const items: any[] = [
      ...(more.deals ?? [{ id: 'd1', kind: 'deal', groundId: 'g-sales', name: 'Savanna Trust', stage: 'Quoted', ownerParticipantId: 'p-amina', fields: { Value: 'KES 6,000,000' }, updatedAt: new Date('2026-12-01'), ground: { initiatorId: 'u-amina', workStages: null, participants: [{ id: 'p-amina' }] } }]),
      ...(more.bills ?? []),
    ];
    let project: any = null;
    /* The check-in for what is owed, once she opens one here, as the save keeps it. */
    let owed: any = null;
    const p: any = h.prisma;
    p.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
    /* What waits is read as the database reads it: by its kind, and by the channel it was said back on. */
    const fits = (r: any, w: any): boolean => (!w?.OR || w.OR.some((x: any) => fits(r, x))) && (typeof w?.kind !== 'string' || r.kind === w.kind) && !w?.kind?.notIn?.includes(r.kind)
      && (!w?.payload?.path || r.payload?.[w.payload.path[0]] === w.payload.equals);
    p.assistantProposal.findFirst = jest.fn(async ({ where }: any) => [...kept].reverse().find((r) => r.state === 'PARKED' && fits(r, where)) ?? null);
    p.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
    p.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'u-amina', displayName: 'Amina Diallo', active: true, linkedUserId: 'u-amina' }));
    p.person.findMany = jest.fn(async ({ where }: any) => (where?.active === false ? [] : [
      { externalId: 'u-amina', displayName: 'Amina Diallo', managerExternalId: null, active: true, email: 'amina@msingi.test' },
      { externalId: 'u-juma', displayName: 'Juma Okello', managerExternalId: 'u-amina', active: true, email: 'juma@msingi.test' }]));
    p.organization.findUnique = jest.fn(async () => ({ name: 'Msingi', release2CollectionsOn: true, release3InvoicesOn: true, release5ProjectsOn: true }));
    p.ground.findFirst = jest.fn(async () => ({ id: 'g-sales' }));
    p.ground.findMany = jest.fn(async ({ where }: any) => (where?.scenario === 'COLLECTIONS' ? (owed ? [owed] : more.collects === false ? [] : [{ id: 'g-fees', label: 'Client invoices' }]) : []));
    p.ground.findUnique = jest.fn(async ({ where }: any) => (where.id === 'g-project' ? project : where.id === owed?.id ? owed : null));
    p.groundParticipant.findMany = jest.fn(async ({ where }: any) => (owed && where?.groundId === owed.id ? owed.participants : []));
    p.workItem = {
      findMany: jest.fn(async ({ where }: any) => items.filter((i) => ['id', 'kind', 'stage', 'groundId'].every((k) => { const w = where[k]; return w === undefined || (Array.isArray(w?.in) ? w.in.includes(i[k]) : typeof w !== 'string' || i[k] === w); }))),
      create: jest.fn(async ({ data }: any) => { const r = { id: `w${items.length + 1}`, ...data }; items.push(r); return r; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
    };
    const opens = (_o: string, _u: string, dto: any, how: any) => {
      if (dto.scenario === 'COLLECTIONS') {
        owed = { id: 'g-owed', organizationId: 'org-a', initiatorId: 'u-amina', label: dto.label, brief: dto.brief, scenario: dto.scenario, kindOfWork: dto.kindOfWork ?? null, checkInType: how.theTypeAgreed ?? null, checkInTypeConfirmedAt: how.theTypeAgreed ? new Date() : null,
          participants: [{ id: 'p-amina-owed', userId: 'u-amina', partyType: 'INITIATOR', roleAsDescribed: null, user: { firstName: 'Amina', jobTitle: 'Head of partnerships' } }] };
        return Promise.resolve({ id: 'g-owed' });
      }
      project = { id: 'g-project', organizationId: 'org-a', label: dto.label, scenario: dto.scenario, kindOfWork: dto.kindOfWork, sent: dto };
      return Promise.resolve({ id: 'g-project' });
    };
    (h.service as any).grounds = { mayOpenHere: async () => ({ may: true, waits: false }), create: jest.fn(opens), createForLead: jest.fn(opens), addParticipant: jest.fn(), theQuestionsForPeople: async () => [] };
    const board = { createObjective: jest.fn(async (_g: string, _u: string, dto: any) => ({ id: 'o1', ...dto })) };
    (h.service as any).board = board;
    (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'u-amina' }, sessions: { value: [] } }) };
    const send = async (caption = 'We signed with Savanna Trust') => { const r = await h.service.aFileArrived('org-a', 'p1', 'u-amina', { fileName: 'contract.pdf', named: true, what: 'document', caption, words: THE_CONTRACT_SENT, mimeType: 'application/pdf', buffer: null } as any, { checkIn: null }); return { for: r.for, said: textOf(r.reply) }; };
    const say = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
    /* The same, through the WhatsApp door itself: the message as Meta sends it, and what she is sent back. */
    const onHerPhone = () => {
      const door = anInboundHarness({ open: [], who: { personId: 'p1', userId: 'u-amina' } });
      door.whatsapp.fetchMediaOn.mockResolvedValue({ buffer: Buffer.from('pdf'), mimeType: 'application/pdf' });
      (door.service as any).documents = { textOutOf: jest.fn(async () => THE_CONTRACT_SENT) };
      (door.service as any).assistant = h.service;
      /* The one reading of her "Yes.", as Gemini read it live. */
      (h.service as any).whatTheMessageIs = jest.fn(async () => ({ is: 'request', checkInId: null, stops: false, means: { kind: 'agreement' } }));
      const arrives = async (message: any) => { const before = door.said.length; await door.service.handle('org-a', { entry: [{ changes: [{ value: { messages: [{ id: `wamid.${Math.random()}`, from: '254700000103', ...message }] } }] }] }, 'ours'); return door.said.slice(before).join('\n'); };
      return {
        sendsTheContract: () => arrives({ type: 'document', document: { id: 'm-contract', mime_type: 'application/pdf', filename: 'contract.pdf', caption: 'We signed with Savanna Trust' } }),
        writes: (words: string) => arrives({ type: 'text', text: { body: words } }),
      };
    };
    return { board, send, say, onHerPhone, items, asked, grounds: (h.service as any).grounds, project: () => project, owed: () => owed, prisma: p };
  }

  it('is said back whole, with each milestone, its share, its amount and the month it is paid, and nothing is written before the yes', async () => {
    const chat = aminasChat();
    const { said } = await chat.send();
    console.log(`WHAT AMINA READS\n${said}`);
    expect(said).toContain('It is the project for your contract with Savanna Trust in Uganda, which is worth KES 6,000,000. Its board will track these 3 milestones. The inception report is due on 15 January 2027. It is 30% of the contract, KES 1,800,000, expected in February 2027. The field data is due on 30 April 2027. It is 40% of the contract, KES 2,400,000, expected in May 2027. The final report is due on 15 July 2027. It is 30% of the contract, KES 1,800,000, expected in August 2027. Savanna Trust has 30 days to pay each invoice. An invoice for each one waits in "Client invoices" until the milestone is done. I will also move your deal Savanna Trust to Won.');
    expect(said).toContain('Nobody else is in it yet, and you can tell me who to add at any time.');
    expect(said).toContain('You will check in every week');
    expect(said).toContain('it runs until Thursday 15 July 2027');
    expect(said).toContain('Shall I open it?');
    expect(chat.items).toHaveLength(1);
    /* A bank account in the contract is never read by the model or kept. */
    expect(chat.asked[0]).not.toContain('0123456789012');
  });

  it('on her yes, opens the project with its milestones, an invoice waiting for each, and the deal won and not invoiced again', async () => {
    const chat = aminasChat();
    await chat.send();
    const done = await chat.say('Yes');
    console.log(`WHAT AMINA READS AFTER HER YES\n${done}`);
    expect(done).toContain('I have opened "Savings study". Its board tracks the 3 milestones of the contract. 3 invoices wait in "Client invoices", and whoever runs it is told when each one is ready to go out. Your deal Savanna Trust is now at Won.');
    expect(chat.project()).toMatchObject({ kindOfWork: 'a funded project', label: 'Savings study' });
    /* The people in it are told what it is for, and never what it is worth. */
    expect(chat.project().sent.brief).not.toMatch(/6,000,000|KES/);
    expect(chat.items.filter((i) => i.kind === 'milestone').map((i) => [i.name, i.fields.Share, i.fields.Amount, i.dueAt.toISOString().slice(0, 10)])).toEqual([
      ['the inception report', '30%', 'KES 1,800,000', '2027-01-15'], ['the field data', '40%', 'KES 2,400,000', '2027-04-30'], ['the final report', '30%', 'KES 1,800,000', '2027-07-15']]);
    expect(chat.items.filter((i) => i.kind === 'bill').map((i) => [i.stage, i.fields.Amount ?? i.fields['Amount']])).toEqual([['Not yet raised', 'KES 1,800,000'], ['Not yet raised', 'KES 2,400,000'], ['Not yet raised', 'KES 1,800,000']]);
    expect(chat.items[0]).toMatchObject({ stage: 'Won', fields: { _project: 'g-project' } });
  });

  it('sent on WhatsApp, waits there for her plain "Yes.", which opens it', async () => {
    const chat = aminasChat();
    const phone = chat.onHerPhone();
    expect(await phone.sendsTheContract()).toMatch(/It is the project for your contract with Savanna Trust in Uganda[\s\S]*Shall I open it\?/);
    expect(chat.grounds.create).not.toHaveBeenCalled();
    const done = await phone.writes('Yes.');
    console.log(`WHAT AMINA READS ON WHATSAPP AFTER HER YES\n${done}`);
    expect(done).toContain('I have opened "Savings study". Its board tracks the 3 milestones of the contract.');
    expect(chat.grounds.create).toHaveBeenCalledTimes(1);
  });

  it('the invoice a won deal already has for all of it becomes the first milestone\'s, so nothing is invoiced twice', async () => {
    const chat = aminasChat(AS_READ, {
      deals: [{ id: 'd1', kind: 'deal', groundId: 'g-sales', name: 'Savanna Trust', stage: 'Won', ownerParticipantId: 'p-amina', fields: {}, ground: { initiatorId: 'u-amina', participants: [] } }],
      bills: [{ id: 'b1', kind: 'bill', groundId: 'g-fees', stage: 'Not yet raised', name: 'Savanna Trust', fields: { Client: 'Savanna Trust', Amount: 'KES 6,000,000', _fromASale: { dealId: 'd1' } } }],
    });
    await chat.send();
    expect(await chat.say('Yes')).toContain('3 invoices wait in "Client invoices"');
    const bills = chat.items.filter((i) => i.kind === 'bill');
    expect(bills).toHaveLength(3);
    expect(JSON.stringify(bills)).not.toContain('6,000,000');
  });

  it('shares that do not come to the whole contract, and a figure nobody said, are asked about and never set up', async () => {
    const wrong = { ...AS_READ, contract: { ...AS_READ.contract, milestones: [AS_READ.contract.milestones[0], AS_READ.contract.milestones[1]] } };
    const chat = aminasChat(wrong);
    await chat.send();
    await chat.say('Yes');
    expect(chat.grounds.create).not.toHaveBeenCalled();
    expect(chat.asked[1]).toContain('Still missing: how the contract is split, because its milestones come to KES 4,200,000 and the whole contract is KES 6,000,000');
    const invented = aminasChat({ ...AS_READ, contract: { ...AS_READ.contract, value: 7000000 } });
    await invented.send();
    await invented.say('Yes');
    expect(invented.asked[1]).toContain('Still missing: what the whole contract with Savanna Trust is worth, in figures');
  });

  it('with somebody named to lead it, goes to them to confirm, and they add the people', async () => {
    const chat = aminasChat({ ...AS_READ, lead: { id: 'u-juma', name: 'Juma Okello' } });
    const { said } = await chat.send('We signed with Savanna Trust. Juma will lead it.');
    expect(said).toContain('Juma reads it, can change it, adds the people who will work on it and confirms it.');
    const done = await chat.say('Yes');
    console.log(`WHAT AMINA READS WHERE JUMA LEADS IT\n${said}\n\n${done}`);
    expect(done).toContain('I have set up "Savings study" for Juma Okello to run, and sent it to Juma to read and confirm.');
    expect(chat.items.filter((i) => i.kind === 'milestone')).toHaveLength(3);
  });

  it('keeps the limit on field costs its contract sets, where Juma leads it, so nothing is said to be missing from its board', async () => {
    const chat = aminasChat({ ...AS_READ, lead: { id: 'u-juma', name: 'Juma Okello' }, targets: [{ name: 'Field costs budget', target: 40000, unit: 'USD', whose: 'team', limit: true }] });
    chat.prisma.groundParticipant.findMany.mockImplementation(async ({ where }: any) => (where?.groundId === 'g-project' ? [{ id: 'p-juma', userId: 'u-juma', email: 'juma@msingi.test', partyType: 'INITIATOR' }] : []));
    /* The writer's own rule: only whoever runs a check-in sets what it is aiming for. */
    chat.board.createObjective.mockImplementation(async (_g: string, who: string, dto: any) => { if (who !== 'u-juma') throw new Error('Only the person who set this check-in up can change what it is aiming for, so ask them to.'); return { id: 'o1', ...dto }; });
    expect((await chat.send('We signed with Savanna Trust. Juma will lead it.')).said).toContain('Field costs budget, at most USD 40,000');
    const done = await chat.say('Yes');
    console.log(`WHAT AMINA READS WITH A LIMIT IN THE CONTRACT\n${done}`);
    expect(done).toContain('Its board tracks the 3 milestones of the contract.');
    expect(done).not.toContain('could not be put on the board');
    expect(chat.board.createObjective).toHaveBeenCalledTimes(1);
  });

  /* Found live on WhatsApp, 27 December 2026: it was opened as an office's open items, so the invoices had no board to wait on. The second
     wording is the one Ask itself suggests where there is no such check-in yet. */
  it.each([
    ['the invoices our clients owe us', 'Each week you say which of the invoices our clients owe us are paid.', 'invoices'],
    ['what we are owed', 'Each week you say what we are owed and what came in.', 'invoices'],
    ['the loans people have not repaid', 'Each week you say which loans were repaid.', 'loans'],
  ])('asked to follow %s, says which board it gets, and opens it as that on her yes', async (what, brief, board) => {
    OWED_BRIEF = brief;
    const chat = aminasChat(AS_READ, { collects: false });
    const said = await chat.say(`Set up a check-in to follow ${what}, every Monday. I run it and I answer it myself.`);
    console.log(`WHAT AMINA READS\n${said}`);
    expect(said).toContain(`It gets the board for ${board}, because that fits what it tracks.`);
    expect(said).not.toContain('open items');
    await chat.say('Yes');
    expect(chat.owed().kindOfWork).toBeNull();
    expect(theTypeOnRecord(chat.owed())).toEqual({ type: board === 'loans' ? 'loans' : 'invoices or fee notes', confirmed: true, from: 'the lead' });
  });

  it('puts the invoices of a contract on the board of the check-in she opened for them, and she is the one who raises them', async () => {
    OWED_BRIEF = 'Each week you say which of the invoices our clients owe us are paid.';
    const chat = aminasChat(AS_READ, { collects: false });
    await chat.say('Set up a check-in to follow the invoices our clients owe us, every Monday. I run it and I answer it myself.');
    await chat.say('Yes');
    await chat.send();
    expect(await chat.say('Yes')).toContain('3 invoices wait in "Client invoices"');
    expect(chat.items.filter((i) => i.kind === 'bill').map((i) => i.groundId)).toEqual(['g-owed', 'g-owed', 'g-owed']);
    const hers = (await theCollectionsBoardFor(chat.prisma, 'g-owed', { runsIt: true, participantId: 'p-amina-owed' }, new Date('2027-01-20T09:00:00Z')))!;
    console.log(`HER INVOICES BOARD\n${hers.every.rows.map((r) => `${r.who}, ${r.amount}. ${r.fallsDue}. ${r.next}`).join('\n')}`);
    expect(hers.stand.total).toBe('3 invoices');
    for (const milestone of ['the inception report', 'the field data', 'the final report']) expect(JSON.stringify(hers.every.rows)).toContain(milestone);
    /* The first milestone is done, so its invoice is hers to raise. */
    Object.assign(chat.items.find((i) => i.name === 'the inception report')!, { stage: 'Accepted', updatedAt: new Date('2027-01-18') });
    const now = await whatThisPersonShouldRaise(chat.prisma, { groundId: 'g-owed', participantId: 'p-amina-owed' }, new Date('2027-01-20T09:00:00Z'));
    console.log(`WHAT HER CHECK-IN IS GIVEN TO RAISE\n${now.lines.join('\n')}`);
    expect(now.lines).toHaveLength(1);
    expect(now.lines[0]).toContain('the inception report');
  });

  it('where nobody collects what is owed, says that no invoices wait', async () => {
    const chat = aminasChat(AS_READ, { collects: false });
    expect((await chat.send()).said).toContain('No invoices will wait for them yet, because there is no check-in here that collects what is owed.');
    expect(await chat.say('Yes')).not.toContain('invoice');
  });
});
