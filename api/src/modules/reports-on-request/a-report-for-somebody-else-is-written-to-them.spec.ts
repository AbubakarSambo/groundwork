/**
 * A REPORT FOR SOMEBODY ELSE IS WRITTEN TO THEM (the tutorial film, 31 December 2026). Adam asked for a progress report "for our client meeting on
 * Monday". The Word file was written to Adam, and told his client who had not answered a check-in, that Zainab may not have flagged a delay, and
 * "None, Hauwa Lawal's word only". It asked Tunde for one update three times, and said "One pattern runs across the year" on day five.
 */
import { NOBODYS_PRONOUN_IS_GUESSED } from '../assistant/a-message-is-carried.prompt';
import { theHeadingsOf, theReportAsBlocks, theReportAsSlides, theReportByEmail, theReportInTheChat, theReportOnWhatsApp } from './the-report-files';
import { THE_OUTLINE_PROMPT, THE_OUTLINE_SCHEMA, WHO_READS_THE_REPORT, theOutlineAsked, theTitleWithItsPeriod, type ASource } from './the-report-on-request';
import { FRAME_THE_REPORT_PROMPT, READ_ACROSS_PROMPT, WRITE_A_SECTION_PROMPT, aSectionAsked, theFrameAsked, theReportPutTogether, type TheWrittenReport } from './writing-the-report';

