import { thePersonsRecord, theCoachingFollowedUp, theCoachingTheRecordStillHolds, type ThePersonsInputs, type ACoaching } from './the-persons-record';
import { theRecordInWords } from './the-persons-record-in-words';
import { whereTheyStand } from './what-the-lead-reads-about-each-person';

/**
 * IMANI IS NEVER COACHED ON BLOCKERS, AND HER RECORD MAKES NO JUDGEMENT OF WHAT SHE TRIED (Msingi round 8, R8-6).
 *
 * Msingi Foods (test), "Ledgerline stock system move". Imani Hassan, operations analyst, from the pack (tests/second-org/pack/manifest.json):
 *  - 4 November, w01-stock-05: "Hello Baraka. I built the variance report template. I will run it after each depot count, Nakuru first."
 *  - 11 November, w02-stock-06: "Nakuru variance after the first week is 0.8 percent, good. Kisumu report next week, I am waiting for the
 *    count file from Lerato."
 *  - 18 November, w03-stock-05: "Kisumu variance report attached. Something looks odd, a lot of lines have no count."
 *  - 25 November, w04-stock-06: "Kisumu re-run with Lerato's second file: 486 of 486 lines counted, variance 2.1 percent."
 * The record kept two waits of hers, the count file from Lerato (11 November) and the missing Kisumu chiller and juice counts (18 November),
 * as round 8's board shows them. Baraka's board then read "Imani raised two blockers and said what had been tried first on none of them.",
 * "Trying one thing before raising a blocker, and saying what was tried, would change this." and "After Imani's check-in on Wednesday 11
 * November, Groundwork told Imani "Try one thing before you raise a blocker, and say what you tried."". She was waiting on a colleague's file.
 *
 * The record built that from its own word-matched reading of what was tried first. Layer 2 (patterns-across-the-assessments.ts) is the one
 * owner of what is said about a person's behaviour, and never counts silence about what was tried against anybody. Read here through the
 * real record, rebuilt after each of her check-ins as the store rebuilds it, and in the words Baraka and Imani read.
 */
const IMANI = 'p-imani';
const LERATO = 'p-lerato';
const ZONE = 'Africa/Nairobi';
const at = (s: string) => new Date(s);
/* Each check-in opened on the day she answered it, as round 8's sessions did. */
const SESSIONS = [
  { n: 1, opened: '2026-11-04T05:00:00Z', answered: '2026-11-04T13:00:00Z' },
  { n: 2, opened: '2026-11-11T05:00:00Z', answered: '2026-11-11T12:10:00Z' },
  { n: 3, opened: '2026-11-18T05:00:00Z', answered: '2026-11-18T11:00:00Z' },
  { n: 4, opened: '2026-11-25T05:00:00Z', answered: '2026-11-25T13:00:00Z' },
];
const SAID: Record<number, string> = {
  1: 'Hello Baraka. I built the variance report template. I will run it after each depot count, Nakuru first.',
  2: 'Nakuru variance after the first week is 0.8 percent, good. Kisumu report next week, I am waiting for the count file from Lerato.',
  3: 'Kisumu variance report attached. Something looks odd, a lot of lines have no count.',
  4: "Kisumu re-run with Lerato's second file: 486 of 486 lines counted, variance 2.1 percent.",
};
const LINES: Record<number, string[]> = {
  1: ['I built the variance report template.'],
  2: ['Nakuru variance after the first week is 0.8 percent, good.', 'Kisumu report next week, I am waiting for the count file from Lerato.'],
  3: ['Kisumu variance report attached.', 'A lot of lines have no count.'],
  4: ["Kisumu re-run with Lerato's second file: 486 of 486 lines counted, variance 2.1 percent."],
};

