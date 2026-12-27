import { whereItStandsInWords } from './the-work-on-record';
import { theItemSaid } from '../account/the-facts-said';
import { theMatterDirectMorning } from '../engagement/the-direct-morning';
import { theAccountOf } from '../account/the-account';
import { theWitnessesFor, type AWaitToJudge, type AWitness } from '../conversation/a-wait-is-over-from-what-it-means';

/*
 * AN ITEM SAID TO BE DONE TELLS ONE STORY TO THE LEAD (the 21 December demo run, F2.3 and F2.7).
 *
 * Tunde said on WhatsApp that the ministry approved the IDEC for the sugar refinery spare parts, with no letter. Hajiya Fatima's Federal
 * requests board then said the spare parts were "said to be done, and nothing shows it yet", and on the same screen asked her to decide
 * what to do about the approval because it was waiting on the Ministry of Finance, and listed the spare parts as due on Thursday. Ask
 * told her the three applications "remain open or still lack proof of reply". Each reader read its own record of the same fact: the
 * wait, the item's due day without its stage, and the stage as a column name. Here each reader the lead has is read for the whole pattern.
 */

const THURSDAY = new Date('2027-01-05T08:00:00Z');

const SPARE_PARTS = {
  id: 'i-spare', kind: 'office item', name: 'TED/IDEC/2026/0418 sugar refinery spare parts', stage: 'Done',
  fields: { From: 'Ministry of Finance', 'Amount at stake': '₦185,000,000' }, ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-07T00:00:00Z'),
};
const PACKAGING = {
  id: 'i-pack', kind: 'office item', name: 'Import Duty Exemption Certificate for the packaging machinery', stage: 'Waiting on someone else',
  fields: { 'Amount at stake': '₦92,500,000' }, ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-06T00:00:00Z'),
};
const BOILER = {
  id: 'i-boiler', kind: 'office item', name: 'IDEC application for the boiler parts', stage: 'In progress',
  fields: {}, ownerParticipantId: 'p-tunde', dueAt: new Date('2027-01-08T00:00:00Z'),
};

/* Changed 24 December 2026 (one-source plan, step 4): the report on request reads each item from the check-in's account (theItemSaid), the
   sentences Ask and every writer read, where it read its own list (theWorkOnRecordSaid, now gone). Wording only: "said to be done, on Tunde
   Adeyemi's word, with nothing filed that shows it yet" where it was "said to be done. ... No proof on file." */
describe('Ask and the report on request say where an item stands as the board does', () => {
  let said: string[] = [];
  beforeAll(async () => {
    const account = await theAccountOf({ ground: { findUnique: async () => ({ id: 'g-federal', initiatorId: 'u-fatima', participants: [{ id: 'p-tunde', userId: 'u-tunde' }, { id: 'p-fatima', userId: 'u-fatima' }] }) }, workItem: { findMany: async () => [SPARE_PARTS, PACKAGING, BOILER].map((i) => ({ groundId: 'g-federal', createdAt: new Date('2027-01-01'), ...i })) } }, 'g-federal', THURSDAY);
    said = account.items.map((i) => theItemSaid(i, account, (pid) => (pid === 'p-tunde' ? 'Tunde Adeyemi' : null)).join(' '));
  });

  it('an item at Done with nothing filed is said to be done, with nothing filed that shows it, never "at Done"', () => {
    expect(said[0]).toContain("TED/IDEC/2026/0418 sugar refinery spare parts is done, as Tunde Adeyemi said, with nothing filed that shows it yet.");
    expect(said[0]).toContain('₦185,000,000');
  });

  it('every stage is said in the same words the check-in reads', () => {
    expect(said[1]).toContain('is waiting on somebody else to act, as');
    expect(said[2]).toContain('is under way, as');
    expect(said.join('\n')).not.toMatch(/, at (Done|Waiting on someone else|In progress)\b/);
  });

  it('a stage of another kind of work is said as a word people use', () => {
    expect(whereItStandsInWords('Quoted')).toBe('last said to be quoted');
  });
});

describe("the lead's morning and board list as due only what is not said to be done", () => {
  /* The morning reads the check-in's account (one-source plan, step 4, part 3): the items as the account builds them from the record. */
  let due = '';
  beforeAll(async () => {
    const account = await theAccountOf({ ground: { findUnique: async () => ({ id: 'g-federal', initiatorId: 'u-fatima', participants: [{ id: 'p-tunde', userId: 'u-tunde' }, { id: 'p-fatima', userId: 'u-fatima' }] }) }, workItem: { findMany: async () => [SPARE_PARTS, PACKAGING, BOILER].map((i) => ({ groundId: 'g-federal', createdAt: new Date('2027-01-01'), ...i })) } }, 'g-federal', THURSDAY);
    const morning = theMatterDirectMorning({
      groundId: 'g-federal', label: 'Federal requests', board: {},
      people: [{ id: 'p-tunde', name: 'Tunde Adeyemi' }] as any, hers: new Set(['p-fatima']), account,
      lastCheckIn: {}, firstOpened: {}, workingDays: null, now: THURSDAY, zone: 'Africa/Lagos',
    });
    due = (morning.parts.find((p) => p.key === 'closing')?.lines ?? []).map((l) => l.text).join('\n');
  });

  it('the spare parts, said to be done, are not due on Thursday', () => {
    expect(due).not.toContain('spare parts');
  });

  it('what is still open is due, with who has it', () => {
    expect(due).toContain('packaging machinery');
    expect(due).toContain('boiler parts');
  });
});

describe('the wait on the ministry is read against what was said after it was raised, in the same check-in too', () => {
  const WAIT: AWaitToJudge = {
    id: 'w-idec', groundId: 'g-federal', fromParticipantId: 'p-tunde', onParticipantId: null, onLabel: 'the Ministry of Finance',
    what: 'approval of the IDEC for the sugar refinery spare parts', createdAt: new Date('2027-01-04T09:33:25Z'), sourceCheckInId: 'c-tunde-2',
  };
  const line = (id: string, on: string, text: string, checkInId: string): AWitness => ({ id, who: 'Tunde Adeyemi', kind: 'what happened', where: 'Federal requests', on: new Date(on), text, byUserId: 'u-tunde', checkInId });
  const RAISED = line('l-raised', '2027-01-04T09:33:25Z', 'They cannot be cleared until the ministry approves the IDEC for the spare parts.', 'c-tunde-2');
  const APPROVED = line('l-approved', '2027-01-05T07:16:03Z', 'The ministry approved the IDEC for the sugar refinery spare parts today. It is worth ₦185,000,000.', 'c-tunde-2');
  const ELSEWHERE = line('l-elsewhere', '2027-01-03T10:00:00Z', 'We sent the IDEC application for the sugar refinery spare parts.', 'c-tunde-1');
  const handed = theWitnessesFor([{ w: WAIT, names: ['Tunde Adeyemi', 'the Ministry of Finance'], userIds: ['u-tunde'] }], [RAISED, APPROVED, ELSEWHERE]).map((x) => x.id);

  it('the approval Tunde reported later in the check-in that carried the wait is handed to the model that decides whether the wait is over', () => {
    expect(handed).toContain('l-approved');
  });

  it('the words that raised the wait are never handed back as what ends it, and another check-in is read as before', () => {
    expect(handed).not.toContain('l-raised');
    expect(handed).toContain('l-elsewhere');
  });
});
