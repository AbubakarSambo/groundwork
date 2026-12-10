import { writeTheRisks, theRisksAsThisReaderReadsThem, theRiskKeptOn, THE_RISK_WRITER_PROMPT, THE_RISK_WRITER_SCHEMA, THE_TEAM_SENTENCE_PROMPT, THE_TEAM_SENTENCE_SCHEMA } from './the-risk-writer';

/**
 * A RISK IS WRITTEN TO THE LEAD AND TO THE TEAM, BY THE MODEL, AND NO CODE REWRITES EITHER (Msingi round 2; "if you asks").
 *
 * Each reader once read the same sentence with "the lead" swapped by code for "you" or the lead's name. The model wrote "if the lead asks
 * Sokoware in writing by 30 November", and Baraka read "if you asks Sokoware". Now the model writes the risk twice: to the lead as "you",
 * and for the team about "the lead". Baraka reads his own sentence, and Tobi, whose item it is on, reads the team's, word for word as written.
 *
 * Changed 6 December 2026 (Msingi round 8, review of group E, privacy). The team's sentence pinned here carried Sokoware's prices and
 * notice day, which came from an email kept for Baraka: the team's sentence was written in the same call as his. It is now written in a
 * second call from what everybody in the check-in may read, so the stand-in for that call has only the item to write from, and Tobi reads
 * the cutover and nothing of the email.
 */
const NOW = new Date('2026-11-23T09:30:00Z');
const TO_BARAKA = 'StockPro renews on 1 December for a year at KES 1,180,000 while the Mombasa depot is still on it. A one-off 30-day extension at KES 155,000 covers Mombasa to its 4 December cutover, if you ask Sokoware in writing by 30 November.';
const TO_THE_TEAM = 'Mombasa comes off StockPro at its cutover on Friday 4 December.';

function msingi() {
  const items: any[] = [{ id: 'w-mombasa', groundId: 'g-stock', kind: 'task', name: 'Mombasa off StockPro', stage: 'planned', dueAt: new Date('2026-12-04T00:00:00Z'), ownerParticipantId: 'p-tobi', fields: { cutover: '4 December' }, createdAt: new Date('2026-11-01') }];
  const ground = {
    id: 'g-stock', label: 'Stock system', organizationId: 'org-msingi', initiatorId: 'u-baraka', brief: 'Every depot off StockPro before the licence ends on 30 November.', whatACompleteAnswerHolds: [],
    participants: [
      { id: 'p-baraka', userId: 'u-baraka', nameGiven: 'Baraka Mutua', leftAt: null, managingOnly: true, user: { firstName: 'Baraka' } },
      { id: 'p-tobi', userId: 'u-tobi', nameGiven: 'Tobi Adeyemi', leftAt: null, managingOnly: false, user: { firstName: 'Tobi' } },
    ],
  };
  const prisma: any = {
    ground: { findUnique: async () => ground },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
    workItem: {
      findMany: async () => items,
      findUnique: async ({ where }: any) => items.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id)!, data),
    },
  };
  const asked: { system: string; schema: any; content: string }[] = [];
  const anthropic = {
    extract: async <T>(system: string, messages: any[], schema: any): Promise<T | null> => {
      asked.push({ system, schema, content: String(messages[0]?.content ?? '') });
      /* The team's call writes only from what it is handed: the item and its cutover. */
      if (system === THE_TEAM_SENTENCE_PROMPT) return { risks: /- on \[w-mombasa\]/.test(String(messages[0]?.content)) ? [{ item: 'w-mombasa', says_to_the_team: TO_THE_TEAM }] : [] } as any;
      return { risks: [{ item: 'w-mombasa', says_to_the_lead: TO_BARAKA, latest_useful_date: '2026-11-30', cost: { amount: 1180000, currency: 'KES', per: 'once' }, rests_on: 'record', who_acts: 'lead' }] } as any;
    },
  };
  return { prisma, items, asked, doors: { prisma, anthropic, history: async () => null } };
}