function herInputs(upTo: number, now: Date): ThePersonsInputs {
  const done = SESSIONS.filter((s) => s.n <= upTo);
  return {
    participantId: IMANI, now, zone: ZONE, sales: false, beingRead: new Set<string>(),
    checkIns: done.map((s) => ({ id: `c${s.n}`, sessionNumber: s.n, status: 'COMPLETED', availableFrom: at(s.opened), createdAt: at(s.opened), completedAt: at(s.answered), specificityLevel: 'specific', _count: { turns: 1 } })),
    lines: done.flatMap((s) => LINES[s.n].map((text, i) => ({ id: `l${s.n}-${i}`, checkInId: `c${s.n}`, sessionNumber: s.n, type: 'PROGRESS', text, createdAt: at(s.answered), mark: 'said' as const }))),
    items: [],
    commitments: [{ id: 'c-variance', text: 'I will run it after each depot count, Nakuru first.', whenSaid: null, status: 'UNKNOWN', explicit: true, createdAt: at('2026-11-04T13:00:59Z') }],
   
    blockers: [
      { id: 'd-count-file', what: 'the Kisumu stock count file', triedSaid: null, status: 'WAITING', createdAt: at('2026-11-11T12:10:06Z'), onParticipantId: LERATO, fromParticipantId: IMANI },
      { id: 'd-chiller', what: 'the missing Kisumu chiller and juice stock counts', triedSaid: null, status: 'WAITING', createdAt: at('2026-11-18T11:00:06Z'), onParticipantId: null, fromParticipantId: IMANI },
    ].filter((d) => d.createdAt.getTime() <= now.getTime()),
    codes: [],
    ourTurns: [],
    theirTurns: done.map((s) => ({ content: SAID[s.n], at: at(s.answered), checkInId: `c${s.n}` })),
    namesHere: [['Baraka', 'Mutua'], ['Kito', 'Dube'], ['Lerato', 'Nkosi'], ['Tobi', 'Adeyemi'], ['Imani', 'Hassan']],
    runsIt: false,
  };
}

/* Rebuilt after each of her check-ins, as rebuildThePersonsRecords does: the coaching is followed up and a new one chosen each time. */
function rebuiltThroughTheMonth(before: ACoaching[] = []) {
  let coaching = before;
  let record = thePersonsRecord(herInputs(1, at('2026-11-04T20:00:00Z')));
  for (const s of SESSIONS) {
    const now = new Date(at(s.answered).getTime() + 6 * 3_600_000);
    record = thePersonsRecord(herInputs(s.n, now));
    coaching = theCoachingFollowedUp(coaching, record, s.n, now, ZONE, false);
  }
  return { record, coaching };
}

describe('Imani, waiting on a colleague\'s count file, as Baraka and Imani read her record (Msingi round 8, R8-6)', () => {
  const { record, coaching } = rebuiltThroughTheMonth();
  const baraka = theRecordInWords(record, coaching, { self: false, firstName: 'Imani' }, 'Ledgerline stock system move');
  const imani = theRecordInWords(record, coaching, { self: true, firstName: 'Imani' }, 'Ledgerline stock system move');
  const stand = whereTheyStand({ groundId: 'g-stock', participantId: IMANI, record, coaching, lastSession: 4, builtAt: at('2026-11-25T19:00:00Z') }, 'Imani', 'Ledgerline stock system move');

  it('keeps both waits as what held her up, with no judgement of what she tried', () => {
    expect(record.blockers.map((b) => [b.what, b.on, b.tried])).toEqual([
      ['the Kisumu stock count file.', 'Wednesday 11 November', null],
      ['the missing Kisumu chiller and juice stock counts.', 'Wednesday 18 November', null],
    ]);
  });

  it('Groundwork never coaches her on blockers', () => {
    expect(coaching.map((c) => c.about)).not.toContain('blockers');
    expect(JSON.stringify(coaching)).not.toMatch(/Try one thing|blocker/i);
  });

  it('Baraka reads what held her up, in plain words, and nothing about what she tried first', () => {
    expect(baraka.parts.find((p) => p.key === 'blockers')).toEqual({
      key: 'blockers', heading: 'Blockers', says: 'Imani raised two blockers.', toChange: null,
      evidence: [
        'Imani is waiting for the Kisumu stock count file. Imani raised it on Wednesday 11 November, and it is still open.',
        'Imani is waiting for the missing Kisumu chiller and juice stock counts. Imani raised it on Wednesday 18 November, and it is still open.',
      ],
    });
    expect(baraka.coachingEmpty).toBe('Groundwork has not coached Imani on anything yet.');
    expect(JSON.stringify({ baraka, stand })).not.toMatch(/tried first|Try one thing|Trying one thing/i);
    expect(stand?.says ?? '').not.toMatch(/blocker/i);
  });

  it('Imani reads the same, as "you"', () => {
    expect(imani.parts.find((p) => p.key === 'blockers')?.says).toBe('You raised two blockers.');
    expect(imani.parts.find((p) => p.key === 'blockers')?.evidence[0]).toBe('You are waiting for the Kisumu stock count file. You raised it on Wednesday 11 November, and it is still open.');
    expect(JSON.stringify(imani)).not.toMatch(/tried first|Try one thing|Trying one thing/i);
  });

  it('the blocker coaching round 8 kept for her is not kept on the next rebuild', () => {
    const r8: ACoaching = {
      about: 'blockers' as any, said: 'When you are stuck, try one thing first, then say what you tried.', afterSession: 2, givenOn: 'Wednesday 11 November',
      givenAt: '2026-11-11T18:00:00.000Z', before: { good: 0, of: 1 }, since: { good: 0, of: 1, sessions: [3, 4] }, outcome: 'the same', done: false,
    };
    expect(theCoachingTheRecordStillHolds([r8], record)).toEqual([]);
    expect(rebuiltThroughTheMonth([r8]).coaching.map((c) => c.about)).not.toContain('blockers');
  });
});

