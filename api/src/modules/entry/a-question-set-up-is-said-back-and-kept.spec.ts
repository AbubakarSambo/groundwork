import { PartyType } from '@prisma/client';
import { knownDontAsk, whatSetupKnowsNow, theQuestionsSetUp, theQuestionsSheWasShown } from './what-setup-knows';
import { GroundsService } from '../grounds/grounds.service';

/**
 * ROW 02.05 (20-day run; decided for the client, 17 December): setup drafts each question the check-in will ask, says it back word
 * for word for the lead to keep, change or leave out, and saving keeps each one where a question for a person lives, confirmed, so the
 * session asks that stored sentence.
 */
const questions = [
  { who: 'everyone', question: 'What did you spend on fuel this week, truck by truck?' },
  { who: 'Thabo', question: 'Which truck went over 2,000 dollars, and why?' },
];

describe('what the lead reads in setup', () => {
  /* Recording 19, F1: the setup chat said "daily" where the panel said "Every weekday, Monday to Friday". */
  it('how often is handed to the say-back in the schedule\'s one wording', () => {
    const block = knownDontAsk({ initial: 'Federal requests', cadence: 'DAILY' });
    expect(block).toContain('- How often they check in: every weekday, Monday to Friday. Say how often in exactly these words');
    expect(block).not.toContain('DAILY');
  });

  it('the say-back is told to read each question word for word and ask to keep, change or leave out each one', () => {
    const block = knownDontAsk({ initial: 'Fuel spend per truck', questions });
    /* Changed in recording 19 (F1): who is asked is named once, then their questions; the setup chat read "Tunde Adeyemi is asked"
       three times in one paragraph. */
    expect(block).toContain('Everyone is asked these.\n    "What did you spend on fuel this week, truck by truck?"');
    expect(block).toContain('Thabo is asked these.\n    "Which truck went over 2,000 dollars, and why?"');
    /* D-334A: the say-back read "For Halima Juma: "…" For Halima Juma: "…"", a name and a colon before each question. */
    expect(block).toContain('Name who is asked once, in one whole sentence before the questions they are asked');
    expect(block).toContain('never again before each question');
    expect(block).not.toMatch(/To \w+: "/);
    expect(block).toContain('ask whether to keep, change or leave out each one');
  });

  /* Recording 21, F1.2: Abubakar's "his first check in shld ask him. he will also send us the records he already has" was never said back. */
  it('the say-back is told to say back what they asked the check-in or its first round to do, beside the questions', () => {
    const block = knownDontAsk({ initial: 'Federal requests', questions });
    expect(block).toContain('also say back, in a sentence of its own, everything they asked the check-in or one of its rounds to do or collect beyond the questions');
    expect(block).toContain('even when they said it while answering something else');
  });

  /* D-272W: the questions were drafted on the turn setup closed, so the reply never had them. The say-back is now told to say them on
     every turn setup knows anything, before any are drafted, so the ones the reading keeps are the ones she heard. */
  it('the say-back is told to say the questions before the reading has any', () => {
    const block = knownDontAsk({ initial: 'Fuel spend per truck' });
    expect(block).toContain('say the questions the check-in will ask its people, at most five, each one word for word in quotation marks');
    expect(block).toContain('Nobody is asked any of them until the lead has heard it and said yes.');
  });

  it('the questions stay from turn to turn until the reading gives new ones', () => {
    expect(whatSetupKnowsNow({ questions }, { initial: 'Fuel' }).questions).toEqual(questions);
    const changed = [{ who: 'everyone', question: 'How much fuel did each of your trucks take this week?' }];
    expect(whatSetupKnowsNow({ questions }, { questions: changed }).questions).toEqual(changed);
  });

  it('a question with no sentence is not a question, and there are at most five', () => {
    expect(theQuestionsSetUp([{ who: 'Thabo', question: '  ' }])).toEqual([]);
    expect(theQuestionsSetUp(Array.from({ length: 8 }, (_, i) => ({ who: 'everyone', question: `Question ${i}?` })))).toHaveLength(5);
  });
});

describe('which questions she said yes to (D-272W)', () => {
  const sayBack = 'Here is what I set up. I will ask everyone "What did you spend on fuel this week, truck by truck?" Do you want to keep, change or leave out it?';
  it('a question never said back is never hers, however the save was made', () => {
    const history = [
      { role: 'user', content: 'Here is my corridor plan. Fuel per truck, every Friday, Thabo and Hamid.' },
      { role: 'assistant', content: 'I have enough to set this up. Is anything wrong?' },
      { role: 'user', content: 'No, that is right.' },
    ];
    expect(theQuestionsSheWasShown(questions, history).map((q) => q.sheSaidYes)).toEqual([false, false]);
  });
  it('a question said back word for word and answered is hers; one she has not answered yet is not', () => {
    expect(theQuestionsSheWasShown(questions, [{ role: 'assistant', content: sayBack }, { role: 'user', content: 'Keep it.' }]).map((q) => q.sheSaidYes)).toEqual([true, false]);
    expect(theQuestionsSheWasShown(questions, [{ role: 'user', content: 'Plan.' }, { role: 'assistant', content: sayBack }]).map((q) => q.sheSaidYes)).toEqual([false, false]);
  });
});

describe('what saving keeps', () => {
  const everybody = [
    { id: 'p-lead', partyType: PartyType.INITIATOR, nameGiven: 'Achieng Otieno', user: { firstName: 'Achieng', lastName: 'Otieno' } },
    { id: 'p-thabo', partyType: PartyType.PARTICIPANT, nameGiven: 'Thabo Ndlovu', user: { firstName: 'Thabo', lastName: 'Ndlovu' } },
    { id: 'p-hamid', partyType: PartyType.PARTICIPANT, nameGiven: 'Hamid Qureshi', user: { firstName: 'Hamid', lastName: 'Qureshi' } },
    { id: 'p-reads', partyType: PartyType.PARTICIPANT, managingOnly: true, nameGiven: 'Baraka', user: null },
  ];
  const world = (initiatorId: string, people: any[] = everybody) => {
    const rows: any[] = [];
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ initiatorId })) },
      groundParticipant: {
        findFirst: jest.fn(async ({ where }: any) => people.find((p) => p.id === where.id) ?? null),
        findMany: jest.fn(async () => people),
      },
      groundContextItem: {
        findFirst: jest.fn(async ({ where }: any) => rows.find((r) => (r.aboutParticipantId ?? null) === where.aboutParticipantId && !r.closedAt && r.exactQuestion === where.exactQuestion) ?? null),
        findMany: jest.fn(async ({ where }: any = {}) => rows.filter((r) => (where?.aboutParticipantId === undefined || (r.aboutParticipantId ?? null) === where.aboutParticipantId) && !r.closedAt).map((r) => ({ ...r }))),
        create: jest.fn(async ({ data }: any) => { rows.push({ ...data, id: `q${rows.length}` }); return { id: `q${rows.length - 1}` }; }),
        update: jest.fn(async ({ where, data }: any) => { Object.assign(rows.find((r) => r.id === where.id), data); return {}; }),
      },
    };
    const service = Object.create(GroundsService.prototype);
    /* The one door that confirms a question (confirmQuestionForPerson, tested with decision 34): here it only records the yes. */
    const confirm = jest.fn(async (_g: string, _u: string, id: string) => { Object.assign(rows.find((r) => r.id === id), { questionConfirmedAt: new Date() }); });
    Object.assign(service, { prisma, logger: { log: jest.fn(), warn: jest.fn() }, confirmQuestionForPerson: confirm });
    return { service, rows, confirm, people };
  };

  it('each question she heard word for word and answered is kept on each person it is for, and confirmed by the lead who saved it', async () => {
    const { service, rows, confirm } = world('u-achieng');
    const kept = await service.keepTheQuestionsSetUpAsked('g1', 'u-achieng', questions.map((q) => ({ ...q, sheSaidYes: true })));
    expect(kept).toBe(3);
    /* The question for everyone also waits on the check-in for whoever is added next (the 19 December demo recording, F1.3). */
    expect(rows.map((r) => [r.aboutParticipantId ?? r.saidAs, r.exactQuestion])).toEqual([
      ['everyone', 'What did you spend on fuel this week, truck by truck?'],
      ['p-thabo', 'What did you spend on fuel this week, truck by truck?'],
      ['p-hamid', 'What did you spend on fuel this week, truck by truck?'],
      ['p-thabo', 'Which truck went over 2,000 dollars, and why?'],
    ]);
    expect(rows.every((r) => r.kind === 'QUESTION_FOR_PERSON' && r.audience === 'LEAD_ONLY' && r.questionConfirmedAt instanceof Date)).toBe(true);
    expect(confirm).toHaveBeenCalledTimes(3);
    expect(confirm).toHaveBeenCalledWith('g1', 'u-achieng', 'q1', {});
  });

  /* D-272W, the release blocker: six questions were stored confirmed in Achieng's name, and she was shown none of them. */
  it('questions never said back are kept for her to confirm, and none is confirmed, though she runs it and saved it', async () => {
    const { service, rows, confirm } = world('u-achieng');
    const history = [{ role: 'user', content: 'Corridor plan pasted.' }, { role: 'assistant', content: 'I have enough to set this up.' }, { role: 'user', content: 'Good.' }];
    await service.keepTheQuestionsSetUpAsked('g1', 'u-achieng', theQuestionsSheWasShown(questions, history));
    expect(rows.filter((r) => r.aboutParticipantId).length).toBe(3);
    expect(confirm).not.toHaveBeenCalled();
    expect(rows.every((r) => !r.questionConfirmedAt)).toBe(true);
  });

  it('each question is stored once for each person, even when the reading gives it twice or the save is sent again', async () => {
    const { service, rows } = world('u-achieng');
    const twice = [questions[0], { who: 'Thabo', question: 'What did you spend on fuel this week,  truck by truck?' }];
    await service.keepTheQuestionsSetUpAsked('g1', 'u-achieng', twice);
    await service.keepTheQuestionsSetUpAsked('g1', 'u-achieng', twice);
    expect(rows.map((r) => r.aboutParticipantId ?? null)).toEqual([null, 'p-thabo', 'p-hamid']);
  });

  it('where somebody else runs it, the questions wait for their yes and nobody is asked yet', async () => {
    const { service, rows, confirm } = world('u-thabo');
    await service.keepTheQuestionsSetUpAsked('g1', 'u-baraka', questions);
    expect(rows.filter((r) => r.aboutParticipantId).length).toBe(3);
    expect(confirm).not.toHaveBeenCalled();
    expect(rows.every((r) => !r.questionConfirmedAt)).toBe(true);
  });

  /* the 19 December demo recording, F1.3: saved before its people were added, the check-in kept none of its questions. */
  it('saved with nobody on it yet, every question waits on the check-in, and goes to each person it is for as they are added', async () => {
    const { service, rows, confirm, people } = world('u-achieng', [everybody[0]]);
    await service.keepTheQuestionsSetUpAsked('g1', 'u-achieng', questions.map((q) => ({ ...q, sheSaidYes: true })));
    expect(rows.map((r) => [r.aboutParticipantId ?? null, r.saidAs])).toEqual([[null, 'everyone'], [null, 'Thabo']]);
    expect(rows.every((r) => r.questionConfirmedAt instanceof Date)).toBe(true);

    people.push(everybody[1]);
    expect(await service.handTheWaitingQuestionsTo('g1', 'p-thabo')).toBe(2);
    expect(rows.filter((r) => r.aboutParticipantId === 'p-thabo').map((r) => r.exactQuestion)).toEqual(questions.map((q) => q.question));
    expect(confirm).toHaveBeenCalledTimes(2);
    /* His own question is his now; the one for everyone still waits for whoever comes next. */
    expect(rows.filter((r) => !r.aboutParticipantId && !r.closedAt).map((r) => r.saidAs)).toEqual(['everyone']);

    people.push(everybody[2]);
    expect(await service.handTheWaitingQuestionsTo('g1', 'p-hamid')).toBe(1);
    expect(await service.handTheWaitingQuestionsTo('g1', 'p-hamid')).toBe(0);
  });
});

