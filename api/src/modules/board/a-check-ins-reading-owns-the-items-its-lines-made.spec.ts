import { BoardListener } from './board.listener';
import { theProjectBoard } from './release-5-projects';
import { whenAMilestoneIsPaid } from './when-a-milestone-is-paid';
import { withWhatTheLeadSet } from './what-the-lead-set-stays-set';

/**
 * EACH READING OF A CHECK-IN OWNS THE ITEMS ITS LINES MADE (fix plan 12, P3: D-03-R12-01, D-08-R12-04, D-03-R10-03).
 *
 * Items were only ever added to. Ruth's incident kept "Fridges working fine: 1" and "Fridges with a problem: 0" through every later read,
 * because a read merged its details over the old ones. Zawadi's plan kept "sunset photos" and "both pages" as milestones beside the pages
 * after a read that no longer gave them. Florence's "Kasiina" kept the day of a visit as its due day, because a read that gave no day left
 * the old one. A check-in read again now gives its own items whole: what it no longer gives is not kept.
 */
const RUTH = 'p-ruth';
const LINES = [
  { id: 'e-fix', text: 'The technician came on Wednesday and the Kigulya fridge is holding 4 degrees again. I moved the vaccines back from Bulima this morning.', participantId: RUTH, createdAt: new Date('2027-01-16T09:00:00Z'), anchoredDocumentId: null, standing: 'said' },
  { id: 'e-visit', text: 'I visit Kasiina on Tuesday with the district engineer.', participantId: RUTH, createdAt: new Date('2027-01-16T09:01:00Z'), anchoredDocumentId: null, standing: 'said' },
];

function theBed(items: any[], evidence: any[] = []) {
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({ kindOfWork: 'distribution operations', workStages: null, organizationId: null, brief: 'Each Thursday you tell Patrick how the cold chain fridges at the Masindi clinics are doing.', participants: [{ id: RUTH, partyType: 'MEMBER', user: { firstName: 'Ruth', lastName: 'Namubiru' } }] })) },
    checkIn: { findMany: jest.fn(async () => [{ id: 'c-ruth' }]), findUnique: jest.fn(async () => null) },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => (where?.checkInId === 'c-ruth' ? LINES : [])), findUnique: jest.fn(async () => null) },
    workItem: {
      findMany: jest.fn(async () => items.map((i) => ({ ...i }))),
      create: jest.fn(async ({ data }: any) => { const made = { id: `w-${items.length + 1}`, ...data }; items.push(made); return made; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
      delete: jest.fn(async ({ where }: any) => { const at = items.findIndex((i) => i.id === where.id); items.splice(at, 1); }),
    },
    itemEvidence: { findMany: jest.fn(async () => evidence) },
  };
  return prisma;
}

