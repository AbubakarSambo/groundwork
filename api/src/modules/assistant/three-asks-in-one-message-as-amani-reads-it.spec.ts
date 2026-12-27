import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { CORRECTION_REPLY_PROMPT } from './the-reply-to-a-correction';
import { askGroundwork } from './request-92-harness';
import { asATextMessage } from '../public-api/a-reply-reads-as-a-text-message';
import { CHECK_IN_SETUP_KIND, CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { CORRECTION_PROMPT } from './a-correction-is-checked-like-a-claim';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { THE_ASSESSMENT_KIND } from '../conversation/the-assessment';

/**
 * THREE ASKS IN ONE MESSAGE, AS AMANI READS IT ON WHATSAPP (channels month, run 6, R6-29; event m-amani-12).
 *
 * Amani wrote "Three things. Move the Monday check-in to Tuesday from next week. Faith's waiver is settled so no need to keep asking about
 * it. And who hasn't answered this week?" and read "I cannot change the check-in schedule from here, Faith's waiver is not on the open list,
 * and Joseph Kirui is the only person in the Monday check-in who has not answered this week." The one reading took it for one thing, the
 * schedule change, which went to a lane that answers from the record, so nothing was done about any of it. Now the reading gives each ask in
 * his words, and each goes its own road: the question is answered from the record, and the day move and the waiver, both his own decisions
 * about the check-in he runs, are done at once and said as done, with no yes asked (channels month, run 11, R11-25): the day through the
 * schedule's own writer, the waiver settled by him on its item, so the next check-in, the board and Ask stop asking about it. The model is stubbed with what Gemini
 * gives back for each step; what is checked is what he reads, and what is written, and when.
 */

const ALL = "Three things. Move the Monday check-in to Tuesday from next week. Faith's waiver is settled so no need to keep asking about it. And who hasn't answered this week?";
const MOVE = 'Move the Monday check-in to Tuesday from next week.';
const SETTLED = "Faith's waiver is settled, so no need to keep asking about it.";
const WHO = "Who hasn't answered this week?";

const LIVE = [{
  id: 'monday', label: 'Monday department updates', brief: 'Each week you tell me what your department achieved, what it is working on and where it needs help.', cadence: 'WEEKLY', cadenceAnchorDay: 1,
  participants: [
    { id: 'pp-amani', userId: 'amani', email: 'amani@tumaini.test', user: { firstName: 'Amani', lastName: 'Mwangi' } },
    { id: 'pp-joseph', userId: 'joseph', email: 'joseph@tumaini.test', user: { firstName: 'Joseph', lastName: 'Kirui' } },
    { id: 'pp-faith', userId: 'faith', email: 'faith@tumaini.test', user: { firstName: 'Faith', lastName: 'Wambui' } },
  ],
}];

const ROSTER = [
  { externalId: 'amani-x', displayName: 'Amani Mwangi', email: 'amani@tumaini.test', phone: '+254711200001', managerExternalId: null },
  { externalId: 'joseph-x', displayName: 'Joseph Kirui', email: 'joseph@tumaini.test', phone: null, managerExternalId: 'amani-x' },
  { externalId: 'faith-x', displayName: 'Faith Wambui', email: 'faith@tumaini.test', phone: null, managerExternalId: 'amani-x' },
];

/** What Gemini gives back: the one reading of each message, the set-up's turn, the correction's check, and the answer from the record. */
const READS: Record<string, any> = {
  [ALL]: { kind: 'wants', guide: 'change_a_check_in', asks: [MOVE, SETTLED, WHO] },
  [MOVE]: { kind: 'wants', guide: 'change_a_check_in' },
  [SETTLED]: { kind: 'correction', about: "Faith's waiver" },
  [WHO]: { kind: 'question' },
};
const FAITHS_EMAIL = "Faith's waiver of the 38 reconnection fees is settled, as you say. Nobody will be asked about it again.";
/* Faith's last check-in, as the run held it: the proof Groundwork still wanted, and the question it meant to ask her next. */
const FAITHS_CHECK_IN = 'ci-faith-3';
const CLAIM = 'r1.claims.0';
const QUESTION = 'r1.stillOpen.0';
const faithsAssessment = () => ({
  kind: THE_ASSESSMENT_KIND, version: 1,
  about: { who: 'Faith Wambui', checkInId: FAITHS_CHECK_IN, groundId: 'monday', participantId: 'pp-faith', isTheLead: false, howItEnded: 'finished' },
  messages: [{ n: 1, where: 'check-in', at: '2027-01-12T08:00:00Z' }],
  claims: [{ id: CLAIM, from: [1], claim: 'Faith and her team called all 214 estimate customers by Friday', proof: 'said', words: 'Done, we called all 214 estimate customers by Friday.', isWork: true, whoMaySee: 'the people in this check-in', needsProof: true, proofAsked: true, saidWordForWord: true }],
  stillOpen: [{ id: QUESTION, from: [1], words: 'Done, we called all 214 estimate customers by Friday. 38 reconnection fees waived as Amani agreed.', question: 'Can you share a list or message from Amani showing the 214 customer calls and 38 reconnection fee waivers?', whoMaySee: 'the people in this check-in', saidWordForWord: true }],
});
const JOSEPH = 'Joseph Kirui is the only person in the Monday department updates who has not answered this week.';
/* R13-15: what changed, after "Done.", and nothing about wording inside or thanks for his own instruction. */
const MOVED = 'Done. From the next check-in, the people in it will check in every Tuesday instead of every Monday.';

function amani(reads: Record<string, any> = READS, setUp: (prompt: string) => any = () => ({ reply: '', changes: [{ checkIn: 1, day: 'Tuesday' }], plainlyAsked: true })) {
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[], tool?: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      const content = String(h[0]?.content ?? '');
      if (prompt === UNDERSTAND_PROMPT) return reads[content.split('\n')[0]] ?? { kind: 'other' };
      if (prompt === CHECK_IN_SETUP_PROMPT) return /Their new message: Move the Monday check-in to Tuesday/.test(content) ? setUp(prompt) : { reply: 'Go on.' };
      /* What Gemini does with what it is handed: the proof and the question about the waiver are in the asks of the check-in he runs. */
      if (prompt === CORRECTION_PROMPT) return content.includes(`${FAITHS_CHECK_IN}#${QUESTION}`) && content.includes(`${FAITHS_CHECK_IN}#${CLAIM}`)
        ? { verdict: 'backed', found: FAITHS_EMAIL, waitsOver: ['w-waiver'], settled: [`${FAITHS_CHECK_IN}#${CLAIM}`, `${FAITHS_CHECK_IN}#${QUESTION}`] } : null;
      /* Changed 22 December (BB4, D-02-R22-01): the reply is written after the writes, from the rows they changed; Gemini says the settled waiver
         only when it is handed as written. */
      /* Changed 26 December (D-02-R26-04): the settled point is handed as what moved ("... is settled"), never as "Now it says "settled by you"". */
      if (prompt === CORRECTION_REPLY_PROMPT) return content.includes("- Faith Wambui's open point in Monday department updates is settled") && !content.includes('- None. Nothing was changed.') ? { reply: FAITHS_EMAIL } : null;
      if (prompt === ANSWER_FROM_THE_DOCUMENTS_PROMPT) return { found: true, lead: JOSEPH };
      return null;
    }),
  };
  const h = askGroundwork({ userId: 'amani', role: 'MEMBER', engine });
  const kept: any[] = [];
  h.prisma.assistantProposal.create = jest.fn(async ({ data }: any) => { const r = { id: `pr${kept.length + 1}`, state: 'PARKED', createdAt: new Date(), ...data }; kept.push(r); return r; });
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any = {}) => [...kept].reverse().find((r) => r.state === (where?.state ?? 'PARKED') && (!where?.kind || r.kind === where.kind) && (!where?.id || r.id === where.id)) ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async () => kept.filter((r) => r.state === 'PARKED'));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(kept.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async ({ where, data }: any) => {
    const hit = kept.filter((r) => (!where.id || r.id === where.id) && (!where.state || r.state === where.state) && (!where.kind || r.kind === where.kind));
    for (const r of hit) Object.assign(r, data);
    return { count: hit.length };
  });
  h.prisma.person.findFirst = jest.fn(async () => ({ id: 'p1', externalId: 'amani-x', displayName: 'Amani Mwangi', active: true, linkedUserId: 'amani', email: 'amani@tumaini.test', phone: '+254711200001' }));
  h.prisma.person.findMany = jest.fn(async ({ where }: any = {}) => (where?.active === false ? [] : ROSTER));
  h.prisma.ground.findMany = jest.fn(async () => LIVE);
  h.prisma.organization.findUnique = jest.fn(async () => ({ name: 'Tumaini Water', whatsappAddOnOn: true, whatsappFreeUntil: null }));
  h.prisma.user.findUnique = jest.fn(async () => ({ id: 'amani', firstName: 'Amani', role: 'MEMBER', organizationId: 'org-a', phoneNumber: '+254711200001' }));
  /* His place in the check-in he runs, and the wait about Faith's waiver that the correction is checked against. */
  h.prisma.groundParticipant.findMany = jest.fn(async () => [{ id: 'pp-amani', groundId: 'monday', ground: { id: 'monday', label: 'Monday department updates', organizationId: 'org-a', initiatorId: 'amani' } }]);
  const waits = [{ id: 'w-waiver', what: "Faith's reconnection fee waiver for the 38 accounts", fromParticipantId: 'pp-amani', onParticipantId: 'pp-faith', createdAt: new Date('2027-01-25T09:00:00Z'), groundId: 'monday', status: 'WAITING' }];
  (h.prisma as any).groundDependency = {
    findMany: jest.fn(async () => waits.filter((w) => w.status === 'WAITING')),
    update: jest.fn(async ({ where, data }: any) => Object.assign(waits.find((w) => w.id === where.id) ?? {}, data)),
    updateMany: jest.fn(async () => ({ count: 0 })),
  };
  /* Faith's check-in in the Monday check-in, the one row the waiver is kept on. */
  const faith = { id: FAITHS_CHECK_IN, groundId: 'monday', participantId: 'pp-faith', sessionNumber: 3, completedAt: new Date('2027-01-12T09:00:00Z'), isSetup: false, sessionReport: faithsAssessment() as any };
  (h.prisma as any).checkIn = {
    ...((h.prisma as any).checkIn ?? {}),
    findMany: jest.fn(async ({ where }: any = {}) => ((where?.groundId === 'monday' || where?.participantId === 'pp-faith') && where?.isSetup !== true ? [faith] : [])),
    findUnique: jest.fn(async ({ where }: any) => (where?.id === FAITHS_CHECK_IN ? faith : null)),
    update: jest.fn(async ({ where, data }: any) => { if (where?.id === FAITHS_CHECK_IN) Object.assign(faith, data); return faith; }),
  };
  (h.service as any).truth = { forPerson: async () => ({ person: { externalId: 'amani-x' }, sessions: { value: [] } }) };
  const changed: any[] = [];
  (h.service as any).grounds = { ...(h.service as any).grounds, updateTimeline: jest.fn(async (g: string, u: string, dto: any) => { changed.push({ g, u, ...dto }); return {}; }) };
  /* What reaches his phone: the reply as the WhatsApp door sends it. */
  const say = async (m: string) => asATextMessage(await h.service.respondOnWhatsApp('org-a', 'p1', m));
  return { h, say, kept, changed, waits, faith };
}

