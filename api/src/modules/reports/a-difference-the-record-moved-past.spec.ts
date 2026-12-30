jest.mock('../account/the-account', () => ({ ...jest.requireActual('../account/the-account'), theAccountOf: jest.fn() }));
import { theAccountOf } from '../account/the-account';
import { leaveOutTheDifferencesTheRecordMovedPast } from './a-difference-the-record-moved-past';
import { whereWhatPeopleSaidDiffers } from './what-today-reads-from-the-record';

/**
 * A DIFFERENCE THE RECORD HAS MOVED PAST IS NOT KEPT (retest 28, D-02-R28-03 and D-02-R28-04), as the D2U2 bed held it on 22 January.
 * The report was read at 19:17 on the 21st. At 05:01 the wait for the plug heads ended, at 05:02 Wairimu said "It was 4 hours like Achieng
 * said", and at 05:15 Neema's wait for the release orders ended. Forty minutes later Achieng's Today and the weekly's For next week still
 * read the three differences the report had kept.
 */
const BUILT = new Date('2027-01-21T19:17:50Z');
const PEOPLE = [
  { id: 'p-achieng', userId: 'u-achieng', partyType: 'INITIATOR', createdAt: new Date('2027-01-10T00:00:00Z'), managingOnly: false, user: { firstName: 'Achieng', lastName: 'Oduya' } },
  { id: 'p-musa', userId: 'u-musa', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-10T00:01:00Z'), managingOnly: false, user: { firstName: 'Musa', lastName: 'Kiprono' } },
  { id: 'p-wairimu', userId: 'u-wairimu', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-10T00:02:00Z'), managingOnly: false, user: { firstName: 'Wairimu', lastName: 'Kamau' } },
  { id: 'p-neema', userId: 'u-neema', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-10T00:03:00Z'), managingOnly: false, user: { firstName: 'Neema', lastName: 'Wekesa' } },
];
const side = (participantLabel: string, view: string) => ({ participantLabel, view });
const REEFERS = { about: 'i-reefers', topic: 'The initiator reported 4 reefer downtime hours while Participant B reported under half an hour.', positions: [side('the initiator', 'The initiator counted 4 hours.'), side('Participant B', 'Participant B counted under half an hour.')], settledBy: 'The next step is for the initiator and Participant B to agree one count.' };
const CERTIFICATE = { about: 'w-pdf', topic: 'The initiator said the certificate arrived Friday 15 January while Participant A said Pioneer still held it.', positions: [side('the initiator', 'The initiator said the certificate arrived on Friday 15 January.'), side('Participant A', 'Participant A said Pioneer still held it.')], settledBy: 'The next step is for the initiator to call Pioneer.' };
const RELEASE = { about: 'i-release', topic: 'Participant A reported nothing open while Participant C awaited five release orders.', positions: [side('Participant A', 'Participant A reported nothing open.'), side('Participant C', 'Participant C awaited five release orders.')], settledBy: 'The next step is for Participant A to send five release orders.' };

const wait = (id: string, workItemId: string | null, endedOn: string | null) => ({ id, workItemId, ended: endedOn ? { on: new Date(endedOn), how: 'it was cleared' } : null, open: !endedOn });
const line = (participantId: string, at: string) => ({ id: `l-${participantId}-${at}`, participantId, text: '...', createdAt: new Date(at) });
const item = (id: string, waits: any[], saidSince: any[] = []) => ({ id, isDone: false, stood: [], waits, saidSince });

function theBed(o: { wairimuSpoke: boolean; plugHeadsEnded: boolean; releaseEnded: boolean }) {
  const report = { divergences: [REEFERS, CERTIFICATE, RELEASE] as any[], builtAt: BUILT };
  const plugHeads = wait('w-plug-heads', 'i-reefers', o.plugHeadsEnded ? '2027-01-22T05:01:10Z' : null);
  const orders = wait('w-orders', 'i-release', o.releaseEnded ? '2027-01-22T05:15:17Z' : null);
  const pdf = wait('w-pdf', null, null);
  (theAccountOf as jest.Mock).mockResolvedValue({
    waits: [plugHeads, orders, pdf],
    items: [item('i-reefers', [plugHeads], o.wairimuSpoke ? [line('p-achieng', '2027-01-20T08:00:00Z'), line('p-wairimu', '2027-01-22T05:02:19Z')] : [line('p-achieng', '2027-01-20T08:00:00Z')]), item('i-release', [orders])],
  });
  const prisma: any = {
    report: { findUnique: async () => report, update: async ({ data }: any) => Object.assign(report, data) },
    groundParticipant: { findMany: async () => PEOPLE },
  };
  return { prisma, report };
}
const whatAchiengReads = async (prisma: any) => (await whereWhatPeopleSaidDiffers(prisma, 'g-d2u2', PEOPLE, PEOPLE[0])).map((d) => `${d.decide} ${d.why}`);

describe('a difference the record has moved past since the report read it is not kept', () => {
  it('Wairimu spoke on the reefers again: Achieng no longer reads her 4 hours against Wairimu\'s half an hour', async () => {
    const { prisma, report } = theBed({ wairimuSpoke: true, plugHeadsEnded: false, releaseEnded: false });
    await leaveOutTheDifferencesTheRecordMovedPast(prisma, 'g-d2u2');
    expect(report.divergences.map((d: any) => d.about)).toEqual(['w-pdf', 'i-release']);
    const reads = await whatAchiengReads(prisma);
    console.log(`WHAT ACHIENG READS\n${reads.join('\n')}`);
    expect(reads.join(' ')).not.toMatch(/half an hour|4 hours/);
  });

  it('the release orders came: nobody is told to send them; the certificate, which nothing has moved, stays', async () => {
    const { prisma, report } = theBed({ wairimuSpoke: false, plugHeadsEnded: false, releaseEnded: true });
    await leaveOutTheDifferencesTheRecordMovedPast(prisma, 'g-d2u2');
    expect(report.divergences.map((d: any) => d.about)).toEqual(['i-reefers', 'w-pdf']);
    const reads = await whatAchiengReads(prisma);
    console.log(`WHAT ACHIENG READS\n${reads.join('\n')}`);
    expect(reads.join(' ')).not.toMatch(/release orders/);
    expect(reads.join(' ')).toMatch(/Pioneer/);
  });

  it('a wait on the item ended since: the difference about it goes too', async () => {
    const { prisma, report } = theBed({ wairimuSpoke: false, plugHeadsEnded: true, releaseEnded: false });
    await leaveOutTheDifferencesTheRecordMovedPast(prisma, 'g-d2u2');
    expect(report.divergences.map((d: any) => d.about)).toEqual(['w-pdf', 'i-release']);
  });

  it('nothing moved since the report was read, or only somebody not on its sides spoke: every difference stays as written', async () => {
    const { prisma, report } = theBed({ wairimuSpoke: false, plugHeadsEnded: false, releaseEnded: false });
    const update = jest.spyOn(prisma.report, 'update');
    await leaveOutTheDifferencesTheRecordMovedPast(prisma, 'g-d2u2');
    expect(update).not.toHaveBeenCalled();
    expect(report.divergences).toHaveLength(3);
  });
});

/*
 * WHAT IT IS ABOUT, BY ITS NAME (retest 28, carried: D-02-R27-02). Achieng's Today read "People in this check-in said different things about
 * You said the certificate arrived Friday 15 January while Musa Kiprono said Pioneer still held it." The topic, a whole sentence, went after
 * "about". The difference names the wait it is about, and that wait's name is what goes there.
 */
describe('a difference is said about the thing it names, never about its topic', () => {
  /* The wait's name, as the account holds it. */
  const withTheWait = (d: any) => {
    (theAccountOf as jest.Mock).mockResolvedValue({ waits: [{ id: 'w-pdf', what: 'the PDF of the renewed insurance certificate' }], items: [] });
    return { report: { findUnique: async () => ({ divergences: [d], builtAt: BUILT }) } };
  };

  it('sides that name their speakers: "You and Musa Kiprono see the PDF ... differently", then what each said', async () => {
    const [d] = await whereWhatPeopleSaidDiffers(withTheWait(CERTIFICATE), 'g-d2u2', PEOPLE, PEOPLE[0]);
    console.log(`WHAT ACHIENG READS\n${d.decide} ${d.why}`);
    expect(d.why).toBe('You and Musa Kiprono see the PDF of the renewed insurance certificate differently. You said the certificate arrived on Friday 15 January. Musa Kiprono said Pioneer still held it.');
  });

  it('sides that do not: the topic is its own sentence after the thing, never after "about"', async () => {
    const unnamed = { ...CERTIFICATE, positions: [side('the initiator', 'The certificate arrived.'), side('Participant A', 'Pioneer still holds it.')], settledBy: '' };
    const [d] = await whereWhatPeopleSaidDiffers(withTheWait(unnamed), 'g-d2u2', PEOPLE, PEOPLE[0]);
    console.log(`WHAT ACHIENG READS\n${d.decide}`);
    expect(d.decide).toMatch(/ see the PDF of the renewed insurance certificate differently\. You said the certificate arrived Friday 15 January while Musa Kiprono said Pioneer still held it\.$/);
    expect(d.decide).not.toMatch(/about You said/);
  });
});

/*
 * A WEEK GONE READS THE DIFFERENCES AS THE REPORT STOOD BY ITS END (retest 28, D-12-R25-06). Lilian's weekly for 11 to 17 January, built
 * again on the 22nd, set Participant B's 18 January words against Participant F's: the differences were read from the report as it is now.
 * A week gone reads the round kept by its own end; with none kept by then, it has none.
 */
describe('a week gone reads the differences kept by its own end', () => {
  const END = new Date('2027-01-17T20:59:59Z');
  const asked: any[] = [];
  const bed = (round: any[] | null) => ({
    report: { findUnique: async () => ({ divergences: [REEFERS, CERTIFICATE, RELEASE] }) },
    reportRound: { findFirst: async (q: any) => { asked.push(q); return round ? { divergences: round } : null; } },
  });

  it('the round kept by the week\'s end, and never a difference written after it', async () => {
    const reads = (await whereWhatPeopleSaidDiffers(bed([CERTIFICATE]), 'g-d2u2', PEOPLE, PEOPLE[0], null, { asOf: END })).map((d) => d.decide);
    expect(asked[0].where).toEqual({ groundId: 'g-d2u2', takenAt: { lte: END } });
    expect(reads).toEqual(['The next step is for you to call Pioneer.']);
  });

  it('no round kept by then: the week has no differences, while this week still reads the report as it is', async () => {
    expect(await whereWhatPeopleSaidDiffers(bed(null), 'g-d2u2', PEOPLE, PEOPLE[0], null, { asOf: END })).toEqual([]);
    expect(await whereWhatPeopleSaidDiffers(bed(null), 'g-d2u2', PEOPLE, PEOPLE[0])).toHaveLength(3);
  });
});
