import { boardAs, AMINA, RUKIA, BARAKA } from './the-switchboards-sections-harness';
import { theTargetLines } from '../engagement/the-direct-morning';

/**
 * WHAT PEOPLE SAID THEY HAD DONE IS SERVED BY THE SAME RULE AS THEIR SHARE (cycle 6). The lead reads everybody's, and the line she is
 * told says whose words are whose and that none of it is counted until it is shown. A person reads their own and nobody else's, and a person's own private
 * aim and the number said against it stay with them and the lead.
 */
const row = (id: string, name: string, n: number, owner: string | null) => ({
  id, groundId: 'g-1', name, target: n, count: 0, prevCount: 0, ownerParticipantId: owner, setByParticipantId: owner,
  direction: null, isADecisionAboutAPerson: false, sortOrder: owner ? 1 : 0, addedAtSession: null, assumes: [], suggestedCount: null, suggestedSaid: null,
});
const TEAM = row('o-team', 'solar lanterns sold a week', 30, null);
const RUKIAS_OWN = row('o-rukia', 'I am aiming for 35 lanterns a week', 35, 'p-rukia');
/* What each said is the account's, their latest line on the work the target counts (fix round 27, AA: D-03-R27-01). */
const line = (id: string, pid: string, text: string) => ({ id, participantId: pid, text, type: 'PROGRESS', createdAt: new Date('2026-09-28T09:00:00Z'), checkInId: `c-${pid}`, aboutParticipantId: null, standing: null });
const LINES = [line('l-r', 'p-rukia', 'I sold 25 lanterns last week.'), line('l-b', 'p-baraka', 'I sold 27 lanterns last week.'), line('l-r2', 'p-rukia', 'My own 35 is at 25 lanterns.')];
const item = (id: string, owner: string, from: string, target: string) => ({ id, groundId: 'g-1', kind: 'task', name: `lanterns ${id}`, stage: 'Started', ownerParticipantId: owner, sourceEntryId: from, createdAt: new Date('2026-09-28T09:05:00Z'), fields: { _aim: { objectiveId: target } } });
const ITEMS = [item('i-r', 'p-rukia', 'l-r', 'o-team'), item('i-b', 'p-baraka', 'l-b', 'o-team'), item('i-r2', 'p-rukia', 'l-r2', 'o-rukia')];

const served = async (who: readonly [string, string]) => (await boardAs({ objectives: [TEAM, RUKIAS_OWN], items: ITEMS, lines: LINES, recordLines: LINES }, who[0], who[1])).objectives as any[];

describe('what people said they had done, as each reader reads the board', () => {
  it('the lead reads each person\'s number, and the target line says what was said and that none of it is proven', async () => {
    const objs = await served(AMINA);
    const said = objs.flatMap((o) => o.saidBy).map((x: any) => `${x.name}:${x.said}`);
    expect(said).toEqual(expect.arrayContaining(['Rukia Mwangi:I sold 25 lanterns last week.', 'Baraka Otieno:I sold 27 lanterns last week.']));
    const t = theTargetLines({ objectives: objs.map((o: any) => ({ ...o, fromTheDeals: o.ownerParticipantId ? null : { counts: 'units', sold: 0, proven: 0, shown: 0, says: '' } })), workRecords: [] }, new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi');
    expect(t.lines[0].text).toBe('The team’s goal is “The team is aiming for 30 solar lanterns sold a week”. Rukia Mwangi said on Monday 28 September, I sold 25 lanterns last week. It is not counted until it is shown. Baraka Otieno said on Monday 28 September, I sold 27 lanterns last week. It is not counted until it is shown.');
  });
  it('a person reads only their own number, never a colleague\'s', async () => {
    const baraka = await served(BARAKA);
    expect(JSON.stringify(baraka.flatMap((o) => o.saidBy))).toMatch(/Baraka/);
    expect(JSON.stringify(baraka)).not.toMatch(/Rukia|35 lanterns/);
    const t = theTargetLines({ objectives: baraka.map((o: any) => ({ ...o, fromTheDeals: { counts: 'units', sold: 0, proven: 0, shown: 0, says: '' } })), workRecords: [] }, new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi');
    expect(t.lines[0].text).toBe('The team’s goal is “The team is aiming for 30 solar lanterns sold a week”. You said on Monday 28 September, I sold 27 lanterns last week. It is not counted until it is shown.');
  });
  it('Rukia\'s private aim and what she said against it reach nobody but her and the lead', async () => {
    expect(JSON.stringify(await served(BARAKA))).not.toMatch(/Rukia/);
    expect(JSON.stringify(await served(RUKIA))).toMatch(/35 lanterns/);
    expect(JSON.stringify(await served(RUKIA))).toMatch(/My own 35 is at 25 lanterns/);
    expect(JSON.stringify(await served(BARAKA))).not.toMatch(/My own 35/);
  });
});
