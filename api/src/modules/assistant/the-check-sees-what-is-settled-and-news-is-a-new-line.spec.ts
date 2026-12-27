jest.mock('../conversation/a-wait-is-over-from-what-it-means', () => ({
  ...jest.requireActual('../conversation/a-wait-is-over-from-what-it-means'),
  clearTheWaitsTheRecordEnds: jest.fn(async () => Object.assign([], { reworded: [] })),
}));

import { askGroundwork } from './request-92-harness';
import { CORRECTION_SCHEMA, CORRECTION_PROMPT, theCorrectionAsked, aWaitSaid, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';
import { CORRECTION_REPLY_SCHEMA, CORRECTION_REPLY_PROMPT } from './the-reply-to-a-correction';

/**
 * THE CHECK SEES WHAT IS SETTLED, AND NEWS IS A NEW LINE (fix plan 23, CC1; retest 23: D-02-R23-01, D-02-R23-02, D-03-R23-01, D-03-R23-02,
 * D-12-R23-03, D-12-R23-04).
 *
 * Each case runs the real Ask service: the check is the model's (faked, as it answered on the bed), the writes are the product's own over a
 * fake database, and the reply each person reads is the one the product writes when the reply model is not reached, from the writes alone.
 */
const EMPTY: WhatTheRecordHolds = { promises: [], lines: [], numbers: [], documents: [], firstName: 'They' };

function ask(a: { userId: string; record: WhatTheRecordHolds; check: any }) {
  const extract = jest.fn(async (_s: string, _h: any[], tool: any) => (tool?.name === CORRECTION_SCHEMA.name ? a.check : tool?.name === CORRECTION_REPLY_SCHEMA.name ? null : null));
  const h = askGroundwork({ userId: a.userId, engine: { extract } });
  (h.service as any).whatTheRecordHoldsFor = async () => a.record;
  const run = async (message: string) => (h.service as any).aCorrectionChecked('org-a', a.userId, message);
  return { ...h, run };
}

describe('Achieng: what Ask already settled is handed to the check (D-02-R23-01)', () => {
  it('the check reads Otieno’s ended wait with the day it ended, and what she told Ask before, and is told never to reopen it', () => {
    const handed = theCorrectionAsked('Otieno has had the electrician’s number since Monday.', {
      ...EMPTY, firstName: 'Achieng', today: 'Tuesday 19 January',
      waits: [{ id: '0ba4e334', onYou: true, what: 'the electrician’s phone number', checkIn: 'D2U2 yard', since: 'Sunday 17 January', endedOn: 'Tuesday 19 January' }],
      toldAskBefore: [{ on: 'Tuesday 19 January', says: 'I sent Otieno the electrician’s number last night.' }],
    });
    console.log(`WHAT THE CHECK IS HANDED FOR ACHIENG\n${handed}`);
    /* Changed for recording 16, F1.10: a wait is handed as a sentence a person would say (aWaitSaid), so the reply says it that way too. */
    expect(handed).toContain('- 0ba4e334: Somebody waited on you for the electrician’s phone number from Sunday 17 January until Tuesday 19 January, in the D2U2 yard check-in. That wait has ended.');
    expect(handed).toContain('What they told Groundwork before this, in Ask, newest first:\n- On Tuesday 19 January: "I sent Otieno the electrician’s number last night."');
    expect(handed).toMatch(/^Today is Tuesday 19 January\./);
    expect(CORRECTION_PROMPT).toContain('A wait that has ended is settled: nobody waits for it now, so never ask for proof of it');
  });
});

describe('Moses: progress on his plan is a new line, and his promise stays (D-03-R23-01, D-03-R23-02)', () => {
  const record: WhatTheRecordHolds = {
    ...EMPTY, firstName: 'Moses',
    promises: [{ id: '26e3cf90', table: 'commitment', text: 'Repair three rainwater tanks a week so the remaining 9 tanks are finished by around 26 February', status: 'UNKNOWN', checkIn: 'R8-03 Kakumiro water tank repairs', madeOn: 'Saturday 16 January' }],
    facts: [{ id: 'ci-1#p1', says: 'My plan is to do three a week from now, so the other 9 should be finished by around 26 February.', who: 'You', on: 'Saturday 16 January', checkIn: 'R8-03 Kakumiro water tank repairs' }],
  };
  const check = {
    verdict: 'backed', found: 'You promised on Saturday 16 January to do three tanks a week.',
    promises: [], news: [{ about: '26e3cf90', says: 'I have fixed two more of the nine tanks, at Kakumiro town HC IV and Kasambya, and I will not finish them all by 26 February.', kind: 'PROGRESS' }],
  };

  it('is written as his own PROGRESS line on no session, kept as the latest word on the promise, and nothing is replaced or removed', async () => {
    const h = ask({ userId: 'u-moses', record, check });
    const created: any[] = [];
    h.prisma.recordEntry = {
      create: jest.fn(async ({ data }: any) => { created.push(data); return { id: 'line-news', ...data }; }),
      update: jest.fn(async () => ({})), findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []),
    };
    h.prisma.groundCommitment = {
      findMany: jest.fn(async ({ where }: any) => (where.id === '26e3cf90' ? [{ id: '26e3cf90', groundId: 'g-r803', participantId: 'gp-moses', status: 'UNKNOWN' }] : [])),
      update: jest.fn(async () => ({})), deleteMany: jest.fn(async () => ({ count: 0 })),
    };
    h.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'gp-moses', ground: { label: 'R8-03 Kakumiro water tank repairs' } }));
    h.prisma.groundParticipant.findMany = jest.fn(async () => [{ groundId: 'g-r803' }]);
    const checked = await h.run('Two more done this week, Kakumiro town and Kasambya, but I will miss the end of February at this pace.');
    console.log(`WHAT MOSES READS\n${checked.reply}`);
    expect(created).toEqual([expect.objectContaining({ participantId: 'gp-moses', checkInId: null, type: 'PROGRESS', saidWordForWord: false })]);
    expect(h.prisma.groundCommitment.update).toHaveBeenCalledWith({ where: { id: '26e3cf90' }, data: { saidSinceEntryId: 'line-news' } });
    expect(h.prisma.recordEntry.update).not.toHaveBeenCalled();
    expect(h.prisma.groundCommitment.deleteMany).not.toHaveBeenCalled();
    expect(checked.reply).toBe('I have added a new line to your record in R8-03 Kakumiro water tank repairs. It says "I have fixed two more of the nine tanks, at Kakumiro town HC IV and Kasambya, and I will not finish them all by 26 February."');
    expect(checked.reply).not.toMatch(/closed|taken back|replaced|changed your/);
  });

  it('the check is told that news is never a line in place of one, and the reply never says an earlier line or promise changed because of it', () => {
    expect(CORRECTION_PROMPT).toContain('It is news, not a correction: what they said before was true when they said it, and it stays.');
    expect(CORRECTION_PROMPT).toContain('News about how the work has moved on since is never a line here.');
    expect(CORRECTION_REPLY_PROMPT).toContain('never say an earlier line, plan or promise was changed, replaced, closed or taken back because of it');
  });
});

