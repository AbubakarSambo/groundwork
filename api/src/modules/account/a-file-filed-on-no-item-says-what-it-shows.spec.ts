import { theAccountOf } from './the-account';
import { theAccountForThisReader } from './the-account-for-this-reader';
import { theFactSaid, theItemSaid } from './the-facts-said';

/**
 * A FILE FILED ON NO ONE ITEM STILL SAYS WHAT IT SHOWS (recording 10 of the 21 December demo run, F2.8 and F3.7). Ngozi's list of the bills
 * she follows was read as "It lists the three bills the office is following as at 4 January 2027, their current stages", and filed on no one
 * bill, since it is about all three. The account took what a file shows only from filings on an item, so it said of the list only what kind
 * of file it is, and Hajiya Fatima's snapshot said "Nothing is filed yet that shows where those bills stand". What a file shows is read from
 * its filing, on an item or on none.
 */
const NOW = new Date('2027-01-07T07:39:00Z');
const SHOWS = 'It lists the three bills the Halden Abuja Government Liaison Office is following as at 4 January 2027, their current stages and what is due on each.';

function theNationalAssembly() {
  return {
    ground: { findUnique: jest.fn(async () => ({ id: 'g-assembly', initiatorId: 'u-fatima', peersVisibleToEachOther: false, whoSeesTargets: 'THEIR_OWN', scenario: 'PULSE_CHECK', participants: [{ id: 'p-fatima', userId: 'u-fatima' }, { id: 'p-ngozi', userId: 'u-ngozi' }] })) },
    workItem: { findMany: jest.fn(async () => [{ id: 'w-sugar', groundId: 'g-assembly', kind: 'office item', name: 'National Sugar Development Council (Amendment) Bill 2026', stage: 'Logged', dueAt: new Date('2027-01-08T00:00:00Z'), ownerParticipantId: 'p-ngozi', sourceEntryId: null, createdAt: new Date('2027-01-04T09:18:27Z'), fields: {} }]) },
    checkIn: { findMany: jest.fn(async () => []) },
    recordEntry: { findMany: jest.fn(async () => []) },
    groundDependency: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async ({ where }: any) => (where?.workItemId ? [] : [])) },
    groundDocument: {
      findMany: jest.fn(async () => [{
        id: 'd-bills', participantId: 'p-ngozi', createdAt: new Date('2027-01-04T09:29:36Z'), fileName: 'bills-we-follow.pdf',
        holds: { whatItIs: 'It is a list of National Assembly bills followed by the Halden Abuja Government Liaison Office as at 4 January 2027.' },
        evidence: [{ shows: SHOWS }],
      }]),
    },
  } as any;
}

describe('a file filed on no one item says what it shows (recording 10, F2.8 and F3.7)', () => {
  it('as Hajiya Fatima, who runs the check-in, and as Ngozi, who sent it, the list of bills shows each bill\'s stage', async () => {
    const a = await theAccountOf(theNationalAssembly(), 'g-assembly', NOW);
    expect(a.documents.map((d) => [d.id, d.shows])).toEqual([['d-bills', SHOWS]]);
    const ngozi = theAccountForThisReader(a, { participantId: 'p-ngozi', runsIt: false });
    expect(ngozi.documents.find((d) => d.id === 'd-bills')?.shows).toBe(SHOWS);
  });
});

/*
 * AND IT IS ON EACH ITEM IT SHOWS, AND SAID SO (recording 13, F3.7). The snapshot said the Sugar Development Council bill stood "on Ngozi
 * Eze's word ... and nothing filed", though her list of bills and the hearing invitation are filed in National Assembly, and the emailed
 * report asked Ngozi to file the invitation she had filed. Each item was said "with nothing filed that shows it yet", which says only what
 * is not shown, and a file filed on no one item reached none of them.
 */
