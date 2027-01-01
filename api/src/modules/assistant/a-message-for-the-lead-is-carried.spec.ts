import { hearACarry, answerTheCarryWaiting, theCarryWaiting, aLineOnRecord, CARRY, aCheckInCarriesWith, carriedFromTheCheckIn, whoTheyCanCarryTo, type TheCarryDoors } from './a-message-is-carried';
import { ExecutiveOnboardingService } from '../executive-onboarding/executive-onboarding.service';
import { ConversationService } from '../conversation/conversation.service';
import { A_MESSAGE_CARRIED_PROMPT, A_MESSAGE_CARRIED_PROMPT_KEY } from './a-message-is-carried.prompt';
import { whatTheMessageIs, whereItGoes, WHAT_A_MESSAGE_IS_PROMPT, WHAT_A_MESSAGE_IS_PROMPT_KEY } from './who-a-message-is-for';
import { SEED_PROMPTS, ENGINE_RULES } from '../conversation/prompt-library';
import { RISK_KEPT, RISK_WRITER_VERSION, THE_RISK_WRITER_PROMPT, theRisksOnTheirOwnWorkBlock, aProbesFindingIsWritten, afterTheRecordChanged } from '../board/the-risk-writer';
import { theRecordChangedIsToldBy } from '../account/the-record-changed';
import { aRiskToldKey } from '../engagement/the-direct-morning';
import { KEY } from '../engagement/a-message-sent-once';
import { withAQuestion, PLAIN_QUESTIONS } from '../conversation/nobody-is-left-looking-at-a-paragraph';
import { INSTRUCTION_PROMPT } from '../team-loop/the-team-mind';
import { WhatsAppForAnOrganisationService } from '../public-api/whatsapp-for-an-organisation.service';

/**
 * A MESSAGE FOR THE LEAD IS CARRIED TO HER (Halden round 3, group 12; Hafsah's decision D2).
 *
 * Ebele Dagogo Tamuno runs Halden's Abuja office. In round 2 four messages meant for somebody never reached them: Musa's plea about the MV
 * Kribi Star ("Ebele will not see this until the report goes out"), Zainab's "can you call Tunde?" (the blocker coaching line), Amal's chase of
 * the Senate reply (a question back, nothing passed on) and Abubakar's two requests to Patience ("What would you like me to do with this?").
 * Ebele's "Tell Musa to escalate" was said back as "ask them about escalate", and her share with Amal ended in an untrue "forward those payment
 * details".
 *
 * The model here is a stand-in that reads only what it is handed (the people the sender can write to, the record lines they may read, and
 * their message) and answers as the real one is told to. What is checked is what each person reads: the sender's say-back, what reaches the
 * person it is for, and what the sender is told after their yes, made only from what the send returned.
 */

const ORG = 'org-halden';
const NOW = new Date('2026-11-30T15:20:00Z'); // Monday 30 November, 16:20 in Abuja

const user = (id: string, firstName: string, lastName: string, phone: string | null) => ({ id, firstName, lastName, email: `${firstName.toLowerCase()}@halden.test`, phoneNumber: phone });
const EBELE = user('u-ebele', 'Ebele', 'Dagogo Tamuno', '+2348030000001');
const MUSA = user('u-musa', 'Musa', 'Bello', '+2348030000002');
const ZAINAB = user('u-zainab', 'Zainab', 'Yusuf', '+2348030000003');
const AMAL = user('u-amal', 'Amal', 'Haruna', '+2348030000004');
const ABUBAKAR = user('u-abubakar', 'Abubakar', 'Sani', '+2348030000005');
const PATIENCE = user('u-patience', 'Patience', 'Okoro', null);
const IBRAHIM = user('u-ibrahim', 'Ibrahim', 'Sule', '+2348030000006');
const CHINEDU = user('u-chinedu', 'Chinedu', 'Eze', '+2348030000007');
const USERS = [EBELE, MUSA, ZAINAB, AMAL, ABUBAKAR, PATIENCE, IBRAHIM, CHINEDU];

const place = (id: string, u: any) => ({ id, userId: u.id, email: u.email, nameGiven: null, leftAt: null, user: u });

const THE_KRIBI_STAR_RISK = {
  /*
   * Written once to the lead and once to the team (69b271d4e), and its cost is in the model's own sentences (round 8, group E), so a person in the
   * check-in reads it. A risk kept with one sentence is now the lead's alone, so this fixture gives both.
   */
  key: 'k-kribi', says: { toTheLead: 'The irrigation pumps for IDEC-2026-035 arrive on the MV Kribi Star on 5 December, and their certificate is not out, because the revalidated Form M is still with the bank. Each day of delay would cost ₦600,000.', toTheTeam: 'The irrigation pumps for IDEC-2026-035 arrive on the MV Kribi Star on 5 December, and their certificate is not out, because the revalidated Form M is still with the bank. Each day of delay would cost ₦600,000.' },
  actBy: '2026-11-14', cost: { minor: 60000000, currency: 'NGN', per: 'day' }, restsOn: 'After the 2025 demurrage, the office agreed to raise a ship 21 days before its ETA when its certificate is not out.', restsOnShared: false,
  actsParticipantId: 'p-musa', writtenOn: '2026-11-14T03:00:00Z', writtenWith: RISK_WRITER_VERSION,
};

function theOffice() {
  const grounds = [
    { id: 'g-idec', label: 'IDEC import duty exemptions', initiatorId: EBELE.id, initiator: EBELE, participants: [place('p-ebele-idec', EBELE), place('p-musa', MUSA)] },
    { id: 'g-fed', label: 'Federal Government liaison', initiatorId: EBELE.id, initiator: EBELE, participants: [place('p-zainab', ZAINAB), place('p-chinedu', CHINEDU)] },
    { id: 'g-nass', label: 'National Assembly liaison', initiatorId: EBELE.id, initiator: EBELE, participants: [place('p-ibrahim', IBRAHIM), place('p-amal', AMAL)] },
    { id: 'g-fin', label: 'Finance', initiatorId: EBELE.id, initiator: EBELE, participants: [place('p-patience', PATIENCE), place('p-abubakar', ABUBAKAR)] },
  ];
  const items: any[] = [
    { id: 'i-035', groundId: 'g-idec', name: 'IDEC-2026-035 irrigation pumps', stage: 'Waiting on someone else', ownerParticipantId: 'p-musa', fields: { Vessel: 'MV Kribi Star', ETA: '2026-12-05', 'Cost per day': '₦600,000', [RISK_KEPT]: THE_KRIBI_STAR_RISK } },
    { id: 'i-son', groundId: 'g-fed', name: 'SON documents for the Halden Sugar certificate', stage: 'Waiting on someone else', ownerParticipantId: 'p-zainab', fields: { 'What is asked': 'the SON audit report from Tunde', 'Needed by': '2026-10-29' } },
    { id: 'i-senate', groundId: 'g-nass', name: 'Senate Industries oversight letter, the draft reply', stage: 'Waiting on someone else', ownerParticipantId: 'p-ibrahim', fields: { 'Waiting on': 'Ebele to sign', 'With her since': '2026-10-13' } },
    { id: 'i-pv0323', groundId: 'g-fin', name: 'PV-0323 in the cash book', stage: 'Not corrected yet', ownerParticipantId: 'p-patience', fields: { 'What it is': 'entered twice, on 29 October and 12 November' } },
    { id: 'i-f7', groundId: 'g-fin', name: 'The ministry payment of October', stage: 'Paid', ownerParticipantId: 'p-patience', fields: { Amount: '₦1,250,000', 'Paid to': 'the Ministry of Industry, for the SON certificate fees', 'Account number': 'Zenith Bank 1012345678' } },
    { id: 'i-f8', groundId: 'g-fin', name: 'The GP residence payment', stage: 'Waiting for a signature', ownerParticipantId: 'p-patience', fields: { Amount: '₦3,400,000', 'Paid to': 'Kubwa Estates Ltd', Voucher: 'PV-0331, waiting for the Group President to sign', 'Bank details': 'GTBank 0123456789' } },
  ];
  /* The ministry payment is marked Paid, so it is not live; the share names it, and only live lines are on offer. Keep it live here. */
  items[4].stage = 'Waiting for the bank statement';
  const jobs: any[] = [];
  const settings = new Map<string, any>();
  /* The lines records came from, by who said them: the board serves a record under its speaker (board/whose-record-it-is.ts). */
  const lines: any[] = [];
  const turns: any[] = [];
  const tables: Record<string, any> = {
    recordEntry: { findMany: async ({ where }: any) => lines.filter((l) => (where?.id?.in ?? []).includes(l.id)) },
    conversationTurn: {
      create: async ({ data }: any) => { const row = { id: `turn-${turns.length + 1}`, createdAt: new Date(), ...data }; turns.push(row); return row; },
      /* What the second-press check reads: this check-in's turns, in order. */
      findMany: async ({ where }: any) => turns.filter((t) => t.checkInId === where?.checkInId),
    },
    ground: {
      findMany: async ({ where }: any) => {
        const uid = where?.OR?.[0]?.initiatorId ?? null;
        return grounds.filter((g) => g.initiatorId === uid || g.participants.some((p) => p.userId === uid));
      },
      /* What the risk writer reads of one check-in. */
      findUnique: async ({ where }: any) => {
        const g = grounds.find((x) => x.id === where.id);
        return g ? { ...g, organizationId: ORG, brief: null, whatACompleteAnswerHolds: null, participants: g.participants.map((p) => ({ ...p, managingOnly: p.userId === EBELE.id })) } : null;
      },
    },
    workItem: { findMany: async ({ where }: any) => items.filter((i) => (typeof where?.groundId === 'string' ? i.groundId === where.groundId : (where?.groundId?.in ?? []).includes(i.groundId))) },
    user: { findUnique: async ({ where }: any) => USERS.find((u) => u.id === where.id) ?? null, findMany: async () => [] },
    person: { findFirst: async ({ where }: any) => { const u = USERS.find((x) => x.id === where?.linkedUserId); return u?.phoneNumber ? { phone: u.phoneNumber } : null; }, findMany: async () => [] },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Lagos' }), findMany: async () => [{ id: ORG }] },
    checkIn: { findUnique: async ({ where }: any) => ({ 'c-musa-13': { groundId: 'g-idec', participantId: 'p-musa' } } as any)[where.id] ?? null },
    persistentJob: {
      findMany: async ({ where }: any) => jobs.filter((j) => j.organizationId === where.organizationId && j.principalUserId === where.principalUserId && (where.state === undefined || j.state === where.state) && String(j.kind).startsWith(where.kind?.startsWith ?? '')),
      create: async ({ data }: any) => { const row = { id: `job-${jobs.length + 1}`, createdAt: new Date(NOW.getTime() + jobs.length), ...data }; jobs.push(row); return row; },
      update: async ({ where, data }: any) => { const j = jobs.find((x) => x.id === where.id); Object.assign(j, data); return j; },
    },
    platformSetting: {
      findUnique: async ({ where }: any) => (settings.has(where.key) ? { key: where.key, value: settings.get(where.key) } : null),
      create: async ({ data }: any) => { if (settings.has(data.key)) throw new Error('P2002'); settings.set(data.key, data.value); return data; },
    },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: () => async () => null }) });
  return { prisma, jobs, settings, items, grounds, lines, turns };
}

