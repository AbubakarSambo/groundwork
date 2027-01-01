const reworded: any[] = [];
jest.mock('../conversation/a-wait-is-over-from-what-it-means', () => ({
  ...jest.requireActual('../conversation/a-wait-is-over-from-what-it-means'),
  clearTheWaitsTheRecordEnds: jest.fn(async () => Object.assign([], { reworded: reworded.splice(0) })),
}));

import { askGroundwork } from './request-92-harness';
import { CORRECTION_PROMPT, CORRECTION_SCHEMA, theVerdictMadeSafe, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';
import { A_NEW_FACT_IS_TAKEN_AS_GIVEN, CORRECTION_REPLY_SCHEMA, theReplyAsked } from './the-reply-to-a-correction';

/**
 * THE REPLY TO A CORRECTION IS WRITTEN FROM THE WRITES (retest 22: D-02-R21-01, D-02-R22-01, D-12-R22-01, D-12-R22-02).
 *
 * The check decides what to write; the writes run and return the rows they changed; the reply is written afterwards from the person's words,
 * those rows, and what the check found that was not written. Each case below runs the real Ask service: the check is the model's (faked), the
 * writes are the product's own over a fake database, and what the reply step is handed is read. The reply each person reads is printed, as the
 * product writes it when the model is not reached (from the writes alone), and the reply step's input is checked to hold exactly the rows changed.
 */
const EMPTY: WhatTheRecordHolds = { promises: [], lines: [], numbers: [], documents: [], firstName: 'They' };

function ask(a: { userId: string; record: WhatTheRecordHolds; check: any; participants?: any[] }) {
  const handed: string[] = [];
  const extract = jest.fn(async (_s: string, h: any[], tool: any) => {
    if (tool?.name === CORRECTION_SCHEMA.name) return a.check;
    if (tool?.name === CORRECTION_REPLY_SCHEMA.name) { handed.push(String(h?.[0]?.content ?? '')); return null; }
    return null;
  });
  const h = askGroundwork({ userId: a.userId, engine: { extract }, participants: a.participants ?? [] });
  (h.service as any).whatTheRecordHoldsFor = async () => a.record;
  const run = async (message: string) => {
    const checked = await (h.service as any).aCorrectionChecked('org-a', a.userId, message);
    return { checked, reply: checked?.reply as string, handed: handed[handed.length - 1] ?? '' };
  };
  return { ...h, run };
}

/** The changes the reply step was handed, one line each. */
const changesIn = (handed: string) => handed.slice(handed.indexOf('The changes that were written:\n') + 31, handed.indexOf('\n\nWhat the check found that was not changed')).split('\n');

describe('Achieng tells Ask the re-picked Naivas order was delivered', () => {
  const MESSAGE = 'The Naivas order Wairimu re-picked was delivered, so that one is done.';
  const record: WhatTheRecordHolds = {
    ...EMPTY, firstName: 'Achieng',
    promises: [{ id: 'c-wairimu', table: 'commitment', text: 'I will re-pick the Naivas order and deliver it on Thursday.', status: 'UNKNOWN', checkIn: 'Naivas deliveries', madeOn: 'Monday 11 January', who: 'Wairimu Njoroge' }],
  };
  const check = { verdict: 'backed', found: 'Wairimu Njoroge promised on Monday 11 January to re-pick the Naivas order, and you say it was delivered.', promises: [{ id: 'c-wairimu', is: 'DONE' }] };

  it('once written, the reply names Wairimu’s promise as done, and nothing else', async () => {
    const h = ask({ userId: 'u-achieng', record, check });
    h.prisma.groundCommitment = { update: jest.fn(async () => ({})) };
    const { reply, handed, checked } = await h.run(MESSAGE);
    console.log(`WHAT ACHIENG READS, WRITTEN\n${reply}`);
    expect(h.prisma.groundCommitment.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'c-wairimu' }, data: expect.objectContaining({ status: 'DONE' }) }));
    expect(checked.written.map((c: any) => c.id)).toEqual(['c-wairimu']);
    /* Changed 26 December (D-02-R26-04): a change that rewrote no words is handed as what moved, never as "Now it says "done"". */
    expect(changesIn(handed)).toEqual(['- Wairimu Njoroge\'s promise "I will re-pick the Naivas order and deliver it on Thursday." in Naivas deliveries is now marked done.']);
    expect(reply).toBe('Wairimu Njoroge\'s promise "I will re-pick the Naivas order and deliver it on Thursday." in Naivas deliveries is now marked done.');
  });

  it('not written, the reply is handed no change and says nothing changed', async () => {
    const h = ask({ userId: 'u-achieng', record, check });
    h.prisma.groundCommitment = { update: jest.fn(async () => { throw new Error('no such row'); }) };
    const { reply, handed, checked } = await h.run(MESSAGE);
    console.log(`WHAT ACHIENG READS, NOT WRITTEN\n${reply}`);
    expect(checked.written).toEqual([]);
    expect(changesIn(handed)).toEqual(['- None. Nothing was changed.']);
    expect(reply).toBe('I have not changed anything. I tried to change Wairimu Njoroge\'s promise "I will re-pick the Naivas order and deliver it on Thursday.", and it did not change.');
    expect(reply).not.toMatch(/noted|marked|settled|updated/);
  });
});

