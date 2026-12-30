import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { theNetworkPictureAsKept, theNetworkPictureHeld } from './the-facts-said';
import type { TheAccount } from './the-account';

/**
 * THE NETWORK PICTURE READS THE RECORD THE SHARED PICTURE READS, AND IS SERVED ONLY WHERE THE RECORD STILL HOLDS IT (retest 31 and 32,
 * D-02-R31-02 and D-02-R32-01).
 *
 * D2U2's report and the board's read of the answers said "Several accounts contradict one another", setting Achieng's "signed on Friday"
 * against Kevin's "still wasn't signed" on the Wednesday, while the same report's shared picture said nobody disagreed: the network read was
 * given each line's bare words, with no day and nothing it was about. And after Wairimu put the plug heads right to Wednesday, it still said
 * "the following Thursday" for the ten minutes the report's write took, as it was kept as words with nothing pointing at the record.
 */
const NOW = new Date('2027-01-23T13:10:00Z');
const aLine = (id: string, participantId: string, text: string, on: string) => ({ id, participantId, text, type: 'PROGRESS', recallBased: null, saidWordForWord: true, createdAt: new Date(on), checkInId: 'c', sessionNumber: 2, standing: 'said' });
const anAccount = (lines: ReturnType<typeof aLine>[]): TheAccount => ({
  groundId: 'g', asOf: NOW, items: [], waits: [], promises: [], targets: [], documents: [], people: [], lines,
  checkIn: { counts: {} }, wall: { whoSeesTargets: 'THEIR_OWN' },
} as unknown as TheAccount);

const THURSDAY = aLine('l-thu', 'p-wairimu', 'Stores bought the two plug heads direct on Thursday.', '2027-01-22T05:01:10Z');
const WEDNESDAY = aLine('l-wed', 'p-wairimu', 'Stores bought the two plug heads direct on Wednesday.', '2027-01-23T13:06:17Z');
const KEVIN = aLine('l-kevin', 'p-kevin', 'I asked her again on Wednesday and it still wasn\'t signed.', '2027-01-22T05:10:40Z');

/* What the network read writes: each sentence of its picture and each entry, with the lines it is read from. */
const READ = {
  thePicture: [
    { says: 'Physical yard work is moving.', lines: ['l-kevin'] },
    { says: 'Bay 14 kept tripping until stores bought the plug heads directly the following Thursday', lines: ['l-thu'] },
  ],
  whatWentWrong: [
    { whatHappened: 'Bay 14 tripped until stores bought the plug heads the following Thursday.', lines: ['l-thu'], said: { who: ['Participant I'], howMany: 1 } },
    { whatHappened: 'The weighbridge certificate expired.', lines: ['l-kevin', 'a-line-nobody-said'], said: { who: ['Participant H'], howMany: 1 } },
  ],
  whatNobodySaid: ['How many hours of downtime the trips cost.'],
};

describe('the network picture is kept with the lines it rests on', () => {
  const kept = theNetworkPictureAsKept(READ, anAccount([THURSDAY, KEVIN]));

  it('its picture as words, and as sentences beside them', () => {
    expect(kept.thePicture).toBe('Physical yard work is moving. Bay 14 kept tripping until stores bought the plug heads directly the following Thursday.');
    expect(kept.thePictureSentences.map((s: any) => s.about)).toEqual([[{ fact: 'said', ref: 'l-kevin' }], [{ fact: 'said', ref: 'l-thu' }]]);
  });

  it('each entry with the lines it rests on, only those the record holds, and never the ids as words', () => {
    expect(kept.whatWentWrong[1].about).toEqual([{ fact: 'said', ref: 'l-kevin' }]);
    expect(kept.whatWentWrong[0]).not.toHaveProperty('lines');
    expect(kept.whatNobodySaid).toEqual(READ.whatNobodySaid);
  });

  it('and served whole while the record still holds every line', () => {
    const served = theNetworkPictureHeld(kept, anAccount([THURSDAY, KEVIN]));
    expect(served.thePicture).toContain('the following Thursday');
    expect(served.whatWentWrong).toHaveLength(2);
    expect(served).not.toHaveProperty('thePictureSentences');
    expect(served.whatWentWrong[0]).not.toHaveProperty('about');
  });
});

describe('a line put right is not said again by the network picture, from the moment it is put right', () => {
  /* Wairimu's Thursday line is replaced by her Wednesday one: the account no longer holds it. */
  const served = theNetworkPictureHeld(theNetworkPictureAsKept(READ, anAccount([THURSDAY, KEVIN])), anAccount([WEDNESDAY, KEVIN]));

  it('not in the picture', () => {
    expect(served.thePicture).toBe('Physical yard work is moving.');
  });

  it('nor in an entry', () => {
    expect(served.whatWentWrong.map((e: any) => e.whatHappened)).toEqual(['The weighbridge certificate expired.']);
  });

  it('while a picture kept as words before this is served as it was', () => {
    expect(theNetworkPictureHeld({ thePicture: 'Kept as words.', whatWentWrong: [{ whatHappened: 'x' }] }, anAccount([]))).toEqual({ thePicture: 'Kept as words.', whatWentWrong: [{ whatHappened: 'x' }] });
  });
});

describe('and the report and the board serve it through the one filler', () => {
  const SRC = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  it('the network read is given the lines as the shared picture\'s writer reads them, never their bare words', () => {
    const reports = SRC('reports/reports.service.ts');
    expect(reports).toMatch(/content: \[roster, theWholeCheckInSays, theLinesAsWritersReadThem\]/);
    expect(reports).not.toMatch(/return `\[\$\{label\}\] \(\$\{r\.type\}\) \$\{r\.text\}`/);
    expect(reports).toMatch(/doesNotAddUpPerPerson \+\s*theLinesAsWritersReadThem;/);
    expect(reports).toMatch(/theNetworkPictureAsKept\(networkRead0, theSharedAccount\)/);
  });

  it('the filler holds it, and the board reads the read of the answers through the filler', () => {
    expect(SRC('account/the-facts-said.ts')).toMatch(/networkPicture: \{ \.\.\.theNetworkPictureHeld\(network, cut\)/);
    expect(SRC('board/board.service.ts')).toMatch(/networkPicture: \(await thePictureFilledFor\(this\.prisma, groundId, \{ networkPicture: \(ground as any\)\.report\.networkPicture, divergences: /);
  });
});
