import { theRecordChangedIsToldBy } from '../account/the-record-changed';
import { afterTheRecordChanged } from '../board/the-risk-writer';
import { hearACarry, type TheCarryDoors } from './a-message-is-carried';
import { WAIT_OVER_SCHEMA } from '../conversation/a-wait-is-over-from-what-it-means';
import { BoardListener } from '../board/board.listener';
import { GroundworkEvents } from '../../common/events';
import { aWaitSaidInFull } from '../board/a-wait-said-in-full';

/**
 * A LEAD'S ANSWER SENT TO THE PERSON WHO ASKED ENDS THE WAIT FOR IT (channels month, run 12, R12-6).
 *
 * Faith wrote in her Monday check-in on 19 January "can we waive the reconnection fee for people who were cut off because of a wrong
 * estimate? I need a yes or no from Amani", and a wait was kept: Faith waiting on Amani for that yes or no. On 21 January Amani wrote "Tell
 * Faith yes, waive the reconnection fee but only for the December estimate cases", and it reached her at once. On 23 January his summary
 * still said "Faith Mwende asked for a yes or no on waiving reconnection fees" under "Two things are waiting on you right now": the wait,
 * the one record the summary, the morning, Today, the board and Ask read, was read again only against lines said in check-ins, never against
 * what he sent through Groundwork, and nothing read it again when his message went.
 *
 * Now the message he sent is read where it is kept, as one more thing he said, and the waits are read again the moment it goes.
 */
const ORG = 'org-tumaini';
const NOW = new Date('2027-01-21T13:30:00Z');
const FAITH_ASKED = new Date('2027-01-19T09:40:00Z');
const HIS_WORDS = 'Tell Faith yes, waive the reconnection fee but only for the December estimate cases. Not for anyone else.';
const FOR_FAITH = 'Yes, waive the reconnection fee but only for the December estimate cases. Not for anyone else.';

function tumaini() {
  const people: any[] = [
    { id: 'p-amani', organizationId: ORG, externalId: 'amani', displayName: 'Amani Otieno', givenName: 'Amani', email: 'amani@tumaini.test', phone: '+254711200001', active: true, linkedUserId: 'u-amani' },
    { id: 'p-faith', organizationId: ORG, externalId: 'faith', displayName: 'Faith Mwende', givenName: 'Faith', email: 'faith@tumaini.test', phone: '+254711200004', active: true, linkedUserId: 'u-faith', managerExternalId: 'amani' },
  ];
  const users: Record<string, any> = {
    'u-amani': { id: 'u-amani', firstName: 'Amani', lastName: 'Otieno', email: 'amani@tumaini.test', phoneNumber: '+254711200001' },
    'u-faith': { id: 'u-faith', firstName: 'Faith', lastName: 'Mwende', email: 'faith@tumaini.test', phoneNumber: '+254711200004' },
  };
  const participants = [
    { id: 'gp-amani', groundId: 'g-monday', userId: 'u-amani', email: 'amani@tumaini.test', nameGiven: null, partyType: 'INITIATOR', managingOnly: true, createdAt: NOW, user: users['u-amani'] },
    { id: 'gp-faith', groundId: 'g-monday', userId: 'u-faith', email: 'faith@tumaini.test', nameGiven: null, partyType: 'PARTICIPANT', managingOnly: false, createdAt: NOW, user: users['u-faith'] },
  ];
  const monday = {
    id: 'g-monday', organizationId: ORG, label: 'Monday check-in', initiatorId: 'u-amani', scenario: 'PULSE_CHECK', peersVisibleToEachOther: false, initiator: users['u-amani'], participants,
  };
  const waits: any[] = [
    { id: 'w-fee', groundId: 'g-monday', fromParticipantId: 'gp-faith', onParticipantId: 'gp-amani', onLabel: null, status: 'WAITING', clearedAt: null, createdAt: FAITH_ASKED, sourceCheckInId: 'ci-faith-1',
      what: 'a yes or no decision on waiving the reconnection fee for customers who were cut off because of a wrong estimate' },
  ];
  const fits = (r: any, where: any): boolean => Object.entries(where ?? {}).every(([k, v]: [string, any]) => (v && typeof v === 'object' && 'in' in v ? v.in.includes(r[k]) : r[k] === v));
  const jobs: any[] = [];
  const tables: any = {
    person: { findFirst: async ({ where }: any) => people.find((r) => fits(r, where)) ?? null, findMany: async ({ where }: any) => people.filter((r) => fits(r, where)) },
    user: { findUnique: async ({ where }: any) => users[where?.id] ?? null, findFirst: async () => null, findMany: async () => [] },
    organizationMembership: { findUnique: async ({ where }: any) => (where?.userId_organizationId?.userId === 'u-amani' ? { role: 'ADMIN' } : { role: 'MEMBER' }) },
    organization: { findUnique: async () => ({ country: 'KE', timeZone: 'Africa/Nairobi' }), findMany: async () => [{ id: ORG }] },
    ground: { findMany: async () => [monday], findUnique: async () => monday, findFirst: async () => monday },
    groundParticipant: { findMany: async () => participants },
    groundDependency: {
      findMany: async ({ where }: any) => waits.filter((w) => !w.clearedAt && (!where?.status?.in || where.status.in.includes(w.status))),
      updateMany: async ({ where, data }: any) => { for (const w of waits) if (w.id === where.id && !w.clearedAt) Object.assign(w, data); return { count: 1 }; },
    },
    workItem: { findMany: async () => [{ id: 'i-fee', groundId: 'g-monday', name: 'Reconnection fee waiver', stage: 'open', ownerParticipantId: 'gp-faith', sourceEntryId: null, fields: { status: 'waiting for a yes or no' } }] },
    recordEntry: { findMany: async () => [] },
    assistantProposal: { findMany: async () => [], findFirst: async () => null },
    persistentJob: {
      findMany: async ({ where }: any) => jobs.filter((j) => (!where.principalUserId || j.principalUserId === where.principalUserId) && j.state === where.state
        && (!where.organizationId || j.organizationId === where.organizationId) && (!where.kind?.startsWith || String(j.kind).startsWith(where.kind.startsWith))),
      create: async ({ data }: any) => { const row = { id: `job-${jobs.length + 1}`, createdAt: NOW, ...data }; jobs.push(row); return row; },
      update: async ({ where, data }: any) => Object.assign(jobs.find((j) => j.id === where.id), data),
    },
    platformSetting: { findUnique: async () => null, create: async ({ data }: any) => data },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: () => async () => null }) });
  return { prisma, waits };
}

