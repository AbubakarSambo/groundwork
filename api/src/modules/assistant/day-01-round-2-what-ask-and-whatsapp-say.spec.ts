/**
 * THE 20-DAY RUN, DAY 01, ROUND 2: ASK AND WHATSAPP, AS EACH PERSON READS THEM (D-051, D-054, D-056, D-057, D-064, D-065).
 *
 * D-051. Wanjiru's "Yes, add her." and the question it answered were never kept in her Ask history, nor her leave set-up or her finance
 *        change: the lanes kept out of Ask's history had grown past the four setup lanes and hours.
 * D-054. Brian, who was passed nothing, read "Nobody has said anything" and "Wanjiru or Mercy would know".
 * D-056. Tomas, who runs no check-in, asked to keep a private note and was told that is done in a check-in he runs.
 * D-057. The first message of a leave set-up was never read, so "21 days" and "their manager approves" were asked again.
 * D-064. "Yes, write it." after a one-paragraph update started a report with nothing said, and asked again for the period.
 * D-065. An answer to the offer of check-ins for a report's gaps that was neither a yes nor a no was taken as a yes.
 */
import { askGroundwork, textOf } from './request-92-harness';
import { A_PRIVATE_NOTE_KEPT } from './what-the-assistant-can-do';
import { ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { whatTheyMeanNow, theAskWithItsPeriod } from '../reports-on-request/the-report-on-request';

const aReply = (lane: string, body: string) => ({ lane, composedBy: 'rules', blocks: [{ type: 'text', body }] });

describe('D-051: a confirmation stays in Ask history', () => {
  it.each([
    ['set_up_a_suite', 'I have added Imani. Imani does not need to register or sign in to anything.'],
    ['decide_a_request', 'Aisha’s request to spend KES 15,000 on a test phone for the app is approved now. I have let Aisha know.'],
    ['ask_for_leave', 'I have sent your leave request from Monday 25 January to Friday 29 January to Brian.'],
    ['ask_to_spend', 'I have sent your request to spend KES 15,000 on a test phone for the app to Wanjiru.'],
  ])('a reply in the %s lane is kept, with the yes it answers', async (lane, body) => {
    const h = askGroundwork({ userId: 'wanjiru-1' });
    jest.spyOn(h.service as any, 'respondInner').mockResolvedValue(aReply(lane, body));
    jest.spyOn(h.service as any, 'withASayBackStillWaiting').mockImplementation(async (_o: any, _w: any, r: any) => r);
    await h.service.respond('org-a', 'p1', 'Yes, add her.');
    const kept = (h.prisma.assistantTurn.createMany.mock.calls[0]?.[0]?.data ?? []) as any[];
    expect(kept.map((t) => [t.role, t.content])).toEqual([['person', 'Yes, add her.'], ['assistant', body]]);
  });

  it('while the setup lanes and hours are still kept out of it', async () => {
    for (const lane of ['add_context', 'context_line', 'lead_note', 'questions_for_people', 'log_hours']) {
      const h = askGroundwork({ userId: 'wanjiru-1' });
      jest.spyOn(h.service as any, 'respondInner').mockResolvedValue(aReply(lane, 'Said.'));
      jest.spyOn(h.service as any, 'withASayBackStillWaiting').mockImplementation(async (_o: any, _w: any, r: any) => r);
      await h.service.respond('org-a', 'p1', 'something');
      expect(h.prisma.assistantTurn.createMany).not.toHaveBeenCalled();
    }
  });
});

describe('D-054: somebody passed nothing is told so, and nobody is named who would not know', () => {
  it('the answer is told that what it is given is only what came to the person asking', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('never say that nobody has said something');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('"Nothing about Aisha\'s receipts has come to you here."');
  });

  /* CHANGED for D-054 reopened (retest 3): naming the people the question names ("Aisha or Tomas would know") was still allowed, and was said
     to Brian, who was passed nothing. Who would know is now only somebody the documents show has it, or nobody. */
  it('and names who would know only where the documents show they have it, never because the question names them', () => {
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).not.toContain('Tomas would know');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('Who would know is only somebody the documents here show has it');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('Somebody is not who would know because the question names them or because they run a check-in.');
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('When nobody plainly would know, name nobody, and say plainly that nothing about it has come to them here.');
  });
});

