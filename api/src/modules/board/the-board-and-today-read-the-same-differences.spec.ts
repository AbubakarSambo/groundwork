import { boardAs, answered, A_RELEASED_REPORT, AMINA, PEOPLE } from './the-switchboards-sections-harness';
import { whereWhatPeopleSaidDiffers } from '../reports/what-today-reads-from-the-record';
import { labelsForParties } from '../reports/party-labels';

/**
 * THE BOARD'S DIFFERENCES AND TODAY'S DIFFERENCE CARDS ARE ONE LIST (20-day run, retest 15, D-12-R15-03; fix plan 15, U5).
 *
 * S3-12, the Chemka kiosk handover. Lilian's board said "Nobody sees anything differently. The written report finds no disagreement.",
 * while Today asked her to confirm 4 or 8 attendants and Joseph Kiprono or Samuel Bett, and the judgement named both. All three read the
 * stored report's differences, which the report's one writer keeps from each person's current words (a replaced line is not read, fix
 * plan 14, T5); the judgement is given the same list when the report is written. Read again on a copy of the bed after its data step, the
 * board gives both differences for Lilian, so the "None" was read from the report as it stood before the step wrote it again. This holds
 * the three to one list: the same report gives the same two differences on the board's tile, its Differences section, and Today.
 */
const L = labelsForParties(PEOPLE as any);
const [A, B] = [L.get('p-rukia')!, L.get('p-baraka')!];
const ATTENDANTS = {
  topic: `${A} said 8 attendants finished training on Friday 8 January, and ${B} said 4 attendants finish on Saturday 23 January.`,
  atStake: 'If this holds, handover on Monday 25 January could stall over whether 4 or 8 attendants are needed.',
  evidence: [],
  positions: [
    { view: `${A} said 8 attendants finished training on Friday 8 January.`, participantLabel: A },
    { view: `${B} said 4 attendants finish banking training on Saturday 23 January.`, participantLabel: B },
  ],
  settledBy: 'Confirm whether 4 or 8 attendants finish the training.',
};
const SECRETARY = {
  topic: `${A} sent checklists signed by Joseph Kiprono as secretary, and ${B} sent minutes signed by Samuel Bett as secretary.`,
  atStake: 'The handover papers name two different secretaries.',
  evidence: [],
  positions: [
    { view: `${A} sent checklists signed by Joseph Kiprono as secretary.`, participantLabel: A },
    { view: `${B} sent minutes signed by Samuel Bett as secretary.`, participantLabel: B },
  ],
  settledBy: 'Confirm whether Joseph Kiprono or Samuel Bett is the committee secretary.',
};
const REPORT = {
  ...A_RELEASED_REPORT,
  releasedAt: null,
  agreements: ['Both said none of the four Chemka water kiosks has been handed over yet.'],
  divergences: [ATTENDANTS, SECRETARY],
};

describe('the board and Today read the same differences (S3-12, D-12-R15-03)', () => {
  it('Lilian\'s board counts both and lists both under Differences', async () => {
    const b = await boardAs({ checkIns: [answered('p-rukia', 1), answered('p-baraka', 1)], report: REPORT } as any, ...AMINA);
    const tile = (b.quickRead ?? []).find((t: any) => t.label === 'Differences');
    expect(tile).toEqual(expect.objectContaining({ value: '2', sub: 'None of them has been settled yet.' }));
    expect(tile.sub).not.toMatch(/Nobody sees anything differently|finds no disagreement/);
    const topics = (b.divergence?.items ?? []).map((d: any) => d.topic).join(' | ');
    expect(topics).toContain('Rukia Mwangi said 8 attendants finished training on Friday 8 January, and Baraka Otieno said 4 attendants finish on Saturday 23 January.');
    expect(topics).toContain('Rukia Mwangi sent checklists signed by Joseph Kiprono as secretary, and Baraka Otieno sent minutes signed by Samuel Bett as secretary.');
  });

  /*
   * Retest 18 (D-12-R18-01, D-08-R18-01): the second difference on the bed was stored with an empty topic and three people's sides. The
   * quick read counted the session report's own selection (topics only) and said "People see one thing differently", while Where this
   * is heading counted the board's list and said 2. The tile counts the list served on the same page.
   */
  it('a difference stored without a topic is counted by the tile, the same as by Where this is heading', async () => {
    const withNoTopic = { ...REPORT, divergences: [ATTENDANTS, { ...SECRETARY, topic: '' }] };
    const b = await boardAs({ checkIns: [answered('p-rukia', 1), answered('p-baraka', 1)], report: withNoTopic } as any, ...AMINA);
    const tile = (b.quickRead ?? []).find((t: any) => t.label === 'Differences');
    expect(b.divergence?.items).toHaveLength(2);
    expect(tile).toEqual(expect.objectContaining({ value: '2', sub: 'None of them has been settled yet.' }));
    const heading = JSON.stringify(b.whereThisIsHeading ?? {});
    if (/said different things about/.test(heading)) expect(heading).toContain('said different things about 2 things');
  });

  it('and Today gives her the same two, from the same report', async () => {
    const prisma = { report: { findUnique: jest.fn(async () => ({ divergences: REPORT.divergences })) } };
    const cards = await whereWhatPeopleSaidDiffers(prisma, 'g-1', PEOPLE, PEOPLE[0], null);
    expect(cards).toHaveLength(2);
    const said = cards.map((c: any) => c.decide).join(' | ');
    expect(said).toMatch(/8 attendants/);
    expect(said).toMatch(/Joseph Kiprono/);
  });
});
