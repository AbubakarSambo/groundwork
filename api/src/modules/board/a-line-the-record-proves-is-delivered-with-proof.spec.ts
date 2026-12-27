import { whatTheyDelivered } from './what-the-lead-reads-about-each-person';

/**
 * A LINE THE RECORD PROVES IS DELIVERED WITH PROOF, WHATEVER ITS WORDS (20-day run, retest 7, D-12-R3-02).
 *
 * On S3-12 Mercy Jeptoo said "the committee opened its account at the Kabarnet branch of the cooperative bank on Wednesday." and sent the
 * branch's stamped letter, which proved it. Lilian's short board still said "Nothing delivered with proof yet. Nothing Mercy said was paid,
 * signed or done is on record yet.", because only a line worded as a sale or a payment was read. Read as Lilian is served Mercy's part.
 */
const stored = (claims: any[] = []) => ({ groundId: 'g-s312', record: { claims, promises: [], changes: [], focus: [], blockers: [], checkIns: [], summary: {} }, coaching: [] }) as any;

describe("Mercy's part of Lilian's board", () => {
  it('her proved line is something she delivered, with the letter that shows it', () => {
    const d = whatTheyDelivered({
      participantId: 'p-mercy', name: 'Mercy', role: null, kind: 'matter' as any, board: null, stored: stored(),
      proved: [{ lineId: 'l-account', said: 'The committee opened its account at the Kabarnet branch of the cooperative bank on Wednesday.', on: 'Friday 15 January', proved: 'by a document' as const }],
    });
    expect(d.proven).toEqual(['On Friday 15 January Mercy said “The committee opened its account at the Kabarnet branch of the cooperative bank on Wednesday.” A document Mercy added shows it.']);
    expect(d.empty).toBeNull();
  });

  it('a line already read as a claim is said once', () => {
    const claim = { lineId: 'l-paid', on: 'Friday 15 January', said: 'The committee paid the deposit.', proven: true, proofSays: 'A document you added', takenBack: null, kind: 'payment' };
    const d = whatTheyDelivered({
      participantId: 'p-mercy', name: 'Mercy', role: null, kind: 'matter' as any, board: null, stored: stored([claim]),
      proved: [{ lineId: 'l-paid', said: 'The committee paid the deposit.', on: 'Friday 15 January', proved: 'by a document' as const }],
    });
    expect(d.proven).toHaveLength(1);
  });

  it('with nothing proved and nothing said, the part says so', () => {
    const d = whatTheyDelivered({ participantId: 'p-peter', name: 'Peter', role: null, kind: 'matter' as any, board: null, stored: stored(), proved: [] });
    expect(d.empty).toBe('Peter has not said that anything was paid, signed or done yet.');
  });
});

/**
 * PROOF IS COUNTED BY THING, FROM THE ONE OWNER (fix plan 14, T4: D-12-R14-05). Peter read "3 delivered with proof" on Your team and "5" in
 * the weekly report, with four proved lines all resting on the one checklist file he sent three times; Mercy read 11, eight of them one bank
 * letter sent again. Played from S3-12's record: the lines, the documents they rest on and the items those documents are filed on.
 */
import { theThingsProved } from './the-proof-on-each-item';