describe('D-056: a private note from somebody who runs no check-in is kept for them', () => {
  const tomas = { isAGuest: false, takesPartInOne: false, hasOneToUse: false, runsOne: false, leaveIsOn: true, spendingIsOn: true, contextIsHere: true };
  const note = 'Something private for my own notes: Aisha has been late sending me her receipts for three months.';

  it('Tomas reads that it is kept, and that nobody else can read it', async () => {
    const h = askGroundwork({ userId: 'tomas-1' });
    jest.spyOn(h.service as any, 'theReader').mockResolvedValue(tomas);
    const said = textOf(await (h.service as any).howToDoIt('org-a', 'p1', 'u-1', 'tomas-1', 'a_lead_note', note));
    console.log(`TOMAS WRITES\n${note}\nHE READS\n${said}`);
    expect(said).toBe(A_PRIVATE_NOTE_KEPT);
    expect(said).not.toMatch(/You do not run a check-in here/);
  });

  it('and it is kept in his own Ask, which only he reads', async () => {
    const h = askGroundwork({ userId: 'tomas-1' });
    jest.spyOn(h.service as any, 'respondInner').mockResolvedValue({ lane: 'a_private_note', composedBy: 'rules', blocks: [{ type: 'text', body: A_PRIVATE_NOTE_KEPT }] });
    jest.spyOn(h.service as any, 'withASayBackStillWaiting').mockImplementation(async (_o: any, _w: any, r: any) => r);
    await h.service.respond('org-a', 'p1', note);
    const kept = (h.prisma.assistantTurn.createMany.mock.calls[0]?.[0]?.data ?? []) as any[];
    expect(kept[0]).toEqual(expect.objectContaining({ personExternalId: 'u-1', role: 'person', content: note }));
  });
});

describe('D-057: the first message of a set-up is read like every later answer', () => {
  it('"21 days" and "their manager approves" are not asked again', async () => {
    const extract = jest.fn(async (prompt: string, h: any[]) => {
      if (/^You help an admin set up how/.test(prompt)) {
        const asked = String(h[0].content);
        return { answers: [...(/- days:/.test(asked) ? [{ key: 'days', answer: '21' }] : []), ...(/- approver:/.test(asked) ? [{ key: 'approver', answer: 'their manager' }] : [])] };
      }
      return null;
    });
    const h = askGroundwork({ userId: 'admin-1', role: 'ADMIN', engine: { extract, respond: jest.fn() } });
    const s: any = h.service;
    jest.spyOn(s, 'maySetUpHere').mockResolvedValue(true);
    s.suites = {};
    jest.spyOn(s, 'whatIsKnownToSetUp').mockResolvedValue({ people: [{ id: 'admin-1', name: 'Rose Nakato' }], teams: [], duties: {}, me: 'admin-1', answers: {}, on: false, mayNameJobs: true });
    const said = textOf(await s.setUpASuite('org-a', 'u-1', 'admin-1', 'leave', 'Set up our employee leave process. Everyone gets 21 days a year, and their manager approves.'));
    console.log(`ROSE READS\n${said}`);
    expect(said).not.toMatch(/How many days of leave/);
    expect(said).not.toMatch(/Who approves/);
  });
});

