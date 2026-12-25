import { theFindingsAndTheRisksFor, theLeadsLetter, type AWeekInOneCheckIn } from './the-leads-weekly-letter';

/**
 * THE LEAD'S WEEKLY EMAIL CARRIES WHAT THE REPORT FOUND AND WHAT IS AT RISK (Halden round 3, group 15; R12).
 *
 * Ebele's weekly email was counts and nothing else: who checked in and how many things were done. It now opens each check-in's part with
 * the first findings of its report, as she reads the report herself (served through the wrapper that puts names in, which builds nothing
 * when it is opened), and the risks open on it from the risk writer's one store, said for her. The counts follow. This reads the email
 * as Ebele receives it.
 */
const NOW = new Date('2026-11-13T14:00:00Z');
const PUMPS_RISK = {
  key: 'k-035', says: 'The irrigation pumps for IDEC-2026-035 arrive on the MV Kribi Star on 5 December, and their certificate is not out, because the revalidated Form M is still with the bank. Each day of delay would cost ₦600,000.',
  actBy: '2026-11-14', cost: { minor: 60000000, currency: 'NGN', per: 'day' }, restsOn: { toTheLead: 'After the 2025 demurrage, you agreed to raise a ship 21 days before its ETA when its certificate is not out.', toTheTeam: 'After the 2025 demurrage, the lead agreed to raise a ship 21 days before its ETA when its certificate is not out.' },
  restsOnShared: false, actsParticipantId: 'p-musa', writtenOn: '2026-11-13', writtenWith: 'the-risk-writer.ts, group 11',
};

function aRecord() {
  const prisma: any = {
    workItem: { findMany: jest.fn(async () => [
      { id: 'i-035', name: 'IDEC-2026-035', stage: 'Waiting on someone else', ownerParticipantId: 'p-musa', fields: { _risk: PUMPS_RISK } },
      /* Paid: no risk is read off an item that is done. */
      { id: 'i-029', name: 'IDEC-2026-029', stage: 'Paid', ownerParticipantId: 'p-musa', fields: { _risk: { ...PUMPS_RISK, key: 'k-029', says: 'The 029 certificate is unpaid.' } } },
    ]) },
    ground: { findUnique: jest.fn(async () => ({ organizationId: 'org-halden', initiatorId: 'u-ebele', participants: [{ id: 'p-musa', userId: 'u-musa', nameGiven: null, user: { firstName: 'Musa' } }] })) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Ebele' })) },
    organization: { findUnique: jest.fn(async () => ({ timezone: 'Africa/Lagos' })) },
    groundParticipant: { findFirst: jest.fn(async () => null) },
  };
  /* The report as Ebele opens it: names already put in by the one wrapper. */
  const report = { get: jest.fn(async (_g: string, userId: string) => (userId === 'u-ebele' ? { findings: [
    { participantId: 'p-musa', text: 'On 28 November the bank paid IDEC-2026-029, so its certificate is out. Musa said on 9 November that it was waiting on the bank.' },
    { participantId: 'p-chinedu', text: 'Chinedu filed the Form M for IDEC-2026-035 on 10 November, and the bank has not revalidated it yet.' },
    { participantId: 'p-amaka', text: 'A third finding that the email leaves for the report.' },
  ] } : null)) };
  return { prisma, report };
}

const IDEC: AWeekInOneCheckIn = { groundId: 'g-idec', label: 'IDEC clearances', ofHowMany: 3, checkedIn: 2, notYet: ['Chinedu'], saidWhatNext: 2, done: 1, waiting: 0 };

describe("Ebele's weekly email", () => {
  it('opens with the report\'s first two findings and the risk on the pumps, said for her, and then who did not check in', async () => {
    const { prisma, report } = aRecord();
    const more = await theFindingsAndTheRisksFor(prisma, { id: 'g-idec', initiatorId: 'u-ebele' }, NOW, report);
    expect(report.get).toHaveBeenCalledWith('g-idec', 'u-ebele');
    const letter = theLeadsLetter([{ ...IDEC, ...more }])!;
    expect(letter.lines).toEqual([
      'Your team is starting to move.',
      'Here is what the report found. On 28 November the bank paid IDEC-2026-029, so its certificate is out. Musa said on 9 November that it was waiting on the bank. Chinedu filed the Form M for IDEC-2026-035 on 10 November, and the bank has not revalidated it yet.',
      'Here is what is at risk. The irrigation pumps for IDEC-2026-035 arrive on the MV Kribi Star on 5 December, and their certificate is not out, because the revalidated Form M is still with the bank. Each day of delay would cost ₦600,000. The latest useful day to act is Saturday 14 November. After the 2025 demurrage, you agreed to raise a ship 21 days before its ETA when its certificate is not out. Musa is the one to act on it.',
      /* Changed in the group 15 review (R12): after the findings and the risks, only who did not check in, by name; the other counts are gone. */
      'Chinedu did not check in this week.',
    ]);
    expect(letter.lines.join(' ')).not.toMatch(/of three people checked in|said what they will do next|they would do was done/);
    expect(letter.lines.join(' ')).not.toContain('A third finding');
    expect(letter.lines.join(' ')).not.toContain('The 029 certificate is unpaid');
  });

  it('is written in a week nobody checked in, when a risk is open', async () => {
    const { prisma, report } = aRecord();
    const more = await theFindingsAndTheRisksFor(prisma, { id: 'g-idec', initiatorId: 'u-ebele' }, NOW, report);
    const quiet = theLeadsLetter([{ ...IDEC, checkedIn: 0, done: 0, saidWhatNext: 0, ...more }], { onlyWhenSomethingHappened: true });
    expect(quiet).not.toBeNull();
    expect(quiet!.lines.join(' ')).toContain('Here is what is at risk.');
    expect(theLeadsLetter([{ ...IDEC, checkedIn: 0, done: 0, saidWhatNext: 0 }], { onlyWhenSomethingHappened: true })).toBeNull();
  });

  /* Changed in the group 15 review (R12): this pinned the counts, which are gone from the body; who did not check in stays. */
  it('says only who did not check in where the report has no findings and nothing is at risk', () => {
    const letter = theLeadsLetter([IDEC])!;
    expect(letter.lines).toEqual(['Your team is starting to move.', 'Chinedu did not check in this week.']);
  });
});
