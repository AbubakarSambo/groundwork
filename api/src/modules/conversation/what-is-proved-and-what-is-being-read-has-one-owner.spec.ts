import { aReadIsUnderWay, theAnswersStillBeingRead, theAnswersBeingReadForTheModel, whenTheDocumentsBeingReadAreDone } from './the-read-is-owed';
import { whatTheRiskWriterReads } from '../board/the-risk-writer';
import { whyThisRow, whatHappened, type PersonRow } from '../board/where-each-person-is-against-their-number';
import { theHeadlineQuestion } from '../board/the-headline-and-where-each-target-stands';
import { whatToProbe } from '../reports/what-to-probe';

/**
 * WHAT IS PROVED, AND WHAT IS STILL BEING READ, HAS ONE OWNER (20-day run, retest 8, fix plan 8 K1: D-12-R6-01, D-12-R8-01, D-12-R8-02,
 * D-03-R8-01).
 *
 * Day 12. Peter Langat emailed the signed checklists for Chemka 1 and Chemka 3. For about twenty-five minutes, while they were read, Ask told
 * Lilian "no signed inspection report or checklist has been sent" and the board asked Peter to send them. After his line was proved, What
 * needs you still said each inspection "rests only on what was said", Worth saying called the proved line "worth getting on record", and Ask
 * said a signed sheet was "still listed as needed".
 *
 * Day 3. Moses Okwir said 6 of the 15 tanks; for seven minutes the board said he had reported none of them.
 */

const S312 = 'g-s312';
const PEOPLE = [
  { id: 'p-lilian', userId: 'u-lilian', nameGiven: null, leftAt: null, managingOnly: true, partyType: 'INITIATOR', createdAt: new Date('2027-01-10'), user: { firstName: 'Lilian' } },
  { id: 'p-peter', userId: 'u-peter', nameGiven: null, leftAt: null, managingOnly: false, partyType: 'PARTICIPANT', createdAt: new Date('2027-01-10'), user: { firstName: 'Peter' } },
];

function aBed(opts: { lines?: any[]; checkIns?: any[] } = {}) {
  const tables: Record<string, any> = {
    ground: { findUnique: async () => ({ id: S312, label: 'S3-12 Chemka kiosk handover', organizationId: 'org-mavuno', initiatorId: 'u-lilian', brief: null, whatACompleteAnswerHolds: null, whoSeesTargets: 'EVERYONE', participants: PEOPLE }) },
    workItem: { findMany: async () => [{ id: 'i-chemka-1', kind: 'handover', name: 'Chemka 1 handover inspection', stage: 'Done', dueAt: null, ownerParticipantId: 'p-peter', fields: {}, sourceEntryId: 'l-inspections' }] },
    recordEntry: { findMany: async () => opts.lines ?? [] },
    checkIn: { findMany: async () => opts.checkIns ?? [] },
    groundParticipant: { findMany: async (q: any) => PEOPLE.filter((p) => q?.where?.id?.in?.includes(p.id)) },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
  };
  return new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  }) as any;
}

const PETERS_LINE = { id: 'l-inspections', participantId: 'p-peter', text: 'Inspections are done at Chemka 1 and Chemka 3.', type: 'PROGRESS', aboutParticipantId: null, disputedAt: null, createdAt: new Date('2027-01-15T09:00:00Z'), checkIn: null };

