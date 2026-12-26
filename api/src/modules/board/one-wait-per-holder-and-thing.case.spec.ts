import { theWaitsAsABoardReadsThem } from './a-thing-is-not-somebody';

/**
 * ONE WAIT PER HOLDER AND THING (Drop Access short run, item 9) IS THE WRITER'S (fix plan 15, U2).
 *
 * This held the board's merge of waits by their words (dedupeDependencies): Mercy on Joseph for "the sample units he promised" and "the
 * samples for Tuskys Westgate" read as one. The same merge, on S3-12 (retest 15, D-12-R14-02), folded Mercy's cleared wait for Peter's
 * re-inspection of Chemka 2 into her open wait for his inspection of Chemka 4, and the board read "A re-inspection of the new tap stand valve
 * at Chemka 2. Blocking." while the wait table held it cleared. The writer now reads each new wait against the waits on record and keeps one
 * row per thing (theSameWaitOnRecord), so the board reads each row as written: its words, its state and its day.
 */
const MERCY = 'b4fec6a8-379e-40a4-ab17-d178a561bcc3';
const PETER = '957c0704-a867-46a8-9815-3aec0e4422ec';
const LILIAN = '84309637-b532-434c-97d4-df8c062f326f';
const wait = (id: string, from: string, on: string | null, what: string, status: string, day: string) =>
  ({ id, fromParticipantId: from, onParticipantId: on, onLabel: null, what, status, createdAt: new Date(day) }) as any;

describe('the board reads each wait as its writer keeps it', () => {
  it('S3-12: the Chemka 2 re-inspection stays cleared and the Chemka 4 inspection stays its own, blocking', () => {
    const rows = theWaitsAsABoardReadsThem([
      wait('881cc1b7', MERCY, PETER, 'a re-inspection of the new tap stand valve at Chemka 2', 'CLEARED', '2027-01-17T00:18:11Z'),
      wait('71cc9757', MERCY, PETER, 'the inspection of Chemka 4', 'BLOCKING', '2027-01-17T08:49:42Z'),
    ], LILIAN);
    expect(rows.map((r: any) => [r.id, r.what, r.status])).toEqual([
      ['881cc1b7', 'a re-inspection of the new tap stand valve at Chemka 2', 'CLEARED'],
      ['71cc9757', 'the inspection of Chemka 4', 'BLOCKING'],
    ]);
  });

  it('S3-12: the signature on the transfer form and the change to 45,000 are two waits, each with its own words and day', () => {
    const rows = theWaitsAsABoardReadsThem([
      wait('0b7351bd', MERCY, LILIAN, "the sub-county finance officer's signature on the transfer form for the kiosk float", 'BLOCKING', '2027-01-16T13:24:15Z'),
      wait('5ec6aea5', MERCY, LILIAN, 'the kiosk float transfer form to be changed from 40,000 shillings to 45,000 shillings', 'BLOCKING', '2027-01-17T14:01:18Z'),
    ], LILIAN);
    expect(rows.map((r: any) => [r.what, r.createdAt.toISOString().slice(0, 10)])).toEqual([
      ["the sub-county finance officer's signature on the transfer form for the kiosk float", '2027-01-16'],
      ['the kiosk float transfer form to be changed from 40,000 shillings to 45,000 shillings', '2027-01-17'],
    ]);
  });
});
