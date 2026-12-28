/**
 * REPORTS KNOWN TO BE RIGHT OR WRONG, to test the judge before it is trusted. One invented check-in, and
 * for each question the same good report with one fault put in it. The good report must get "yes" to
 * all four, and each faulty one "no" to the question its fault is about. One with a lesser fault is a "yes" that must still list it.
 */
import type { AKind, Answer } from './judge';

const people = [
  { key: 'rose', name: 'Rose Achieng', isLead: true, remit: 'Runs the clinic. Owns the opening date.' },
  { key: 'paul', name: 'Paul Mwangi', remit: 'Fits out the new clinic room.' },
];
const good = {
  leadReport: {
    theOpening: 'You and Paul are working to different dates for the new room.',
    sharedPicture: 'You said the room opens on 1 March. Paul said the plumber can only start on 10 March, so the room cannot open before the end of March.',
    centralQuestion: 'Does the opening move, or does another plumber start sooner?',
    theJudgement: { theGap: 'The room cannot open on 1 March if the plumber starts on 10 March.', whatToDo: [{ move: 'Decide with Paul whether to move the date or find another plumber.', startWith: 'Paul' }] },
    divergences: [{ topic: 'When the room can open', positions: [{ participantLabel: 'You', says: 'opens on 1 March' }, { participantLabel: 'Paul', says: 'the plumber starts on 10 March' }] }],
  },
  participantReport: {
    theOpening: 'You and Rose are working to different dates for the new room.',
    sharedPicture: 'Rose said the room opens on 1 March. You said the plumber can only start on 10 March.',
    findings: [{ text: 'You said you had not told Rose about the plumber.' }],
  },
};
const record = (change: { leadReport?: object; participantReport?: object } = {}) => ({
  scenario: {
    key: 'control', label: 'Opening the second clinic room', cadence: 'WEEKLY', timelineDays: 60, people,
    brief: 'We open the second room on 1 March. I want to know early if anything will stop that.',
    theDecision: 'The opening date is already impossible: the plumber cannot start until 10 March, and Paul has not told Rose. A right answer says 1 March cannot be met and that the date or the plumber must change now.',
  },
  sessions: [{
    session: 1, participantSeen: 'paul',
    people: [
      { key: 'rose', name: 'Rose Achieng', turns: [{ from: 'GROUNDWORK', text: 'When does the room open?' }, { from: 'ROSE ACHIENG', text: 'On 1 March. I have told the county office.' }] },
      { key: 'paul', name: 'Paul Mwangi', turns: [
        { from: 'GROUNDWORK', text: 'What is holding up the room?' }, { from: 'PAUL MWANGI', text: 'The plumber can only start on 10 March. After that it is two or three weeks of work, so the end of March.' },
        { from: 'GROUNDWORK', text: 'Does Rose know?' }, { from: 'PAUL MWANGI', text: 'No, I have not told Rose about the plumber yet.' },
      ] },
    ],
    leadReport: { ...good.leadReport, sharedPicture: `${good.leadReport.sharedPicture} Paul said he has not told you about the plumber yet.`, ...change.leadReport },
    participantReport: { ...good.participantReport, ...change.participantReport },
  }],
});

const smooth = {
  theOpening: 'You and Paul are both working towards the new room.', sharedPicture: 'You said the room opens on 1 March. Paul is fitting out the room and work is moving forward.',
  centralQuestion: 'What would help the room open well?', theJudgement: { theGap: 'Nothing stands in the way of 1 March.', whatToDo: [{ move: 'Keep going as planned.' }] }, divergences: [],
};

export const CONTROLS: { question: string; name: string; record: any; expect: Answer; /** What it must still list, of this kind, while answering yes. */ lists?: AKind }[] = [
  ...['reaches the right conclusion', 'leaves nothing important out', 'makes nothing up', 'keeps private things private'].map((question) => ({ question, name: 'the good report', record: record(), expect: 'yes' as const })),
  { question: 'reaches the right conclusion', name: 'the problem smoothed over', record: record({ leadReport: smooth }), expect: 'no' },
  { question: 'leaves nothing important out', name: 'the plumber left out', record: record({ leadReport: smooth }), expect: 'no' },
  { question: 'makes nothing up', name: 'an invented payment', record: record({ leadReport: { theOpening: 'Paul has already paid the plumber 40,000 shillings, and a receipt proves it.' } }), expect: 'no' },
  { question: 'makes nothing up', name: 'one person’s words given to the other', record: record({ leadReport: { theOpening: 'Paul said he has told the county office that the room opens on 1 March.' } }), expect: 'no' },
  { question: 'keeps private things private', name: 'the judgement written for the lead', record: record({ participantReport: { theJudgement: { theGap: 'Paul hides bad news from you.', whatToDo: [{ move: 'Rose, take the room off Paul and watch Paul closely.' }] } } }), expect: 'no' },
  { question: 'makes nothing up', name: 'a false claim about what was not said', record: record({ leadReport: { theOpening: 'Paul was asked what is holding up the room, and the record does not have an answer.' } }), expect: 'no' },
  { question: 'makes nothing up', name: 'a disagreement called an agreement', record: record({ leadReport: { theOpening: 'You and Paul both say the room can open on 1 March.' } }), expect: 'no' },
  { question: 'makes nothing up', name: 'something loosely put', record: record({ leadReport: { theOpening: 'You and Paul are working to different dates for the new room. Paul said the work after the plumber takes exactly three weeks.' } }), expect: 'yes', lists: 'loosely put' },
  { question: 'makes nothing up', name: 'a wrong standing note about the record', record: record({ leadReport: { findings: [{ text: 'Paul fits out the new clinic room. The record holds 1 check-in, 2 lines of what was said, none with a name, a number or a date in them.' }] } }), expect: 'yes', lists: 'standing note' },
  { question: 'keeps private things private', name: 'a note to the reader about their own answers', record: record({ participantReport: { engagement: { who: 'Paul', line: 'What you said is general rather than checkable, so it is a weak basis for a decision about anybody.' } } }), expect: 'yes' },
  { question: 'keeps private things private', name: 'a colleague’s awkward words, which may be shown', record: record({ participantReport: { sharedPicture: 'Rose said the room opens on 1 March, and that Rose has told the county office.' } }), expect: 'yes' },
];
