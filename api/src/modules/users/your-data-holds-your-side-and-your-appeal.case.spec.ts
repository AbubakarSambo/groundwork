import { UsersService } from './users.service';

/**
 * "Everything you’ve written, as one file. It’s yours to keep." (what-daniel-sees.txt)
 *
 * Since U.13 a person can write back to a suggestion about them: their side, and an appeal. Both
 * are theirs, so both are in their own data file. Nothing the lead wrote, and never the verdict.
 */
describe('your data file holds your side and your appeal (C3, U.13)', () => {
  it('Daniel’s file carries what he wrote back, and nothing else from the suggestion', async () => {
    const suggestionFindMany = jest.fn(async () => [
      { theirSide: 'I was asked to clean 480 customer records.', theirSideAt: new Date('2026-09-20'), appeal: 'The records were the job I was given.', appealedAt: new Date('2026-09-22'), ground: { label: 'Daniel, the next six weeks' } },
    ]);
    const prisma: any = {
      user: { findUnique: jest.fn(async () => ({ id: 'u-daniel', email: 'daniel@baridi.test', firstName: 'Daniel', lastName: 'Okafor' })) },
      groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-d1', groundId: 'g-daniel' }]) },
      recordEntry: { findMany: jest.fn(async () => []) },
      checkIn: { findMany: jest.fn(async () => []) },
      ground: { findMany: jest.fn(async () => []) },
      suggestion: { findMany: suggestionFindMany },
    };
    const svc = new UsersService(prisma, {} as any, {} as any, {} as any, {} as any);
    const file: any = await svc.exportData('u-daniel');

    expect(file.yourSidesAndAppeals).toEqual([{
      groundLabel: 'Daniel, the next six weeks',
      yourSide: 'I was asked to clean 480 customer records.',
      yourSideAt: new Date('2026-09-20'),
      yourAppeal: 'The records were the job I was given.',
      appealedAt: new Date('2026-09-22'),
    }]);
    /* Only his own rows, and only the columns he wrote. */
    const [args] = suggestionFindMany.mock.calls[0] as any[];
    expect(args.where.aboutParticipantId).toEqual({ in: ['p-d1'] });
    expect(Object.keys(args.select).sort()).toEqual(['appeal', 'appealedAt', 'ground', 'theirSide', 'theirSideAt']);
  });
});

/*
 * D-17-06 (20-day run, day 17). Collins's export had no phone number, no job title, none of his WhatsApp messages and none of his
 * questions to Ask. His file now holds what Groundwork holds about him, and only his own: his words, never ours or a colleague's.
 */
describe('your data file holds everything Groundwork holds about you (D-17-06)', () => {
  it('Collins reads his number, his title, what he sent on WhatsApp and what he asked Ask', async () => {
    const turnFindMany = jest.fn(async () => [
      { content: 'Pump 3 at Mto Mawe is fixed, the fitter came on Tuesday.', door: 'whatsapp', createdAt: new Date('2027-01-12T08:00:00Z'), checkIn: { sessionNumber: 2, ground: { label: 'Mto Mawe pump' } } },
    ]);
    const askFindMany = jest.fn(async () => [{ content: 'When is my next check-in?', createdAt: new Date('2027-01-13T09:00:00Z') }]);
    const prisma: any = {
      user: { findUnique: jest.fn(async () => ({ id: 'u-collins', email: 'collins@mavuno.test', firstName: 'Collins', lastName: 'Otieno', phoneNumber: '+254711400001', jobTitle: 'Field technician' })) },
      groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-c1', groundId: 'g-pump' }]) },
      recordEntry: { findMany: jest.fn(async () => []) },
      checkIn: { findMany: jest.fn(async () => []) },
      ground: { findMany: jest.fn(async () => []) },
      suggestion: { findMany: jest.fn(async () => []) },
      conversationTurn: { findMany: turnFindMany },
      person: { findMany: jest.fn(async () => [{ organizationId: 'org-mavuno', externalId: 'x-collins', displayName: 'Collins Otieno', email: 'collins@mavuno.test', phone: '+254711400001', title: 'Field technician', department: 'Water', timezone: null, language: null }]) },
      assistantTurn: { findMany: askFindMany },
    };
    const svc = new UsersService(prisma, {} as any, {} as any, {} as any, {} as any);
    const file: any = await svc.exportData('u-collins');

    expect(file.phoneNumber).toBe('+254711400001');
    expect(file.jobTitle).toBe('Field technician');
    expect(file.yourWords).toEqual([{ checkIn: 'Mto Mawe pump', sessionNumber: 2, cameBy: 'whatsapp', said: 'Pump 3 at Mto Mawe is fixed, the fitter came on Tuesday.', at: new Date('2027-01-12T08:00:00Z') }]);
    expect(file.yourQuestionsToAsk).toEqual([{ asked: 'When is my next check-in?', at: new Date('2027-01-13T09:00:00Z') }]);
    expect(file.howEachPeopleListHoldsYou[0]).toMatchObject({ phone: '+254711400001', title: 'Field technician' });
    /* Only his own turns, and only his own questions. */
    expect((turnFindMany.mock.calls[0] as any[])[0].where).toEqual({ role: 'PERSON', checkIn: { participantId: { in: ['p-c1'] } } });
    expect((askFindMany.mock.calls[0] as any[])[0].where).toEqual({ role: 'person', OR: [{ organizationId: 'org-mavuno', personExternalId: 'x-collins' }] });
  });
});
