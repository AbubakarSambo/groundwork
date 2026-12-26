import { theMatterDirectMorning } from '../engagement/the-direct-morning';
import { theAccountOf } from '../account/the-account';
import { whereItStandsInWords } from '../conversation/where-the-check-ins-work-stands';

/*
 * AN ITEM SAID TO BE DONE TELLS ONE STORY TO THE LEAD (the 21 December demo run, F2.3 and F2.7; ec42494bc, rebuilt on r11's
 * whereItStandsInWords in where-the-check-ins-work-stands.ts). Hajiya Fatima's board said the spare parts were said to be done, and the same
 * morning listed them as due on Thursday. Ask read them "at Done". Ask's item line is checked in ask-reads-where-a-check-in-stands.spec.ts.
 */
const THURSDAY = new Date('2027-01-05T08:00:00Z');
const SPARE_PARTS = { id: 'i-spare', kind: 'office item', name: 'TED/IDEC/2026/0418 sugar refinery spare parts', stage: 'Done', ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-07T00:00:00Z') };
const PACKAGING = { id: 'i-pack', kind: 'office item', name: 'Import Duty Exemption Certificate for the packaging machinery', stage: 'Waiting on someone else', ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-06T00:00:00Z') };
const BOILER = { id: 'i-boiler', kind: 'office item', name: 'IDEC application for the boiler parts', stage: 'In progress', ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-08T00:00:00Z') };

describe("the lead's morning lists as due only what is not said to be done", () => {
  /* The morning reads the check-in's account (one-source plan, step 4, part 3): the items as the account builds them from the record. */
  let due = '';
  beforeAll(async () => {
    const account = await theAccountOf({ ground: { findUnique: async () => ({ id: 'g-federal', initiatorId: 'u-fatima', participants: [{ id: 'p-tunde', userId: 'u-tunde' }, { id: 'p-fatima', userId: 'u-fatima' }] }) }, workItem: { findMany: async () => [SPARE_PARTS, PACKAGING, BOILER].map((i) => ({ groundId: 'g-federal', fields: {}, createdAt: new Date('2027-01-01'), ...i })) } }, 'g-federal', THURSDAY);
    const morning = theMatterDirectMorning({
      groundId: 'g-federal', label: 'Federal requests', board: {},
      people: [{ id: 'p-tunde', name: 'Tunde Adeyemi' }] as any, hers: new Set(['p-fatima']), account,
      lastCheckIn: {}, firstOpened: {}, workingDays: null, now: THURSDAY, zone: 'Africa/Lagos',
    });
    due = morning.parts.flatMap((p: any) => p.lines ?? []).map((l: any) => l.text).join('\n');
  });

  it('the spare parts, said to be done, are not due on Thursday; what is still open is', () => {
    console.log(`WHAT IS DUE, AS HAJIYA FATIMA'S MORNING HOLDS IT\n${due}`);
    expect(due).not.toContain('spare parts');
    expect(due).toContain('packaging machinery');
    expect(due).toContain('boiler parts');
  });

  it('every stage is said in words, never as a column name', () => {
    expect(whereItStandsInWords('Done')).toBe('said to be done');
    expect(whereItStandsInWords('In progress')).toBe('said to be under way');
    expect(whereItStandsInWords('Quoted')).toBe('last said to be quoted');
  });
});
