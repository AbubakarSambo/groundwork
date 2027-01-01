import { askGroundwork, textOf } from './request-92-harness';

/**
 * AN UPDATE IS READ AGAINST THIS ORGANISATION'S RECORD ONLY (channels month, run 9, R9-23).
 *
 * Zawadi is in Kijani and in Tumaini with one sign-in. She emailed Tumaini's own address her Monday update ("garage paid, January salaries
 * done, December audit file sent"). The email was placed in Tumaini, but what she had written before was read from every check-in of her
 * sign-in, so she was answered with a line from her Kijani check-in "Updates on spending reports", about a courier invoice. What she wrote is
 * read from the check-ins of the organisation the message reached, and an update is thanked first.
 */
describe('an update from somebody in two organisations', () => {
  const KIJANI_LINE = { content: 'Kijani spend this week is KES 187,950. The courier invoice from last week is still with Mr Sankale.', createdAt: new Date('2027-01-22T12:40:00Z'), checkInId: 'ck-k', checkIn: { participantId: 'pk', ground: { label: 'Updates on spending reports' } } };
  const UPDATE = 'Last week: garage paid, January salaries done, December audit file sent to the auditors. This week: January bank reconciliation. Nothing needs Amani.';

  function zawadiInTumaini() {
    const engine = { respond: jest.fn(async () => { throw new Error('no composing here'); }), extract: jest.fn(async (_p: string, _h: any[], tool: any) => (tool?.name === 'what_they_mean' ? { kind: 'update' } : null)) };
    const h = askGroundwork({ userId: 'u-z', engine });
    /* The table holds her Kijani line; only a read that does not say which organisation finds it. */
    const findMany = jest.fn(async ({ where }: any) => (where?.checkIn?.participant?.ground?.organizationId === 'org-a' ? [] : [KIJANI_LINE]));
    h.prisma.conversationTurn = { findMany };
    h.prisma.recordEntry = { updateMany: jest.fn(async () => ({ count: 0 })) };
    /* She has her session for this period in Tumaini, so the update is not passed on; no lane answers it. */
    (h.service as any).theirRunningCheckIns = async () => ['Monday check-in'];
    (h.service as any).answer = async () => ({ lane: 'unplaced', composedBy: 'rules', blocks: [{ type: 'text', body: 'I cannot answer that one yet.' }] });
    return { ...h, h, findMany };
  }

  it('is never answered with a line from her other organisation', async () => {
    const z = zawadiInTumaini();
    const said = textOf(await z.service.respond('org-a', 'p1', UPDATE));
    expect(said).not.toMatch(/Updates on spending reports|courier|Sankale/);
    for (const [args] of z.findMany.mock.calls) expect(args.where.checkIn.participant.ground.organizationId).toBe('org-a');
    /* Changed 25 December: an update is no longer read against her turns at all; what it is checked against is read from where she is, so
       that is the read this holds to the organisation the message reached. */
    const places = (z.h.prisma.groundParticipant.findMany as jest.Mock).mock.calls.map(([a]) => a.where).filter((w) => w?.userId === 'u-z' && w.ground);
    expect(places.length).toBeGreaterThan(0);
    for (const where of places) expect(where.ground.organizationId).toBe('org-a');
  });

  /* 25 December 2026: a correction said on WhatsApp was checked against every check-in she is in, one her lead keeps in the app included. */
  it('and on WhatsApp a correction is never checked against a check-in kept in the app', async () => {
    const z = zawadiInTumaini();
    z.h.prisma.ground.findMany = jest.fn(async ({ where }: any) => (where?.overWhatsApp === false ? [{ id: 'g-plan' }] : []));
    (z.h.service as any).engine.extract = jest.fn(async (_p: string, _h: any[], tool: any) => (tool?.name === 'what_they_mean' ? { kind: 'correction' } : null));
    await z.h.service.respondOnWhatsApp('org-a', 'p1', "That's not right, I sent the audit file on Monday.").catch(() => undefined);
    const places = (z.h.prisma.groundParticipant.findMany as jest.Mock).mock.calls.map(([a]) => a.where).filter((w) => w?.userId === 'u-z' && w.ground);
    expect(places.length).toBeGreaterThan(0);
    for (const where of places) expect(where.ground.id).toEqual({ notIn: ['g-plan'] });
  });

  it('is thanked first, and never met with "I checked" as if it were a claim under test', async () => {
    const said = textOf(await zawadiInTumaini().service.respond('org-a', 'p1', UPDATE));
    expect(said).toMatch(/^Thank you\./);
    expect(said).not.toMatch(/I checked/);
  });
});

/*
 * D-09-01 (retest 2): Jabari runs check-ins and also answers Amani's. His "every person in my team would give you a different answer about
 * what matters most this quarter" was told "I have not added that to your check-in yet", because the check-ins he runs were read only for somebody in
 * no running check-in. News from somebody who runs a check-in is answered from the record by the model, whatever else he answers.
 */
describe('news from a lead who runs a check-in and answers another', () => {
  it('is answered from the record, never told it is not on his record', async () => {
    const engine = { respond: jest.fn(async () => { throw new Error('no composing here'); }), extract: jest.fn(async (_p: string, _h: any[], tool: any) => (tool?.name === 'what_they_mean' ? { kind: 'update' } : null)) };
    const h = askGroundwork({ userId: 'u-jabari', engine, grounds: [{ id: 'g-j', label: 'R09 Friday wrap', initiatorId: 'u-jabari', organizationId: 'org-a' }] });
    h.prisma.conversationTurn = { findMany: jest.fn(async () => []) };
    h.prisma.recordEntry = { updateMany: jest.fn(async () => ({ count: 0 })) };
    (h.service as any).theirRunningCheckIns = async () => ['Monday check-in'];
    (h.service as any).answer = async () => ({ lane: 'unplaced', composedBy: 'rules', blocks: [{ type: 'text', body: 'I cannot answer that one yet.' }] });
    const fromTheRecord = jest.fn(async () => ({ lane: 'answer_from_documents', composedBy: 'model', blocks: [{ type: 'text', body: 'Would you like me to ask each of them, on their own, what they think matters most this quarter?' }] }));
    (h.service as any).aQuestionAnsweredFromTheDocuments = fromTheRecord;
    const said = textOf(await h.service.respond('org-a', 'p1', 'Honestly every person in my team would give you a different answer about what matters most this quarter.'));
    expect(said).toBe('Would you like me to ask each of them, on their own, what they think matters most this quarter?');
    expect(said).not.toMatch(/not on your record/);
    expect(fromTheRecord).toHaveBeenCalled();
  });
});