describe('Amani asks three things in one WhatsApp message, and each is dealt with', () => {
  it('he reads, in one message, that the waiver is settled, who has not answered, and that the day has moved, and is asked for no yes', async () => {
    const a = amani();
    const said = await a.say(ALL);
    console.log(`WHAT AMANI READS\n${said}`);
    expect(said).toBe([MOVED, FAITHS_EMAIL, JOSEPH].join('\n\n'));
    expect(said).not.toMatch(/cannot change|not on the open list|Shall I|reply yes|You have no check-in running/i);
  });

  it('the waiver is settled by Amani on its item, once, so Faith is not asked for it again and nothing says it is unbacked', async () => {
    const a = amani();
    expect(a.faith.sessionReport.acrossTime).toBeUndefined();
    await a.say(ALL);
    const r = a.faith.sessionReport;
    expect(r.claims[0].settledByTheLead).toEqual({ who: 'Amani', by: 'amani', on: expect.any(String) });
    expect(r.stillOpen[0].settledByTheLead).toEqual({ who: 'Amani', by: 'amani', on: expect.any(String) });
    /* What her next check-in asks, the proof still wanted and what the board reads as settled, read again from the item. */
    expect(r.acrossTime.toAskNextTime.join(' ')).not.toMatch(/214|waiver/);
    expect(r.acrossTime.settled).toEqual([{ checkInId: FAITHS_CHECK_IN, words: 'Done, we called all 214 estimate customers by Friday.' }]);
    expect(r.acrossTime.patterns.map((p: any) => p.saying).join(' ')).not.toMatch(/214/);
    expect(a.kept.filter((k) => k.kind === 'context_line')).toEqual([]);
  });

  it('the day is moved at once through the schedule\'s own writer, with nothing left waiting for his yes', async () => {
    const a = amani();
    await a.say(ALL);
    expect(a.changed).toEqual([{ g: 'monday', u: 'amani', cadenceAnchorDay: 2 }]);
    expect(a.kept.filter((r) => r.kind === CHECK_IN_SETUP_KIND && r.state === 'PARKED')).toEqual([]);
  });

  it('a message that asks one thing is answered as before, with no split', async () => {
    const a = amani();
    expect(await a.say(WHO)).toBe(JOSEPH);
    expect(a.kept).toEqual([]);
  });
});