describe('What needs you reads a line\'s standing from the record (D-12-R6-01)', () => {
  /*
   * Changed 24 December 2026 (one-source plan, step 4, part 1): how a thing is known is the account's `known` on its item, read from the one
   * owner of proof, so the writer's own "(proven by ...)" on each line is gone; the same proof now reaches it on the item.
   */
  const theItemAsHanded = (content: string) => JSON.parse(content.split('\n').find((l) => l.startsWith('{"items"'))!).items.find((i: any) => i.id === 'i-chemka-1');
  it('before his checklists, Peter\'s line is his word; once a document of his proves it, the writer is told so on the item', async () => {
    const before = await whatTheRiskWriterReads({ prisma: aBed({ lines: [{ ...PETERS_LINE, standing: 'said', anchoredDocumentId: null }] }), anthropic: null } as any, S312, new Date('2027-01-16T05:00:00Z'));
    expect(theItemAsHanded(before!.content)).toMatchObject({ stands: expect.stringMatching(/, as \w+ (?:last )?said/), cameFrom: expect.objectContaining({ said: PETERS_LINE.text }) });

    const after = await whatTheRiskWriterReads({ prisma: aBed({ lines: [{ ...PETERS_LINE, standing: 'proved', anchoredDocumentId: 'd-checklists' }] }), anthropic: null } as any, S312, new Date('2027-01-16T05:30:00Z'));
    expect(theItemAsHanded(after!.content).stands).toMatch(/, and .+ shows it$/);
    /* And the team's reading, which Peter's own risk sentence is written from, says the same. */
    expect(theItemAsHanded(after!.forTheTeam).stands).toMatch(/, and .+ shows it$/);
  });

  it('a line confirmed by the person who received it backs its item, and a line nobody proved leaves it on their word', async () => {
    const confirmed = await whatTheRiskWriterReads({ prisma: aBed({ lines: [{ ...PETERS_LINE, standing: 'proved', confirmedAt: new Date('2027-01-15T12:00:00Z'), anchoredDocumentId: null }] }), anthropic: null } as any, S312, new Date('2027-01-16T05:30:00Z'));
    expect(theItemAsHanded(confirmed!.content).stands).toMatch(/, and .+ shows it$/);
    const nobody = await whatTheRiskWriterReads({ prisma: aBed({ lines: [{ ...PETERS_LINE, standing: null, anchoredDocumentId: null }] }), anthropic: null } as any, S312, new Date('2027-01-16T05:30:00Z'));
    expect(theItemAsHanded(nobody!.content).stands).toMatch(/, as \w+ (?:last )?said/);
  });
});

describe('Worth saying asks for nothing about a proved line (D-12-R8-01)', () => {
  const peter = { who: 'Peter Langat', participantId: 'p-peter', role: null, answeredThisSession: true, waitingOn: [], holdingUp: [], documentsAttached: 1, sessionNumber: 2, totalSessions: 4, scenario: null } as any;
  it('his proved line, kept out by its standing in reports.service, is not called worth getting on record; his document is said instead', () => {
    const read = whatToProbe({ ...peter, concrete: [], concreteWordForWord: [] });
    const said = JSON.stringify(read);
    expect(said).not.toContain('worth getting on record');
    expect(said).toContain('Peter Langat attached a document, so their side can be checked rather than taken on trust.');
  });
});

