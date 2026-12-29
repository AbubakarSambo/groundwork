/**
 * Each side of a difference is the lines it cites (fix round 29, CB): who said it and the day are the record's, and two people's lines
 * are set against each other only where they are about one item. Read through the one sentence the lead's Today, board and weekly say
 * for a difference, as the lead reads it.
 */
import { agreementsFromTheLinesTheyCite, eachSideFromTheLinesItCites, EACH_SIDE_IS_ITS_LINES, type ALineCited } from './each-side-is-the-lines-it-cites';
import { REPORT_SCHEMA } from './reports.service';
import { NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA } from '../conversation/prompt-library';
import { theDifferenceInOneSentence } from '../board/a-difference-said-once';

const at = (iso: string) => new Date(iso);
const lines: ALineCited[] = [
  { id: 'l-ruth', participantId: 'p-ruth', text: 'The Cooperative Bank account at Kabarnet branch is NOT open yet.', createdAt: at('2027-01-18T07:00:00Z') },
  { id: 'l-mercy', participantId: 'p-mercy', text: 'The Kabarnet account opened on 13 January and I have the letter.', createdAt: at('2027-01-14T08:00:00Z') },
  { id: 'l-neema', participantId: 'p-neema', text: 'I called Musa at 7 about the release orders.', createdAt: at('2027-01-21T09:00:00Z') },
  { id: 'l-musa', participantId: 'p-musa', text: 'nothing else open on my side.', createdAt: at('2027-01-17T09:00:00Z') },
];
const about: Record<string, string[]> = { 'l-ruth': ['w-bank'], 'l-mercy': ['w-bank'], 'l-neema': ['w-release'], 'l-musa': [] };
const labels: Record<string, string> = { 'p-ruth': 'Participant A', 'p-mercy': 'Participant B', 'p-neema': 'Participant C', 'p-musa': 'Participant D' };
const names: Record<string, string> = { 'Participant A': 'Ruth', 'Participant B': 'Mercy', 'Participant C': 'Neema', 'Participant D': 'Musa' };
const theRecord = {
  lines: new Map(lines.map((l) => [l.id, l])),
  labelOf: (pid: string) => labels[pid] ?? null,
  itemsAbout: (l: ALineCited) => about[l.id] ?? [],
};
const asTheLeadReadsIt = (d: any) => theDifferenceInOneSentence(d, 'People in this check-in', (l) => names[l]);

