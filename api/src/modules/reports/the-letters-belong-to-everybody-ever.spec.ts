import { everybodyTheLettersBelongTo, labelsForParties, namesVisibleTo, withNames } from './party-labels';
import { whatEachLabelIsCalled, withoutInternalLabelsIn } from './no-internal-label-reaches-anyone';
import { whoTheEndingIsAbout } from '../resolution/who-the-ending-is-about';

/**
 * WHO THE LETTERS BELONG TO HAS ONE OWNER (the 21 December demo run, F2.3, "Ngozi Eze B").
 *
 * A report is written with everybody ever on the check-in. Every read that hands out letters or swaps them for names loads its people
 * with everybodyTheLettersBelongTo, so the letters cannot shift when somebody leaves, and whoever left is never named.
 */
const at = (m: number) => new Date(Date.UTC(2027, 0, 4, 9, m));
const fatima = { id: 'p-fatima', userId: 'u-f', partyType: 'INITIATOR', createdAt: at(18), leftAt: null, user: { firstName: 'Fatima', lastName: 'Bello' } };
const abubakar = { id: 'p-abubakar', userId: 'u-a', partyType: 'PARTICIPANT', createdAt: at(17), leftAt: at(19), user: { firstName: 'Abubakar', lastName: 'Setup' } };
const ngozi = { id: 'p-ngozi', userId: 'u-n', partyType: 'PARTICIPANT', createdAt: at(17.5), leftAt: null, user: { firstName: 'Ngozi', lastName: 'Eze' } };
const everyone = [fatima, abubakar, ngozi] as any[];
const STORED = 'The watchlist file can only be opened by Participant B. Participant A did not add any check-in entries.';

describe('who the letters belong to', () => {
  it('the one load is everybody ever on the check-in: no filter on who left, and when they left is read', () => {
    const load = everybodyTheLettersBelongTo({ roleAsDescribed: true });
    expect(load).not.toHaveProperty('where');
    expect(load.select).toMatchObject({ id: true, partyType: true, createdAt: true, leftAt: true, roleAsDescribed: true });
    expect(load.orderBy).toEqual({ createdAt: 'asc' });
  });

  it('every reader reads Ngozi named in full, and nothing about Abubakar is put on her', () => {
    const lead = withNames(STORED, namesVisibleTo('p-fatima', everyone, false), labelsForParties(everyone).values(), { viewerLabel: 'the initiator' });
    const net = withoutInternalLabelsIn(STORED, whatEachLabelIsCalled(everyone, { viewerParticipantId: 'p-fatima', viewerIsLead: true, peersAreNamed: true } as any));
    const herself = withNames(STORED, namesVisibleTo('p-ngozi', everyone, true), labelsForParties(everyone).values(), { viewerLabel: 'Participant B' });
    console.log(`HAJIYA FATIMA READS\n${lead}\nTHROUGH THE NET\n${net}\nNGOZI READS\n${herself}`);
    for (const read of [lead, net]) {
      expect(read).toContain('can only be opened by Ngozi Eze.');
      expect(read).not.toMatch(/Ngozi Eze B|Ngozi Eze did not add|Abubakar/);
    }
    expect(herself).not.toMatch(/Ngozi Eze B|Ngozi Eze did not add|Abubakar/);
  });

  it('the ending about one person is about Ngozi, never about whoever left', () => {
    const names = namesVisibleTo('p-fatima', everyone, true);
    expect(whoTheEndingIsAbout(everyone, names, 'p-fatima')).toEqual({ name: 'Ngozi' });
  });
});
