import { theAccountOf } from './the-account';
import { whatHasEndedSaid } from './the-facts-said';
import { ReportsListener } from '../reports/reports.listener';
import { TheWeeklyReportService } from '../reports/the-weekly-report.service';

/**
 * WHAT HAS ENDED REACHES EVERY WRITER, AND IN TIME (fix round 26, cause K: D-02-R25-05, D-03-R25-01, D-17-R26-01, D-12-R25-01, D-12-R25-06,
 * D-12-R24-06). Names are made up.
 *
 * Ruth called off the minute book photo and her call to Mzee Kibor ended; Mr Rotich answered both letters, so those waits ended; Mercy took
 * back her stamped bank letter. The note for Janet, built after all of it, still said Rotich had not answered, listed the call, and called
 * the photo overdue: the report on request was handed the lines and never what had ended. The report, a week gone and the risks kept the old
 * facts for half an hour or for good: a report's write took up to half an hour and the next change waited behind it, and only the week now
 * was built again. And the work record listed the taken-back letter as showing the account was opened.
 */
const day = (s: string) => new Date(s);
function theDatabase() {
  const rows: Record<string, any[]> = {
    ground: [{ id: 'g1', initiatorId: 'u-lilian', peersVisibleToEachOther: true, whoSeesTargets: 'THEIR_OWN', scenario: 'PULSE_CHECK', participants: [{ id: 'p-lilian', userId: 'u-lilian' }, { id: 'p-ruth', userId: 'u-ruth' }, { id: 'p-mercy', userId: 'u-mercy' }] }],
    workItem: [{ id: 'w-account', groundId: 'g1', kind: 'milestone', name: 'bank account', stage: 'At risk', ownerParticipantId: 'p-mercy', sourceEntryId: null, createdAt: day('2027-01-14T09:00:00Z'), fields: {} }],
    groundDependency: [
      { id: 'd-rotich', groundId: 'g1', workItemId: null, fromParticipantId: 'p-lilian', onParticipantId: null, onLabel: 'Mr Rotich', what: 'an answer to the two training letters', status: 'CLEARED', clearedAt: day('2027-01-19T10:00:00Z'), createdAt: day('2027-01-12T10:00:00Z'), updatedAt: day('2027-01-19T10:00:00Z'), waitingSince: null, workItem: null },
    ],
    groundCommitment: [
      { id: 'c-photo', groundId: 'g1', participantId: 'p-ruth', text: 'I will send a photo of the minute book page on Tuesday.', status: 'DROPPED', whenSaid: null, createdAt: day('2027-01-18T09:00:00Z'), settledAt: day('2027-01-21T07:52:00Z') },
    ],
    itemEvidence: [
      { id: 'e-stamped', groundId: 'g1', workItemId: 'w-account', documentId: 'd-stamped', participantId: 'p-mercy', readAs: 'The stamped bank letter', countsAs: null, shows: 'It confirms the committee opened a current account.', createdAt: day('2027-01-16T09:00:00Z'), document: { fileName: 'account-letter-stamped.txt', holds: {} } },
    ],
    recordEntry: [
      { id: 'l-stamped', participantId: 'p-mercy', checkInId: 'c-mercy', type: 'PROGRESS', text: 'Here is the stamped letter again.', createdAt: day('2027-01-16T09:00:00Z'), anchoredDocumentId: 'd-stamped', standing: 'proved', disputedAt: day('2027-01-18T19:28:00Z'), replacedAt: null, aboutParticipantId: null },
    ],
  };
  const table = (name: string) => {
    const all = rows[name] ?? [];
    return { findMany: jest.fn(async () => all), findFirst: jest.fn(async () => all[0] ?? null), findUnique: jest.fn(async () => all[0] ?? null), count: jest.fn(async () => 0) };
  };
  return new Proxy({}, { get: (_t, k: string) => (typeof k === 'string' && !k.startsWith('$') && k !== 'then' ? table(k) : undefined) });
}

