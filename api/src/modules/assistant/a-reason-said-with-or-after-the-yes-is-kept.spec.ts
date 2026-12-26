import { AssistantService } from './assistant.service';
import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';

/**
 * 20-DAY RUN, DAY 02, RETEST 8 (D-340M, after three rounds of prompt changes), AS KWABENA, ON WHATSAPP AND BY EMAIL. The messages are the
 * transcript's own.
 *
 * - On WhatsApp, "Yes that is right. Adwoa has the smallest share because she is still in her first year." kept the VAT returns targets with no
 *   reason on Adwoa Sarpong's.
 * - By email, "Yes, that is correct. Yaw carries more because the Volta Cement and Tema fees are his." kept the fee targets with no reason on
 *   Yaw Darko's.
 * - On WhatsApp, "Nana Ama has 2 because both refund clients are hers from last year.", sent right after the refund targets were kept, was
 *   answered "You have more than one check-in open. Which is this for? Reply with the number." and lost.
 *
 * The cause: the yes reader heard a plain yes and nothing "different", so the reason never reached the goal reader, which alone keeps reasons.
 * Now the whole answer is read by the goal reader that made the say-back, with what was said back, and a reason it finds is put on the targets
 * before the yes is acted on. A message right after targets were kept is read by the same reader first, on both doors.
 */
const VAT = 'Targets for D2W2 VAT returns: 15 client VAT returns filed with GRA by 31 March for the team. Yaw 6, Nana Ama 5, Adwoa 4.';
const VAT_YES = 'Yes that is right. Adwoa has the smallest share because she is still in her first year.';
const FEES = 'For D2W2 Engagement fees please set this target for the team: GHS 240,000 of tax fees collected by 26 March. Kojo GHS 90,000 and Yaw GHS 150,000, same date.';
const FEES_YES = 'Yes, that is correct. Yaw carries more because the Volta Cement and Tema fees are his.';
const REFUNDS_AFTER = 'Nana Ama has 2 because both refund clients are hers from last year.';