describe('one pending state for a document still being read and figures still being read (D-12-R8-02, D-03-R8-01)', () => {
  it('Peter\'s checklists, while they are read: Ask is told they came in and are being read, and never to ask for them again', async () => {
    const done = aReadIsUnderWay({ groundId: S312, participantId: 'p-peter', document: 'inspection-checklists.txt' });
    const rows = await theAnswersStillBeingRead(aBed(), S312);
    expect(rows).toEqual([{ checkInId: null, participantId: 'p-peter', firstName: 'Peter', documents: ['inspection-checklists.txt'] }]);
    const forAsk = theAnswersBeingReadForTheModel(rows.map((r) => ({ firstName: r.firstName, label: 'S3-12 Chemka kiosk handover', documents: r.documents })));
    expect(forAsk).toContain('- Peter, in S3-12 Chemka kiosk handover, who sent inspection-checklists.txt, which is still being read against what they said');
    expect(forAsk).toContain('that a document they sent has not been sent, and never ask for it again');
    /* Somebody else reading their own Ask is told nothing of Peter's. */
    expect(await theAnswersStillBeingRead(aBed(), S312, 'p-mercy')).toEqual([]);
    done();
    expect(await theAnswersStillBeingRead(aBed(), S312)).toEqual([]);
  });

  it('a document Peter sent beside an answer still being read is one row, with the answer\'s check-in', async () => {
    const done = aReadIsUnderWay({ groundId: S312, participantId: 'p-peter', document: 'inspection-checklists.txt' });
    const answer = { id: 'c-peter-2', participantId: 'p-peter', writesOwed: null, sessionReport: null, turns: [{ id: 't1', content: 'Here are the signed checklists.' }], participant: { nameGiven: null, user: { firstName: 'Peter' } } };
    expect(await theAnswersStillBeingRead(aBed({ checkIns: [answer] }), S312)).toEqual([{ checkInId: 'c-peter-2', participantId: 'p-peter', firstName: 'Peter', documents: ['inspection-checklists.txt'] }]);
    done();
  });

  it('the risk writer waits for a document being read, and never for figures, whose own read waits for it', async () => {
    const figures = aReadIsUnderWay({ groundId: 'g-r803', participantId: 'p-moses', checkInId: 'c-moses-1' });
    await whenTheDocumentsBeingReadAreDone('g-r803');
    const doc = aReadIsUnderWay({ groundId: 'g-r803', participantId: 'p-moses', document: 'job-cards.pdf' });
    let waited = false;
    const waiting = whenTheDocumentsBeingReadAreDone('g-r803').then(() => { waited = true; });
    await Promise.resolve();
    expect(waited).toBe(false);
    doc();
    await waiting;
    expect(waited).toBe(true);
    figures();
  });

  it('Moses\'s figures, while they are read: his row says they are being read, never that nothing he said can be checked; after, it is his row as before', async () => {
    const done = aReadIsUnderWay({ groundId: 'g-r803', participantId: 'p-moses', checkInId: 'c-moses-1' });
    const pending = await theAnswersStillBeingRead(aBed(), 'g-r803');
    expect(pending.map((r) => r.participantId)).toEqual(['p-moses']);
    const row: PersonRow = { participantId: 'p-moses', who: 'Moses Okwir', target: 15, count: 0, answeredThisRound: true, roundsSoFar: 1, inTheWay: [], saidAnythingCheckable: false, beingRead: true };
    expect(whyThisRow(row, 10)).toBe('being read');
    expect(whatHappened(row, whyThisRow(row, 10), 10)).toBe('Moses Okwir has answered, and Groundwork is reading the answers now. They will show here when it has.');
    done();
    expect(await theAnswersStillBeingRead(aBed(), 'g-r803')).toEqual([]);
    const read = { ...row, beingRead: false, saidAnythingCheckable: true, count: 0 };
    expect(whyThisRow(read, 10)).not.toBe('being read');
  });

  it('Patrick\'s headline says it is being read, never "Nothing has been reported yet"', () => {
    const aim = { id: 'o-1', name: 'Water tanks repaired at Kakumiro health centres', target: 15, count: 0, start: null, direction: null, journeyDirection: 'up' as const, word: null, nothingReported: true };
    expect(theHeadlineQuestion([{ ...aim, beingRead: true }], new Date('2027-03-26'), new Date('2027-01-16'))?.answer).toBe('What people said about it is still being read.');
    expect(theHeadlineQuestion([aim], new Date('2027-03-26'), new Date('2027-01-16'))?.answer).toMatch(/^Nothing has been reported yet\./);
  });
});

/*
 * RETEST 9 (fix plan 9, L1). Day 12, 19 December: the board read Peter's line proved, but Ask and WhatsApp still said "that document did not
 * reach the record" (D-12-R6-01), and his row said "being read" all evening after he re-sent the checklists into his check-in opened again,
 * though nothing was reading it (D-12-R9-01).
 */