/*
 * THE WAIVER READ AS NEWS, FROM THE MAN WHO RUNS THE CHECK-IN (channels month, run 11, R11-25). Live, "Faith's waiver is settled, so no need
 * to keep asking about it." was read as an update, not a correction, and Amani read "Thank you. You have no check-in running yet, so nobody is
 * being asked about this.", which was untrue: he runs the Monday check-in. Only the sessions he answers were read. Read as news or as a
 * correction, it is the same decision about the check-in he runs: settled at once on its item, with no note and no yes.
 */
describe('Amani says the waiver is settled, read as news', () => {
  it('is never told he has no check-in running, and the waiver is settled on its item, not put to him as a note', async () => {
    const a = amani({ ...READS, [SETTLED]: { kind: 'update', about: "Faith's waiver" } });
    /* He runs it. */
    a.h.prisma.ground.findMany = jest.fn(async () => LIVE.map((g) => ({ ...g, initiatorId: 'amani', organizationId: 'org-a', createdAt: new Date('2027-01-04T00:00:00Z'), initiator: { firstName: 'Amani' } }))) as any;
    const said = await a.say(ALL);
    console.log(`WHAT AMANI READS, THE WAIVER READ AS NEWS\n${said}`);
    expect(said).not.toContain('You have no check-in running yet');
    expect(said).not.toMatch(/Shall I|reply yes/i);
    expect(said).toContain(FAITHS_EMAIL);
    expect(a.faith.sessionReport.stillOpen[0].settledByTheLead?.who).toBe('Amani');
    expect(a.kept.filter((k) => k.kind === 'context_line')).toEqual([]);
  });
});

