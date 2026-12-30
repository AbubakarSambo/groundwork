import { hearACarry, theCarryWaiting, wordForWord, whatWasDoneWithTheCarry, theCarriedMessage, A_MESSAGE_CARRIED_PROMPT, A_MESSAGE_CARRIED_SCHEMA, type TheCarryDoors } from './a-message-is-carried';
import { aSayBackWaitingFor } from './a-check-in-set-up-by-talking';
import { AssistantService } from './assistant.service';

/**
 * AMANI'S ANSWER TO FAITH GOES AT ONCE, AS HE WROTE IT, AND A MESSAGE STILL WAITING IS RAISED (channels month, run 11, R11-5).
 *
 * Amani wrote "Tell Faith yes, waive the reconnection fee but only for the December estimate cases. Not for anyone else." He read a long
 * say-back that padded his words with three sentences from the record, ending "Shall I send it?". His next message asked for the week's
 * summary; the summary did not say his message still waited, because only a set-up was read for that, and Faith never got his answer.
 *
 * Now his plain instruction to somebody he leads goes at once, with nothing from the record, and he is told what went. Anything the model
 * added or reworded, a share, and a message to somebody he does not lead are still said back, and a say-back still waiting is raised once in
 * his next reply about something else.
 */
const ORG = 'org-tumaini';
const NOW = new Date('2027-01-21T13:30:00Z');
const HIS_WORDS = 'Tell Faith yes, waive the reconnection fee but only for the December estimate cases. Not for anyone else.';
const FOR_FAITH = 'Yes, waive the reconnection fee, but only for the December estimate cases. Not for anyone else.';
const THE_RECORD = 'Customer care is waiting for a yes or no from the lead on waiving the reconnection fee for customers cut off because of a wrong estimate.';

function tumaini() {
  const people: any[] = [
    { id: 'p-amani', organizationId: ORG, externalId: 'amani', displayName: 'Amani Otieno', givenName: 'Amani', email: 'amani@tumaini.test', phone: '+254711200001', active: true, linkedUserId: 'u-amani' },
    { id: 'p-faith', organizationId: ORG, externalId: 'faith', displayName: 'Faith Mwende', givenName: 'Faith', email: 'faith@tumaini.test', phone: '+254711200004', active: true, linkedUserId: 'u-faith', managerExternalId: 'amani' },
  ];
  const users: Record<string, any> = {
    'u-amani': { id: 'u-amani', firstName: 'Amani', lastName: 'Otieno', email: 'amani@tumaini.test', phoneNumber: '+254711200001' },
    'u-faith': { id: 'u-faith', firstName: 'Faith', lastName: 'Mwende', email: 'faith@tumaini.test', phoneNumber: '+254711200004' },
  };
  const monday = {
    id: 'g-monday', label: 'Monday check-in', initiatorId: 'u-amani', scenario: 'PULSE_CHECK', peersVisibleToEachOther: false, initiator: users['u-amani'],
    participants: [
      { id: 'gp-amani', userId: 'u-amani', email: 'amani@tumaini.test', nameGiven: null, partyType: 'INITIATOR', managingOnly: true, createdAt: NOW, user: users['u-amani'] },
      { id: 'gp-faith', userId: 'u-faith', email: 'faith@tumaini.test', nameGiven: null, partyType: 'PARTICIPANT', managingOnly: false, createdAt: NOW, user: users['u-faith'] },
    ],
  };
  const fits = (r: any, where: any): boolean => Object.entries(where ?? {}).every(([k, v]: [string, any]) => (v && typeof v === 'object' && 'in' in v ? v.in.includes(r[k]) : r[k] === v));
  const jobs: any[] = [];
  const tables: any = {
    person: { findFirst: async ({ where }: any) => people.find((r) => fits(r, where)) ?? null, findMany: async ({ where }: any) => people.filter((r) => fits(r, where)) },
    user: { findUnique: async ({ where }: any) => users[where?.id] ?? null, findFirst: async () => null, findMany: async () => [] },
    organizationMembership: { findUnique: async ({ where }: any) => (where?.userId_organizationId?.userId === 'u-amani' ? { role: 'ADMIN' } : { role: 'MEMBER' }) },
    organization: { findUnique: async () => ({ country: 'KE', timeZone: 'Africa/Nairobi' }), findMany: async () => [{ id: ORG }] },
    ground: { findMany: async () => [monday] },
    workItem: { findMany: async () => [{ id: 'i-fee', groundId: 'g-monday', name: 'Reconnection fee waiver', stage: 'open', ownerParticipantId: 'gp-faith', sourceEntryId: null, fields: { status: 'waiting for a yes or no' } }] },
    recordEntry: { findMany: async () => [] },
    assistantProposal: { findMany: async () => [], findFirst: async () => null },
    persistentJob: {
      findMany: async ({ where }: any) => jobs.filter((j) => j.principalUserId === where.principalUserId && j.state === where.state),
      create: async ({ data }: any) => { const row = { id: `job-${jobs.length + 1}`, createdAt: NOW, ...data }; jobs.push(row); return row; },
      update: async ({ where, data }: any) => Object.assign(jobs.find((j) => j.id === where.id), data),
    },
    platformSetting: { findUnique: async () => null, create: async ({ data }: any) => data },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: () => async () => null }) });
  return { prisma, jobs };
}

