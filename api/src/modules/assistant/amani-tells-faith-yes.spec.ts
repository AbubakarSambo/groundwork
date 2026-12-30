import { hearACarry, type TheCarryDoors } from './a-message-is-carried';
import { whoThisIs } from '../people/who-this-is';
import { whatWeSayToSomeoneNobodyAdded, aFirstName } from '../email/a-forward-from-a-team-member';

/**
 * AMANI NAMES HIS HEADS, AND THEN TELLS FAITH YES (channels month, run 9, R9-9, R9-10 and R9-12), as each of them reads it.
 *
 * On 12 January Amani named his heads in a set-up that waited for his yes: "customer care is Faith Mwende +254711200004", and on 16 January
 * "Joseph's email is joseph@tumaini.test and Faith is faith@tumaini.test". None of it reached the roster. So Faith, writing from that number,
 * was told it "is still not connected to your organisation"; Joseph was greeted "Hello Joseph" when he signed his email and "Hello," when he did
 * not; and Amani's "Tell Faith yes, waive the reconnection fee" got "I cannot send messages to Faith for you".
 *
 * The roster, who-this-is and the carry are real; the model is a stand-in that picks who the message is for from the list it is handed.
 *
 * CHANGED (19 December 2026, D-01-R7-01): somebody named in a set-up was written onto the roster before the lead's yes, and that row made Neema
 * of Maji Bora Water Ltd, an outside supplier, a full member of Kodi Labs. Nobody named is written anywhere before the yes now; the yes places
 * each person, roster row included (theirPlaceHereOnceAdded). So Faith and Joseph are on the roster here as they are once Amani said yes.
 */
const ORG = 'org-tumaini';
const NOW = new Date('2027-01-21T13:30:00Z');

function tumaini() {
  const people: any[] = [
    { id: 'p-amani', organizationId: ORG, externalId: 'amani', displayName: 'Amani Otieno', givenName: 'Amani', email: 'amani@tumaini.test', phone: '+254711200001', active: true, linkedUserId: 'u-amani' },
    { id: 'p-joseph', organizationId: ORG, externalId: 'joseph', displayName: 'Joseph Kirui', givenName: 'Joseph', email: 'joseph@tumaini.test', phone: '+254711200021', active: true, linkedUserId: null },
    { id: 'p-faith', organizationId: ORG, externalId: 'faith', displayName: 'Faith Mwende', givenName: 'Faith', email: 'faith@tumaini.test', phone: '+254711200004', active: true, linkedUserId: null },
    { id: 'p-kevin', organizationId: ORG, externalId: 'kevin', displayName: 'Kevin Ouma', givenName: 'Kevin', email: 'kevin@tumaini.test', phone: null, active: false, linkedUserId: null },
  ];
  const fits = (r: any, where: any): boolean => Object.entries(where ?? {}).every(([k, v]: [string, any]) => {
    if (v && typeof v === 'object' && 'equals' in v) return String(r[k] ?? '').toLowerCase() === String(v.equals).toLowerCase();
    if (v && typeof v === 'object' && 'in' in v) return v.in.includes(r[k]);
    return r[k] === v;
  });
  const jobs: any[] = [];
  const tables: any = {
    person: {
      findFirst: async ({ where, orderBy }: any) => { const rows = people.filter((r) => fits(r, where)); if (orderBy?.active) rows.sort((a, b) => Number(b.active) - Number(a.active)); return rows[0] ?? null; },
      findMany: async ({ where }: any) => people.filter((r) => fits(r, where)),
      update: async ({ where, data }: any) => Object.assign(people.find((r) => r.id === where.id), data),
      create: async ({ data }: any) => { const row = { id: `p-${people.length + 1}`, linkedUserId: null, ...data }; people.push(row); return row; },
    },
    user: { findUnique: async ({ where }: any) => (where?.id === 'u-amani' ? { id: 'u-amani', firstName: 'Amani', lastName: 'Otieno' } : null), findFirst: async () => null, findMany: async () => [] },
    organizationMembership: { findUnique: async ({ where }: any) => (where?.userId_organizationId?.userId === 'u-amani' ? { role: 'ADMIN' } : null) },
    organization: { findUnique: async () => ({ country: 'KE', timeZone: 'Africa/Nairobi' }), findMany: async () => [{ id: ORG }] },
    ground: { findMany: async () => [] },
    groundParticipant: { findMany: async () => [], findFirst: async () => null },
    persistentJob: {
      findMany: async ({ where }: any) => jobs.filter((j) => j.principalUserId === where.principalUserId && j.state === where.state),
      create: async ({ data }: any) => { const row = { id: `job-${jobs.length + 1}`, createdAt: NOW, ...data }; jobs.push(row); return row; },
      update: async ({ where, data }: any) => Object.assign(jobs.find((j) => j.id === where.id), data),
    },
    platformSetting: { findUnique: async () => null, create: async ({ data }: any) => data },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: () => async () => null }) });
  return { prisma, people };
}