/** What the stand-in model is told to read the message as: who it is for, their words, which lines, and whether it is a share. */
/* `says`: the sentence the model writes for a line from its details, by the line's name; `seen` keeps what the model was handed. */
type TheReadingOfTheMessage = { to: string; words?: string; lines?: string[]; share?: boolean; says?: Record<string, string>; seen?: string[] };

function aStandIn(read: TheReadingOfTheMessage, o: { answer?: 'yes' | 'no' | 'other'; riskWriterSaw?: string[] } = {}): any {
  return {
    extract: async (system: string, messages: any[], schema: any) => {
      const content = String(messages?.[0]?.content ?? '');
      if (schema?.name === 'the_message_to_carry') {
        expect(system).toBe(A_MESSAGE_CARRIED_PROMPT);
        const numbered = (title: string) => {
          const block = content.split(`${title}\n`)[1]?.split('\n\n')[0] ?? '';
          return block.split('\n').map((l) => /^(\d+)\. (.*)$/.exec(l)).filter(Boolean).map((m) => ({ n: Number(m![1]), text: m![2] }));
        };
        const people = numbered('The people they can write to through Groundwork:');
        const lines = numbered('The things on record they may read:');
        read.seen?.push(content);
        const chosen = (read.lines ?? []).map((name) => lines.find((l) => l.text.startsWith(name))).filter(Boolean) as { n: number; text: string }[];
        return {
          said: chosen.filter((l) => /\. Its details: /.test(l.text)).map((l) => ({ line: l.n, says: Object.entries(read.says ?? {}).find(([k]) => l.text.startsWith(k))?.[1] })).filter((x) => x.says),
          to: people.find((p) => p.text.startsWith(read.to))?.n,
          ...(read.words ? { words: read.words } : {}),
          lines: (read.lines ?? []).map((name) => lines.find((l) => l.text.startsWith(name))?.n).filter(Boolean),
          share: !!read.share,
        };
      }
      /* The stand-in for the model's read of their reply to the say-back, the only read that sends it (fix round 29, D-12-R29-01). */ if (schema?.name === 'what_they_do') return { does: /Their message: no\b/i.test(content) ? 'no' : ({ yes: 'yes', no: 'no', other: 'something_else' } as const)[o.answer ?? 'yes'] };
      if (system === THE_RISK_WRITER_PROMPT) { o.riskWriterSaw?.push(content); return null; }
      return null;
    },
  };
}

/* A message that went changes the record behind the reply, so each test waits for that read: the last ones were still loading a file when the
   spec had ended, and jest ended with an error though every test passed (31 December 2026). */
const theRecordsReads: Promise<unknown>[] = [];
afterEach(async () => {
  do {
    await Promise.all(theRecordsReads.splice(0));
    await new Promise((r) => setTimeout(r, 20));
  } while (theRecordsReads.length);
});

function theDoors(prisma: any, engine: any, o: { whatsappFails?: boolean; emailFails?: boolean; emailHeld?: boolean; outsideTheWindow?: 'sent' | 'held' | 'not sent' } = {}) {
  const sent: { to: string; text: string; kind: string; by: 'whatsapp' | 'email'; subject?: string }[] = [];
  /* Changed 24 December (one-source plan, step 3): the carried message says the record changed through the one event; the app's reports
     listener hands it to the risk writer's follower, and here the follower is handed it directly, with this office's database and model. */
  theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => {
    const read = afterTheRecordChanged({ prisma, anthropic: engine as any }, p.groundId, p.heard, !!p.everything);
    theRecordsReads.push(read);
    return [await read];
  } });
  const doors: TheCarryDoors = {
    prisma, engine,
    prompts: { getActive: async () => null },
    send: {
      prisma,
      whatsapp: {
        isEnabled: async () => true,
        hasSaidStop: async () => false,
        sendFor: async (_org: string, phone: string, text: string, ctx: { kind: string; oneMessageKey?: string }) => {
          if (o.whatsappFails) return { sent: false, error: 'Meta could not be reached' };
          /* Outside the 24 hours: the WhatsApp door's own email says what it did (whatsapp.service.ts, byEmailInstead). */
          if (o.outsideTheWindow) {
            if (o.outsideTheWindow === 'sent') sent.push({ to: phone, text, kind: ctx.kind, by: 'email' });
            return { sent: false, error: 'Outside the 24-hour service window and no approved template for this message; not sent', byEmail: o.outsideTheWindow };
          }
          sent.push({ to: phone, text, kind: ctx.kind, by: 'whatsapp' });
          return { sent: true };
        },
      },
      email: {
        sendTheMessageByEmail: async (to: string, subject: string, text: string) => {
          if (o.emailFails) return 'suppressed';
          if (o.emailHeld) return 'held';
          sent.push({ to, text, kind: 'carried', by: 'email', subject });
          return 'sent';
        },
      },
      frontendUrl: 'https://app.myground.work',
    },
  };
  return { doors, sent };
}

const MUSAS_PLEA = 'Hajiya the Kribi Star is coming 5th Dec and pumps cert is not out. Form M still with the bank. Please can you call them.';