/*
 * WHAT BACKS A CLAIM IS LAYER 2'S TO SAY (Msingi round 8, group B). Fatuma wrote on 20 November, w03-spend-02, "The settlement agreed on the
 * 12th was paid today." with the voucher attached as a document of its own, not on the line. The record said "Nothing on file shows it yet."
 * from what was filed with the line alone; layer 2, which reads every document and line on the record, settles it, and the record reads that.
 */
describe('a payment layer 2 says the record backs is never "nothing on file" in the person\'s record', () => {
  const FATUMA = 'p-fatuma';
  const LINE = 'The settlement agreed on the 12th was paid today.';
  const inputs = (settled: { checkInId: string; words: string }[]): ThePersonsInputs => ({
    participantId: FATUMA, now: at('2026-11-20T18:00:00Z'), zone: ZONE, sales: false, beingRead: new Set<string>(),
    checkIns: [{ id: 'cs3', sessionNumber: 3, status: 'COMPLETED', availableFrom: at('2026-11-20T05:00:00Z'), createdAt: at('2026-11-20T05:00:00Z'), completedAt: at('2026-11-20T13:20:00Z'), specificityLevel: 'specific', _count: { turns: 1 } }],
    lines: [{ id: 'ls3', checkInId: 'cs3', sessionNumber: 3, type: 'PROGRESS', text: LINE, createdAt: at('2026-11-20T13:20:00Z'), mark: 'said' }],
    items: [], commitments: [], blockers: [], codes: [], ourTurns: [], theirTurns: [], settled,
    /* The read holds the line as a payment of her own (retest 26, cause P). */
    theirOwnWorkDone: [{ checkInId: 'cs3', words: LINE }],
  });
  const said = (settled: { checkInId: string; words: string }[], self: boolean) =>
    theRecordInWords(thePersonsRecord(inputs(settled)), [], { self, firstName: 'Fatuma' }, 'Depot spend').parts.find((p) => p.key === 'claims')?.evidence;

  it('Baraka and Fatuma read that something else on the record shows it', () => {
    const settled = [{ checkInId: 'cs3', words: LINE }];
    expect(said(settled, false)).toEqual(['On Friday 20 November Fatuma said “The settlement agreed on the 12th was paid today.” Another line or document on the record shows it.']);
    expect(said(settled, true)).toEqual(['On Friday 20 November you said “The settlement agreed on the 12th was paid today.” Another line or document on the record shows it.']);
  });

  it('where layer 2 does not settle it, it still reads as only said', () => {
    expect(said([], false)).toEqual(['On Friday 20 November Fatuma said “The settlement agreed on the 12th was paid today.” Nothing on file shows it yet.']);
  });
});
