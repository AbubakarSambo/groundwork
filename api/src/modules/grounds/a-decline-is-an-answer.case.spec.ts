import { GroundsService } from './grounds.service';
import { CheckInStatus } from '@prisma/client';

/**
 * A DECLINE IS AN ANSWER, AND A ROUND WITH ONE IN IT MUST STILL FINISH.
 *
 * Her decisions: "Round completes, report names the decline", and a decline is "final for that
 * session".
 *
 * THE STATE THIS REPLACES. `POST /check-ins/:id/decline` had worked since it was written - it sets the
 * row to DECLINED - and nothing had ever called it, so a product whose central claim is that taking
 * part is voluntary offered no way to say no. Going silent was the only option, and going silent looks
 * exactly like being slow.
 *
 * WHY IT COULD NOT SIMPLY BE WIRED. This function counted anybody holding an account as still owing an
 * answer and cleared them only on COMPLETED. So a declined party stayed in `missingParticipantIds`
 * permanently: the round never completed, the report never left "forming", and the waiting-on row
 * named them for good. A button on top of that would have manufactured permanently stuck check-ins,
 * which is worse than the missing button it fixed.
 *
 * THE LINE THAT MATTERS is that a decline clears somebody from `missing` WITHOUT being counted in
 * `completed`. Both halves are load-bearing and they pull in opposite directions:
 *   - not in `missing`  -> the round can finish
 *   - not in `completed` -> the report never claims an account it does not hold
 */
function makeService(rows: { participantId: string; status: CheckInStatus; sessionNumber?: number; createdAt?: Date; partyType?: string }[]) {
  /* The rows the one count reads (this-sessions-count.ts): everybody on the check-in, and every row of theirs. getSessionProgress
     reads the session and who has answered it from the same owner the board's header, the check-in's page and Ask read. */
  const at = new Date('2027-01-14T05:02:00Z');
  const participants = [...new Set(rows.map((r) => r.participantId))].map((id) => ({
    id, userId: `u-${id}`, partyType: rows.find((r) => r.participantId === id)?.partyType ?? 'PARTICIPANT', acceptedAt: at, createdAt: at,
  }));
  const checkIns = rows.map((r, i) => ({
    id: `c${i}`, participantId: r.participantId, sessionNumber: r.sessionNumber ?? 1, status: r.status, createdAt: r.createdAt ?? at, availableFrom: null,
    completedAt: r.status === CheckInStatus.COMPLETED ? at : null, closedReason: null,
    turns: r.status === CheckInStatus.NOT_STARTED ? [] : [{ id: `t${i}`, createdAt: at }],
  }));
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({ organizationId: 'o1', scenario: null, timelineDays: null, cadence: null, cadenceDays: null, runsUntilEnded: true, participants, checkIns })) },
  };
  return new GroundsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
}

describe('GW-DECLINE-01: a decline does not hold the round open', () => {
  it('somebody who declined is not still being waited on', async () => {
    const svc = makeService([
      { participantId: 'a', status: CheckInStatus.COMPLETED },
      { participantId: 'b', status: CheckInStatus.DECLINED },
    ]);
    const p = await svc.getSessionProgress('g1', { userId: null, runsIt: true });
    expect(p!.missingParticipantIds).toEqual([]);
    expect(p!.declinedParticipantIds).toEqual(['b']);
  });

  it('but their decline is never counted as an account given', async () => {
    /** The report's standing depends on this: three accounts must never be reported as four. */
    const svc = makeService([
      { participantId: 'a', status: CheckInStatus.COMPLETED },
      { participantId: 'b', status: CheckInStatus.DECLINED },
    ]);
    const p = await svc.getSessionProgress('g1', { userId: null, runsIt: true });
    expect(p!.completed).toBe(1);
    expect(p!.total).toBe(2);
  });

  it('and somebody who has simply not answered yet IS still being waited on', async () => {
    /** The other side of it. If this ever passes for NOT_STARTED, the round closes on people early. */
    const svc = makeService([
      { participantId: 'a', status: CheckInStatus.COMPLETED },
      { participantId: 'b', status: CheckInStatus.NOT_STARTED },
    ]);
    const p = await svc.getSessionProgress('g1', { userId: null, runsIt: true });
    expect(p!.missingParticipantIds).toEqual(['b']);
    expect(p!.declinedParticipantIds).toEqual([]);
  });
});

