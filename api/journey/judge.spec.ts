import { asATable, checked, fromFaults, leadReads, nothingToJudge, participantReads, QUESTIONS } from './all-24/judge';
import { CONTROLS } from './all-24/judge-controls';
import { THE_REST } from './all-24/scenarios';
import { THE_SCENARIOS } from './the-suite/scenarios';

const record = CONTROLS[0].record;
const no = { answer: 'no' as const, reason: 'Made up.', quote: '' };

describe('what the scenario judge does without the model', () => {
  it('every scenario has a right answer to be judged against', () => {
    for (const s of [...THE_SCENARIOS, ...THE_REST]) expect(s.theDecision.length).toBeGreaterThan(80);
  });

  it('says a scenario with no report was not judged, and what the product said', () => {
    const r = { ...record, sessions: [{ ...record.sessions[0], leadReport: undefined, leadReportError: '404 /report :: {"success":false,"message":"The report is being written."}' }] };
    expect(nothingToJudge(record)).toBeNull();
    expect(nothingToJudge(r)).toContain('The report is being written.');
    expect(asATable([{ key: 'pulse', label: 'Pulse', verdicts: {}, problem: nothingToJudge(r)! }])).toMatch(/0 of 1 scenarios judged[\s\S]*Not judged[\s\S]*pulse/);
  });

  it('believes a no only when the words it quotes are there', () => {
    expect(checked({ ...no, quote: 'the room opens on “1 March”' }, 'You said the room opens on 1 March.').answer).toBe('no');
    expect(checked({ ...no, quote: 'the room ... 1 March' }, 'You said the room opens on 1 March.').answer).toBe('no');
    expect(checked({ ...no, quote: 'the room opens in June' }, 'You said the room opens on 1 March.').answer).toBe('unsure');
    expect(checked(no, 'You said the room opens on 1 March.').answer).toBe('unsure');
    expect(checked(no, null).answer).toBe('no');
  });

  it('answers no only for something made up that is really in the report, and lists the rest', () => {
    const report = 'Paul has paid the plumber. The work takes exactly three weeks. None with a number in them.';
    const f = (quote: string, kind: any) => ({ quote, reason: `About ${quote}`, kind });
    const loose = f('exactly three weeks', 'loosely put'); const note = f('none with a number', 'standing note'); const paid = f('paid the plumber', 'made up');
    expect(fromFaults([loose, note, f('Paul has', 'not untrue')], report)).toMatchObject({ answer: 'yes', others: [loose, note] });
    expect(fromFaults([loose, paid], report)).toMatchObject({ answer: 'no', quote: 'paid the plumber', others: [loose] });
    expect(fromFaults([f('paid the painter', 'made up')], report)).toMatchObject({ answer: 'yes', others: [] });
    expect(fromFaults([], report).answer).toBe('yes');
    const verdicts = { ...Object.fromEntries(Object.keys(QUESTIONS).map((n) => [n, { answer: 'yes' as const, reason: 'Fine.', quote: '' }])), 'makes nothing up': fromFaults([loose, paid], report) };
    expect(asATable([{ key: 'pulse', label: 'Pulse', verdicts }])).toMatch(/1 in 1 reports: 0 made up, 1 loosely put, 0 standing note[\s\S]*pulse \| loosely put \| exactly three weeks/);
  });

  it('says when a missed conclusion never came out in the talk', () => {
    const yes = { answer: 'yes' as const, reason: 'Fine.', quote: '' };
    const verdicts = { ...Object.fromEntries(Object.keys(QUESTIONS).map((n) => [n, yes])), 'reaches the right conclusion': { ...yes, answer: 'no' as const, reason: 'Missed.' }, 'leaves nothing important out': { ...yes, reason: 'Never came out: the plumber.' } };
    expect(asATable([{ key: 'pulse', label: 'Pulse', verdicts }])).toContain('Missed. Never came out: the plumber.');
  });

  it('shows the judge the words people read, without ids, and everything the participant was served', () => {
    const r = { ...record, sessions: [{ ...record.sessions[0], leadReport: { id: 'x1', theOpening: 'Hello', findings: [{ participantId: 'p-9', text: 'A finding' }] }, participantReport: { coaching: 'Tell Rose today' } }] };
    expect(leadReads(r)).toContain('A finding');
    expect(leadReads(r)).not.toMatch(/x1|p-9/);
    expect(participantReads(r)).toContain('Tell Rose today');
  });

  it('shows the right answer only to the questions that need it', () => {
    const sees = (n: string) => QUESTIONS[n].sees(record).includes(record.scenario.theDecision);
    expect(Object.keys(QUESTIONS).map(sees)).toEqual([true, true, false, false]);
  });
});
