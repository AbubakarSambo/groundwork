import { ReportsService } from './reports.service';
import { theDaySaid } from './an-item-and-its-history';
import { theDayZone } from '../../common/the-organisations-own-day';

/**
 * A REPORT WRITTEN WITH NOBODY SIGNED IN READS THE ORGANISATION'S OWN DAY (Msingi round 6, R5-8, reviewer's fix B).
 *
 * The day a line was said is read in the organisation's zone, but that zone was set only around a signed-in request. The reports the
 * clock writes when it closes a check-in, and the ones the hourly catch-up writes, fell back to Lagos: a Nairobi line said at 00:30 on
 * 11 November (21:30 UTC on the 10th) read "10 November". The report writer now runs in the check-in's own organisation's day,
 * whoever or whatever asked for it.
 */
const SAID_AT_HALF_PAST_MIDNIGHT_IN_NAIROBI = '2026-11-10T21:30:00Z';

function aWriter(organisation: { timeZone: string | null }) {
  const svc = Object.create(ReportsService.prototype) as any;
  svc.synthesisQueue = new Map(); svc.synthesisWaiting = new Map(); svc.logger = { warn() {}, log() {} };
  svc.prisma = {
    ground: { findUnique: jest.fn(async () => ({ organizationId: `org-${organisation.timeZone ?? 'none'}` })) },
    organization: { findUnique: jest.fn(async () => organisation) },
    checkIn: { findMany: jest.fn(async () => []) },
  };
  /* What the writer would put in the report: the day the line was said, and the zone it was read in. */
  svc.synthesizeNow = jest.fn(async () => ({ day: theDaySaid(SAID_AT_HALF_PAST_MIDNIGHT_IN_NAIROBI), zone: theDayZone() }));
  return svc;
}

describe('a report written outside a request', () => {
  it('outside a request, the day falls back to Lagos, which is the wrong day for Nairobi', () => {
    expect(theDaySaid(SAID_AT_HALF_PAST_MIDNIGHT_IN_NAIROBI)).toBe('10 November');
  });

  it("a Nairobi organisation's report, written by the clock or the catch-up, says the line was said on 11 November", async () => {
    expect(await aWriter({ timeZone: 'Africa/Nairobi' }).synthesize('g-msingi')).toEqual({ day: '11 November', zone: 'Africa/Nairobi' });
  });

  it("an organisation with no zone known keeps the product's own, as before", async () => {
    expect(await aWriter({ timeZone: null }).synthesize('g-other')).toEqual({ day: '10 November', zone: 'Africa/Lagos' });
  });
});