describe('the one reading reads a message for a named person as carry', () => {
  it('Musa\'s plea, in his IDEC check-in, is a message to carry, with the check-in it is about, and it goes to be said back', async () => {
    const asked: string[] = [];
    const engine = { extract: async (system: string) => { asked.push(system); return { is: 'carry', check_in: 1 }; } };
    const r = await whatTheMessageIs(engine, null, { message: MUSAS_PLEA, channel: 'whatsapp', open: [{ id: 'c-musa-13', label: 'IDEC import duty exemptions' }] });
    expect(r).toEqual({ is: 'carry', checkInId: 'c-musa-13', stops: false });
    expect(whereItGoes(r)).toBe('to be said back with what the record holds, and passed to that person only on a yes');
    expect(asked[0]).toBe(WHAT_A_MESSAGE_IS_PROMPT);
  });

  it('the words that run are the stored version, and the seed stores these words for both prompts', async () => {
    const stored = 'STORED VERSION OF WHAT A MESSAGE IS';
    const asked: string[] = [];
    const engine = { extract: async (system: string) => { asked.push(system); return { is: 'carry' }; } };
    await whatTheMessageIs(engine, { getActive: async (key: string) => (key === WHAT_A_MESSAGE_IS_PROMPT_KEY ? { content: stored } : null) }, { message: 'Tell Musa to escalate', channel: 'whatsapp', open: [] });
    expect(asked[0]).toBe(stored);
    expect(SEED_PROMPTS.find((p) => p.key === WHAT_A_MESSAGE_IS_PROMPT_KEY)?.content).toBe(WHAT_A_MESSAGE_IS_PROMPT);
    expect(SEED_PROMPTS.find((p) => p.key === A_MESSAGE_CARRIED_PROMPT_KEY)?.content).toBe(A_MESSAGE_CARRIED_PROMPT);
    expect(WHAT_A_MESSAGE_IS_PROMPT).toMatch(/- carry: a message for a named person, to be passed to them\. It may come from anybody/);
    expect(WHAT_A_MESSAGE_IS_PROMPT).toMatch(/A plea or a request written to the person who runs their check-in, in a message that does not answer the question waiting in it, is carry, even while that check-in is open/);
    /* An answer to the question waiting stays the answer, whatever else it asks of the lead (20-day run, retest 9, D-08-R9-01). */
    expect(WHAT_A_MESSAGE_IS_PROMPT).toMatch(/A message that answers the question waiting in one of their check-ins is answer first, whatever else it says/);
  });

  it('the team\'s instruction reader leaves a message for a named person to the carry, so "Tell Musa to escalate" is never "ask them about escalate"', () => {
    expect(INSTRUCTION_PROMPT).toMatch(/a message for a named person to be passed on to them \("Tell Musa to escalate"/);
  });
});

describe('Musa\'s plea about the Kribi Star reaches Ebele the same day', () => {
  /* CHANGED 21 DECEMBER 2026 (20-day run, retest 14, D-12-R14-01): a message carries the sender's words and nothing from the record. The
     record's account was read from where things stood before the sender's own words were read, so Lilian read Mercy's "Peter passed Chemka 2
     today." beside "Peter Langat still has to inspect it again". Where things stand is on Ebele's board, and the risk is told to her by its own
     path, so it is not marked told here. */
  it('Musa reads it said back in his words, and Ebele reads his words alone the same day after his yes', async () => {
    const o = theOffice();
    const riskWriterSaw: string[] = [];
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: MUSAS_PLEA, lines: ['IDEC-2026-035'] }, { riskWriterSaw }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: MUSAS_PLEA, checkInId: 'c-musa-13', now: NOW });
    console.log(`WHAT MUSA READS\n${back}`);
    expect(back).toBe('Musa, I will send Ebele your message, as you wrote it. “Hajiya the Kribi Star is coming 5th Dec and pumps cert is not out. Form M still with the bank. Please can you call them.” Shall I send it?');
    expect(back).not.toMatch(/will not see this|until the report/);
    /* Nothing goes before his yes. */
    expect(sent).toHaveLength(0);

    const done = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Yes', now: NOW });
    console.log(`WHAT MUSA READS AFTER HIS YES\n${done}`);
    expect(done).toBe('I have sent Ebele your message on WhatsApp.');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: EBELE.phoneNumber, kind: 'carried', by: 'whatsapp' });
    console.log(`WHAT EBELE RECEIVES\n${sent[0].text}`);
    expect(sent[0].text).toBe([
      'Ebele, Musa asked me to pass this to you, as Musa wrote it. “Hajiya the Kribi Star is coming 5th Dec and pumps cert is not out. Form M still with the bank. Please can you call them.”',
      'To answer, write to Musa, or tell me what to pass on.',
    ].join('\n\n'));
    /* Nothing from the record went with it, so the risk is still hers to be told by its own path. */
    expect(o.settings.has(KEY(aRiskToldKey('i-035')))).toBe(false);
    expect(o.jobs[0]).toMatchObject({ state: 'done', kind: expect.stringMatching(new RegExp(`^${CARRY}`)) });
    /* Said in his check-in, his words are read by the risk writer against the record (group 11's one entry point). */
    await new Promise((r) => setTimeout(r, 20));
    /* Changed 23 December 2026: the day is said by its one owner, which gives the year only off the year it is read in, so this reads the same
       whichever year the test runs in (run in 2026, the day is said with no year). */
    expect(riskWriterSaw.join('\n')).toMatch(/JUST SAID IN A CHECK-IN, on Monday 30 November( 2026)?, by \[p-musa\] Musa: Hajiya the Kribi Star is coming 5th Dec/);
  });

  it('when nothing could reach Ebele, Musa is told nothing was sent, and the say-back is not kept waiting', async () => {
    const o = theOffice();
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: MUSAS_PLEA, lines: ['IDEC-2026-035'] }), { whatsappFails: true, emailFails: true });
    await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: MUSAS_PLEA, now: NOW });
    const done = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Yes', now: NOW });
    expect(done).toBe('Nothing was sent. I could not reach Ebele on WhatsApp or by email, so please tell Ebele yourself. Nothing was changed.');
    expect(sent).toHaveLength(0);
    expect(o.jobs[0].state).toBe('stopped');
    expect(o.settings.has(KEY(aRiskToldKey('i-035')))).toBe(false);
  });

  it('his no sends nothing', async () => {
    const o = theOffice();
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: MUSAS_PLEA }));
    await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: MUSAS_PLEA, now: NOW });
    expect(await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'No', now: NOW })).toBe('All right. I have not sent that message to Ebele.');
    expect(sent).toHaveLength(0);
    expect(await theCarryWaiting(o.prisma, ORG, MUSA.id)).toBeNull();
  });
});

describe('an offer that lapsed keeps whom it named (retest 31, D-12-R31-03)', () => {
  it('Musa asks something else first, then says "Okay.": the message is said back again for Ebele, nothing is sent, and he is never asked who it is for', async () => {
    const o = theOffice();
    const offered = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: MUSAS_PLEA }, { answer: 'other' }));
    const first = await hearACarry(offered.doors, { organizationId: ORG, userId: MUSA.id, message: MUSAS_PLEA, now: NOW });
    /* His next message is about something else, and the offer waits through its answer (changed 31 December 2026; it lapsed before). */
    await answerTheCarryWaiting(offered.doors, { organizationId: ORG, userId: MUSA.id, message: 'Wait, first tell me: when is my next check-in?', now: NOW });
    o.prisma.conversationTurn = { findMany: async () => [{ content: 'Your next check-in is on Monday.' }] };
    expect(await theCarryWaiting(o.prisma, ORG, MUSA.id)).not.toBeNull();
    /* "Okay." on its own names nobody: beside what was said since it is not a yes to the offer, and read against the offer alone it is. */
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: '', words: MUSAS_PLEA }, { answer: 'yes' }));
    const extract = doors.engine!.extract!;
    doors.engine!.extract = (async (s: string, m: any, schema: any, how: any) => (schema?.name === 'what_they_do' && String(m[0].content).includes('Your next check-in is on Monday.') ? { does: 'something_else' } : extract(s, m, schema, how))) as any;
    const back = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Okay.', now: NOW });
    console.log(`WHAT MUSA READS AFTER "Okay."\n${back}`);
    expect(back).toBe(first);
    expect(back).toBe('Musa, I will send Ebele your message, as you wrote it. “Hajiya the Kribi Star is coming 5th Dec and pumps cert is not out. Form M still with the bank. Please can you call them.” Shall I send it?');
    expect(sent).toHaveLength(0);
  });
});

describe('the other three messages that were lost', () => {
  it('Zainab\'s "can you call Tunde?" is carried to Ebele in her words, never answered with the blocker line', async () => {
    const o = theOffice();
    const words = 'Hajiya, sannu da aiki. The SON people called again this morning. Wallahi they want the documents before Thursday, to be honest it is urgent. Chinedu said Tunde has not sent the audit report yet. Don Allah, can you call Tunde? Na gode.';
    const SON = 'The SON documents for the Halden Sugar certificate are waiting for the SON audit report from Tunde, and they are needed by Thursday 29 October.';
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words, lines: ['SON documents'], says: { 'SON documents': SON } }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: ZAINAB.id, message: words, now: new Date('2026-10-26T08:15:00Z') });
    console.log(`WHAT ZAINAB READS\n${back}`);
    expect(back).toBe(`Zainab, I will send Ebele your message, as you wrote it. “${words}” Shall I send it?`);
    expect(back).not.toMatch(/raise a blocker|I cannot call Tunde/);
    await hearACarry(doors, { organizationId: ORG, userId: ZAINAB.id, message: 'Yes', now: new Date('2026-10-26T08:16:00Z') });
    expect(sent[0].text).toMatch(/^Ebele, Zainab asked me to pass this to you, as Zainab wrote it\. “Hajiya, sannu da aiki\./);
  });

  it('Amal\'s chase of the Senate reply reaches Ebele in Amal\'s words, without Ibrahim\'s item, which Amal may not read', async () => {
    const o = theOffice();
    const words = 'Hajiya, following up on the Senate Industries oversight letter. Ibrahim says the draft reply is on your table since 13/10, not signed yet. The clerk has called twice.';
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words, lines: ['Senate Industries'] }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: AMAL.id, message: words, now: new Date('2026-10-28T16:00:00Z') });
    console.log(`WHAT AMAL READS\n${back}`);
    expect(back).toBe(`Amal, I will send Ebele your message, as you wrote it. “${words}” Shall I send it?`);
    await hearACarry(doors, { organizationId: ORG, userId: AMAL.id, message: 'Yes please', now: new Date('2026-10-28T16:01:00Z') });
    console.log(`WHAT EBELE RECEIVES FROM AMAL\n${sent[0].text}`);
    expect(sent[0].text).toBe(`Ebele, Amal asked me to pass this to you, as Amal wrote it. “${words}”\n\nTo answer, write to Amal, or tell me what to pass on.`);
  });

  it('Abubakar\'s two requests to Patience reach Patience in his words; Patience has no number, so they go by email', async () => {
    const o = theOffice();
    const first = 'Patience good morning. Reviewing the Sept recon. PV-0311 DHL 42,500 of 23/9 is in your cash book but I can\'t see it on the Zenora statement. Please check and correct, and tell me when done.';
    const second = 'Patience, PV-0323 appears twice in the cash book: 29/10 stationery 38,200 and 12/11 Autofix 212,000. Please correct the voucher register and the cash book.';
    for (const [words, at] of [[first, '2026-10-13T09:20:00Z'], [second, '2026-11-23T13:30:00Z']] as const) {
      const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Patience', words }));
      const back = await hearACarry(doors, { organizationId: ORG, userId: ABUBAKAR.id, message: words, now: new Date(at) });
      console.log(`WHAT ABUBAKAR READS\n${back}`);
      expect(back).toBe(`Abubakar, I will send Patience your message, as you wrote it. “${words}” Shall I send it?`);
      expect(back).not.toMatch(/What would you like me to do with this/);
      const done = await hearACarry(doors, { organizationId: ORG, userId: ABUBAKAR.id, message: 'Yes', now: new Date(at) });
      expect(done).toBe('I have sent Patience your message by email.');
      console.log(`WHAT PATIENCE RECEIVES\n${sent[0].text}`);
      expect(sent[0]).toMatchObject({ to: PATIENCE.email, by: 'email', subject: 'A message from Abubakar' });
      expect(sent[0].text).toBe(`Patience, Abubakar asked me to pass this to you, as Abubakar wrote it. “${words}”\n\nTo answer, write to Abubakar, or tell me what to pass on.`);
    }
  });
});

