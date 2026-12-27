import { askGroundwork, textOf } from './request-92-harness';
import { CHECK_IN_SETUP_PROMPT, CHECK_IN_SETUP_KIND } from './a-check-in-set-up-by-talking';
import { WHAT_A_MESSAGE_IS_SCHEMA } from './who-a-message-is-for';
import { KEY } from '../engagement/a-message-sent-once';
import { theOffersKey, theYearEndOffer, asOneText, THE_FIRST_WORKING_DAY } from '../engagement/the-new-year';

/**
 * A REPLY TO THE YEAR-END OFFER REACHES THE ROAD THAT EXISTS FOR IT (Hafsah's year-end plan, 11 December 2026, Y.3 and Y.4).
 *
 * Amina Wekesa, a made-up lead at Halden, was sent the offer on Monday 14 December (engagement/the-new-year.ts). She replies the next day.
 * "year-end report" starts a report on request, and her three priorities start setting up check-ins by talking, which open on the first
 * working day of January once she says yes. The model is stubbed; what is checked is what the model is given (the offer is waiting for her
 * answer, and the set-up is told what Groundwork wrote, start day included), where each reply goes, and the start day of what opens.
 */

const ROSTER = [
  { externalId: 'u-amina', displayName: 'Amina Wekesa', managerExternalId: null, active: true, email: 'amina@halden.test', phone: null, title: 'Head of Sales', department: 'Sales' },
  { externalId: 'otieno', displayName: 'Otieno Kamau', managerExternalId: 'u-amina', active: true, email: 'otieno@halden.test', phone: '+254700000002', title: 'Sales executive', department: 'Sales' },
];
const PRIORITIES = 'Our three priorities for the first quarter: sign 20 new distributors, cut late deliveries by half, and collect the October arrears. Otieno leads all three, weekly.';

function amina(o: { offered?: boolean } = {}) {
  const offered = o.offered ?? true;
  const readings: string[] = [];
  const fileQuestions: string[] = [];
  const turns: string[] = [];
  const opened: any[] = [];
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[], tool: any) => {
      const content = String(h?.[0]?.content ?? '');
      if (tool?.name === WHAT_A_MESSAGE_IS_SCHEMA.name) {
        readings.push(content);
        const said = content.slice(content.lastIndexOf('Their message: ') + 'Their message: '.length).trim();
        if (/^year-end report$/i.test(said)) return { is: 'document', means: { kind: 'report', about: 'the year' } };
        if (said === PRIORITIES) return { is: 'request', means: { kind: 'wants', guide: 'set_up_a_check_in' } };
        return { is: 'request', means: { kind: 'agreement' } };
      }
      if (tool?.name === 'what_the_file_is_for') {
        fileQuestions.push(content);
        return { for: content.includes('set-up (into check-ins I set up from it)') ? 'set-up' : 'unclear' };
      }
      if (prompt === CHECK_IN_SETUP_PROMPT) {
        turns.push(content);
        /* What Gemini gives back for her priorities: the start day is the one Groundwork offered, which it was told. */
        return {
          reply: '',
          newCheckIns: [{
            name: 'First quarter priorities', updatesOn: 'new distributors, late deliveries and the October arrears',
            brief: 'Each week you tell me how many new distributors signed, how late deliveries are going, and what came in on the October arrears.',
            people: [{ id: 'otieno', name: 'Otieno Kamau' }], cadence: 'WEEKLY', startsOn: content.includes('start on Monday 4 January') ? THE_FIRST_WORKING_DAY : undefined,
          }],
        };
      }
      return null;
    }),
  };
  const h = askGroundwork({ userId: 'u-amina', role: 'MEMBER', participants: [{ groundId: 'g1', partyType: 'INITIATOR' }] });
  (h.service as any).engine = engine;
  const kept: any[] = [];
  const settings = new Map<string, any>(offered ? [[KEY(theOffersKey('u-amina')), { at: '2026-12-14T08:20:00.000Z' }]] : []);
  const before = h.prisma.platformSetting.findUnique;
  h.prisma.platformSetting.findUnique = jest.fn(async (a: any) => (settings.has(a.where.key) ? { key: a.where.key, value: settings.get(a.where.key) } : before(a)));
  h.prisma.user.findUnique = jest.fn(async () => ({ role: 'MEMBER', organizationId: 'org-h', firstName: 'Amina' }));
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any = {}) => [...kept].reverse().find((r) => r.state === 'PARKED' && (!where?.kind || r.kind === where.kind) && (!where?.id || r.id === where.id)) ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async () => kept.filter((r) => r.state === 'PARKED'));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async ({ where, data }: any) => {
    const hit = kept.filter((r) => (!where.id || r.id === where.id) && (!where.state || r.state === where.state) && (!where.kind || r.kind === where.kind));
    for (const r of hit) Object.assign(r, data);
    return { count: hit.length };
  });
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'u-amina', displayName: 'Amina Wekesa', active: true, linkedUserId: 'u-amina', email: 'amina@halden.test' }));
  h.prisma.person.findMany = jest.fn(async ({ where }: any = {}) => (where?.active === false ? [] : ROSTER));
  h.prisma.ground.findFirst = jest.fn(async ({ where }: any) => (where?.initiatorId === 'u-amina' ? { id: 'g1' } : null));
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'u-amina' }, sessions: { value: [] } }) };
  (h.service as any).grounds = {
    mayOpenHere: async () => ({ may: true, waits: false }),
    create: jest.fn(async (_o: string, _u: string, dto: any) => { opened.push(dto); return { id: 'g-q1' }; }),
    addParticipant: jest.fn(async () => ({ id: 'pp-1' })),
    addTheirWhatsAppNumber: jest.fn(async () => ({ said: 'kept' })),
  };
  const reports = {
    openRequestOf: jest.fn(async () => null),
    hear: jest.fn(async () => null),
    start: jest.fn(async (a: any) => ({ said: `I can write the report you asked for, "${a.message}".` })),
  };
  (h.service as any).reportsOnRequest = reports;
  const say = async (m: string) => textOf(await h.service.respond('org-h', 'p1', m));
  return { say, readings, turns, opened, reports, kept, fileQuestions, service: h.service };
}

