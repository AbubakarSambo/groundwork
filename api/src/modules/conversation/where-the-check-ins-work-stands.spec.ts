import { whereTheCheckInsWorkStands, whereItStandsInWords } from './where-the-check-ins-work-stands';

/**
 * WHERE THE CHECK-IN'S WORK STANDS, AS EACH PERSON IN IT IS HANDED IT (Msingi round 7, R7-5 and R7-9).
 *
 * Lerato wrote "Kisumu stock count done and loaded into Ledgerline on Saturday" and was told "That moves the first of the four depots
 * onto Ledgerline": Nairobi and Nakuru had been live for a week. The reply never saw the check-in's aim or its items. Here is what the
 * model is now handed for her turn, and for each other reader: the aim counted as the board counts it, the shares as the board serves
 * them to that reader, and every other item in plain words.
 */
const aim = (heldBy: string) => ({ _aim: { objectiveId: 'o-depots', heldBy, thing: 'depots', one: 'depot', done: 'live' } });

function aWorld(over: { peersVisibleToEachOther?: boolean; disputed?: boolean; whoSeesTargets?: string } = {}) {
  const participants = [
    { id: 'p-baraka', userId: 'u-baraka', nameGiven: 'Baraka Mutua', user: { firstName: 'Baraka' } },
    { id: 'p-tobi', userId: 'u-tobi', nameGiven: 'Tobi Adeyemi', user: { firstName: 'Tobi' } },
    { id: 'p-kito', userId: 'u-kito', nameGiven: 'Kito Mwangi', user: { firstName: 'Kito' } },
    { id: 'p-lerato', userId: 'u-lerato', nameGiven: 'Lerato Nkosi', user: { firstName: 'Lerato' } },
  ];
  const items = [
    { id: 'i1', name: 'Nairobi', stage: 'Done', dueAt: null, fields: aim('p-tobi'), ownerParticipantId: 'p-tobi', sourceEntryId: 'e1' },
    { id: 'i2', name: 'Nakuru', stage: 'Done', dueAt: null, fields: aim('p-kito'), ownerParticipantId: 'p-kito', sourceEntryId: 'e2' },
    { id: 'i3', name: 'Kisumu', stage: 'Logged', dueAt: null, fields: aim('p-lerato'), ownerParticipantId: 'p-lerato', sourceEntryId: 'e3' },
    { id: 'i4', name: 'Mombasa', stage: 'Logged', dueAt: null, fields: aim('p-lerato'), ownerParticipantId: 'p-lerato', sourceEntryId: 'e3' },
    { id: 'i5', name: 'Kisumu stock count', stage: 'Logged', dueAt: new Date('2026-11-07T00:00:00Z'), fields: {}, ownerParticipantId: 'p-lerato', sourceEntryId: 'e3' },
    { id: 'i6', name: 'Mombasa scanners', stage: 'Waiting on someone else', dueAt: null, fields: {}, ownerParticipantId: 'p-tobi', sourceEntryId: 'e4' },
  ];
  const lines = [
    { id: 'e1', participantId: 'p-tobi', disputedAt: null },
    { id: 'e2', participantId: 'p-kito', disputedAt: null },
    { id: 'e3', participantId: 'p-lerato', disputedAt: null },
    { id: 'e4', participantId: 'p-tobi', disputedAt: over.disputed ? new Date() : null },
  ];
  return {
    ground: {
      findUnique: async () => ({
        id: 'g1', scenario: 'PULSE_CHECK', initiatorId: 'u-baraka', organizationId: 'org-msingi', kindOfWork: null, workStages: null,
        peersVisibleToEachOther: over.peersVisibleToEachOther ?? true, whoSeesTargets: over.whoSeesTargets ?? 'THEIR_OWN', participants,
      }),
    },
    /* The targets are read through the owner of where each thing stands (where-each-thing-stands-now.ts, one-source audit R3), so the world
       holds them as their own table, no longer under the check-in. */
    groundObjective: { findMany: async () => [{ id: 'o-depots', groundId: 'g1', name: 'All four depots live on Ledgerline', target: 4, count: 0, ownerParticipantId: null, isADecisionAboutAPerson: false }] },
    workItem: { findMany: async () => items },
    /* Honours the one rule for which items stand (theItemsThatStand asks for the lines not disputed), as the database does. */
    recordEntry: { findMany: async ({ where }: any = {}) => lines.filter((l) => !(where && 'disputedAt' in where) || l.disputedAt == null) },
    itemEvidence: { findMany: async () => [] },
  };
}