describe('"Tell Musa to escalate" is said back in her words', () => {
  /* CHANGED 21 DECEMBER 2026 (D-12-R14-01): Musa receives her words alone, never the record's account read before them. */
  it('Ebele reads the say-back; Musa receives her words, never her rule or her judgement', async () => {
    const o = theOffice();
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Musa', words: 'Please escalate.', lines: ['IDEC-2026-035'] }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'Can you tell Musa to escalate?', now: NOW });
    console.log(`WHAT EBELE READS\n${back}`);
    expect(back).toBe('Ebele, I will send Musa this summary of your message. Please escalate. Shall I send it?');
    expect(back).not.toMatch(/ask them about escalate/);
    const done = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'Yes, go ahead.', now: NOW });
    expect(done).toBe('I have sent Musa your message on WhatsApp.');
    console.log(`WHAT MUSA RECEIVES\n${sent[0].text}`);
    expect(sent[0]).toMatchObject({ to: MUSA.phoneNumber, by: 'whatsapp' });
    expect(sent[0].text).toBe('Musa, Ebele asked me to pass this to you. This is my summary of what Ebele said. Please escalate.\n\nTo answer, write to Ebele, or tell me what to pass on.');
    /* Her rule from the history is hers: never carried. Nor a board link, which is hers. */
    expect(sent[0].text).not.toMatch(/21 days|demurrage|board/);
    /* Musa is not the lead, so the risk stays to be told to her by its own path. */
    expect(o.settings.has(KEY(aRiskToldKey('i-035')))).toBe(false);
  });

  /* Busara demo, B4.4: finance reads every check-in by her duty and shares none with the person who runs the sale, so nobody was offered to her. */
  it.each([['finance', true], [null, false]])('somebody in no check-in with Musa, whose duty is %s, can write to him: %s', async (duty, reaches) => {
    const FARAJA = 'u-faraja';
    const tables: any = {
      ground: { findMany: async () => [] },
      organizationMembership: { findUnique: async () => ({ role: 'MEMBER', heldForASeat: false }) },
      organizationSuite: { findFirst: async () => ({ answers: duty ? { [duty]: FARAJA } : {} }), findUnique: async () => ({ answers: duty ? { [duty]: FARAJA } : {} }) },
      person: { findFirst: async () => ({ externalId: 'x-faraja', managerExternalId: null }), findMany: async ({ where }: any) => (where.managerExternalId ? [] : [{ displayName: 'Musa Bello', givenName: 'Musa', email: MUSA.email, phone: MUSA.phoneNumber, linkedUserId: MUSA.id, managerExternalId: 'x-ebele' }]) },
    };
    const { people } = await whoTheyCanCarryTo(tables, ORG, FARAJA);
    expect(people.map((p) => p.first)).toEqual(reaches ? ['Musa'] : []);
  });

  it('a message from Ebele to Zainab carries no line Zainab may not read', async () => {
    const o = theOffice();
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Zainab', words: 'Please send me the SON list today.', lines: ['IDEC-2026-035', 'The GP residence payment'] }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'Tell Zainab to send me the SON list today', now: NOW });
    expect(back).toBe('Ebele, I will send Zainab this summary of your message. Please send me the SON list today. Shall I send it?');
  });
});

describe('the share with Amal is sent only on a yes, and what Ebele is told is true', () => {
  const SHARE = 'Share the GP residence payment and the ministry payment with Amal. She is following up the GP voucher signature.';
  const GP = 'The GP residence payment of ₦3,400,000 to Kubwa Estates Ltd is on voucher PV-0331, which is waiting for the Group President to sign.';
  const MINISTRY = 'The ministry payment of October was ₦1,250,000 to the Ministry of Industry, for the SON certificate fees.';
  const read = { to: 'Amal', lines: ['The GP residence payment', 'The ministry payment'], share: true, says: { 'The GP residence payment': GP, 'The ministry payment': MINISTRY } };

  it('Ebele reads exactly what Amal will read, with no bank details; on her yes Amal reads the two lines, and Ebele is told it from the send', async () => {
    const o = theOffice();
    const seen: string[] = [];
    const { doors, sent } = theDoors(o.prisma, aStandIn({ ...read, seen }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: SHARE, now: new Date('2026-11-25T09:00:00Z') });
    console.log(`WHAT EBELE READS\n${back}`);
    /* The model is handed each line's details to write its sentence from, never a bank number. */
    expect(seen[0]).toMatch(/The GP residence payment \(in “Finance”\)\. Its details: The GP residence payment\. Amount ₦3,400,000; Paid to Kubwa Estates Ltd; Voucher PV-0331/);
    expect(seen[0]).not.toMatch(/0123456789|1012345678/);
    expect(back).toBe(`Ebele, I will send Amal these two lines from your record, and nothing else from it. ${GP} ${MINISTRY} Bank details stay out of it. Shall I send them?`);
    expect(back).not.toMatch(/The record holds|, with amount/);
    expect(back).not.toMatch(/0123456789|1012345678|GTBank|Zenith/);
    expect(sent).toHaveLength(0);

    const done = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'Yes, just those two. Not the rest of the cash book.', now: new Date('2026-11-25T09:20:00Z') });
    console.log(`WHAT EBELE READS AFTER HER YES\n${done}`);
    expect(done).toBe('I have sent Amal the two lines on WhatsApp, and nothing else from your record.');
    expect(done).not.toMatch(/forward/i);
    console.log(`WHAT AMAL RECEIVES\n${sent[0].text}`);
    expect(sent[0]).toMatchObject({ to: AMAL.phoneNumber, by: 'whatsapp' });
    expect(sent[0].text).toBe([
      'Amal, Ebele asked me to share these from the record with you.',
      GP,
      MINISTRY,
    ].join('\n\n'));
    expect(sent[0].text).not.toMatch(/0123456789|1012345678|GTBank|Zenith|PV-0323/);
  });

  it('when the share could not be sent, Ebele is told nothing was sent, never that it was forwarded', async () => {
    const o = theOffice();
    const { doors, sent } = theDoors(o.prisma, aStandIn(read), { whatsappFails: true, emailFails: true });
    await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: SHARE, now: new Date('2026-11-25T09:00:00Z') });
    const done = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'Yes', now: new Date('2026-11-25T09:20:00Z') });
    expect(done).toBe('Nothing was sent. I could not reach Amal on WhatsApp or by email, so please tell Amal yourself. Nothing was changed.');
    expect(done).not.toMatch(/forward|sent Amal|have sent/i);
    expect(sent).toHaveLength(0);
  });

  it('her no shares nothing', async () => {
    const o = theOffice();
    const { doors, sent } = theDoors(o.prisma, aStandIn(read));
    await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: SHARE, now: new Date('2026-11-25T09:00:00Z') });
    expect(await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'No', now: new Date('2026-11-25T09:20:00Z') })).toBe('All right. I have not sent that message to Amal.');
    expect(sent).toHaveLength(0);
  });

  it('only what the sender may read can be shared: Musa cannot share the GP residence payment, which is not his', async () => {
    const o = theOffice();
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Ebele', lines: ['The GP residence payment'], share: true }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Share the GP residence payment with Hajiya', now: NOW });
    expect(back).toBe('Musa, I could not find those things among what you may share from your record, so nothing will go to Ebele. Please say which items you mean.');
    expect(o.jobs).toHaveLength(0);
  });

  it('a bank number typed in a message is never carried in the clear', async () => {
    const o = theOffice();
    const words = 'Patience please pay Kubwa Estates to GTBank account 0123456789 today.';
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Patience', words }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: words, now: NOW });
    expect(back).not.toMatch(/0123456789/);
  });
});

