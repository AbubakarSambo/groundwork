import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { aRiskToldKey, onlyWhatWasSaid, theParagraph } from './the-direct-morning';
import * as theRecord from '../account/the-record-changed';
import { tellTheLeadsTheSameDay } from './a-risk-told-the-same-day';
import { KEY } from './a-message-sent-once';
import * as theRisks from '../board/the-risk-writer';

/**
 * WHAT THE MORNING LEFT OUT IS STILL TOLD, AND SO IS WORSE NEWS (Msingi round 9, R9-17 and R9-18).
 *
 * Baraka's morning of 16 November had room for the forklift line and the Mombasa scanners. The cold room was left out and marked as told, so
 * when its compressor failed the same-day message skipped it. Read as Baraka reads them, on the risks' own words from that week.
 */
const FORKLIFT = 'The week 2 depot spend sheet leaves the KES 38,750 Mombasa forklift hire out of its sum formula, so it shows KES 300,600 for the week when the lines add up to KES 339,350. The latest useful day to act is Friday 20 November. Fatuma is the one to act on it.';
const COLD = 'The Nakuru cold room has been above its limit since Saturday 7 November, and dairy worth about KES 2,300,000 could spoil. The latest useful day to act was Wednesday 11 November, so it needs acting on now. Kito is the one to act on it.';
const SCANNERS = 'The Mombasa scanners missed their Friday 13 November delivery date and are still held at the port for a standards check. The latest useful day to act was Friday 13 November, so it needs acting on now. Lerato is the one to act on it.';
const LICENCE = 'The StockPro licence renews for twelve months at KES 1,180,000 unless you send written notice by 5 pm on Friday 20 November. The latest useful day to act is Friday 20 November. It is yours to act on.';
const morning = (label: string, lines: [string, string][]) => ({ groundId: label, label, parts: [{ key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines: lines.map(([id, text]) => ({ text, rank: 1, ref: `risk-${id}` })) }] }) as any;
const BOTH = [morning("Depots' spend", [['forklift', FORKLIFT]]), morning('Ledgerline stock system move', [['cold', COLD], ['scanners', SCANNERS], ['licence', LICENCE]])];

