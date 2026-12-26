import { CheckInStatus } from '@prisma/client';
import { theLeadsPlaceIn } from './check-in-yourself';
import { whatNeedsYou } from './what-needs-you';
import { theSetupProblems, theRoleOnRecord, theTitlesOnRecord } from './people-and-setup';

/**
 * D-271W (20-day run, day 02, retest 4): Baraka set up "D2X Durban dispatch" for Thabo to run. It was stored as Thabo's completed check-in
 * 1, so his check-in tab read "Done. Your report is being written", and his Today said nothing about it.
 */
describe('a check-in set up for somebody else to run', () => {
  const tx = () => {
    const made: any[] = [];
    return { made, tx: { groundParticipant: { create: jest.fn(async () => ({ id: 'p-thabo' })) }, checkIn: { create: jest.fn(async ({ data }: any) => { made.push(data); return data; }) } } };
  };

  it('is never stored as a done check-in of the person named to run it', async () => {
    const { made, tx: t } = tx();
    await theLeadsPlaceIn(t, 'g1', { userId: 'thabo', email: 'thabo@x.test', heldTheSetUp: false });
    expect(made).toEqual([]);
  });

  it('is kept as the set-up when the lead held the conversation herself', async () => {
    const { made, tx: t } = tx();
    await theLeadsPlaceIn(t, 'g1', { userId: 'achieng', email: 'achieng@x.test', heldTheSetUp: true });
    expect(made).toEqual([expect.objectContaining({ status: CheckInStatus.COMPLETED, isSetup: true })]);
  });

  it('is on his Today, waiting for him to confirm it, with the way to confirm it, and nothing else said about it', () => {
    const listed: any = { id: 'g1', label: 'D2X Durban dispatch', status: 'AWAITING_LEAD', organizationId: 'org', initiatorId: 'thabo', participants: [], checkIns: [] };
    const today = whatNeedsYou([listed], { userId: 'thabo', role: 'LEAD', organizationId: 'org' } as any, [], new Date('2027-01-13T09:00:00Z'));
    const mine = today.needs.filter((n: any) => n.groundId === 'g1');
    expect(mine.map((n: any) => [n.title, n.detail, n.action?.label, n.action?.to])).toEqual([[
      '“D2X Durban dispatch” is waiting for you to confirm it',
      'It was set up for you to run. Nobody in it is invited until you confirm it.',
      'Look at it and confirm',
      '/grounds/g1?tab=people',
    ]]);
  });

  it('is not on the Today of anybody else in it', () => {
    const listed: any = { id: 'g1', label: 'D2X Durban dispatch', status: 'AWAITING_LEAD', organizationId: 'org', initiatorId: 'thabo', participants: [{ id: 'p-s', userId: 'sophie' }], checkIns: [] };
    const today = whatNeedsYou([listed], { userId: 'sophie', role: 'MEMBER', organizationId: 'org' } as any, [], new Date('2027-01-13T09:00:00Z'));
    expect(today.needs.filter((n: any) => n.groundId === 'g1')).toEqual([]);
  });
});

/** D-197: a fresh set-up said "Three people have no role described yet." while their records held job titles. */
describe('the role on record', () => {
  const row = (id: string, over: any) => ({ id, userId: id, email: `${id}@x.test`, nameGiven: null, partyType: 'PARTICIPANT', managingOnly: false, roleAsDescribed: null, inviteDeliveryStatus: null, awaitingSeat: false, cameThroughTheLink: false, createdAt: new Date(), user: { firstName: id, lastName: 'X', jobTitle: null, phoneNumber: null }, ...over });
  const problems = (rows: any[]) => theSetupProblems({ rows, leadUserId: 'lead', reader: 'lead', organisationName: 'Freight', askedOnWhatsApp: false, phones: new Map(), mayReadTheAddress: true });

  it('a job title on their record is a role, and nobody is told it is missing', () => {
    const rows = [row('sophie', { user: { firstName: 'Sophie', lastName: 'Clarke', jobTitle: 'Dispatch coordinator', phoneNumber: null } })];
    expect(problems(rows)).toEqual([]);
    expect(theRoleOnRecord(rows[0])).toBe('Dispatch coordinator');
  });

  it('somebody with no title and nothing written about them is still said', () => {
    expect(problems([row('kelechi', {})]).map((p) => p.says)).toEqual(["Nobody has described kelechi X's role here, so kelechi gets the general questions."]);
  });

  /* D-333A: Halima was told she "gets the general questions" while the lead had given her four questions of her own, word for word. */
  it('somebody the lead gave questions of their own is never said to get the general ones', () => {
    const rows = [row('halima', { user: { firstName: 'Halima', lastName: 'Juma', jobTitle: null, phoneNumber: null } })];
    expect(theSetupProblems({ rows, leadUserId: 'lead', reader: 'admin', organisationName: 'Kodi', askedOnWhatsApp: false, phones: new Map(), mayReadTheAddress: true, askedTheirOwn: new Set(['halima']) })).toEqual([]);
  });

  /* Retest 5: invited from the people list, not signed in yet, their title only on the list. */
  it('a title on the organisation\'s people list is a role for somebody not signed in yet', async () => {
    const prisma: any = { person: { findMany: jest.fn(async () => [{ email: 'pieter@tpt.test', linkedUserId: null, title: 'Terminal manager' }]) } };
    const titles = await theTitlesOnRecord(prisma, 'org', [{ id: 'p-pieter', userId: null, email: 'Pieter@tpt.test' }]);
    expect(titles.get('p-pieter')).toBe('Terminal manager');
    expect(problems([row('pieter', { userId: null, user: null, titleOnRecord: 'Terminal manager' })])).toEqual([]);
  });
});