describe('each side of a difference is the lines it cites', () => {
  it('says each side as the person whose line it is, on the day of that line, whatever label the writer put on it (D-12-R29-04)', () => {
    const { divergences } = eachSideFromTheLinesItCites(
      [{
        topic: 'Whether the Kabarnet account is open.',
        about: 'w-bank',
        /* The writer's labels were the wrong way round; it is not asked for one now, and the lines say whose they are. */
        positions: [
          { participantLabel: 'Participant B', lines: ['l-ruth'], says: 'the Cooperative Bank account at Kabarnet was not open yet' },
          { participantLabel: 'Participant A', lines: ['l-mercy'], says: 'the account opened on 13 January and she has the letter' },
        ],
      }],
      theRecord,
    );
    expect(asTheLeadReadsIt(divergences[0])).toBe(
      'Ruth said on Monday 18 January 2027 that the Cooperative Bank account at Kabarnet was not open yet. Mercy said on Thursday 14 January 2027 that the account opened on 13 January and she has the letter.',
    );
  });

  it('never sets a line about one thing against a line about another (D-02-R28-08)', () => {
    const { divergences, leftOut } = eachSideFromTheLinesItCites(
      [{ topic: 'Whether Neema followed up.', about: 'w-release', positions: [{ lines: ['l-neema'], says: 'she called Musa' }, { lines: ['l-ruth'], says: 'the bank account was not open' }] }],
      theRecord,
    );
    expect(divergences).toEqual([]);
    expect(leftOut).toEqual(['Whether Neema followed up.']);
  });

  /* Was "never sets a line about one thing against a line about nothing of it": a line its words tie to no item was dropped, so George's
     "the supplier is not paid yet" never stood against Collins's "count the payment as done", and Lilian's quick read said nobody saw
     anything differently beside her judgement's gap between them (retest 33, D-17-R33-02). The record cannot pair a line about no item
     either way, so the writer's reading stands. */
  it('keeps a side whose lines the record ties to no item against a side about one, as the writer read them (D-17-R33-02)', () => {
    const collins: ALineCited = { id: 'l-collins', participantId: 'p-mercy', text: 'George says the supplier is paid now, so you can count the payment as done', createdAt: at('2027-01-22T05:24:00Z') };
    const george: ALineCited = { id: 'l-george', participantId: 'p-ruth', text: 'On the Mto Mawe pump, the invoice reached finance on Wednesday 20 January, and the supplier is not paid yet.', createdAt: at('2027-01-23T13:34:00Z') };
    const pump = { ...theRecord, lines: new Map([[collins.id, collins], [george.id, george]]), itemsAbout: (l: ALineCited) => (l.id === 'l-collins' ? ['w-payment'] : []) };
    const { divergences, leftOut } = eachSideFromTheLinesItCites(
      [{ topic: 'Whether the pump supplier is paid.', about: 'w-payment', positions: [{ lines: ['l-collins'], says: 'the supplier is paid now' }, { lines: ['l-george'], says: 'the supplier is not paid yet' }] }],
      pump,
    );
    expect(leftOut).toEqual([]);
    expect(asTheLeadReadsIt(divergences[0])).toBe(
      'Mercy said on Friday 22 January 2027 that the supplier is paid now. Ruth said on Saturday 23 January 2027 that the supplier is not paid yet.',
    );
  });

  it('keeps no side that cites nobody’s line, a line not on the record, or two people’s lines as one', () => {
    const cases = [
      [{ participantLabel: 'Participant B', view: 'Mercy said it was not open.' }, { lines: ['l-ruth'], says: 'it was not open' }],
      [{ lines: ['line-made-up'], says: 'it was open' }, { lines: ['l-ruth'], says: 'it was not open' }],
      [{ lines: ['l-ruth', 'l-mercy'], says: 'it was not open' }, { lines: ['l-mercy'], says: 'it was open' }],
    ];
    for (const positions of cases) expect(eachSideFromTheLinesItCites([{ topic: 'x', about: 'w-bank', positions }], theRecord).divergences).toEqual([]);
  });

  it('keeps a difference about no item of work, each side on its own person and day, where the record has no item to pair them by', () => {
    const none = { ...theRecord, itemsAbout: () => [] };
    const { divergences } = eachSideFromTheLinesItCites(
      [{ topic: 'What doing well means.', about: '', positions: [{ lines: ['l-neema'], says: 'doing well is calling people early' }, { lines: ['l-musa'], says: 'doing well is clearing his own list' }] }],
      none,
    );
    expect(asTheLeadReadsIt(divergences[0])).toBe(
      'Neema said on Thursday 21 January 2027 that doing well is calling people early. Musa said on Sunday 17 January 2027 that doing well is clearing his own list.',
    );
  });

  it('is what every report schema asks the writer for', () => {
    for (const s of [REPORT_SCHEMA, NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA] as any[]) {
      expect(s.input_schema.properties.divergences.items.properties.positions).toBe(EACH_SIDE_IS_ITS_LINES);
    }
  });
});

/* 29 December 2026: "Both have stated that a clear process for resolving deadlocks is needed" was served when only Ada had said it. */
describe('an agreement is two people\'s own lines', () => {
  const side = (id: string, says = 'the account is open') => ({ lines: [id], says });
  const kept = (...positions: any[]) => agreementsFromTheLinesTheyCite([{ positions, agreement: 'The Kabarnet account is open.' }], theRecord);
  it('is kept where two people each have a line behind it', () => {
    const positions = [side('l-ruth'), side('l-mercy')];
    expect(kept(...positions)).toEqual({ kept: [{ agreement: 'The Kabarnet account is open.', positions }], leftOut: [] });
  });
  it.each([
    ['one person said it', [side('l-ruth')]],
    ['one person is given twice', [side('l-ruth'), side('l-ruth')]],
    ['the other person\'s line is not on the record', [side('l-ruth'), side('l-nobody')]],
    ['two people\'s lines are given as one person\'s', [{ lines: ['l-ruth', 'l-mercy'], says: 'it is open' }]],
    ['nobody\'s lines are given', []],
  ])('is left out where %s', (_why, positions) => {
    expect(kept(...(positions as any[]))).toEqual({ kept: [], leftOut: ['The Kabarnet account is open.'] });
  });
});
