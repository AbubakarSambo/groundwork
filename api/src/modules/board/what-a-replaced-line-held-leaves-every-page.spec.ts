import { readFileSync } from 'fs';
import { join } from 'path';
import { BoardListener } from './board.listener';
import { theRecordsPrompt } from './the-kind-of-work';
import { withWhatACorrectionSettled, theCorrectionsByALaterWord } from '../reports/a-correction-is-their-latest-word';

/**
 * WHAT A REPLACED OR DISOWNED LINE HELD LEAVES EVERY PAGE (20-day run, retest 19; fix plan 19, Y1).
 *
 * - D-02-R14-09: D2U2's board summary still read "In the week of 11 January, you counted 58 sealed containers while Hamid Qureshi counted
 *   60", from Achieng's replaced "Hamid is on 58 containers.". The board served the report through the one serve-time cleaner
 *   (withWhatACorrectionSettled) only on Release 1's sales board, and the writer stored only the differences and the judgement through it.
 * - D-08-R19-01: Money in and out showed "38,000" over "The printer quote is 36,500 shillings rather than 38,000 shillings.": the item was
 *   named from Salim's line his "The quote is 36,500 shillings, not 38,000." replaced, and a reading never gave an item its name again.
 * - D-12-R19-01: the bank account milestone stayed delivered after Ruth said the letter behind it is not the committee's.
 */
const ACHIENG = 'p-achieng';
const HAMID = 'p-hamid';

describe('D2U2: the summary stored before the correction is served with nothing that stands on the 58', () => {
  const corrections = theCorrectionsByALaterWord([
    { participantId: ACHIENG, text: 'Hamid is on 58 containers.', replacedAt: new Date('2027-01-17T16:03:24Z') },
    { participantId: ACHIENG, text: 'Hamid has hit all 60 containers.', replacedAt: null },
    { participantId: HAMID, text: 'The last truck went through the gate on Wednesday 13 January, so it is 60.', replacedAt: null },
  ]);
  /* As stored on 18 January, in labels. */
  const stored = {
    sharedPicture: 'All nine people have answered. In the week of 11 January, the initiator counted 58 sealed containers while Participant A counted 60, and the initiator counted 4 hours of reefer downtime while Participant C counted under half an hour. Five board items remain open.',
    theOpening: 'In the week of 11 January, the initiator counted 58 sealed containers while Participant A counted 60, and the initiator counted 4 hours of reefer downtime while Participant C counted under half an hour.',
    findings: [{ text: 'In the week of 11 January, the initiator reported 58 sealed containers and Participant A reported 60. The yard gate scanner came back at midday.' }],
  };
  it('every part a reader reads leaves the 58 out, and keeps the rest word for word', () => {
    const { report } = withWhatACorrectionSettled(stored, corrections, () => null);
    expect(JSON.stringify(report)).not.toMatch(/\b58\b/);
    expect(report.sharedPicture).toBe('All nine people have answered. Five board items remain open.');
    expect(report.findings[0].text).toBe('The yard gate scanner came back at midday.');
  });

  it('every board serves the report through the cleaner, not only Release 1\'s sales board', () => {
    const src = readFileSync(join(__dirname, 'board.service.ts'), 'utf8');
    const at = src.indexOf('const settled = withWhatACorrectionSettled(');
    const salesBlock = src.indexOf('if (releaseOne && isASalesKind((ground as any).kindOfWork) && (ground as any).report');
    const salesBlockEnds = src.indexOf('\n    }\n', salesBlock);
    expect(at).toBeGreaterThan(salesBlockEnds);
  });

  it('the writer stores the whole report through the cleaner, the summary and the opening included', () => {
    const src = readFileSync(join(__dirname, '../reports/reports.service.ts'), 'utf8');
    const call = src.slice(src.indexOf('const settled = withWhatACorrectionSettled('), src.indexOf('corrections, whoIs,'));
    for (const part of ['sharedPicture', 'theOpening', 'agreements', 'divergences', 'findings', 'theJudgement', 'overTime', 'inferences']) expect(call).toContain(part);
  });
});