const PEOPLE = [
  { id: 'p-kwabena', partyType: 'INITIATOR', nameGiven: null, user: { id: 'u-kwabena', firstName: 'Kwabena', lastName: 'Boateng' } },
  { id: 'p-yaw', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-yaw', firstName: 'Yaw', lastName: 'Darko' } },
  { id: 'p-nana', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-nana', firstName: 'Nana Ama', lastName: 'Asante' } },
  { id: 'p-adwoa', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-adwoa', firstName: 'Adwoa', lastName: 'Sarpong' } },
  { id: 'p-kojo', partyType: 'PARTICIPANT', nameGiven: null, user: { id: 'u-kojo', firstName: 'Kojo', lastName: 'Antwi' } },
];
const VAT_ADDS = [
  { checkIn: 'D2W2 VAT returns', aim: 'Client VAT returns filed with GRA', target: 15, unit: 'client VAT returns', whose: 'The team', dueOn: '2027-03-31' },
  { checkIn: 'D2W2 VAT returns', aim: 'Client VAT returns filed with GRA', target: 6, unit: 'client VAT returns', whose: 'Yaw', dueOn: '2027-03-31' },
  { checkIn: 'D2W2 VAT returns', aim: 'Client VAT returns filed with GRA', target: 5, unit: 'client VAT returns', whose: 'Nana Ama', dueOn: '2027-03-31' },
  { checkIn: 'D2W2 VAT returns', aim: 'Client VAT returns filed with GRA', target: 4, unit: 'client VAT returns', whose: 'Adwoa', dueOn: '2027-03-31' },
];
const FEE_ADDS = [
  { checkIn: 'D2W2 VAT returns', aim: 'Tax fees collected', target: 240000, unit: 'GHS', whose: 'The team', dueOn: '2027-03-26' },
  { checkIn: 'D2W2 VAT returns', aim: 'Tax fees collected', target: 90000, unit: 'GHS', whose: 'Kojo', dueOn: '2027-03-26' },
  { checkIn: 'D2W2 VAT returns', aim: 'Tax fees collected', target: 150000, unit: 'GHS', whose: 'Yaw', dueOn: '2027-03-26' },
];

/** The goal reader, standing in for the model: what it keeps depends only on the words it is given, as the model's would. */
function theGoalReader(first: any[], reasons: { when: RegExp; whose: string; because: string }[]) {
  return (prompt: string) => {
    const heard = reasons.filter((r) => r.when.test(prompt.split('Then she said:').slice(1).join(' ')));
    return { changes: true, adds: first.map((a) => { const r = heard.find((h) => h.whose === a.whose); return r ? { ...a, because: r.because } : a; }) };
  };
}

function asKwabena(read: (prompt: string) => any, yes: { does: string; answer?: string; besides?: string }) {
  const proposals: any[] = [];
  const kept: any[] = [];
  const turns: any[] = [];
  const s: any = Object.create(AssistantService.prototype);
  s.logger = { warn: () => undefined, log: () => undefined, error: () => undefined };
  s.prompts = null;
  s.engine = {
    extract: jest.fn(async (prompt: string, history: any[], tool: any) => {
      const all = `${prompt}\n${(history ?? []).map((h: any) => h.content).join('\n')}`;
      if (tool.name === 'a_goal_change') return read(all);
      if (tool.name === 'what_they_do') return yes;
      return null;
    }),
  };
  s.board = { createObjective: jest.fn(async (groundId: string, userId: string, dto: any) => { kept.push({ groundId, userId, ...dto }); return { id: `o${kept.length}` }; }) };
  s.prisma = {
    person: { findFirst: jest.fn(async () => ({ externalId: 'x-kwabena', linkedUserId: 'u-kwabena', email: 'kwabena.boateng@mba-advisory.test' })) },
    assistantTurn: { findMany: jest.fn(async () => turns.slice().reverse()), create: jest.fn(async ({ data }: any) => { turns.push({ ...data, createdAt: new Date() }); return data; }) },
    ground: { findMany: jest.fn(async () => [{ id: 'g-vat', label: 'D2W2 VAT returns', objectives: [], participants: PEOPLE }]) },
    assistantProposal: {
      create: jest.fn(async ({ data }: any) => { const row = { id: `pr${proposals.length + 1}`, createdAt: new Date(), ...data }; proposals.push(row); return row; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(proposals.find((p) => p.id === where.id) ?? {}, data)),
      findFirst: jest.fn(async ({ where }: any) => (where.id ? proposals.find((p) => p.id === where.id)
        : where.createdAt ? proposals.find((p) => p.state === where.state && +p.createdAt > +where.createdAt.gt)
        : proposals.filter((p) => p.kind === where.kind && p.state === where.state).sort((a, b) => +b.resolvedAt - +a.resolvedAt)[0]) ?? null),
    },
  };
  s.signedInAs = async () => 'u-kwabena';
  s.remember = jest.fn(async () => undefined);
  return { s, proposals, kept, turns };
}

const textOf = (r: any) => (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');

describe('D-340M: a reason with the yes, or right after it, is kept on the target', () => {
  it('WhatsApp: "Yes that is right. Adwoa has the smallest share because she is still in her first year." keeps the reason on Adwoa Sarpong’s target', async () => {
    const k = asKwabena(theGoalReader(VAT_ADDS, [{ when: /first year/, whose: 'Adwoa', because: 'She is still in her first year' }]), { does: 'yes', answer: VAT_YES });
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, VAT);
    const heard = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals[0], VAT_YES);
    console.log(`KWABENA READS AFTER HIS YES ON WHATSAPP (D-340M)\n${textOf(heard.reply)}`);
    expect(k.kept).toHaveLength(4);
    expect(k.kept.find((o) => o.ownerParticipantId === 'p-adwoa')).toMatchObject({ target: 4, assumes: ['She is still in her first year'] });
    expect(k.kept.filter((o) => o.assumes?.length)).toHaveLength(1);
    expect(heard.besides).toBeUndefined();
    expect(k.proposals[0].state).toBe('ACCEPTED');
  });

  it('email: "Yes, that is correct. Yaw carries more because the Volta Cement and Tema fees are his." keeps the reason on Yaw Darko’s, even when the yes reader hands it on as something else', async () => {
    const k = asKwabena(theGoalReader(FEE_ADDS, [{ when: /Volta Cement/, whose: 'Yaw', because: 'The Volta Cement and Tema fees are his' }]), { does: 'yes', answer: 'Yes, that is correct.', besides: 'Yaw carries more because the Volta Cement and Tema fees are his.' });
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, FEES);
    const heard = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals[0], FEES_YES);
    console.log(`KWABENA READS AFTER HIS YES BY EMAIL (D-340M)\n${textOf(heard.reply)}`);
    expect(k.kept.find((o) => o.ownerParticipantId === 'p-yaw')).toMatchObject({ target: 150000, assumes: ['The Volta Cement and Tema fees are his'] });
    /* The reason is not answered again as a second message ("I will keep this with ... Is that right?"). */
    expect(heard.besides).toBeUndefined();
  });

  it('a plain "Yes." keeps the targets as said back, with no reason added', async () => {
    const k = asKwabena(theGoalReader(VAT_ADDS, []), { does: 'yes', answer: 'Yes.' });
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, VAT);
    await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals[0], 'Yes.');
    expect(k.kept).toHaveLength(4);
    expect(k.kept.filter((o) => o.assumes?.length)).toHaveLength(0);
  });

  it('right after a yes, "Nana Ama has 2 because both refund clients are hers from last year." is said back as a reason on her refund target, not asked which check-in', async () => {
    const REFUNDS = [
      { checkIn: 'D2W2 VAT returns', aim: 'VAT refund claims lodged with GRA', target: 3, unit: 'VAT refund claims', whose: 'The team', dueOn: '2027-02-19' },
      { checkIn: 'D2W2 VAT returns', aim: 'VAT refund claims lodged with GRA', target: 2, unit: 'VAT refund claims', whose: 'Nana Ama', dueOn: '2027-02-19' },
      { checkIn: 'D2W2 VAT returns', aim: 'VAT refund claims lodged with GRA', target: 1, unit: 'VAT refund claims', whose: 'Yaw', dueOn: '2027-02-19' },
    ];
    /* Once kept, the targets are on record, so the reader reads her reason as a change to Nana Ama Asante's, as the model does. */
    const k = asKwabena((prompt) => (/Groundwork kept:/.test(prompt) && /refund clients are hers/.test(prompt) ? { changes: true, replaces: ['o2'], aim: 'VAT refund claims lodged with GRA', target: 2, whose: 'Nana Ama', dueOn: '2027-02-19', because: 'Both refund clients are hers from last year' } : { changes: true, adds: REFUNDS }), { does: 'yes', answer: 'Yes.' });
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, 'One more target on D2W2 VAT returns: 3 VAT refund claims lodged with GRA by 19 February for the team. Nana Ama 2 and Yaw 1, same date.');
    const done = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals[0], 'Yes.');
    const goals = k.kept.map((o, i) => ({ id: `o${i + 1}`, name: o.name, target: o.target, unit: o.unit, ownerParticipantId: o.ownerParticipantId ?? null, dueOn: o.dueOn ? new Date(o.dueOn) : null, assumes: [], status: 'ACTIVE' }));
    k.s.prisma.ground.findMany.mockResolvedValue([{ id: 'g-vat', label: 'D2W2 VAT returns', objectives: goals, participants: PEOPLE }]);
    k.turns.push({ role: 'assistant', content: textOf(done.reply), createdAt: new Date() });
    const after = await k.s.aboutTheTargetsJustKept('org-mba', 'p-kwabena', REFUNDS_AFTER);
    console.log(`KWABENA READS AFTER "${REFUNDS_AFTER}" (D-340M)\n${textOf(after)}`);
    expect(textOf(after)).toMatch(/Nana Ama Asante/);
    expect(textOf(after)).toMatch(/refund clients are hers from last year/);
    expect(textOf(after)).not.toMatch(/Which is this for|I will add these/);
    expect(k.proposals.slice(-1)[0].state).toBe('PARKED');
  });

  it('a message about something else right after a yes is left for the door to place', async () => {
    const k = asKwabena((prompt) => (/Groundwork kept:/.test(prompt) ? { changes: false } : { changes: true, adds: VAT_ADDS }), { does: 'yes', answer: 'Yes.' });
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, VAT);
    const done = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals[0], 'Yes.');
    k.turns.push({ role: 'assistant', content: textOf(done.reply), createdAt: new Date() });
    expect(await k.s.aboutTheTargetsJustKept('org-mba', 'p-kwabena', 'When does D2W2 VAT returns first ask the team?')).toBeNull();
  });

  /*
   * D-362M (retest 9, the transcript's own messages). After a set of targets was kept, a plain yes to the next thing said back got the kept set
   * said back again: Kwabena's "yes" to adding Adwoa on WhatsApp (17:03:11), Kevin's "yes" after his message to Aisha (17:05:48), and the same
   * by email (16:48:53). The yes answers what was said back last, so nothing here reads it.
   */
  it('a yes to something said back after the keep is not read with the kept targets, as Kwabena sent it about Adwoa on WhatsApp', async () => {
    const k = asKwabena(() => ({ changes: true, adds: VAT_ADDS }), { does: 'yes', answer: 'Yes.' });
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, VAT);
    const done = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals[0], 'Yes.');
    k.turns.push({ role: 'assistant', content: textOf(done.reply), createdAt: new Date() });
    await new Promise((r) => setTimeout(r, 5));
    k.proposals.push({ id: 'pr-adwoa', kind: 'add_a_participant', state: 'PARKED', createdAt: new Date() });
    k.turns.push({ role: 'assistant', content: 'I will add Adwoa Sarpong to "D2V2 Tax clearance", and Adwoa will be invited by email now. Shall I make this change?', createdAt: new Date() });
    k.s.engine.extract.mockClear();
    expect(await k.s.aboutTheTargetsJustKept('org-mba', 'p-kwabena', 'yes')).toBeNull();
    expect(k.s.engine.extract).not.toHaveBeenCalled();
  });

  it('a yes after anything else Groundwork said since the keep is not read with the kept targets, as Kevin sent it after his message to Aisha', async () => {
    const k = asKwabena(() => ({ changes: true, adds: VAT_ADDS }), { does: 'yes', answer: 'Yes.' });
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, VAT);
    const done = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals[0], 'Yes.');
    k.turns.push({ role: 'assistant', content: textOf(done.reply), createdAt: new Date() });
    k.turns.push({ role: 'assistant', content: 'Nothing has reached Aisha yet. It is held until 7am on Thursday 14 January, because it is night where Aisha is.', createdAt: new Date() });
    k.s.engine.extract.mockClear();
    expect(await k.s.aboutTheTargetsJustKept('org-mba', 'p-kwabena', 'yes')).toBeNull();
    expect(k.s.engine.extract).not.toHaveBeenCalled();
  });

  /*
   * D-362M, D-370M, D-363M (retest 10): a second set sent right after the first was kept was said back by this route, which the doors called
   * outside their own door, so it was stamped as said on the web. Zainab's plain "Yes" on WhatsApp, which reads only what waits on WhatsApp,
   * never found it ("Great, thanks for confirming." and the set again). What this says back is kept on the door it was said on.
   */
  it.each([['whatsapp', { channel: 'whatsapp' as const }], ['email', { channel: 'email' as const, thread: 'Re: D2S truck arrivals' }]])('on %s, what it says back waits on that door', async (channel, door) => {
    const k = asKwabena((prompt) => (/Groundwork kept:/.test(prompt) ? { changes: true, adds: [{ checkIn: 'D2W2 VAT returns', aim: 'Rejected trucks', target: 3, unit: 'rejected trucks', whose: 'The team', dueOn: '2027-03-05', limit: true }] } : { changes: true, adds: VAT_ADDS }), { does: 'yes', answer: 'Yes.' });
    await k.s.aGoalChangeSaidBack('org-mba', 'x-kwabena', 'u-kwabena', null, VAT);
    const done = await k.s.theirAnswerToTheTargets('org-mba', 'x-kwabena', k.proposals[0], 'Yes.');
    k.turns.push({ role: 'assistant', content: textOf(done.reply), createdAt: new Date() });
    const said = await k.s.aboutTheTargetsJustKept('org-mba', 'p-kwabena', 'Also on D2S truck arrivals, rejected trucks kept under 3 by 5 March for the team. That one is a ceiling.', door);
    expect(textOf(said)).toMatch(/Rejected trucks/);
    expect(k.proposals.slice(-1)[0]).toMatchObject({ state: 'PARKED', payload: expect.objectContaining({ channel }) });
  });

  it('nothing kept in the last half hour: nothing is read', async () => {
    const k = asKwabena(() => ({ changes: true, adds: VAT_ADDS }), { does: 'yes', answer: 'Yes.' });
    expect(await k.s.aboutTheTargetsJustKept('org-mba', 'p-kwabena', REFUNDS_AFTER)).toBeNull();
    expect(k.s.engine.extract).not.toHaveBeenCalled();
  });
});