/** The model, standing in: it reads who the message is for from the list it is handed, and says whether the words go as written. */
function theDoors(prisma: any, read: { words: string; asWritten: boolean; to: RegExp }) {
  const sent: { to: string; text: string }[] = [];
  const engine = {
    extract: async (_s: string, messages: any[], schema: any) => {
      /* The stand-in for the model's read of their reply to the say-back, the only read that sends it (fix round 29, D-12-R29-01). */ if (schema?.name === 'what_they_do') return { does: /Their message: no\b/i.test(String(messages?.[0]?.content)) ? 'no' : 'yes' };
      const content = String(messages?.[0]?.content ?? '');
      const who = new RegExp(`^(\\d+)\\. ${read.to.source}`, 'm').exec(content);
      return { to: who ? Number(who[1]) : null, words: read.words, asWritten: read.asWritten, lines: [1], share: false, said: [{ line: 1, says: THE_RECORD }] };
    },
  };
  const doors: TheCarryDoors = {
    prisma, engine, prompts: { getActive: async () => null },
    send: {
      prisma,
      whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, phone: string, text: string) => { sent.push({ to: phone, text }); return { sent: true }; } },
      email: { sendTheMessageByEmail: async () => 'sent' },
      frontendUrl: 'https://app.myground.work',
    } as any,
  };
  return { doors, sent };
}

describe('a lead\'s own words to somebody he leads go at once', () => {
  it('the model is asked whether the words go as written, in the prompt and the schema', () => {
    expect(A_MESSAGE_CARRIED_PROMPT).toMatch(/- asWritten: true only when they plainly tell you to pass their own words to the person/);
    expect((A_MESSAGE_CARRIED_SCHEMA.input_schema.properties as any).asWritten.type).toBe('boolean');
  });

  it('Amani is told it went, with his words; Faith reads his words and nothing from the record', async () => {
    const t = tumaini();
    const { doors, sent } = theDoors(t.prisma, { words: FOR_FAITH, asWritten: true, to: /Faith Mwende/ });
    const back = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: HIS_WORDS, now: NOW });
    console.log(`WHAT AMANI READS\n${back}\nWHAT FAITH READS\n${sent[0]?.text}`);
    expect(back).toBe(`I have sent Faith this summary of your message on WhatsApp. ${FOR_FAITH}`);
    expect(back).not.toMatch(/Shall I send|record/);
    expect(sent).toEqual([{ to: '+254711200004', text: `Faith, Amani asked me to pass this to you. This is my summary of what Amani said. ${FOR_FAITH}\n\nTo answer, write to Amani, or tell me what to pass on.` }]);
    expect(sent[0].text).not.toMatch(/Customer care is waiting/);
    expect(await theCarryWaiting(t.prisma, ORG, 'u-amani')).toBeNull();
    expect(t.jobs[0]).toMatchObject({ state: 'done' });
  });

  it('words the model reworded are said back first, as before, and nothing goes', async () => {
    const t = tumaini();
    const { doors, sent } = theDoors(t.prisma, { words: FOR_FAITH, asWritten: false, to: /Faith Mwende/ });
    const back = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: HIS_WORDS, now: NOW });
    expect(back).toMatch(/^Amani, I will send Faith this summary of your message\. Yes, waive the reconnection fee.*Shall I send it\?$/);
    expect(sent).toHaveLength(0);
  });

  it('Faith\'s message to Amani, who runs her check-in, is said back first: she does not lead him', async () => {
    const t = tumaini();
    const { doors, sent } = theDoors(t.prisma, { words: 'Please call me about the fee.', asWritten: true, to: /Amani Otieno/ });
    const back = await hearACarry(doors, { organizationId: ORG, userId: 'u-faith', message: 'Tell Amani please call me about the fee.', now: NOW });
    expect(back).toMatch(/^Faith, I will send Amani this summary of your message\. Please call me about the fee\..*Shall I send it\?$/);
    expect(sent).toHaveLength(0);
  });
});

