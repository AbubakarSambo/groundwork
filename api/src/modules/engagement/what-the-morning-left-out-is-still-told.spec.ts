import { aRiskToldKey, onlyWhatWasSaid, theParagraph } from './the-direct-morning';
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
  it('says how many more there are, inside the limit, and gives which it said', () => {
    const { text, said } = theParagraph(BOTH, 720);
    expect(text.length).toBeLessThanOrEqual(720);
    expect(text).toContain('The Nakuru cold room has been above its limit');
    expect(text).toMatch(/Two more things need you, and your board shows them\.$/);
    expect(said).toEqual(['risk-forklift', 'risk-cold']);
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
  it('marks as told only what it said', () => {
    const told = { risks: [aRiskToldKey('cold', 'k1'), aRiskToldKey('scanners', 'k2')], lapsed: ['p1'] };
    expect(onlyWhatWasSaid(told, ['risk-forklift', 'risk-cold'])).toEqual({ risks: [aRiskToldKey('cold', 'k1')], lapsed: [] });
  });
});

describe('the same-day message', () => {
  const FAILED = 'The Nakuru cold room compressor failed overnight and the room is at 14 degrees, so dairy worth about KES 2,300,000 could spoil today. The latest useful day to act was Wednesday 11 November, so it needs acting on now. Kito is the one to act on it.';
  const world = (cameFrom: string | null, toldAt: string | null) => {
    const settings = new Map<string, any>([[KEY('direct-morning.u-baraka.2026-11-16'), { at: '2026-11-16T05:00:00Z' }]]);
    if (toldAt) settings.set(KEY(aRiskToldKey('cold', 'k1')), { at: toldAt });
    const sent: any[] = [];
    const risk = { itemId: 'cold', itemName: 'Cold room', text: FAILED, risk: { key: 'k1', actBy: '2026-11-11', cameFrom } };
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
    return { doors, sent, risk };
  };
  const AT = new Date('2026-11-16T07:00:00Z');
  afterEach(() => jest.restoreAllMocks());

  it('goes when somebody says the risk got worse after Baraka was told of it, once that day', async () => {
    const w = world('2026-11-16T04:40:00Z', '2026-11-14T10:00:00Z');
    expect(await tellTheLeadsTheSameDay(w.doors, AT)).toEqual({ told: 1 });
    expect(w.sent[0][1]).toBe('Cold room needs you today');
    expect(w.sent[0][2]).toContain(FAILED);
    /* More words about it the same day do not send it again. */
    w.risk.risk.cameFrom = new Date(Date.now() + 3600_000).toISOString();
    expect(await tellTheLeadsTheSameDay(w.doors, AT)).toEqual({ told: 0 });
  });
  it('does not go again where nothing was said since, or the risk was only written again', async () => {
    expect(await tellTheLeadsTheSameDay(world('2026-11-13T04:40:00Z', '2026-11-14T10:00:00Z').doors, AT)).toEqual({ told: 0 });
    expect(await tellTheLeadsTheSameDay(world(null, '2026-11-14T10:00:00Z').doors, AT)).toEqual({ told: 0 });
  });
  it('carries a due risk the morning had no room for', async () => {
    expect(await tellTheLeadsTheSameDay(world(null, null).doors, AT)).toEqual({ told: 1 });
  });
});