describe('Achieng: a promise settled on her word carries the day she gave (D-02-R23-02)', () => {
  it('Wairimu’s promise is done on Monday 18 January, not on the day Achieng said so', async () => {
    const h = ask({
      userId: 'u-achieng',
      record: { ...EMPTY, firstName: 'Achieng', promises: [{ id: '34502f6c', table: 'commitment', text: 'Re-pick the Naivas boxes and deliver them to Westlands on Monday', status: 'UNKNOWN', checkIn: 'Cold room', madeOn: 'Friday 15 January', who: 'Wairimu Kamau' }] },
      check: { verdict: 'backed', found: 'Wairimu promised on Friday 15 January to deliver on Monday.', promises: [{ id: '34502f6c', is: 'DONE', on: '2026-12-21' }] },
    });
    h.prisma.groundCommitment = { findMany: jest.fn(async () => [{ groundId: 'g-cold', status: 'UNKNOWN' }]), update: jest.fn(async () => ({})) };
    h.prisma.groundParticipant = { ...(h.prisma.groundParticipant ?? {}), findFirst: jest.fn(async (a: any) => (a?.where?.groundId === 'g-cold' && a?.where?.userId === 'u-achieng' ? { id: 'gp-achieng' } : null)) };
    const checked = await h.run('Naivas had the re-picked boxes at Westlands on Monday afternoon.');
    console.log(`WHAT ACHIENG READS\n${checked.reply}`);
    /* Changed in fix round 27 (Y, D-02-R26-01): one write on the promise carries who said it and her words, not "said" with nobody named. */
    expect(h.prisma.groundCommitment.update).toHaveBeenCalledWith({ where: { id: '34502f6c' }, data: {
      status: 'DONE', settledAt: new Date('2026-12-21T12:00:00Z'), settledInCheckInId: null, settledWords: 'Naivas had the re-picked boxes at Westlands on Monday afternoon.', settledByParticipantId: 'gp-achieng', settledBy: 'SAID',
    } });
    expect(checked.reply).toBe('Wairimu Kamau\'s promise "Re-pick the Naivas boxes and deliver them to Westlands on Monday" in Cold room is now marked done on Monday 21 December.');
  });

  it('a promise already done has its day put right with who said it, and how it was proven stays', async () => {
    const h = ask({
      userId: 'u-achieng',
      record: { ...EMPTY, firstName: 'Achieng', promises: [{ id: '34502f6c', table: 'commitment', text: 'Deliver to Westlands on Monday', status: 'DONE', checkIn: 'Cold room', madeOn: 'Friday 15 January', who: 'Wairimu Kamau', settledOn: 'Tuesday 22 December' }] },
      check: { verdict: 'backed', found: 'It is kept as done on Tuesday 22 December.', promises: [{ id: '34502f6c', is: 'DONE', on: '2026-12-21' }] },
    });
    h.prisma.groundCommitment = { findMany: jest.fn(async () => [{ groundId: 'g-cold', status: 'DONE' }]), update: jest.fn(async () => ({})) };
    await h.run('She delivered on Monday, the day she promised.');
    /* Changed in fix round 27 (Y): one write, with her words; settledBy (proven) is left as it was. */
    const data = (h.prisma.groundCommitment.update as jest.Mock).mock.calls[0][0].data;
    expect(data).toMatchObject({ status: 'DONE', settledAt: new Date('2026-12-21T12:00:00Z'), settledWords: 'She delivered on Monday, the day she promised.' });
    expect('settledBy' in data).toBe(false);
  });
});

