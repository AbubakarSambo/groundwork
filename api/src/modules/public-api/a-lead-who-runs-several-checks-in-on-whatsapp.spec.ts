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
    /* Changed 18 December 2026 (retest 2, D-04-R2-01): a lead's news is Ask's, which checks it and keeps a note when she asks; the door files no note by rule. */
    expect(h.assistant.aNoteForTheRecord).not.toHaveBeenCalled();
    expect(h.said).toEqual(['Ask Groundwork answered.']);
  });
});

/*
 * A LEAD'S NOTE ABOUT HER TEAM NEVER FALLS INTO THE ONE SESSION OPEN TO HER (20-day run, retest 1, D-04-01 and D-02-R1-02). Harriet, with her own
 * D2T Field plan session open, wrote "For the borehole check-in: Daniel's yield sheet for boreholes 1 and 2 did reach me on 12 January, I have
 * it." The reading took it as a note, and it went into D2T as her answer, which asked her to send the sheet. Bashir, asked "which is this for?",
 * said "None of them" and was asked again. A lead's note goes on the record of what she runs, with any words held for the pick.
 *
 * Changed 18 December 2026 (retest 2, D-04-R2-01 and D-02-R2-01): "on the record of what she runs" was a note offered by the door, so Harriet's
 * confirmation never confirmed Daniel's line and Bashir's reason never reached his targets. It is Ask's now, which checks a confirmation and a
 * reason for a target first, as it does in the app. Still never her own session.
 */
describe('a lead with one session open writes a note about a check-in she runs', () => {
  function harriet(reading: any, thread: any = null) {
    const h = anInboundHarness({ open: [{ id: 'ci-d2t', label: 'D2T Field plan' }], who: { personId: 'person-harriet', userId: 'u-harriet' }, thread });
    (h.service as any).theCheckInsTheyRun = jest.fn(async () => [{ id: 'g-borehole', label: 'R04 Gulu borehole tests' }]);
    h.assistant.whatTheMessageIs = jest.fn(async () => reading);
    return h;
  }
  it('her note goes to Ask, which confirms what it settles, not to her own session as an answer', async () => {
    const h = harriet({ is: 'note', checkInId: null, stops: false, means: { kind: 'update' } });
    await h.service.handle('org-1', h.message("For the borehole check-in: Daniel's yield sheet for boreholes 1 and 2 did reach me on 12 January, I have it."), 'ours');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.assistant.respondOnWhatsApp).toHaveBeenCalledWith('org-1', 'person-harriet', expect.stringContaining('did reach me on 12 January'), expect.anything());
    expect(h.assistant.aNoteForTheRecord).not.toHaveBeenCalled();
    expect(h.said).toEqual(['Ask Groundwork answered.']);
  });
  it('her answer in her own session still goes into it', async () => {
    const h = harriet({ is: 'answer', checkInId: 'ci-d2t', stops: false });
    await h.service.handle('org-1', h.message('The pump test plan is agreed with the district.'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalled();
    expect(h.assistant.aNoteForTheRecord).not.toHaveBeenCalled();
  });
  it('"None of them" after "which is this for?" takes the words held for the pick with it', async () => {
    const h = harriet({ is: 'note', checkInId: 'g-borehole', stops: false, means: { kind: 'update' } }, { checkInId: null, pickPendingAt: new Date(), requestKind: 'which', requestWords: 'Tolu has the bigger share because the Kano silo is hers.' });
    await h.service.handle('org-1', h.message('None of them. It is the reason for the targets on the borehole check-in, the one I run.'), 'ours');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.assistant.respondOnWhatsApp).toHaveBeenCalledWith('org-1', 'person-harriet', expect.stringContaining('Tolu has the bigger share'), null);
    expect(h.assistant.aNoteForTheRecord).not.toHaveBeenCalled();
    expect(h.thread()?.requestWords ?? null).toBeNull();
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