/* Changed in fix round 29 (D-12-R29-01): an offer belongs to the turn it was made in, so his next reply about something else tells him once
   that it did not go, where it used to say it still waited for a yes it can no longer take. */
describe('a message said back and not answered is told as not sent in the next reply', () => {
  it('the one read of what waits for a yes finds it, and Ask\'s next reply about the week says once that it did not go', async () => {
    const t = tumaini();
    const { doors } = theDoors(t.prisma, { words: FOR_FAITH, asWritten: false, to: /Faith Mwende/ });
    await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: HIS_WORDS, now: NOW });
    const LINE = 'I have not sent your message to Faith. Ask me again if you still want it sent.';
    expect((await aSayBackWaitingFor(t.prisma, ORG, 'amani'))?.line).toBe(LINE);

    const svc: any = Object.create(AssistantService.prototype);
    svc.prisma = t.prisma;
    const summary = { lane: 'answer', blocks: [{ type: 'text', body: 'This week, Halima Said and Faith Mwende reported their work and asked for your help.' }] };
    const reply = await svc.withASayBackStillWaiting(ORG, 'amani', summary);
    console.log(`WHAT AMANI READS WHEN HE ASKS FOR THE WEEK\n${reply.blocks.map((b: any) => b.body).join('\n\n')}`);
    expect(reply.blocks.map((b: any) => b.body)).toEqual([summary.blocks[0].body, LINE]);
    /* The say-back itself is not followed by the line that it waits. */
    expect((await svc.withASayBackStillWaiting(ORG, 'amani', { lane: 'a_message_carried', blocks: [{ type: 'text', body: 'Shall I send it?' }] })).blocks).toHaveLength(1);
  });
});

/**
 * R11-8. Amani wrote "Approve the 84,000 for the pickup. Zawadi can pay it today." Zawadi had raised the garage invoice in her check-in, and no
 * spending request was filed. He read only that nothing waited for him and an offer to set spending requests up; Zawadi heard nothing. His
 * go-ahead now reaches her at once, by the carry's one road, and no approval is recorded.
 */