describe('a morning with no room for every risk', () => {
  /* The 19 December demo recording, issue 9: where every risk does not fit in full, each is said by its first sentence, so all four go and none is
     left to "more things need you"; the number keeps the whole risk, for "Tell me more about number 3". */
  it('says every risk by its first sentence, inside the limit, and keeps each whole behind its number', () => {
    const { text, said, items } = theParagraph(BOTH, 720);
    expect(text.length).toBeLessThanOrEqual(720);
    expect(text).toContain('The Nakuru cold room has been above its limit');
    expect(text).not.toContain('more thing');
    expect(text).not.toContain('Kito is the one to act on it');
    expect(said).toEqual(['risk-forklift', 'risk-cold', 'risk-scanners', 'risk-licence']);
    expect(items).toEqual([FORKLIFT, COLD, SCANNERS, LICENCE]);
  });
  it('still says the count where even the first lines have to be cut, at a whole sentence', () => {
    const { text, said } = theParagraph(BOTH, 420);
    expect(text.length).toBeLessThanOrEqual(420);
    expect(text).toMatch(/[.] (Two|Three) more things need you, and your board shows them\.$/);
    expect(text).not.toContain('…');
    expect(said[0]).toBe('risk-forklift');
  });
  it('says nothing about more where everything fits', () => {
    const { text, said } = theParagraph(BOTH, 5000);
    expect(text).not.toContain('more thing');
    expect(said).toHaveLength(4);
  });
  /*
   * The 20 December demo re-record, F2.6 and F4.E4: two check-ins, no target, four risks and a wait. The wait was kept as the first line of its
   * check-in and the shipment at risk of demurrage went to a separate message; its first sentence never named the demurrage. Each risk now says
   * its writer's short sentence where the full list does not fit, and only a target's first line is always kept, at the template's real room.
   */
  it('lists every risk and the wait, numbered, at the template room, each risk by its short sentence', () => {
    const PACKAGING = 'The Ministry of Finance reply on the Import Duty Exemption Certificate for the packaging machinery, worth ₦92,500,000 in duty value, was expected by Tuesday 5 January and you have no reply on record. Without checking back with the ministry, the exemption for the new packaging line stays open past its expected reply date. The latest useful day to act was Tuesday 5 January, so it needs acting on now. Tunde is the one to act on it.';
    const SPARES = 'The approval of the IDEC on the sugar refinery spare parts, worth ₦185,000,000 in duty value, rests only on what was said on Tuesday 5 January, with no approval letter or certificate filed for you to rely on. Nothing on record shows that the two 40-foot containers at Apapa Port have been cleared, and demurrage starts on Friday 8 January. Today, Thursday 7 January, is the latest useful day to act. Tunde is the one to act on it.';
    const HEARING = 'The invitation letter for the National Sugar Development Council (Amendment) Bill 2026 sets the House Committee on Industry public hearing for Wednesday 13 January 2027 and asks you to confirm who will attend and send any written memo by Friday 8 January 2027. Nothing shows that attendance has been confirmed or that a written memo has been sent, so the office risks missing the deadline. The latest useful day to act is Friday 8 January. It is yours to act on.';
    const TARIFF = 'The Customs and Excise Tariff (Amendment) Bill 2026 has moved to the Senate Committee on Finance, which wants written comments by Tuesday 19 January 2027. Nothing shows that the written comments are ready, so you risk missing the deadline. The latest useful day to act is Monday 18 January. Ngozi is the one to act on it.';
    const WAIT = 'Tunde has been waiting on the Ministry of Finance since 7 January for approval of the IDEC for the sugar refinery spare parts.';
    const line = (ref: string, text: string, short?: string, rank = 1) => ({ text, rank, ref, ...(short ? { short } : {}) });
    const m = (label: string, lines: any[]) => ({ groundId: label, label, parts: [{ key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines }] }) as any;
    const mornings = [
      m('Federal requests', [
        line('wait-1', WAIT, undefined, 2),
        line('risk-packaging', PACKAGING, 'The packaging machinery exemption reply from the Ministry of Finance is overdue since Tuesday 5 January.'),
        line('risk-spares', SPARES, 'Demurrage on the two spare parts containers at Apapa Port starts on Friday 8 January.'),
      ]),
      m('National Assembly', [
        line('risk-hearing', HEARING, 'The attendance and memo for the sugar bill hearing are due on Friday 8 January.'),
        line('risk-tariff', TARIFF, 'Written comments on the tariff bill are due to the Senate committee by Tuesday 19 January.'),
      ]),
    ];
    /* The room sendTheDirectMorningTo gives the template: 1,024 less its fixed words, a first name and a board link. */
    const room = 1024 - "Good morning . Here is today's summary of your check-ins.  You can open your board for the full picture here  If you would rather not hear from us here again today, reply \"not now\".".length - 'Hajiya'.length - 'http://localhost:5380/grounds/044fea57-8903-4df4-803c-de7b2338f347/board'.length - 4;
    const { text, listed, said, items } = theParagraph(mornings, room);
    expect(text.length).toBeLessThanOrEqual(room);
    expect(text).not.toContain('more thing');
    expect(text).toContain('3. Demurrage on the two spare parts containers at Apapa Port starts on Friday 8 January.');
    expect(said).toEqual(['wait-1', 'risk-packaging', 'risk-spares', 'risk-hearing', 'risk-tariff']);
    expect(items).toEqual([WAIT, PACKAGING, SPARES, HEARING, TARIFF]);
    expect(listed).toContain('\n5. Written comments on the tariff bill');
  });
  it('marks as told only what it said', () => {
    const told = { risks: [aRiskToldKey('cold'), aRiskToldKey('scanners')], lapsed: ['p1'] };
    expect(onlyWhatWasSaid(told, ['risk-forklift', 'risk-cold'])).toEqual({ risks: [aRiskToldKey('cold')], lapsed: [] });
  });
});