/* The 19 December demo run, issue 14: People and setup listed each question twice, once for "somebody" and once for the officer by name. */
describe('the questions as the lead reads them', () => {
  const lines = [
    { id: 'q0', text: 'Did any bill move?', aboutParticipantId: null, saidAs: 'everyone', exactQuestion: 'Did any bill move?', questionConfirmedAt: new Date() },
    { id: 'q1', text: 'Did any bill move?', aboutParticipantId: 'p-ngozi', saidAs: null, exactQuestion: 'Did any bill move?', questionConfirmedAt: new Date() },
    { id: 'q2', text: 'Did any bill move?', aboutParticipantId: 'p-tunde', saidAs: null, exactQuestion: 'Did any bill move?', questionConfirmedAt: new Date() },
    { id: 'q3', text: 'Is a hearing coming up?', aboutParticipantId: 'p-ngozi', saidAs: null, exactQuestion: 'Is a hearing coming up?', questionConfirmedAt: new Date() },
    { id: 'q4', text: 'What did the ministry say?', aboutParticipantId: null, saidAs: 'Amal', exactQuestion: 'What did the ministry say?', questionConfirmedAt: null },
  ];
  const people = [
    { id: 'p-ngozi', nameGiven: 'Ngozi Assembly', user: { firstName: 'Ngozi', lastName: 'Assembly' } },
    { id: 'p-tunde', nameGiven: 'Tunde Federal', user: { firstName: 'Tunde', lastName: 'Federal' } },
  ];
  const aService = () => {
    const rows = lines.map((l) => ({ ...l, closedAt: null as Date | null }));
    const prisma: any = {
      ground: { findUnique: jest.fn(async () => ({ initiatorId: 'u-lead' })) },
      groundParticipant: { findMany: jest.fn(async () => people), findFirst: jest.fn(async ({ where }: any) => people.find((p) => p.id === where.id) ?? null) },
      groundContextItem: {
        findMany: jest.fn(async ({ where }: any) => rows.filter((r) => !r.closedAt && (where.exactQuestion === undefined || r.exactQuestion === where.exactQuestion) && (where.aboutParticipantId === undefined || (where.aboutParticipantId?.not === null ? !!r.aboutParticipantId : r.aboutParticipantId === where.aboutParticipantId)))),
        findFirst: jest.fn(async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null),
        update: jest.fn(async ({ where, data }: any) => { Object.assign(rows.find((r) => r.id === where.id)!, data); return {}; }),
      },
    };
    const service = Object.create(GroundsService.prototype);
    Object.assign(service, { prisma, logger: { log: jest.fn(), warn: jest.fn() }, mayConfirmSetupOn: jest.fn(async () => ({ as: 'lead' })) });
    return { service, rows };
  };

  it('lists each question once, with who it goes to: everyone in it, a person by name, or the name given for somebody not on it yet', async () => {
    const { service } = aService();
    const said = (await service.theQuestionsForPeople('g1')).map((c: any) => c.says);
    console.log(`THE LEAD READS\n${said.join('\n')}`);
    expect(said).toEqual([
      'Your assistant will ask Amal "What did the ministry say?"',
      /* Changed in recording 19 (F1, 45c3b1ff9): a question for everyone names the people who answer it, as the setup panel does. */
      'Your assistant will ask Ngozi Assembly and Tunde Federal "Did any bill move?"',
      'Your assistant will ask Ngozi Assembly "Is a hearing coming up?"',
    ]);
  });

  it('leaving out a question for everyone leaves out each person\'s copy of it, and nothing else', async () => {
    const { service, rows } = aService();
    const r = await service.declineQuestionForPerson('g1', 'u-lead', 'q0');
    expect(r.say).toBe('I have left it out. Groundwork will not ask anybody in it this question.');
    expect(rows.filter((x) => x.closedAt).map((x) => x.id)).toEqual(['q0', 'q1', 'q2']);
  });
});