describe('a file filed on no one item is said on each item it names (recording 13, F3.7)', () => {
  const NAMES = { get: (pid: string) => (pid === 'p-ngozi' ? 'Ngozi Eze' : pid === 'p-tunde' ? 'Tunde Adeyemi' : null) } as any;
  const who = (pid: string | null | undefined) => (pid === 'p-ngozi' ? 'Ngozi Eze' : pid === 'p-tunde' ? 'Tunde Adeyemi' : null);
  function theOffice() {
    const db = theNationalAssembly();
    db.workItem.findMany = jest.fn(async () => [
      { id: 'w-sugar', groundId: 'g-assembly', kind: 'office item', name: 'National Sugar Development Council (Amendment) Bill 2026', stage: 'Logged', dueAt: new Date('2027-01-08T00:00:00Z'), ownerParticipantId: 'p-ngozi', sourceEntryId: null, createdAt: new Date('2027-01-04T09:18:27Z'), fields: {} },
      { id: 'w-grant', groundId: 'g-assembly', kind: 'office item', name: 'Export Expansion Grant (Amendment) Bill 2026', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-ngozi', sourceEntryId: null, createdAt: new Date('2027-01-04T09:18:27Z'), fields: {} },
      { id: 'w-parts', groundId: 'g-assembly', kind: 'office item', name: 'IDEC on the sugar refinery spare parts', stage: 'Done', dueAt: null, ownerParticipantId: 'p-tunde', sourceEntryId: null, createdAt: new Date('2027-01-04T09:26:20Z'), fields: {} },
    ]);
    db.groundDocument.findMany = jest.fn(async () => [
      { id: 'd-bills', participantId: 'p-ngozi', createdAt: new Date('2027-01-04T09:29:36Z'), fileName: 'bills-we-follow.pdf', holds: { called: 'list of National Assembly bills followed by the Abuja office' },
        content: 'BILLS WE FOLLOW, AS AT 4 JANUARY 2027\nNational Sugar\nDevelopment Council\n(Amendment) Bill 2026\nPublic hearing, House\nCommittee on Industry, 13\nJanuary 2027',
        evidence: [{ id: 'e-bills', shows: SHOWS, workItemId: null }] },
      { id: 'd-letter', participantId: 'p-tunde', createdAt: new Date('2027-01-04T09:26:10Z'), fileName: 'photo sent on 4 January.jpeg', holds: { called: 'acknowledgement letter from the Ministry of Finance for the IDEC application' },
        content: 'We acknowledge your application for the IDEC on the sugar refinery spare parts. It is under review.',
        evidence: [{ id: 'e-letter', shows: 'It is the Ministry of Finance\'s acknowledgement of the IDEC application, under review.', workItemId: null }] },
    ]);
    return db;
  }

  it('Ngozi\'s list is filed on the Sugar Development Council bill it names, and said so, as Hajiya Fatima reads it', async () => {
    const a = await theAccountOf(theOffice(), 'g-assembly', NOW);
    const sugar = theFactSaid({ fact: 'stands', ref: 'w-sugar' }, a, who)!;
    console.log(`THE SUGAR BILL, AS EVERY WRITER IS HANDED IT\n${theItemSaid(a.items.find((i) => i.id === 'w-sugar')!, a, NAMES).join(' ')}`);
    expect(sugar).toContain('is filed on it');
    expect(sugar).not.toContain('nothing filed');
    /* Recording 14, F3: being written down is nobody's claim, so it is never "on Ngozi Eze's word" beside the list that is filed. */
    expect(sugar).toMatch(/^on record, and nobody has said since that it has moved, and .+ is filed on it$/);
    expect(sugar).not.toMatch(/word|nothing said since about it moving/);
    expect(a.items.find((i) => i.id === 'w-sugar')!.files.map((f) => f.documentId)).toEqual(['d-bills']);
  });

  it('the spare parts are said done on Tunde\'s word, with the letter that is filed named', async () => {
    const a = await theAccountOf(theOffice(), 'g-assembly', NOW);
    const parts = theFactSaid({ fact: 'stands', ref: 'w-parts' }, a, who)!;
    console.log(`THE SPARE PARTS, AS EVERY WRITER IS HANDED IT\n${parts}`);
    /* Changed in fix round 29 (D-12-R29-06): the stand names what is filed and no longer judges it against the stage, which called a checklist showing Chemka 1 passed a miss; what the file shows is its own fact. */ expect(parts).toMatch(/^done, as Tunde Adeyemi said, and .+ is filed on it$/);
  });

  /* What everybody reads of an item is never worked out from the words of a file one person kept to themselves. */
  it('a file its sender kept private is not placed on an item by what is written in it', async () => {
    const db = theOffice();
    const every = await db.groundDocument.findMany();
    const kept = every.map((d: any) => (d.id === 'd-bills' ? { ...d, visibility: 'OWN' } : { ...d, visibility: 'OPEN' }));
    db.groundDocument.findMany = jest.fn(async ({ where, select }: any) => {
      const read = kept.filter((d: any) => !where.OR || where.OR.some((o: any) => (o.visibility ? d.visibility === o.visibility : d.participantId === o.participantId)));
      return read.map((d: any) => Object.fromEntries(Object.keys(select).map((k) => [k, d[k]])));
    });
    const a = await theAccountOf(db, 'g-assembly', NOW);
    expect(a.items.find((i) => i.id === 'w-sugar')!.files).toEqual([]);
    expect(a.items.find((i) => i.id === 'w-parts')!.files.map((f) => f.documentId)).toEqual(['d-letter']);
  });

  it('an item no file names is still said with nothing filed', async () => {
    const a = await theAccountOf(theOffice(), 'g-assembly', NOW);
    expect(theFactSaid({ fact: 'stands', ref: 'w-grant' }, a, who)).toContain('with nothing filed that shows it yet');
  });

  /* Hafsah, 26 December 2026: this one account is every reader's, so the words of a file kept private are never read into it. */
  it('a file its sender kept private is not found on an item by its own words, for anybody', async () => {
    const db = theOffice();
    const files = await db.groundDocument.findMany();
    const asked: any[] = [];
    db.groundDocument.findMany = jest.fn(async ({ where, select }: any) => { if (select?.content) { asked.push(where); return files.filter((f: any) => f.id !== 'd-bills'); } return files.map(({ content: _words, ...f }: any) => f); });
    const a = await theAccountOf(db, 'g-assembly', NOW);
    expect(a.items.find((i) => i.id === 'w-sugar')!.files).toEqual([]);
    expect(a.items.find((i) => i.id === 'w-parts')!.files.map((f) => f.documentId)).toEqual(['d-letter']);
    expect(asked.length).toBeGreaterThan(0);
    for (const where of asked) expect(JSON.stringify(where)).toContain('"visibility":"OPEN"');
  });
});