describe('Daniel’s correction rewords his wait on Lilian, and the line it names is not written', () => {
  it('the reply names the wait as still open, for the pressure switch, and never the line', async () => {
    const record: WhatTheRecordHolds = {
      ...EMPTY, firstName: 'Daniel',
      facts: [{ id: 'ci-pump#w3', says: 'Daniel needs 8,500 approved for a replacement pump controller.', who: 'You', on: 'Monday 18 January', checkIn: 'S3-12 Chemka kiosk handover' }],
    };
    const check = { verdict: 'backed', found: 'Daniel said on Monday 18 January that he needs 8,500 approved for a replacement pump controller.', lines: [{ id: 'ci-pump#w3', nowSays: 'Daniel needs 8,500 approved for a pressure switch.' }] };
    const h = ask({ userId: 'u-daniel', record, check });
    h.prisma.groundParticipant.findFirst = jest.fn(async () => ({ groundId: 'g-kiosk', user: { firstName: 'Daniel' } }));
    h.prisma.groundDependency = { findMany: jest.fn(async () => [{ id: '6fb52d68', what: 'approval of 8,500 shillings to buy a replacement pump controller for Chemka 2', onLabel: null, fromParticipant: { userId: 'u-daniel', user: { firstName: 'Daniel', lastName: 'Kipkorir' } }, onParticipant: { userId: 'u-lilian', user: { firstName: 'Lilian', lastName: 'Chebet' } } }]) };
    h.prisma.checkIn.findUnique = jest.fn(async () => null);
    reworded.push({ id: '6fb52d68', what: 'approval of 8,500 shillings to buy a pressure switch for Chemka 2', witnessId: 'correction' });
    const { reply, handed, checked } = await h.run('There is no controller to buy. What I need approved is 8,500 for a pressure switch.');
    console.log(`WHAT DANIEL READS\n${reply}`);
    expect(checked.written.map((c: any) => c.id)).toEqual(['6fb52d68']);
    expect(changesIn(handed)).toEqual(['- You waiting on Lilian Chebet, still open. Before, it said "approval of 8,500 shillings to buy a replacement pump controller for Chemka 2". Now it says "approval of 8,500 shillings to buy a pressure switch for Chemka 2".']);
    expect(handed).toContain('- I tried to change the line "Daniel needs 8,500 approved for a replacement pump controller.", and it did not change.');
    expect(reply).toBe('You are still waiting on Lilian Chebet, now for approval of 8,500 shillings to buy a pressure switch for Chemka 2. I tried to change the line "Daniel needs 8,500 approved for a replacement pump controller.", and it did not change.');
    expect(reply).not.toMatch(/ended|no longer waiting|I changed the remaining line/);
  });
});

describe('Amani renames the “Thursday” stakeholder', () => {
  it('the reply names the item by its old and new name, written through the board’s one writer', async () => {
    const record: WhatTheRecordHolds = {
      ...EMPTY, firstName: 'Amani',
      items: [{ id: '918a4b1b', name: 'Thursday', stage: null, stages: [], checkIn: 'Lamu tourism partners', kind: 'stakeholder', keeper: 'you', runsIt: true, groundId: 'g-lamu' }],
    };
    const h = ask({ userId: 'u-amani', record, check: { verdict: 'backed', found: 'The stakeholder "Thursday" in Lamu tourism partners is one Amani runs.', items: [{ id: '918a4b1b', name: 'Shela Dunes Guesthouse owner' }] } });
    const updateWorkItem = jest.fn(async () => ({}));
    (h.service as any).board = { updateWorkItem };
    const { reply, handed, checked } = await h.run('Rename the Thursday stakeholder to Shela Dunes Guesthouse owner.');
    console.log(`WHAT AMANI READS\n${reply}`);
    expect(updateWorkItem).toHaveBeenCalledWith('g-lamu', '918a4b1b', 'u-amani', { name: 'Shela Dunes Guesthouse owner' });
    expect(checked.written.map((c: any) => c.id)).toEqual(['918a4b1b']);
    expect(changesIn(handed)).toEqual(['- The stakeholder in Lamu tourism partners. Before, it said "Thursday". Now it says "Shela Dunes Guesthouse owner".']);
    expect(reply).toBe('The stakeholder "Thursday" in Lamu tourism partners is now called "Shela Dunes Guesthouse owner".');
  });
});

