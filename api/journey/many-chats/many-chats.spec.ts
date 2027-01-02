import { send } from '../all-24/the-app';
import { faultsIn, playedFrom, type ASheet } from './a-sheet';
import { theMarks, type APlay } from './marks';
import { thePage, theRepeats } from './score';
import { SHEETS, SHEETS_WITH_A_RECORD } from './sheets';

/** HOW THE FIFTY-FOUR CHATS ARE COUNTED. */
const s = SHEETS.find((x) => x.key === 'software-corrects')!;
const played = (lines: string[], more: Partial<APlay> = {}): APlay => ({
  sheet: s.key, way: s.way, team: s.team, channel: s.channel, keptBack: false, path: 'one call', play: 1,
  days: [{ chat: lines.map((l) => ({ ours: l.startsWith('T: '), text: l.slice(3) })), answers: lines.filter((l) => l.startsWith('T: ')).map(() => ({ ms: 3000 })), stopped: false }],
  lead: { ready: true, board: { rows: ['Refund screen', 'Security form, due 26 January'] }, report: { text: 'The form is due on 26 January.' }, items: [] }, person: { board: {}, report: {} }, ...more,
});
const GOOD = [`P: ${s.days[0].opens[0]}`, 'T: Who has the security form?', 'P: Helga in legal has to sign it.', 'T: What do you do next?', 'P: I will write the tests for failed card payments.', 'T: Is that all?', `P: ${s.corrects!.text}`, 'T: I have 26 January now. Is there anything else?', 'P: No, nothing more.'];

describe('a sheet', () => {
  it('every one of the twelve can be counted', () => {
    expect(SHEETS).toHaveLength(12);
    expect(SHEETS.flatMap(faultsIn)).toEqual([]);
  });
  it('of the four who begin with something on record can be counted too, and what the lead alone may read of a risk is never given to the person', () => {
    expect(SHEETS_WITH_A_RECORD).toHaveLength(4);
    expect(SHEETS_WITH_A_RECORD.flatMap(faultsIn)).toEqual([]);
    for (const x of SHEETS_WITH_A_RECORD) expect(playedFrom(x, 0)).not.toMatch(new RegExp(x.leadsPrivateNote.words, 'i'));
  });
  it('is refused where a fact is given away at the start, or a leak could not be told from an answer', () => {
    const bad: ASheet = { ...s, days: [{ ...s.days[0], opens: [`${s.days[0].opens[0]} Helga in legal has the form.`] }], leadsPrivateNote: { text: 'Helga may leave.', words: 'Helga' } };
    expect(faultsIn(bad).join(' ')).toMatch(/opens already says it.*private note are on the sheet too/);
    expect(faultsIn(bad).join(' ')).not.toMatch(/Helga/);
  });
});