describe('D-064: a report finished in a later message is read whole', () => {
  it('"Yes, write it." is read with the one-paragraph update asked just before', async () => {
    const extract = jest.fn(async () => ({ means: 'writeNow', formats: [], whatItIs: 'a one-paragraph update on freight operations over the last four weeks', period: { said: 'the four weeks to 4 January 2027', from: '2026-12-08', to: '2027-01-04' } }));
    const read = await whatTheyMeanNow({
      stage: 'new', message: 'Yes, write it.', extract,
      before: [{ from: 'them', said: 'Give me a one-paragraph update on freight operations over the last four weeks.' }, { from: 'groundwork', said: 'Across the four weekly check-ins from 14 December to 4 January...' }],
      today: new Date('2027-01-05T08:00:00Z'),
    });
    const given = String((extract.mock.calls[0] as any[])[1][0].content);
    expect(given).toContain('Said just before, oldest first:\nThey: Give me a one-paragraph update on freight operations over the last four weeks.');
    expect(read.means).toBe('writeNow');
    expect(read.whatItIs).toBe('a one-paragraph update on freight operations over the last four weeks');
  });

  /* CHANGED (group A, review of be9a2956e): the reading was a second field, \`asked\`, which overwrote what they typed. It is now the one
     field \`whatItIs\`, for a report once and a report again alike, and it goes beside their words, never over them. */
  it('their own words are kept, and the reading of them goes beside them for the outline and the writing', async () => {
    const extract = jest.fn(async () => ({ means: 'other' }));
    await whatTheyMeanNow({ stage: 'new', message: 'Write me a report.', extract });
    expect(String((extract.mock.calls[0] as any[])[1][0].content)).not.toContain('Said just before');
    expect(theAskWithItsPeriod({ asked: 'Yes, write it.', outline: { about: 'a one-paragraph update on freight operations over the last four weeks' } }, null))
      .toBe('Yes, write it.\nWhat they ask for, read with what they said just before: a one-paragraph update on freight operations over the last four weeks');
  });
});

describe('D-065: an answer that is neither a yes nor a no to the report\'s gaps lets the offer go', () => {
  const GAPS = 'Shall I set up check-ins to ask the people who can close the gaps in "Freight operations report" for the updates?';
  const anOffer = () => {
    const h = askGroundwork({ userId: 'lead-1', engine: { extract: jest.fn(async () => ({ answer: 'neither' })), respond: jest.fn() }, parked: { id: 'gaps', kind: 'report_gaps_check_ins', state: 'PARKED', summary: GAPS, payload: { requestId: 'r1' }, createdAt: new Date() } });
    const s: any = h.service;
    s.reportsOnRequest = { whatTheCheckInsAreFor: jest.fn(async () => 'the gaps in the freight report') };
    const opened = jest.spyOn(s, 'offerToOpenOne').mockResolvedValue(aReply('start_a_check_in', 'Here is the check-in I will open.'));
    const answered = jest.spyOn(s, 'answer').mockResolvedValue(aReply('unplaced', 'All right.'));
    return { h, s, opened, answered };
  };

  it('"Let me think about that first." sets up nothing, and the offer is dropped', async () => {
    const { h, s, opened, answered } = anOffer();
    jest.spyOn(s, 'theirAnswerToWhatWasAsked').mockResolvedValue('drop');
    await s.resolveParked('org-a', 'p1', 'u-1', { id: 'gaps', kind: 'report_gaps_check_ins', summary: GAPS, payload: { requestId: 'r1' } }, 'Let me think about that first.');
    expect(opened).not.toHaveBeenCalled();
    expect(answered).toHaveBeenCalled();
    expect(h.prisma.assistantProposal.update).toHaveBeenCalledWith({ where: { id: 'gaps' }, data: { state: 'DROPPED', resolvedAt: expect.any(Date) } });
  });

  it('a yes still starts the set-up, and a no still says nothing was set up', async () => {
    const yes = anOffer();
    jest.spyOn(yes.s, 'theirAnswerToWhatWasAsked').mockResolvedValue('accept');
    await yes.s.resolveParked('org-a', 'p1', 'u-1', { id: 'gaps', kind: 'report_gaps_check_ins', summary: GAPS, payload: { requestId: 'r1' } }, 'Yes please.');
    expect(yes.opened).toHaveBeenCalledWith('org-a', 'p1', 'u-1', 'the gaps in the freight report');
    const no = anOffer();
    jest.spyOn(no.s, 'theirAnswerToWhatWasAsked').mockResolvedValue('decline');
    expect(textOf(await no.s.resolveParked('org-a', 'p1', 'u-1', { id: 'gaps', kind: 'report_gaps_check_ins', summary: GAPS, payload: { requestId: 'r1' } }, 'No.'))).toBe('All right. I have not set up any check-ins for it.');
  });
});