describe('what each person proved, one thing per proof', () => {
  const at = (h: number) => new Date(Date.UTC(2027, 0, 15, h));
  const line = (id: string, participantId: string, doc: string | null, h: number) => ({ id, participantId, anchoredDocumentId: doc, createdAt: at(h) });
  const LINES = [
    line('p-done', 'peter', 'd-check', 1), line('p-signed', 'peter', 'd-check', 2), line('p-again', 'peter', 'd-check', 3), line('p-clerk', 'peter', 'd-check', 4),
    line('m-have', 'mercy', 'd-letter-1', 1), line('m-opened', 'mercy', 'd-letter-1', 1), line('m-again-1', 'mercy', 'd-letter-2', 5), line('m-again-2', 'mercy', 'd-letter-2', 6),
    line('m-minutes', 'mercy', 'd-minutes', 7), line('m-training', 'mercy', 'd-register', 8),
  ];
  const FILED = [
    { documentId: 'd-letter-1', workItemId: 'w-account' }, { documentId: 'd-letter-2', workItemId: 'w-account' },
    { documentId: 'd-minutes', workItemId: 'w-minutes' }, { documentId: 'd-register', workItemId: 'w-training' },
  ];

  it('Peter proved one thing and Mercy three: a file sent again, or a second copy filed on the same item, is the same proof', () => {
    const things = theThingsProved(LINES, FILED, []);
    expect(things.get('peter')).toEqual([['p-done', 'p-signed', 'p-again', 'p-clerk']]);
    expect(things.get('mercy')).toEqual([['m-have', 'm-opened', 'm-again-1', 'm-again-2'], ['m-minutes'], ['m-training']]);
  });

  it('a line a colleague confirmed, with no document, is one thing with the items made from it', () => {
    const things = theThingsProved([line('c-1', 'amani', null, 1), line('c-2', 'amani', null, 2)], [], [{ id: 'w-1', sourceEntryId: 'c-1' }]);
    expect(things.get('amani')).toEqual([['c-1'], ['c-2']]);
  });

  it('Lilian reads "1 delivered with proof" for Peter, said once, however many lines rest on his checklist', () => {
    const d = whatTheyDelivered({
      participantId: 'peter', name: 'Peter', role: null, kind: 'matter' as any, board: null,
      stored: stored([{ lineId: 'p-signed', on: 'Saturday 16 January', said: 'Here are the signed checklists for Chemka 1 and Chemka 3, both passed.', proven: true, proofSays: 'A document you added', takenBack: null }]),
      proved: [{ lineId: 'p-done', lineIds: ['p-done', 'p-signed', 'p-again', 'p-clerk'], said: 'Inspections are done at Chemka 1 and Chemka 3.', on: 'Thursday 14 January', proved: 'by a document' as const }],
    });
    expect(d.proven).toHaveLength(1);
    expect(d.proven[0]).toContain('Here are the signed checklists for Chemka 1 and Chemka 3, both passed.');
  });

  /*
   * D-12-R14-05 (fix plan 15, U4): Your team said "1 delivered with proof" for Peter while the weekly report and Ask counted two things,
   * because his stored record marked a claim on the second thing as not proved. A thing the owner proved is proved, whatever that mark.
   */
  it('Lilian reads the things the owner counts for Peter, whatever his stored record marked', () => {
    const d = whatTheyDelivered({
      participantId: 'peter', name: 'Peter', role: null, kind: 'matter' as any, board: null,
      stored: stored([
        { lineId: 'p-signed', on: 'Saturday 16 January', said: 'Here are the signed checklists for Chemka 1 and Chemka 3, both passed.', proven: true, proofSays: 'A document you added', takenBack: null },
        { lineId: 'p-clerk', on: 'Sunday 17 January', said: 'The clerk of works signed the Chemka 2 pass.', proven: false, proofSays: null, takenBack: null },
        { lineId: 'p-valve', on: 'Sunday 17 January', said: 'The new valve is fitted at Chemka 2.', proven: false, proofSays: null, takenBack: null },
      ]),
      proved: [
        { lineId: 'p-done', lineIds: ['p-done', 'p-signed'], said: 'Inspections are done at Chemka 1 and Chemka 3.', on: 'Thursday 14 January', proved: 'by a document' as const },
        { lineId: 'p-clerk', said: 'The clerk of works signed the Chemka 2 pass.', on: 'Sunday 17 January', proved: 'by the person who received it' as const },
      ],
    });
    expect(d.proven).toHaveLength(2);
    expect(d.proven.join(' ')).toContain('The clerk of works signed the Chemka 2 pass.');
    expect(d.onlySaid).toHaveLength(1);
    expect(d.onlySaid[0]).toContain('The new valve is fitted at Chemka 2.');
    expect(d.onlySaid[0]).not.toMatch(/shows it\./);
  });
});