/*
 * D-08-R23-02 (day 8, retest 23). The R9-08 plan held "Milestone 16, Thursday" (from Baraka's "By Thursday at the latest") and "Milestone 17,
 * Halima" (a person), and Ask could not take them off: "I have not changed anything". The lead takes an item off her board by saying so, through
 * the board's one item writer, and the reply is written from what was taken off.
 */
describe('Amani takes the "Thursday" and "Halima" milestones off his board (D-08-R23-02)', () => {
  const ITEMS = [
    { id: 'm16', name: 'Thursday', stage: 'Planned', stages: ['Planned', 'Started', 'Delivered'], checkIn: 'Shela Dunes brochure', kind: 'milestone', keeper: 'Baraka Mwangi', runsIt: true, groundId: 'g-shela' },
    { id: 'm17', name: 'Halima', stage: 'Planned', stages: ['Planned', 'Started', 'Delivered'], checkIn: 'Shela Dunes brochure', kind: 'milestone', keeper: 'Faith Achieng', runsIt: true, groundId: 'g-shela' },
  ];

  it('both come off through the board\'s writer, and the reply names each one taken off', async () => {
    const record: WhatTheRecordHolds = { ...EMPTY, firstName: 'Amani', items: ITEMS };
    const h = ask({ userId: 'u-amani', record, check: { verdict: 'backed', found: 'Thursday is a day and Halima is a person, not milestones.', items: [{ id: 'm16', off: true }, { id: 'm17', off: true }] } });
    const deleteWorkItem = jest.fn(async () => ({ deleted: true }));
    (h.service as any).board = { deleteWorkItem };
    const { reply, checked, handed } = await h.run('Thursday and Halima are not milestones, take them off the plan.');
    console.log(`WHAT AMANI READS\n${reply}`);
    /* What moved, in words (D-02-R26-04: "I changed the gate book ... to taken off" came from "Now it says "taken off""). */
    expect(changesIn(handed)).toEqual(['- The milestone "Thursday" is taken off the board of Shela Dunes brochure.', '- The milestone "Halima" is taken off the board of Shela Dunes brochure.']);
    expect(handed).not.toMatch(/Now it says "taken off"/);
    expect(deleteWorkItem.mock.calls).toEqual([['g-shela', 'm16', 'u-amani'], ['g-shela', 'm17', 'u-amani']]);
    expect(checked.written.map((c: any) => c.id)).toEqual(['m16', 'm17']);
    expect(reply).toContain('The milestone "Thursday" is taken off the board of Shela Dunes brochure.');
    expect(reply).toContain('The milestone "Halima" is taken off the board of Shela Dunes brochure.');
    expect(reply).not.toMatch(/I have not changed anything/);
  });

  it('an item in a check-in somebody does not run is never taken off, and the reply says nothing changed', async () => {
    const record: WhatTheRecordHolds = { ...EMPTY, firstName: 'Baraka', items: ITEMS.map((i) => ({ ...i, runsIt: false })) };
    const h = ask({ userId: 'u-baraka', record, check: { verdict: 'backed', found: 'Thursday is a day.', items: [{ id: 'm16', off: true }] } });
    const deleteWorkItem = jest.fn(async () => ({ deleted: true }));
    (h.service as any).board = { deleteWorkItem };
    const { reply, checked } = await h.run('Thursday is not a milestone, take it off.');
    expect(deleteWorkItem).not.toHaveBeenCalled();
    expect(checked.written).toEqual([]);
    expect(reply).not.toMatch(/taken off/);
  });
});