/**
 * AND IT IS FINAL FOR THAT SESSION. Her second decision, and it has to bite at the WRITE PATHS
 * rather than only in the button - the round has already been allowed to finish on the strength of
 * the decline, so a reopened session typed into afterwards would be adding an account to a round
 * that closed without it.
 *
 * Asserted as source because the rule lives in which LOADER each path picks, and that choice is the
 * fix: `loadOwnedCheckIn` still serves the three read paths, because somebody must be able to read
 * their own record of a session they declined.
 */
describe('GW-DECLINE-02: a declined session cannot be written to', () => {
  const SRC = require('fs')
    .readFileSync(require('path').join(__dirname, '../conversation/conversation.service.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

  const bodyOf = (name: string) => {
    /** Generators are `async *name(`; the star is optional so the stream route is covered. */
    const m = new RegExp(`async \\*?${name}\\(checkInId: string, requestingUserId: (string|WhoIsAsking)`).exec(SRC);
    /* 1,200 characters (17 December): open now first lets go of an open stuck past its time limit (D-359W), so its call to openOnce sits further in. */
    return m ? SRC.slice(m.index, m.index + 1200) : '';
  };

  it('the loader that refuses a settled session exists and names both settled states', () => {
    expect(SRC).toMatch(/private async loadOwnedOpenCheckIn\(/);
    expect(SRC).toMatch(/CheckInStatus\.DECLINED[\s\S]{0,200}?You declined this session/);
    expect(SRC).toMatch(/CheckInStatus\.COMPLETED[\s\S]{0,160}?already finished/);
  });

  /**
   * The four session routes now reach the loader through one door (`openTheDoor`, or
   * `aSessionUnderway` which is that door plus a question) - see a-hold-must-actually-hold.spec.ts.
   * The rule is unchanged: what matters is which loader the path ends up on, and the door picks the
   * refusing one. The two paths outside the door still name it directly.
   */
  it('the door itself picks the refusing loader', () => {
    const door = SRC.slice(SRC.indexOf('private async openTheDoor('), SRC.indexOf('private async openTheDoor(') + 400);
    expect(door).toContain('loadOwnedOpenCheckIn(');
    expect(door).not.toMatch(/loadOwnedCheckIn\(/);
  });

  it.each([
    /* `open` hands two opens at once the same first question (ce35bc25); its work, door first, is `openOnce`. */
    ['open', /openOnce\(/],
    ['openOnce', /openTheDoor\(/],
    ['sendMessage', /aSessionUnderway\(/],
    ['sendMessageStream', /aSessionUnderway\(/],
    ['complete', /openTheDoor\(/],
    ['documentReceived', /loadOwnedOpenCheckIn\(/],
    ['decline', /loadOwnedOpenCheckIn\(/],
  ])('%s refuses a declined session', (method, through) => {
    expect(bodyOf(method as string)).toMatch(through as RegExp);
  });

  it.each(['getTranscript', 'getDownload', 'getSoloArtifact'])(
    '%s still works on one, because reading your own record is not writing to it',
    (method) => {
      const body = bodyOf(method);
      expect(body).toContain('loadOwnedCheckIn(');
      expect(body).not.toContain('loadOwnedOpenCheckIn(');
    },
  );
});

/**
 * AND NOBODY IS NAMED BY THEIR EMAIL ADDRESS IN THE SHARED REPORT. W-UX-4.
 *
 * Found by reading the released report the decline notice was just added to: the end-state list under
 * it showed "sahar@meridianhealth.test" beside two people shown by role. The label was
 * `roleAsDescribed?.trim() || p.email` - a chain that never consults the NAME at all, which is the
 * seventh hand-written version of this in the codebase and the only one that skipped names entirely.
 *
 * The rule: anything rendered INSIDE the shared report is named through `labelsForParties`. That map
 * is what the report's own sentences are written in, and it carries the privacy behaviour - a viewer
 * not entitled to a real name gets the role, and the address never appears.
 */
describe('GW-DECLINE-03: the shared report names people one way', () => {
  const SRC = require('fs')
    .readFileSync(require('path').join(__dirname, '../resolution/resolution.service.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

  it('the end-state list uses the report label map, then puts the names back', () => {
    /**
     * BOTH HALVES, because the first one alone was a visible regression. Using `labelsForParties`
     * killed the raw address and replaced it with "the initiator" - the report's internal shorthand,
     * shown to the person it referred to. `namesVisibleTo` is the per-viewer step that swaps real
     * names back in for the people this reader is entitled to see, and it is what the rest of the
     * report already does.
     */
    expect(SRC).toContain('labelsForParties(everybody as any)');
    /* Changed with decision 115: the names now take the check-in's own setting for whether colleagues see each other,
       and the label itself is never shown (see the-ending-panel-says-names-never-labels.spec.ts). */
    expect(SRC).toContain('namesVisibleTo(viewer?.id ?? null, everybody as any, viewerIsLead || peersAreNamed)');
    expect(SRC).toContain('whatEachLabelIsCalled(everybody as any');
    expect(SRC).not.toContain('label: names.get(label) ?? label');
  });

  it('and no longer falls back to a raw address', () => {
    expect(SRC).not.toMatch(/roleAsDescribed\?\.trim\(\) \|\| p\.email/);
  });

  it('the query selects the name, or the map has nothing to prefer', () => {
    /** Without `user`, `labelsForParties` silently falls through to roles for everybody. */
    expect(SRC).toMatch(/user: \{ select: \{ firstName: true, lastName: true, email: true \} \}/);
  });
});

/**
 * THE GATE READS THE TEAM'S SESSION, NEVER THE LEAD'S OWN COUNT (20-day run, retest 12, D-02-R12-03). On D2U2 Achieng had answered sixteen
 * check-ins of her own when Wairimu finished her first, which is the team's session. The round was read as the highest session anybody had
 * finished, sixteen, so Wairimu was still waited on and read "Check in first, then you'll see the board." after she had checked in.
 */
describe('a person who has answered the team\'s session is not waited on', () => {
  it('Wairimu, who finished her first check-in, is not missing while the lead has answered sixteen of her own', async () => {
    const lead = Array.from({ length: 16 }, (_, i) => ({ participantId: 'achieng', partyType: 'INITIATOR', sessionNumber: i + 1, status: CheckInStatus.COMPLETED, createdAt: new Date(Date.UTC(2027, 0, 14, 6 + i)) }));
    const svc = makeService([
      ...lead,
      { participantId: 'wairimu', sessionNumber: 1, status: CheckInStatus.COMPLETED, createdAt: new Date('2027-01-14T05:02:09Z') },
      { participantId: 'otieno', sessionNumber: 1, status: CheckInStatus.NOT_STARTED, createdAt: new Date('2027-01-14T05:02:09Z') },
    ]);
    const p = await svc.getSessionProgress('d2u2', { userId: null, runsIt: true });
    expect(p!.sessionNumber).toBe(1);
    expect(p!.missingParticipantIds).toEqual(['otieno']);
    const { theyOweAnAccountFirst } = require('../board/a-board-is-not-read-before-you-answer');
    expect(theyOweAnAccountFirst({ participantId: 'wairimu', runsThisGround: false }, p)).toBe(false);
    expect(theyOweAnAccountFirst({ participantId: 'otieno', runsThisGround: false }, p)).toBe(true);
  });
});