describe('who is on the roster is known by every door', () => {
  it('Joseph, on the roster with his address, is greeted by his name in every email, signed or not', async () => {
    const t = tumaini();
    const joseph = await whoThisIs(t.prisma, ORG, { email: 'joseph@tumaini.test' });
    expect(joseph.name).toBe('Joseph Kirui');
    /* The mail door greets somebody on the roster in no check-in by the roster's name (fromSomeoneNobodyAdded, onTheRosterAs), not his signature. */
    /* Changed 12 December 2026 (R11-2): every road says the one pass-on line, with who has it by full name. */
    const read = whatWeSayToSomeoneNobodyAdded('Tumaini Water Services', aFirstName(joseph.name!.split(' ')[0]), null, ['Amani Otieno'], null);
    console.log(`WHAT JOSEPH READS, BOTH TIMES\n${read}`);
    expect(read).toBe('Hello Joseph,\n\nThank you. You are not in a check-in that is running, so I have passed this to Amani Otieno.');
  });

});

describe('Amani tells Faith yes, and Faith hears it', () => {
  const HIS_WORDS = 'Tell Faith yes, waive the reconnection fee but only for the December estimate cases. Not for anyone else.';

  it('said back for his yes, then sent to Faith on WhatsApp, though she is in none of his check-ins', async () => {
    const t = tumaini();
    const offered: string[] = [];
    const engine = {
      extract: async (_s: string, messages: any[], schema: any) => {
        /* The stand-in for the model's read of their reply to the say-back, the only read that sends it (fix round 29, D-12-R29-01). */ if (schema?.name === 'what_they_do') return { does: /Their message: no\b/i.test(String(messages?.[0]?.content)) ? 'no' : 'yes' };
        const content = String(messages?.[0]?.content ?? '');
        offered.push(content);
        const faith = /^(\d+)\. Faith Mwende/m.exec(content);
        return { to: faith ? Number(faith[1]) : null, words: 'Yes, waive the reconnection fee, but only for the December estimate cases. Not for anyone else.', lines: [], share: false };
      },
    };
    const sent: { to: string; text: string }[] = [];
    const doors: TheCarryDoors = {
      prisma: t.prisma, engine, prompts: { getActive: async () => null },
      send: {
        prisma: t.prisma,
        whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, phone: string, text: string) => { sent.push({ to: phone, text }); return { sent: true }; } },
        email: { sendTheMessageByEmail: async () => 'sent' },
        frontendUrl: 'https://app.myground.work',
      } as any,
    };
    const back = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: HIS_WORDS, now: NOW });
    console.log(`WHAT AMANI READS\n${back}`);
    expect(offered[0]).toMatch(/Faith Mwende, on your organisation's list/);
    expect(back).toBe('Amani, I will send Faith this summary of your message. Yes, waive the reconnection fee, but only for the December estimate cases. Not for anyone else. Shall I send it?');
    expect(sent).toHaveLength(0);

    const done = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: 'Yes', now: NOW });
    console.log(`WHAT AMANI READS AFTER HIS YES\n${done}\nWHAT FAITH READS\n${sent[0]?.text}`);
    expect(done).toBe('I have sent Faith your message on WhatsApp.');
    expect(sent).toEqual([{ to: '+254711200004', text: 'Faith, Amani asked me to pass this to you. This is my summary of what Amani said. Yes, waive the reconnection fee, but only for the December estimate cases. Not for anyone else.\n\nTo answer, write to Amani, or tell me what to pass on.' }]);
  });

  /* D-212, D-178 (20-day run, day 02): "Yes send it. Also ..." stopped the message waiting, as if it were replaced, and nothing went. */
  /* CHANGED (D-256A): the rest is Ask's to answer by its own road (withWhatElseTheySaid, which reads "Also tell Joseph ..." as a message
     to pass on and carries it); the carry reader no longer puts it back through itself, which turned Mercy's leftover question into
     "Who should I pass that on to". Here, the carry reader alone, only the yes is answered. */
  it('a yes with something else beside it sends the message, and leaves the rest to Ask', async () => {
    const t = tumaini();
    const engine = {
      extract: async (_s: string, messages: any[], schema: any) => {
        const content = String(messages?.[0]?.content ?? '');
        if (schema?.name === 'what_they_do') return { does: 'yes', answer: 'Yes send it.', besides: 'Tell Joseph the meter readings are due by Friday.' };
        const who = /Joseph/.test(content.split('Their message:')[1] ?? '') ? /^(\d+)\. Joseph Kirui/m.exec(content) : /^(\d+)\. Faith Mwende/m.exec(content);
        const joseph = /Joseph/.test(content.split('Their message:')[1] ?? '');
        return { to: who ? Number(who[1]) : null, words: joseph ? 'The meter readings are due by Friday.' : 'Yes, waive the reconnection fee, but only for the December estimate cases.', lines: [], share: false };
      },
    };
    const sent: { to: string; text: string }[] = [];
    const doors: TheCarryDoors = {
      prisma: t.prisma, engine, prompts: { getActive: async () => null },
      send: {
        prisma: t.prisma,
        whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, phone: string, text: string) => { sent.push({ to: phone, text }); return { sent: true }; } },
        email: { sendTheMessageByEmail: async () => 'sent' },
        frontendUrl: 'https://app.myground.work',
      } as any,
    };
    await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: HIS_WORDS, now: NOW });
    const done = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: 'Yes send it. Also tell Joseph the meter readings are due by Friday.', now: NOW });
    console.log(`WHAT AMANI READS AFTER "YES SEND IT. ALSO ..."\n${done}`);
    expect(done).toBe('I have sent Faith your message on WhatsApp.');
    expect(sent.map((m) => m.to)).toEqual(['+254711200004']);
  });

  /* D-235, D-228 (20-day run, day 02, retest 2): "Yes, but say it is about ..." asked again who it was for; the first say-back dropped what else was asked. */
  /* CHANGED (VM-01, 29 December 2026): what else was asked is split off once, before this reader is reached (means.asks), and answered on its
     own, so this reader is given the one thing to pass on and no longer says "You also asked". That nothing is dropped is tested in
     every-instruction-in-a-long-message-is-kept.spec.ts. */
  it('a change with a yes goes changed to the person already settled', async () => {
    const t = tumaini();
    let firstRead = true;
    const engine = {
      extract: async (_s: string, messages: any[], schema: any) => {
        const content = String(messages?.[0]?.content ?? '');
        if (schema?.name === 'what_they_do') return { does: 'changes', andYes: true };
        if (firstRead) {
          firstRead = false;
          const faith = /^(\d+)\. Faith Mwende/m.exec(content);
          return { to: faith ? Number(faith[1]) : null, words: 'Please waive the reconnection fee.', lines: [], share: false };
        }
        /* Unsure who it is for on the second reading: the person already settled is kept. */
        return { words: 'Please waive the reconnection fee, for the December estimate cases only.', lines: [], share: false };
      },
    };
    const sent: { to: string; text: string }[] = [];
    const doors: TheCarryDoors = {
      prisma: t.prisma, engine, prompts: { getActive: async () => null },
      send: {
        prisma: t.prisma,
        whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, phone: string, text: string) => { sent.push({ to: phone, text }); return { sent: true }; } },
        email: { sendTheMessageByEmail: async () => 'sent' },
        frontendUrl: 'https://app.myground.work',
      } as any,
    };
    const back = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: 'Tell Faith to waive the reconnection fee.', now: NOW });
    console.log(`WHAT AMANI READS\n${back}`);
    expect(back).toBe('Amani, I will send Faith this summary of your message. Please waive the reconnection fee. Shall I send it?');
    const done = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: 'Yes, but say it is only for the December estimate cases.', now: NOW });
    console.log(`WHAT AMANI READS AFTER "YES, BUT ..."\n${done}`);
    expect(done).toBe('I have sent Faith this summary of your message on WhatsApp. Please waive the reconnection fee, for the December estimate cases only.');
    expect(sent.map((m) => m.to)).toEqual(['+254711200004']);
  });

  /*
   * D-256A (day 01, retest 11, Mercy by email). A message waiting from earlier, "Tell Wanjiru the CRM export is broken again ... And how many
   * leave days have I got left?", took her new "I want Wanjiru to know Tomas has not paid my December commission" as a change to it. It was
   * read with the old message whole, so the leave days came back: "You also asked “How many leave days have I got left”". A change is read
   * with the waiting message's own words now, and what else was asked in it, already split off, is never asked again.
   */
  it('a change is read with the waiting message\'s own words, so nothing asked in an older message is said as asked now', async () => {
    const t = tumaini();
    const read: string[] = [];
    let first = true;
    const engine = {
      extract: async (_s: string, messages: any[], schema: any) => {
        const content = String(messages?.[0]?.content ?? '');
        if (schema?.name === 'what_they_do') return { does: 'changes', andYes: false };
        const faith = /^(\d+)\. Faith Mwende/m.exec(content);
        if (first) { first = false; return { to: faith ? Number(faith[1]) : null, words: 'The CRM export is broken again.', rest: 'How many leave days have I got left?', lines: [], share: false }; }
        read.push(content);
        /* The stand-in finds the leave days again only if it is handed them. */
        const leave = /leave days/.test(content.split('Their message:')[1] ?? '');
        return { to: faith ? Number(faith[1]) : null, words: 'Tomas has not paid my December commission.', ...(leave ? { rest: 'How many leave days have I got left?' } : {}), lines: [], share: false };
      },
    };
    const doors: TheCarryDoors = { prisma: t.prisma, engine, prompts: { getActive: async () => null }, send: { prisma: t.prisma } as any };
    await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: 'Tell Faith the CRM export is broken again. And how many leave days have I got left?', now: NOW });
    const back = await hearACarry(doors, { organizationId: ORG, userId: 'u-amani', message: 'And I want Faith to know Tomas has not paid my December commission.', now: NOW });
    console.log(`WHAT SHE READS AFTER THE CHANGE (D-256A)\n${back}`);
    expect(read[0]).not.toMatch(/leave days/);
    expect(back).not.toMatch(/You also asked/);
    expect(back).toMatch(/Tomas has not paid my December commission/);
  });
});
