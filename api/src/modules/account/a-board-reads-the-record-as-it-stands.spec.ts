import { thePictureFilledFor } from './the-facts-said';
import { isOnlyACorrection } from '../reports/a-correction-is-their-latest-word';
import { theDaysTheWaitsBeganPutRight } from '../conversation/a-wait-is-over-from-what-it-means';
import type { TheAccount } from './the-account';

/**
 * A BOARD READS THE RECORD AS IT STANDS (retest 34: D-02-R31-02, D-02-R34-01, D-20-R33-01). Achieng's board listed the network read's own
 * differences (her Friday signing against Kevin's Wednesday, her "Musa has the PDF" against Musa) beside a quick read that said nobody saw
 * anything differently, and the report's differences had lost Wairimu's 40 minutes against Zawadi's two and a half hours to a figure rule.
 * Zuri's board kept Omari's "on Monday" and a wait from 11 January after he put it right to Tuesday 12 January.
 */
const NOW = new Date('2027-01-23T15:40:00Z');
afterEach(() => jest.restoreAllMocks());
const aLine = (id: string, participantId: string, text: string, on: string) => ({ id, participantId, text, type: 'PROGRESS', recallBased: null, saidWordForWord: true, createdAt: new Date(on), checkInId: 'c', sessionNumber: 2, standing: 'said' });
const anAccount = (lines: ReturnType<typeof aLine>[]): TheAccount => ({
  groundId: 'g', asOf: NOW, items: [], waits: [], promises: [], targets: [], documents: [], people: [], lines,
  checkIn: { counts: {} }, wall: { whoSeesTargets: 'THEIR_OWN' }, readByAnAdminOutside: false,
} as unknown as TheAccount);

const WAIRIMU = aLine('l-wairimu', 'p-wairimu', 'This week only bay 14 again, Monday night, about 40 minutes before the night shift reset it.', '2027-01-23T07:36:54Z');
const ZAWADI = aLine('l-zawadi', 'p-zawadi', 'The night-shift log has two and a half hours on bay 14.', '2027-01-18T14:47:32Z');
const BAY_14 = {
  topic: 'How long bay 14 was down in the week of 18 January.',
  atStake: 'The 4-hour weekly limit for reefer downtime.',
  positions: [
    { participantLabel: 'Participant I', lines: ['l-wairimu'], says: 'it was about 40 minutes', view: 'Participant I said on Saturday 23 January that bay 14 was down about 40 minutes.' },
    { participantLabel: 'Participant J', lines: ['l-zawadi'], says: 'it was two and a half hours', view: 'Participant J said on Monday 18 January that the night-shift log has two and a half hours.' },
  ],
};
/* What the network read wrote on its own, before: the list a board served. */
const NETWORK = {
  thePicture: 'Paperwork delays are the biggest risk in the yard.',
  whereTheyWantDifferentThings: [{ topic: 'Whether the weighbridge calibration renewal form was signed and returned.', onePosition: 'You reported signing it on Friday 22 January.', theOther: 'Kevin Mutua said it was still not signed on Wednesday 20 January.', whyItMatters: 'x' }],
};