describe('the check-in in the app carries a message for the lead by the same road', () => {
  afterEach(() => aCheckInCarriesWith(null));

  it('Zainab types her plea in her check-in in the app: the one reading reads it, and the one carry says it back and sends it on her yes', async () => {
    const o = theOffice();
    const words = 'Hajiya, the SON people called again. Can you call Tunde today?';
    const readings: string[] = [];
    const carry = aStandIn({ to: 'Ebele', words });
    const engine = {
      extract: async (system: string, messages: any[], schema: any) => {
        if (schema?.name === 'what_the_message_is') { readings.push(String(messages[0].content)); return { is: 'carry', check_in: 1 }; }
        return carry.extract(system, messages, schema);
      },
    };
    (o.prisma as any).checkIn.findUnique = async ({ where }: any) => (where.id === 'c-zainab-9' ? { id: 'c-zainab-9', groundId: 'g-fed', participantId: 'p-zainab', participant: { userId: ZAINAB.id }, ground: { organizationId: ORG, label: 'Federal Government liaison' } } : null);
    const sent: any[] = [];
    const whatsapp = { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, to: string, text: string) => { sent.push({ to, text }); return { sent: true }; } };
    const moduleRef = { get: () => { throw new Error('not in this test'); } };
    /* Built as Nest builds it: on start it hands the app's check-in its road to the carry. */
    new (ExecutiveOnboardingService as any)(o.prisma, { sendTheMessageByEmail: async () => 'sent' }, whatsapp, {}, moduleRef, { transcribe: async () => null }, engine);
    /* The conversation's own door: a message typed in the app reaches the carry before the check-in answers it. */
    const conversation: any = Object.create(ConversationService.prototype);
    conversation.prisma = o.prisma;
    conversation.aSessionUnderway = async () => ({ id: 'c-zainab-9' });
    /* Changed (round 3, whole suite): the second-press check now runs before the carry, on the turns kept, so it is the real one here. The
       check-in's own reply, which starts by composing the prompt, is what a message to carry never reaches. */
    conversation.composeSystemPrompt = async () => { throw new Error('a message to carry is not answered as the check-in'); };
    const back = await conversation.sendMessage('c-zainab-9', ZAINAB.id, words, { alreadyJoined: true });
    console.log(`WHAT ZAINAB READS IN THE APP\n${back.reply}`);
    expect(back).toEqual({ reply: `Zainab, I will send Ebele your message, as you wrote it. “${words}” Shall I send it?`, sessionComplete: false });
    expect(readings[0]).toMatch(/It came typed into Ask in the app\.|Check-ins open to them:\n1\. Federal Government liaison/);
    expect(sent).toHaveLength(0);
    const yes = await conversation.sendMessage('c-zainab-9', ZAINAB.id, 'Yes', { alreadyJoined: true });
    expect(yes.reply).toBe('I have sent Ebele your message on WhatsApp.');
    expect(sent[0].text).toBe(`Ebele, Zainab asked me to pass this to you, as Zainab wrote it. “${words}”\n\nTo answer, write to Zainab, or tell me what to pass on.`);
  });

  it('Musa says it in his check-in in the app and then "yes": both turns are kept in the session, the yes is heard as the yes, and the carry goes', async () => {
    const o = theOffice();
    const readings: string[] = [];
    const carry = aStandIn({ to: 'Ebele', words: MUSAS_PLEA, lines: ['IDEC-2026-035'] });
    const engine = {
      extract: async (system: string, messages: any[], schema: any) => {
        if (schema?.name === 'what_the_message_is') { readings.push(String(messages[0].content)); return { is: 'carry', check_in: 1 }; }
        return carry.extract(system, messages, schema);
      },
    };
    (o.prisma as any).checkIn.findUnique = async ({ where }: any) => (where.id === 'c-musa-13' ? { id: 'c-musa-13', groundId: 'g-idec', participantId: 'p-musa', participant: { userId: MUSA.id }, ground: { organizationId: ORG, label: 'IDEC import duty exemptions' } } : null);
    const sent: any[] = [];
    const whatsapp = { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, to: string, text: string) => { sent.push({ to, text }); return { sent: true }; } };
    const moduleRef = { get: () => { throw new Error('not in this test'); } };
    new (ExecutiveOnboardingService as any)(o.prisma, { sendTheMessageByEmail: async () => 'sent' }, whatsapp, {}, moduleRef, { transcribe: async () => null }, engine);
    const conversation: any = Object.create(ConversationService.prototype);
    conversation.prisma = o.prisma;
    conversation.aSessionUnderway = async () => ({ id: 'c-musa-13' });
    /* Changed (round 3, whole suite): the second-press check now runs before the carry, on the turns kept, so it is the real one here. What
       must not be reached is the check-in's own reply, which starts by composing the prompt. */
    conversation.composeSystemPrompt = async () => { throw new Error('reached the check-in'); };
    const back = await conversation.sendMessage('c-musa-13', MUSA.id, MUSAS_PLEA, { alreadyJoined: true });
    console.log(`WHAT MUSA READS IN THE APP\n${back.reply}`);
    expect(back.reply).toMatch(/^Musa, I will send Ebele your message, as you wrote it\. “Hajiya the Kribi Star is coming 5th Dec/);
    const yes = await conversation.sendMessage('c-musa-13', MUSA.id, 'yes', { alreadyJoined: true });
    console.log(`WHAT MUSA READS AFTER HIS YES IN THE APP\n${yes.reply}`);
    expect(yes).toEqual({ reply: 'I have sent Ebele your message on WhatsApp.', sessionComplete: false });
    /* His "yes" went straight to the carry's yes or no: the one reading read only his plea. */
    expect(readings).toHaveLength(1);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe(EBELE.phoneNumber);
    /* Both turns of each exchange are in his session, in order. */
    expect(o.turns.map((t) => [t.checkInId, t.role, t.content])).toEqual([
      ['c-musa-13', 'PERSON', MUSAS_PLEA],
      ['c-musa-13', 'AI', back.reply],
      ['c-musa-13', 'PERSON', 'yes'],
      ['c-musa-13', 'AI', 'I have sent Ebele your message on WhatsApp.'],
    ]);
  });

  it('Musa presses send twice on the same message for Ebele: it is kept once, read once and said back once, and he reads the same say-back', async () => {
    const o = theOffice();
    const readings: string[] = [];
    const carry = aStandIn({ to: 'Ebele', words: MUSAS_PLEA, lines: ['IDEC-2026-035'] });
    const engine = {
      extract: async (system: string, messages: any[], schema: any) => {
        if (schema?.name === 'what_the_message_is') { readings.push(String(messages[0].content)); return { is: 'carry', check_in: 1 }; }
        return carry.extract(system, messages, schema);
      },
    };
    (o.prisma as any).checkIn.findUnique = async ({ where }: any) => (where.id === 'c-musa-13' ? { id: 'c-musa-13', groundId: 'g-idec', participantId: 'p-musa', participant: { userId: MUSA.id }, ground: { organizationId: ORG, label: 'IDEC import duty exemptions' } } : null);
    const sent: any[] = [];
    const whatsapp = { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, to: string, text: string) => { sent.push({ to, text }); return { sent: true }; } };
    const moduleRef = { get: () => { throw new Error('not in this test'); } };
    new (ExecutiveOnboardingService as any)(o.prisma, { sendTheMessageByEmail: async () => 'sent' }, whatsapp, {}, moduleRef, { transcribe: async () => null }, engine);
    const conversation: any = Object.create(ConversationService.prototype);
    conversation.prisma = o.prisma;
    conversation.aSessionUnderway = async () => ({ id: 'c-musa-13' });
    conversation.composeSystemPrompt = async () => { throw new Error('reached the check-in'); };
    const first = await conversation.sendMessage('c-musa-13', MUSA.id, MUSAS_PLEA, { alreadyJoined: true });
    const second = await conversation.sendMessage('c-musa-13', MUSA.id, MUSAS_PLEA, { alreadyJoined: true });
    console.log(`WHAT MUSA READS AFTER PRESSING TWICE\n${second.reply}`);
    expect(second).toEqual({ reply: first.reply, sessionComplete: false });
    expect(readings).toHaveLength(1);
    expect(sent).toHaveLength(0);
    expect(o.turns.map((t) => [t.role, t.content])).toEqual([['PERSON', MUSAS_PLEA], ['AI', first.reply]]);
  });

  it('a message that is not one to carry goes on into the check-in, and WhatsApp, which read it already, is not read again', async () => {
    let read = 0;
    aCheckInCarriesWith(async () => { read += 1; return null; });
    expect(await carriedFromTheCheckIn({ checkInId: 'c-1', message: 'The Form M is still with the bank.' })).toBeNull();
    const conversation: any = Object.create(ConversationService.prototype);
    conversation.aSessionUnderway = async () => ({ id: 'c-1' });
    /* Changed (round 3, whole suite): the second-press check now runs before the carry, so it says this is a new answer, and the check-in is
       reached where its own reply starts, by composing the prompt. */
    conversation.theSameAnswerAgain = async () => ({ kind: 'a new answer' });
    /* Changed (D-194, the turn is saved first): their words are kept before the prompt is composed, so the turn is written before the
       check-in is reached, and it is written on both roads, the app's and WhatsApp's. */
    const kept: any[] = [];
    conversation.prisma = { conversationTurn: { count: async () => 0, create: async ({ data }: any) => { kept.push(data); return { id: `t-${kept.length}`, ...data }; } } };
    conversation.composeSystemPrompt = async () => { throw new Error('reached the check-in'); };
    expect(read).toBe(1);
    await expect(conversation.sendMessage('c-1', 'u-1', 'The Form M is still with the bank.', { alreadyJoined: true })).rejects.toThrow('reached the check-in');
    expect(read).toBe(2);
    await expect(conversation.sendMessage('c-1', 'u-1', 'The Form M is still with the bank.', { alreadyJoined: true, door: 'whatsapp' })).rejects.toThrow('reached the check-in');
    expect(read).toBe(2);
    expect(kept.map((t) => [t.role, t.content, t.door])).toEqual([
      ['PERSON', 'The Form M is still with the bank.', 'web'],
      ['PERSON', 'The Form M is still with the bank.', 'whatsapp'],
    ]);
  });
});

describe('the WhatsApp door sends a carry to be said back, in a check-in or not', () => {
  it('a reading of carry goes to the carry, with the check-in it is about', async () => {
    const calls: any[] = [];
    const executive = { aCarry: async (a: any) => { calls.push(a); return 'Musa, I will send Ebele your message, as you wrote it. Shall I send it?'; } };
    const door: any = new (WhatsAppForAnOrganisationService as any)({}, {}, {}, {}, {}, {}, {}, {}, undefined, { transcribe: async () => null }, executive, undefined);
    const said: string[] = [];
    const placed = await door.whereItGoesIfNotACheckIn({ is: 'carry', checkInId: 'c-musa-13', stops: false }, { organizationId: ORG, personId: 'person-musa', userId: MUSA.id, text: MUSAS_PLEA, say: async (t: string) => { said.push(t); } });
    expect(placed).toBe(true);
    expect(calls).toEqual([{ organizationId: ORG, userId: MUSA.id, message: MUSAS_PLEA, checkInId: 'c-musa-13' }]);
    expect(said.join(' ')).toBe('Musa, I will send Ebele your message, as you wrote it. Shall I send it?');
  });
});