describe('Grace: the reply says only the rows written in this turn (D-12-R23-03), and a promise called off ends as called off (D-12-R23-04)', () => {
  it('a line replaced two days before is not claimed as changed now; her promise is called off, not failed', async () => {
    const h = ask({
      userId: 'u-grace',
      record: {
        ...EMPTY, firstName: 'Grace',
        promises: [{ id: '1d3c5240', table: 'commitment', text: 'I can forward it later.', status: 'UNKNOWN', checkIn: 'Chemka 2 pump', madeOn: 'Monday 18 January' }],
        facts: [{ id: 'ci-pump#b1', says: 'The controller board is burnt and the fundi quoted 11,200 to fit a new one on Saturday 23 January.', who: 'You', on: 'Monday 18 January', checkIn: 'Chemka 2 pump' }],
      },
      check: {
        verdict: 'backed', found: 'You said on Monday 18 January that the board was burnt.',
        lines: [{ id: 'ci-pump#b1', nowSays: 'Grace withdrew the burnt board and the 11,200 quote.', kind: 'PROGRESS' }],
        promises: [{ id: '1d3c5240', is: 'DROPPED' }],
      },
    });
    const column = {
      kind: 'assessment', version: 1,
      about: { checkInId: 'ci-pump', groundId: 'g-pump', participantId: 'gp-grace', who: 'Grace Wanjiku', isTheLead: false, checkIn: 'Chemka 2 pump', sessionNumber: 1, startedAt: null, endedAt: '2027-01-18T09:40:00.000Z', channel: 'web', howItEnded: 'finished by the person' },
      blockers: [{ id: 'b1', words: 'The controller board is burnt and the fundi quoted 11,200 to fit a new one on Saturday 23 January.', from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true }],
      messages: [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-18T09:30:00.000Z' }],
    };
    h.prisma.checkIn.findUnique = jest.fn(async () => ({ sessionReport: column }));
    h.prisma.checkIn.update = jest.fn(async () => ({}));
    /* The line that held those words was replaced on 19 January, so no line the lead may read holds them now. */
    h.prisma.recordEntry = { findMany: jest.fn(async () => []), update: jest.fn(async () => ({})), create: jest.fn(async () => ({ id: 'x' })) };
    h.prisma.groundCommitment = { updateMany: jest.fn(async () => ({ count: 0 })), update: jest.fn(async () => ({})) };
    const checked = await h.run('Lilian, sorry, I need to pull back what I said. Drop the burnt board and the 11,200 completely, and I will not be forwarding that quote.');
    console.log(`WHAT GRACE READS\n${checked.reply}`);
    expect(h.prisma.recordEntry.create).not.toHaveBeenCalled();
    expect(h.prisma.groundCommitment.update).toHaveBeenCalledWith({ where: { id: '1d3c5240' }, data: expect.objectContaining({ status: 'DROPPED' }) });
    expect(checked.written.map((c: any) => c.id)).toEqual(['1d3c5240']);
    expect(checked.reply).toBe('Your promise "I can forward it later." in Chemka 2 pump is now marked called off. I tried to change the line "The controller board is burnt and the fundi quoted 11,200 to fit a new one on Saturday 23 January.", and it did not change on the record.');
    expect(checked.reply).not.toMatch(/now says it was withdrawn|not done/);
  });
});

/*
 * FIX ROUND 25, CAUSE B (D-02-R25-05, D-03-R25-01, D-20-R25-03). Achieng, who runs D2U2, told Ask "Faith has her new gate book now, I dropped it
 * at the gate hut yesterday evening". The wait ended, and the gate book item kept "Achieng needs to get Faith a new gate book" for good: her
 * news was about the item, which no line of hers held, so it was dropped; nothing read the items again from what was said on no check-in; and
 * the record changed only on a backed verdict.
 */
describe('Achieng: news about an item is a line, the items are read from it, and the record changes whatever the verdict (fix round 25, B)', () => {
  const record: WhatTheRecordHolds = {
    ...EMPTY, firstName: 'Achieng',
    items: [{ id: 'w-gate-book', name: 'Gate book', kind: 'incident', stage: null, stages: ['Logged', 'In progress', 'Done'], checkIn: 'D2U2 Kitengela yard', runsIt: true, groundId: 'g-d2u2' } as any],
  };
  const run = async (check: any) => {
    const h = ask({ userId: 'u-achieng', record, check });
    const created: any[] = [];
    h.prisma.recordEntry = { create: jest.fn(async ({ data }: any) => { created.push(data); return { id: 'line-gate', ...data }; }), update: jest.fn(async () => ({})), findUnique: jest.fn(async () => null), findMany: jest.fn(async () => []) };
    h.prisma.groundCommitment = { findMany: jest.fn(async () => []), update: jest.fn(async () => ({})) };
    h.prisma.workItem = { findUnique: jest.fn(async ({ where }: any) => (where.id === 'w-gate-book' ? { groundId: 'g-d2u2' } : null)) };
    h.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'gp-achieng', ground: { label: 'D2U2 Kitengela yard' } }));
    h.prisma.groundParticipant.findMany = jest.fn(async () => [{ groundId: 'g-d2u2' }]);
    const told: any[] = [];
    (h.service as any).events = { emitAsync: jest.fn(async (event: string, payload: any) => { told.push([event, payload]); return []; }) };
    const checked = await h.run('Kitengela yard: Faith has her new gate book now, I dropped it at the gate hut yesterday evening.');
    await new Promise((r) => setImmediate(r));
    return { checked, created, told };
  };

  it('her word about the gate book is a line of hers in D2U2, on no session, and the items are read again from it', async () => {
    const { checked, created, told } = await run({ verdict: 'backed', found: 'Faith asked you for a new gate book on Sunday 17 January.', news: [{ about: 'w-gate-book', says: 'I dropped Faith’s new gate book at the Kitengela gate hut yesterday evening.', kind: 'PROGRESS' }] });
    console.log(`WHAT ACHIENG READS\n${checked.reply}`);
    expect(created).toEqual([expect.objectContaining({ participantId: 'gp-achieng', checkInId: null, type: 'PROGRESS', text: 'I dropped Faith’s new gate book at the Kitengela gate hut yesterday evening.' })]);
    expect(checked.reply).toBe('I have added a new line to your record in D2U2 Kitengela yard. It says "I dropped Faith’s new gate book at the Kitengela gate hut yesterday evening."');
    expect(told).toEqual([['assessment.recordWritten', { groundId: 'g-d2u2', checkInId: null }]]);
  });

  it('a correction that is not shown yet still has the items read again, so the record changed is heard at once', async () => {
    const { checked, told } = await run({ verdict: 'needs_proof', found: 'Nothing on record shows the gate book reached Faith yet. Could you send a photo of it at the gate hut?' });
    expect(checked.written).toEqual([]);
    expect(told).toEqual([['assessment.recordWritten', { groundId: 'g-d2u2', checkInId: null }]]);
  });
});

