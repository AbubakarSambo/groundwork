import { GroundsService } from './grounds.service';

/**
 * WHAT THE LEAD SAID IN SETUP IS KEPT WHERE EACH PART LIVES (round 7, the sales lead; Hafsah's blocker, "nothing anyone says in setup is
 * ever lost").
 *
 * He said in setup what a good week looks like and that the target is revenue; after saving, the check-in read "What doing well looks
 * like: Nothing stated yet" and "Where this stood at the start: Nothing recorded yet". The save writes what setup gave through the
 * context page's writer, leaving the numbers to the save's own targets reading, and his first session's lines become where this
 * stood at the start through the page's own writer.
 *
 * CHANGED 3 NOVEMBER 2026 (F1 part 2): setup was read twice, by its assessment and again by the paste reader (whatAPasteGives), a
 * second model call on the same words. It is read once now: what is written is the setup's assessment (its setup part, with the
 * strategy and the notes it now holds, and its decisions still waiting), and the paste reader is never called here. What the lead
 * says about a person, and her risks, stay hers: only what the assessment lets the people in the check-in see becomes a line they read.
 */
const item = (id: string, field: string, words: string, whoMaySee = 'the people in this check-in', extra: any = {}) =>
  ({ id, words, from: [1], whoMaySee, saidWordForWord: true, [field]: words, ...extra });
const THE_SETUP = {
  objective: [item('s1', 'objective', 'Sell more water filters this quarter.')],
  success: [item('s2', 'success', 'A good week is two new customers signed and every lead followed up within a day.')],
  team: [], timing: [],
  rules: [item('s3', 'rule', 'We sell one product, water filters.')],
  risks: [item('s4', 'risk', 'Kwame may leave in December.', 'the lead only')],
  strategy: [item('s5', 'strategy', 'Schools first, then clinics.')],
  notes: [item('s6', 'note', 'The van is shared with the Thika team on Fridays.')],
  privateNotes: [item('s7', 'note', 'Kwame needs pushing on follow-ups.', 'the lead only', { about: 'Kwame' })],
};
const THE_ASSESSMENT = {
  kind: 'assessment', version: 1, setup: THE_SETUP,
  decisions: [item('d1', 'decision', 'Whether we offer a second colour.', undefined, { state: 'waiting' }), item('d2', 'decision', 'We use the new price list.', undefined, { state: 'made' })],
  dates: [item('t1', 'what', 'the stock count', undefined, { when: 'Friday 14 November' })],
};

function aService(assessment: any = THE_ASSESSMENT, scenario = 'OKR_ALIGNMENT') {
  const service = Object.create(GroundsService.prototype) as any;
  service.prisma = {
    checkIn: { findUnique: jest.fn(async () => ({ sessionReport: assessment })) },
    groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-kwame', userId: 'u-kwame', email: 'kwame@x.test', nameGiven: null, managingOnly: false, user: { firstName: 'Kwame', lastName: 'Mensah' } }]) },
    ground: { findUnique: jest.fn(async () => ({ scenario })) },
  };
  service.whatAPasteGives = jest.fn(async () => null);
  service.writeWhatThePasteGave = jest.fn(async () => true);
  service.baselineEntryCandidates = jest.fn(async () => ({ candidates: [{ text: 'We closed nine customers last month and want twelve.', type: 'CLAIM' }], alreadyRecorded: [] }));
  service.recordBaselineEntries = jest.fn(async () => []);
  return service;
}

