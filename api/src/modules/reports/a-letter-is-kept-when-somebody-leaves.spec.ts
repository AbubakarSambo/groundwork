import { labelsForParties, namesVisibleTo, withNames } from './party-labels';
import { whatEachLabelIsCalled, withoutInternalLabelsIn } from './no-internal-label-reaches-anyone';

/**
 * A LETTER IS KEPT WHEN SOMEBODY LEAVES, AND WHOEVER LEFT IS NEVER NAMED (the 21 December demo run, F2.3).
 *
 * The National Assembly check-in was set up with a helper, Abubakar, added first, then Ngozi. The report was written with both: Abubakar
 * "Participant A", Ngozi "Participant B". Abubakar left. The board named the report with the people still in it, so Ngozi became
 * "Participant A", and Hajiya Fatima read "can only be opened by Ngozi Eze B". Given everybody ever, as the report was written, Ngozi is
 * named in full, and a sentence about Abubakar is never put on her.
 */
const at = (m: number) => new Date(Date.UTC(2027, 0, 4, 9, m));
const fatima = { id: 'p-fatima', partyType: 'INITIATOR', createdAt: at(18), user: { firstName: 'Fatima', lastName: 'Bello' } };
const abubakar = { id: 'p-abubakar', partyType: 'PARTICIPANT', createdAt: at(17), leftAt: at(19), user: { firstName: 'Abubakar', lastName: 'Setup' } };
const ngozi = { id: 'p-ngozi', partyType: 'PARTICIPANT', createdAt: at(17.5), nameGiven: 'Ngozi Eze', user: { firstName: 'Ngozi', lastName: 'Eze' } };
const everyone = [fatima, abubakar, ngozi] as any[];

const STORED = 'The attached watchlist file can only be opened by Participant B. Participant A did not contribute any check-in entries. The next step is for Participant B to share a readable copy.';

describe('a letter is kept when somebody leaves', () => {
  it('the report was written with Ngozi as Participant B', () => {
    expect(labelsForParties(everyone).get('p-ngozi')).toBe('Participant B');
  });

  it('the lead reads Ngozi named in full, and nothing about Abubakar is put on her', () => {
    const read = withNames(STORED, namesVisibleTo('p-fatima', everyone, false), labelsForParties(everyone).values(), { viewerLabel: 'the initiator' });
    console.log(`HAJIYA FATIMA READS\n${read}`);
    expect(read).toContain('can only be opened by Ngozi Eze.');
    expect(read).toContain('The next step is for Ngozi Eze to share');
    expect(read).not.toMatch(/Ngozi Eze B|Ngozi Eze did not contribute|Abubakar/);
  });

  it('the net every board runs names the same person, and calls whoever left a colleague', () => {
    const called = whatEachLabelIsCalled(everyone, { viewerParticipantId: 'p-fatima', viewerIsLead: true, peersAreNamed: true } as any);
    const read = withoutInternalLabelsIn(STORED, called);
    console.log(`THROUGH THE NET\n${read}`);
    expect(read).toContain('can only be opened by Ngozi Eze.');
    expect(read).not.toMatch(/Ngozi Eze did not contribute|Abubakar|Participant/);
  });

  it('Ngozi reads her own sentence as hers, and Abubakar is not named to her either', () => {
    const read = withNames(STORED, namesVisibleTo('p-ngozi', everyone, true), labelsForParties(everyone).values(), { viewerLabel: 'Participant B' });
    expect(read).not.toMatch(/Abubakar|Ngozi Eze B/);
  });
});