describe('the check-in asks only what the record lacks, about what is in front of it, and ends in its own words', () => {
  it('the engine\'s rules, the version seeded to run, ask first about the claim, the risk or the difference, never for what the record holds, and end without a stock question', () => {
    expect(SEED_PROMPTS.find((p) => p.key === 'system')?.content).toBe(ENGINE_RULES);
    expect(ENGINE_RULES).toMatch(/Ask first about what is in front of you: the claim they just made, a risk on their own work, or a\s+difference the record shows\. Anything else the check-in needs waits behind it\./);
    expect(ENGINE_RULES).toMatch(/Never ask for what the record already holds\./);
    expect(ENGINE_RULES).toMatch(/Proof already filed is never asked for\./);
    expect(ENGINE_RULES).toMatch(/Ask about any one thing at most twice\./);
    expect(ENGINE_RULES).toMatch(/Once you have what the check-in needs, end it in your own words/);
    expect(ENGINE_RULES).toMatch(/Never end\s+on a stock question such as "What else should I know\?"/);
    expect(ENGINE_RULES).toMatch(/never say they will not see it until a report\s+goes out/);
    /* Before every pathway: it comes ahead of the first section of the rulebook. */
    expect(ENGINE_RULES.indexOf('WHAT YOU ASK FIRST')).toBeLessThan(ENGINE_RULES.indexOf('THE THREE FAILURE ORIGINS'));
  });

  it('Musa\'s own check-in is handed the Kribi Star first, and what he says about it is written through the risk writer', async () => {
    const o = theOffice();
    const db: any = new Proxy({
      ...Object.fromEntries(['workItem', 'organization', 'user'].map((k) => [k, (o.prisma as any)[k]])),
      ground: { findUnique: async () => ({ organizationId: ORG, initiatorId: EBELE.id, participants: [place('p-ebele-idec', EBELE), place('p-musa', MUSA)].map((p) => ({ ...p, nameGiven: null })) }) },
    }, { get: (t: any, m: string) => t[m] ?? new Proxy({}, { get: () => async () => null }) });
    db.workItem = { findMany: async ({ where }: any) => o.items.filter((i) => i.groundId === where.groundId) };
    const block = await theRisksOnTheirOwnWorkBlock(db, 'g-idec', { runsIt: false, participantId: 'p-musa' }, NOW);
    console.log(`WHAT MUSA'S CHECK-IN IS HANDED FIRST\n${block}`);
    expect(block).toMatch(/^A RISK ON THEIR OWN WORK, READ FROM THE RECORD AGAINST TODAY\. Ask about it first, before anything else the check-in needs/);
    expect(block).toMatch(/On IDEC-2026-035 irrigation pumps: The irrigation pumps for IDEC-2026-035 arrive on the MV Kribi Star on 5 December/);

    const saw: string[] = [];
    const engine = { extract: async (system: string, messages: any[]) => { if (system === THE_RISK_WRITER_PROMPT) saw.push(String(messages[0].content)); return null; } };
    /* Changed 24 December (one-source plan, step 3): the finding says the record changed, with his words, and the follower writes the risks. */
    theRecordChangedIsToldBy({ emitAsync: async (_e: string, p: any) => [await afterTheRecordChanged({ prisma: db, anthropic: engine as any }, p.groundId, p.heard, !!p.everything)] });
    aProbesFindingIsWritten('g-idec', 'p-musa', 'The bank has still not issued it. They want the fee paid to account 0123456789 at Zenith Bank first.', NOW);
    await new Promise((r) => setTimeout(r, 20));
    expect(saw).toHaveLength(1);
    /* Changed 23 December 2026: the year is said only off the year it is read in (see above). */
    expect(saw[0]).toMatch(/JUST SAID IN A CHECK-IN, on Monday 30 November( 2026)?, by \[p-musa\] Musa: The bank has still not issued it\./);
    expect(saw[0]).not.toMatch(/0123456789/);
  });

  it('a reply that asks nothing is left in the model\'s own words: no fixed closer is added', () => {
    expect(withAQuestion('Noted, the Form M is still with the bank.')).toBe('Noted, the Form M is still with the bank.');
    expect(withAQuestion('Thank you, Musa. That is everything I need for this week.', { asked: [] })).toBe('Thank you, Musa. That is everything I need for this week.');
    expect(PLAIN_QUESTIONS).not.toContain('What else should I know?');
  });

  it('a line with no sentence of its own is handed to the model as details, with no bank number, and is never strung together for a person', () => {
    const line = aLineOnRecord({ id: 'i-f8', groundId: 'g-fin', name: 'The GP residence payment', ownerParticipantId: 'p-patience', fields: { Amount: '₦3,400,000', Notes: 'Pay to GTBank account 0123456789', 'Bank details': 'GTBank 0123456789' } }, '2026-11-25', 'Ebele', null);
    expect(line.said).toBe('');
    expect(line.facts).toMatch(/^The GP residence payment\. Amount ₦3,400,000; Notes Pay to GTBank /);
    expect(line.facts).not.toMatch(/Bank details/);
    expect(line.facts).not.toMatch(/0123456789/);
    expect(line.bankDetailsLeftOut).toBe(true);
  });

  it('a line the model writes no sentence for is not carried', async () => {
    const o = theOffice();
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: 'Please call Tunde.', lines: ['SON documents'] }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: ZAINAB.id, message: 'Hajiya please call Tunde', now: NOW });
    expect(back).toBe('Zainab, I will send Ebele this summary of your message. Please call Tunde. Shall I send it?');
  });

});

describe('what Musa is told is what the send did (Halden round 3, group 12 review)', () => {
  it('outside the 24 hours, "by email" only where the WhatsApp door says its email went', async () => {
    const o = theOffice();
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: MUSAS_PLEA }), { outsideTheWindow: 'sent' });
    await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: MUSAS_PLEA, now: NOW });
    expect(await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Yes', now: NOW })).toBe('I have sent Ebele your message by email.');
    expect(sent).toHaveLength(1);
  });

  it('where the WhatsApp door\'s email did not go and the email door holds it back, Musa reads that nothing was sent, and the risk is not marked told', async () => {
    const o = theOffice();
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: MUSAS_PLEA, lines: ['IDEC-2026-035'] }), { outsideTheWindow: 'not sent', emailFails: true });
    await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: MUSAS_PLEA, now: NOW });
    const done = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Yes', now: NOW });
    console.log(`WHAT MUSA READS\n${done}`);
    expect(done).toBe('Nothing was sent. I could not reach Ebele on WhatsApp or by email, so please tell Ebele yourself. Nothing was changed.');
    expect(sent).toHaveLength(0);
    expect(o.settings.has(KEY(aRiskToldKey('i-035')))).toBe(false);
    expect(o.jobs[0].state).toBe('stopped');
  });

  it('a held email is said as waiting, never as sent', async () => {
    const o = theOffice();
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: MUSAS_PLEA }), { outsideTheWindow: 'held' });
    await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: MUSAS_PLEA, now: NOW });
    const done = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Yes', now: NOW });
    console.log(`WHAT MUSA READS\n${done}`);
    /* Changed for D-311A: what happened to it is said by the one owner (whatHappenedToIt), with Ebele's name, from the carry's own row. */
    expect(done).toBe('Nothing has reached Ebele yet. It is waiting to go to Ebele by email, and goes as soon as Ebele can be written to.');
    expect(done).not.toMatch(/I have sent/);
  });

  it('each carry goes as its own message, so a second one to Ebele the same day is not taken for the first', async () => {
    const o = theOffice();
    const keys: string[] = [];
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: MUSAS_PLEA }));
    const sendFor = doors.send.whatsapp.sendFor;
    doors.send.whatsapp.sendFor = async (org: string, phone: string, text: string, ctx: any) => { keys.push(ctx.oneMessageKey); return sendFor(org, phone, text, ctx); };
    for (const words of [MUSAS_PLEA, 'Hajiya the bank says the Form M is ready tomorrow.']) {
      await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: words, now: NOW });
      await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Yes', now: NOW });
    }
    expect(keys).toHaveLength(2);
    expect(keys[0]).toMatch(new RegExp(`^${CARRY}`));
    expect(keys[1]).not.toBe(keys[0]);
  });
});

