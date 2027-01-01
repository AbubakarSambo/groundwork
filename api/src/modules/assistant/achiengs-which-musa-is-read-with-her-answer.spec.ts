import { hearACarry, theCarryWaiting, type TheCarryDoors } from './a-message-is-carried';
import { A_MESSAGE_CARRIED_PROMPT } from './a-message-is-carried.prompt';

/**
 * WHICH MUSA, READ WITH WHAT SHE ALREADY SAID (20-day run, day 02, D-194; Achieng).
 *
 * Achieng runs "D2R Loads weekly", with Musa Kiprono in it, and "D2S Q1 border plan", with Musa Ibe in it. In her Loads check-in she wrote
 * "Musa has to have the February Kenya transit slots booked by 25 January. Proof is the slot schedule." and was asked "Is this for Musa
 * Kiprono or for Musa Ibe?". She answered "Kiprono." and was asked the same question again: her answer was read alone, as a new message.
 *
 * The model here is a stand-in that reads only what it is handed. What is checked: the model is told which check-in she wrote in, and her
 * answer to its question is read with her first message, so what she reads next names Musa Kiprono with her own words, and nothing is sent.
 */

const ORG = 'org-d2';
const NOW = new Date('2027-01-13T09:00:00Z');
const ACHIENG = { id: 'u-achieng', firstName: 'Achieng', lastName: 'Otieno', email: 'achieng@d2.test', phoneNumber: '+254700000001' };
const KIPRONO = { id: 'u-kiprono', firstName: 'Musa', lastName: 'Kiprono', email: 'musa.kiprono@d2.test', phoneNumber: '+254700000002' };
const IBE = { id: 'u-ibe', firstName: 'Musa', lastName: 'Ibe', email: 'musa.ibe@d2.test', phoneNumber: '+254700000003' };
const USERS = [ACHIENG, KIPRONO, IBE];
const HER_WORDS = 'Musa has to have the February Kenya transit slots booked by 25 January. Proof is the slot schedule.';

function theBed() {
  const place = (id: string, u: any) => ({ id, userId: u.id, email: u.email, nameGiven: null, leftAt: null, user: u });
  const grounds = [
    { id: 'g-loads', label: 'D2R Loads weekly', status: 'ACTIVE', initiatorId: ACHIENG.id, initiator: ACHIENG, peersVisibleToEachOther: true, participants: [place('p-achieng-loads', ACHIENG), place('p-kiprono', KIPRONO)] },
    { id: 'g-border', label: 'D2S Q1 border plan', status: 'ACTIVE', initiatorId: ACHIENG.id, initiator: ACHIENG, peersVisibleToEachOther: true, participants: [place('p-achieng-border', ACHIENG), place('p-ibe', IBE)] },
  ];
  const jobs: any[] = [];
  const tables: Record<string, any> = {
    ground: { findMany: async () => grounds },
    workItem: { findMany: async () => [] },
    recordEntry: { findMany: async () => [] },
    user: { findUnique: async ({ where }: any) => USERS.find((u) => u.id === where.id) ?? null, findMany: async () => [] },
    person: { findFirst: async () => null, findMany: async () => [] },
    checkIn: { findUnique: async ({ where }: any) => ({ 'c-achieng-loads': { groundId: 'g-loads' } } as any)[where.id] ?? null },
    persistentJob: {
      findMany: async ({ where }: any) => jobs.filter((j) => j.principalUserId === where.principalUserId && j.state === where.state && String(j.kind).startsWith(where.kind?.startsWith ?? '')),
      create: async ({ data }: any) => { const row = { id: `job-${jobs.length + 1}`, createdAt: new Date(NOW.getTime() + jobs.length), ...data }; jobs.push(row); return row; },
      update: async ({ where, data }: any) => { const j = jobs.find((x) => x.id === where.id); Object.assign(j, data); return j; },
    },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: () => async () => null }) });
  return { prisma, jobs };
}

