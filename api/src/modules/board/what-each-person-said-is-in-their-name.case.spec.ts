import { GroundScenario, PartyType } from '@prisma/client';
import { boardAs, person, answered } from './the-switchboards-sections-harness';
import { oneLineInTheirName, saidWithoutTheirWords, eachLineInTheirName } from './what-each-person-said-is-in-their-name';

/**
 * "WHO OWNS WHAT", AS EACH PERSON READS IT (review of 1 October 2026, runs re-d and run-21).
 *
 * board.whoOwnsWhat[0].items[3].text was Kwame's own words served as if the page said them: "I'm aiming
 * to have all the documents submitted by Friday." Each line is now said as the person's, and only words
 * they typed go inside quotation marks:
 *  - typed word for word (saidWordForWord): their line, quoted;
 *  - any other line: the record's own words as they stand now, said plainly with no marks.
 * Changed on 25 December (D-20-R25-01): a tidied line used to be served as the sentences of theirs it came from, picked out of
 * everything they had typed in the check-in, so a corrected line still quoted the words the correction replaced. Whether a line
 * is quoted is now the one owner's (mayBeQuoted, their-words-as-said), and its words are the line's own.
 * Every record line and every typed sentence below is word for word from re-d (sales) or run-21.
 */
const BISI = person('p-bisi', 'u-bisi', 'Bisi', 'Adeyemi', PartyType.INITIATOR);
const KWAME = person('p-kwame', 'u-kwame', 'Kwame', 'Mensah');
const FEMI = person('p-femi', 'u-femi', 'Femi', 'Okonkwo');
const people = [BISI, KWAME, FEMI];

const line = (id: string, participantId: string, type: string, text: string, saidWordForWord = false) => ({
  id, participantId, type, text, saidWordForWord, checkInId: `c1-${participantId}`, createdAt: new Date('2026-09-02T16:00:00Z'),
  recallBased: true, backedBy: null, verifiability: null, sourceDocumentId: null, confirmedBy: null,
});
const lines = [
  /* Found whole in what Kwame typed. */
  line('l1', 'p-kwame', 'COMMITMENT', "I'm aiming to have all the documents submitted by Friday.", true),
  /* The record reader's tidied version of his sentence (re-d, sales). */
  line('l2', 'p-kwame', 'PROGRESS', "I've had follow-up conversations with all 22 of my applications."),
  /* Drawn from nothing he typed. */
  line('l3', 'p-kwame', 'INTENT', 'Chasing the credit team every day is the plan.'),
  /* A piece of what Femi typed: what success is. */
  line('l4', 'p-femi', 'SUCCESS_DEFINITION', 'to disburse N120m', true),
];
const turns = [
  { checkInId: 'c1-p-kwame', content: "I'll follow up with all the customers this week to get everything. I'm aiming to have all the documents submitted by Friday." },
  { checkInId: 'c1-p-kwame', content: "I've also had follow-up conversations with all 22 of my applications." },
  { checkInId: 'c1-p-femi', content: 'I am working to achieve 12 approved facilities this quarter. And I want to disburse N120m.' },
];
const setup = { people, initiatorId: 'u-bisi', lines, turns, checkIns: [answered('p-kwame', 1), answered('p-femi', 1)] };

async function whoOwnsWhatAs(userId: string, role = 'MEMBER', more: Record<string, any> = {}): Promise<Record<string, string[]>> {
  const b = await boardAs({ ...setup, ...more }, userId, role);
  return Object.fromEntries((b.whoOwnsWhat ?? []).filter((r: any) => r.items?.length).map((r: any) => [r.name, r.items.map((i: any) => i.text)]));
}

const KWAME_TO_OTHERS = [
  'Kwame Mensah said, "I\'m aiming to have all the documents submitted by Friday."',
  "I've had follow-up conversations with all 22 of my applications.",
  'Chasing the credit team every day is the plan.',
];

