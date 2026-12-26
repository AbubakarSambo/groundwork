import { EntryService } from './entry.service';

/* D-349W, day 02 retest 9: Athi River's starting point read "stood at 9 of 40 trucks for hamid", the first part of Hamid's address,
   because he had not signed in yet. The name she gave is used. */
it('the starting point names Hamid Qureshi as she gave him, before he signs in', async () => {
  const svc = Object.create(EntryService.prototype) as any;
  const written: any[] = [];
  svc.board = { createObjective: jest.fn(async () => ({})) };
  svc.logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  svc.prisma = {
    groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-hamid', email: 'hamid@baraka-logistics.test', nameGiven: 'Hamid Qureshi', user: null }]) },
    groundBaselineEntry: { createMany: jest.fn(async (a: any) => { written.push(...a.data); }) },
  };
  svc.anthropic = { extract: jest.fn(async () => ({ targets: [{ name: 'Trucks loaded out of Athi River', target: 40, unit: 'trucks', whose: 'Hamid Qureshi', soFar: 9 }] })) };
  await svc.keepTheTargetsSheGave('g-athi', 'u-achieng', [{ role: 'user', content: 'Hamid loads 40 trucks out of Athi River; 9 so far.' }]);
  expect(written.map((w) => w.text)).toEqual(['Trucks loaded out of Athi River stood at 9 of 40 trucks for Hamid Qureshi when the check-in was set up.']);
});