describe('where people in a check-in do not see each other, a member carries only to the person who runs it (Halden round 3, group 12 review)', () => {
  it('Musa asks to tell Zainab: he is never shown Zainab, and he is offered to pass it to Ebele instead, in plain words', async () => {
    const o = theOffice();
    const idec: any = o.grounds.find((g: any) => g.id === 'g-idec');
    idec.peersVisibleToEachOther = false;
    idec.participants.push(place('p-zainab-idec', ZAINAB));
    const words = 'Please tell Zainab the Form M is back from the bank.';
    const seen: string[] = [];
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Zainab', words: 'The Form M is back from the bank.', seen }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: words, now: NOW });
    console.log(`WHAT MUSA READS\n${back}`);
    /* The model was never handed Zainab as somebody he can write to. */
    const people = seen[0].split('The people they can write to through Groundwork:\n')[1].split('\n\n')[0];
    expect(people).toBe('1. Ebele Dagogo Tamuno, who runs “IDEC import duty exemptions”');
    expect(back).toBe(`Musa, I can pass a message only to Ebele, who runs “IDEC import duty exemptions”. I will send Ebele your message, as you wrote it. “${words}” Shall I send it?`);
    expect(back).not.toMatch(/Zainab is|Zainab, who|not in/);
    const done = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Yes', now: NOW });
    expect(done).toBe('I have sent Ebele your message on WhatsApp.');
    expect(sent.map((x) => x.to)).toEqual([EBELE.phoneNumber]);
  });

  it('where they do see each other, Musa can carry to Zainab as before', async () => {
    const o = theOffice();
    (o.grounds.find((g: any) => g.id === 'g-idec') as any).participants.push(place('p-zainab-idec', ZAINAB));
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Zainab', words: 'The Form M is back from the bank.' }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Please tell Zainab the Form M is back from the bank.', now: NOW });
    expect(back).toBe('Musa, I will send Zainab this summary of your message. The Form M is back from the bank. Shall I send it?');
  });
});

describe('who may carry a record is read the way the board serves it: under the person who said it (Halden round 3, group 12 review)', () => {
  /*
   * In a check-in where people do not see each other, Musa reads his own records and those with nobody's name on them
   * (board/who-may-read-a-record.ts). A record is the person's who SAID the line it came from, whatever its stored owner.
   */
  function aWalledIdec() {
    const o = theOffice();
    const idec: any = o.grounds.find((g: any) => g.id === 'g-idec');
    idec.peersVisibleToEachOther = false;
    idec.participants.push(place('p-zainab-idec', ZAINAB));
    o.lines.push(
      { id: 'e-musa-1', participantId: 'p-musa', disputedAt: null },
      { id: 'e-zainab-1', participantId: 'p-zainab-idec', disputedAt: null },
      { id: 'e-ebele-1', participantId: 'p-ebele-idec', disputedAt: null },
    );
    o.items.push(
      { id: 'i-041', groundId: 'g-idec', name: 'IDEC-2026-041 certificate', stage: 'Waiting on someone else', ownerParticipantId: 'p-ebele-idec', sourceEntryId: 'e-musa-1', fields: { 'Waiting on': 'Ebele to sign the cover letter' } },
      { id: 'i-form-m', groundId: 'g-idec', name: 'Form M for the Kaduna mill', stage: 'Open', ownerParticipantId: 'p-musa', sourceEntryId: 'e-zainab-1', fields: { Note: 'with the bank since Tuesday' } },
      { id: 'i-forex', groundId: 'g-idec', name: 'Forex allocation note', stage: 'Open', ownerParticipantId: 'p-musa', sourceEntryId: 'e-ebele-1', fields: { Note: 'Ebele thinks the bank is stalling' } },
    );
    return o;
  }

  it('a record Musa said, now owned by whoever will do it, is his to carry; one Zainab or Ebele said, owned by Musa, is not', async () => {
    const o = aWalledIdec();
    const seen: string[] = [];
    const LINE = 'The IDEC-2026-041 certificate is waiting for Ebele to sign the cover letter.';
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: 'Please sign the 041 cover letter.', lines: ['IDEC-2026-041', 'Form M', 'Forex allocation'], says: { 'IDEC-2026-041': LINE, 'Form M': 'The Form M is with the bank.', 'Forex allocation': 'The bank is stalling.' }, seen }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Hajiya please sign the 041 cover letter', now: NOW });
    console.log(`WHAT MUSA READS\n${back}`);
    expect(seen[0]).toMatch(/IDEC-2026-041 certificate/);
    expect(seen[0]).not.toMatch(/Form M for the Kaduna mill|Forex allocation|stalling/);
    expect(back).toBe(`Musa, I will send Ebele this summary of your message. Please sign the 041 cover letter. Shall I send it?`);
  });

  it('Ebele, who runs it, reads and may carry every one of them', async () => {
    const o = aWalledIdec();
    const seen: string[] = [];
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Musa', words: 'Please chase the Form M.', seen }));
    await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'Tell Musa to chase the Form M', now: NOW });
    expect(seen[0]).toMatch(/IDEC-2026-041 certificate/);
    expect(seen[0]).toMatch(/Form M for the Kaduna mill/);
    expect(seen[0]).toMatch(/Forex allocation note/);
  });

  it('a record whose line is disputed is not Musa\'s to carry, though he said it', async () => {
    const o = aWalledIdec();
    o.lines[0].disputedAt = new Date('2026-11-29T10:00:00Z');
    const seen: string[] = [];
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: 'Please sign the 041 cover letter.', seen }));
    await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Hajiya please sign the 041 cover letter', now: NOW });
    expect(seen[0]).not.toMatch(/IDEC-2026-041 certificate/);
  });
});

/* D-188 (20-day run, day 02): "Let everyone in D2R Field plan know ..." was offered one person at a time. */
describe('a note for everyone in a check-in', () => {
  const toEveryoneIn = (label: string): any => ({
    extract: async (_system: string, messages: any[], schema: any) => {
      const content = String(messages?.[0]?.content ?? '');
      if (schema?.name === 'the_message_to_carry') {
        const n = /^(\d+)\. “([^”]+)”/gm;
        let m: RegExpExecArray | null; let everyone: number | undefined;
        while ((m = n.exec(content.split('Their check-ins:\n')[1] ?? ''))) if (m[2] === label) everyone = Number(m[1]);
        return { everyone, words: 'The new advance form is on the shared drive.' };
      }
      if (schema?.name === 'what_they_do') return { does: 'yes' };
      return null;
    },
  });

  it('is said back with everyone named, and on her yes goes to each of them as one message each', async () => {
    const o = theOffice();
    const { doors, sent } = theDoors(o.prisma, toEveryoneIn('Federal Government liaison'));
    const back = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'Let everyone in Federal Government liaison know the new advance form is on the shared drive.', now: NOW });
    console.log(`WHAT EBELE READS\n${back}`);
    expect(back).toBe('Ebele, I will send this to everyone in “Federal Government liaison”, which is Zainab and Chinedu, as one message each. It is my summary of your message. The new advance form is on the shared drive. Shall I send it?');
    expect(sent).toHaveLength(0);
    const done = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'Yes', now: NOW });
    console.log(`WHAT EBELE READS AFTER HER YES\n${done}`);
    expect(done).toBe('I have sent Zainab your message on WhatsApp. I have sent Chinedu your message on WhatsApp.');
    expect(sent.map((s) => s.to)).toEqual([ZAINAB.phoneNumber, CHINEDU.phoneNumber]);
  });

  it('a check-in waiting for an admin is said plainly, and nothing is sent', async () => {
    const o = theOffice();
    (o.grounds as any[]).find((g) => g.id === 'g-fed').status = 'AWAITING_APPROVAL';
    const { doors, sent } = theDoors(o.prisma, toEveryoneIn('Federal Government liaison'));
    const back = await hearACarry(doors, { organizationId: ORG, userId: EBELE.id, message: 'Let everyone in Federal Government liaison know the new advance form is on the shared drive.', now: NOW });
    console.log(`WHAT EBELE READS\n${back}`);
    expect(back).toBe('Ebele, nobody has been invited to “Federal Government liaison” yet, because it is waiting for an admin to accept it. I have not sent or kept your note. Once Zainab and Chinedu are invited, tell me again and I will send it to each of them.');
    expect(sent).toHaveLength(0);
  });
});

/* D-350M (20-day run, day 02, retest 7): Mercy wrote "she has to sign it off, not me" and read back "you have to sign it off, not Mercy", the
   "you" meant for Wanjiru. Changed 21 December 2026 (fix plan 15, U7, D-02-R15-03): the second wording for the sender read to Otieno as an
   order to him ("Ask Achieng to send you the electrician's number"), so the sender now reads the very words that go, after "I will send
   Patience this summary of your message.", which name the sender in them. Quote marks stay for word-for-word messages only (R14-4). */
describe('a message said back to its sender is the message that goes', () => {
  it('Abubakar reads what Patience will get, and Patience gets "You have to sign it off, not Abubakar."', async () => {
    const o = theOffice();
    const { doors, sent } = theDoors(o.prisma, aStandIn({ to: 'Patience', words: 'The Kubwa voucher is ready. You have to sign it off, not Abubakar.' }));
    const back = await hearACarry(doors, { organizationId: ORG, userId: ABUBAKAR.id, message: 'Tell Patience the Kubwa voucher is ready, she has to sign it off, not me.', now: NOW });
    console.log(`WHAT ABUBAKAR READS (D-350M)\n${back}`);
    expect(back).toContain('I will send Patience this summary of your message. The Kubwa voucher is ready. You have to sign it off, not Abubakar. Shall I send it?');
    await hearACarry(doors, { organizationId: ORG, userId: ABUBAKAR.id, message: 'Yes', now: NOW });
    expect(sent.map((x) => x.text).join('\n')).toContain('You have to sign it off, not Abubakar.');
  });
});

/* D-311A (20-day run, day 01, retest 14, Mercy by email): her message to Wanjiru was held for the night, and she read "goes as soon as Wanjiru
   can be written to", then "I cannot tell you whether it was sent". Held at night, it says when it goes, from the carry's own row, and Ask
   reads the same row. */
