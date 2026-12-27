import { aSayBackWaitingFor, CHECK_IN_SETUP_KIND } from './a-check-in-set-up-by-talking';

/**
 * EVERY SAY-BACK WAITING FOR A YES IS READ BY ONE READER (20-day run, round 4, after D-089).
 *
 * aSayBackWaitingFor read a check-in set-up, a message to pass on and a report, but not a request to spend or a stand-in said back in Ask,
 * so on WhatsApp Aisha's open check-in could still be offered under her request to spend, and the reading was told of a say-back only for
 * a quarter of an hour. Now anything said back in Ask waits while it is the last thing Groundwork said to the person (a yes answers the last
 * thing offered, D-046), and the line that says so is in the person's own say-back words.
 */

const SPEND = 'I will send your request to spend KES 1,800 on a charging cable for the test devices to Brian Otieno for approval. Shall I send it?';
const STAND_IN = 'From 18 to 22 January, Brian Otieno will approve leave requests in your place. After that they come back to you. Shall I save this?';

function aWorld(row: { kind: string; summary: string; payload?: any } | null, lastSaid: string | null) {
  const asked: any[] = [];
  const prisma: any = {
    assistantProposal: {
      findFirst: jest.fn(async (q: any) => { asked.push(q.where); return row ? { id: 'pr-1', state: 'PARKED', ...row } : null; }),
      findMany: jest.fn(async () => []),
    },
    assistantTurn: { findMany: jest.fn(async () => (lastSaid === null ? [] : [{ content: lastSaid }])) },
    person: { findFirst: jest.fn(async () => null) },
  };
  return { prisma, asked };
}

describe('a say-back waits through the one reader', () => {
  it('Aisha’s request to spend, the last thing said to her, waits for her yes, in its own words', async () => {
    const w = aWorld({ kind: 'spend_request', summary: SPEND }, SPEND);
    expect(await aSayBackWaitingFor(w.prisma, 'org-kodi', 'aisha')).toEqual({ id: 'pr-1', line: `You have not answered this yet. ${SPEND}`, said: SPEND });
  });

  it('a question from the leave set-up says it is from the leave set-up (day 1 retest 4, D-114)', async () => {
    const Q = 'What happens if the head of the team does not respond within two working days?';
    const w = aWorld({ kind: 'suite_setup', summary: Q, payload: { suite: 'leave' } }, Q);
    expect((await aSayBackWaitingFor(w.prisma, 'org-kodi', 'wanjiru'))?.line).toBe(`This question is from setting up leave requests, and you have not answered it yet. ${Q}`);
  });

  it('Wanjiru’s stand-in, said back in Ask, waits the same way', async () => {
    const w = aWorld({ kind: 'role_map_confirm', summary: STAND_IN }, `${STAND_IN}`);
    expect((await aSayBackWaitingFor(w.prisma, 'org-kodi', 'wanjiru'))?.said).toBe(STAND_IN);
  });

  it('once something else has been said to her since, it no longer waits', async () => {
    const w = aWorld({ kind: 'spend_request', summary: SPEND }, 'You have 12 days of annual leave left this year.');
    expect(await aSayBackWaitingFor(w.prisma, 'org-kodi', 'aisha')).toBeNull();
  });

  it('a check-in being set up, a colleague’s question and the app’s own set-up conversation are not read as say-backs here', async () => {
    const w = aWorld(null, null);
    await aSayBackWaitingFor(w.prisma, 'org-kodi', 'aisha');
    expect(w.asked[0].kind.notIn).toEqual(expect.arrayContaining([CHECK_IN_SETUP_KIND, 'leave_question', 'context_turn']));
  });
});
