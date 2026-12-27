import { GroundsService } from '../grounds/grounds.service';
import { makeService, person } from './__fixtures__/a-cohort-for-the-session-report';

/**
 * THE REPORT SERVES THE ROUND AS THE CHECK-IN PAGE DOES: ONLY THE PEOPLE THIS READER IS SHOWN (20-day run, retest 12).
 *
 * A recognition round keeps its people from each other (decision 17, peers-are-named). The check-in page already named only
 * the reader in the round it served; the report route asked for the same round without saying who was reading, so it sent
 * every missing person's id, and every decline, to each colleague. getSessionProgress now takes the reader, so there is no
 * unfiltered round for any route to serve. Read here through the real report route over the real count.
 */
function aRecognitionRound() {
  return {
    id: 'g1', organizationId: 'org-1', initiatorId: 'user-lead', createdByUserId: null, scenario: 'RECOGNITION', cadence: 'WEEKLY', timelineDays: 90,
    brief: 'Whether Amara is ready for the team lead role.', peersVisibleToEachOther: null, runsUntilEnded: true, cadenceDays: null, objectives: [],
    /* Forming: nothing is released yet, so the round is served beside it. */
    report: { agreements: [], divergences: [], centralQuestion: null, releasedAt: null, releasedSessions: [], findings: [], sharedAs: null },
    participants: [
      person('lead', 'user-lead', 'INITIATOR', 'Tunde', 'Alabi', 0),
      person('amara', 'user-amara', 'PARTICIPANT', 'Amara', 'Obi', 1),
      person('kwame', 'user-kwame', 'PARTICIPANT', 'Kwame', 'Mensah', 2),
      person('lola', 'user-lola', 'PARTICIPANT', 'Lola', 'Adeyemi', 3),
      person('seyi', 'user-seyi', 'PARTICIPANT', 'Seyi', 'Okon', 4),
    ],
  };
}

function theReportRoute() {
  const ground = aRecognitionRound();
  const service: any = makeService(ground);
  /* The real count, over the same people: Kwame has answered, Seyi said no, Amara and Lola have not answered yet. */
  const at = new Date('2026-09-02T09:00:00Z');
  const said = { kwame: 'COMPLETED', seyi: 'DECLINED', lead: 'COMPLETED' } as Record<string, string>;
  const checkIns = ground.participants.map((p, i) => ({
    id: `c${i}`, participantId: p.id, sessionNumber: 1, status: said[p.id] ?? 'IN_PROGRESS', createdAt: at, availableFrom: null, startedAt: at,
    completedAt: said[p.id] === 'COMPLETED' ? at : null, closedReason: null, turns: [{ id: `t${i}`, createdAt: at }],
  }));
  const groundsPrisma: any = {
    ground: { findUnique: jest.fn(async () => ({ ...ground, participants: ground.participants.map((p) => ({ ...p, acceptedAt: at })), checkIns })) },
  };
  service.grounds = new GroundsService(groundsPrisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
  return service;
}

const OTHERS = ['amara', 'lola', 'seyi'];

describe('the report route names in the round only the people the reader is shown', () => {
  it('a colleague on a recognition round is sent nobody else\'s id, waiting or declined', async () => {
    const res: any = await theReportRoute().get('g1', 'user-kwame', 'org-1');
    expect(res.sessionProgress).toBeTruthy();
    expect(res.sessionProgress.missingParticipantIds).toEqual([]);
    expect(res.sessionProgress.declinedParticipantIds).toEqual([]);
    expect(res.declined).toEqual([]);
    const served = JSON.stringify({ round: res.sessionProgress, declined: res.declined });
    for (const id of OTHERS) expect(served).not.toContain(`"${id}"`);
  });

  it('a colleague who has not answered is still told the round waits on them, and on nobody they are not shown', async () => {
    const res: any = await theReportRoute().get('g1', 'user-lola', 'org-1');
    expect(res.sessionProgress.missingParticipantIds).toEqual(['lola']);
    expect(res.sessionProgress.requestingUserIsMissing).toBe(true);
    expect(res.declined).toEqual([]);
  });

  it('the lead who runs it is named everybody the round waits on, and who said no', async () => {
    const res: any = await theReportRoute().get('g1', 'user-lead', 'org-1');
    expect([...res.sessionProgress.missingParticipantIds].sort()).toEqual(['amara', 'lola']);
    expect(res.sessionProgress.declinedParticipantIds).toEqual(['seyi']);
    expect(res.declined.map((d: any) => d.participantId)).toEqual(['seyi']);
  });
});