describe('D-340M on the WhatsApp door: a message about targets just kept never gets "Which is this for?"', () => {
  it('the goal reader answers it, before the check-ins are offered', async () => {
    const h = anInboundHarness({ open: [{ id: 'ci-1', label: 'D2 Tax weekly' }, { id: 'ci-2', label: 'D2R Tax hours' }], who: { personId: 'p-kwabena', userId: 'u-kwabena' } });
    h.assistant.aboutTheTargetsJustKept = jest.fn(async () => ({ blocks: [{ type: 'text', body: 'I will keep this with Nana Ama Asante’s “VAT refund claims lodged with GRA” as the reason for it. Is that right? When you say yes, I keep it.' }] }));
    await h.service.handle('org-1', h.message(REFUNDS_AFTER), 'ours');
    /* With the door it came in by (D-362M, retest 10). */
    expect(h.assistant.aboutTheTargetsJustKept).toHaveBeenCalledWith('org-1', 'p-kwabena', REFUNDS_AFTER, { channel: 'whatsapp' });
    expect(h.said.join('\n')).toContain('as the reason for it');
    expect(h.said.join('\n')).not.toMatch(/Which is (this|it) for/);
  });

  it('when it is not about them, the door places it as before', async () => {
    const h = anInboundHarness({ open: [{ id: 'ci-1', label: 'D2 Tax weekly' }, { id: 'ci-2', label: 'D2R Tax hours' }], who: { personId: 'p-kwabena', userId: 'u-kwabena' } });
    h.assistant.aboutTheTargetsJustKept = jest.fn(async () => null);
    await h.service.handle('org-1', h.message('Filed two returns today.'), 'ours');
    expect(h.said.join('\n')).toMatch(/Which is (this|it) for/);
  });
});