/*
 * THE NAME FOLLOWS THE DAY (channels month, run 12, R12-15). The move to Tuesday was made, and the check-in was still called "Monday
 * department updates". The set-up's reading is now told that a change which makes the name untrue gives the new name, read from the name
 * and the change, with no list of day names; it is written through the same schedule writer, and Amani is told it in the one sentence.
 */
describe('a day moved in a name that says the day', () => {
  /* What Gemini gives back when it is told the name follows a change that makes it untrue. */
  const reads = (prompt: string) => (prompt.includes('"Monday check-in" moved to Tuesday is "Tuesday check-in"')
    ? { reply: '', changes: [{ checkIn: 1, day: 'Tuesday', name: 'Tuesday department updates' }], plainlyAsked: true }
    : { reply: '', changes: [{ checkIn: 1, day: 'Tuesday' }], plainlyAsked: true });

  it('renames the check-in with the move, and Amani reads that it is now called by the new day', async () => {
    const a = amani(READS, reads);
    const said = await a.say(ALL);
    console.log(`WHAT AMANI READS WHEN THE NAME FOLLOWS THE DAY\n${said}`);
    expect(a.changed).toEqual([{ g: 'monday', u: 'amani', cadenceAnchorDay: 2, label: 'Tuesday department updates' }]);
    expect(said.split('\n\n')[0]).toBe(`${MOVED} It is now called "Tuesday department updates".`);
  });

  it('keeps the name where the model gives none, or gives the same one', async () => {
    const same = amani(READS, () => ({ reply: '', changes: [{ checkIn: 1, day: 'Tuesday', name: 'Monday department updates' }], plainlyAsked: true }));
    await same.say(ALL);
    expect(same.changed).toEqual([{ g: 'monday', u: 'amani', cadenceAnchorDay: 2 }]);
  });
});