describe('Grace takes back the burnt board and the 11,200 quote', () => {
  it('the reply names the line taken off and the promise that rested on it, and nothing else', async () => {
    const record: WhatTheRecordHolds = {
      ...EMPTY, firstName: 'Grace',
      lines: [{ id: '5df93556', text: 'The controller board is burnt, and the fundi quoted 11,200 to replace it.', checkIn: 'Chemka 2 pump', on: 'Monday 18 January', proof: false }],
    };
    const h = ask({ userId: 'u-grace', record, check: { verdict: 'backed', found: 'Grace said on Monday 18 January that the controller board is burnt and quoted 11,200. She now takes it back.', linesOff: ['5df93556'] }, participants: [{ id: 'gp-grace', groundId: 'g-pump' }] });
    const taken: string[] = [];
    h.prisma.recordEntry = {
      /* Changed in fix round 27 (AD): a line comes off only while it still stands (updateMany, with how many it took off). */
      updateMany: jest.fn(async ({ where }: any) => { taken.push(where.id); return { count: 1 }; }),
      findMany: jest.fn(async () => taken.map((id) => ({ id }))),
    };
    let promises = [{ id: '1d3c5240', text: 'I can forward it later.', recordEntryId: '5df93556', status: 'UNKNOWN', groundId: 'g-pump' }];
    h.prisma.groundCommitment = {
      findMany: jest.fn(async ({ where }: any) => promises.filter((p) => where.recordEntryId.in.includes(p.recordEntryId))),
      deleteMany: jest.fn(async ({ where }: any) => { const n = promises.filter((p) => where.id.in.includes(p.id)).length; promises = promises.filter((p) => !where.id.in.includes(p.id)); return { count: n }; }),
    };
    const { reply, handed, checked } = await h.run('I was wrong about the burnt board, forget the 11,200.');
    console.log(`WHAT GRACE READS\n${reply}`);
    expect(checked.written.map((c: any) => c.id)).toEqual(['5df93556', '1d3c5240']);
    expect(changesIn(handed)).toEqual([
      /* Changed 26 December (D-02-R26-04): what moved, in words, never a state quoted as if the line said it. */
      '- Your line "The controller board is burnt, and the fundi quoted 11,200 to replace it." in Chemka 2 pump is taken out.',
      '- The promise "I can forward it later." is closed, because the line it rested on was taken back.',
    ]);
    expect(reply).toBe('Your line "The controller board is burnt, and the fundi quoted 11,200 to replace it." in Chemka 2 pump is taken out. The promise "I can forward it later." is closed, because the line it rested on was taken back.');
  });
});

describe('the reply step is handed only the person’s words, the changes written, and what was not written', () => {
  it('with nothing written, its input holds no change to claim', () => {
    const handed = theReplyAsked({ firstName: 'Achieng', message: 'Otieno has the number now.', verdict: 'needs_proof', found: 'Nothing on your record shows Otieno has the number yet.', written: [], notWritten: [] });
    expect(changesIn(handed)).toEqual(['- None. Nothing was changed.']);
    expect(handed).toContain('What the check found that was not changed, and why:\n- Nobody has sent me anything that shows it yet, so I have not changed anything.');
  });

  it('the model’s reply is said when it is reached', async () => {
    const h = askGroundwork({ userId: 'u-achieng', engine: { extract: jest.fn(async (_s: string, _h: any[], tool: any) => (tool?.name === CORRECTION_SCHEMA.name ? { verdict: 'needs_proof', found: 'Nothing on record shows the Naivas order was delivered.' } : tool?.name === CORRECTION_REPLY_SCHEMA.name ? { reply: 'I have not changed anything yet. Could you add the signed delivery note for the Naivas order?' } : null)) } });
    (h.service as any).whatTheRecordHoldsFor = async () => ({ ...EMPTY, firstName: 'Achieng' });
    const checked = await (h.service as any).aCorrectionChecked('org-a', 'u-achieng', 'Naivas got the re-picked order.');
    expect(checked.reply).toBe('I have not changed anything yet. Could you add the signed delivery note for the Naivas order?');
    expect(checked.written).toEqual([]);
  });
});

/*
 * FIX ROUND 27, AD (D-12-R27-01). Ruth was told "I also took your earlier Monday 18 January line ... off the record" of her photo line,
 * which was no longer standing when the line came off. A line already replaced or already off is not taken off again, and is not said.
 */