describe('D-340M on the email door: a mail about targets just kept goes to the goal reader', () => {
  function theMailDoor(aboutThem: any) {
    const persons = [{ id: 'p-kwabena', organizationId: 'org-1', email: 'kwabena.boateng@mba-advisory.test', givenName: 'Kwabena', active: true, linkedUserId: 'u-kwabena' }];
    const matches = (row: any, where: any) => Object.entries(where).every(([k, v]: [string, any]) => (v && typeof v === 'object' && 'equals' in v ? String(row[k] ?? '').toLowerCase() === String(v.equals).toLowerCase() : row[k] === v));
    const prisma: any = {
      organization: { findUnique: async () => ({ id: 'org-1', name: 'MBA Advisory', slug: 'mba' }) },
      person: { findMany: async ({ where }: any) => persons.filter((p) => matches(p, where)), findFirst: async ({ where }: any) => persons.find((p) => matches(p, where)) ?? null },
      user: { findMany: async () => [], findFirst: async ({ where }: any) => (where.id ? { id: where.id } : null) },
      groundParticipant: { findMany: async () => [], findFirst: async () => null },
      checkIn: { findUnique: async () => null },
      inboundForward: { findUnique: async () => null, findFirst: async () => null, create: async ({ data }: any) => data, update: async ({ data }: any) => data },
      voiceNote: { create: async ({ data }: any) => data },
    };
    const sent: any[] = [];
    const email: any = { sendTheAssistantsReply: jest.fn(async (to: string, subject: string, text: string) => { sent.push({ to, subject, text }); return 'sent'; }) };
    const two = [{ id: 'ci-1', label: 'D2 Tax weekly' }, { id: 'ci-2', label: 'D2R Tax hours' }];
    const whatsapp: any = {
      openCheckInsFor: jest.fn(async () => two), acceptTheInvitationsWaiting: jest.fn(async () => null), theirSessionsNow: jest.fn(async () => two),
      whatAMessageIs: jest.fn(async () => ({ is: 'answer', checkInId: null, stops: false })),
      theCheckInsTheyRun: jest.fn(async () => []),
    };
    const assistant: any = { aboutTheTargetsJustKept: jest.fn(async () => aboutThem) };
    const service = new (require('../public-api/a-forward-from-a-team-member.service').AForwardFromATeamMemberService)(prisma, email, {} as any, {} as any, whatsapp, { attachment: async () => null, body: async () => null } as any, undefined, undefined, undefined, undefined, undefined, assistant);
    return { service, sent, assistant, whatsapp };
  }
  const mail = (text: string) => ({ type: 'email.received', data: { email_id: 'em-k', from: 'Kwabena Boateng <kwabena.boateng@mba-advisory.test>', to: ['assistant+mba@myground.work'], subject: 'Re: Fee targets', text, created_at: '2027-01-13T08:06:39Z' } });

  it('"Nana Ama has 2 because both refund clients are hers from last year." is said back as her reason, on the same thread, and no check-in is offered', async () => {
    const w = theMailDoor({ blocks: [{ type: 'text', body: 'I will keep this with Nana Ama Asante’s “VAT refund claims lodged with GRA” as the reason for it. Both refund clients are hers from last year. Nothing else about the goal changes. Is that right? When you say yes, I keep it.' }] });
    await w.service.handle(mail(REFUNDS_AFTER) as any);
    console.log(`KWABENA READS BY EMAIL (D-340M)\n${w.sent[0]?.text}`);
    expect(w.assistant.aboutTheTargetsJustKept).toHaveBeenCalledWith('org-1', 'p-kwabena', REFUNDS_AFTER, expect.objectContaining({ channel: 'email' }));
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0].subject).toBe('Re: Fee targets');
    expect(w.sent[0].text).toContain('as the reason for it');
    expect(w.whatsapp.whatAMessageIs).not.toHaveBeenCalled();
  });
});
