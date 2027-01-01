import { AssistantService } from './assistant.service';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';
import { WhatIsTrueService } from './what-is-true.service';
import { theVerdictMadeSafe, theCorrectionAsked, CORRECTION_PROMPT, CORRECTION_SCHEMA, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';

/**
 * A CORRECTION THAT HOLDS CLOSES EVERYTHING IT SETTLES (Halden round 3, group 8; "errors get fixed in the conversation", point 3; "once
 * fixed stays fixed").
 *
 * A backed correction could close one promise, one line or one wait: the one the check named. Zainab told Ask "That's not right. I sent
 * the MITI RSVP on 8 September, and the SON documents went to Tunde on the 9th." Both promises were hers, Ebele had been waiting on her for
 * the SON documents, and the MITI invitation sat on the Federal board as waiting. One of the four changed; the rest were said again on the
 * next page. Every one the correction settles is now written, and only ids the check was handed.
 */
const ORG = 'org-halden';

const RECORD: WhatTheRecordHolds = {
  firstName: 'Zainab',
  promises: [
    { id: 'c-miti', table: 'commitment', text: 'Reply to the MITI invitation', status: 'UNKNOWN', checkIn: 'Federal desk', madeOn: 'Friday 4 September' },
    { id: 'c-son', table: 'commitment', text: 'Send the SON documents to Tunde', status: 'UNKNOWN', checkIn: 'Federal desk', madeOn: 'Friday 4 September' },
  ],
  lines: [{ id: 'e-late', text: 'The MITI reply is late.', checkIn: 'Federal desk', on: 'Friday 4 September', proof: false }],
  numbers: [],
  waits: [{ id: 'w-son', onYou: true, what: 'the SON documents', checkIn: 'Federal desk', since: 'Friday 4 September', endedOn: null }],
  items: [{ id: 'wi-miti', name: 'MITI invitation', stage: 'Waiting on someone else', stages: ['Logged', 'In progress', 'Waiting on someone else', 'Done'], checkIn: 'Federal desk' }],
  facts: [
    { id: 'c1#d1', says: 'Zainab and Chinedu differ on whether the MITI reply was sent.', who: 'You', on: 'Thursday 10 September' },
    { id: 'c1#d2', says: 'The SON documents have not reached Tunde.', who: 'You', on: 'Thursday 10 September' },
  ],
  documents: [],
};

const EVERYTHING = {
  verdict: 'backed',
  found: 'You are right. The record shows you sent the MITI RSVP on 8 September and the SON documents to Tunde on 9 September, so I have marked both done.',
  promises: [{ id: 'c-miti', is: 'DONE' }, { id: 'c-son', is: 'DONE' }, { id: 'c-somebody-elses', is: 'DONE' }],
  linesOff: ['e-late', 'e-not-hers'],
  waitsOver: ['w-son', 'w-not-hers'],
  items: [{ id: 'wi-miti', stage: 'Done' }, { id: 'wi-miti', stage: 'Done' }, { id: 'wi-not-hers', stage: 'Done' }, { id: 'wi-miti', stage: 'Paid' }],
  /* Changed 22 December 2026 (fix plan 23, CC1: D-03-R23-02): each line names the kind its new words are, never the kind of the line it replaces. */
  lines: [
    { id: 'c1#d1', nowSays: 'Zainab sent the MITI RSVP on 8 September.', kind: 'PROGRESS' },
    { id: 'c1#d2', nowSays: 'The SON documents reached Tunde on 9 September.', kind: 'PROGRESS' },
  ],
};

describe('what the check names, made safe', () => {
  it('names every promise, line, item and disagreement it settles, and only those it was handed', () => {
    const checked = theVerdictMadeSafe(EVERYTHING, RECORD)!;
    expect(checked.promises).toEqual([{ id: 'c-miti', nowIs: 'DONE' }, { id: 'c-son', nowIs: 'DONE' }]);
    expect(checked.linesOff).toEqual(['e-late']);
    /* Changed 21 December (fix plan 15, U2): a wait is not ended by the check naming it; the correction is read as a line by the one reading of waits. */
    expect((checked as any).waitsOver).toBeUndefined();
    /* Only at one of the item's own stages, once. */
    expect(checked.items).toEqual([{ id: 'wi-miti', stage: 'Done' }]);
    expect(checked.lines).toEqual(EVERYTHING.lines);
  });

  it('nothing is settled unless the correction holds; a line is still kept as unproven', () => {
    const asked = theVerdictMadeSafe({ ...EVERYTHING, verdict: 'needs_proof', found: 'Could you add the screenshot of the reply?' }, RECORD)!;
    expect([asked.promises, asked.linesOff, asked.items]).toEqual([[], [], []]);
    expect(asked.lines).toHaveLength(2);
  });

  it('the check is asked for everything it settles, never only the first, and is shown each item with its stages in plain words', () => {
    expect(CORRECTION_PROMPT).toContain('name everything the correction settles');
    expect(CORRECTION_PROMPT).toContain('never only the first');
    expect(Object.keys(CORRECTION_SCHEMA.input_schema.properties)).toEqual(expect.arrayContaining(['promises', 'linesOff', 'items', 'lines']));
    expect(Object.keys(CORRECTION_SCHEMA.input_schema.properties)).not.toContain('waitsOver');
    /* Changed in retest 22 (D-08-R22-01): an item is named in quotation marks, with its kind and keeper where known, so "Thursday" reads as a name. */
    expect(theCorrectionAsked('That is not right.', RECORD)).toContain('- wi-miti: "MITI invitation", in Federal desk, now at Waiting on someone else. Its stages are Logged, In progress, Waiting on someone else, Done.');
  });

  it('a correction changes only what it is about: a plan that rested on what was corrected stays (fix round 30, DB: D-02-R30-05)', () => {
    /* Wairimu corrected "he never came"; her plan "If he doesn't show by 2 Hamid calls Powerline's on-call man, Achieng already okayed that" was taken off too. */
    const asked = theCorrectionAsked('He did come, the electrician was here at 1.', RECORD);
    expect(asked).toContain('A correction changes only what their words are about.');
    expect(asked).toContain('Every other line stays as it is, even one that rested on what they corrected');
    expect(asked).not.toContain('with every line of theirs that only rests on what they took back');
    expect(CORRECTION_PROMPT).toContain('each line of theirs they take back or say is not true (its id, and no other line)');
    expect((CORRECTION_SCHEMA.input_schema.properties as any).linesOff.description).toContain('Never a line that only rested on what they corrected.');
  });
});

describe('Zainab, in Ask: everything the correction settles is written', () => {
  function anAsk(verdict: any) {
    const writes: any[] = [];
    const prisma: any = {
      person: { findFirst: jest.fn(async () => ({ externalId: null, linkedUserId: 'u-zainab', email: 'zainab@halden.test' })) },
      user: { findUnique: jest.fn(async () => ({ firstName: 'Zainab' })), findFirst: jest.fn(async () => ({ id: 'u-zainab' })) },
      organizationMembership: { findFirst: jest.fn(async () => ({ userId: 'u-zainab' })) },
      groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-zainab', groundId: 'g-fed', ground: { id: 'g-fed', label: 'Federal desk', organizationId: ORG, kindOfWork: "an office's open items", workStages: null, initiatorId: 'u-ebele' } }]), findFirst: jest.fn(async () => null) },
      groundCommitment: {
        findMany: jest.fn(async ({ where }: any) => (where?.id ? [{ id: 'c-miti' }, { id: 'c-son' }] : [
          { id: 'c-miti', groundId: 'g-fed', participantId: 'p-zainab', text: 'Reply to the MITI invitation', whenSaid: 'this week', status: 'UNKNOWN', createdAt: new Date('2026-09-04T08:00:00Z') },
          { id: 'c-son', groundId: 'g-fed', participantId: 'p-zainab', text: 'Send the SON documents to Tunde', whenSaid: 'this week', status: 'UNKNOWN', createdAt: new Date('2026-09-04T08:01:00Z') },
        ])),
        update: jest.fn(async (a: any) => { writes.push(['promise', a.where.id, a.data.status]); return a; }),
      },
      groundDependency: {
        findMany: jest.fn(async () => [{ id: 'w-son', what: 'the SON documents', fromParticipantId: 'p-ebele', onParticipantId: 'p-zainab', createdAt: new Date('2026-09-04T08:00:00Z'), groundId: 'g-fed' }]),
        update: jest.fn(async (a: any) => { writes.push(['wait', a.where.id, a.data.status]); return a; }),
      },
      workItem: {
        findMany: jest.fn(async () => [{ id: 'wi-miti', kind: 'office item', name: 'MITI invitation', stage: 'Waiting on someone else' }]),
        findUnique: jest.fn(async () => ({ fields: {}, stage: 'Waiting on someone else' })),
        update: jest.fn(async (a: any) => { writes.push(['item', a.where.id, a.data.stage, a.data.fields?._stages?.at(-1)?.stage]); return a; }),
      },
      personObjective: { findMany: jest.fn(async () => []), update: jest.fn() },
      recordEntry: { findMany: jest.fn(async () => [{ id: 'e-late', text: 'The MITI reply is late.', createdAt: new Date('2026-09-04T08:00:00Z'), anchoredDocumentId: null, participant: { groundId: 'g-fed' } }]), /* Changed in fix round 27 (AD): a line comes off only while it still stands, so the write is an updateMany that says how many it took off. */
        update: jest.fn(async (a: any) => a), updateMany: jest.fn(async (a: any) => { if (!a.where?.id || !a.data?.disputedAt) return { count: 0 }; writes.push(['line off', a.where.id]); return { count: 1 }; }) },
      groundObjective: { findMany: jest.fn(async () => []) },
      conversationTurn: { findMany: jest.fn(async () => []) },
      checkIn: { findMany: jest.fn(async () => []) },
      assistantProposal: { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => ({ id: 'pr', ...data })) },
      assistantTurn: { count: jest.fn(async () => 0), createMany: jest.fn(async () => ({ count: 2 })) },
      knowledgeCard: { findMany: jest.fn(async () => []) },
      subject: { findMany: jest.fn(async () => []) },
      organization: { findUnique: jest.fn(async () => ({ name: 'Halden', release1SalesBoardOn: false })) },
    };
    let asked = '';
    const engine: any = theOneReadingAsTheOldFakeMeantIt({
      extract: jest.fn(async (_system: string, messages: any[], tool: any) => {
        if (tool?.name === 'what_they_mean') return { kind: 'correction', lane: 'none', about: 'the MITI invitation', parts: 1 };
        if (tool?.name === 'the_correction_checked') { asked = String(messages[0]?.content ?? ''); return verdict; }
        return null;
      }),
      respond: jest.fn(async () => { throw new Error('model off'); }),
    });
    const service = new AssistantService(
      prisma, engine, { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) } as any,
      { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }), whoNeedsYouThisWeek: async () => ({ buckets: [] }) } as any,
      {} as any, { pendingFor: async () => [] } as any, {} as any,
      new WhatIsTrueService(prisma), {} as any, {} as any, {} as any,
    );
    const ask = async (q: string) => ((await service.respond(ORG, 'person-zainab', q)) as any).blocks.filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
    return { ask, writes, asked: () => asked };
  }

  it('both promises are marked done, the false line comes off and the MITI invitation is done, and Zainab reads what changed', async () => {
    const { ask, writes, asked } = anAsk(EVERYTHING);
    const said = await ask("That's not right. I sent the MITI RSVP on 8 September, and the SON documents went to Tunde on the 9th.");
    /* Changed 22 December (BB4, D-02-R22-01): she reads the reply written after the writes, from what each wrote (here as the product says it
       when the model is not reached), never the check's own words, which were written before anything was. */
    expect(said).toBe('Your promise "Reply to the MITI invitation" in Federal desk is now marked done. Your promise "Send the SON documents to Tunde" in Federal desk is now marked done. Your line "The MITI reply is late." in Federal desk is taken out. "MITI invitation" in Federal desk is now at Done. Some of what you said is about something I cannot find in what you have told me, so I have not changed it.');
    expect(asked()).toContain('- wi-miti: the office item "MITI invitation", in Federal desk, now at Waiting on someone else.');
    expect(writes).toEqual(expect.arrayContaining([
      ['promise', 'c-miti', 'DONE'],
      ['promise', 'c-son', 'DONE'],
      ['line off', 'e-late'],
      ['item', 'wi-miti', 'Done', 'Done'],
    ]));
    /* Changed 21 December (fix plan 15, U2): the check no longer ends a wait itself. A backed correction is handed to the one wait reading as
       a witness (closeTheWaitsACorrectionEnds), which ends a wait only where the line shows it done, as every other line does. */
    expect(writes.filter((w) => w[0] === 'wait')).toEqual([]);
    /* Nothing it was not handed. */
    expect(JSON.stringify(writes)).not.toMatch(/somebody-elses|not-hers/);
  });

  it('a correction that does not hold changes nothing anybody reads', async () => {
    const { ask, writes } = anAsk({ ...EVERYTHING, verdict: 'needs_proof', found: 'Nothing on your record shows the RSVP yet. Could you add the screenshot of the desk officer’s reply?' });
    expect(await ask("That's not right. I sent the MITI RSVP on 8 September.")).toBe('Nobody has sent me anything that shows it yet, so I have not changed anything. Once you add what shows it, I can put it right.');
    expect(writes).toEqual([]);
  });
});
