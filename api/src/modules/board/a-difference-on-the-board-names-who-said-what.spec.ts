import { boardAs, AMINA, RUKIA, PEOPLE, A_RELEASED_REPORT } from './the-switchboards-sections-harness';
import { labelsForParties } from '../reports/party-labels';
import { BoardService } from './board.service';

/**
 * A DIFFERENCE ON THE BOARD NAMES WHO SAID WHAT, FROM THE SIDES AS STORED (second review of round 8, H's real-model run).
 *
 * The report is read through its own door, which puts in the names this reader may read. The difference row then looked each side's
 * label up again in the label map, found nothing because the label was already a name, and fell back to "People in this check-in
 * said different things." even for the lead, who may read every name. One swap now, not two. Played with the sides in the shape the
 * report writer stores them: a whole sentence, past tense, with the speaker's label.
 */
const L = labelsForParties(PEOPLE as any);
const REPORT = {
  ...A_RELEASED_REPORT,
  divergences: [{
    topic: 'Whether the Kisumu stock count is done',
    positions: [
      { participantLabel: L.get('p-rukia')!, view: `${L.get('p-rukia')} reported that the stock count for Kisumu had been completed and entered into Ledgerline on Saturday.` },
      { participantLabel: L.get('p-baraka')!, view: `${L.get('p-baraka')} reported still waiting for the Kisumu count file.` },
    ],
    settledBy: 'Recount Kisumu and say which figure stands.',
  }],
};
const theRow = async (setup: any, reader: readonly [string, string]) =>
  ((await boardAs(setup, ...reader)).decisions ?? []).find((d: any) => d.source === 'divergence');

describe('a difference on the board, as each reader reads it', () => {
  it('Amina, who runs it and may read every name, reads who said what, then what would settle it', async () => {
    const d = await theRow({ report: REPORT }, AMINA);
    expect(d.question).toBe('Rukia Mwangi reported that the stock count for Kisumu had been completed and entered into Ledgerline on Saturday. Baraka Otieno reported still waiting for the Kisumu count file. To settle it, recount Kisumu and say which figure stands.');
    expect(d.question).not.toMatch(/People in this check-in|Participant [A-Z]/);
  });

  it('the place each difference had in the stored report is the board\'s own: no reader is served it', async () => {
    const b = await boardAs({ report: REPORT }, ...AMINA);
    expect(JSON.stringify(b)).not.toContain('thePlaceAsStoredForTheBoard');
  });

  it('a reader who may not read Baraka reads the plain form, with none of his words', () => {
    /* The sides as stored, with labels; this reader may read Rukia's name and not Baraka's. */
    const names = new Map([[L.get('p-rukia')!, 'Rukia Mwangi']]);
    const nameOf = (label: string) => names.get(label);
    const [d] = (BoardService.prototype as any).deriveDecisions.call({}, [{
      topic: 'Whether the Kisumu stock count is done',
      positions: [
        { participantLabel: L.get('p-rukia')!, view: `${L.get('p-rukia')} reported that the stock count for Kisumu had been completed and entered into Ledgerline on Saturday.` },
        { participantLabel: L.get('p-baraka')!, view: `${L.get('p-baraka')} reported still waiting for the Kisumu count file.` },
      ],
      settledBy: 'Recount Kisumu and say which figure stands.',
    }], [], () => null, [], nameOf);
    expect(d.question).toBe('People in this check-in said different things about whether the Kisumu stock count is done. To settle it, recount Kisumu and say which figure stands.');
    expect(d.question).not.toMatch(/Baraka|count file|Participant/);
  });
});
