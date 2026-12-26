/**
 * EVERY READER READS THE ONE RECORD, DATED BY THE CHECK-IN IT COMES FROM (20-day run, day 01, round 4, group A), AS A PERSON READS IT.
 *
 * - D-070: the week is the check-in's own, Monday to Sunday in the organisation's time. Baraka Logistics is in Nairobi; its Monday 4 January
 *   begins at 21:00 UTC on Sunday, not at Lagos midnight.
 * - D-068: Thabo gave 11 loads and Wairimu 18 shipments in check-in 4, with no target set. The Movement tile said "No target set", which the
 *   page read as "Nothing has moved yet."; it now says how many figures were given and that nothing is set to measure them against.
 */
import { theWeekOf } from './the-weekly-sentence-about-each-person';
import { atAGlanceTiles } from './what-this-session-holds';

describe('the week is the check-in\'s own, in the organisation\'s time (D-070)', () => {
  it('Wairimu\'s answer on Monday 4 January at 18:09 in Nairobi is in the week of 4 January, which began at Sunday 21:00 UTC', () => {
    const w = theWeekOf(new Date('2027-01-04T15:09:06Z'), 'Africa/Nairobi');
    expect(w.key).toBe('2027-01-04');
    expect(w.start.toISOString()).toBe('2027-01-03T21:00:00.000Z');
    expect(w.end.toISOString()).toBe('2027-01-10T20:59:59.999Z');
  });

  it('an answer at 23:30 on Sunday 3 January in Nairobi is in the week before', () => {
    expect(theWeekOf(new Date('2027-01-03T20:30:00Z'), 'Africa/Nairobi').key).toBe('2026-12-28');
  });

  it('with no zone given, the week is counted in Lagos as before', () => {
    const w = theWeekOf(new Date('2026-09-23T10:00:00Z'));
    expect(w.key).toBe('2026-09-21');
    expect(w.start.toISOString()).toBe('2026-09-20T23:00:00.000Z');
  });
});

describe('Movement reads the figures people gave (D-068)', () => {
  const tiles = (figuresGiven: number) => atAGlanceTiles({ agreed: 0, stillOpen: 0, movedOnTargets: null, blocked: 0, waiting: 0, targetsSet: 0, proof: null, numberWasSaid: false, figuresGiven });
  const movement = (n: number) => tiles(n).find((t: any) => t.label === 'Movement')!;

  it('with eight figures given and no target set, it says so in a sentence, never that nothing moved', () => {
    expect(movement(8).value).toBe('8 figures');
    expect(movement(8).sub).toBe('8 figures were given this check-in, and no target is set to measure them against.');
  });

  it('with one figure', () => {
    expect(movement(1).sub).toBe('One figure was given this check-in, and no target is set to measure it against.');
  });

  it('with none, as before', () => {
    expect(movement(0).value).toBe('No target set');
    expect(movement(0).sub).toBe('Nobody has set anything to measure this against.');
  });
});

/* Proved on the copy of the bed (group A): Wairimu's "12 cleared." is a claim and a figure in her assessment. The one reader keeps the same
   words once, under the first part that held them, so the tile counted no figure in check-ins 3 and 4 and said "No target set". */
describe('a figure that is also a claim is still a figure (D-068)', () => {
  it('Wairimu\'s "12 cleared." counts as a figure for the lead and for everybody in the check-in', async () => {
    const { anAssessmentHolding } = require('../conversation/an-assessment-for-a-spec');
    const { whatThisSessionHolds } = require('./what-this-session-holds');
    const a: any = anAssessmentHolding();
    a.about = { ...a.about, checkInId: 'ci-w3', groundId: 'g', participantId: 'p-wairimu', who: 'Wairimu Kamau', sessionNumber: 3 };
    a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: '2026-12-28T06:02:00.000Z' }];
    const item = (section: string, x: object) => ({ id: `r1.${section}.0`, from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, ...x });
    a.claims = [item('claims', { words: '12 cleared.', claim: 'Kenya cleared 12 shipments during Christmas week.', proof: 'said' })];
    a.numbers = [item('numbers', { words: '12 cleared.', figure: '12', unit: 'shipments' })];
    const prisma: any = new Proxy({
      checkIn: { findMany: jest.fn(async () => [{ sessionReport: a }]) },
      ground: { findUnique: jest.fn(async () => ({ whoSeesTargets: 'THEIR_OWN' })) },
    }, { get: (t: any, k: string) => (k in t ? t[k] : { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null), findFirst: jest.fn(async () => null), count: jest.fn(async () => 0) }) });
    for (const reader of [{ runsIt: true, isLead: true }, { participantId: 'p-thabo' }]) {
      const held = await whatThisSessionHolds(prisma, 'g', 3, reader);
      const [, movement] = atAGlanceTiles({ agreed: 0, stillOpen: 0, movedOnTargets: null, blocked: 0, waiting: 0, targetsSet: 0, figuresGiven: held.figuresGiven } as any);
      expect(`${movement.value}. ${movement.sub}`).toBe('1 figure. One figure was given this check-in, and no target is set to measure it against.');
    }
  });
});

/* Round 4 review: Thabo's "Both customers signed the January quotes; copies attached." was a work update and a proved claim. The one reader
   kept it under the work update, with no proof, so his week read "None of the 2 things you said this week have a photo or document behind them". */
describe('proof read in any part of the assessment holds for the one fact', () => {
  it('Thabo\'s signed quotes are proved for the lead and for Thabo', async () => {
    const { anAssessmentHolding } = require('../conversation/an-assessment-for-a-spec');
    const { theFactsOnRecord } = require('../conversation/the-facts-on-record');
    const a: any = anAssessmentHolding();
    a.about = { ...a.about, checkInId: 'ci-t4', groundId: 'g', participantId: 'p-thabo', who: 'Thabo Ndlovu', sessionNumber: 4 };
    a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-04T06:02:00.000Z' }];
    const words = 'Both customers signed the January quotes; copies attached.';
    const item = (section: string, x: object) => ({ id: `r1.${section}.0`, from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, words, ...x });
    a.workUpdates = [item('workUpdates', { work: 'January quotes', stage: 'signed' })];
    a.claims = [item('claims', { claim: 'Both customers signed the January quotes.', proof: 'proved', proofIs: 'the signed copies' })];
    const prisma: any = new Proxy({
      checkIn: { findMany: jest.fn(async () => [{ sessionReport: a }]) },
      ground: { findUnique: jest.fn(async () => ({ whoSeesTargets: 'THEIR_OWN' })) },
    }, { get: (t: any, k: string) => (k in t ? t[k] : { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null), findFirst: jest.fn(async () => null), count: jest.fn(async () => 0) }) });
    for (const reader of [{ kind: 'the lead' }, { kind: 'everybody in the check-in' }]) {
      const facts = (await theFactsOnRecord(prisma, { groundId: 'g', reader })).filter((f: any) => f.words === words);
      expect(facts.map((f: any) => [f.standing, f.heldIn])).toEqual([['proved', ['workUpdates', 'claims']]]);
    }
  });
});
