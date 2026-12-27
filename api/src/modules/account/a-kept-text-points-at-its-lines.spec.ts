import { theTextPointedAtItsLines, thePrivateSummaryServed, theTextsKeptAsWordsPointed, type ALineItRestsOn } from './a-kept-text-points-at-its-lines';
import { theFactsFilledIn } from './the-facts-said';
import { thePrivateSummaryAsRead } from '../conversation/the-private-summary-opens-with-a-sentence';
import type { TheAccount } from './the-account';

/**
 * A TEXT KEPT AS WORDS IS POINTED AT ITS LINES, AND THEN SAYS NOTHING THE RECORD NO LONGER HOLDS (retest 33, D-02-R31-03, D-20-R33-01).
 * The words are the 20-day bed's own: round 1 of S20 and Achieng's own summary of her check-in on the D2U2 yard.
 */
const NOW = new Date('2027-01-23T15:40:00Z');
const aLine = (id: string, participantId: string, text: string, on: string) => ({ id, participantId, text, type: 'PROGRESS', recallBased: null, saidWordForWord: true, createdAt: new Date(on), checkInId: 'c', sessionNumber: 1, standing: 'said' });
const anAccount = (lines: ReturnType<typeof aLine>[]): TheAccount => ({
  groundId: 'g', asOf: NOW, items: [], waits: [], promises: [], targets: [], documents: [], people: [], lines,
  checkIn: { counts: {} }, wall: { whoSeesTargets: 'THEIR_OWN' }, readByAnAdminOutside: false,
} as unknown as TheAccount);
const given = (l: ReturnType<typeof aLine>, who: string, takenBack = false): ALineItRestsOn => ({ id: l.id, who, on: l.createdAt, text: l.text, takenBack });
/* The model gives the text back sentence by sentence with the lines each rests on; here, as it would. */
const aModel = (sentences: { says: string; lines: string[] }[]) => ({ extract: jest.fn(async () => ({ sentences })) as any });

const MONDAY = aLine('82ed96ef', 'p-omari', 'I sent the bank confirmation requests to KCB and Equity on Monday.', '2027-01-14T07:05:56Z');
const TUESDAY = aLine('c969c922', 'p-omari', 'I sent the bank confirmation requests to KCB and Equity on Tuesday 12 January.', '2027-01-14T07:05:56Z');
const STOCK = aLine('stock', 'p-omari', 'The Mombasa warehouse stock count was done on Tuesday with count sheets signed by the storekeeper.', '2027-01-14T07:03:00Z');
const ROUND_1 = 'Both people have answered.\n\nIn the first check-in, on Thursday 14 January, Participant A reported completing the Mombasa warehouse stock count on Tuesday with count sheets signed by the storekeeper. In the first check-in, on Thursday 14 January, Participant A reported sending bank confirmation requests to KCB and Equity on Monday and receiving both replies after Equity replied that morning.';

describe('round 1 of S20, kept as words, once pointed at its lines', () => {
  const model = aModel([
    { says: 'Both people have answered.', lines: [] },
    { says: 'In the first check-in, on Thursday 14 January, Participant A reported completing the Mombasa warehouse stock count on Tuesday with count sheets signed by the storekeeper.', lines: ['stock'] },
    { says: 'In the first check-in, on Thursday 14 January, Participant A reported sending bank confirmation requests to KCB and Equity on Monday and receiving both replies after Equity replied that morning.', lines: ['(line 82ed96ef)', 'made-up'] },
  ]);

  it('says its own words while the record holds them, and no longer says "on Monday" once Omari put it right to Tuesday 12 January', async () => {
    const before = anAccount([MONDAY, STOCK]);
    const parts = (await theTextPointedAtItsLines(model, ROUND_1, [given(MONDAY, 'Participant A'), given(STOCK, 'Participant A')], before))!;
    expect(theFactsFilledIn(parts, before)).toBe(ROUND_1);
    /* His correction replaces the line: the account holds Tuesday, not Monday. */
    const served = theFactsFilledIn(parts, anAccount([TUESDAY, STOCK]));
    expect(served).not.toMatch(/on Monday/);
    expect(served).toContain('count sheets signed by the storekeeper.');
    expect(served.startsWith('Both people have answered.\n\n')).toBe(true);
  });

  it('gives the model every line said by then, the ones since put right marked, and keeps no id it did not give', async () => {
    const parts = (await theTextPointedAtItsLines(model, ROUND_1, [given(MONDAY, 'Participant A', true), given(STOCK, 'Participant A')], anAccount([TUESDAY, STOCK])))!;
    const calls = (model.extract as jest.Mock).mock.calls;
    const asked = String(calls[calls.length - 1][1][0].content);
    expect(asked).toContain('(line 82ed96ef) Participant A, on Thursday 14 January 2027, since put right or taken back: "I sent the bank confirmation requests to KCB and Equity on Monday."');
    expect(JSON.stringify(parts)).not.toContain('made-up');
  });

  it('keeps the round as words where the model gives nothing back', async () => {
    expect(await theTextPointedAtItsLines({ extract: jest.fn(async () => null) as any }, ROUND_1, [given(MONDAY, 'Participant A')], anAccount([MONDAY]))).toBeNull();
  });
});