/** The model, standing in. For the waits, it ends a wait only from a line it was shown that gives the yes or no asked for. */
function theDoors(prisma: any) {
  const shownForTheWaits: string[] = [];
  const engine = {
    extract: async (_s: string, messages: any[], schema: any) => {
      const content = String(messages?.[0]?.content ?? '');
      if (schema?.name === WAIT_OVER_SCHEMA.name) {
        shownForTheWaits.push(content);
        const line = /^- (\S+): Amani Otieno, a message sent through Groundwork, in a message to Faith Mwende, on [\d-]+: "Yes, waive the reconnection fee/m.exec(content);
        return { over: line ? [{ waitId: 'w-fee', shownBy: line[1], why: 'Amani gave Faith his yes on the waiver.' }] : [] };
      }
      /* The stand-in for the model's read of their reply to the say-back, the only read that sends it (fix round 29, D-12-R29-01). */ if (schema?.name === 'what_they_do') return { does: /Their message: no\b/i.test(String(messages?.[0]?.content)) ? 'no' : 'yes' };
      if (/^\d+\. Faith Mwende/m.test(content)) return { to: Number(/^(\d+)\. Faith Mwende/m.exec(content)![1]), words: FOR_FAITH, lines: [], share: false, said: [] };
      return null;
    },
  };
  /* Changed 24 December (one-source plan, step 3): the carried message says the record changed through the one event; the app's reports
     listener hands it to the risk writer's follower, and here the follower is handed it directly, with this office's database and model. */
  theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => [await afterTheRecordChanged({ prisma, anthropic: engine as any }, p.groundId, p.heard, !!p.everything)] });
  const doors: TheCarryDoors = {
    prisma, engine, prompts: { getActive: async () => null },
    send: {
      prisma,
      whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async () => ({ sent: true }) },
      email: { sendTheMessageByEmail: async () => 'sent' },
      frontendUrl: 'https://app.myground.work',
    } as any,
  };
  return { doors, shownForTheWaits };
}

