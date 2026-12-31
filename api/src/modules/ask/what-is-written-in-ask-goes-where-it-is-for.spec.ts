import { AskService } from './ask.service';

/**
 * WHAT IS WRITTEN IN ASK ON THE WEB GOES WHERE IT IS FOR (31 December 2026, a release blocker). Halima is in four organisations. With Coast
 * Research open she wrote Kanem's news, and it was passed at once to Coast's lead, who read all of it. The readings are stood in; what is proved
 * is where the words go, that nothing is kept or told before she says, and that the check-in is done in the same conversation.
 */
const NEWS = 'Two letters came in today. The Ministry of Trade invited our Group President to a meeting on 21 January.';
const HALIMA = { userId: 'u-halima', email: 'halima@kanem.test', organizationId: 'coast' };
const LIAISON = { id: 'ci-1', groundId: 'g-liaison', label: 'Federal liaison test', status: 'NOT_STARTED', sessionNumber: 1 };

function aBed(reads: any[], reading: any = { is: 'answer', checkInId: null, stops: false }) {
  let pick: any = null;
  const kept: any[] = [];
  const prisma: any = {
    organizationMembership: {
      findMany: async () => [{ organizationId: 'coast', organization: { name: 'Coast Research' } }, { organizationId: 'kanem', organization: { name: 'Kanem Group test' } }],
      findUnique: async () => ({ role: 'MEMBER' }),
    },
    person: { findFirst: async ({ where }: any) => ({ id: `p-${where.organizationId}`, externalId: 'halima' }) },
    whatsAppOrganisationPick: { findUnique: async () => pick, upsert: async ({ create, update }: any) => { pick = { ...(pick ?? create), ...update, updatedAt: new Date() }; return pick; } },
    assistantTurn: { findMany: async () => [] },
  };
  const assistant: any = {
    respond: jest.fn(async (org: string) => ({ lane: 'x', composedBy: 'rules', blocks: [{ type: 'text', body: `Ask in ${org}` }] })),
    keepWhatAnotherDoorSaid: jest.fn(async (...a: any[]) => { kept.push(a); }),
  };
  const door: any = {
    whatIsOpenFor: async (org: string) => (org === 'kanem' ? [{ id: 'g-liaison', label: LIAISON.label }] : []),
    whatItMeans: jest.fn(async () => reads.shift() ?? null),
    acceptTheInvitationsWaiting: jest.fn(async () => 'u-halima'),
    openCheckInsFor: async (org: string) => (org === 'kanem' ? [LIAISON] : []),
    theirSessionsNow: async () => [],
    theCheckInsTheyRun: async () => [],
    whatAMessageIs: jest.fn(async () => reading),
    readAheadIn: jest.fn(async () => undefined),
    inTheirCheckInFromAsk: jest.fn(async (c: any, _u: string, words: string | null) => (words ? `heard in ${c.label}` : `opened ${c.label}`)),
  };
  const service = new AskService(prisma, assistant, {} as any, {} as any, undefined, door);
  const say = async (message: string, asker = HALIMA) => (await service.ask(asker, { message }) as any).blocks.map((b: any) => b.body).join('\n');
  return { say, assistant, door, kept, pick: () => pick };
}

describe('what is written in Ask on the web', () => {
  it('news that looks like it is for another organisation is asked about once; nothing is kept or told until she says, and then it goes into that check-in', async () => {
    const b = aBed([
      { means: 'switch_organisation', organisationId: 'kanem', checkInId: 'g-liaison', saysMore: true },
      { means: 'switch_organisation', organisationId: 'kanem', checkInId: null, namesIt: true },
    ]);
    expect(await b.say(NEWS)).toBe('This looks like it is for Kanem Group test. Shall I take it there? I have not kept it or told anybody yet.');
    expect(b.assistant.respond).not.toHaveBeenCalled();
    expect(b.door.acceptTheInvitationsWaiting).not.toHaveBeenCalled();
    expect(b.kept).toEqual([]);
    expect(await b.say('yes')).toBe('This is in Kanem Group test now, and so is what you write next here.\nheard in Federal liaison test');
    expect(b.door.inTheirCheckInFromAsk.mock.calls[0][2]).toBe(NEWS);
    expect(b.kept.every((k) => k[0] === 'kanem')).toBe(true);
    expect(b.assistant.respond).not.toHaveBeenCalled();
  });

  it('what she writes next stays there, and opening another organisation starts from that one', async () => {
    const b = aBed([{ means: 'switch_organisation', organisationId: 'kanem', checkInId: 'g-liaison', namesIt: true }, { means: 'the_check_in' }, { means: 'ask' }]);
    expect(await b.say('I want to do federal liaison test')).toContain('opened Federal liaison test');
    expect(await b.say('Maryam received both')).toBe('heard in Federal liaison test');
    expect(await b.say('Who is on leave?', { ...HALIMA, organizationId: 'savanna' }).catch(() => 'another place')).not.toContain('heard');
  });

  it('news in the right organisation goes into the check-in waiting there, its invitation accepted by writing', async () => {
    const b = aBed([{ means: 'the_check_in' }]);
    expect(await b.say(NEWS, { ...HALIMA, organizationId: 'kanem' })).toBe('heard in Federal liaison test');
    expect(b.door.acceptTheInvitationsWaiting).toHaveBeenCalledWith('kanem', { personId: 'p-kanem', userId: 'u-halima' });
  });

  it('news that could be for either is asked about, with the words held', async () => {
    const b = aBed([{ means: 'the_check_in', whichIsUnclear: true }]);
    expect(await b.say('It is done')).toMatch(/Which one is this message for/);
    expect(b.pick().heldMessage.said).toBe('It is done');
    expect(b.kept).toEqual([]);
  });

  it('a question is Ask\'s, with the reading already made', async () => {
    const b = aBed([{ means: 'ask' }], { is: 'question', checkInId: null, stops: false });
    expect(await b.say('Who is on leave?', { ...HALIMA, organizationId: 'kanem' })).toBe('Ask in kanem');
    expect(b.assistant.respond.mock.calls[0][5]).toMatchObject({ is: 'question' });
  });

  it('what it is is read ahead beside where it goes, as the person already on the list, and not for an answer to what was asked', async () => {
    const b = aBed([{ means: 'the_check_in', whichIsUnclear: true }, { means: 'the_check_in' }]);
    const inKanem = { ...HALIMA, organizationId: 'kanem' };
    await b.say('It is done', inKanem);
    expect(b.door.readAheadIn).toHaveBeenCalledWith('kanem', 'It is done', { channel: 'web', personId: 'p-kanem', userId: 'u-halima' });
    await b.say('Kanem', inKanem);
    expect(b.door.readAheadIn).toHaveBeenCalledTimes(1);
  });
});