describe('Ask and WhatsApp read a proved line from the line, and words in a check-in opened again are read only while their read runs (L1)', () => {
  /* Peter's stored read as the bed held it: the claim kept as "said", its proof "did not reach the record", from before his checklists came. */
  const petersRead = {
    kind: 'assessment', version: 1,
    about: { checkInId: 'c-peter-1', groundId: S312, participantId: 'p-peter', who: 'Peter Langat', isTheLead: false, sessionNumber: 1, endedAt: '2027-01-14T22:47:16.071Z', howItEnded: 'finished by the person' },
    messages: [{ n: 1, turnId: 't1', where: 'check-in', words: 'Inspections are done at Chemka 1 and Chemka 3.' }],
    claims: [{ id: 'r1.claims.0', from: [1], words: 'Inspections are done at Chemka 1 and Chemka 3.', claim: 'Inspections are complete at Chemka 1 and Chemka 3 kiosks.', proof: 'said', proofIs: 'shown by a document they sent', proofNotOnRecord: true, whoMaySee: 'the people in this check-in', saidWordForWord: true }],
  };
  const withLines = (lines: any[]) => {
    const bed = aBed({ checkIns: [{ id: 'c-peter-1', participantId: 'p-peter', sessionReport: petersRead }] });
    bed.recordEntry.findMany = async (q: any) => lines.filter((l) => q?.where?.checkInId?.in?.includes(l.checkInId) && (l.confirmedAt || l.anchoredDocumentId));
    return bed;
  };

  it('Lilian\'s Ask reads "Inspections are done at Chemka 1 and Chemka 3." as proved by his checklists, never as a document that did not reach the record', async () => {
    const { theFactsOnRecord } = await import('./the-facts-on-record');
    const proved = await theFactsOnRecord(withLines([{ checkInId: 'c-peter-1', text: 'Inspections are done at Chemka 1 and Chemka 3.', confirmedAt: null, anchoredDocumentId: 'd-checklists' }]), { groundId: S312, reader: { kind: 'the lead', judgements: false } });
    const claim = proved.find((f) => f.words === 'Inspections are done at Chemka 1 and Chemka 3.')!;
    expect(claim.standing).toBe('proved');
    expect(claim.proved).toBe(true);
    expect(JSON.stringify(proved)).not.toContain('did not reach the record');
    /* Peter reading his own (WhatsApp, My work) reads the same. */
    const his = await theFactsOnRecord(withLines([{ checkInId: 'c-peter-1', text: 'Inspections are done at Chemka 1 and Chemka 3.', confirmedAt: null, anchoredDocumentId: 'd-checklists' }]), { groundId: S312, reader: { kind: 'the person', participantId: 'p-peter' } });
    expect(his.find((f) => f.words === 'Inspections are done at Chemka 1 and Chemka 3.')!.standing).toBe('proved');
  });

  it('before any document proves it, the same claim is still his word, and says its proof did not reach the record', async () => {
    const { theFactsOnRecord } = await import('./the-facts-on-record');
    const said = await theFactsOnRecord(withLines([]), { groundId: S312, reader: { kind: 'the lead', judgements: false } });
    const claim = said.find((f) => f.words === 'Inspections are done at Chemka 1 and Chemka 3.')!;
    expect(claim.standing).toBe('said');
    expect(claim.detail).toContain('did not reach the record');
  });

  it('Peter\'s re-sent checklists in his check-in opened again are not "being read" until the quiet read of it runs, and are while it runs', async () => {
    const reopened = { id: 'c-peter-1', participantId: 'p-peter', status: 'IN_PROGRESS', completedAt: new Date('2027-01-14T22:50:39Z'), writesOwed: null, sessionReport: petersRead, turns: [{ id: 't1', content: 'Inspections are done at Chemka 1 and Chemka 3.' }, { id: 't5', content: 'Lilian, sending the stamped checklists for Chemka 1 and Chemka 3 again.' }], participant: { nameGiven: null, user: { firstName: 'Peter' } } };
    expect(await theAnswersStillBeingRead(aBed({ checkIns: [reopened] }), S312)).toEqual([]);
    const done = aReadIsUnderWay({ groundId: S312, participantId: 'p-peter', checkInId: 'c-peter-1' });
    expect(await theAnswersStillBeingRead(aBed({ checkIns: [reopened] }), S312)).toEqual([{ checkInId: 'c-peter-1', participantId: 'p-peter', firstName: 'Peter', documents: [] }]);
    done();
    /* A check-in closing for the first time, whose read has not landed, is still being read, as before. */
    const closing = { ...reopened, status: 'COMPLETED', completedAt: null };
    expect((await theAnswersStillBeingRead(aBed({ checkIns: [closing] }), S312)).map((r) => r.participantId)).toEqual(['p-peter']);
  });
});

/*
 * WHAT SOMEBODY SAID IS SAID AS THEIR WORD, NEVER AS BEING READ (recording 18, F4.E4). Hajiya Fatima asked about number 2 a minute after Tunde
 * wrote that the packaging machinery was approved, while his update was being read. The block said how to speak of a document being read and
 * nothing of an answer, and she read twice that his "latest update is still being read". Only a document is said as being read.
 */
it('an answer being read is said as their word, and only a document as being read now', () => {
  const said: string = theAnswersBeingReadForTheModel([{ firstName: 'Tunde', label: 'Federal requests' }]);
  expect(said).toContain('Say plainly what they said, as their word. Never say that what they said is being read');
  expect(said).toContain('only a document still being read is said as being read now, once');
});
