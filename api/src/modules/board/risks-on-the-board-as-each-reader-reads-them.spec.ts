import { GroundScenario } from '@prisma/client';
import { AMINA, BARAKA, JUMA, RUKIA, SETUP_ADMIN, boardAs, commitment, handoff, type Setup } from './the-switchboards-sections-harness';

/**
 * RISKS, AS EACH READER READS THEM (request 70, the switchboard's "Risks"; Halden round 3, group 11).
 *
 * Changed 1 December 2026 (group 11, rule 3: one risk store). The switchboard's "Risks" were built here from waits and commitments by a
 * fixed rule: a handoff nobody could move on, a commitment with no time, one said three times, a target nobody owned. Every reader now reads
 * the one store the risk writer keeps on the items (WorkItem.fields._risk). The waits stay under Blockers and who waits on whom, and the
 * commitments under the work plan; they are not risks. The old first case ("Amina ... reads all of them") was already failing before group 11
 * on its own wording ("session 1" against "check-in 1"); that build is gone, so the case now checks what she reads from the store.
 *
 * Changed 2 December 2026 (review of groups 8 and 11). A person in the check-in reads only the sentence written for the team
 * (`says.toTheTeam`), and the cost only where the item's own details hold it (`costShared`); a risk kept with one sentence is now the lead's
 * alone. The fixtures carry both sentences and `costShared`; every sentence any reader is expected to read is unchanged. The case where a
 * colleague is the one to act, and people do not see each other, is back: Baraka never reads Rukia's name.
 *
 * Changed 6 December 2026 (round 8, group E, R7-9). Code no longer adds "It would cost ₦450,000." after the model's sentences: that line
 * said a value at stake as a cost and a bare figure with no currency ("It would cost 2,300,000"). The model writes the money into its
 * own sentences, so the one place the figure is said is the sentence a reader reads. `costShared` is gone with it.
 */
const risk = (key: string, says: string, actBy: string, extra: Record<string, any> = {}) => ({
  key, says: { toTheLead: says, toTheTeam: says }, actBy, cost: null, restsOn: null, restsOnShared: true, actsParticipantId: null, writtenOn: '2026-10-01T03:00:00Z', writtenWith: 'test', ...extra,
});
const ITEMS = [
  { id: 'i-terms', groundId: 'g-1', kind: 'task', name: 'Credit terms for Westgate', stage: 'In progress', ownerParticipantId: 'p-rukia', fields: {
    _risk: risk('k1', 'The credit terms for Westgate are due back from Finance on 9 October, and the Westgate order cannot go out without them.', '2026-10-06', {
      cost: { minor: 45000000, currency: 'NGN', per: 'once' }, restsOn: { toTheLead: 'Your own rule is that no order goes out before its credit terms are signed.', toTheTeam: 'The lead\'s own rule is that no order goes out before its credit terms are signed.' }, restsOnShared: false, actsParticipantId: 'p-rukia',
    }),
  } },
  { id: 'i-keys', groundId: 'g-1', kind: 'task', name: 'Kisumu depot keys', stage: 'Waiting on someone else', ownerParticipantId: 'p-baraka', fields: {
    _risk: risk('k2', 'The Kisumu depot opens on 5 October, and its keys have not been handed over.', '2026-10-02', { restsOn: { toTheLead: 'The team agreed that a depot is never opened without its keys counted.', toTheTeam: 'The team agreed that a depot is never opened without its keys counted.' }, restsOnShared: true }),
  } },
];
/* The old record is still there: its waits and commitments are no longer risks. */
const RECORD: Setup = {
  items: ITEMS,
  commitments: [commitment('k-1', 'p-rukia', 'I will send the Westgate quote.')],
  dependencies: [handoff('d-1', 'p-rukia', 'the credit terms', { onLabel: 'Finance', dueSaid: 'by Friday' })],
};
const says = (b: any) => (b.risks ?? []).map((r: any) => r.says);