describe('the risk on the Mombasa cutover, written to Baraka and to Tobi', () => {
  it('the model is asked for each sentence in its own reading, and both are kept as it wrote them', async () => {
    const w = msingi();
    expect(await writeTheRisks(w.doors, 'g-stock', NOW)).toBe(1);
    expect(w.asked.map((a) => a.system)).toEqual([THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT]);
    expect(THE_RISK_WRITER_SCHEMA.input_schema.properties.risks.items.required).toContain('says_to_the_lead');
    expect(Object.keys(THE_RISK_WRITER_SCHEMA.input_schema.properties.risks.items.properties)).not.toContain('says_to_the_team');
    expect(THE_TEAM_SENTENCE_SCHEMA.input_schema.properties.risks.items.required).toContain('says_to_the_team');
    /* The team's reading holds the item, never the lead's brief. */
    expect(w.asked[1].content).toContain('[w-mombasa] Mombasa off StockPro');
    expect(w.asked[1].content).not.toContain('Every depot off StockPro before the licence ends on 30 November.');
    expect(theRiskKeptOn(w.items[0].fields)!.says).toEqual({ toTheLead: TO_BARAKA, toTheTeam: TO_THE_TEAM });
  });

  it('Baraka, who runs the check-in, reads his own sentence, with "you ask" and never "you asks"', async () => {
    const w = msingi();
    await writeTheRisks(w.doors, 'g-stock', NOW);
    const [his] = await theRisksAsThisReaderReadsThem(w.prisma, 'g-stock', { runsIt: true, participantId: null }, NOW);
    console.log(`WHAT BARAKA READS\n${his.text}`);
    expect(his.text).toBe(`${TO_BARAKA} The latest useful day to act is Monday 30 November. It is yours to act on.`);
    expect(his.text).not.toMatch(/you asks/);
  });

  /*
   * Changed 2 December 2026 (review of group 11). Tobi no longer reads "It would cost KES 1,180,000.": a person in the check-in reads a
   * risk's cost only where the item's own details hold that figure, and this item holds only its cutover day. The price came from
   * Sokoware's email, which was kept for Baraka. His sentence, written for the team, is read word for word as before.
   */
  it('Tobi, whose item it is on, reads the team\'s sentence as the model wrote it, and not a cost his item does not hold', async () => {
    const w = msingi();
    await writeTheRisks(w.doors, 'g-stock', NOW);
    const [tobis] = await theRisksAsThisReaderReadsThem(w.prisma, 'g-stock', { runsIt: false, participantId: 'p-tobi' }, NOW);
    console.log(`WHAT TOBI READS\n${tobis.text}`);
    expect(tobis.text).toBe(`${TO_THE_TEAM} The latest useful day to act is Monday 30 November. Baraka is the one to act on it.`);
    expect(tobis.text).not.toMatch(/\byou\b/);
  });

  /* Changed 6 December 2026 (round 8, group E): a risk the team's reading wrote nothing for is kept for the lead alone, never dropped. */
  it('a risk the team\'s reading gives no sentence for is the lead\'s alone, so the lead\'s sentence never reaches the team', async () => {
    const w = msingi();
    w.doors.anthropic.extract = async (system: string) => (system === THE_TEAM_SENTENCE_PROMPT ? { risks: [] } : { risks: [{ item: 'w-mombasa', says_to_the_lead: TO_BARAKA, latest_useful_date: '2026-11-30', rests_on: 'record', who_acts: 'lead' }] }) as any;
    expect(await writeTheRisks(w.doors, 'g-stock', NOW)).toBe(1);
    expect(theRiskKeptOn(w.items[0].fields)!.says).toEqual({ toTheLead: TO_BARAKA, toTheTeam: null });
    expect(await theRisksAsThisReaderReadsThem(w.prisma, 'g-stock', { runsIt: false, participantId: 'p-tobi' }, NOW)).toEqual([]);
  });
});
