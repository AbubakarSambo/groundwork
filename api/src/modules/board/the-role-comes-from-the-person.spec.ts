import { CheckInStatus } from '@prisma/client';
import { ConversationService } from '../conversation/conversation.service';
import { WHAT_KIND_OF_WORK_SCHEMA } from './a-job-is-read-from-what-they-do';
import { buildContribution } from './reads';
import { ROLE_MAPS, RoleFunction } from './role-maps';
import { NOT_NAMED_YET } from '../suites/correct-their-job';

/**
 * THE ROLE COMES FROM THE PERSON (Halden round 3, group 13, R100).
 *
 * Chinedu and Ibrahim, government liaison officers, read as FINANCE. Zainab read as OPS and Musa, on the IDEC desk, as ENGINEERING.
 * None was confirmed and no confirmation was ever sent. The roles as described were right for all of them; the function came from the
 * words in their accounts instead, and a confirmation was only asked below a confidence of 0.5.
 *
 * Now the model maps the role as described onto the library, a liaison role is in the library, and the person is asked once, in their
 * own check-in, in one line.
 */

function aService(over: { roleAsDescribed?: string | null; title?: string | null; said?: any; confirmedAt?: Date | null; kindOfWork?: string | null } = {}) {
  const prisma: any = {
    groundParticipant: {
      findUnique: jest.fn(async () => ({
        roleAsDescribed: over.roleAsDescribed ?? null, userId: 'u-musa', detectedFunctionConfirmedAt: over.confirmedAt ?? null,
        ground: { organizationId: 'org-halden', kindOfWork: over.kindOfWork ?? null },
      })),
      update: jest.fn(async ({ data }: any) => data),
    },
    user: { findUnique: jest.fn(async () => ({ jobTitle: over.title ?? null })) },
    recordEntry: { findMany: jest.fn(async () => [{ text: 'Paid the invoice for the IDEC filing fee and uploaded the receipt to the portal.' }]) },
    conversationTurn: { findFirst: jest.fn(async () => null) },
  };
  const anthropic: any = { extract: jest.fn(async () => over.said ?? null) };
  const service = new ConversationService(prisma, {} as any, anthropic, {} as any, { emit: () => Promise.resolve() } as any, {} as any, {} as any, {} as any, {} as any, { get: jest.fn(() => true) } as any);
  return { service: service as any, prisma, anthropic };
}

describe('the function is the role as described, mapped onto the library', () => {
  it('Musa is read as government liaison from the role he was given, never from the words of his account', async () => {
    const { service, prisma, anthropic } = aService({
      roleAsDescribed: 'Liaison officer for the IDEC desk, handling duty exemption certificates with the ministry.',
      said: { fn: 'GOVERNMENT_LIAISON', certainty: 'clear', basis: 'Liaison work with a ministry on exemption certificates.' },
    });
    const read = await service.readTheRole('p-musa');
    expect(read.fn).toBe(RoleFunction.GOVERNMENT_LIAISON);
    const handed = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(handed).toContain('THE ROLE AS DESCRIBED:\nLiaison officer for the IDEC desk');
    expect(handed).not.toContain('invoice');
    expect(prisma.recordEntry.findMany).not.toHaveBeenCalled();
  });

  it('their account is read only when nobody described a role', async () => {
    const { service, anthropic } = aService({ said: { fn: 'FINANCE', certainty: 'probable', basis: 'Payments and receipts.' } });
    await service.readTheRole('p-new');
    const handed = anthropic.extract.mock.calls[0][1][0].content as string;
    expect(handed).toContain('nobody described a role');
    expect(handed).toContain('THEIR OWN ACCOUNT:');
  });

  it('the liaison role is one the reader can choose', () => {
    expect(WHAT_KIND_OF_WORK_SCHEMA.input_schema.properties.fn.enum).toContain('GOVERNMENT_LIAISON');
    expect(ROLE_MAPS[RoleFunction.GOVERNMENT_LIAISON].label).toBe('Regulatory and government liaison');
  });

  it('once confirmed it stands, and is not read again', async () => {
    const { service, anthropic, prisma } = aService({ confirmedAt: new Date('2026-09-10') });
    await service.reviseDetectedFunction('p-musa');
    expect(anthropic.extract).not.toHaveBeenCalled();
    expect(prisma.groundParticipant.update).not.toHaveBeenCalled();
  });
});

describe('what Musa reads: the role is put to him once, in one line', () => {
  it('a clear read nobody has confirmed is still asked about', async () => {
    const { service } = aService();
    const block = await service.roleConfirmationBlockFor('p-musa', RoleFunction.GOVERNMENT_LIAISON, 0.6, 2);
    expect(block).toContain('"From what you have told me, most of your work is working with government offices. Is that right? If not, tell me in your own words what you do."');
    expect(block).toContain('as a line of its own and not joined to any other question');
  });

  it('nothing is asked where he has already said what his job is, though nobody asked him', async () => {
    const { service, prisma } = aService();
    prisma.roleInterviewAnswer = { findFirst: jest.fn(async () => ({ roleName: 'IDEC officer', owns: 'I look after the exemption certificates.' })) };
    expect(await service.roleConfirmationBlockFor('p-musa', RoleFunction.GOVERNMENT_LIAISON, 0.6, 2)).toBe('');
    expect(prisma.roleInterviewAnswer.findFirst.mock.calls[0][0].where).toMatchObject({ organizationId: 'org-halden' });
    /* Only what gets in his way was kept: that does not say what his job is, so he is still asked. */
    prisma.roleInterviewAnswer.findFirst.mockResolvedValue({ roleName: NOT_NAMED_YET, owns: null, inTheWay: 'The ministry is slow.' });
    expect(await service.roleConfirmationBlockFor('p-musa', RoleFunction.GOVERNMENT_LIAISON, 0.6, 2)).toContain('Is that right?');
  });

  it('nothing is asked once he has answered', async () => {
    const { service } = aService({ confirmedAt: new Date('2026-09-10') });
    expect(await service.roleConfirmationBlockFor('p-musa', RoleFunction.GOVERNMENT_LIAISON, 0.6, 3)).toBe('');
  });
});

describe('what Ebele reads about Musa on the board', () => {
  const musa = (confirmedAt: Date | null) => buildContribution({
    participants: [{ id: 'm', roleAsDescribed: 'Liaison officer for the IDEC desk', managingOnly: false, detectedFunction: RoleFunction.GOVERNMENT_LIAISON, detectedFunctionConfidence: 0.6, detectedFunctionConfirmedAt: confirmedAt }],
    checkIns: [{ participantId: 'm', sessionNumber: 1, status: CheckInStatus.COMPLETED }],
    entries: [{ participantId: 'm', sessionNumber: 1, text: '[VERIFIABILITY:HIGH] The IDEC renewal letter went to the ministry on 4 September and the certificate expires on 30 September.' }],
    mentions: [],
    dependencies: [],
  } as any, () => 'Musa Bello')[0];

  it('his work is read against liaison work, in that map\'s own words, and never against finance or engineering', () => {
    const reason = musa(new Date('2026-09-10')).reason ?? '';
    expect(reason).toContain('Their work is read against what being on track means for regulatory and government liaison, which is each filing, letter, licence and hearing has a named person at the agency');
    expect(reason).not.toMatch(/finance|engineering|stated role reads as/i);
    expect(musa(new Date('2026-09-10')).fnLabel).toBe('Regulatory and government liaison');
  });
});