/* D-258A: the company a guest answers for is kept from turn to turn, by the name on the list, until the save writes it. */
describe('the company a guest answers for', () => {
  it('stays with the person from turn to turn', () => {
    const before = { peopleNamed: ['Halima Said'], peopleOrganisations: { 'Halima Said': 'Safi Cleaners' } };
    expect(whatSetupKnowsNow(before, { initial: 'Cleaning contract' }).peopleOrganisations).toEqual({ 'Halima Said': 'Safi Cleaners' });
  });
});

/* D-320W, retest 6: Achieng pasted 'Ask her every week, word for word: "What held our trucks at Busia this week?"', and it was kept only as a note
   on how the team works. The reading takes a question she gave herself; nobody said it back, so it waits for her to keep it. */
describe('a question the lead gave herself, word for word', () => {
  it('is read as a question, and waits to be kept because nobody said it back to her', () => {
    const { readFileSync } = require('fs');
    const src = readFileSync(require('path').join(__dirname, 'entry.service.ts'), 'utf8');
    expect(src).toContain('Take each one the lead gave to be asked word for word, exactly as she wrote it.');
    const theirs = [{ who: 'Wairimu Kamau', question: 'What held our trucks at Busia this week?' }];
    const pasted = [{ role: 'user', content: 'Wairimu Kamau: keep Busia border wait at most 30 hours per truck. Ask her every week, word for word: "What held our trucks at Busia this week?"' }, { role: 'assistant', content: 'Is that right?' }, { role: 'user', content: 'Yes.' }];
    expect(theQuestionsSheWasShown(theirs, pasted).map((q) => q.sheSaidYes)).toEqual([false]);
  });
});

/* D-338W: Achieng's "in exactly these words" question was said back as "Wairimu answering each Thursday which Malaba trucks waited more
   than a day and why". The say-back is told to quote such a question exactly as she wrote it. */
describe('the say-back of a question the lead gave in her own words', () => {
  it('is told to say it back exactly, never reworded', () => {
    const { readFileSync } = require('fs');
    const src = readFileSync(require('path').join(__dirname, 'what-setup-knows.ts'), 'utf8');
    expect(src).toContain('is said back exactly as she wrote it, in quotation marks, never reworded or summed up.');
  });
});

/* D-348W, day 02 retest 9: Achieng's "What do you need from me this week?" was said back in the close as "What do you need from you
   this week?", turned round to Groundwork's side. */
it('the say-back keeps every word inside the quotation marks, "me" and "you" included', () => {
  const { knownDontAsk } = require('./what-setup-knows');
  expect(knownDontAsk({ name: 'D2V2 Monday ask', questions: [{ who: 'Everyone', question: 'What do you need from me this week?' }] } as any)).toContain('Every word inside the quotation marks stays as she wrote it, its "me", "my" and "you" included, because her people will read it as her question: "What do you need from me this week?" stays exactly that, never "from you".');
});
