import { theBlockers, ALineForTheBlockers } from './the-blockers';
import { WhoIsReading } from './the-switchboards-own-sections';

/**
 * A WAIT RAISED IN THREE CHECK-INS, ON THREE DAYS, READS ALL THREE DAYS (round 7 re-review, 6 December).
 *
 * The writer keeps one row for a wait somebody raises again: `createdAt` stays the moment it was first said and
 * `sourceCheckInId` moves to the check-in it was last said in. The board used to pair those two, so the first day
 * stood for the last check-in, the last check-in's own raising was skipped, and the range ended a day early
 * (Drop Access, Mercy's samples, "from 12 to 13 October" where she said it on 12, 13 and 14 October).
 *
 * The row here is exactly as the writer leaves it after three raisings. Each reader is served the sentence.
 */
const NOW = new Date('2026-10-18T17:09:00Z');
const CI = ['ci-1', 'ci-2', 'ci-3'];
const AT = ['2026-10-12T11:06:29Z', '2026-10-13T11:06:19Z', '2026-10-14T11:07:55Z'];

const theWait = {
  id: 'w-1',
  fromParticipantId: 'p-mercy',
  onParticipantId: 'p-joseph',
  onLabel: null,
  what: 'the samples',
  status: 'BLOCKING',
  triedSaid: null,
  escalatedAt: null,
  dueSaid: null,
  dueOn: null,
  clearedAt: null,
  /* First said on day 1; last said in day 3's check-in. */
  createdAt: AT[0],
  sourceCheckInId: CI[2],
};
const SAID = [
  'I need Joseph to bring me the samples he promised.',
  'Joseph is still dragging his feet on the samples.',
  'I called Joseph yesterday about the samples.',
];
const lines: ALineForTheBlockers[] = SAID.map((text, i) => ({
  id: `l-${i + 1}`, participantId: 'p-mercy', text, mark: 'stated', wordsMayBeRead: true, createdAt: AT[i], checkInId: CI[i],
}));
const NAMES: Record<string, string> = { 'p-grace': 'Grace', 'p-mercy': 'Mercy', 'p-joseph': 'Joseph' };

function asReader(meId: string): WhoIsReading {
  const lead = meId === 'p-grace';
  return {
    meId,
    mayReadEveryone: lead,
    theLeadsId: 'p-grace',
    personMayBeRead: (p) => lead || p === meId,
    handoffMayBeRead: (d) => lead || d.fromParticipantId === meId || d.onParticipantId === meId,
    commitmentMayBeRead: (c) => lead || c.participantId === meId,
    nameOf: (p) => (p === meId ? 'You' : NAMES[p] ?? null),
    aColleague: () => 'A colleague',
  };
}
const kit = {
  deals: [],
  firstName: (p: string | null) => (p ? NAMES[p] ?? null : null),
  waitsAsSaid: [],
  isAYesOrNo: () => false,
};
const sessionOf = (id: string | null | undefined) => (id ? CI.indexOf(id) + 1 || null : null);
const read = (meId: string, withTheKit: boolean) =>
  theBlockers([theWait], [], lines, sessionOf, asReader(meId), NOW, withTheKit ? { theKitsCard: kit } : {})[0];

describe('a wait raised in check-ins on three days reads all three days', () => {
  it('the lead reads it raised 3 times, from 12 to 14 October, in check-ins 1, 2 and 3', () => {
    const b = read('p-grace', true);
    expect(b.raised?.says).toBe('3 times, from 12 to 14 October.');
    expect(b.raised?.inSessions).toBe('It was raised in check-ins 1, 2 and 3.');
  });

  it('Mercy, whose wait it is, reads the same three days', () => {
    expect(read('p-mercy', true).raised?.says).toBe('3 times, from 12 to 14 October.');
  });

  it('Joseph, who holds it, reads the same three days', () => {
    expect(read('p-joseph', true).raised?.says).toBe('3 times, from 12 to 14 October.');
  });

  it('without the kit\'s card the range still runs from the first day to the last, never pairing day 1 with check-in 3', () => {
    const b = read('p-grace', false);
    expect(b.raised?.firstRaisedAt).toBe('2026-10-12');
    expect(b.raised?.lastRaisedAt).toBe('2026-10-14');
  });

  it('a wait never restated is one raising, on its own day', () => {
    const once = theBlockers([{ ...theWait, sourceCheckInId: CI[0] }], [], lines.slice(0, 1), sessionOf, asReader('p-grace'), NOW, { theKitsCard: kit })[0];
    expect(once.raised?.says).toBe('Once, on 12 October.');
  });
});

/*
 * A CHECK-IN CAN RUN OVER SEVERAL DAYS (Msingi: Lerato's 9 November message landed in her check-in that opened on 4 November). A wait
 * is dated by the message it came from (fix B), never by the check-in's first line (round 7 final review, 6 December).
 */
describe('a wait in a check-in that runs over two days is dated by when it was said', () => {
  const line = (id: string, text: string, at: string, checkInId: string): ALineForTheBlockers => ({ id, participantId: 'p-mercy', text, mark: 'stated', wordsMayBeRead: true, createdAt: at, checkInId });
  const ONE = 'ci-two-days';
  const dayOne = line('d1', 'I visited three shops in Westlands today.', AT[0], ONE);
  const dayTwoSamples = line('d2', 'I need Joseph to bring me the samples he promised.', AT[1], ONE);
  const asTheLead = (wait: any, said: ALineForTheBlockers[], ids = [ONE]) =>
    theBlockers([wait], [], said, (id) => (id ? ids.indexOf(id) + 1 || null : null), asReader('p-grace'), NOW, { theKitsCard: kit })[0];

  it('a wait said only on day 2 reads day 2, not the day the check-in opened', () => {
    const b = asTheLead({ ...theWait, createdAt: AT[1], sourceCheckInId: ONE }, [dayOne, dayTwoSamples]);
    expect(b.raised?.says).toBe('Once, on 13 October.');
  });

  it('a wait said on day 1 and said again on day 2 of the same check-in is one raising, on day 1', () => {
    const b = asTheLead({ ...theWait, createdAt: AT[0], sourceCheckInId: ONE }, [line('d1s', 'Still waiting on Joseph for the samples.', AT[0], ONE), dayTwoSamples]);
    expect(b.raised?.says).toBe('Once, on 12 October.');
  });

  it('a wait restated on the second day of a later check-in reads that day, not the day the later check-in opened', () => {
    const LATER = 'ci-later';
    const b = asTheLead({ ...theWait, createdAt: AT[0], sourceCheckInId: LATER }, [
      line('a', 'I need Joseph to bring me the samples he promised.', AT[0], 'ci-first'),
      line('b', 'I visited three shops in Westlands today.', AT[1], LATER),
      line('c', 'The samples are still not here.', AT[2], LATER),
    ], ['ci-first', LATER]);
    expect(b.raised?.says).toBe('2 times, from 12 to 14 October.');
  });
});
