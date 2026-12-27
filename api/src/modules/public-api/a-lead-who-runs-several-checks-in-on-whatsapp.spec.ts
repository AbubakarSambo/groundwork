import { WhatsAppForAnOrganisationService } from './whatsapp-for-an-organisation.service';
import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';
import { openTheLeadsCheckIn } from '../grounds/check-in-yourself';

jest.mock('../grounds/check-in-yourself', () => ({ openTheLeadsCheckIn: jest.fn(async () => ({ id: 'ci-new' })) }));

/**
 * A LEAD WHO RUNS MORE THAN ONE CHECK-IN, ON WHATSAPP (26 October 2026). Grace runs Sales team, Q4 and County water kiosks pilot; her
 * START and her update were answered "I cannot answer that one yet". The one she names is opened, else the one she last checked in on.
 */
/*
 * Changed 30 November 2026 (Halden quarter test, round 2, change A): which one she means is the one reading by the model, which is given the
 * check-ins she runs by name, and not a guess at the one she last checked in on. These read what the reading is given and that its choice is
 * the one opened.
 */
const RUNS = [{ id: 'g-kiosks', label: 'County water kiosks pilot' }, { id: 'g-sales', label: 'Sales team, Q4' }];
function svc(reading: any) {
  const s = Object.create(WhatsAppForAnOrganisationService.prototype) as any;
  const opened: string[] = [];
  s.prisma = {
    ground: {
      findMany: jest.fn(async () => RUNS),
      findUnique: jest.fn(async ({ where }: any) => { opened.push(where.id); return { id: where.id, status: 'ACTIVE', initiatorId: 'u-grace', organizationId: 'org' }; }),
    },
    groundParticipant: { findFirst: jest.fn(async () => ({ id: 'p-grace', managingOnly: true })), update: jest.fn(async () => ({})) },
    checkIn: { findFirst: jest.fn(async () => null), aggregate: jest.fn(async () => ({ _max: { sessionNumber: 1 } })), create: jest.fn(async () => ({ id: 'ci-new', sessionNumber: 2 })), findMany: jest.fn(async () => []) },
    persistentJob: { findFirst: jest.fn(async () => null) },
  };
  s.assistant = { whatTheMessageIs: jest.fn(async () => reading) };
  s.whatsapp = {};
  return { s, opened };
}

describe('which check-in a lead means', () => {
  it('the reading is given every check-in she runs, by name', async () => {
    const { s } = svc({ is: 'answer', checkInId: 'g-kiosks', stops: false });
    await s.whatAMessageIs('org', 'person-grace', 'u-grace', 'START county water kiosks pilot', [], { channel: 'whatsapp' });
    expect(s.assistant.whatTheMessageIs.mock.calls[0][2].theyRun).toEqual(RUNS);
  });
  /* Changed 1 December 2026 (Halden round 3, group 4): aCheckInToPutItIn is gone with the pull-forward it held. Her own check-in is opened by
     the door, with nothing open, through the app's Check in yourself; these drive the door and read what is opened. */
  function grace(reading: any) {
    const h = anInboundHarness({ open: [], who: { personId: 'person-grace', userId: 'u-grace' } });
    (h.service as any).theCheckInsTheyRun = jest.fn(async () => RUNS);
    (h.service as any).theirSessionsNow = jest.fn(async () => []);
    h.assistant.whatTheMessageIs = jest.fn(async () => reading);
    (openTheLeadsCheckIn as jest.Mock).mockClear();
    return h;
  }
  it('the one the reading names is the one opened, and no other', async () => {
    const h = grace({ is: 'answer', checkInId: 'g-kiosks', stops: false });
    await h.service.handle('org-1', h.message('Kiosk 4 is pumping again, 1,200 litres today'), 'ours');
    expect((openTheLeadsCheckIn as jest.Mock).mock.calls.map((c) => c[1])).toEqual(['g-kiosks']);
  });
  it('a note about her team opens nothing of hers', async () => {
    const h = grace({ is: 'note', checkInId: null, stops: false });
    await h.service.handle('org-1', h.message('Wanjiru is off sick until Thursday'), 'ours');
    expect(openTheLeadsCheckIn).not.toHaveBeenCalled();
    expect(h.said).toEqual(['Ask Groundwork kept a note.']);
  });
});

describe('a check-in Groundwork has just closed is not open (Mercy, 26 October 2026)', () => {
  /* Updated 29 October (one state for a session): a session Groundwork closed is COMPLETED from that moment, so the query leaves it out. */
  it('once it is closed it is not open: only the next one is asked for', async () => {
    const s = Object.create(WhatsAppForAnOrganisationService.prototype) as any;
    const ground = { label: 'Sales team, Q4', createdAt: new Date('2026-10-01'), initiator: { firstName: 'Grace' }, overWhatsApp: true, cadence: 'DAILY', simplerWords: false };
    const rows = [
      { id: 'ci-9', status: 'COMPLETED', sessionNumber: 9, availableFrom: new Date('2026-10-22'), createdAt: new Date('2026-10-22'), ground },
      { id: 'ci-10', status: 'NOT_STARTED', sessionNumber: 10, availableFrom: new Date('2026-10-22'), createdAt: new Date('2026-10-22'), ground },
    ];
    s.prisma = { checkIn: { findMany: jest.fn(async (q: any) => rows.filter((r) => q.where.status.in.includes(r.status))) } };
    expect((await s.openCheckInsFor('org', 'u-mercy')).map((c: any) => c.id)).toEqual(['ci-10']);
  });
});