describe('what has ended reaches every writer, and in time (fix round 26, K)', () => {
  it('the account says each wait and promise that ended, for the report, the report on request and the week to read beside the lines', async () => {
    const a = await theAccountOf(theDatabase(), 'g1', day('2027-01-21T09:00:00Z'));
    const names = new Map([['p-lilian', 'Lilian Chebet'], ['p-ruth', 'Ruth Wambui'], ['p-mercy', 'Mercy Jeptoo']]);
    const said = whatHasEndedSaid(a, (pid) => names.get(String(pid)) ?? null);
    console.log(`WHAT THE WRITER IS HANDED\n${said}`);
    expect(said).toContain('WAITS THAT HAVE ENDED');
    expect(said).toMatch(/Lilian Chebet was waiting on Mr Rotich for an answer to the two training letters; that ended on Tuesday 19 January/);
    expect(said).toContain('[Ruth Wambui] promised "I will send a photo of the minute book page on Tuesday". It was called off on 21 January, so nobody failed it.');
  });

  it('a file its sender took back is on no item, so no work record lists it as showing anything', async () => {
    const a = await theAccountOf(theDatabase(), 'g1', day('2027-01-21T09:00:00Z'));
    expect(a.items.find((i) => i.id === 'w-account')!.files).toEqual([]);
  });

  /* Changed 26 December (fix round 30, DA: D-02-R30-01, -02): the second change no longer waits in the listener for the write under way to end,
     which held a correction back for up to half an hour. It asks at once; the write under way stops at its next step, and the one synthesis
     queue keeps writes one at a time with the newest waiting (a-report-write-stops-when-the-record-moves-on.spec.ts, one-waiting-synthesis). */
  it('the next change never waits behind a report that is still being written, and asks for the story at once', async () => {
    const writeTheStoryAgain = jest.fn(() => new Promise<void>(() => undefined));
    const buildEveryWeek = jest.fn(async () => null);
    const listener = new ReportsListener({} as any, {} as any, { writeTheStoryAgain } as any, {} as any, {} as any, { buildEveryWeek } as any);
    await listener.onTheRecordChanged({ groundId: 'g-slow' });
    await listener.onTheRecordChanged({ groundId: 'g-slow' });
    expect(buildEveryWeek.mock.calls.length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < 20 && writeTheStoryAgain.mock.calls.length < 2; i++) await new Promise((r) => setImmediate(r));
    expect(writeTheStoryAgain).toHaveBeenCalledTimes(2);
  });

  it('every week kept is built again, the week now first, so a week gone loses what was called off since', async () => {
    const prisma: any = { weeklyReport: { findMany: jest.fn(async () => [{ weekStart: '2027-01-11' }, { weekStart: '2027-01-18' }]) } };
    const weekly = new TheWeeklyReportService(prisma);
    const build = jest.spyOn(weekly, 'build').mockImplementation(async (_g: string, at?: Date) => ({ weekStart: at ? at.toISOString().slice(0, 10) : '2027-01-18' }) as any);
    await weekly.buildEveryWeek('g1');
    expect(build.mock.calls.map((c) => (c[1] ? (c[1] as Date).toISOString().slice(0, 10) : 'now'))).toEqual(['now', '2027-01-11']);
  });

  /* Changed in fix round 27 (D-02-R27-01): the week of 11 January, built on the 21st, told the lead to sort out a gate book Faith already had,
     because it read the waits as they stood at the week's end. A wait that has ended is nobody's to settle, in any week, so Ruth's minute
     book wait (ended on the 21st) now goes too. What is still open now and was raised by the week's end stays (K), and what was raised
     after it never comes in (D-12-R25-06). */
  it("a week gone, built again, keeps what the lead has still to settle of what was raised by its end, and nothing that has ended", async () => {
    /* The week of 11 January. Ruth waited on Lilian for the minute book decision, which ended on the 21st, after the week; Peter's wait on
       Lilian for the transport money ended on the 14th, inside it. Ruth's wait for the stamp, raised on the 13th, is still open; Peter's wait
       for the bus fare, raised on the 18th, is open but after the week. */
    const waits = [
      { id: 'd-stamp', groundId: 'g1', workItemId: null, fromParticipantId: 'p-ruth', onParticipantId: 'p-lilian', onLabel: null, what: 'the group stamp for the letters', status: 'WAITING', clearedAt: null, createdAt: day('2027-01-13T10:00:00Z'), updatedAt: day('2027-01-13T10:00:00Z'), waitingSince: null, workItem: null },
      { id: 'd-fare', groundId: 'g1', workItemId: null, fromParticipantId: 'p-peter', onParticipantId: 'p-lilian', onLabel: null, what: 'the bus fare for the county office', status: 'WAITING', clearedAt: null, createdAt: day('2027-01-18T10:00:00Z'), updatedAt: day('2027-01-18T10:00:00Z'), waitingSince: null, workItem: null },
      { id: 'd-minutes', groundId: 'g1', workItemId: null, fromParticipantId: 'p-ruth', onParticipantId: 'p-lilian', onLabel: null, what: 'a decision on who carries the minute book', status: 'CLEARED', clearedAt: day('2027-01-21T07:51:00Z'), createdAt: day('2027-01-12T10:00:00Z'), updatedAt: day('2027-01-21T07:51:00Z'), waitingSince: null, workItem: null },
      { id: 'd-transport', groundId: 'g1', workItemId: null, fromParticipantId: 'p-peter', onParticipantId: 'p-lilian', onLabel: null, what: 'the transport money for the ID copies', status: 'CLEARED', clearedAt: day('2027-01-14T10:00:00Z'), createdAt: day('2027-01-12T11:00:00Z'), updatedAt: day('2027-01-14T10:00:00Z'), waitingSince: null, workItem: null },
    ];
    const people = [
      { id: 'p-lilian', userId: 'u-lilian', partyType: 'INITIATOR', createdAt: day('2027-01-05'), user: { firstName: 'Lilian', lastName: 'Chebet' } },
      { id: 'p-ruth', userId: 'u-ruth', partyType: 'PARTICIPANT', createdAt: day('2027-01-05'), user: { firstName: 'Ruth', lastName: 'Wambui' } },
      { id: 'p-peter', userId: 'u-peter', partyType: 'PARTICIPANT', createdAt: day('2027-01-05'), user: { firstName: 'Peter', lastName: 'Langat' } },
    ];
    const ground = { id: 'g1', initiatorId: 'u-lilian', organizationId: 'o1', cadence: 'WEEKLY', whoSeesTargets: 'THEIR_OWN', peersVisibleToEachOther: true, scenario: 'PULSE_CHECK', participants: people, personObjectives: [] };
    const checkIns = [{ id: 'c-ruth', groundId: 'g1', participantId: 'p-ruth', sessionNumber: 1, status: 'COMPLETED', completedAt: day('2027-01-13T09:00:00Z'), availableFrom: day('2027-01-11T06:00:00Z'), createdAt: day('2027-01-10'), isSetup: false, turns: [{ id: 't1' }] }];
    const rows: Record<string, any[]> = { ground: [ground], groundParticipant: people, groundDependency: waits, checkIn: checkIns };
    const kept: any[] = [];
    const table = (name: string) => ({
      findMany: jest.fn(async () => rows[name] ?? []), findFirst: jest.fn(async () => (rows[name] ?? [])[0] ?? null), findUnique: jest.fn(async () => (rows[name] ?? [])[0] ?? null),
      count: jest.fn(async () => 0), upsert: jest.fn(async (a: any) => { kept.push(a); return { weekStart: a.where.groundId_weekStart.weekStart }; }),
    });
    const prisma: any = new Proxy({}, { get: (_t, k: string) => (typeof k === 'string' && !k.startsWith('$') && k !== 'then' ? table(k) : undefined) });
    /* Built on 21 January, after the week ended and after Ruth's wait ended. */
    jest.useFakeTimers({ now: day('2027-01-21T09:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate'] });
    try { await new TheWeeklyReportService(prisma).build('g1', day('2027-01-13T12:00:00Z')); } finally { jest.useRealTimers(); }
    const forTheLead = (kept[0]?.create?.eachPerson?.forTheLead ?? []) as any[];
    console.log(`THE WEEK OF 11 JANUARY, FOR THE LEAD\n${JSON.stringify(forTheLead)}`);
    const said = forTheLead.map((t) => `${t.do} ${t.why}`).join(' ');
    expect(said).toMatch(/group stamp/);
    expect(said).not.toMatch(/minute book|transport money|bus fare/);
  });
});