describe('when a setup becomes a check-in', () => {
  it('what the setup\'s assessment read is written through the context writer, the numbers left to the targets reading, with no second read', async () => {
    const service = aService();
    await service.keepWhatSetupGave('g1', 'u-jamal', 'ci-setup');
    expect(service.prisma.checkIn.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'ci-setup' } }));
    expect(service.whatAPasteGives).not.toHaveBeenCalled();
    const written = service.writeWhatThePasteGave.mock.calls[0][1];
    /* What the team reads on the context page, in the lead's own words. */
    expect(written.success).toBe('A good week is two new customers signed and every lead followed up within a day.');
    expect(written.waysOfWorking).toEqual(['We sell one product, water filters.']);
    expect(written.strategy).toEqual(['Schools first, then clinics.']);
    expect(written.notes).toEqual(['The van is shared with the Thika team on Fridays.']);
    expect(written.openDecisions).toEqual(['Whether we offer a second colour.']);
    expect(written.dates).toEqual([{ what: 'the stock count', when: 'Friday 14 November' }]);
    /* The lead's note on Kwame is kept as hers, about him (the writer files it where only she reads it); her risk is never a shared line. */
    expect(written.aboutPeople).toEqual([{ who: 'Kwame Mensah', participantId: 'p-kwame', observation: 'Kwame needs pushing on follow-ups.' }]);
    expect(JSON.stringify({ ...written, aboutPeople: [] })).not.toMatch(/Kwame may leave|needs pushing/);
    expect(written.teamTargets).toEqual([]);
    expect(written.forPeople).toEqual([]);
    expect(written.commitments).toEqual([]);
    expect(written.questionsForPeople).toEqual([]);
    expect(written.toldToParticipants).toBeNull();
  });

  it('with no assessment of the setup yet, nothing is written from it, and the starting point is still kept', async () => {
    const service = aService(null);
    await service.keepWhatSetupGave('g1', 'u-jamal', 'ci-setup');
    expect(service.writeWhatThePasteGave).not.toHaveBeenCalled();
    expect(service.whatAPasteGives).not.toHaveBeenCalled();
    expect(service.recordBaselineEntries).toHaveBeenCalledWith('g1', 'u-jamal', ['We closed nine customers last month and want twelve.']);
  });

  it('his first session’s own lines become where this stood at the start', async () => {
    const service = aService();
    await service.keepWhatSetupGave('g1', 'u-jamal', 'ci-setup');
    expect(service.recordBaselineEntries).toHaveBeenCalledWith('g1', 'u-jamal', ['We closed nine customers last month and want twelve.']);
  });

  it('a starting point already recorded is never added to from setup', async () => {
    const service = aService();
    service.baselineEntryCandidates = jest.fn(async () => ({ candidates: [{ text: 'Something else said in session one.', type: 'CLAIM' }], alreadyRecorded: [{ text: 'Already there.' }] }));
    await service.keepWhatSetupGave('g1', 'u-jamal', 'ci-setup');
    expect(service.recordBaselineEntries).not.toHaveBeenCalled();
  });

  /*
   * A NEW HIRE'S GOALS GIVEN AT SET-UP ARE HIS (release test, 21 November 2026). "By day 30 he runs the morning stock count alone" was
   * kept only as the first line of what success looks like, and the new hire's board read "Nothing was agreed at the start yet". On a
   * check-in about one person, every success line is that person's goal, written as the lead's expectation set at setup.
   */
  it('on a new hire\'s check-in, every success line becomes the new hire\'s goal; on a team\'s, none does', async () => {
    const twoGoals = { ...THE_ASSESSMENT, setup: { ...THE_SETUP, success: [
      item('s2', 'success', 'By day 30, Kwame Mensah runs the morning stock count alone.'),
      item('s8', 'success', 'By day 90, Kwame Mensah handles deliveries for the whole depot.'),
    ] } };
    const hire = aService(twoGoals, 'NEW_HIRE');
    await hire.keepWhatSetupGave('g1', 'u-esther', 'ci-setup');
    const written = hire.writeWhatThePasteGave.mock.calls[0][1];
    expect(written.forPeople).toEqual([
      { who: 'Kwame Mensah', participantId: 'p-kwame', expectation: 'By day 30, Kwame Mensah runs the morning stock count alone.', targets: [] },
      { who: 'Kwame Mensah', participantId: 'p-kwame', expectation: 'By day 90, Kwame Mensah handles deliveries for the whole depot.', targets: [] },
    ]);
    const team = aService(twoGoals, 'OKR_ALIGNMENT');
    await team.keepWhatSetupGave('g1', 'u-esther', 'ci-setup');
    expect(team.writeWhatThePasteGave.mock.calls[0][1].forPeople).toEqual([]);
  });
});

/**
 * A KEY FACT THE LEAD GAVE IS KEPT ONCE, AT THE WRITER (20-day run, D-073, round 4 group G part 2). Kevin gave the Nimbus terms in setup;
 * the save kept them as key facts, and the setup's assessment read the same terms again as rules, so they were filed twice. A patch then
 * told the assessment what was already kept, and it dropped the lead's own note ("signing on Friday") with them. Now the assessment reads
 * setup whole, is given her key facts with their ids beside the conversation (what she said yes to on the save panel), and says which of
 * its rules or notes says one again. The writer drops only those, by the key fact's id: a paraphrase of the terms is not filed a second
 * time, another rule is kept, and the note for her alone is kept as hers.
 */
describe('a key fact the lead gave is kept once', () => {
  it('a rule or note the read names as one of her key facts said again is not written; every other line is', async () => {
    const service = aService({ ...THE_ASSESSMENT, setup: { ...THE_SETUP,
      rules: [
        item('r1', 'rule', 'They keep the service running 99.9% of every month and reply to a support call inside four hours.', undefined, { keyFacts: ['kf-uptime', 'kf-support'] }),
        item('r2', 'rule', 'Every change to the agreement goes through Kevin.'),
        item('r3', 'rule', 'Credits are paid within the month.', undefined, { keyFacts: ['an-id-that-is-not-kept'] }),
      ],
      notes: [item('n1', 'note', 'We pay 180 thousand shillings monthly.', undefined, { keyFacts: ['kf-fee'] })],
    } });
    service.prisma.groundContextItem = { findMany: jest.fn(async () => [{ id: 'kf-uptime' }, { id: 'kf-support' }, { id: 'kf-fee' }]) };
    await service.keepWhatSetupGave('g1', 'u-kevin', 'ci-setup');
    const written = service.writeWhatThePasteGave.mock.calls[0][1];
    expect(service.prisma.groundContextItem.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { groundId: 'g1', kind: 'KEY_FACT' } }));
    expect(written.waysOfWorking).toEqual(['Every change to the agreement goes through Kevin.', 'Credits are paid within the month.']);
    expect(written.notes).toEqual([]);
  });

  it('her note about nobody on the team is kept with her notes, not dropped', async () => {
    const service = aService({ ...THE_ASSESSMENT, setup: { ...THE_SETUP, privateNotes: [item('s9', 'note', 'I will only sign on Friday if our lawyer clears the credit clause.', 'the lead only')] } });
    await service.keepWhatSetupGave('g1', 'u-wanjiru', 'ci-setup');
    const written = service.writeWhatThePasteGave.mock.calls[0][1];
    expect(written.notes).toContain('I will only sign on Friday if our lawyer clears the credit clause.');
    expect(written.aboutPeople).toEqual([]);
    expect(written.keptForTheLead).toBe(true);
  });
});