describe('A reply to the year-end offer reaches the road that exists for it', () => {
  const was = { allowed: process.env.LOCAL_TEST_CLOCK_ALLOWED, clock: process.env.LOCAL_TEST_CLOCK };
  beforeAll(() => { process.env.LOCAL_TEST_CLOCK_ALLOWED = 'true'; process.env.LOCAL_TEST_CLOCK = '2026-12-15T09:00:00Z'; });
  afterAll(() => { process.env.LOCAL_TEST_CLOCK_ALLOWED = was.allowed; process.env.LOCAL_TEST_CLOCK = was.clock; });

  it('the one reading is told what Groundwork wrote her, so a short reply is read against it', async () => {
    const a = amina();
    await a.say('year-end report');
    expect(a.readings[0]).toContain('Waiting for their answer:');
    expect(a.readings[0]).toContain('It offered to write their year-end report if they reply "year-end report", and asked for their three priorities for the first quarter, or their 2027 plan, to set up check-ins that start on Monday 4 January.');
  });

  it('"year-end report" starts a report on request, in her own words', async () => {
    const a = amina();
    const read = await a.say('year-end report');
    expect(a.reports.start).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 'org-h', userId: 'u-amina', message: 'year-end report' }));
    expect(read).toBe('I can write the report you asked for, "year-end report".');
  });

  it('her three priorities start setting up check-ins, the set-up is told what Groundwork wrote her, and the check-in opens on Monday 4 January on her yes', async () => {
    const a = amina();
    const back = await a.say(PRIORITIES);
    expect(a.turns[0]).toContain(`Groundwork: ${asOneText(theYearEndOffer('Amina')).split('\n\n')[0]}`);
    expect(a.turns[0]).toContain('I will set up check-ins that start on Monday 4 January.');
    expect(a.turns[0]).toContain(`Their new message: ${PRIORITIES}`);
    expect(back).toContain('starting on Monday 4 January');
    expect(a.opened).toEqual([]);
    const done = await a.say('yes');
    expect(done).toBe('I have opened "First quarter priorities". Otieno Kamau has been invited.');
    expect(a.opened).toEqual([expect.objectContaining({ label: 'First quarter priorities', cadence: 'WEEKLY', startsAt: '2027-01-04' })]);
    expect(a.kept.filter((r) => r.kind === CHECK_IN_SETUP_KIND)).toHaveLength(1);
  });

  it('somebody who was never sent the offer is not told about it, and their set-up starts from nothing Groundwork wrote', async () => {
    const a = amina({ offered: false });
    await a.say(PRIORITIES);
    expect(a.readings[0]).not.toContain('year-end report');
    expect(a.turns[0]).not.toContain('Groundwork: Hello Amina');
  });

  /* "Send me your 2027 plan": people attach it. The file's words, read by the one reader every upload uses, go into the same set-up as a pasted plan. */
  const THE_PLAN_FILE = { fileName: 'halden-2027-plan.docx', named: true, what: 'document', caption: '', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: null, words: PRIORITIES };

  it('a plan attached on WhatsApp is set up as the same plan pasted, and opens on Monday 4 January on her yes', async () => {
    const a = amina();
    const decided = await a.service.aFileArrived('org-h', 'p1', 'u-amina', THE_PLAN_FILE, { checkIn: null });
    expect(a.fileQuestions[0]).toContain('set-up (into check-ins I set up from it)');
    expect(decided.for).toBe('set-up');
    expect(a.turns[0]).toContain('I will set up check-ins that start on Monday 4 January.');
    expect(a.turns[0]).toContain(`Their new message: The plan I sent, halden-2027-plan.docx:\n\n${PRIORITIES}`);
    expect(JSON.stringify(decided.reply)).toContain('starting on Monday 4 January');
    expect(await a.say('yes')).toBe('I have opened "First quarter priorities". Otieno Kamau has been invited.');
    expect(a.opened).toEqual([expect.objectContaining({ startsAt: '2027-01-04' })]);
  });

  it('a plan attached to an email reply is set up the same way, and is not kept as history', async () => {
    const a = amina();
    const mail = await a.service.filesAboutThePast('org-h', 'p1', 'u-amina', [{ fileName: THE_PLAN_FILE.fileName, mimeType: THE_PLAN_FILE.mimeType, words: PRIORITIES }], 'Here is our plan for next year.');
    expect(mail?.setUp).toBe(true);
    expect(a.turns[0]).toContain('Their new message: Here is our plan for next year.');
    expect(a.turns[0]).toContain(PRIORITIES);
    expect(JSON.stringify(mail?.reply)).toContain('starting on Monday 4 January');
  });

  it('somebody who runs no check-in and is not an admin is not offered a set-up for a file', async () => {
    const a = amina();
    (a.service as any).prisma.ground.findFirst = jest.fn(async () => null);
    await a.service.aFileArrived('org-h', 'p1', 'u-amina', THE_PLAN_FILE, { checkIn: null });
    expect(a.fileQuestions[0] ?? '').not.toContain('set-up');
    expect(a.turns).toEqual([]);
  });

  it('by email with a check-in open to her, the model is offered both that check-in and set-up, and decides by what the file means', async () => {
    const a = amina();
    const decided = await a.service.whatEachFileIsFor('org-h', 'u-amina', [{ fileName: THE_PLAN_FILE.fileName, words: PRIORITIES }], 'Here is our 2027 plan.', { label: 'Weekly sales check-in' });
    expect(a.fileQuestions[0]).toContain('check-in (on your check-in "Weekly sales check-in")');
    expect(a.fileQuestions[0]).toContain('set-up (into check-ins I set up from it)');
    /* Each file's decision now carries which of her check-ins it goes to, when it goes to one (the 19 December demo run, issue 5). */
    expect(decided.map((d) => d.for)).toEqual(['set-up']);
  });
});