describe('a go-ahead for money with nothing filed still reaches the person he named', () => {
  const HIS_GO_AHEAD = 'Approve the 84,000 for the pickup. Zawadi can pay it today.';
  const FOR_ZAWADI = 'The 84,000 for the pickup is approved. You can pay it today.';

  function theAssistant(asWritten: boolean) {
    const t = tumaini();
    const zawadi = { id: 'p-zawadi', organizationId: ORG, externalId: 'zawadi', displayName: 'Zawadi Achieng', givenName: 'Zawadi', email: 'zawadi@tumaini.test', phone: '+254711200005', active: true, linkedUserId: null, managerExternalId: 'amani' };
    const people = (t.prisma.person as any);
    const all = async ({ where }: any) => [zawadi, { givenName: 'Faith', displayName: 'Faith Mwende', externalId: 'faith' }].filter((p) => !where?.NOT || p.externalId !== where.NOT.externalId);
    people.findMany = async (q: any) => (q?.where?.managerExternalId || q?.where?.active !== undefined && !q?.where?.NOT ? [zawadi] : all(q));
    const proposals: any[] = [];
    (t.prisma as any).assistantProposal = { create: async ({ data }: any) => { const row = { id: `pr-${proposals.length + 1}`, ...data }; proposals.push(row); return row; }, findMany: async () => [], findFirst: async () => null };
    (t.prisma as any).organization = { findUnique: async () => ({ name: 'Tumaini Water Services', country: 'KE', timeZone: 'Africa/Nairobi' }), findMany: async () => [{ id: ORG }] };
    const { doors, sent } = theDoors(t.prisma, { words: FOR_ZAWADI, asWritten, to: /Zawadi Achieng/ });
    const svc: any = Object.create(AssistantService.prototype);
    svc.prisma = t.prisma;
    svc.theDraftOf = async () => ({ amount: 84000, currency: 'KES' });
    svc.maySetUpHere = async () => true;
    svc.executive = { aCarry: (a: any) => hearACarry(doors, { ...a, now: NOW }) };
    return { svc, sent, proposals, jobs: t.jobs };
  }

  it('Zawadi gets his words at once, and he is told so before the offer to set up spending requests', async () => {
    const { svc, sent, proposals } = theAssistant(true);
    const reply = await svc.nothingFiledToDecide(ORG, 'amani', 'u-amani', HIS_GO_AHEAD, 'approved');
    const read = reply.blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join(' ');
    console.log(`WHAT AMANI READS\n${read}\nWHAT ZAWADI READS\n${sent[0]?.text}`);
    expect(read).toBe(`I have sent Zawadi this summary of your message on WhatsApp. ${FOR_ZAWADI} Nothing for KES 84,000 from Zawadi is waiting for you to approve. Money is approved through a spending request, and Tumaini Water Services has not yet chosen who approves them. Shall I set that up with you now?`);
    expect(sent).toEqual([{ to: '+254711200005', text: `Zawadi, Amani asked me to pass this to you. This is my summary of what Amani said. ${FOR_ZAWADI}\n\nTo answer, write to Amani, or tell me what to pass on.` }]);
    /* Nothing is approved: the only thing kept for his yes is the offer to set spending requests up. */
    expect(proposals.map((p) => p.payload)).toEqual([{ key: 'set_up_a_suite', suite: 'spend' }]);
  });

  it('where the carry would say it back first, nothing goes and nothing waits: the one question is the set-up', async () => {
    const { svc, sent, jobs } = theAssistant(false);
    const reply = await svc.nothingFiledToDecide(ORG, 'amani', 'u-amani', HIS_GO_AHEAD, 'approved');
    expect(reply.blocks[0].body).toMatch(/^Nothing for KES 84,000 from Zawadi is waiting for you to approve\./);
    expect(sent).toHaveLength(0);
    expect(jobs).toHaveLength(0);
  });
});

/**
 * R12-9. The same go-ahead in run 12 read "Amani, I could not tell who this is for. Please send it again with the name of the person I should
 * pass it to." before the offer, though he had named Zawadi. The model is now told that a go-ahead naming who is to act on it is for that
 * person, and is to go as written; and where it still cannot tell, nobody is asked to send again what they sent: the model asks about the one
 * thing it is unsure of, and on the go-ahead's road (only what goes at once) nothing is said but the offer.
 */