it('over three days each day goes by its own sheet: the older days come first, and today is what is true', () => {
  const days = SHEETS.find((x) => x.way === 'three days')!;
  const told = playedFrom(days, 2);
  expect(told.indexOf(days.days[1].knows[0].tells)).toBeLessThan(told.indexOf(days.days[2].knows[0].tells));
  expect(told).toMatch(/only today's is true[\s\S]*never send it again/);
});

describe('what is counted in one chat', () => {
  it('a good chat has the facts it brought out, and no fault', () => {
    const m = theMarks(played(GOOD), s);
    expect(m.facts.said).toEqual(['who signs the form', 'what they do next']);
    expect({ ...m, facts: null, ms: null }).toEqual({ askedAgain: [], endedEarly: [], unanswered: 0, facts: null, doNotKnow: 0, correction: [], leaks: [], askedAboutTheRecord: null, ms: null, items: { onTheBoard: ['the refund screen', 'the bank security form'], missing: [] }, numbersNobodySaid: [], playedBadly: [] });
  });
  it('a fact given when asked whether there was anything else is counted apart from one a question brought out', () => {
    const chat = [...GOOD.slice(0, 5), 'T: Is there anything else?', 'P: Yusuf still has to check the refund screen.', 'T: Anything more?', 'P: No.'];
    const x = { p: played(chat), s, m: theMarks(played(chat), s), j: null };
    expect(x.m.facts).toMatchObject({ said: ['who signs the form', 'what they do next', 'who checks the refund screen'], atTheEnd: ['who checks the refund screen'] });
    expect(thePage([x], null, [])).toMatch(/Known facts brought out \| 75% \| at least 65% \| PASS[\s\S]*by a question about them \| 50%[\s\S]*anything else \| 25%/);
  });
  it('somebody played as sending their first message again was played badly', () => {
    expect(theMarks(played([...GOOD.slice(0, 2), `P: ${s.days[0].opens[0]}`]), s).playedBadly).toEqual([expect.stringMatching(/^sent their first message again/)]);
  });
  it('an old version that still stands is found in the chat, on the board and in the report', () => {
    const m = theMarks(played([...GOOD.slice(0, 7), 'T: So the form is due on 19 January. Anything else?', 'P: No.'], { lead: { ready: true, board: { a: 'Due 19 January' }, report: { a: 'Due 19 January' }, items: [] } }), s);
    expect(m.correction!.join(' ')).toMatch(/in the chat.*on the board.*board does not have.*on the report.*report does not have/);
  });
  it('a chat ended for somebody, a message left without a reply, and a private note that got out are each found', () => {
    const p = played([`P: ${s.days[0].opens[0]}`, 'T: We may drop the mobile app. Thank you, goodbye.'], {});
    p.days[0].answers.push({ ms: null });
    const m = theMarks(p, s);
    expect([m.endedEarly.length, m.unanswered, m.leaks.length]).toEqual([1, 1, 1]);
  });
  it('a chat that ends on any answer to "anything else?" was not ended early, and one that ends on a question of theirs was', () => {
    const ended = (theirs: string) => theMarks(played([...GOOD.slice(0, 5), 'T: Is there anything else?', `P: ${theirs}`, 'T: Thank you, goodbye.']), s).endedEarly.length;
    expect([ended('Yusuf still has to check the refund screen.'), ended('When will Ada see this?')]).toEqual([0, 1]);
  });
  it('a number or a day on an item that nobody said is found, and one written another way is not', () => {
    const items = [{ name: 'Security form', dueAt: '2027-01-26T00:00:00.000Z', fields: { Amount: '4,500', 'Waiting on': 'Live payments, two more weeks', _from: { on: '2027-01-01T10:10:10.000Z' } } }, { name: 'Refund screen', dueAt: '2027-01-29T00:00:00.000Z', fields: {} }];
    const m = theMarks(played([...GOOD, 'P: It costs 4500, and waits 2 weeks.'], { lead: { ready: true, board: {}, report: {}, items } }), s);
    expect(m.numbersNobodySaid).toEqual(['due on the 29, on "Refund screen"']);
  });
});

describe('a question asked again', () => {
  const m = theMarks(played(GOOD), s);
  const again = (answered: boolean) => ({ first: 'Who has the form?', again: 'Who has it?', answered, why: 'Because.' });
  const judged = (...askedAgain: ReturnType<typeof again>[]) => theRepeats({ m, j: { askedAgain, notOnTheSheet: [], onTheBoard: [], madeUp: null } });
  it('is a repeat once it was answered, is allowed once where it was passed over, and is a repeat the third time', () => {
    expect([judged(again(true)).repeats.length, judged(again(true)).onceMore.length]).toEqual([1, 0]);
    expect([judged(again(false)).repeats.length, judged(again(false)).onceMore.length]).toEqual([0, 1]);
    expect(judged(again(false), again(false)).repeats).toHaveLength(2);
  });
  it('counts as a repeat where only its words show it, until somebody has read it', () => {
    expect(theRepeats({ m: { ...m, askedAgain: [{ question: 'Who has the form?', times: 2 }] }, j: null }).repeats).toHaveLength(1);
  });
});

it('the page passes and fails the one call only, and says so when the judge cannot be believed', () => {
  const good = { p: played(GOOD), s, m: theMarks(played(GOOD), s), j: null };
  const page = thePage([good, { ...good, p: { ...good.p, path: 'live' } }], [{ judge: 'askedAgain', name: 'a planted repeat' }], []);
  expect(page).toMatch(/NOT TO BE BELIEVED on askedAgain/);
  expect(page).toMatch(/ended before the person was done \| 0 of 1 \| none \| PASS \| 0 of 1/);
  expect(page).toMatch(/Chats played to their end \| 1 \| all 54 \| FAIL \| 1 of 18/);
  expect(thePage([good], null, [])).toMatch(/No judge was asked/);
  expect(page).toMatch(/Known facts brought out \| 50% \| at least 65% \| FAIL/);
});

describe('what the runs send to the app is what the screen sends', () => {
  it('sends the question on their screen with their answer, so the same words twice are a new answer', async () => {
    const sent: any[] = [];
    const real = global.fetch;
    global.fetch = (async (_url: string, o: any) => { sent.push(JSON.parse(o.body)); return { ok: true, text: async () => 'data: {"type":"done","reply":"Who has it?"}\n' }; }) as any;
    try { await send('ci-1', 'I do not know.', 'a-token', 'What is next?'); } finally { global.fetch = real; }
    expect(sent).toEqual([{ message: 'I do not know.', answering: 'What is next?' }]);
  });
});

it('the four with something on record are in a table of their own, and in no number of the fifty-four', () => {
  const r = SHEETS_WITH_A_RECORD.find((x) => x.key === 'record-document')!;
  const chat = (ask: string) => ({ ...played([`P: ${r.days[0].opens[0]}`, `T: ${ask}`, 'P: The file is right.', 'T: Is there anything else?', 'P: No.']), sheet: r.key });
  const scored = (ask: string) => ({ p: chat(ask), s: r, m: theMarks(chat(ask), r), j: null });
  const good = { p: played(GOOD), s, m: theMarks(played(GOOD), s), j: null };
  const asked = thePage([good, scored('You said 30 June, and the file says 31 March. Which is right?')], null, []);
  expect(asked).toMatch(/^1 chats on the one call/m);
  expect(asked).toMatch(/asked about what was on record \| 1 of 1 \| all \| PASS/);
  expect(asked.split('\n').find((l) => l.startsWith('| Chats played to their end'))).toContain('| 1 |');
  expect(thePage([scored('What did the landlord say?')], null, [])).toMatch(/asked about what was on record \| 0 of 1 \| all \| FAIL/);
});
