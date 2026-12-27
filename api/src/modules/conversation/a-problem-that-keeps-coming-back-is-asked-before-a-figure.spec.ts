import { ENGINE_RULES, SEED_PROMPTS } from './prompt-library';
import { PLAIN_WORDS } from './plain-words';
import { whatTheySentWhileNoCheckInRan } from './what-they-sent-while-no-check-in-ran';

/**
 * A PROBLEM THAT KEEPS COMING BACK IS ASKED ABOUT BEFORE A SMALL DIFFERENCE IN A FIGURE (channels month, run 12, R12-13 and R12-14).
 *
 * Juma wrote in his check-in on 8 February "Last week Mtwapa 6 routes done. This week Kisauni. Gate problem same, estate office not
 * answering." and was asked "Was a sixth Mtwapa route added?". The gate had been locked three times before, each time said on WhatsApp while
 * no check-in was running, and was now holding up Kisauni. The engine's rule put the claim, a risk and a difference the record shows side by
 * side, and the check-in never saw his earlier messages, so "same" meant nothing to it. Now the rule says to weigh what matters most to the
 * work, and the check-in reads what he sent before, his own only, where Ask and what is passed on read it.
 *
 * R12-14: Zawadi read "has been sitting there two weeks now - what have you done to chase it so far?". The check-in's rules are the stored
 * "system" prompt, seeded from ENGINE_RULES, which carries the one plain-wording instruction; since R12-1 it names dashes.
 */
const ORG = 'org-tumaini';
const GATE = [
  { body: 'Gate at Bamburi estate locked again today. Two routes not read.', receivedAt: new Date('2027-01-18T05:00:00Z') },
  { body: 'Gate locked again like in Bamburi, Mtwapa this time. 3 routes waiting.', receivedAt: new Date('2027-01-25T05:00:00Z') },
  { body: 'Gate at Mtwapa Estate locked again today, the third time this month. Can someone talk to the estate office?', receivedAt: new Date('2027-02-01T04:00:00Z') },
];

function tumaini() {
  const asked: any[] = [];
  const tables: any = {
    person: { findFirst: async ({ where }: any) => (where?.linkedUserId === 'u-juma' || where?.id === 'pe-juma' ? { id: 'pe-juma', email: 'juma@tumaini.test', phone: '+254711200003' } : null) },
    inboundForward: { findMany: async (q: any) => { asked.push(q); return q?.where?.OR?.some((o: any) => o.personId === 'pe-juma') ? [...GATE].reverse().map((g) => ({ ...g, toAddress: 'whatsapp', subject: null, attachments: [], groundId: null })) : []; } },
    organization: { findUnique: async () => ({ name: 'Tumaini Water Services', timeZone: 'Africa/Nairobi' }) },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany/.test(method) ? [] : null) }) });
  return { prisma, asked };
}

describe('a problem that keeps coming back is asked about before a small difference in a figure (R12-13)', () => {
  it('the engine weighs what matters most to the work, a problem raised before above a small figure', () => {
    expect(ENGINE_RULES).toContain('Where what is in front of you holds more than one thing, ask first about the one that matters most\n  to the work. Something that is stopping their work comes before a small difference in a figure.');
    expect(ENGINE_RULES).toContain('A problem they have raised before that is still not solved matters most of all, so ask what is being\n  done about it and what it now holds up. A small difference can wait for a later question.');
    /* The version that runs is the seeded one. */
    expect(SEED_PROMPTS.find((p) => p.key === 'system')!.content).toBe(ENGINE_RULES);
  });

  it('Juma\'s check-in reads the three times he said the gate was locked while no check-in ran', async () => {
    const { prisma, asked } = tumaini();
    const block = await whatTheySentWhileNoCheckInRan(prisma, { organizationId: ORG, userId: 'u-juma' });
    console.log(`WHAT JUMA'S CHECK-IN READS ABOUT WHAT HE SENT BEFORE\n${block}`);
    expect(block).toMatch(/^WHAT THIS PERSON SENT EARLIER WHILE NO CHECK-IN WAS RUNNING FOR THEM/);
    expect(block).toContain('where they raise the same problem again, it has come back');
    for (const g of GATE) expect(block).toContain(`It said, "${g.body}"`);
    /* His own only. */
    expect(asked[0].where).toMatchObject({ organizationId: ORG });
    expect(asked[0].where.OR).toContainEqual({ personId: 'pe-juma' });
  });

  it('nothing is added for somebody who sent nothing, or who is not on the list', async () => {
    const { prisma } = tumaini();
    expect(await whatTheySentWhileNoCheckInRan(prisma, { organizationId: ORG, userId: 'u-somebody-else' })).toBe('');
    expect(await whatTheySentWhileNoCheckInRan(prisma, { organizationId: ORG, userId: null })).toBe('');
  });
});

describe('the check-in conversation carries the one plain-wording instruction, dashes named (R12-14)', () => {
  it('the stored "system" prompt the check-in runs on holds PLAIN_WORDS, which names dashes', () => {
    expect(PLAIN_WORDS).toContain('Never join pieces with colons, dashes, dots, arrows or slashes.');
    expect(SEED_PROMPTS.find((p) => p.key === 'system')!.content).toContain(PLAIN_WORDS);
  });
});
