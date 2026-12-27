import { theBlockers, ALineForTheBlockers } from './the-blockers';
import { WhoIsReading } from './the-switchboards-own-sections';

/**
 * A WAIT MAKES NO PROOF CLAIM (20-day run, retest 16, D-12-R16-05; fix plan 16, V3; decided for the client).
 *
 * S3-12's Blockers said of the Chemka 4 inspection "A document backs what Peter Langat said about it.", while no line about Chemka 4 has a
 * document: inspection-checklists.txt covers Chemka 1 and Chemka 3 only. The wait's proof was any proved line of the people in it whose
 * words loosely matched the thing, whatever number it named. A wait row has no link to the item it is about, so the proof owner cannot say
 * whether this thing is proved, and the card says nothing of proof. Read as the lead and as each person in the wait.
 */
const NOW = new Date('2027-01-18T09:00:00Z');
const theWait = {
  id: 'w-chemka-4', fromParticipantId: 'p-lilian', onParticipantId: 'p-peter', onLabel: null, what: 'the inspection of Chemka 4',
  status: 'WAITING', triedSaid: null, escalatedAt: null, dueSaid: null, dueOn: null, clearedAt: null,
  createdAt: '2027-01-15T08:00:00Z', sourceCheckInId: 'ci-1',
};
const lines: ALineForTheBlockers[] = [
  { id: 'l-1', participantId: 'p-peter', text: 'I sent the inspection checklists for Chemka 1 and Chemka 3.', mark: 'proven', wordsMayBeRead: true, createdAt: '2027-01-15T09:00:00Z', checkInId: 'ci-2' },
  { id: 'l-2', participantId: 'p-lilian', text: 'I am waiting on Peter for the inspection of Chemka 4.', mark: 'stated', wordsMayBeRead: true, createdAt: '2027-01-15T08:00:00Z', checkInId: 'ci-1' },
];
const NAMES: Record<string, string> = { 'p-lilian': 'Lilian Chebet', 'p-peter': 'Peter Langat' };
const asReader = (meId: string): WhoIsReading => ({
  meId, mayReadEveryone: meId === 'p-lilian', theLeadsId: 'p-lilian',
  personMayBeRead: () => true, handoffMayBeRead: () => true, commitmentMayBeRead: () => true,
  nameOf: (p) => (p === meId ? 'You' : NAMES[p] ?? null), aColleague: () => 'A colleague',
});

describe('a wait makes no proof claim (S3-12, Chemka 4)', () => {
  for (const [who, meId] of [['Lilian, the lead', 'p-lilian'], ['Peter, who is waited on', 'p-peter']] as const) {
    it(`${who} reads the wait without "A document backs" from the Chemka 1 and 3 checklists`, () => {
      const [x] = theBlockers([theWait as any], [], lines, () => 1, asReader(meId), NOW);
      expect(x.says).toMatch(/Chemka 4/);
      expect(JSON.stringify(x)).not.toMatch(/document backs|proves it|rests on what/i);
      expect((x as any).proof).toBeUndefined();
    });
  }
});