describe('Risks, as each person reads them, from the one store', () => {
  it('Amina, who runs it, reads all of them, in full sentences, each with the facts behind it, and no wait or commitment among them', async () => {
    const b = await boardAs(RECORD, ...AMINA);
    expect(b.risks).toEqual([
      {
        id: 'risk-i-keys',
        says: 'The Kisumu depot opens on 5 October, and its keys have not been handed over.',
        because: 'Today, Friday 2 October, is the latest useful day to act. The team agreed that a depot is never opened without its keys counted. It is yours to act on.',
      },
      {
        id: 'risk-i-terms',
        says: 'The credit terms for Westgate are due back from Finance on 9 October, and the Westgate order cannot go out without them.',
        because: 'The latest useful day to act is Tuesday 6 October. Your own rule is that no order goes out before its credit terms are signed. Rukia is the one to act on it.',
      },
    ]);
    expect(JSON.stringify(b.risks)).not.toMatch(/Westgate quote|waiting on/);
  });

  it('Rukia reads only the risk on her own item, as hers, without the lead\'s rule', async () => {
    const b = await boardAs(RECORD, ...RUKIA);
    expect(b.risks).toEqual([{
      id: 'risk-i-terms',
      says: 'The credit terms for Westgate are due back from Finance on 9 October, and the Westgate order cannot go out without them.',
      because: 'The latest useful day to act is Tuesday 6 October. It is yours to act on.',
    }]);
  });

  it('Baraka reads only his, with the shared rule, and Amina named as the one to act', async () => {
    const b = await boardAs({ ...RECORD, peersVisibleToEachOther: false }, ...BARAKA);
    expect(b.risks).toEqual([{
      id: 'risk-i-keys',
      says: 'The Kisumu depot opens on 5 October, and its keys have not been handed over.',
      because: 'Today, Friday 2 October, is the latest useful day to act. The team agreed that a depot is never opened without its keys counted. Amina is the one to act on it.',
    }]);
    expect(JSON.stringify(b.risks)).not.toMatch(/Rukia|Westgate/);
  });

  /* 31 December 2026: a letter waiting on the head's office was said to be the assistant's to act on, who had only passed it on. */
  it('an item that waits on somebody is theirs to act on, never whoever reported it, and one nobody is named on has no owner yet', async () => {
    const letter = (more: Record<string, any>) => ({ id: 'i-letter', groundId: 'g-1', kind: 'office item', name: 'The ministry\'s letter', stage: 'Waiting on someone else', ownerParticipantId: 'p-rukia', fields: {
      _risk: risk('k4', 'The ministry wants a reply by 9 October.', '2026-10-06', { actsParticipantId: 'p-rukia', ...more.risk }), ...more.fields,
    } });
    const because = async (more: Record<string, any>, over: Record<string, any> = {}, who: any = AMINA) => (await boardAs({ ...RECORD, items: [letter(more)], ...over } as any, ...(who as typeof AMINA))).risks[0].because;
    expect(await because({ fields: { 'Waiting on': 'the head\'s office' } })).toBe('The latest useful day to act is Tuesday 6 October. The head\'s office is the one to act on it.');
    expect(await because({ fields: { 'Waiting on': 'the head\'s office' } }, { peersVisibleToEachOther: false }, RUKIA)).toBe('The latest useful day to act is Tuesday 6 October. Someone else is the one to act on it.');
    expect(await because({ risk: { actsParticipantId: null, actsLabel: '' }, fields: {} })).toBe('The latest useful day to act is Tuesday 6 October. It has no owner yet.');
  });

  it('where people do not see each other and a colleague is the one to act, Baraka reads no colleague\'s name, only that somebody else will act', async () => {
    const stock = { id: 'i-stock', groundId: 'g-1', kind: 'task', name: 'Kisumu depot stock count', stage: 'In progress', ownerParticipantId: 'p-baraka', fields: {
      _risk: risk('k3', 'The Kisumu depot stock count is due on 7 October, and the depot cannot open without it.', '2026-10-05', { actsParticipantId: 'p-rukia' }),
    } };
    const hidden = await boardAs({ ...RECORD, items: [stock], peersVisibleToEachOther: false }, ...BARAKA);
    expect(hidden.risks).toEqual([{
      id: 'risk-i-stock',
      says: 'The Kisumu depot stock count is due on 7 October, and the depot cannot open without it.',
      because: 'The latest useful day to act is Monday 5 October. Someone else on the check-in is the one to act on it.',
    }]);
    expect(JSON.stringify(hidden.risks)).not.toContain('Rukia');
    /* Where people see each other, she is named. */
    const open = await boardAs({ ...RECORD, items: [stock], peersVisibleToEachOther: true }, ...BARAKA);
    expect(open.risks[0].because).toBe('The latest useful day to act is Monday 5 October. Rukia is the one to act on it.');
  });

  it('an admin who only reads an ordinary check-in reads what the lead reads', async () => {
    expect(says(await boardAs(RECORD, ...JUMA))).toHaveLength(2);
  });

  it('an admin with no access to an evaluation check-in reads no board at all, and the admin who set it up reads the risks', async () => {
    const evaluation: Setup = { ...RECORD, scenario: GroundScenario.PIP, createdByUserId: 'u-setup' };
    const asJuma = await boardAs(evaluation, ...JUMA).then((b) => b, (e) => e);
    expect(asJuma.risks).toBeUndefined();
    expect(says(await boardAs(evaluation, ...SETUP_ADMIN))).toHaveLength(2);
  });

  it('is left out, rather than served empty, when no risk is kept, whatever waits and commitments are open', async () => {
    expect((await boardAs({}, ...AMINA)).risks).toBeUndefined();
    expect((await boardAs({ ...RECORD, items: [] }, ...AMINA)).risks).toBeUndefined();
  });

  it('no sentence rates or labels a person', async () => {
    const all = JSON.stringify((await boardAs(RECORD, ...AMINA)).risks);
    expect(all).not.toMatch(/at risk|unreliable|poor|weak|score|rating|verdict|slow/i);
  });
});