describe('the same-day message', () => {
  const FAILED = 'The Nakuru cold room compressor failed overnight and the room is at 14 degrees, so dairy worth about KES 2,300,000 could spoil today. The latest useful day to act was Wednesday 11 November, so it needs acting on now. Kito is the one to act on it.';
  /* Changed for recording 11: what was told is the facts under the risk, its item's fingerprint (account/the-record-changed), kept with the
     telling. `toldIn` is the fingerprint Baraka was told in: a string, 'no facts' for a telling kept before facts were, or null where he was
     not told. The cold room's fingerprint now is `now`. */
  const world = (toldIn: string | null, now = 'f-failed') => {
    const settings = new Map<string, any>([[KEY('direct-morning.u-baraka.2026-11-16'), { at: '2026-11-16T05:00:00Z' }]]);
    if (toldIn) settings.set(KEY(aRiskToldKey('cold')), { at: '2026-11-14T10:00:00Z', ...(toldIn === 'no facts' ? {} : { facts: toldIn }) });
    const prints = { story: 's', items: {}, stands: { cold: now } as Record<string, string> };
    jest.spyOn(theRecord, 'theFingerprintsOf').mockImplementation(async () => prints);
    const sent: any[] = [];
    const risk = { itemId: 'cold', itemName: 'Cold room', text: FAILED, says: FAILED, risk: { key: 'k1', actBy: '2026-11-11', cameFrom: null } };
    /* Changed 25 December 2026 (recording 11): the same-day message reads the risks as kept, once no write of them is under way. */
    jest.spyOn(theRisks, 'theRisksAsThisReaderReadsThem').mockImplementation(async () => [risk] as any);
    const prisma: any = {
      ground: { findMany: async () => [{ id: 'g', label: 'Ledgerline stock system move', organizationId: 'o', initiatorId: 'u-baraka', scenario: 'GOAL_ALIGNMENT' }] },
      user: { findUnique: async () => ({ firstName: 'Baraka', email: 'baraka@msingi.test', isActive: true }) },
      platformSetting: {
        findUnique: async ({ where }: any) => (settings.has(where.key) ? { value: settings.get(where.key) } : null),
        create: async ({ data }: any) => { if (settings.has(data.key)) throw new Error('there'); settings.set(data.key, data.value); },
        update: async ({ where, data }: any) => { settings.set(where.key, data.value); },
      },
    };
    const doors: any = { prisma, whatsapp: { sendFor: async () => ({ sent: false }), isEnabled: async () => false }, email: { sendTheMessageByEmail: async (...a: any[]) => { sent.push(a); return 'sent'; } }, frontendUrl: 'https://app.test' };
    return { doors, sent, risk, prints };
  };
  const AT = new Date('2026-11-16T07:00:00Z');
  afterEach(() => jest.restoreAllMocks());

  it('goes when the facts under the risk moved after Baraka was told of it, once that day', async () => {
    const w = world('f-warm');
    expect(await tellTheLeadsTheSameDay(w.doors, AT)).toEqual({ told: 1 });
    /* Changed 30 December 2026 (every email looks right): the email says what happened, in the risk's first sentence, then what to do. */
    const mail = anEmailAsRead(w.sent[0][2]);
    expect(w.sent[0][1]).toBe(mail.subject);
    expect(mail.subject).toMatch(/^Baraka: .*[Cc]old room/);
    expect(mail.words).toContain(FAILED.split(/(?<=\.) /)[0]);
    /* The facts move again the same day: it does not go again. */
    w.prints.stands.cold = 'f-engineer-called';
    expect(await tellTheLeadsTheSameDay(w.doors, AT)).toEqual({ told: 0 });
  });
  it('does not go again when it was written again in new words on the same facts', async () => {
    const w = world('f-failed');
    w.risk.text = `${FAILED} Kito has called the engineer.`;
    expect(await tellTheLeadsTheSameDay(w.doors, AT)).toEqual({ told: 0 });
  });
  it('a telling kept before the facts were kept counts as told in the facts as they are, so nothing goes again after a deploy', async () => {
    expect(await tellTheLeadsTheSameDay(world('no facts').doors, AT)).toEqual({ told: 0 });
  });
  it('carries a due risk the morning had no room for', async () => {
    expect(await tellTheLeadsTheSameDay(world(null).doors, AT)).toEqual({ told: 1 });
  });
});