describe("what the check-in is handed about where its work stands", () => {
  it("Lerato's turn: the aim as the board counts it, her own share, and her other items in plain words", async () => {
    const block = await whereTheCheckInsWorkStands(aWorld(), { groundId: 'g1', participantId: 'p-lerato' }, false);
    console.log(`WHAT THE MODEL IS HANDED FOR LERATO'S TURN\n${block}`);
    expect(block).toContain('- All four depots live on Ledgerline. Two of the four depots are said to be live (Nairobi and Nakuru). Proof is in for none of them yet. You hold the Kisumu and Mombasa depots. Neither is said to be live yet.');
    /* Changed for the 21 December demo run (F5.E3, F4.E1): each item now carries what the record holds on it, and "No date was given for it"
       is gone, because it was said even where the record held a date in the item's details (the Sugar bill's hearing on 13 January). */
    /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): each fact said by the one renderer from the account cut for this reader. */
    expect(block).toContain('- Kisumu stock count. It is theirs. It is on record. Kisumu stock count was due on Saturday 7 November, which has passed.');
    /* CHANGED 31 DECEMBER (production): the scanners are Tobi's, so Lerato is not handed them until she speaks of them. An officer was asked about
       every item of a colleague's, and agreed to things about them she did not know (see "a colleague's work" below). */
    expect(block).not.toContain('Mombasa scanners');
    /* A colleague's share is not hers to read, as targetsFor keeps a person's number to them. */
    expect(block).not.toMatch(/Tobi holds|Kito holds/);
    /* R7-9: no stage name Groundwork keeps reaches the model, so none can be said back. */
    expect(block).not.toMatch(/\bLogged\b|Waiting on someone else|where it stands:/);
  });

  it('Baraka, who runs it, is handed every share, and every item', async () => {
    const block = await whereTheCheckInsWorkStands(aWorld({ peersVisibleToEachOther: false }), { groundId: 'g1', participantId: 'p-baraka' }, true);
    console.log(`WHAT THE MODEL IS HANDED FOR BARAKA'S TURN\n${block}`);
    expect(block).toMatch(/Tobi holds the Nairobi depot, which is said to be live\./);
    expect(block).toMatch(/Kito holds the Nakuru depot, which is said to be live\./);
    expect(block).toMatch(/Lerato holds the Kisumu and Mombasa depots\./);
    expect(block).toContain('- Mombasa scanners.');
  });

  it('where people do not see each other, Lerato is handed her own items only, and no colleague is named', async () => {
    const block = await whereTheCheckInsWorkStands(aWorld({ peersVisibleToEachOther: false }), { groundId: 'g1', participantId: 'p-lerato' }, false);
    console.log(`WHAT THE MODEL IS HANDED FOR LERATO'S TURN, BEHIND THE WALL\n${block}`);
    expect(block).toContain('- Kisumu stock count.');
    /* She reads how many, and her own share as hers, never which of her colleagues' depots are live. */
    expect(block).toContain('- All four depots live on Ledgerline. Two of the four depots are said to be live. Proof is in for none of them yet. You hold the Kisumu and Mombasa depots. Neither is said to be live yet.');
    expect(block).not.toMatch(/Tobi|Kito|Nairobi|Nakuru/);
    expect(block).not.toContain('Mombasa scanners');
  });

  it('where people do not see each other, Baraka, who runs it, still reads which ones are live', async () => {
    const block = await whereTheCheckInsWorkStands(aWorld({ peersVisibleToEachOther: false }), { groundId: 'g1', participantId: 'p-baraka' }, true);
    expect(block).toContain('Two of the four depots are said to be live (Nairobi and Nakuru).');
  });

  it('an item whose line was disputed is nobody\'s record, and is not handed to anybody', async () => {
    const block = await whereTheCheckInsWorkStands(aWorld({ disputed: true }), { groundId: 'g1', participantId: 'p-lerato' }, false);
    expect(block).not.toContain('Mombasa scanners');
  });

  /* The aim came in whole while the board and the account left it out, so the model could say its number (1 January 2027). */
  it('an aim the lead has not told Lerato about is not handed to her turn, and is to Baraka, who runs it', async () => {
    const hers = { id: 'o-depots', groundId: 'g1', name: 'All four depots live on Ledgerline', target: 4, count: 0, ownerParticipantId: 'p-lerato', isADecisionAboutAPerson: false };
    const db = { ...aWorld(), groundObjective: { findMany: async () => [hers] }, personObjective: { findMany: async (q: any) => (q?.where?.awareness === 'NOT_TOLD' ? [{ id: 'po', participantId: 'p-lerato', text: 'All four depots live on Ledgerline', awareness: 'NOT_TOLD', authoredBy: 'LEAD' }] : []) }, groundParticipant: { findMany: async () => [{ id: 'p-lerato', userId: 'u-lerato', nameGiven: 'Lerato Nkosi' }] } };
    expect(await whereTheCheckInsWorkStands(db, { groundId: 'g1', participantId: 'p-lerato' }, false)).not.toContain('All four depots live');
    expect(await whereTheCheckInsWorkStands(db, { groundId: 'g1', participantId: 'p-baraka' }, true)).toContain('All four depots live');
  });

  it('nothing at all where the check-in keeps no aims and no items', async () => {
    const db = { ...aWorld(), workItem: { findMany: async () => [] } };
    expect(await whereTheCheckInsWorkStands(db, { groundId: 'g1', participantId: 'p-lerato' }, false)).toBe('');
  });

  /*
   * THE 21 DECEMBER DEMO RUN (F5.E3, F4.E1). Tunde was asked "What naira value is on the spare parts IDEC?" though the record held
   * ₦185,000,000 on it, and was never asked what the boiler parts request was worth, the one with no value. Ngozi's voice note that the
   * Customs bill passed second reading got only "How far along is that draft?". The check-in was handed each item's name, stage and due day
   * only. It is now handed what the record holds on each, read through the one reader Ask and the report use, and what is filed on it.
   */
  function anOffice(filings: any[]) {
    return {
      ground: { findUnique: async () => ({
        id: 'g-fed', scenario: 'PULSE_CHECK', initiatorId: 'u-fatima', organizationId: 'org-halden', kindOfWork: "an office's open items", workStages: null,
        peersVisibleToEachOther: true, whoSeesTargets: 'THEIR_OWN', objectives: [],
        participants: [
          { id: 'p-fatima', userId: 'u-fatima', nameGiven: null, user: { firstName: 'Fatima' } },
          { id: 'p-tunde', userId: 'u-tunde', nameGiven: null, user: { firstName: 'Tunde' } },
          { id: 'p-ngozi', userId: 'u-ngozi', nameGiven: null, user: { firstName: 'Ngozi' } },
        ],
      }) },
      workItem: { findMany: async () => [
        { id: 'w-spare', name: 'TED/IDEC/2026/0418 sugar refinery spare parts', stage: 'Waiting on someone else', dueAt: new Date('2027-01-12T00:00:00Z'), ownerParticipantId: 'p-tunde', sourceEntryId: 'e-t1',
          fields: { 'Amount at stake': '₦185,000,000', 'What is asked': 'Send the bill of lading and the pro forma invoice', _risk: { says: { toTheLead: 'The lead alone reads this.' } } } },
        { id: 'w-boiler', name: 'boiler parts IDEC', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-tunde', sourceEntryId: 'e-t2', fields: { From: 'Tariff and Exemptions Department' } },
        { id: 'w-sugar', name: 'National Sugar Development Council (Amendment) Bill 2026', stage: 'Logged', dueAt: new Date('2027-01-08T00:00:00Z'), ownerParticipantId: 'p-ngozi', sourceEntryId: 'e-n1',
          fields: { 'Hearing date': '13 January 2027', Committee: 'House Committee on Industry' } },
      ] },
      recordEntry: { findMany: async () => [{ id: 'e-t1', participantId: 'p-tunde', disputedAt: null }, { id: 'e-t2', participantId: 'p-tunde', disputedAt: null }, { id: 'e-n1', participantId: 'p-ngozi', disputedAt: null }] },
      itemEvidence: { findMany: async () => filings },
    };
  }
  const ACK = { workItemId: 'w-spare', participantId: 'p-tunde', readAs: 'The acknowledgement letter', shows: 'It is the acknowledgement of the 14 October 2026 application, under review, with a reply due by 30 November 2026.' };
  const INVITATION = { workItemId: 'w-sugar', participantId: 'p-fatima', readAs: 'The invitation letter', shows: 'It is the invitation to the public hearing on 13 January 2027.' };

  it("Tunde's turn: the value the record holds, the request with none, and the letter already filed", async () => {
    const block = await whereTheCheckInsWorkStands(anOffice([ACK, INVITATION]), { groundId: 'g-fed', participantId: 'p-tunde' }, false);
    console.log(`WHAT THE MODEL IS HANDED FOR TUNDE'S TURN\n${block}`);
    /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): each fact said by the one renderer from the account cut for this reader. */
    /* Changed 26 December (54765bbba, recording 13, F3.7): where it stands names what is filed on it, so his own acknowledgement letter is named
       where it does not show the stage, never "with nothing filed", which writers misread as nothing filed. */
    /* Changed again 26 December (67cced438, fix round 29, CF): what is filed is named, and what it shows is its own fact; the stand no longer
       judges a file against the stage, since that said a checklist showing Chemka 1 had passed did not show it (D-12-R29-06). */
    expect(block).toContain('- TED/IDEC/2026/0418 sugar refinery spare parts. It is theirs. It is waiting on somebody else to act, as you said, and the acknowledgement letter is filed on it. TED/IDEC/2026/0418 sugar refinery spare parts is due on Tuesday 12 January 2027. The record holds Amount at stake, ₦185,000,000. The record holds What is asked, Send the bill of lading and the pro forma invoice. Filed on it: the acknowledgement letter. It is the acknowledgement of the 14 October 2026 application, under review, with a reply due by 30 November 2026.');
    expect(block).toContain('- boiler parts IDEC. It is theirs. It is on record. Boiler parts IDEC has no due day. The record holds From, Tariff and Exemptions Department.');
    /* Changed for the 21 December demo run (F2.4): what they said earlier in the same conversation counts as held too (see the case below).
       Changed again (F1.10, F1.9): and what Groundwork said back to them that they confirmed (see "what Groundwork said and they let stand"). */
    /* Changed again (the 21 December demo run, F2.4, F4.E2, F5.E3): never asking what they said or confirmed in this conversation is the one
       rule read after every block that hands a question (WHAT_THEY_JUST_SAID_COMES_FIRST), no longer a sentence of this block alone. */
    expect(block).toContain('never ask for something the record holds (a count of the work your opening listed is one)');
    /* The lead's own reading of a risk is never handed to anybody, and a filing the lead added is not Tunde's to read. */
    expect(block).not.toContain('The lead alone reads this');
    expect(block).not.toContain('invitation');
  });

  /*
   * THE 21 DECEMBER DEMO RUN (F2.4). Tunde wrote "We also sent a new IDEC application to the ministry today, for the boiler parts.", gave its
   * value when asked, and was then asked "When was it sent, and when is a reply due?". His words were not on the record yet, and the check-in
   * was told to ask for what the record did not hold. It is now told that what they said in this conversation is newer than the record and
   * counts as held, and to ask only for the part still missing. Once read, the day it was sent is kept on the item (the-kind-of-work.ts).
   */
  /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): the block no longer tells the model the record may be behind; what he said in this
     conversation is in it, as said since, beside the item it names, from the account (theWordsNoReadHoldsYet), so it is read as held. */
  it("Tunde's turn after he said the boiler parts went today: what he said counts as held, and only what is still missing is asked", async () => {
    const world: any = anOffice([]);
    const items = await world.workItem.findMany();
    items[1].fields = { From: 'Ministry of Finance', 'Amount at stake': '₦40,000,000', Sent: '2027-01-05' };
    world.workItem.findMany = async () => items;
    /* CHANGED (the 21 December demo run, recording 9, F5.E5): every message no read holds yet is in the account, read from the check-ins with
       their turns, so his check-in is handed with the message its read does not hold yet. */
    world.checkIn = { findMany: async (q: any) => (q?.select?.turns
      ? [{ id: 'c-tunde', participantId: 'p-tunde', sessionNumber: 3, sessionReport: null, turns: [{ id: 't1', content: 'We also sent the boiler parts IDEC application to the ministry today.', createdAt: new Date('2027-01-05T09:00:00Z') }] }] : []) };
    const block = await whereTheCheckInsWorkStands(world, { groundId: 'g-fed', participantId: 'p-tunde', id: 'c-tunde' }, false);
    console.log(`WHAT THE MODEL IS HANDED FOR TUNDE'S THIRD TURN\n${block}`);
    expect(block).not.toContain('may not be on the record yet');
    /* Said since, so never "with nothing said since about it moving" beside what he said (fix round 26, L). */
    /* CHANGED (recording 18, F2.3): who last spoke of it is said, by name or as "you" for its reader, never only the day. */
    expect(block).toContain('- boiler parts IDEC. It is theirs. It is on record, and you last spoke of it on Tuesday 5 January 2027. Boiler parts IDEC has no due day. The record holds From, Ministry of Finance. The record holds Amount at stake, ₦40,000,000. The record holds Sent, Tuesday 5 January 2027. Said since, in this conversation: "We also sent the boiler parts IDEC application to the ministry today."');
  });

  /*
   * THE 21 DECEMBER DEMO RUN, F1.10 AND F1.9. Tunde was read back his letter and his application with their values and dates, answered "Yes, the
   * rest is right", and was asked "What is the current status and value of each of those requests?". Ngozi's opening named her three bills,
   * and the next question was "How many bills are you following?". What Groundwork said to them and they confirmed or let stand counts as
   * held, for every reader of this block, whoever runs the check-in or not.
   */
  /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): a file read back is filed on its item, and the work the opening named is the account's
     own, so both are in this block as held; the sentence telling the model so is gone. */
  it('what Groundwork said to them and they confirmed is held: a read-back they agreed with and the work the opening named are never asked again', async () => {
    for (const participantId of ['p-tunde', 'p-ngozi', 'p-fatima']) {
      const block = await whereTheCheckInsWorkStands(anOffice([ACK, INVITATION]), { groundId: 'g-fed', participantId }, participantId === 'p-fatima');
      expect(block).not.toContain('So is what you said to them in it that they confirmed or let stand');
      expect(block).toContain('never ask for something the record holds (a count of the work your opening listed is one)');
    }
    const tunde = await whereTheCheckInsWorkStands(anOffice([ACK, INVITATION]), { groundId: 'g-fed', participantId: 'p-tunde' }, false);
    expect(tunde).toContain('Filed on it: the acknowledgement letter.');
  });

  it("Ngozi's turn reads the hearing date the record holds; the lead's filing is read only by the lead", async () => {
    const ngozi = await whereTheCheckInsWorkStands(anOffice([ACK, INVITATION]), { groundId: 'g-fed', participantId: 'p-ngozi' }, false);
    /* CHANGED 24 DECEMBER (one-source plan, step 4, part 4): each fact said by the one renderer from the account cut for this reader. */
    expect(ngozi).toContain('- National Sugar Development Council (Amendment) Bill 2026. It is theirs. It is on record. National Sugar Development Council (Amendment) Bill 2026 is due on Friday 8 January 2027. The record holds Hearing date, 13 January 2027. The record holds Committee, House Committee on Industry. Nothing they sent is filed on it.');
    expect(ngozi).not.toContain('invitation');
    /* Fatima runs it, so she reads every filing. Whether she runs it is read from the check-in where the caller does not say. */
    const fatima = await whereTheCheckInsWorkStands(anOffice([ACK, INVITATION]), { groundId: 'g-fed', participantId: 'p-fatima' });
    console.log(`WHAT THE MODEL IS HANDED FOR FATIMA\n${fatima}`);
    expect(fatima).toContain('Filed on it: the invitation letter. It is the invitation to the public hearing on 13 January 2027.');
    expect(fatima).toContain('Filed on it: the acknowledgement letter');
  });

  /* PRODUCTION, 31 DECEMBER 2026. An officer who handles letters was asked, one after another, about a colleague's three duty exemptions. */
  it("a colleague's work is not handed to somebody it does not belong to, until they speak of it", async () => {
    const theirs = await whereTheCheckInsWorkStands(anOffice([]), { groundId: 'g-fed', participantId: 'p-ngozi', id: 'c-ngozi' }, false);
    expect(theirs).toContain('- National Sugar Development Council (Amendment) Bill 2026. It is theirs.');
    expect(theirs).not.toMatch(/TED\/IDEC|boiler parts/);

    const world: any = anOffice([]);
    world.checkIn = { findMany: async (q: any) => (q?.select?.turns
      ? [{ id: 'c-ngozi', participantId: 'p-ngozi', sessionNumber: 1, sessionReport: null, turns: [{ id: 't1', content: 'The ministry called me about the boiler parts IDEC application today.', createdAt: new Date('2027-01-05T09:00:00Z') }] }] : []) };
    const spokenOf = await whereTheCheckInsWorkStands(world, { groundId: 'g-fed', participantId: 'p-ngozi', id: 'c-ngozi' }, false);
    expect(spokenOf).toContain('- boiler parts IDEC.');
    expect(spokenOf).not.toContain('TED/IDEC');
  });

  /*
   * THE 21 DECEMBER DEMO RUN, F1.9. Tunde sent the ministry's letter at 09:25; it was read into the record (the spare parts item made from it at
   * 09:26, the letter filed on it) before its own reply was written, and the reply said the letter was "already on record". The reply to a file
   * is handed the record as it stood before the file came in.
   */
  it('the reply to a file just sent is handed the record as it stood before it came, never the file itself as already filed', async () => {
    const world: any = anOffice([{ ...ACK, createdAt: new Date('2027-01-04T09:26:20Z') }, { ...INVITATION, createdAt: new Date('2027-01-02T08:00:00Z') }]);
    const items = await world.workItem.findMany();
    items[0].createdAt = new Date('2027-01-04T09:26:17Z');
    items[1].createdAt = new Date('2027-01-02T08:00:00Z');
    world.workItem.findMany = async () => items;
    const sentAt = new Date('2027-01-04T09:25:47Z');
    const before = await whereTheCheckInsWorkStands(world, { groundId: 'g-fed', participantId: 'p-tunde' }, false, sentAt);
    console.log(`WHAT THE REPLY TO TUNDE'S LETTER IS HANDED\n${before}`);
    expect(before).toContain('- boiler parts IDEC.');
    expect(before).not.toMatch(/TED\/IDEC\/2026\/0418|acknowledgement letter/);
    /* His next turn, with nothing just sent, reads all of it, the letter filed on its item. */
    const later = await whereTheCheckInsWorkStands(world, { groundId: 'g-fed', participantId: 'p-tunde' }, false);
    expect(later).toContain('Filed on it: the acknowledgement letter');
  });

  it("says each of Groundwork's own stages in words", () => {
    expect(['Logged', 'In progress', 'Waiting on someone else', 'Done', 'Quoted'].map((s) => whereItStandsInWords(s))).toEqual([
      'on record', 'said to be under way', 'said to be waiting on somebody else to act', 'said to be done', 'last said to be quoted',
    ]);
  });
});
