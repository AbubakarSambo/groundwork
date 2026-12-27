import { ConversationService } from './conversation.service';
import { whereASessionsReportStands } from './where-a-sessions-report-stands';

describe('a session’s own report, as the person reads it', () => {
  it('a finished session with no report says it was not kept, instead of leaving the page waiting', () => {
    expect(whereASessionsReportStands({ report: null, finishedAt: new Date() })).toEqual({
      state: 'not-kept',
      says: 'There is no report for this check-in yet. What you said is below.',
    });
  });
  it('an open session and a kept report say so too', () => {
    expect(whereASessionsReportStands({ report: null, finishedAt: null }).state).toBe('open');
    expect(whereASessionsReportStands({ report: { a: 1 }, finishedAt: new Date() }).state).toBe('ready');
  });
  it('the route serves that state beside the report, for a finished session whose report was never written', async () => {
    const svc: any = Object.create(ConversationService.prototype);
    svc.loadOwnedCheckIn = async () => ({ id: 'c1' });
    svc.prisma = { checkIn: { findUnique: async () => ({ sessionReport: null, completedAt: new Date('2026-10-08T10:00:00Z'), sessionNumber: 1, groundId: 'g1', participant: { partyType: 'MEMBER' } }) } };
    const out = await svc.getSessionReport('c1', 'u1');
    expect(out.report).toBeNull();
    expect(out.state).toBe('not-kept');
    expect(out.says).toBe('There is no report for this check-in yet. What you said is below.');
  });
  it('never says no report was kept while their own report ("Here is what you shared") is kept and drawn beside it (run 9)', async () => {
    const svc: any = Object.create(ConversationService.prototype);
    svc.loadOwnedCheckIn = async () => ({ id: 'c1', participantId: 'p1' });
    svc.prisma = {
      checkIn: { findUnique: async () => ({ sessionReport: null, completedAt: new Date('2026-10-08T10:00:00Z'), sessionNumber: 1, groundId: 'g1', participant: { partyType: 'MEMBER' } }) },
      /* Changed for D-255A: their own report counts for this check-in only when it was written after it finished. */
      groundParticipant: { findUnique: async () => ({ soloArtifact: 'Here is what you shared. You sold 23 lanterns.', soloArtifactAt: new Date('2026-10-08T10:02:00Z') }) },
    };
    const out = await svc.getSessionReport('c1', 'u1');
    expect(out.state).toBe('ready');
    expect(out.says).not.toMatch(/No report was kept/);
  });
  /* D-255A, day 01 retest 14: Pieter's check-in 5 read ready for fifteen minutes from check-in 4's report. */
  it('an earlier check-in\'s report never makes this one ready', async () => {
    const { theCheckInsWhoseReportIsReady } = require('./where-a-sessions-report-stands');
    const rows = [
      { id: 'c4', sessionReport: null, writesOwed: null, completedAt: new Date('2027-01-06T10:00:00Z'), participant: { soloArtifact: 'Check-in 4, as you shared it.', soloArtifactAt: new Date('2027-01-06T10:03:00Z') } },
      { id: 'c5', sessionReport: null, writesOwed: null, completedAt: new Date('2027-01-13T09:00:00Z'), participant: { soloArtifact: 'Check-in 4, as you shared it.', soloArtifactAt: new Date('2027-01-06T10:03:00Z') } },
    ];
    const prisma = { checkIn: { findMany: async () => rows } };
    expect([...(await theCheckInsWhoseReportIsReady(prisma, ['c4', 'c5']))]).toEqual(['c4']);
    const svc: any = Object.create(ConversationService.prototype);
    svc.loadOwnedCheckIn = async () => ({ id: 'c5', participantId: 'p1' });
    svc.prisma = {
      checkIn: { findUnique: async () => ({ sessionReport: null, completedAt: rows[1].completedAt, sessionNumber: 5, groundId: 'g1', participant: { partyType: 'MEMBER' } }) },
      groundParticipant: { findUnique: async () => rows[1].participant },
    };
    expect((await svc.getSessionReport('c5', 'u1')).state).not.toBe('ready');
  });
});