const LANDED = aLine('48bf864f', 'p-achieng', 'The certificate itself landed yesterday afternoon, Friday, so that one is closed.', '2027-01-16T01:44:10Z');
const STUFFED = aLine('stuffed', 'p-achieng', 'All 60 containers for Kitengela are stuffed and sealed.', '2027-01-16T01:40:00Z');
const SUMMARY = 'Here is what you shared.\n\nAll 60 containers planned for Kitengela have been stuffed and sealed for the season. The yard insurance certificate arrived on Friday afternoon, and you plan to collect the PDF at Tuesday\'s handover.';

describe('Achieng\'s own summary, "Here is what you shared"', () => {
  const model = aModel([
    { says: 'Here is what you shared.', lines: [] },
    { says: 'All 60 containers planned for Kitengela have been stuffed and sealed for the season.', lines: ['stuffed'] },
    { says: 'The yard insurance certificate arrived on Friday afternoon, and you plan to collect the PDF at Tuesday\'s handover.', lines: ['48bf864f'] },
  ]);

  it('is pointed at her lines when the story is written, and served without the line she took back', async () => {
    const stored = JSON.stringify({ summary: SUMMARY, whatToCarry: 'Next week, you can keep the Jubilee claim moving.' });
    const person = { id: 'p-achieng', soloArtifact: stored, soloArtifactAt: new Date('2027-01-18T22:33:01Z') };
    const prisma: any = {
      reportRound: { findMany: jest.fn(async () => []) },
      groundParticipant: { findMany: jest.fn(async () => [person]), updateMany: jest.fn(async ({ data }: any) => { person.soloArtifact = data.soloArtifact; return { count: 1 }; }) },
      recordEntry: { findMany: jest.fn(async () => [LANDED, STUFFED].map((l) => ({ ...l, replacedAt: null, disputedAt: l === LANDED ? new Date('2027-01-23T07:37:32Z') : null }))) },
    };
    /* The account as it stands now: her line is taken back, so it is not in it. */
    jest.spyOn(require('./the-account'), 'theAccountOf').mockResolvedValue(anAccount([STUFFED]));
    expect(await theTextsKeptAsWordsPointed(prisma, model, 'g', () => 'Participant A')).toEqual({ rounds: 0, summaries: 1 });
    /* No page ever reads the parts. */
    expect(JSON.stringify(thePrivateSummaryAsRead(person.soloArtifact))).not.toContain('summaryParts');
    const served = await thePrivateSummaryServed<{ summary: string; whatToCarry: string }>(prisma, 'g', person.soloArtifact);
    expect(served!.summary).toBe('Here is what you shared.\n\nAll 60 containers planned for Kitengela have been stuffed and sealed for the season.');
    expect(served!.whatToCarry).toBe('Next week, you can keep the Jubilee claim moving.');
    /* Pointed once: the next write asks nothing. */
    (model.extract as jest.Mock).mockClear();
    expect(await theTextsKeptAsWordsPointed(prisma, model, 'g', () => 'Participant A')).toEqual({ rounds: 0, summaries: 0 });
    expect(model.extract).not.toHaveBeenCalled();
  });
});