describe('R9-08: an item this check-in made takes its name again from the reading that owns it', () => {
  const SALIM = 'p-salim';
  const LINES_NOW = [
    { id: 'e-36500', text: 'The quote is 36,500 shillings, not 38,000.', participantId: SALIM, createdAt: new Date('2027-01-18T14:47:11Z'), anchoredDocumentId: null, standing: 'said' },
  ];
  function theBed(items: any[], LINES = LINES_NOW) {
    return {
      ground: { findUnique: jest.fn(async () => ({ kindOfWork: 'a funded project', workStages: null, organizationId: null, brief: 'The Shela Dunes brochure.', participants: [{ id: SALIM, partyType: 'MEMBER', user: { firstName: 'Salim', lastName: 'Abdalla' } }] })) },
      checkIn: { findMany: jest.fn(async () => [{ id: 'c-salim' }]), findUnique: jest.fn(async () => ({ participantId: SALIM })) },
      recordEntry: {
        findMany: jest.fn(async ({ where }: any) => {
          if (where?.OR) return [{ id: 'e-38000' }, ...LINES.map((l) => ({ id: l.id }))];
          return where?.checkInId === 'c-salim' ? LINES : [];
        }),
        findUnique: jest.fn(async () => ({ participantId: SALIM })),
      },
      workItem: {
        findMany: jest.fn(async () => items.map((i) => ({ ...i }))),
        create: jest.fn(async ({ data }: any) => { const made = { id: `w-${items.length + 1}`, ...data }; items.push(made); return made; }),
        update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
        delete: jest.fn(async ({ where }: any) => { items.splice(items.findIndex((i) => i.id === where.id), 1); }),
      },
      itemEvidence: { findMany: jest.fn(async () => []) },
    } as any;
  }

  it('"38,000", named from the line Salim replaced, is named as his current line names it', async () => {
    const items = [{ id: 'w-quote', kind: 'money', name: '38,000', stage: null, dueAt: null, sourceEntryId: 'e-38000', ownerParticipantId: SALIM, fields: {} }];
    const extract = jest.fn(async () => ({ records: [{ lineId: 'e-36500', kind: 'money', name: '36,500 shillings', sameAs: 'w-quote', details: [{ label: 'Amount', value: 'The printer quote is 36,500 shillings.' }] }] }));
    await new BoardListener(theBed(items), { extract } as any).onKindOfWorkRead({ groundId: 'g-r9-08', checkInId: 'c-salim' } as any);
    expect(items).toHaveLength(1);
    expect(items[0].name).toBe('36,500 shillings');
    expect((items[0].fields as any).Amount).toBe('The printer quote is 36,500 shillings.');
  });

  it('a name the line does not say, and an item another check-in made, keep the name on record', async () => {
    const own = [{ id: 'w-quote', kind: 'money', name: '38,000', stage: null, dueAt: null, sourceEntryId: 'e-38000', ownerParticipantId: SALIM, fields: {} }];
    const words = jest.fn(async () => ({ records: [{ lineId: 'e-36500', kind: 'money', name: 'printer quote', sameAs: 'w-quote' }] }));
    await new BoardListener(theBed(own), { extract: words } as any).onKindOfWorkRead({ groundId: 'g-r9-08', checkInId: 'c-salim' } as any);
    expect(own[0].name).toBe('38,000');
    const items = [{ id: 'w-quote', kind: 'money', name: 'printer quote', stage: null, dueAt: null, sourceEntryId: 'e-elsewhere', ownerParticipantId: SALIM, fields: {} }];
    const extract = jest.fn(async () => ({ records: [{ lineId: 'e-36500', kind: 'money', name: 'The quote', sameAs: 'w-quote' }] }));
    await new BoardListener(theBed(items), { extract } as any).onKindOfWorkRead({ groundId: 'g-r9-08', checkInId: 'c-salim' } as any);
    expect(items[0].name).toBe('printer quote');
  });

  /* Recording 13, F2.3: Tunde's "The packaging machinery application and the shipment are right." was read as about the spare parts IDEC, and
     the item was renamed "shipment", though the line it was named from still stood. */
  it('a later line of the owner\'s never renames an item whose own line still stands', async () => {
    const lines = [
      { id: 'e-letter', text: 'This is the ministry\'s letter for our IDEC on the sugar refinery spare parts.', participantId: SALIM, createdAt: new Date('2027-01-04T09:26:10Z'), anchoredDocumentId: null, standing: 'said' },
      { id: 'e-rest', text: 'Yes, the rest is right. The packaging machinery application and the shipment are right.', participantId: SALIM, createdAt: new Date('2027-01-04T09:31:00Z'), anchoredDocumentId: null, standing: 'said' },
    ];
    const items = [{ id: 'w-idec', kind: 'money', name: 'IDEC on the sugar refinery spare parts', stage: null, dueAt: null, sourceEntryId: 'e-letter', ownerParticipantId: SALIM, fields: {} }];
    const extract = jest.fn(async () => ({ records: [
      { lineId: 'e-letter', kind: 'money', name: 'IDEC on the sugar refinery spare parts', sameAs: 'w-idec' },
      { lineId: 'e-rest', kind: 'money', name: 'shipment', sameAs: 'w-idec' },
    ] }));
    await new BoardListener(theBed(items, lines), { extract } as any).onKindOfWorkRead({ groundId: 'g-federal', checkInId: 'c-salim' } as any);
    expect(items[0].name).toBe('IDEC on the sugar refinery spare parts');
  });
});

describe('S3-12: a document somebody says is not what it says it is shows nothing about where its thing stands', () => {
  it('the reading that gives each item its stage is told so', () => {
    expect(theRecordsPrompt('a funded project' as any)).toContain(
      'or somebody says the document behind it is not what it says it is (not theirs, never seen, from somewhere else): then that document shows nothing about where the thing stands',
    );
  });
});
