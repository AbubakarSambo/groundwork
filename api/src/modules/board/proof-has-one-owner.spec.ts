import { theOfficeItemsOnRecord } from './the-collections-board.service';
import { buildTheOfficeItemsBoard } from './an-offices-open-items';
import { theProofOn, aFilingIsProof, howTheLineWasProved } from './the-proof-on-each-item';
import { whatTheRiskWriterReads } from './the-risk-writer';

/**
 * PROOF HAS ONE OWNER (20-day run, retest 12, D-12-R12-01). On S3-12 Mercy's stamped bank letter proved her line "the committee opened its
 * account at the Kabarnet branch"; Ask said it was proved, and the open-items board said "nothing shows it yet" and "0% of the items due are
 * done with proof", because it counted only a flag kept on each filing, which was false. Every page now reads proof from the record: a line
 * that stands proved, and the document behind it. Rendered for Lilian, who runs the check-in, and for Mercy, who is in it.
 */

const NOW = new Date('2027-01-16T17:00:00Z');
const ACCOUNT = { id: 'w-account', kind: 'office item', name: 'account at the Kabarnet branch of the cooperative bank', stage: 'Done', ownerParticipantId: 'p-mercy', dueAt: null, fields: { _stages: [{ stage: 'Done', on: '2027-01-14T22:36:50Z', by: 'check-in' }] }, createdAt: new Date('2027-01-14T22:37:00Z'), sourceEntryId: 'l-opened' };
const TRAINING = { id: 'w-training', kind: 'office item', name: 'Training', stage: 'In progress', ownerParticipantId: 'p-mercy', dueAt: null, fields: {}, createdAt: new Date('2027-01-15T09:00:00Z'), sourceEntryId: 'l-training' };
const CHEMKA = { id: 'w-chemka1', kind: 'office item', name: 'Chemka 1', stage: 'Done', ownerParticipantId: 'p-peter', dueAt: null, fields: {}, createdAt: new Date('2027-01-14T22:38:30Z'), sourceEntryId: 'l-inspected' };
const LINES = [
  { id: 'l-opened', participantId: 'p-mercy', text: 'the committee opened its account at the Kabarnet branch of the cooperative bank on Wednesday.', standing: 'proved', anchoredDocumentId: 'd-letter', confirmedAt: null, createdAt: new Date('2027-01-14T22:36:50Z'), checkInId: 'c-1' },
  { id: 'l-training', participantId: 'p-mercy', text: 'Training is set for Saturday.', standing: 'said', anchoredDocumentId: null, confirmedAt: null, createdAt: new Date('2027-01-15T09:00:00Z'), checkInId: 'c-1' },
  { id: 'l-inspected', participantId: 'p-peter', text: 'Inspections are done at Chemka 1 and Chemka 3.', standing: 'proved', anchoredDocumentId: 'd-checklists', confirmedAt: null, createdAt: new Date('2027-01-14T22:38:22Z'), checkInId: 'c-2' },
];
/* As the bed held them: every filing left with nothing it counts as, the flag false on each. */
const FILED = [
  { workItemId: 'w-account', documentId: 'd-letter', readAs: 'The bank confirmation letter', countsAs: null, countsAsProof: false, shows: 'It shows the committee account was opened at Kabarnet on 13 January.', createdAt: new Date('2027-01-15T21:00:07Z'), participantId: 'p-mercy', groundId: 'g-s312' },
  { workItemId: 'w-training', documentId: 'd-register', readAs: 'The training attendance register', countsAs: null, countsAsProof: false, shows: null, createdAt: new Date('2027-01-16T16:47:37Z'), participantId: 'p-mercy', groundId: 'g-s312' },
  { workItemId: null, documentId: 'd-checklists', readAs: 'The inspection checklists', countsAs: null, countsAsProof: false, shows: null, createdAt: new Date('2027-01-16T02:08:10Z'), participantId: 'p-peter', groundId: 'g-s312' },
];

