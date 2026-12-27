import { NOTHING_NEEDS_YOU, theSalesDirectMorning, theMorningSaysOnlyThatNothingNeedsYou, theTargetLines, withNothingNeedsYou } from './the-direct-morning';

/** The lead's morning letter, 17 November end-to-end check: "0 of 30 sold, 30 short of 30" for a team nobody counted, and 42 letters saying nothing needs her. */
describe('the target line of a team nobody has counted a sale for', () => {
  const board = { objectives: [{ name: 'The team sells 30', target: 30, count: 0, ownerParticipantId: null }], workRecords: [] };
  it('says the target and that nothing is counted, never "0 of 30 sold"', () => {
    const t = theTargetLines(board, new Date('2026-10-20T07:00:00Z'), 'Africa/Nairobi');
    expect(t.lines[0].text).toBe('The team’s goal is “The team sells 30”, and nothing is counted against it yet.');
    expect(t.gap).toBeNull();
  });

  /* Run 4, 18 November: every one of 32 letters said "0 of 30 sold, 30 short, and no open deal covers any of it" while Asha, Joel and Sam said 25, 27 and 29. */
  /* Cycle 6, 18 November: what each person said is kept beside the target (saidBy), not as a count on a made-up aim of theirs. */
  const taaSolar = {
    objectives: [
      {
        name: 'The team sells 30 lanterns', target: 30, count: 0, ownerParticipantId: null, fromTheDeals: { counts: 'units', sold: 0, proven: 0, shown: 0, says: '0 sold' },
        saidBy: [
          { participantId: 'p-asha', name: 'Asha Wanjiru', said: 'I sold 25 lanterns last week.', says: 'Asha Wanjiru said on Monday 7 December, I sold 25 lanterns last week. It is not counted until it is shown.' },
          { participantId: 'p-joel', name: 'Joel Otieno', said: 'I sold 27 lanterns last week.', says: 'Joel Otieno said on Monday 7 December, I sold 27 lanterns last week. It is not counted until it is shown.' },
          { participantId: 'p-sam', name: 'Sam Kimani', said: 'I sold 29 lanterns last week.', says: 'Sam Kimani said on Monday 7 December, I sold 29 lanterns last week. It is not counted until it is shown.' },
        ],
      },
    ],
    workRecords: [],
  };
  it('says what people said and that none of it is proven, when the board counts nothing from deals', () => {
    const t = theTargetLines(taaSolar, new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi');
    expect(t.lines[0].text).toBe('The team’s goal is “The team sells 30 lanterns”. Asha Wanjiru said on Monday 7 December, I sold 25 lanterns last week. It is not counted until it is shown. Joel Otieno said on Monday 7 December, I sold 27 lanterns last week. It is not counted until it is shown. Sam Kimani said on Monday 7 December, I sold 29 lanterns last week. It is not counted until it is shown.');
    expect(t.gap).toBeNull();
    expect(t.lines[0].text).not.toMatch(/0 of 30|short|no open deal/);
  });
  /* Run 5, 19 November: the real board had one deal row, a shop named in a check-in with no number of units, so "no deal on record" was false and all 18 letters kept the old line. */
  it('is the same line when the board holds a deal that carries no number of units', () => {
    const real = { ...taaSolar, workRecords: [{ section: 'Deal grid', rows: [{ name: 'Mama Njeri stores', kind: 'deal', group: 'possible', stage: null, fields: { 'Decision maker': 'the owner' } }] }] };
    const t = theTargetLines(real, new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi');
    expect(t.lines[0].text).toBe('The team’s goal is “The team sells 30 lanterns”. Asha Wanjiru said on Monday 7 December, I sold 25 lanterns last week. It is not counted until it is shown. Joel Otieno said on Monday 7 December, I sold 27 lanterns last week. It is not counted until it is shown. Sam Kimani said on Monday 7 December, I sold 29 lanterns last week. It is not counted until it is shown.');
    expect(t.gap).toBeNull();
    const bare = theTargetLines({ objectives: [{ name: 'The team sells 30', target: 30, count: 0, ownerParticipantId: null }], workRecords: real.workRecords }, new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi');
    expect(bare.lines[0].text).toBe('The team’s goal is “The team sells 30”, and nothing is counted against it yet.');
  });
  it('says each person\'s latest line as the board serves it, and never reads a stored count as something said', () => {
    const board = {
      objectives: [{
        name: 'The team sells 30 lanterns', target: 30, count: 0, ownerParticipantId: null,
        saidBy: [
          { participantId: 'p-asha', name: 'Asha Wanjiru', said: 'I sold 22.', says: 'Asha Wanjiru said on Monday 7 December, I sold 22. It is not counted until it is shown.' },
          { participantId: 'p-joel', name: 'Joel Otieno', said: 'I sold 27.', says: 'Joel Otieno said on Monday 7 December, I sold 27. It is not counted until it is shown.' },
        ],
      }, { name: 'Sell 30 lanterns a week', target: 30, count: 25, ownerParticipantId: 'p-sam', owner: 'Sam Kimani' }],
      workRecords: [],
    };
    expect(theTargetLines(board, new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi').lines[0].text).toBe('The team’s goal is “The team sells 30 lanterns”. Asha Wanjiru said on Monday 7 December, I sold 22. It is not counted until it is shown. Joel Otieno said on Monday 7 December, I sold 27. It is not counted until it is shown.');
  });
  it('does not put "30 short of 30" in the letter subject', () => {
    const letter = theSalesDirectMorning({
      groundId: 'g', label: 'Taa Solar sales', board: taaSolar, people: [], hers: new Set(), account: { waits: [], items: [], people: [], asOf: new Date('2026-12-14T07:00:00Z') } as any, deals: [], carried: [], sales: [], lastCheckIn: {}, firstOpened: {}, lines: [],
      now: new Date('2026-12-14T07:00:00Z'), zone: 'Africa/Nairobi',
    } as any);
    expect(letter.subjectAfterTheName).not.toMatch(/short of/);
    expect(JSON.stringify(letter.parts)).toContain('It is not counted until it is shown.');
  });
});

describe('a morning that only says nothing needs the lead', () => {
  const part = (key: any, lines: any[]) => ({ key, heading: key, lead: '', lines });
  const morning = (parts: any[]) => ({ groundId: 'g', label: 'x', kind: 'sales', parts, subjectAfterTheName: '' } as any);
  it('is not sent', () => {
    const { parts } = withNothingNeedsYou([part('target', [{ text: 'The team target is 30, and nothing is counted against it yet.', rank: 0 }]), part('needsYou', []), part('closing', []), part('team', [{ text: 'Peter has not checked in today.', rank: 10, boardOnly: true }])]);
    expect(parts.find((p) => p.key === 'needsYou')!.lines[0].text).toBe(NOTHING_NEEDS_YOU);
    expect(theMorningSaysOnlyThatNothingNeedsYou(morning(parts))).toBe(true);
  });
  it('is sent when somebody needs her, or something is about to close', () => {
    expect(theMorningSaysOnlyThatNothingNeedsYou(morning([part('needsYou', [{ text: 'Joseph needs your yes.', rank: 1 }])]))).toBe(false);
    expect(theMorningSaysOnlyThatNothingNeedsYou(morning([part('needsYou', [{ text: NOTHING_NEEDS_YOU, rank: 1 }]), part('closing', [{ text: 'Round 3 closes today.', rank: 1 }])]))).toBe(false);
  });

  /* Run 8, 22 November: 21 of 43 letters read "0 of 30 sold, 30 short, and no open deal covers any of it" because a deal held units, while Sam and Asha said 11 and 10. */
  it('says what people said beside the target when a deal holds units but nothing is counted as sold', () => {
    const board = {
      objectives: [{
        name: 'The team sells 30 lanterns', target: 30, count: 0, ownerParticipantId: null, fromTheDeals: { counts: 'units', sold: 0, proven: 0, shown: 0, says: '0 sold' },
        saidBy: [
          { participantId: 'p-sam', name: 'Sam Otieno', said: 'I sold 11 this week.', says: 'Sam Otieno said on Monday 7 December, I sold 11 this week. It is not counted until it is shown.' },
          { participantId: 'p-asha', name: 'Asha Mohamed', said: 'I sold 10 this week.', says: 'Asha Mohamed said on Monday 7 December, I sold 10 this week. It is not counted until it is shown.' },
        ],
      }],
      workRecords: [{ section: 'Deal grid', rows: [{ name: 'Mama Njeri stores', kind: 'deal', group: 'possible', stage: null, fields: { Units: '8' } }] }],
    };
    const t = theTargetLines(board, new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi');
    expect(t.lines[0].text).toBe('The team’s goal is “The team sells 30 lanterns”. Sam Otieno said on Monday 7 December, I sold 11 this week. It is not counted until it is shown. Asha Mohamed said on Monday 7 December, I sold 10 this week. It is not counted until it is shown.');
    expect(t.lines[0].text).not.toMatch(/0 of 30|short|no open deal/);
  });
  it('still says the count, with what people said after it, when something is counted as sold', () => {
    const board = {
      objectives: [{
        name: 'The team sells 30 lanterns', target: 30, count: 5, ownerParticipantId: null, fromTheDeals: { counts: 'units', sold: 5, proven: 5, shown: 5, says: '5 sold' },
        saidBy: [
          { participantId: 'p-sam', name: 'Sam Otieno', said: 'I sold 11 this week.', says: 'Sam Otieno said on Monday 7 December, I sold 11 this week. It is not counted until it is shown.' },
          { participantId: 'p-asha', name: 'Asha Mohamed', said: 'I sold 10 this week.', says: 'Asha Mohamed said on Monday 7 December, I sold 10 this week. It is not counted until it is shown.' },
        ],
      }],
      workRecords: [],
    };
    const t = theTargetLines(board, new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi');
    expect(t.lines[0].text).toMatch(/^5 of 30 sold, 5 paid, 25 short, and no open deal covers any of it\. Sam Otieno said on Monday 7 December, I sold 11 this week\. It is not counted until it is shown\. Asha Mohamed said on Monday 7 December, I sold 10 this week\. It is not counted until it is shown\.$/);
  });
  /* Drop Access, 22 November: the goal changed from freezers to a waitlist, and the freezer deals were read against the waitlist. */
  it('reads no deal against a target the deals do not count, such as a waitlist that took the place of freezers', () => {
    const deals = [{ section: 'Deal grid', rows: [{ name: 'Kilele Hotel', kind: 'deal', group: 'likely', stage: null, fields: { Units: '40' } }] }];
    const waitlist = (count: number) => ({ objectives: [{ name: 'The team is building a waitlist of 50 shops', target: 50, count, ownerParticipantId: null }], workRecords: deals });
    expect(theTargetLines(waitlist(0), new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi').lines[0].text).toBe('The team’s goal is “The team is building a waitlist of 50 shops”, and nothing is counted against it yet.');
    expect(theTargetLines(waitlist(12), new Date('2026-12-14T07:00:00Z'), 'Africa/Nairobi').lines[0].text).toBe('The team’s goal is “The team is building a waitlist of 50 shops”. 12 of 50 so far, with 38 to go.');
  });
  /* Bug N4 (release test, 22 November, final run): "The team target is 15" of a goal of 15 shops each, and the waitlist never named. */
  it('names the goal Wairimu changed to, so "each person" and the waitlist are said, and says when and why it changed as the board does', () => {
    const changed = 'On 22 November the goal changed, because the freezers we sell are out of stock until January. Before that, the goal was the team’s “Freezers sold by the team this quarter”.';
    const board = { objectives: [{ name: 'Each person builds a waitlist of 15 shops by 31 December', target: 15, count: 0, ownerParticipantId: null, changed }], workRecords: [{ section: 'Deal grid', rows: [{ name: 'Kilele Hotel', kind: 'deal', group: 'likely', stage: null, fields: { Units: '40' } }] }] };
    const text = theTargetLines(board, new Date('2026-11-23T07:00:00Z'), 'Africa/Nairobi').lines[0].text;
    expect(text).toBe(`The team’s goal is “Each person builds a waitlist of 15 shops by 31 December”, and nothing is counted against it yet. ${changed}`);
    expect(text).not.toMatch(/The team target is 15/);
  });
});