describe('Ruth: a line that no longer stands is not said to be taken off', () => {
  it('the photo line, already replaced, is not taken off again, and her reply says nothing changed', async () => {
    const record: WhatTheRecordHolds = {
      ...EMPTY, firstName: 'Ruth',
      lines: [{ id: 'd49c55a1', text: 'I can send a photo of our minute book page tomorrow when I see the secretary.', checkIn: 'S3-12 Chemka kiosk handover', on: 'Monday 18 January', proof: false }],
    };
    const h = ask({ userId: 'u-ruth', record, check: { verdict: 'backed', found: 'Ruth said she would send a photo of the minute book page. She now says it is not needed.', linesOff: ['d49c55a1'] }, participants: [{ id: 'gp-ruth', groundId: 'g-s312' }] });
    const lines: Record<string, { disputedAt: Date | null; replacedAt: Date | null }> = { d49c55a1: { disputedAt: null, replacedAt: new Date('2027-01-21T21:50:43Z') } };
    h.prisma.recordEntry = {
      /* As the database does: an update by id writes whatever the line's state. */
      update: jest.fn(async ({ where, data }: any) => { Object.assign(lines[where.id], data); return {}; }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        const l = lines[where.id];
        if (!l || (where.disputedAt === null && l.disputedAt) || (where.replacedAt === null && l.replacedAt)) return { count: 0 };
        l.disputedAt = data.disputedAt;
        return { count: 1 };
      }),
      findMany: jest.fn(async () => []),
    };
    h.prisma.groundCommitment = { findMany: jest.fn(async () => []), deleteMany: jest.fn(async () => ({ count: 0 })) };
    const { reply, checked } = await h.run('Just so it is clear, the photo is not needed any more, we dropped it.');
    console.log(`WHAT RUTH READS\n${reply}`);
    expect(checked.written).toEqual([]);
    expect(lines.d49c55a1.disputedAt).toBeNull();
    expect(reply).toBe('I have not changed anything. Your line "I can send a photo of our minute book page tomorrow when I see the secretary." was already taken out.');
  });
});

/*
 * A NEW FACT IS TAKEN AS GIVEN (31 December 2026). Yusuf emailed "I never said friday. I said I'm going to be off TUESDAY 12 january. fix it" and read
 * "I have not changed anything because I do not have anything down about you being off ... Which line do you mean, or where did you see Friday".
 * Nothing on record was about it, so there is no line to ask about: the reply is handed his fact, and that Musa decides on it.
 */
describe('Yusuf puts right a day nothing on record holds', () => {
  const MESSAGE = "I never said friday. I said I'm going to be off TUESDAY 12 january. fix it";
  const record: WhatTheRecordHolds = { ...EMPTY, firstName: 'Yusuf', runBy: [{ name: 'Musa Danladi', checkIn: 'Federal liaison test' }] };

  it('the reply is handed a new fact, who decides, and the offer, and never that a line was not changed', async () => {
    const h = ask({ userId: 'u-yusuf', record, check: { holds: [], verdict: 'new_fact', found: 'You will be off on Tuesday 12 January.' } });
    const { reply, handed, checked } = await h.run(MESSAGE);
    console.log(`WHAT THE REPLY IS HANDED\n${handed}\n\nWHAT YUSUF READS WITHOUT THE MODEL\n${reply}`);
    expect(checked).toMatchObject({ verdict: 'new_fact', written: [] });
    expect(handed).toContain('It is a new fact: nothing on the record was about it.');
    expect(handed).toContain('- Musa Danladi, who runs Federal liaison test');
    expect(handed).toContain(A_NEW_FACT_IS_TAKEN_AS_GIVEN);
    expect(handed).not.toMatch(/Nothing was changed|have not changed|Which one is it/);
    expect(reply).toBe('You had not told me this before, so there was no line to change. I will go by what you have just told me.');
  });

  it('who runs his check-in is read from the check-in', async () => {
    const h = askGroundwork({ userId: 'u-yusuf', engine: { extract: jest.fn(async () => null) }, participants: [] });
    h.prisma.groundParticipant = { ...h.prisma.groundParticipant, findMany: jest.fn(async () => [{ id: 'p-yusuf', groundId: 'g1', ground: { id: 'g1', label: 'Federal liaison test', initiatorId: 'u-musa', initiator: { firstName: 'Musa', lastName: 'Danladi' } } }]) };
    const held: WhatTheRecordHolds = await (h.service as any).whatTheRecordHoldsFor('org-a', 'u-yusuf');
    expect(held.runBy).toEqual(record.runBy);
  });

  it('the check may say so, and is told never to ask which line', () => {
    expect(CORRECTION_SCHEMA.input_schema.properties.verdict.enum).toContain('new_fact');
    expect(CORRECTION_PROMPT).toContain('- new_fact: only when holds is empty.');
  });

  it('news about a promise on record is still written, whatever the check called it', () => {
    const moses: WhatTheRecordHolds = { ...EMPTY, firstName: 'Moses', promises: [{ id: 'p1', table: 'commitment', text: 'Fix the nine tanks.', status: 'UNKNOWN', checkIn: 'Tanks', madeOn: 'Monday 28 December' }] };
    const news = [{ about: 'p1', says: 'Moses says he has fixed two more of the nine tanks.', kind: 'PROGRESS' }];
    expect(theVerdictMadeSafe({ holds: ['p1'], verdict: 'new_fact', found: 'x', news }, moses)).toMatchObject({ verdict: 'backed', news });
  });
});