const settle = async (until: () => boolean) => { for (let i = 0; i < 40 && !until(); i++) await new Promise((r) => setTimeout(r, 10)); };

describe('a lead\'s answer sent to the person who asked ends the wait for it (R12-6)', () => {
  it('Faith asks, Amani\'s yes goes to her, and her wait on him is over in the one record everything reads', async () => {
    const t = tumaini();
    const { doors, shownForTheWaits } = theDoors(t.prisma);
    const amaniOnTheBoard = (w: any) => aWaitSaidInFull({ from: 'Faith Mwende', fromParticipantId: w.fromParticipantId, on: 'Amani Otieno', onParticipantId: w.onParticipantId, status: w.status, what: w.what }, 'gp-amani');
    const before = amaniOnTheBoard(t.waits[0]);

    /* Changed 30 December 2026: every message is said back first, so it goes on his yes and no longer at once. */
    await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: HIS_WORDS, now: NOW });
    expect(t.waits[0].clearedAt).toBeFalsy();
    const back = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: 'Yes', now: NOW });
    await settle(() => !!t.waits[0].clearedAt);
    const after = amaniOnTheBoard(t.waits[0]);
    console.log(`WHAT AMANI READS WHEN HE SENDS IT\n${back}\n\nWHAT HE READ ABOUT FAITH BEFORE\n${before}\n\nWHAT HE READS AFTER\n${after}`);

    expect(back).toMatch(/^I have sent Faith your message on WhatsApp/);
    expect(before).toBe('Faith Mwende is waiting on you.');
    /* The waits were read again when it went, with his message among what they were read against. */
    expect(shownForTheWaits.join('\n')).toMatch(/Amani Otieno, a message sent through Groundwork, in a message to Faith Mwende, on 2027-01-21: "Yes, waive the reconnection fee but only for the December estimate cases/);
    expect(t.waits[0]).toMatchObject({ status: 'CLEARED' });
    expect(new Date(t.waits[0].clearedAt).toISOString()).toBe(NOW.toISOString());
    expect(after).toBe('Faith Mwende was waiting on you, and that has been cleared.');
  });

  /*
   * A WAIT ON AN ITEM, IN A CHECK-IN THE APPROVER DOES NOT RUN (31 December 2026). Daniel (here Faith) waited for Adam's (here Amani's) approval of
   * an order; Adam approved it in Ask. The item is read again with his message, which ends the wait, and then the report of that check-in hears that its record changed.
   */
  it('Daniel waits for Adam\'s approval of an order, Adam approves in Ask, and the board and the report no longer say Daniel waits on him', async () => {
    const t = tumaini();
    const { doors } = theDoors(t.prisma);
    const monday = await t.prisma.ground.findUnique();
    Object.assign(monday, { initiatorId: 'u-lead', kindOfWork: "an office's open items", brief: 'Where each order stands.' });
    monday.participants.forEach((p: any) => { p.partyType = 'PARTICIPANT'; p.leftAt = null; });
    t.prisma.ground.findMany = async ({ where }: any) => (where?.initiatorId && where.initiatorId !== monday.initiatorId ? [] : [monday]);
    t.waits[0].workItemId = 'i-fee';
    const reader = { extract: async (_s: string, m: any[]) => {
      const line = /^\[(\S+)\] On [\d-]+, Amani Otieno sent Faith Mwende: Yes, waive/m.exec(String(m[0].content));
      return { records: [], waitsOver: line ? [{ waitId: 'w-fee', lineId: line[1] }] : [] };
    } };
    const board = new BoardListener(t.prisma, reader as any);
    const reportsWrittenAgain: { groundId: string; theWaitWasOver: boolean }[] = [];
    theRecordChangedIsToldBy({ emitAsync: async (event: string, p: any) => {
      if (event === GroundworkEvents.RECORD_WRITTEN) return [await board.onTheRecordWritten(p)];
      reportsWrittenAgain.push({ groundId: p.groundId, theWaitWasOver: t.waits[0].status === 'CLEARED' });
      return [];
    } });
    await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: HIS_WORDS, now: NOW });
    await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: 'Yes', now: NOW });
    await settle(() => reportsWrittenAgain.length > 0);
    expect(t.waits[0]).toMatchObject({ status: 'CLEARED' });
    expect(reportsWrittenAgain).toEqual([{ groundId: 'g-monday', theWaitWasOver: true }]);
  });
});