function theCheckIn(items: any[] = [ACCOUNT, TRAINING, CHEMKA], lines: any[] = LINES, filed: any[] = FILED) {
  return {
    ground: {
      findUnique: jest.fn(async () => ({ id: 'g-s312', label: 'Chemka kiosks handover', organizationId: 'o-1', initiatorId: 'u-lilian', brief: null, whatACompleteAnswerHolds: null, whoSeesTargets: 'EVERYONE',
        participants: [{ id: 'p-lilian', userId: 'u-lilian', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Lilian' } }, { id: 'p-mercy', userId: 'u-mercy', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Mercy' } }, { id: 'p-peter', userId: 'u-peter', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Peter' } }] })),
    },
    organization: { findUnique: jest.fn(async () => ({ timeZone: 'Africa/Nairobi' })) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    workItem: { findMany: jest.fn(async () => items) },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => lines.filter((l) => !where?.standing || l.standing === where.standing)) },
    itemEvidence: {
      findMany: jest.fn(async ({ where }: any) => filed.filter((e) => (!where?.workItemId?.in || where.workItemId.in.includes(e.workItemId))
        && (!where?.documentId?.in || where.documentId.in.includes(e.documentId)))),
    },
  } as any;
}

const PEOPLE = [{ id: 'p-lilian', firstName: 'Lilian', isTheLead: true }, { id: 'p-mercy', firstName: 'Mercy', isTheLead: false }, { id: 'p-peter', firstName: 'Peter', isTheLead: false }];

async function theBoardAs(reader: { runsIt: boolean; participantId: string | null }) {
  const rows = await theOfficeItemsOnRecord(theCheckIn(), 'g-s312', 'Africa/Nairobi');
  return buildTheOfficeItemsBoard({ rows, people: PEOPLE, now: NOW, zone: 'Africa/Nairobi', reader });
}

describe('proof has one owner: the proved lines (D-12-R12-01)', () => {
  it('a filing is proof where the document backs a proved line, whatever was kept on it', () => {
    expect(aFilingIsProof({ documentId: 'd-letter', countsAs: null }, new Set(['d-letter']))).toBe(true);
    expect(aFilingIsProof({ documentId: 'd-register', countsAs: null }, new Set(['d-letter']))).toBe(false);
    expect(aFilingIsProof({ documentId: 'd-mpesa', countsAs: 'A payment' }, new Set())).toBe(true);
    /* The 21 December demo run, F2.3: an acknowledgement filed as the wait proves the wait, never the item done after it. */
    expect(aFilingIsProof({ documentId: 'd-ack', countsAs: 'Waiting on someone else' }, new Set(), 'Waiting on someone else')).toBe(true);
    expect(aFilingIsProof({ documentId: 'd-ack', countsAs: 'Waiting on someone else' }, new Set(), 'Done')).toBe(false);
    expect(aFilingIsProof({ documentId: 'd-mpesa', countsAs: 'A payment' }, new Set(), 'Won')).toBe(true);
    const proof = theProofOn([ACCOUNT, TRAINING, CHEMKA], LINES.filter((l) => l.standing === 'proved'), FILED);
    expect(proof.get('w-account')?.map((p) => p.readAs)).toEqual(['The bank confirmation letter']);
    expect(proof.get('w-chemka1')?.map((p) => p.readAs)).toEqual(['The inspection checklists']);
    expect(proof.has('w-training')).toBe(false);
  });

  /* Notes written by an AI never count as proof (Hafsah, 25 December 2026), a line kept as proved by them before that among them. */
  it('a line whose document is notes written with an AI is not proved on the board, unless the person who received it said so', () => {
    const byNotes = { id: 'l', standing: 'proved', anchoredDocumentId: 'd-letter', anchoredOrigin: 'generated', confirmedAt: null };
    expect(howTheLineWasProved(byNotes)).toBeNull();
    expect(howTheLineWasProved({ ...byNotes, confirmedAt: NOW })).toBe('by the person who received it');
    expect(howTheLineWasProved({ ...byNotes, anchoredOrigin: 'scan' })).toBe('by a document');
    expect(theProofOn([ACCOUNT], [], FILED).has('w-account')).toBe(false);
  });

  it('as Lilian, the account and Chemka 1 are done with proof, and nothing says nothing shows them', async () => {
    const b = await theBoardAs({ runsIt: true, participantId: 'p-lilian' });
    const text = JSON.stringify(b);
    expect(b.answer).toBe('Three items are on record. Two are done, and documents show all of them. None is overdue.');
    expect(text).not.toContain('nothing shows it yet');
    expect(text).not.toContain('"0% of the items due are done with proof');
    expect(b.heading?.signals.map((s) => s.says)).toContain('100% of the items due are done with proof');
    const account = b.every.rows.find((r) => r.who.toLowerCase() === ACCOUNT.name.toLowerCase())!;
    expect(account.payment).toEqual({ says: 'Done on 15 January, with proof', mark: 'proven' });
    expect(account.proof).toEqual(['The bank confirmation letter was added on 16 January. It shows the committee account was opened at Kabarnet on 13 January.']);
    expect(b.every.rows.find((r) => r.who === 'Chemka 1')!.proof).toEqual(['The inspection checklists was added on 16 January.']);
    expect(b.needsYou.rows.map((r) => r.title)).not.toContain(`${ACCOUNT.name.charAt(0).toUpperCase()}${ACCOUNT.name.slice(1)} is said to be done, and nothing shows it yet`);
  });

  it('as Mercy, her account is done with proof and she reads the letter she sent', async () => {
    const b = await theBoardAs({ runsIt: false, participantId: 'p-mercy' });
    const account = b.every.rows.find((r) => r.who.toLowerCase() === ACCOUNT.name.toLowerCase())!;
    expect(account.payment.mark).toBe('proven');
    expect(account.proof[0]).toMatch(/^The bank confirmation letter was added on 16 January\./);
  });

  it('the risk writer is handed the same proof, so it never says the account rests on what was said', async () => {
    const reading = await whatTheRiskWriterReads({ prisma: theCheckIn(), history: async () => null } as any, 'g-s312', NOW);
    /* Changed 24 December 2026 (one-source plan, step 4, part 1): the writer reads the account as JSON, so the proof is each item's `known`
       and its files with what each shows, from the same owners the board reads. */
    const items = JSON.parse(String(reading?.content ?? '').split('\n').find((l) => l.startsWith('{"items"'))!).items;
    const item = (id: string) => items.find((i: any) => i.id === id);
    /* Changed in recording 13, F4: the writer is handed where an item stands and what that rests on as the one sentence the stands fact is said in, with no `known` label beside it (the writer pasted "as shown by a file" into Ngozi's message). */
    expect(item('w-account')).toMatchObject({ stands: expect.stringMatching(/, and .+ shows it$/), files: [expect.objectContaining({ name: 'the bank confirmation letter', shows: 'It shows the committee account was opened at Kabarnet on 13 January.' })] });
    expect(item('w-chemka1').stands).toMatch(/, and .+ shows it$/);
    expect(item('w-training')).toMatchObject({ stands: expect.stringMatching(/, as \w+ said, and .+ filed on it/), files: [expect.objectContaining({ name: 'the training attendance register' })] });
  });

  /*
   * Retest 34, D-12-R29-06, as the bed holds S3-12. Chemka 1 and Chemka 3 were made from Peter's resend, "here they are again, both Chemka 1
   * and Chemka 3 ... Please confirm they are there", a worry that carries the signed checklist and is not itself proved. The checklist proves
   * his lines that both passed, and the board's judgement said so, while Needs you read "Chemka 1 is said to be done, and nothing shows it yet".
   */
  it('an item made from a line that carries a document proved lines rest on is shown by that document, for Lilian and for Peter', async () => {
    const C1 = { ...CHEMKA, sourceEntryId: 'l-again' };
    const C3 = { ...CHEMKA, id: 'w-chemka3', name: 'Chemka 3', sourceEntryId: 'l-again' };
    const AGAIN = { id: 'l-again', participantId: 'p-peter', text: 'the county clerk told me my checklists never showed up on your side, so here they are again, both Chemka 1 and Chemka 3, countersigned by Joseph. Please confirm they are there.', standing: 'said', anchoredDocumentId: 'd-checklists', confirmedAt: null, createdAt: new Date('2027-01-16T09:00:17Z'), checkInId: 'c-3' };
    const lines = [...LINES, AGAIN];
    for (const reader of [{ runsIt: true, participantId: 'p-lilian' }, { runsIt: false, participantId: 'p-peter' }]) {
      const rows = await theOfficeItemsOnRecord(theCheckIn([C1, C3], lines), 'g-s312', 'Africa/Nairobi');
      const b = buildTheOfficeItemsBoard({ rows, people: PEOPLE, now: NOW, zone: 'Africa/Nairobi', reader });
      console.log(`WHAT ${reader.runsIt ? 'LILIAN' : 'PETER'} READS\n${b.answer}\n${b.needsYou.rows.map((r) => r.title).join('\n')}`);
      expect(b.answer).toBe('Two items are on record. Two are done, and documents show all of them. None is overdue.');
      expect(JSON.stringify(b)).not.toContain('nothing shows it yet');
      expect(b.every.rows.find((r) => r.who === 'Chemka 3')!.proof).toEqual(['The inspection checklists was added on 16 January.']);
    }
    /* A document no proved line rests on shows nothing, whatever line carries it. */
    expect(theProofOn([C1], [], FILED, [AGAIN]).has('w-chemka1')).toBe(false);
  });

  /*
   * Recording 10 (the 21 December demo run, F2.3, F2.7, F2.8). Tunde's line "This is the ministry's letter for our IDEC on the sugar refinery
   * spare parts." stood proved by the 14 October acknowledgement, filed on the spare parts as the wait it shows. On 5 January he said the
   * Ministry approved it, and the board read "One is done, and a document shows it" and "Done on 5 January, with proof"; the account told
   * Ask and the snapshot the letter showed it done. The acknowledgement shows the wait, whatever line rests on it.
   */
  it('a letter filed as the wait never proves the item done after it, even with a proved line resting on it (recording 10, F2.3)', async () => {
    expect(aFilingIsProof({ documentId: 'd-ack', countsAs: 'Waiting on someone else' }, new Set(['d-ack']), 'Done')).toBe(false);
    expect(aFilingIsProof({ documentId: 'd-ack', countsAs: 'Waiting on someone else' }, new Set(['d-ack']), 'Waiting on someone else')).toBe(true);
    const SPARES = { id: 'w-spares', kind: 'office item', name: 'IDEC for the spare parts', stage: 'Done', ownerParticipantId: 'p-peter', dueAt: new Date('2026-11-30T00:00:00Z'), fields: { _stages: [{ stage: 'Waiting on someone else', on: '2027-01-04T09:26:20Z', by: 'check-in' }, { stage: 'Done', on: '2027-01-05T07:15:48Z', by: 'check-in' }] }, createdAt: new Date('2027-01-04T09:26:20Z'), sourceEntryId: 'l-letter' };
    const lines = [
      { id: 'l-letter', participantId: 'p-peter', text: "This is the ministry's letter for our IDEC on the sugar refinery spare parts.", standing: 'proved', anchoredDocumentId: 'd-ack', confirmedAt: null, createdAt: new Date('2027-01-04T09:26:20Z'), checkInId: 'c-1' },
      { id: 'l-approved', participantId: 'p-peter', text: 'The ministry approved the IDEC for the sugar refinery spare parts today. It is worth ₦185,000,000.', standing: 'said', anchoredDocumentId: null, confirmedAt: null, createdAt: new Date('2027-01-05T07:15:48Z'), checkInId: 'c-2' },
    ];
    const filed = [{ workItemId: 'w-spares', documentId: 'd-ack', readAs: 'The acknowledgement letter', countsAs: 'Waiting on someone else', countsAsProof: false, shows: "It is the Ministry of Finance's acknowledgement letter, dated 14 October 2026, confirming receipt.", createdAt: new Date('2027-01-04T09:26:34Z'), participantId: 'p-peter', groundId: 'g-s312' }];
    expect(theProofOn([SPARES], lines.filter((l) => l.standing === 'proved'), filed).has('w-spares')).toBe(false);
    const rows = await theOfficeItemsOnRecord(theCheckIn([SPARES], lines, filed), 'g-s312', 'Africa/Lagos');
    const b = buildTheOfficeItemsBoard({ rows, people: PEOPLE, now: new Date('2027-01-05T08:15:00Z'), zone: 'Africa/Lagos', reader: { runsIt: true, participantId: 'p-lilian' } });
    expect(b.answer).toBe('One item is on record. One is done, and nothing shows it yet. None is overdue.');
    expect(b.every.rows[0].payment).toEqual({ says: 'Done, as Peter said, and nothing shows it yet', mark: 'said' });
    expect(b.needsYou.rows.map((r) => r.title)).toEqual(['IDEC for the spare parts is said to be done, and nothing shows it yet']);
    /* The account every writer and Ask read says the same: done on his word, the letter filed on it and not proof. */
    const reading = await whatTheRiskWriterReads({ prisma: theCheckIn([SPARES], lines, filed), history: async () => null } as any, 'g-s312', new Date('2027-01-05T08:15:00Z'));
    const items = JSON.parse(String(reading?.content ?? '').split('\n').find((l) => l.startsWith('{"items"'))!).items;
    /* Changed in fix round 29 (D-12-R29-06): the stand names what is filed and no longer judges it against the stage, which called a checklist showing Chemka 1 passed a miss; what the file shows is its own fact. */ expect(items[0]).toMatchObject({ stands: expect.stringMatching(/, as \w+ said, and the acknowledgement letter is filed on it$/), files: [expect.objectContaining({ name: 'the acknowledgement letter' })] });
  });

  /*
   * Recording 14, F4.E4. On Thursday 7 January Tunde's spare parts IDEC stood waiting on the Ministry of Finance, with the ministry's
   * acknowledgement filed on it as the wait it shows ("under review"). Fatima's summary read that it "is still only said to be waiting ...
   * while the letter ... does not show that yet". The letter is what shows the wait: a document proves the step it shows, not only Done.
   */
  it('a letter filed as the wait proves the wait while the item stands there (recording 14, F4.E4)', async () => {
    const SPARES = { id: 'w-spares', kind: 'office item', name: 'TED/IDEC/2026/0418 sugar refinery spare parts', stage: 'Waiting on someone else', ownerParticipantId: 'p-peter', dueAt: new Date('2026-11-30T00:00:00Z'), fields: { _stages: [{ stage: 'Waiting on someone else', on: '2027-01-07T08:43:15Z', by: 'check-in' }, { stage: 'Waiting on someone else', on: '2027-01-07T08:43:29Z', by: 'document' }] }, createdAt: new Date('2027-01-07T08:43:23Z'), sourceEntryId: 'd-ack' };
    const lines = [{ id: 'd-ack', participantId: 'p-peter', text: "This is the ministry's letter for our IDEC on the sugar refinery spare parts.", standing: 'said', anchoredDocumentId: null, confirmedAt: null, createdAt: new Date('2027-01-07T08:43:15Z'), checkInId: 'c-1' }];
    const filed = [{ workItemId: 'w-spares', documentId: 'd-ack', readAs: 'The acknowledgement letter', countsAs: 'Waiting on someone else', countsAsProof: false, shows: "It is the Ministry of Finance's acknowledgement of application TED/IDEC/2026/0418, received and under review.", createdAt: new Date('2027-01-07T08:43:29Z'), participantId: 'p-peter', groundId: 'g-s312' }];
    expect(theProofOn([SPARES], [], filed).has('w-spares')).toBe(true);
    const reading = await whatTheRiskWriterReads({ prisma: theCheckIn([SPARES], lines, filed), history: async () => null } as any, 'g-s312', new Date('2027-01-07T09:00:00Z'));
    const items = JSON.parse(String(reading?.content ?? '').split('\n').find((l) => l.startsWith('{"items"'))!).items;
    expect(items[0].stands).toMatch(/, and the acknowledgement letter shows it$/);
    expect(items[0].stands).not.toMatch(/does not show/);
  });
});