describe('a message held for the night says when it goes', () => {
  it('Musa, at 10pm in Abuja, reads that it goes at 7am, and Ask reads the same from the row', async () => {
    const o = theOffice();
    const night = new Date('2026-11-30T21:00:00Z');
    const { doors } = theDoors(o.prisma, aStandIn({ to: 'Ebele', words: MUSAS_PLEA }), { outsideTheWindow: 'held' });
    await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: MUSAS_PLEA, now: night });
    const done = await hearACarry(doors, { organizationId: ORG, userId: MUSA.id, message: 'Yes', now: night });
    console.log(`WHAT MUSA READS AT NIGHT (D-311A)\n${done}`);
    expect(done).toBe('Nothing has reached Ebele yet. It is held until 7am on Tuesday 1 December, because it is night where Ebele is, and it goes to Ebele by email then.');
    expect(o.jobs[0].details).toMatchObject({ went: 'email-held', goesAt: '2026-12-01T06:00:00.000Z' });
  });
});

/*
 * D-08-R11-02 and D-02-R9-01 (20-day run, retest 11). Nia's emailed answer asked Amani to get Baraka to reshoot; the check-in's close offered
 * in its own words to send it, nothing kept the offer, and her "Yes please, send it to her like that." was asked "Who should I send this to?",
 * then told "I could not find those things". It went on her third email, with "Ask Baraka to go back ..." twice. The check-in now marks that it
 * was asked to pass something on, and the one carry says it back after the goodbye and keeps it waiting on the door she answered on.
 */
describe('an offer made in the check-in is kept, and her first yes sends it (D-08-R11-02)', () => {
  afterEach(() => aCheckInCarriesWith(null));

  it('Musa answers by email and asks Ebele to call; the carry says it back, waits on email, and his first email yes sends each sentence once', async () => {
    const { byEmail } = await import('./a-check-in-kept-in-the-app-is-not-read-on-whatsapp');
    const o = theOffice();
    /* The same risk on a second item read from the same line: the sentence goes once. */
    o.items.push({ ...o.items[0], id: 'i-035-again', name: 'IDEC-2026-035 pumps, read again' });
    let read = 0;
    const carry = aStandIn({ to: 'Ebele', words: MUSAS_PLEA, lines: ['IDEC-2026-035 irrigation', 'IDEC-2026-035 pumps, read again'] });
    const engine = {
      extract: async (system: string, messages: any[], schema: any) => {
        /* The check-in already read it as asked to pass on: nothing reads what the message is again. */
        if (schema?.name === 'what_the_message_is') { read += 1; return { is: 'answer', check_in: 1 }; }
        return carry.extract(system, messages, schema);
      },
    };
    (o.prisma as any).checkIn.findUnique = async ({ where }: any) => (where.id === 'c-musa-13' ? { id: 'c-musa-13', groundId: 'g-idec', participantId: 'p-musa', participant: { userId: MUSA.id }, ground: { organizationId: ORG, label: 'IDEC import duty exemptions', initiatorId: EBELE.id } } : null);
    const sent: any[] = [];
    const whatsapp = { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, to: string, text: string) => { sent.push({ to, text }); return { sent: true }; } };
    const moduleRef = { get: () => { throw new Error('not in this test'); } };
    const executive: any = new (ExecutiveOnboardingService as any)(o.prisma, { sendTheMessageByEmail: async () => 'sent' }, whatsapp, {}, moduleRef, { transcribe: async () => null }, engine);

    const sayBack = await carriedFromTheCheckIn({ checkInId: 'c-musa-13', message: MUSAS_PLEA, offered: true, door: 'email' });
    console.log(`WHAT MUSA READS UNDER THE GOODBYE (D-08-R11-02)\n${sayBack}`);
    expect(sayBack).toBe('Musa, I will send Ebele your message, as you wrote it. “Hajiya the Kribi Star is coming 5th Dec and pumps cert is not out. Form M still with the bank. Please can you call them.” Shall I send it?');
    expect(read).toBe(0);
    expect(o.jobs[0]).toMatchObject({ state: 'proposed', details: { channel: 'email' } });
    expect(sent).toHaveLength(0);

    /* His email yes finds it waiting there, and it goes on that first yes. */
    expect((await byEmail(() => theCarryWaiting(o.prisma, ORG, MUSA.id)))?.id).toBe(o.jobs[0].id);
    const done = await byEmail(() => executive.aCarry({ organizationId: ORG, userId: MUSA.id, message: 'Yes please, send it to her like that.' }));
    console.log(`WHAT MUSA READS AFTER HIS YES (D-08-R11-02)\n${done}`);
    expect(done).toBe('I have sent Ebele your message on WhatsApp.');
    expect(sent).toHaveLength(1);
    console.log(`WHAT EBELE RECEIVES (D-08-R11-02)\n${sent[0].text}`);
    /* CHANGED 21 DECEMBER 2026 (D-12-R14-01): his words go once, and no record sentence goes with them. */
    expect(sent[0].text.split('Hajiya the Kribi Star').length).toBe(2);
    expect(sent[0].text).not.toMatch(/The irrigation pumps for IDEC-2026-035 arrive/);
  });

  it('the check-in never offers in its own words: it marks the turn, and the mark is never shown', async () => {
    const { theModelSaidPassItOn, stripCloseMarker, PASS_IT_ON_MARKER } = await import('../conversation/prompt-library');
    expect(ENGINE_RULES).toContain(`never offer to send it yourself. Write ${PASS_IT_ON_MARKER} at the\n  very end of your reply`);
    expect(ENGINE_RULES).not.toMatch(/Groundwork offers to send it today/);
    const reply = 'Thanks, Nia. Speak Thursday.\n[[PASS_IT_ON]]\n[[SESSION_COMPLETE]]';
    expect(theModelSaidPassItOn(reply)).toBe(true);
    expect(theModelSaidPassItOn('Thanks, Nia.')).toBe(false);
    expect(stripCloseMarker(reply)).toEqual({ text: 'Thanks, Nia. Speak Thursday.', hadMarker: true });
  });
});

/**
 * WHAT A PERSON IS TOLD IS WRITTEN FOR THAT PERSON (20-day run, retest 12, D-08-R12-01). Otieno answered his first R9-08 check-in by email and asked
 * Amani to get two details from the guesthouse. The offer he read carried the record's line written for Amani: "Kamau Njoroge is waiting ...,
 * having asked you to request those ... by 20 January 2027", where "you" was Amani. He reads what goes with it by name; Amani reads the line.
 */
describe("Otieno's message to Amani", () => {
  const { theCarrySaidBack, theCarriedMessage } = require('./a-message-is-carried');
  const LINE = {
    itemId: 'w-shela', groundId: 'r9-08', name: 'Shela Dunes Guesthouse', ownerParticipantId: 'p-zawadi', saidByParticipantId: 'p-amani', stands: true, riskKey: null, bankDetailsLeftOut: false, facts: '',
    said: 'Shela Dunes Guesthouse still has not sent the rooftop photos, and Kamau Njoroge is waiting for the dhow trip prices and sunset tour times, having asked you to request those and the new menu from the owner by 20 January 2027.',
  };
  const WORDS = 'Halima at the guesthouse has both, but she does not answer my messages, only yours. Amani, could you get the booking number and the Instagram handle from her by Monday and forward them to me?';
  /* CHANGED 21 DECEMBER 2026 (20-day run, retest 14, D-12-R14-01): a message goes with the sender's words alone, so neither of them reads a
     record line beside them that may say otherwise. */
  it('Otieno reads his own words, and nothing from the record', () => {
    const back = theCarrySaidBack({ first: 'Otieno', to: 'Amani', words: WORDS, lines: [LINE], share: false, exact: true });
    console.log(`WHAT OTIENO READS\n${back}`);
    expect(back).toBe(`Otieno, I will send Amani your message, as you wrote it. “${WORDS}” Shall I send it?`);
    expect(back).not.toMatch(/asked you|20 January|2027/);
  });
  it('Amani reads Otieno\'s words alone', () => {
    const sent = theCarriedMessage({ toFirst: 'Amani', fromFirst: 'Otieno', words: WORDS, lines: [LINE], share: false, link: null, exact: true });
    console.log(`WHAT AMANI READS\n${sent}`);
    expect(sent).toBe(`Amani, Otieno asked me to pass this to you, as Otieno wrote it. “${WORDS}”\n\nTo answer, write to Otieno, or tell me what to pass on.`);
  });
  it('Lilian reads Mercy\'s "Peter passed Chemka 2 today." with nothing beside it that says Chemka 2 still waits for him (D-12-R14-01)', () => {
    const STALE = { ...LINE, itemId: 'w-chemka-2', groundId: 's3-12', name: 'Chemka 2', said: 'Chemka 2 is not handed over yet. Peter Langat still has to inspect it again before it can be counted.' };
    const sent = theCarriedMessage({ toFirst: 'Lilian', fromFirst: 'Mercy', words: 'Peter passed Chemka 2 today.', lines: [STALE], share: false, link: null, exact: true });
    console.log(`WHAT LILIAN READS\n${sent}`);
    expect(sent).toBe('Lilian, Mercy asked me to pass this to you, as Mercy wrote it. “Peter passed Chemka 2 today.”\n\nTo answer, write to Mercy, or tell me what to pass on.');
    expect(theCarrySaidBack({ first: 'Mercy', to: 'Lilian', words: 'Peter passed Chemka 2 today.', lines: [STALE], share: false, exact: true }))
      .toBe('Mercy, I will send Lilian your message, as you wrote it. “Peter passed Chemka 2 today.” Shall I send it?');
  });
});