/** The stand-in: unsure which Musa from the message alone, sure once the check-in or her answer says Kiprono. */
function aStandIn(seen: string[]) {
  return {
    extract: async (system: string, messages: any[], schema: any) => {
      const content = String(messages?.[0]?.content ?? '');
      if (schema?.name === 'the_message_to_carry') {
        expect(system).toBe(A_MESSAGE_CARRIED_PROMPT);
        seen.push(content);
        const people = (content.split('The people they can write to through Groundwork:\n')[1] ?? '').split('\n\n')[0].split('\n');
        const kiprono = people.findIndex((l) => l.includes('Musa Kiprono')) + 1;
        if (/Then they said, about the message to .*: Kiprono\./.test(content)) return { to: kiprono, words: HER_WORDS };
        return { ask: 'Is this for Musa Kiprono or for Musa Ibe?' };
      }
      if (schema?.name === 'what_they_do') return { does: 'something_else' };
      return null;
    },
  };
}

function theDoors(prisma: any, engine: any) {
  const sent: any[] = [];
  const doors: TheCarryDoors = {
    prisma, engine,
    prompts: { getActive: async () => null },
    send: {
      prisma,
      whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (...x: any[]) => { sent.push(x); return { sent: true }; } },
      email: { sendTheMessageByEmail: async (...x: any[]) => { sent.push(x); return 'sent'; } },
      frontendUrl: 'https://app.myground.work',
    },
  } as any;
  return { doors, sent };
}

describe('Achieng is asked which Musa once, and her answer is read with what she wrote (D-194)', () => {
  it('the model is told she wrote it in her Loads check-in, where Musa Kiprono is', async () => {
    const { prisma } = theBed();
    const seen: string[] = [];
    const { doors } = theDoors(prisma, aStandIn(seen));
    await hearACarry(doors, { organizationId: ORG, userId: ACHIENG.id, message: HER_WORDS, checkInId: 'c-achieng-loads', now: NOW });
    expect(seen[0]).toContain('They wrote this in their check-in “D2R Loads weekly”.');
    expect(seen[0]).toMatch(/Musa Kiprono, in “D2R Loads weekly”/);
  });

  it('"Kiprono." answers the question, and she reads her own words said back for Musa Kiprono, with nothing sent', async () => {
    const { prisma, jobs } = theBed();
    const seen: string[] = [];
    const { doors, sent } = theDoors(prisma, aStandIn(seen));
    const asked = await hearACarry(doors, { organizationId: ORG, userId: ACHIENG.id, message: HER_WORDS, checkInId: 'c-achieng-loads', now: NOW });
    console.log(`WHAT ACHIENG READS FIRST\n${asked}`);
    expect(asked).toBe('Is this for Musa Kiprono or for Musa Ibe?');
    /* The question waits with her words, so her answer is read with them. */
    expect((await theCarryWaiting(prisma, ORG, ACHIENG.id))?.details).toMatchObject({ asksWho: true, words: HER_WORDS });

    const back = await hearACarry(doors, { organizationId: ORG, userId: ACHIENG.id, message: 'Kiprono.', checkInId: 'c-achieng-loads', now: NOW });
    console.log(`WHAT ACHIENG READS AFTER "Kiprono."\n${back}`);
    expect(back).not.toMatch(/Musa Ibe/);
    expect(back).toContain('Musa');
    expect(back).toContain(HER_WORDS);
    expect(seen[1]).toContain(`${HER_WORDS}\nThen they said, about the message to `);
    /* The question is settled, one say-back waits for her yes, and nothing went to anybody. */
    expect(jobs.filter((j) => j.state === 'proposed')).toHaveLength(1);
    expect(jobs.find((j) => j.details?.asksWho)?.state).toBe('stopped');
    expect(sent).toHaveLength(0);
  });

  it('a message for somebody she cannot write to is offered to nobody, even where the model also picks a person', async () => {
    const { prisma, jobs } = theBed();
    const ask = 'I cannot send a message to Sani from here. Is there somebody else it should go to?';
    const { doors, sent } = theDoors(prisma, { extract: async (_s: string, _m: any[], schema: any) => (schema?.name === 'the_message_to_carry' ? { called: 'Sani', listed: false, to: 1, words: 'Please send the certificate.', ask } : null) });
    expect(await hearACarry(doors, { organizationId: ORG, userId: ACHIENG.id, message: 'Tell Sani to send the certificate.', now: NOW })).toBe(ask);
    expect(jobs.map((j) => j.details?.to ?? null)).toEqual([null]);
    expect(sent).toHaveLength(0);
  });
});
