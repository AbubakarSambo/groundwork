import { boardAs, handoff, AMINA, A_RELEASED_REPORT } from './the-switchboards-sections-harness';

/**
 * MSINGI ROUNDS 6 AND 7: A PERSON THE ONE "NEEDS YOU" LIST IS ABOUT IS NOT "NOTHING HERE NEEDS YOU". Baraka's board read "Kito Dube has
 * checked in, and nothing here needs you this week." beside "You and Kito Dube need to confirm a repair date for the Nakuru cold room."
 * The row now reads the records the board's own share of Today is about, by their ids (a wait, a promise, an item with a risk, a person),
 * never by matching names in its sentences. Played here on the switchboard's own team: Amina runs it, Rukia and Baraka check in.
 */
const says = async (setup: Parameters<typeof boardAs>[0]) => {
  const b = await boardAs(setup, ...AMINA);
  return Object.fromEntries(((b.eachPerson ?? []) as any[]).map((r) => [r.participantId, String(r.says)]));
};

describe('the row reads the ids the one "needs you" list carries', () => {
  it('with nothing on the list, both rows say nothing here needs Amina', async () => {
    const rows = await says({});
    expect(rows['p-rukia']).toMatch(/nothing here needs you this week\.$/);
    expect(rows['p-baraka']).toMatch(/nothing here needs you this week\.$/);
  });

  it('Amina waiting on Rukia, a wait whose words name nobody, is about Rukia by its record: the line comes off her row and stays on Baraka\'s', async () => {
    const rows = await says({ dependencies: [handoff('d-1', 'p-amina', 'a repair date for the cold room', { onParticipantId: 'p-rukia' })] });
    expect(rows['p-rukia']).not.toMatch(/nothing here needs you/);
    expect(rows['p-baraka']).toMatch(/nothing here needs you this week\.$/);
  });

  it('a sentence that only says a first name, with no record of the person behind it, changes nothing', async () => {
    const rows = await says({ contextItems: [{ kind: 'DECISION', audience: 'EVERYONE', text: 'Decide whether Rukia tea goes on the order.' }] });
    expect(rows['p-rukia']).toMatch(/nothing here needs you this week\.$/);
  });

  /* Changed 24 December 2026 (the 21 December demo run, E): what is still open is the account's, so a line a report stored as still open is read by nobody. */
  it('a line a report stored as still open, about an item Rukia holds, is no decision and changes nobody\'s row', async () => {
    const setup = {
      kindOfWork: "an office's open items",
      items: [{ id: 'w-cold', groundId: 'g-1', name: 'Cold room repair', stage: 'Logged', ownerParticipantId: 'p-rukia', fields: {}, kind: null, sourceEntryId: null, createdAt: new Date('2026-09-02T16:00:00Z'), updatedAt: new Date('2026-09-02T16:00:00Z') }],
      report: { ...A_RELEASED_REPORT, stillOpen: [{ says: 'The cold room is still too warm, and no repair date is set.', settledBy: 'You and Rukia Mwangi need to agree a repair date.', about: 'w-cold' }] },
    };
    const b = await boardAs(setup, ...AMINA);
    const rows = Object.fromEntries(((b.eachPerson ?? []) as any[]).map((r) => [r.participantId, String(r.says)]));
    const asked = ((b.decisions ?? []) as any[]).filter((d) => /cold room/.test(d.question));
    expect(asked).toHaveLength(0);
    expect(rows['p-rukia']).toMatch(/nothing here needs you this week\.$/);
    expect(rows['p-baraka']).toMatch(/nothing here needs you this week\.$/);
  });

  it('"The team today" reads the corrected row, so Rukia\'s line there is never the one her row no longer says', async () => {
    const b = await boardAs({ dependencies: [handoff('d-1', 'p-amina', 'a repair date for the cold room', { onParticipantId: 'p-rukia' })] }, ...AMINA);
    const row = (b.eachPerson as any[]).find((r) => r.participantId === 'p-rukia');
    const today = (b.eachPersonToday as any[]).find((r) => r.participantId === 'p-rukia');
    expect(row.says).toBe('Rukia Mwangi has checked in.');
    expect(today.line).toBe('Rukia Mwangi has checked in.');
  });

  /*
   * ROUND 8 (R7-12): KITO'S CARD READ TWO SOURCES. "Kito Dube has checked in, and nothing here needs you this week." sat above the report's
   * own line about him, which ends "Kito needs to confirm the 24 November inspection outcome and the status of the Nakuru receiving screen
   * this week." Where the row carries the report's line about the person, that line says what is open, and the row says only that they
   * checked in. A person the report has no line about still reads "nothing here needs you".
   */
  it('a row carrying the report’s own line about the person says only that they checked in, so the card reads one source (R7-12)', async () => {
    const KITO_LINE = 'Rukia Mwangi gave no result on 25 November, and needs to confirm the 24 November inspection outcome this week.';
    const b = await boardAs({ report: { ...A_RELEASED_REPORT, findings: [{ participantId: 'p-rukia', text: KITO_LINE, hasGap: false }] } }, ...AMINA);
    const rukia = (b.eachPerson as any[]).find((r) => r.participantId === 'p-rukia');
    const baraka = (b.eachPerson as any[]).find((r) => r.participantId === 'p-baraka');
    expect([rukia.says, rukia.finding]).toEqual(['Rukia Mwangi has checked in.', KITO_LINE]);
    expect(baraka.says).toMatch(/nothing here needs you this week\.$/);
  });
});
