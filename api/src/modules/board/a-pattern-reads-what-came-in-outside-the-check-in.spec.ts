import { readThePatternsInAnOfficesItems, THE_OFFICES_PATTERNS_PROMPT, thePatternsKeptOn } from './the-patterns-in-an-offices-items';
import { OFFICE_ITEM } from './the-collections-record';
import { SAY_EACH_FACT_AS_THE_RECORD_DOES } from '../account/the-facts-said';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * THE PATTERNS ACROSS A CHECK-IN'S ITEMS READ WHAT ITS PEOPLE SENT WHILE NO CHECK-IN WAS RUNNING (channels month, run 12, R12-18).
 *
 * Juma told Amani on WhatsApp that the estate gate was locked in Bamburi, then again in Mtwapa, then a third time, before he was in the
 * Monday check-in. In the check-in he wrote "Gate problem same, estate office not answering." The patterns were read from the check-in's
 * record alone, so the gate was one line, and Amani's summaries never named it. The reader is now given those messages too (the one read
 * of them, whatYouSentThatNoCheckInHeld), and keeps the pattern on the items that show it, which Ask reads.
 */
describe('the patterns across a check-in\'s items', () => {
  /* Changed 24 December 2026 (one-source plan, step 4, part 2): the pattern says Juma as a pointer to the account, and no day or figure in its
     own words, so the stand-in writes it in parts. Changed again the same day: a title and a says are sentences, each its facts and its words. */
  const GATE = {
    kind: 'One sender',
    title: [{ about: [], says: 'The Mtwapa estate office keeps the gate locked on reading days.' }],
    says: [{ about: [{ fact: 'person', ref: 'pa-juma' }], says: 'found the gate locked in Bamburi and twice in Mtwapa, and lost hours to half a day each time.' }],
    items: ['w-mtwapa', 'w-kisauni'],
  };

  const AMANI = { id: 'u-amani', firstName: 'Amani', lastName: 'Otieno', email: 'amani@tumaini.test' };

  /** `runBy`: who runs the check-in. Juma's messages went to Amani, Tumaini's admin, so only a check-in Amani runs reads them (D-033). */
  function aWorld(runBy = AMANI.id) {
    const items: any[] = [
      { id: 'w-mtwapa', groundId: 'g-monday', kind: OFFICE_ITEM, name: 'Mtwapa meter routes', stage: 'In progress', dueAt: null, fields: {}, ownerParticipantId: 'pa-juma', sourceEntryId: null, createdAt: new Date('2027-02-01T08:00:00Z') },
      { id: 'w-kisauni', groundId: 'g-monday', kind: OFFICE_ITEM, name: 'Kisauni meter routes', stage: 'Planned', dueAt: null, fields: {}, ownerParticipantId: 'pa-juma', sourceEntryId: null, createdAt: new Date('2027-02-01T08:00:00Z') },
    ];
    const asked: string[] = [];
    const prisma: any = {
      workItem: { findMany: jest.fn(async () => items), update: jest.fn(async ({ where, data }: any) => { Object.assign(items.find((i) => i.id === where.id), data); }) },
      /* Changed 24 December 2026 (part 2): the writer reads the check-in's account, so the check-in is one row, as the database gives it. */
      ground: { findUnique: jest.fn(async () => ({ id: 'g-monday', organizationId: 'org-t', initiatorId: runBy, peersVisibleToEachOther: true, participants: [{ id: 'pa-juma', userId: 'u-juma', nameGiven: null, partyType: 'PARTICIPANT', createdAt: new Date('2027-02-01T06:00:00Z'), leftAt: null, user: { firstName: 'Juma' } }] })) },
      recordEntry: { findMany: jest.fn(async () => [{ id: 'e1', text: 'Last week Mtwapa 6 routes done. This week Kisauni. Gate problem same, estate office not answering.', type: 'PROGRESS', participantId: 'pa-juma', aboutParticipantId: null, standing: null, checkInId: null, createdAt: new Date('2027-02-08T10:00:00Z') }]) },
      person: { findFirst: jest.fn(async ({ where }: any) => (where.linkedUserId === 'u-juma' || where.id === 'per-juma' ? { id: 'per-juma', email: null, phone: '+254711200003' } : null)), findMany: jest.fn(async () => []) },
      organization: { findUnique: jest.fn(async () => ({ name: 'Tumaini Water Services', timezone: 'Africa/Nairobi' })) },
      user: { findUnique: jest.fn(async ({ where }: any) => (where.id === AMANI.id ? AMANI : { id: where.id, email: 'kevin@tumaini.test' })), findMany: jest.fn(async ({ where }: any = {}) => (where?.role === 'ADMIN' ? [AMANI] : [])) },
      organizationMembership: { findMany: jest.fn(async () => []) },
      inboundForward: { findMany: jest.fn(async () => [
        { toAddress: 'whatsapp', subject: null, body: 'The gate at Mtwapa estate was locked again today. That is the third time this month.', attachments: [], receivedAt: new Date('2027-01-28T12:20:00Z'), groundId: null },
        { toAddress: 'whatsapp', subject: null, body: 'Started Mtwapa today. Estate gate was locked again like in Bamburi. Lost 2 hours waiting.', attachments: [], receivedAt: new Date('2027-01-20T06:40:00Z'), groundId: null },
      ]) },
    };
    const anthropic = aModelWhoseCheckFindsNothing({ extract: jest.fn(async (system: string, messages: any[]) => { asked.push(String(messages[0].content)); return system === THE_OFFICES_PATTERNS_PROMPT ? { patterns: [GATE] } : null; }) });
    return { prisma, anthropic, items, asked };
  }

  it('reads the messages Juma sent while no check-in was running, and keeps the gate on the items that show it', async () => {
    const w = aWorld();
    expect(await readThePatternsInAnOfficesItems({ prisma: w.prisma, anthropic: w.anthropic as any }, 'g-monday')).toBe(1);
    expect(w.asked[0]).toContain('What Juma sent while no check-in was running');
    expect(w.asked[0]).toContain('Estate gate was locked again like in Bamburi. Lost 2 hours waiting.');
    expect(w.asked[0]).toContain('That is the third time this month.');
    expect(thePatternsKeptOn(w.items[0].fields, 'as kept').map((p) => [p.title, p.says])).toEqual([[GATE.title, GATE.says]]);
  });

  it('does not read them for a check-in run by somebody they were not passed to (D-033)', async () => {
    const w = aWorld('u-kevin');
    await readThePatternsInAnOfficesItems({ prisma: w.prisma, anthropic: w.anthropic as any }, 'g-monday');
    expect(w.asked[0]).not.toContain('What Juma sent while no check-in was running');
    expect(w.asked[0]).not.toContain('Lost 2 hours waiting.');
  });

  /* Recording 13, F2.8: Tunde's "Done." put the packaging machinery IDEC at Done while the patterns were being read, and the writer wrote back the
     fields it had read before, so the item's stages said it was still waiting and the report for 4 to 7 January read it so. */
  it('keeps the pattern over the item as it is now, so a stage put on it while the model read is never taken off', async () => {
    const w = aWorld();
    /* As the database gives them: each read a copy of the row as it was then. */
    w.prisma.workItem.findMany = jest.fn(async () => w.items.map((i) => ({ ...i })));
    w.prisma.workItem.findUnique = jest.fn(async ({ where }: any) => ({ fields: w.items.find((i) => i.id === where.id).fields }));
    const asks = w.anthropic.extract;
    (w.anthropic as any).extract = jest.fn(async (...a: any[]) => {
      /* While the model reads, the record writer puts Mtwapa at Done. */
      const m = w.items[0];
      m.fields = { ...m.fields, _stages: [{ stage: 'Done', on: '2027-02-08T10:00:00Z', by: 'check-in' }] };
      m.stage = 'Done';
      return (asks as any)(...a);
    });
    await readThePatternsInAnOfficesItems({ prisma: w.prisma, anthropic: w.anthropic as any }, 'g-monday');
    expect(thePatternsKeptOn(w.items[0].fields, 'as kept').map((p) => p.title)).toEqual([GATE.title]);
    expect(w.items[0].fields._stages).toEqual([{ stage: 'Done', on: '2027-02-08T10:00:00Z', by: 'check-in' }]);
  });

  it('is told a pattern can run across departments, and to say what it cost', () => {
    expect(THE_OFFICES_PATTERNS_PROMPT).toMatch(/shows up in another .* is one pattern when what was said ties them together/);
    expect(THE_OFFICES_PATTERNS_PROMPT).toMatch(/what it cost or held up, as people said it/);
  });

  /*
   * THE SEVENTH RECORDING OF THE 21 DECEMBER DEMO RUN, F5.E6. The pattern kept on Tunde's three requests said he "attached the ministry's letter
   * showing approval on 10 January"; the file filed on the item was the ministry's 14 October acknowledgement. It said the packaging request
   * "finished on 7 January", the day his words were read. And it named the boiler parts, which has no reply day, under "waiting past reply
   * dates", so Ask told Hajiya Fatima all three were past their reply dates. The writer now reads what is filed on each item with what it
   * shows, where each stands in the one wording every reader uses with no day, and that a title holds for every item it names.
   * Changed 24 December 2026 (one-source plan, step 4, part 2): all of it now comes from the account, as JSON, each fact by its id.
   */
  it('reads what is filed on each item with what it shows, and where each stands with no day', async () => {
    const w = aWorld();
    w.items[0].fields = { _stages: [{ stage: 'Waiting on someone else', on: '2027-01-05T08:00:00Z', by: 'check-in' }, { stage: 'Done', on: '2027-01-07T08:00:00Z', by: 'check-in' }] };
    w.items[0].stage = 'Done';
    w.items[1].stage = 'Logged';
    const filed = (id: string, participantId: string, called: string, shows: string) => ({ id: `f-${id}`, groundId: 'g-monday', workItemId: 'w-mtwapa', documentId: id, participantId, readAs: called, countsAs: null, countsAsProof: false, shows, createdAt: new Date('2027-01-06T08:00:00Z'), document: { fileName: `${id}.pdf`, holds: { called } } });
    w.prisma.itemEvidence = { findMany: jest.fn(async ({ where }: any = {}) => [
      filed('d-ack', 'pa-juma', 'acknowledgement letter', 'It is the ministry\'s acknowledgement dated 14 October 2026, with a reply due by 30 November 2026.'),
      filed('d-other', 'pa-other', 'letter somebody else filed', 'Something only its sender reads.'),
    ].filter((f) => !where?.workItemId?.in || where.workItemId.in.includes(f.workItemId))) };
    await readThePatternsInAnOfficesItems({ prisma: w.prisma, anthropic: w.anthropic as any }, 'g-monday');
    const given = w.asked[0];
    const items = JSON.parse(given.split('\n').find((l) => l.startsWith('{"items"'))!).items;
    const mtwapa = items.find((i: any) => i.id === 'w-mtwapa');
    expect(mtwapa).toMatchObject({ name: 'Mtwapa meter routes', owner: '[pa-juma] Juma', stands: expect.stringMatching(/^done, as \w+ said/) });
    expect(mtwapa.stoodBefore.join(' ')).toContain('waiting on somebody else');
    expect(mtwapa.files).toEqual([
      expect.objectContaining({ name: 'the acknowledgement letter', shows: 'It is the ministry\'s acknowledgement dated 14 October 2026, with a reply due by 30 November 2026.' }),
      expect.objectContaining({ name: 'the letter somebody else filed' }),
    ]);
    expect(items.find((i: any) => i.id === 'w-kisauni')).toMatchObject({ stands: expect.stringContaining('written down, and nobody has said since that it has moved'), files: [] });
    expect(given).not.toContain('Something only its sender reads.');
    expect(given).not.toMatch(/2027-01-07|Logged|not started|no work/);
  });

  /* Changed 24 December 2026 (part 2): what a file shows is in the account beside its name, so the prompt's own rule about it is gone, and
     each fact is said only as a pointer. */
  it('is told to say each fact as a pointer, and a title holds for every item it names', () => {
    expect(THE_OFFICES_PATTERNS_PROMPT).not.toMatch(/say what the file shows, and that the rest is what they said/);
    expect(THE_OFFICES_PATTERNS_PROMPT).toContain(SAY_EACH_FACT_AS_THE_RECORD_DOES);
    expect(THE_OFFICES_PATTERNS_PROMPT).not.toContain('a reply day passed on two applications while the third has no reply day');
    expect(THE_OFFICES_PATTERNS_PROMPT).toMatch(/It is true of every item the pattern names/);
    expect(THE_OFFICES_PATTERNS_PROMPT.match(/^- says:/gm)).toHaveLength(1);
  });
});