/*
 * MOSES: THE REPLY SAYS WHAT THE READ OF HIS ITEMS CHANGED, ONCE IT HAS (fix round 26, cause M: D-03-R26-01). He told Ask ten tanks were fixed
 * and five were left. The reply was written before the items were read again from his words, so he was told "I have not changed anything",
 * and five minutes later his tanks said five. The reply now waits for that read and says each detail it changed.
 */
describe('Moses: the reply to his correction is written after his items are read again, from what that read changed', () => {
  it('his tanks moved from seven to five in the read, and the reply says so instead of saying nothing changed', async () => {
    const tanks = { id: 'w-tanks', name: 'the remaining nine rainwater tanks', stage: 'At risk', fields: { 'Still to do': 'Moses Okwir says seven of the remaining nine rainwater tanks are still to do.', _risk: {} }, ground: { label: 'R8-03 Kakumiro water tank repairs' } };
    const h = ask({ userId: 'u-moses', record: { ...EMPTY, firstName: 'Moses' }, check: { verdict: 'already_held', found: 'You told me on Thursday 21 January that ten are fixed and five are left.' } });
    h.prisma.groundParticipant.findMany = jest.fn(async () => [{ id: 'gp-moses', groundId: 'g-r803' }]);
    h.prisma.workItem = { findMany: jest.fn(async () => [JSON.parse(JSON.stringify(tanks))]) };
    const order: string[] = [];
    (h.service as any).events = { emitAsync: jest.fn(async (event: string) => {
      order.push(event);
      await new Promise((r) => setTimeout(r, 20));
      /* Changed in fix round 27 (AD): the detail the read writes carries its source, his own line, as the read writes it. */
      tanks.fields['Still to do'] = 'Moses Okwir says five of the fifteen rainwater tanks are still to go.';
      (tanks.fields as any)._from = { 'Still to do': [{ value: tanks.fields['Still to do'], from: { kind: 'a line', entryId: 'e-moses-news', by: 'gp-moses', on: '2027-01-21T09:00:00Z' } }] };
      return [];
    }) };
    const checked = await h.run('Your page still says seven tanks are left. That is old. As of this week ten are fixed and five are left.');
    console.log(`WHAT MOSES READS\n${checked.reply}`);
    expect(order).toEqual(['assessment.recordWritten']);
    expect(checked.written).toEqual([expect.objectContaining({ id: 'w-tanks', before: 'Moses Okwir says seven of the remaining nine rainwater tanks are still to do.', now: 'Moses Okwir says five of the fifteen rainwater tanks are still to go.' })]);
    expect(checked.reply).toBe('"the remaining nine rainwater tanks" in R8-03 Kakumiro water tank repairs now says "Moses Okwir says five of the fifteen rainwater tanks are still to go."');
    expect(checked.reply).not.toMatch(/not changed anything/);
  });
});

