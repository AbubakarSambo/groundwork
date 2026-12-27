import { whatWasPassedToYou, whatYouSentThatNoCheckInHeld } from './what-somebody-in-no-check-in-sends';

/**
 * WHAT SOMEBODY TELLS THEIR OWN ASSISTANT IS READ ONLY BY WHO IT WAS PASSED TO (20-day run, day 01, D-033, a release blocker).
 *
 * Tomas, in no check-in at Kodi Labs, wrote to his assistant on WhatsApp: "Aisha's test phone was bought today, receipt number 4471." It was
 * passed to Wanjiru, his manager on the list, and he was told so. Brian, the other admin, then asked "How is Aisha doing at work?" and read
 * "the only mention of her is a WhatsApp message from Tomas Okello on 11 January 2027 saying her test phone was bought". Every admin read every
 * such message, whoever it went to. Each reader is now served only what was passed to them.
 */
describe('what somebody tells their own assistant', () => {
  const ORG = 'org-kodi';
  const TOMAS_SAID = "Aisha's test phone was bought today, receipt number 4471. Please mark it paid.";
  const users = [
    { id: 'u-wanjiru', firstName: 'Wanjiru', lastName: 'Mbugua', email: 'wanjiru@kodilabs.test', role: 'ADMIN' },
    { id: 'u-brian', firstName: 'Brian', lastName: 'Otieno', email: 'brian@kodilabs.test', role: 'ADMIN' },
    { id: 'u-kevin', firstName: 'Kevin', lastName: 'Mutua', email: 'kevin@kodilabs.test', role: 'LEAD' },
  ];
  const people = [
    { id: 'per-tomas', externalId: 'tomas', managerExternalId: 'wanjiru', displayName: 'Tomas Okello', email: 'tomas@kodilabs.test', phone: '+256772400099', linkedUserId: 'u-tomas', active: true },
    { id: 'per-wanjiru', externalId: 'wanjiru', managerExternalId: null, displayName: 'Wanjiru Mbugua', email: 'wanjiru@kodilabs.test', phone: '+254711300001', linkedUserId: 'u-wanjiru', active: true },
    { id: 'per-mercy', externalId: 'mercy', managerExternalId: 'kevin', displayName: 'Mercy Wambui', email: 'mercy@kodilabs.test', phone: '+254711300017', linkedUserId: null, active: true },
    { id: 'per-kevin', externalId: 'kevin', managerExternalId: null, displayName: 'Kevin Mutua', email: 'kevin@kodilabs.test', phone: null, linkedUserId: 'u-kevin', active: true },
  ];
  const forwards = [
    { personId: 'per-tomas', fromAddress: '+256772400099', toAddress: 'whatsapp', status: 'NO_CHECK_IN', subject: 'A message from Tomas Okello', body: TOMAS_SAID, attachments: [], receivedAt: new Date('2027-01-11T09:00:00Z'), groundId: null },
    { personId: 'per-mercy', fromAddress: '+254711300017', toAddress: 'ask', status: 'NO_CHECK_IN', subject: 'A message from Mercy Wambui', body: 'The support inbox is cleared for the week.', attachments: [], receivedAt: new Date('2027-01-11T08:00:00Z'), groundId: null },
    { personId: null, fromAddress: 'auditor@outside.test', toAddress: 'kodi@groundwork.test', status: 'KEPT_FOR_THE_LEAD', subject: 'Audit dates', body: 'We would like to start the audit on 1 February.', attachments: [], receivedAt: new Date('2027-01-10T08:00:00Z'), groundId: null },
  ];
  const prisma: any = {
    user: {
      findUnique: async ({ where }: any) => users.find((u) => u.id === where.id) ?? null,
      findMany: async ({ where }: any) => users.filter((u) => !where?.role || u.role === where.role),
    },
    person: {
      findFirst: async ({ where }: any) => people.find((p) => (where.id ? p.id === where.id : true) && (where.externalId ? p.externalId === where.externalId : true) && (where.linkedUserId ? p.linkedUserId === where.linkedUserId : true)) ?? null,
      findMany: async () => people,
    },
    organization: { findUnique: async () => ({ name: 'Kodi Labs', timezone: 'Africa/Nairobi' }) },
    organizationMembership: { findUnique: async ({ where }: any) => ({ role: users.find((u) => u.id === where.userId_organizationId.userId)?.role ?? 'MEMBER' }) },
    ground: { findUnique: async () => null },
    inboundForward: {
      findMany: async ({ where }: any) => forwards.filter((f) => (where.groundId === undefined || f.groundId === where.groundId)
        && (!where.OR || where.OR.some((o: any) => (o.personId && f.personId === o.personId) || (o.fromAddress?.in && o.fromAddress.in.includes(f.fromAddress))))
        && (!where.status?.in || where.status.in.includes(f.status))),
    },
  };

  it('is not served to an admin it was not passed to', async () => {
    const brian = await whatWasPassedToYou(prisma, ORG, 'u-brian');
    expect(brian.map((m) => m.said).join('\n')).not.toContain('receipt number 4471');
    expect(brian.map((m) => m.from)).not.toContain('Tomas Okello');
    expect(await whatYouSentThatNoCheckInHeld(prisma, ORG, 'per-tomas', 'u-brian')).toBeNull();
  });

  it('is served, word for word, to the person it was passed to', async () => {
    const wanjiru = await whatWasPassedToYou(prisma, ORG, 'u-wanjiru');
    expect(wanjiru.map((m) => m.said)).toEqual(expect.arrayContaining([expect.stringContaining(`Tomas Okello sent a WhatsApp message. It said, "${TOMAS_SAID}"`)]));
    expect(await whatYouSentThatNoCheckInHeld(prisma, ORG, 'per-tomas', 'u-wanjiru')).toContain(TOMAS_SAID);
  });

  it('reaches a manager who is not an admin, and only their own report\'s message', async () => {
    const kevin = (await whatWasPassedToYou(prisma, ORG, 'u-kevin')).map((m) => m.said).join('\n');
    expect(kevin).toContain('The support inbox is cleared for the week.');
    expect(kevin).not.toContain('receipt number 4471');
    expect(kevin).not.toContain('audit');
  });

  it('gives mail from somebody nobody added to every admin, as it was sent to them', async () => {
    for (const id of ['u-wanjiru', 'u-brian']) expect((await whatWasPassedToYou(prisma, ORG, id)).map((m) => m.said).join('\n')).toContain('start the audit on 1 February');
  });

  it('is still the sender\'s own to read', async () => {
    expect(await whatYouSentThatNoCheckInHeld(prisma, ORG, 'per-tomas')).toContain(TOMAS_SAID);
  });
});