describe('nobody is asked to send again what they sent', () => {
  const HIS_GO_AHEAD = 'Approve the 84,000 for the pickup. Zawadi can pay it today.';
  const unsure = (prisma: any, ask: string | null) => ({
    prisma, prompts: { getActive: async () => null },
    engine: { extract: async () => ({ ...(ask ? { ask } : {}), lines: [], share: false }) },
    send: { prisma, whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async () => ({ sent: true }) }, email: { sendTheMessageByEmail: async () => 'sent' }, frontendUrl: 'https://app.myground.work' } as any,
  });

  it('the model reads a go-ahead that names who is to act on it as for that person, to go as written', () => {
    expect(A_MESSAGE_CARRIED_PROMPT).toContain('A go-ahead or an instruction that names the person who is to act on it ("Approve the 84,000 for the pickup. Zawadi can pay it today.") is for that person.');
    expect(A_MESSAGE_CARRIED_PROMPT).toContain('or give a go-ahead or an instruction for the person named in it to act on ("Approve the 84,000 for the pickup. Zawadi can pay it today."), and words');
    expect(A_MESSAGE_CARRIED_PROMPT).toContain('Never ask them to send their message again.');
    expect((A_MESSAGE_CARRIED_SCHEMA.input_schema.properties as any).ask.type).toBe('string');
  });

  it('where the model cannot tell, he reads its question about the one doubt, never "send it again"', async () => {
    const t = tumaini();
    const back = await hearACarry(unsure(t.prisma, 'Is this for Faith or for somebody else?'), { organizationId: ORG, userId: 'u-amani', message: 'Tell her yes.', now: NOW });
    console.log(`WHAT AMANI READS WHEN IT IS NOT CLEAR\n${back}`);
    expect(back).toBe('Is this for Faith or for somebody else?');
  });

  it('where the model wrote no question, nothing fixed is said, and the message is handed back', async () => {
    const t = tumaini();
    expect(await hearACarry(unsure(t.prisma, null), { organizationId: ORG, userId: 'u-amani', message: 'Tell her yes.', now: NOW })).toBeNull();
  });

  it('on the go-ahead road he reads only the offer when the model cannot tell', async () => {
    const t = tumaini();
    const back = await hearACarry(unsure(t.prisma, 'Who should get this?'), { organizationId: ORG, userId: 'u-amani', message: HIS_GO_AHEAD, now: NOW, onlyAtOnce: true });
    expect(back).toBeNull();
  });
});

/*
 * CHANGED 13 December 2026 (channels month, run 13, R13-8). Amani read "I have sent Zawadi your message by email, as you wrote it. “Approve the
 * 84,000 for the pickup. You can pay it today.”" He wrote "Zawadi can pay it today". The expectations above said "as you wrote it" for words the
 * model had turned to speak to the person ("Tell Faith yes, ..." became "Yes, ..."), so they pinned the untrue line; they now read "this".
 */
describe('a sent message says "as you wrote it" only when it is word for word', () => {
  it('his words, turned to speak to Zawadi, are not called his as written, to him or to her', () => {
    const turned = 'Approve the 84,000 for the pickup. You can pay it today.';
    expect(wordForWord(turned, 'Approve the 84,000 for the pickup. Zawadi can pay it today.')).toBe(false);
    const toHim = whatWasDoneWithTheCarry({ went: 'email' } as any, { to: 'Zawadi', share: false, n: 0, words: turned, exact: false });
    expect(toHim).toBe(`I have sent Zawadi this summary of your message by email. ${turned}`);
    expect(toHim).not.toContain('as you wrote it');
    const toHer = theCarriedMessage({ toFirst: 'Zawadi', fromFirst: 'Amani', words: turned, lines: [], share: false, link: null, exact: false });
    expect(toHer).toMatch(/^Zawadi, Amani asked me to pass this to you\. This is my summary of what Amani said\. Approve/);
    expect(toHer).not.toContain('as Amani wrote it');
  });
  it('his exact words are said as his, as written', () => {
    const his = 'Approve the 84,000 for the pickup. Zawadi can pay it today.';
    expect(wordForWord(his, `  ${his.replace(' ', '  ')} `)).toBe(true);
    expect(whatWasDoneWithTheCarry({ went: 'whatsapp' } as any, { to: 'Zawadi', share: false, n: 0, words: his, exact: true })).toBe(`I have sent Zawadi your message on WhatsApp, as you wrote it. “${his}”`);
  });
});