describe('where people differ has one owner, the report\'s differences, on every part of the board', () => {
  it('serves the network picture\'s list of differences from the report\'s differences, held to the record, and never its own', async () => {
    jest.spyOn(require('./the-account'), 'theAccountOf').mockResolvedValue(anAccount([WAIRIMU, ZAWADI]));
    const served = await thePictureFilledFor({} as any, 'g', { networkPicture: NETWORK, divergences: [BAY_14] }, { participantId: null, runsIt: true }, null, []);
    expect(served.networkPicture.whereTheyWantDifferentThings).toEqual([{
      topic: 'How long bay 14 was down in the week of 18 January.',
      onePosition: 'Participant I said on Saturday 23 January that bay 14 was down about 40 minutes.',
      theOther: 'Participant J said on Monday 18 January that the night-shift log has two and a half hours.',
      whyItMatters: 'The 4-hour weekly limit for reefer downtime.',
    }]);
    /* With no difference on the report, the list is empty, as the quick read says. */
    const none = await thePictureFilledFor({} as any, 'g', { networkPicture: NETWORK, divergences: [] }, { participantId: null, runsIt: true }, null, []);
    expect(none.networkPicture.whereTheyWantDifferentThings).toEqual([]);
    /* And a side resting on a line put right since goes, on the list as in the differences. */
    jest.spyOn(require('./the-account'), 'theAccountOf').mockResolvedValue(anAccount([ZAWADI]));
    const gone = await thePictureFilledFor({} as any, 'g', { networkPicture: NETWORK, divergences: [BAY_14] }, { participantId: null, runsIt: true }, null, []);
    expect(gone.networkPicture.whereTheyWantDifferentThings).toEqual([]);
  });

  it('the board hands the report\'s differences to the filler with the network picture', () => {
    const board = require('fs').readFileSync(require('path').join(__dirname, '..', 'board', 'board.service.ts'), 'utf8');
    expect(board).toMatch(/thePictureFilledFor\(this\.prisma, groundId, \{ networkPicture: \(ground as any\)\.report\.networkPicture, divergences: /);
  });

  it('a difference whose sides cite their lines is never left out for a figure its person put right elsewhere (D-02-R34-01)', () => {
    const corrections = [{ participantId: 'p-wairimu', wrong: [40], right: [], text: '' }];
    const whoIs = (l: string) => (l === 'Participant I' ? 'p-wairimu' : l === 'Participant J' ? 'p-zawadi' : null);
    expect(isOnlyACorrection(BAY_14, corrections, whoIs)).toBe(false);
    /* A side kept before sides cited their lines is read by its figures, as before. */
    const old = { ...BAY_14, positions: BAY_14.positions.map(({ lines: _l, ...p }) => p) };
    expect(isOnlyACorrection(old, corrections, whoIs)).toBe(true);
  });
});

describe('the day a wait began is put right with the words it was raised in (D-20-R33-01)', () => {
  const RAISED = new Date('2027-01-14T07:05:56.976Z');
  const PUT_RIGHT = new Date('2027-01-23T13:40:01.894Z');
  const theBed = () => {
    const wait = { id: 'w-equity', fromParticipantId: 'p-omari', what: 'the bank confirmation reply', createdAt: RAISED, updatedAt: new Date('2027-01-20T00:00:00Z'), waitingSince: new Date('2027-01-11T00:00:00Z') };
    const said = { id: 'l-tuesday', participantId: 'p-omari', checkInId: 'c-1', createdAt: PUT_RIGHT, text: 'I sent the bank confirmation requests to KCB and Equity on Tuesday 12 January.' };
    jest.spyOn(require('./the-account'), 'theAccountOf').mockImplementation(async () => ({ ...anAccount([said as any]), waits: [{ ...wait }] }));
    return {
      wait,
      prisma: {
        recordEntry: {
          findMany: jest.fn(async () => [{ id: 'l-monday', participantId: 'p-omari', checkInId: 'c-1', createdAt: RAISED, replacedAt: PUT_RIGHT, text: 'I sent the bank confirmation requests to KCB and Equity on Monday.' }]),
        },
        groundDependency: {
          updateMany: jest.fn(async ({ data }: any) => { Object.assign(wait, data, { updatedAt: new Date('2027-01-23T16:00:00Z') }); return { count: 1 }; }),
        },
      },
    };
  };

  it('reads it from the words now in their place, once', async () => {
    const { wait, prisma } = theBed();
    const engine = { extract: jest.fn(async () => ({ began: [{ waitId: 'w-equity', day: '2027-01-12' }] })) };
    expect(await theDaysTheWaitsBeganPutRight(prisma, engine, 'g')).toBe(1);
    expect(wait.waitingSince).toEqual(new Date('2027-01-12T00:00:00.000Z'));
    expect(String((engine.extract.mock.calls[0] as any)[1][0].content)).toContain('The words now in their place: "I sent the bank confirmation requests to KCB and Equity on Tuesday 12 January."');
    engine.extract.mockClear();
    expect(await theDaysTheWaitsBeganPutRight(prisma, engine, 'g')).toBe(0);
    expect(engine.extract).not.toHaveBeenCalled();
  });

  it('keeps the day it had where the words now in place give none, or give a day after they were said', async () => {
    for (const day of ['', '2027-01-20']) {
      const { wait, prisma } = theBed();
      await theDaysTheWaitsBeganPutRight(prisma, { extract: jest.fn(async () => ({ began: [{ waitId: 'w-equity', day }] })) }, 'g');
      expect(wait.waitingSince).toEqual(new Date('2027-01-11T00:00:00Z'));
    }
  });
});