describe('an item made from a line their later word replaced is read again by that later check-in (fix plan 17, W1: D-02-R17-07)', () => {
  it('D2U2: "Overtime, 815 dollars", made from Achieng\'s replaced line, is not kept when her later reading no longer gives it', async () => {
    const items = [
      { id: 'w-overtime', kind: 'incident', name: 'Overtime', stage: null, dueAt: null, sourceEntryId: 'e-815', ownerParticipantId: RUTH, fields: { Impact: '815 dollars' } },
      { id: 'w-fridge', kind: 'incident', name: 'the fridge at Kigulya clinic', stage: null, dueAt: null, sourceEntryId: 'e-fix', ownerParticipantId: RUTH, fields: {} },
    ];
    const prisma = theBed(items);
    prisma.checkIn.findUnique = jest.fn(async () => ({ participantId: RUTH }));
    const replaced = { id: 'e-815', text: 'overtime was 815 dollars.', participantId: RUTH, createdAt: new Date('2027-01-15T09:00:00Z'), replacedAt: new Date('2027-01-16T09:00:00Z') };
    prisma.recordEntry.findMany = jest.fn(async ({ where }: any) => {
      if (where?.OR) return [...LINES, replaced].filter((l: any) => where.OR.some((w: any) => (w.checkInId ? LINES.includes(l as any) : w.participantId === l.participantId && l.replacedAt)));
      return where?.checkInId === 'c-ruth' ? LINES : [];
    });
    const extract = jest.fn(async () => ({ records: [{ lineId: 'e-fix', kind: 'incident', name: 'the fridge at Kigulya clinic', sameAs: 'w-fridge' }] }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-d2u2' });
    /* The reader is given only current lines to read: the replaced one is never a line it gives a record for. */
    expect(String((extract.mock.calls[0] as any[])[1][0].content)).not.toContain('815');
    expect(items.map((i) => i.name)).toEqual(['the fridge at Kigulya clinic']);
    expect(prisma.recordEntry.findMany.mock.calls.some(([a]: any) => a?.where?.checkInId === 'c-ruth' && a.where.replacedAt === null)).toBe(true);
  });
});

describe('what was said of a deal stays on it until something else is said (the Busara run, B2.3)', () => {
  const from = (entryId: string, on: string) => ({ kind: 'a line', entryId, documentId: null, by: RUTH, on });
  const EARLY = { id: 'e-early', checkInId: 'c-1', text: 'Early talks with Savanna Trust about a savings groups study in Uganda. It is around $180,000. We could sign in October.', participantId: RUTH, createdAt: new Date('2027-10-05T07:03:21Z') };
  const SENT = { id: 'e-sent', checkInId: 'c-ruth', text: 'We sent Savanna Trust the proposal on Monday.', participantId: RUTH, createdAt: new Date('2027-10-12T07:00:09Z'), anchoredDocumentId: null, standing: 'said' };
  const SAME = { ...SENT, id: 'e-same', text: 'Nothing else has changed.' };
  const theDeal = (sourceEntryId: string) => ({ id: 'w-deal', kind: 'deal', name: 'Savanna Trust', stage: 'Need established', dueAt: null, sourceEntryId, ownerParticipantId: RUTH, createdAt: EARLY.createdAt,
    fields: { Need: 'a savings groups study', Country: 'Uganda', Value: 'around $180,000', 'Could sign': 'October', 'Next step': 'Ruth will send the proposal on Monday 11 October.',
      _from: Object.fromEntries([['Need', 'a savings groups study'], ['Country', 'Uganda'], ['Value', 'around $180,000'], ['Could sign', 'October'], ['Next step', 'Ruth will send the proposal on Monday 11 October.']].map(([k, value]) => [k, [{ value, from: from('e-early', '2027-10-05T07:03:21.000Z') }]])) } });
  const read = async (item: any, replaced: boolean, answer: any) => {
    const items = [item];
    const prisma = theBed(items);
    prisma.ground.findUnique = jest.fn(async () => ({ kindOfWork: 'sales team', workStages: null, organizationId: null, brief: 'Sales.', participants: [{ id: RUTH, partyType: 'INITIATOR', user: { firstName: 'Ruth', lastName: 'Namubiru' } }] }));
    prisma.checkIn.findUnique = jest.fn(async () => ({ participantId: RUTH }));
    prisma.recordEntry.findMany = jest.fn(async ({ where }: any) => (where?.OR?.[0]?.checkInId === 'c-ruth' ? [SENT, SAME, ...(replaced ? [EARLY] : [])] : where?.checkInId === 'c-ruth' ? [SENT, SAME] : []));
    await new BoardListener(prisma, { extract: jest.fn(async () => answer) } as any).onKindOfWorkRead({ groundId: 'g-sales' });
    return items;
  };
  const ALL = { Need: 'a savings groups study', Country: 'Uganda', Value: 'around $180,000', 'Could sign': 'October' };

  it.each([['made from this week\'s line', 'e-sent', false], ['made from the first line, which a later word replaced', 'e-early', true]])('keeps its topic, country, amount and signing month when the next week only says the proposal went out (%s)', async (_how, source, replaced) => {
    const [deal] = await read(theDeal(source as string), replaced as boolean, {
      records: [{ lineId: 'e-sent', kind: 'deal', name: 'Savanna Trust', stage: 'Quoted', sameAs: 'w-deal' }],
      noLongerSaid: [{ id: 'w-deal', labels: ['Next step', 'Next step by'] }],
    });
    expect(deal.stage).toBe('Quoted');
    expect(deal.fields).toMatchObject(ALL);
    expect(deal.fields['Next step']).toBeUndefined();
  });

  it('takes the new amount when one is said, and keeps the rest', async () => {
    const line = SENT.text;
    SENT.text = 'We sent Savanna Trust the proposal on Monday, for $150,000.';
    try {
      const [deal] = await read(theDeal('e-sent'), false, { records: [{ lineId: 'e-sent', kind: 'deal', name: 'Savanna Trust', stage: 'Quoted', sameAs: 'w-deal', details: [{ label: 'Value', value: '$150,000' }] }] });
      expect(deal.fields).toMatchObject({ ...ALL, Value: '$150,000' });
    } finally { SENT.text = line; }
  });

  it('is still on record when a reading of this week gives nothing about it', async () => {
    const [deal] = await read(theDeal('e-sent'), false, { records: [] });
    expect(deal?.fields).toMatchObject(ALL);
  });
});

describe('a detail on record that only replaced lines said is no longer kept (fix plan 18, X3: D-02-R18-02)', () => {
  it('D2U2: the reefer incident, made from another line, loses "Downtime 6 hours" once every 6-hour line was replaced, and keeps the rest', async () => {
    const items = [
      { id: 'w-reefer', kind: 'incident', name: 'two late reefer vessels on Monday night', stage: null, dueAt: null, sourceEntryId: 'e-vessels', ownerParticipantId: RUTH,
        fields: { Cause: 'The two reefer vessels came in late on Monday night.', Downtime: '6 hours', _risk: { key: 'r' } } },
      { id: 'w-fridge', kind: 'incident', name: 'the fridge at Kigulya clinic', stage: null, dueAt: null, sourceEntryId: 'e-fix', ownerParticipantId: RUTH, fields: {} },
    ];
    const prisma = theBed(items);
    const vessels = { id: 'e-vessels', text: 'two vessels bunched up on Tuesday.', participantId: RUTH, createdAt: new Date('2027-01-15T08:03:00Z'), replacedAt: null };
    const sixHours = { id: 'e-6', text: 'She knows, she had 6 hours this week because of the vessels.', participantId: RUTH, createdAt: new Date('2027-01-14T09:11:00Z'), replacedAt: new Date('2027-01-17T16:00:00Z') };
    prisma.recordEntry.findMany = jest.fn(async ({ where }: any) => {
      if (where?.checkInId === 'c-ruth') return LINES;
      /* The other check-ins' lines are read with the lines taken back, in one read (retest 24, DD4: two reads made one). */
      if (where?.checkInId?.not || where?.OR?.some((o: any) => o?.checkInId?.not)) return [vessels, sixHours].filter((l) => where.replacedAt !== null || !l.replacedAt);
      return [];
    });
    const extract = jest.fn(async () => ({
      records: [{ lineId: 'e-fix', kind: 'incident', name: 'the fridge at Kigulya clinic', sameAs: 'w-fridge' }],
      noLongerSaid: [{ id: 'w-reefer', labels: ['Downtime', '_risk'] }],
    }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-d2u2' });
    const asked = String((extract.mock.calls[0] as any[])[1][0].content);
    /* The replaced line is given apart, as no longer true, never among the lines to read. */
    expect(asked).toContain('Lines the same person later took back, or replaced with a newer word, so what they took back or changed is no longer true');
    expect(asked).toContain('Ruth Namubiru had said: She knows, she had 6 hours this week because of the vessels.');
    expect(asked.split('Lines the same person later took back')[0]).not.toContain('6 hours this week');
    const reefer = items.find((i) => i.id === 'w-reefer')!;
    /* CHANGED 31 December 2026: the risk written from the detail goes with it and is written again. Kept, it was read back to its own writer, and Batch 8 still had 4,200,000 at stake nine minutes after Halima took it back. */
    expect(reefer.fields).toEqual({ Cause: 'The two reefer vessels came in late on Monday night.' });
  });
});

describe('a check-in read again gives its own items whole', () => {
  it('a value keeps its place on a detail only while a reading ties its line to that item (the 21 December demo run, F5.E5)', async () => {
    /* An older reading tied Ruth's visit line to the fridge; read again, the visit line is about Kasiina alone, so the fridge's place no
       longer lists what the visit line said. And a detail the reading says is no longer said leaves its sources with it. */
    const from = (entryId: string) => ({ kind: 'a line', entryId, documentId: null, by: RUTH, on: null });
    const items = [
      { id: 'w-fridge', kind: 'incident', name: 'the fridge at Kigulya clinic', stage: null, dueAt: null, sourceEntryId: 'e-fix', ownerParticipantId: RUTH,
        fields: { Place: 'Kigulya clinic', _from: { Place: [{ value: 'Kigulya clinic', from: from('e-fix') }, { value: 'Kasiina', from: from('e-visit') }] } } },
      { id: 'w-reefer', kind: 'incident', name: 'two late reefer vessels', stage: null, dueAt: null, sourceEntryId: 'e-vessels', ownerParticipantId: RUTH,
        fields: { Cause: 'The vessels came in late.', Downtime: '6 hours', _from: { Cause: [{ value: 'The vessels came in late.', from: from('e-vessels') }], Downtime: [{ value: '6 hours', from: from('e-6') }] } } },
    ];
    const prisma = theBed(items);
    const extract = jest.fn(async () => ({
      records: [
        { lineId: 'e-fix', kind: 'incident', name: 'the fridge at Kigulya clinic', sameAs: 'w-fridge', details: [{ label: 'Place', value: 'Kigulya clinic' }] },
        { lineId: 'e-visit', kind: 'incident', name: 'Kasiina', details: [{ label: 'Place', value: 'Kasiina' }] },
      ],
      noLongerSaid: [{ id: 'w-reefer', labels: ['Downtime'] }],
    }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-f5-e5' });
    const fridge = items.find((i) => i.id === 'w-fridge')!;
    expect(fridge.fields._from).toEqual({ Place: [{ value: 'Kigulya clinic', from: expect.objectContaining({ entryId: 'e-fix' }) }] });
    expect(items.find((i) => i.id === 'w-reefer')!.fields).toEqual({ Cause: 'The vessels came in late.', _from: { Cause: [{ value: 'The vessels came in late.', from: from('e-vessels') }] } });
  });

  it('Ruth\'s fridge keeps only the details this reading gives, never the counts an older reading invented', async () => {
    const items = [
      { id: 'w-fridge', kind: 'incident', name: 'the fridge at Kigulya clinic', stage: null, dueAt: null, sourceEntryId: 'e-fix', ownerParticipantId: RUTH,
        fields: { Fix: 'The technician came on Wednesday.', 'Fridges working fine': '1', 'Fridges with a problem': '0', _risk: { key: 'r' } } },
    ];
    const prisma = theBed(items);
    const extract = jest.fn(async () => ({ records: [{ lineId: 'e-fix', kind: 'incident', name: 'the fridge at Kigulya clinic', sameAs: 'w-fridge', details: [{ label: 'Fix', value: 'The technician came on Wednesday and the fridge holds 4 degrees again.' }] }] }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-r4-03' });
    const asked = String((extract.mock.calls[0] as any[])[1][0].content);
    /* The reader never sees the old counts, nor Patrick's questions. */
    expect(asked).not.toContain('Fridges working fine');
    expect(asked).toContain("What the check-in is for, in the lead's own words: Each Thursday you tell Patrick");
    const fridge = items.find((i) => i.id === 'w-fridge')!;
    console.log(`RUTH'S FRIDGE, AFTER THE READ\n${JSON.stringify(fridge.fields)}`);
    /* Changed 23 December 2026 (one-source plan, step 1, part 5): each detail is kept with the line it came from, under `_from`; the old
       reading's counts are gone from both. */
    const fix = 'The technician came on Wednesday and the fridge holds 4 degrees again.';
    expect(fridge.fields).toEqual({ Fix: fix, _risk: { key: 'r' }, _from: { Fix: [{ value: fix, from: expect.objectContaining({ kind: 'a line', entryId: 'e-fix', by: 'p-ruth' }) }] } });
  });

  it('an item this check-in made that the reading no longer gives is not kept, and a visit\'s day is no item\'s due day', async () => {
    const items = [
      { id: 'w-fridge', kind: 'incident', name: 'the fridge at Kigulya clinic', stage: null, dueAt: null, sourceEntryId: 'e-fix', ownerParticipantId: RUTH, fields: {} },
      { id: 'w-kasiina', kind: 'incident', name: 'Kasiina', stage: null, dueAt: new Date('2027-01-19T00:00:00Z'), sourceEntryId: 'e-visit', ownerParticipantId: RUTH, fields: {} },
      /* Said in another check-in: this reading does not own it. */
      { id: 'w-other', kind: 'incident', name: 'Bulima fridge', stage: null, dueAt: null, sourceEntryId: 'e-elsewhere', ownerParticipantId: RUTH, fields: {} },
      /* Added on the board by the lead: no line, so no reading owns it. */
      { id: 'w-lead', kind: 'incident', name: 'Spare thermostat', stage: null, dueAt: null, sourceEntryId: null, ownerParticipantId: null, fields: {} },
    ];
    const prisma = theBed(items);
    const extract = jest.fn(async () => ({ records: [{ lineId: 'e-fix', kind: 'incident', name: 'the fridge at Kigulya clinic', sameAs: 'w-fridge' }] }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-r4-03' });
    expect(items.map((i) => i.name)).toEqual(['the fridge at Kigulya clinic', 'Bulima fridge', 'Spare thermostat']);
  });

  it('a reading that gives nothing still lets go of what it no longer gives, but one with a document filed on it stays', async () => {
    const items = [
      { id: 'w-kasiina', kind: 'incident', name: 'Kasiina', stage: null, dueAt: new Date('2027-01-19T00:00:00Z'), sourceEntryId: 'e-visit', ownerParticipantId: RUTH, fields: {} },
      { id: 'w-fridge', kind: 'incident', name: 'the fridge at Kigulya clinic', stage: null, dueAt: null, sourceEntryId: 'e-fix', ownerParticipantId: RUTH, fields: { Fix: 'The technician came.' } },
    ];
    const prisma = theBed(items, [{ workItemId: 'w-fridge', countsAs: null }]);
    const extract = jest.fn(async () => ({ records: [] }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-r4-03' });
    expect(items.map((i) => i.name)).toEqual(['the fridge at Kigulya clinic']);
    expect(items[0].fields).toEqual({ Fix: 'The technician came.' });
  });

  it('a reading that fails changes nothing', async () => {
    const items = [{ id: 'w-kasiina', kind: 'incident', name: 'Kasiina', stage: null, dueAt: new Date('2027-01-19T00:00:00Z'), sourceEntryId: 'e-visit', ownerParticipantId: RUTH, fields: { Site: 'Kasiina' } }];
    const prisma = theBed(items);
    const extract = jest.fn(async () => null);
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-r4-03' });
    expect(items).toHaveLength(1);
    expect(items[0].fields).toEqual({ Site: 'Kasiina' });
  });

  it('what the lead set on the board stands when the check-in is read again: her detail, her due day and her owner (fix plan 12, step 0)', async () => {
    const before = { Fix: 'The technician came on Wednesday.', 'Fridges with a problem': '0', _risk: { key: 'r' } };
    /* Patrick corrects the fix on the board, takes off a count nobody gave, and sets the day it is due, as updateWorkItem writes it. */
    const leadsDetails = { Fix: 'The technician comes back on Friday to replace the thermostat.' };
    const fields = withWhatTheLeadSet({ fields: before, dueAt: null }, { ...leadsDetails, _risk: { key: 'r' } }, { dueAt: new Date('2027-01-22T00:00:00Z') });
    const due = new Date('2027-01-22T00:00:00Z');
    const items = [
      { id: 'w-fridge', kind: 'incident', name: 'the fridge at Kigulya clinic', stage: null, dueAt: due, sourceEntryId: 'e-fix', ownerParticipantId: RUTH, fields },
      /* An item of hers the reading no longer gives, but the lead set its due day: she has said it is there. */
      { id: 'w-kasiina', kind: 'incident', name: 'Kasiina', stage: null, dueAt: due, sourceEntryId: 'e-visit', ownerParticipantId: RUTH, fields: withWhatTheLeadSet({ fields: {} }, {}, { dueAt: due }) },
    ];
    const prisma = theBed(items);
    const extract = jest.fn(async () => ({ records: [{ lineId: 'e-fix', kind: 'incident', name: 'the fridge at Kigulya clinic', sameAs: 'w-fridge', dueAt: '2027-01-30', details: [{ label: 'Fix', value: 'The technician came on Wednesday and the fridge holds 4 degrees again.' }, { label: 'Fridges with a problem', value: '0' }, { label: 'Site', value: 'Kigulya clinic' }] }] }));
    await new BoardListener(prisma, { extract } as any).onKindOfWorkRead({ groundId: 'g-r4-03' });
    const fridge = items.find((i) => i.id === 'w-fridge')! as any;
    console.log(`THE FRIDGE AFTER PATRICK'S EDIT AND A RE-READ\n${JSON.stringify(fridge.fields)}\ndue ${fridge.dueAt?.toISOString?.()}`);
    expect(fridge.fields.Fix).toBe('The technician comes back on Friday to replace the thermostat.');
    expect(fridge.fields['Fridges with a problem']).toBeUndefined();
    /* What she did not touch is the reading's to give. */
    expect(fridge.fields.Site).toBe('Kigulya clinic');
    expect(fridge.dueAt).toEqual(due);
    expect(items.map((i) => i.name)).toEqual(['the fridge at Kigulya clinic', 'Kasiina']);
    expect((items[1] as any).dueAt).toEqual(due);
  });
});

/*
 * A MILESTONE OF THE CONTRACT KEEPS ITS DAY, ITS SHARE AND ITS INVOICE (the Busara demo, B3.3). A participant said she had finished the draft and
 * would send the design report by Thursday 4 November. The milestone, due 5 November for 20% of the contract, took her day and her line, and the
 * next reading of her check-in, taking it for an item her line had made, took off its share, its amount and its client.
 */
describe('a milestone of the contract, whatever people say of it in a check-in', () => {
  const [THE_LEAD, AMARA] = ['p-lead', 'p-amara'];
  const day = (d: string) => new Date(`${d}T00:00:00Z`);
  const said = (id: string, participantId: string, text: string, on = '2027-11-02') => ({ id, participantId, text, createdAt: new Date(`${on}T07:00:00Z`), anchoredDocumentId: null });
  const theProject = (lines: any[]) => {
    const items: any[] = [
      { id: 'm-design', kind: 'milestone', name: 'the design report', stage: 'Planned', dueAt: day('2027-11-05'), sourceEntryId: null, ownerParticipantId: null, createdAt: day('2027-10-19'), updatedAt: day('2027-10-19'),
        fields: { Share: '20%', Amount: 'USD 36,000', Client: 'Savanna Trust', _contract: { planned: '2027-11-05', paymentDays: 14, country: 'Uganda' } } },
    ];
    const prisma = theBed(items);
    prisma.ground.findUnique = jest.fn(async () => ({
      kindOfWork: 'a funded project', workStages: ['Design', 'Pilot', 'Report'], organizationId: null, brief: 'The savings groups project.',
      participants: [{ id: THE_LEAD, partyType: 'INITIATOR', user: { firstName: 'Wema', lastName: 'Otieno' } }, { id: AMARA, partyType: 'PARTICIPANT', user: { firstName: 'Amara', lastName: 'Kiplagat' } }],
    }));
    prisma.recordEntry.findMany = jest.fn(async ({ where }: any) => (where?.checkInId === 'c-ruth' ? lines : []));
    prisma.recordEntry.findUnique = jest.fn(async ({ where }: any) => lines.find((l) => l.id === where.id) ?? null);
    const reads = async (records: any[]) => { await new BoardListener(prisma, { extract: jest.fn(async () => ({ records })) } as any).onKindOfWorkRead({ groundId: 'g-savings' }); };
    const theLeadReads = () => theProjectBoard(items.map((i) => ({ id: i.id, kind: i.kind, name: i.name, stage: i.stage, due: i.dueAt?.toISOString().slice(0, 10), fields: i.fields })) as any, '2027-11-03', { invoicesFollow: true, financeName: 'Faraja' });
    return { items, reads, theLeadReads };
  };
  const DRAFT = said('e-draft', AMARA, 'This week I finished the draft of the design report.');
  const SEND = said('e-send', AMARA, 'Next I will send the design report to Wema by Thursday.');
  const HER_READ = (more: any = {}) => [
    { lineId: 'e-draft', kind: 'milestone', name: 'the design report', stage: 'Design', sameAs: 'm-design', details: [{ label: 'Status', value: 'Amara finished the draft of the design report.' }], ...more },
    { lineId: 'e-send', kind: 'milestone', name: 'the design report', sameAs: 'm-design', due: '2027-11-04', dueFor: 'sending to Wema', details: [{ label: 'Next step', value: 'Amara will send the design report to Wema by Thursday 4 November.' }, { label: 'Share', value: '10%' }], ...more },
  ];
  const WHOLE = { title: 'Milestone 1, the design report', says: 'Due 5 November. 20% of the contract is paid when it is done. It is at the design stage.' };

  it.each([
    ['named by its id', {}], ['said to be due that day itself', { dueFor: '' }], ['named with no id', { sameAs: undefined }],
  ])('keeps its day, share and invoice through her check-in and the next reading of it, with what she said on it (%s)', async (_how, more) => {
    const { items, reads, theLeadReads } = theProject([DRAFT, SEND]);
    await reads(HER_READ(more));
    await reads(HER_READ(more));
    console.log(`WHAT THE LEAD READS\n${JSON.stringify(theLeadReads().plan)}\n${JSON.stringify(theLeadReads().comingUp)}`);
    expect(theLeadReads().plan).toEqual([expect.objectContaining(WHOLE)]);
    expect(theLeadReads().comingUp).toEqual([expect.objectContaining({ title: 'The design report, and its invoice', says: 'When it is done, Faraja is told that its invoice is ready to go out.' })]);
    expect(items[0].fields).toMatchObject({ Amount: 'USD 36,000', Client: 'Savanna Trust', 'Next step': 'Amara will send the design report to Wema by Thursday 4 November.' });
    expect(items[0].fields._dueFor).toBeUndefined();
  });

  it('is still there when a later reading of her check-in says nothing of it, and is never folded into another item', async () => {
    const { items, reads, theLeadReads } = theProject([DRAFT, SEND]);
    await reads(HER_READ());
    items.push({ id: 'w-draft', kind: 'milestone', name: 'the draft', stage: null, dueAt: null, sourceEntryId: 'e-elsewhere', ownerParticipantId: AMARA, fields: {} });
    await reads([{ lineId: 'e-draft', kind: 'milestone', name: 'the draft', sameAs: 'w-draft', merges: ['m-design'] }]);
    expect(items.find((i) => i.id === 'm-design').mergedIntoId).toBeUndefined();
    expect(theLeadReads().plan[0].says).toContain('Due 5 November. 20% of the contract is paid when it is done.');
  });

  it('said to be done, is done from that day, so its invoice is ready', async () => {
    const { items, reads } = theProject([said('e-done', AMARA, 'The design report is done and delivered.')]);
    await reads([{ lineId: 'e-done', kind: 'milestone', name: 'the design report', stage: 'Delivered', sameAs: 'm-design' }]);
    expect(whenAMilestoneIsPaid(items[0], '2027-11-03')).toMatchObject({ done: true, doneOn: '2027-11-02', expectedOn: '2027-11-16' });
    expect(items[0].fields).toMatchObject({ Share: '20%', Amount: 'USD 36,000' });
  });

  it('moves to the day its lead says it will be done, and so does its payment, but not to a day anybody else says', async () => {
    const late = (who: string) => theProject([said('e-late', who, 'The design report is late. It will be done on 26 November instead of 5 November.')]);
    const read = [{ lineId: 'e-late', kind: 'milestone', name: 'the design report', sameAs: 'm-design', due: '2027-11-26' }];
    const hers = late(THE_LEAD);
    await hers.reads(read);
    await hers.reads(read);
    expect(whenAMilestoneIsPaid(hers.items[0], '2027-11-03')).toMatchObject({ due: '2027-11-26', expectedMonth: '2027-12', plannedMonth: '2027-11', moved: true });
    expect(hers.theLeadReads().plan[0].says).toContain('Due 26 November. 20% of the contract is paid when it is done.');
    const amaras = late(AMARA);
    await amaras.reads(read);
    expect(whenAMilestoneIsPaid(amaras.items[0], '2027-11-03')).toMatchObject({ due: '2027-11-05', moved: false });
  });
});