/*
 * FIX ROUND 27, AD (D-12-R27-01). Ruth, a guest, said again that the photo was dropped. The record already held it. The read of the items that
 * followed moved the Training schedule from Grace's line about Mr Rotich, and Ruth was told it had changed. She is told only what is hers.
 */
describe('Ruth: the reply to her correction says only what is hers, never an item another person’s line moved', () => {
  /* The bed's day, after the lines below were said: a line said before the correction began is never its change. */
  beforeEach(() => jest.useFakeTimers({ now: new Date('2027-01-23T10:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] }));
  afterEach(() => jest.useRealTimers());
  /* Retest 31, D-12-R31-02: Grace corrected a quote, and was told four Training notes had changed, read only now from her own 19 January line. */
  it('a detail the read moves now from a line of her own said days before is not her change either', async () => {
    const training: any = { id: '5a2cefdc', name: 'Training', stage: null, fields: { Schedule: 'The second group is booked for Saturday 23 January.' }, ground: { label: 'S3-12 Chemka kiosk handover' } };
    const h = ask({ userId: 'u-grace', record: { ...EMPTY, firstName: 'Grace' }, check: { verdict: 'already_held', found: 'Your record already says you withdrew the fundi\'s quote on Tuesday 19 January.' } });
    h.prisma.groundParticipant.findMany = jest.fn(async () => [{ id: 'gp-grace', groundId: 'g-s312' }]);
    h.prisma.workItem = { findMany: jest.fn(async () => [JSON.parse(JSON.stringify(training))]) };
    (h.service as any).events = { emitAsync: jest.fn(async () => {
      training.fields = {
        Schedule: 'Mr Rotich rang Grace Chelimo on Tuesday 19 January and confirmed the agent till officer for Saturday 23 January.',
        _from: { Schedule: [{ value: 'Mr Rotich rang Grace Chelimo on Tuesday 19 January and confirmed the agent till officer for Saturday 23 January.', from: { kind: 'a line', entryId: 'c7aa1179', by: 'gp-grace', on: '2027-01-19T13:49:18Z' } }] },
      };
      return [];
    }) };
    const checked = await h.run('Just so it is clear: I withdrew the fundi\'s quote for the controller on Tuesday 19th. Does Lilian still have it as withdrawn?');
    console.log(`WHAT GRACE READS\n${checked.reply}`);
    expect(checked.written).toEqual([]);
    expect(checked.reply).not.toMatch(/Training|Rotich/);
  });

  it('the Training schedule moved by Grace’s line is not said to her, and she is told nothing changed', async () => {
    const schedule: any = { id: '5a2cefdc', name: 'Training schedule', stage: null, fields: { Schedule: 'The second group is booked for Saturday 23 January.' }, ground: { label: 'S3-12 Banking agents' } };
    const h = ask({ userId: 'u-ruth', record: { ...EMPTY, firstName: 'Ruth' }, check: { verdict: 'already_held', found: 'Your record already says the photo was dropped on Thursday 21 January.' } });
    h.prisma.groundParticipant.findMany = jest.fn(async () => [{ id: 'gp-ruth', groundId: 'g-s312' }]);
    h.prisma.workItem = { findMany: jest.fn(async () => [JSON.parse(JSON.stringify(schedule))]) };
    (h.service as any).events = { emitAsync: jest.fn(async () => {
      schedule.fields = {
        Schedule: 'Grace Chelimo said on Tuesday 19 January, without a document, that Mr Rotich confirmed the agent till officer for Saturday 23 January.',
        _from: { Schedule: [{ value: 'Grace Chelimo said on Tuesday 19 January, without a document, that Mr Rotich confirmed the agent till officer for Saturday 23 January.', from: { kind: 'a line', entryId: 'c7aa1179', by: 'gp-grace', on: '2027-01-19T13:49:18Z' } }] },
      };
      return [];
    }) };
    const checked = await h.run('Just so it is clear, the photo is not needed any more, we dropped it.');
    console.log(`WHAT RUTH READS\n${checked.reply}`);
    expect(checked.written).toEqual([]);
    expect(checked.reply).not.toMatch(/Training schedule|Rotich/);
    expect(checked.reply).toMatch(/already says this, so I have not changed anything/);
  });
});

/* Recording 16, F1.10: Ask told Tunde "I also have your wait for the ministry's approval starting from 14 October 2026". */
describe('a wait handed to the check, as a person would say it', () => {
  it('says an open wait as "You have been waiting for ... since ..."', () => {
    expect(aWaitSaid({ id: 'w1', onYou: false, what: 'the ministry\'s approval', checkIn: 'Federal requests', since: '14 October 2026', endedOn: null }))
      .toBe('You have been waiting for the ministry\'s approval since 14 October 2026, in the Federal requests check-in.');
    expect(aWaitSaid({ id: 'w2', onYou: true, what: 'the SON documents', checkIn: '', since: 'Friday 4 September', endedOn: '' }))
      .toBe('Somebody waited on you for the SON documents from Friday 4 September. That wait has ended.');
  });
  /* Recording 17, F1.10: handed that sentence, the check still wrote "your wait for IDEC approval ... starting on Wednesday 14 October 2026". */
  it('the check is told to name a wait the way it is given, in what it found', () => {
    expect(CORRECTION_PROMPT).toContain('when you name one, say it that way, never as "your wait for" something "starting on" a day');
  });
});