describe('who owns what: only words a person said go inside quotation marks', () => {
  it('Bisi, the lead, reads each line by name, quoted only where the words are theirs', async () => {
    expect(await whoOwnsWhatAs('u-bisi')).toEqual({
      'Kwame Mensah': KWAME_TO_OTHERS,
      'Femi Okonkwo': ['Femi Okonkwo said success would be "to disburse N120m".'],
    });
  });

  it('Kwame reads his own words as "You said", and the record\'s words plainly where they are not word for word', async () => {
    const seen = await whoOwnsWhatAs('u-kwame');
    expect(seen['You']).toEqual([
      'You said, "I\'m aiming to have all the documents submitted by Friday."',
      "I've had follow-up conversations with all 22 of my applications.",
      'Chasing the credit team every day is the plan.',
    ]);
  });

  /* Request 105 (the prototype's B5, "Only yours"): a person who checks in is served only their own row. Before,
     Femi read Kwame's lines the same way the lead does. */
  it('Femi, a colleague, is served only his own row, and none of Kwame\'s lines', async () => {
    const seen = await whoOwnsWhatAs('u-femi');
    expect(seen['Kwame Mensah']).toBeUndefined();
    expect(JSON.stringify(seen)).not.toMatch(/22 of my applications|documents submitted/);
  });

  /* Changed (round 8): Hafsah's decision of 22 November 2026 (d93923d06). An admin outside the check-in reads what kind of thing Kwame
     said, in Groundwork's words, and none of his words. This used to pin that the admin read his lines as the lead does. */
  it('an admin outside the check-in reads what kind of thing he said, in Groundwork\'s words', async () => {
    const seen = (await whoOwnsWhatAs('u-admin', 'ADMIN'))['Kwame Mensah'];
    expect(seen.length).toBeGreaterThan(0);
    for (const t of seen) expect(t).toMatch(/^Kwame Mensah has (?:made a commitment|said what|reported progress)/);
    expect(JSON.stringify(seen)).not.toMatch(/documents submitted|22 of my applications/);
  });

  it('no reader is served a line in quotation marks that he did not type word for word', async () => {
    for (const [u, role] of [['u-bisi', 'MEMBER'], ['u-kwame', 'MEMBER'], ['u-femi', 'MEMBER'], ['u-admin', 'ADMIN']] as const) {
      const all = Object.values(await whoOwnsWhatAs(u, role)).flat();
      expect(all.length).toBeGreaterThan(0);
      for (const t of all) expect(t).not.toMatch(/"(?:I.ve (?:also )?had follow-up|Chasing the credit team)/);
    }
  });

  /* D-20-R25-01 (20-day run, day 20): Neema said the Kilifi count was finished "yesterday afternoon", then corrected herself in the same
     check-in, and the record's line was replaced by the corrected one. The board quoted the first words under the corrected line. */
  it('a line corrected in the same check-in reads as its current words, never the words the correction replaced', async () => {
    const NEEMA = person('p-neema', 'u-neema', 'Neema', 'Achieng');
    const ZURI = person('p-zuri', 'u-zuri', 'Zuri', 'Mwangi', PartyType.INITIATOR);
    const corrected = { ...line('n2', 'p-neema', 'PROGRESS', 'The Kilifi branch stock count is done, finished on Thursday morning, 21 January, with the branch manager, and the count sheets are signed.'), checkInId: 'c1-p-neema' };
    const neema = {
      people: [ZURI, NEEMA], initiatorId: 'u-zuri', lines: [corrected], checkIns: [answered('p-neema', 1)],
      turns: [
        { checkInId: 'c1-p-neema', content: "Hi. Kilifi count is done, we finished it yesterday afternoon with the branch manager, count sheets are signed. I'll send photos of the sheets tonight." },
        { checkInId: 'c1-p-neema', content: "Yes I'll send both. Oh and sorry, I got the day wrong: we finished Kilifi this morning, Thursday, not yesterday." },
      ],
    };
    for (const [u, row] of [['u-zuri', 'Neema Achieng'], ['u-neema', 'You']] as const) {
      const b = await boardAs(neema, u, 'MEMBER');
      const said = (b.whoOwnsWhat ?? []).find((r: any) => r.name === row)?.items?.map((i: any) => i.text);
      expect(said).toEqual(['The Kilifi branch stock count is done, finished on Thursday morning, 21 January, with the branch manager, and the count sheets are signed.']);
      expect(JSON.stringify(b.whoOwnsWhat)).not.toContain('yesterday afternoon');
    }
  });

  it('Kwame, the person an evaluation check-in is about, is served no colleague\'s words here', async () => {
    const b = await boardAs({ ...setup, scenario: GroundScenario.PIP }, 'u-kwame', 'MEMBER');
    expect(b.whoOwnsWhat).toBeUndefined();
    expect(JSON.stringify(b)).not.toContain('disburse N120m');
  });
});

describe('how a line may be said', () => {
  it('a line with marks of its own (run-21, realign): quoted only when typed word for word, their marks made single', () => {
    const text = 'The CEO said it was the thing that would "move the needle" this year.';
    const [row] = eachLineInTheirName([{ participantId: 'p-marco', name: 'Marco Bianchi', items: [
      { id: 'm1', type: 'SUCCESS_DEFINITION', text, saidAs: 'their-words' },
      { id: 'm2', type: 'SUCCESS_DEFINITION', text, saidAs: 'the-records-words' },
    ] }], null);
    expect(row.items!.map((i: any) => i.text)).toEqual(['Marco Bianchi said, "The CEO said it was the thing that would \'move the needle\' this year."', text]);
    expect(row.items![0]).not.toHaveProperty('saidAs');
  });
  it('leaves the words inside the marks exactly as they were said', () => {
    expect(oneLineInTheirName('All files are complete.', 'Ngozi Eze', 'PROGRESS')).toBe('Ngozi Eze said, "All files are complete."');
  });
  it('a line drawn from nothing they typed says what kind of thing it was, with none of their words', () => {
    expect(saidWithoutTheirWords('Kwame Mensah', 'COMMITMENT')).toBe('Kwame Mensah has made a commitment here.');
    expect(saidWithoutTheirWords('You', 'PROGRESS')).toBe('You have reported progress.');
    expect(saidWithoutTheirWords('Kwame Mensah', null)).toBe('Kwame Mensah has said what they own here.');
  });
});