const on = new Date('2027-01-08T09:00:00Z');
const checkIn: ASource = { id: 'checkin:g', kind: 'check_in', name: 'Farmer Savings Study', label: 'the check-in "Farmer Savings Study"', text: '' };
const forWhom = (readBy: string | null): TheWrittenReport => ({
  title: 'Farmer Savings Study progress report', readBy, recordStarts: "Your organisation's record starts on 4 January 2027.",
  summary: [{ text: 'The team reports that the questionnaire is finished', sources: [checkIn] }, { text: 'The study is ahead of plan', sources: [] }],
  knowFirst: [{ text: 'Tunde Ade has not answered the check-in', sources: [checkIn] }],
  patterns: [{ text: 'Equipment has been late twice', sources: [checkIn] }],
  sections: [{ heading: 'Fieldwork starts on Wednesday 13 January', blocks: [{ line: { text: 'The tablets arrive on Tuesday 12 January', sources: [checkIn] } }, { table: { title: 'The work', columns: ['Work', 'Status'], rows: [['Questionnaire', 'Finished']], sources: [checkIn] } }] }],
  decisions: [{ text: 'Decide whether to hire a second supplier', when: 'this week', sources: [checkIn] }],
  gaps: [{ gap: "The questionnaire rests only on Hauwa Lawal's word", limits: '', recordsNeeded: 'the finished questionnaire', who: 'Hauwa Lawal', beforeFinal: true, sources: [checkIn] }],
  register: [{ id: 'A1', action: 'Send the training records', area: '', owner: 'Zainab Musa', due: '', priority: 'High', amount: '', evidence: '', sources: [checkIn] }],
  evidence: [], sources: [checkIn],
});
const INTERNAL = ['has not answered', 'late twice', 'second supplier', "Hauwa Lawal's word", 'training records', 'the check-in', 'ahead of plan', 'unverified', 'Your organisation'];
const words = (x: unknown) => JSON.stringify(x).replace(/\\"/g, '"');

describe('a report asked for on behalf of somebody else', () => {
  it('its document, in Word, PDF and slides, holds the work and nothing kept for the person who asked', () => {
    for (const said of [words(theReportAsBlocks(forWhom('the client'), on)), words(theReportAsSlides(forWhom('the client'), on))]) {
      for (const kept of ['questionnaire is finished', 'Fieldwork starts on Wednesday 13 January', 'Questionnaire']) expect(said).toContain(kept);
      for (const x of INTERNAL) expect(said).not.toContain(x);
    }
  });

  it('and the person who asked reads all of it in the chat, the email and on WhatsApp, before sharing it', () => {
    const w = forWhom('the client');
    const went = { emailedTo: 'adam@brightwater-demo.test', sentHere: [] };
    const chat = theReportInTheChat(w, { on, documents: 0, channel: 'chat', formats: ['docx', 'xlsx'], went });
    expect(chat).toContain('Here is the report for the client, "Farmer Savings Study progress report"');
    for (const said of [chat, theReportByEmail(w, { documents: 0, lead: null, formats: ['docx', 'xlsx'] }).html.replace(/&#39;|&rsquo;/g, "'"), theReportOnWhatsApp(w, ['docx', 'xlsx'], went)]) {
      expect(said).toContain('Before you share it with the client, please read this. It is for you, and it is not in the report.');
      for (const x of ['has not answered', 'late twice', 'second supplier', "Hauwa Lawal's word", 'ahead of plan', 'do not send it on with the report']) expect(said).toContain(x);
      expect(said.split('has not answered').length).toBe(2);
    }
  });

  it('one they asked for themselves keeps every part in the document, as before', () => {
    const said = words(theReportAsBlocks(forWhom(null), on));
    for (const x of ['has not answered', 'late twice', 'second supplier', "Hauwa Lawal's word", 'training records', 'the check-in']) expect(said).toContain(x);
    expect(theReportInTheChat(forWhom(null), { on, documents: 0, channel: 'chat', went: { emailedTo: null, sentHere: [] } })).not.toContain('Before you share it');
  });

  it('the reader is worked out at the outline and told to every writer, by one rule', () => {
    for (const p of [THE_OUTLINE_PROMPT, WRITE_A_SECTION_PROMPT, FRAME_THE_REPORT_PROMPT]) expect(p.split(WHO_READS_THE_REPORT)).toHaveLength(2);
    expect(WHO_READS_THE_REPORT).toContain(NOBODYS_PRONOUN_IS_GUESSED);
    expect(THE_OUTLINE_SCHEMA.input_schema.properties).toHaveProperty('readBy');
    const a = { today: on, who: 'Adam Yusuf', readBy: 'the client', asked: 'A report', across: null, index: [] };
    for (const said of [aSectionAsked({ ...a, outline: [], heading: 'Work', readings: [] }), theFrameAsked({ ...a, sections: [] })]) {
      expect(said).toContain('Who asked for it: Adam Yusuf\nWho reads it: the client');
      expect(said).not.toContain('Who asked for it, and reads it');
    }
    expect(theOutlineAsked({ asked: 'A report', said: [], outline: [{ heading: 'Work', sourceIds: [] }], readBy: 'the client', sources: [] })).toContain('Read by: the client');
    expect(theTitleWithItsPeriod('Progress report', null, 'Brightwater', 'the client')).toBe('Progress report from Brightwater');
  });
});

describe('each thing is told once, and a pattern is something that came back', () => {
  it('the same action asked for by three sections is kept once', () => {
    const update = { action: 'Send a progress update', owner: 'Tunde Ade', sourceIds: ['C1'] };
    const sections = [{ heading: 'Work', raw: { register: [update] } }, { heading: 'Risks', raw: { register: [{ ...update, action: 'Submit an update' }, { action: 'Call the supplier', owner: 'Zainab Musa', sourceIds: ['C1'] }] } }];
    expect(theFrameAsked({ today: on, asked: 'A report', sections, across: null, index: [] })).toContain('THE ACTIONS\nA1: Send a progress update Owner: Tunde Ade\nA2: Submit an update Owner: Tunde Ade');
    expect(theReportPutTogether({ sameAction: ['A2'] }, sections).register.map((r: any) => [r.id, r.action])).toEqual([['A1', 'Send a progress update'], ['A2', 'Call the supplier']]);
  });

  it('the heading of the patterns says nothing of a year, and one event is never a pattern', () => {
    expect(theHeadingsOf(forWhom(null)).patterns).toBe('One pattern keeps coming back on the record');
    for (const p of [READ_ACROSS_PROMPT, FRAME_THE_REPORT_PROMPT]) { expect(p).toContain('omething seen once is never a pattern'); expect(p).not.toContain('whole year'); }
  });
});
