import { inThisRunsOrganisation, runEachJobAtEachOrganisationsHour, theClockThere } from './at-each-organisations-own-hour';
import { theDayZone } from './the-organisations-own-day';

/**
 * EVERY MORNING MESSAGE GOES AT ITS HOUR WHERE THE ORGANISATION IS (Msingi round 7, R7-a).
 *
 * Msingi is in Nairobi. Its lead's "nine o'clock" nudge came at eleven, because it ran at nine in Lagos for every organisation at once.
 * Here two organisations, Msingi in Nairobi and Baobab in Lagos, are taken through one morning, a tick every five minutes, and each one's
 * nudge goes at nine on its own clock, once, for its own check-ins only, inside its own day.
 */
function aWorld() {
  const runs = new Set<string>();
  return {
    organization: {
      findMany: async () => [{ id: 'msingi' }, { id: 'baobab' }],
      findUnique: async ({ where }: any) => ({ timeZone: where.id === 'msingi' ? 'Africa/Nairobi' : 'Africa/Lagos' }),
    },
    /* The record of runs, as once-across-copies keeps it: a job runs once for its slot across every copy. */
    $executeRaw: async (strings: TemplateStringsArray, ...values: any[]) => {
      const key = values.join('|');
      if (runs.has(key)) return 0;
      runs.add(key);
      return 1;
    },
  };
}

describe('a morning job goes at its hour where each organisation is', () => {
  it("Msingi's nine o'clock nudge goes at nine in Nairobi, and Baobab's at nine in Lagos, each once and each for its own check-ins", async () => {
    const prisma = aWorld();
    const sent: { at: string; scope: any; zone: string }[] = [];
    const jobs = [{ name: 'lead-daily-summary', at: '09:00', run: async () => { sent.push({ at: '', scope: inThisRunsOrganisation(), zone: theDayZone() }); } }];
    const start = Date.parse('2026-11-09T04:00:00Z');
    for (let t = start; t < start + 6 * 3600_000; t += 5 * 60_000) {
      const before = sent.length;
      await runEachJobAtEachOrganisationsHour(prisma, jobs, new Date(t));
      for (const s of sent.slice(before)) s.at = new Date(t).toISOString();
    }
    console.log(sent);
    expect(sent).toEqual([
      { at: '2026-11-09T06:00:00.000Z', scope: { organizationId: 'msingi' }, zone: 'Africa/Nairobi' },
      { at: '2026-11-09T08:00:00.000Z', scope: { organizationId: 'baobab' }, zone: 'Africa/Lagos' },
    ]);
  });

  it('a job kept to some days goes only on those days where the organisation is', async () => {
    const prisma = aWorld();
    const went: string[] = [];
    /* Friday at three in the afternoon: on Friday 13 November in Nairobi, not on Thursday 12. */
    const jobs = [{ name: 'lead-weekly-letter', at: '15:00', days: [5], run: async () => { went.push(String(inThisRunsOrganisation().organizationId)); } }];
    await runEachJobAtEachOrganisationsHour(prisma, jobs, new Date('2026-11-12T12:00:00Z'));
    expect(went).toEqual([]);
    await runEachJobAtEachOrganisationsHour(prisma, jobs, new Date('2026-11-13T12:00:00Z'));
    expect(went).toEqual(['msingi']);
  });

  it('a server that was down catches up within three hours, and never in the night', async () => {
    const prisma = aWorld();
    const went: string[] = [];
    const jobs = [{ name: 'missed-check-ins', at: '08:40', run: async () => { went.push(String(inThisRunsOrganisation().organizationId)); } }];
    /* 23:00 in Nairobi: too late for that morning's job. */
    await runEachJobAtEachOrganisationsHour(prisma, jobs, new Date('2026-11-09T20:00:00Z'));
    expect(went).toEqual([]);
    /* 10:30 in Nairobi, 08:30 in Lagos: Msingi catches up, Baobab's hour has not come. */
    await runEachJobAtEachOrganisationsHour(prisma, jobs, new Date('2026-11-10T07:30:00Z'));
    expect(went).toEqual(['msingi']);
  });

  it('a sweep run by name, outside a run, still reads every organisation', () => {
    expect(inThisRunsOrganisation()).toEqual({});
  });

  it('reads the clock where the organisation is', () => {
    expect(theClockThere(new Date('2026-11-09T06:00:00Z'), 'Africa/Nairobi')).toEqual({ day: '2026-11-09', weekday: 1, minute: 9 * 60 });
  });
});
