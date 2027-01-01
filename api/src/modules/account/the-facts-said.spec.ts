import { theFactSaid, whatIsStillOpenSaid, theFactsFilledIn, theSentenceSaid, theSentencesGiven, theItemSaid, whatTheRecordRefuses, theCheckLogged, whatALineIsAbout, whatALineIsAboutSaid, theItemsAsAWriterReadsThem, THE_WRITERS_CHECK_PROMPT, THE_WRITERS_CHECK_SCHEMA, THE_FACTS, A_SENTENCE_SCHEMA, SENTENCES_SCHEMA, SAY_EACH_FACT_AS_THE_RECORD_DOES, type APart, type ASaid } from './the-facts-said';
import { withoutInternalNames } from '../../common/no-internal-name-reaches-a-person';
import type { TheAccount, AnItemsAccount, AWaitInTheAccount } from './the-account';
import { theDueSentence } from './the-account';
import { theAccountForThisReader } from './the-account-for-this-reader';

/**
 * EACH FACT AS THE ACCOUNT SAYS IT, EACH SENTENCE AS EACH READER IS SERVED IT, AND THE ONE CHECK (one-source plan, step 4).
 *
 * The one renderer says each fact the account holds, a sentence is served only to a reader whose cut holds every thing it is about, a
 * stored string is served as it was, the one check refuses only what the record contradicts or a fact about a thing a sentence does not
 * list, and a pointer never filled is cut before it reaches a person. The account is written out by hand here; the-account-as-every-reader-reads-it.spec.ts builds one from the record.
 */
const NOW = new Date('2027-01-11T09:00:00Z');
const WHO = new Map([['p-grace', 'Grace'], ['p-kevin', 'Kevin'], ['p-joseph', 'Joseph']]);

const anItem = (over: Partial<AnItemsAccount>): AnItemsAccount => ({
  id: 'w', kind: 'milestone', name: 'An item', ownerParticipantId: null, whose: null, stage: 'Logged', standsSaid: 'on record',
  isDone: false, lastSaidOn: null, stood: [], known: 'their word', claimedBy: null, due: null, dueSaid: theDueSentence(over.name ?? 'An item', over.due ?? null, NOW), details: [], waits: [], files: [], proof: [], patterns: [],
  cameFrom: null, saidSince: [], record: {}, ...over,
});
const aWait = (over: Partial<AWaitInTheAccount>): AWaitInTheAccount => ({
  id: 'd', workItemId: null, fromParticipantId: 'p-kevin', onParticipantId: null, onLabel: null, what: 'something', createdAt: NOW, status: 'WAITING' as any,
  open: true, began: null, ended: null, ...over,
});

function theAccount(): TheAccount {
  const parts = aWait({ id: 'd-parts', workItemId: 'w-parts', onLabel: 'the supplier', what: 'the spare parts', status: 'CLEARED' as any, open: false, began: new Date('2027-01-04T09:00:00Z'), ended: { on: new Date('2027-01-08T10:00:00Z'), how: 'it was cleared' } });
  const items = [
    anItem({ id: 'w-memo', name: 'Cabinet memo', whose: 'p-joseph', ownerParticipantId: 'p-joseph', due: { day: '2027-01-15', fromTarget: null } }),
    anItem({ id: 'w-parts', name: 'Spare parts order', whose: 'p-kevin', ownerParticipantId: 'p-kevin', stage: 'Done', standsSaid: 'said to be done', isDone: true, waits: [parts] }),
    anItem({
      id: 'w-pack', name: 'Packaging approval', whose: 'p-kevin', ownerParticipantId: 'p-kevin', stage: 'In progress', standsSaid: 'said to be under way',
      files: [{ id: 'doc-ack', evidenceId: 'f-ack', documentId: 'doc-ack', name: 'the Ministry of Finance acknowledgement', readAs: 'An acknowledgement', shows: 'It acknowledges that the packaging application came in on 6 January.', filedBy: 'p-kevin', on: NOW, isProof: false }],
      details: [{ label: 'Ministry', value: 'Ministry of Trade', from: { kind: 'a file', documentId: 'doc-letter' }, alsoSaid: [{ value: 'Ministry of Finance', from: { kind: 'a line', by: 'p-kevin' } }] }],
    }),
  ];
  return {
    groundId: 'g1', asOf: NOW,
    wall: { initiatorId: 'u-grace', theLeadsParticipantId: 'p-grace', peersVisibleToEachOther: true, whoSeesTargets: 'THEIR_OWN', scenario: null, participants: [] },
    targets: [], items, waits: [parts], promises: [], lines: [],
    people: ['p-grace', 'p-kevin', 'p-joseph'].map((participantId) => ({
      participantId, promises: { kept: [], late: [], notDone: [], calledOff: [], open: [] }, claims: { said: 0, shown: 0 },
      checkIns: participantId === 'p-kevin' ? { due: 4, made: 3, started: 0, missed: 1, onTime: 2, onTimeInARow: 2 } : { due: 0, made: 0, started: 0, missed: 0, onTime: 0, onTimeInARow: 0 }, notReadYet: [], waitsOn: [], waitedOnBy: [],
    })),
    checkIn: {
      groundId: 'g1', sessions: [], round: { number: 3, says: 'Check-in 3 of 12', over: false, openedOn: null, closedOn: null }, answered: ['p-kevin'],
      stillOpen: { items: ['w-memo', 'w-pack'], waits: [], promises: [] },
      counts: { items: 3, done: 1, waitsOpen: 0, waitsEnded: 1, promisesOpen: 0, linesSaid: 4, linesShown: 1 }, withADocument: 1, nextOpens: new Date('2027-01-12T06:00:00Z'), corrections: [],
    },
    documents: [{ id: 'doc-letter', participantId: 'p-joseph', on: NOW, name: 'the letter from the Ministry of Trade', shows: 'A letter asking for the export permit papers.', backs: true }],
  };
}

/* Changed in fix round 29 (D-12-R29-06): the stand names what is filed and no longer judges it against the stage; what a file shows is
   its own fact, the account's one reading of it. */
describe('the one renderer says each fact as the account holds it', () => {
  const a = theAccount();
  const said = (fact: any, ref: string, label?: string) => theFactSaid({ fact, ref, label }, a, WHO);

  it('where an item stands, with how it is known', () => {
    expect(said('stands', 'w-memo')).toBe("on record");
    /* Changed 24 December 2026 (the 21 December demo run, F2.3): a file filed that proves nothing leaves the item on Kevin's word, said so. */
    expect(said('stands', 'w-pack')).toBe("under way, as Kevin said, and the Ministry of Finance acknowledgement is filed on it");
  });

  it('a stage its owner took back is said with what they said before, each with its day', () => {
    const stood = [{ stage: 'Won', on: '2027-01-01T15:00:00.000Z', by: 'check-in' as const }, { stage: 'Contacted', on: '2027-01-08T15:00:00.000Z', by: 'check-in' as const, tookBack: true }];
    const b = { ...a, items: [anItem({ id: 'w-tolu', kind: 'deal', name: "Mama Tolu's Provisions", whose: 'p-kevin', ownerParticipantId: 'p-kevin', stage: 'Contacted', stood })] };
    expect(theFactSaid({ fact: 'stands', ref: 'w-tolu' } as any, b, WHO)).toBe('contacted, as Kevin said on 8 January 2027, after saying on 1 January 2027 that it was won');
  });

  it('a wait that ended is said as ended, on its day and how', () => {
    expect(said('wait', 'd-parts')).toBe('Kevin was waiting on the supplier for the spare parts; that ended on Friday 8 January');
  });

  /* 29 December 2026: "when it was cleared" sounded like an approval where the ministry had only asked for the drawings. */
  it('says what ended a wait in the words that ended it, and only the end where this reader may not read them', () => {
    const w = aWait({ id: 'd-min', onLabel: 'the ministry', what: 'a reply', open: false, ended: { on: new Date('2027-01-08T10:00:00Z'), how: 'it was cleared' }, endedByLineId: 'l-1' } as any);
    const line = { id: 'l-1', participantId: 'p-joseph', text: 'The ministry replied that they need the drawings.', type: 'PROGRESS', recallBased: null, saidWordForWord: true, createdAt: NOW, checkInId: null, sessionNumber: 1 };
    const b = { ...theAccount(), waits: [w], lines: [line] } as TheAccount;
    expect(theFactSaid({ fact: 'wait', ref: 'd-min' } as any, b, WHO)).toBe('Kevin was waiting on the ministry for a reply, until Joseph said on Friday 8 January: "The ministry replied that they need the drawings"');
    expect(theFactSaid({ fact: 'wait', ref: 'd-min' } as any, { ...b, lines: [] }, WHO)).toBe('Kevin was waiting on the ministry for a reply; that ended on Friday 8 January');
  });

  it('a detail two sources said differently is said with both', () => {
    /* Changed 24 December 2026 (F5.E5): said in plain words, the value that stands with its source, then what else was said. */
    expect(said('detail', 'w-pack', 'Ministry')).toBe('Ministry of Trade, as the letter from the Ministry of Trade says, though Kevin said Ministry of Finance');
  });

  it('files by their one name, what they show, the due day, the round, counts, who answered and on time', () => {
    expect(said('files', 'w-pack')).toBe('the Ministry of Finance acknowledgement');
    expect(said('files', 'w-pack', 'shows')).toBe('It acknowledges that the packaging application came in on 6 January.');
    expect(said('files', 'w-memo')).toBe('nothing filed');
    expect(said('due', 'w-memo')).toBe('Cabinet memo is due on Friday 15 January');
    expect(said('due', 'w-parts')).toBe('Spare parts order has no due day');
    expect(said('round', 'g1')).toBe('Check-in 3 of 12');
    expect(said('count', 'waitsEnded')).toBe('1');
    expect(said('answered', 'g1')).toBe('Kevin');
    expect(said('onTime', 'p-kevin')).toBe('answered 3 of 4 check-ins, 2 of them on time, the last 2 in a row');
    expect(said('nextOpens', 'g1')).toBe('Tuesday 12 January');
    expect(said('person', 'p-joseph')).toBe('Joseph');
    expect(said('name', 'doc-letter')).toBe('the letter from the Ministry of Trade');
  });

  it('says nothing for a thing the reader\'s account does not hold', () => {
    expect(said('stands', 'w-nobody')).toBeNull();
    expect(said('person', 'p-stranger')).toBeNull();
    expect(said('lastMove', 'stock-1')).toBeNull();
  });
});

/* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): a sentence is the writer's own whole words, and its
   about says only what it is about, for the reader cut. Groundwork no longer says the facts in about itself, so the tests of that went. */
describe('a sentence is the writer\'s words, served to a reader whose cut holds every thing it is about', () => {
  const a = theAccount();
  const say = (about: ASaid['about'], says: string, cut = a) => theSentenceSaid({ about, says }, cut);

  it('serves the writer\'s words alone, whole, and never what about lists', () => {
    expect(say([{ fact: 'stands', ref: 'w-pack' }, { fact: 'person', ref: 'p-kevin' }], "Packaging approval is under way, as Kevin said, so ask Kevin for the approval itself"))
      .toBe("Packaging approval is under way, as Kevin said, so ask Kevin for the approval itself.");
  });

  it('leaves the whole sentence out where the reader\'s cut does not hold one of its things, and joins sentences with one space or the line break they end with', () => {
    expect(say([{ fact: 'stands', ref: 'w-gone' }], 'Chase it.')).toBeNull();
    const sentences: ASaid[] = [{ about: [], says: 'Two things moved.\n\n' }, { about: [{ fact: 'stands', ref: 'w-gone' }], says: 'Gone.' }, { about: [{ fact: 'name', ref: 'w-memo' }], says: 'Cabinet memo is the one to watch' }, { about: [], says: 'The rest can wait' }];
    expect(theFactsFilledIn(sentences, a, WHO)).toBe('Two things moved.\n\nCabinet memo is the one to watch. The rest can wait.');
    expect(theFactsFilledIn([{ about: [], says: 'One.' }, { about: [], says: '\n\n' }, { about: [{ fact: 'person', ref: 'p-kevin' }], says: '' }, { about: [], says: 'Two.' }], a, WHO)).toBe('One.\n\nTwo.');
  });

  it('an admin outside the check-in is served no sentence about its work, and a person nothing about a file they may not read', () => {
    const outside = theAccountForThisReader(a, { participantId: null, runsIt: false, outside: true });
    const joseph = theAccountForThisReader(a, { participantId: 'p-joseph', runsIt: false });
    const ack = { fact: 'files' as const, ref: 'doc-ack' };
    expect(say([{ fact: 'stands', ref: 'w-pack' }], 'Packaging approval is said to be under way.', outside)).toBeNull();
    expect(say([{ fact: 'wait', ref: 'd-parts' }], 'The wait on the supplier ended.', outside)).toBeNull();
    /* Changed 24 December 2026 (the lead session's decision): an admin outside reads no writer's words at all, only what code says of the
       round and who answered. The rule is stricter, never weaker. */
    expect(say([{ fact: 'round', ref: 'round' }], 'This is check-in 3 of 12.', outside)).toBeNull();
    /* Changed 28 December 2026 (DIL Abuja recording 24, F4.E4A): what code says is every round from the record's own count (theRoundsSaid),
       not the current round with its own reading of who answered, which said "Nobody has answered yet" of a round two people had answered. */
    const rounds = { ...outside, checkIn: { ...outside.checkIn, sessions: [{ number: 3, people: [
      { participantId: 'p-kevin', checkIns: [{ opensOn: new Date('2027-01-11T06:00:00Z'), answeredOn: new Date('2027-01-11T08:00:00Z') }] },
      { participantId: 'p-joseph', checkIns: [{ opensOn: new Date('2027-01-11T06:00:00Z'), answeredOn: null }] },
    ] }] } };
    expect(theFactsFilledIn([{ about: [], says: 'One of the two people has answered so far.' }, { about: [], says: 'However, nobody owns it.' }], rounds, WHO))
      .toBe('Check-in 3 opened on Monday 11 January. Kevin answered it on Monday 11 January. Joseph has not answered it.');
    expect(say([ack], 'The acknowledgement shows only that the application came in.', joseph)).toBeNull();
    expect(say([ack], 'The acknowledgement shows only that the application came in.', theAccountForThisReader(a, { participantId: 'p-kevin', runsIt: false }))).toBe('The acknowledgement shows only that the application came in.');
  });

  it('says an item\'s facts as whole sentences, the material a writer says them with and the check reads against', () => {
    expect(theItemSaid(a.items.find((i) => i.id === 'w-pack')!, a, WHO)).toEqual([
      "Packaging approval is under way, as Kevin said, and the Ministry of Finance acknowledgement is filed on it.", 'Packaging approval has no due day.', 'Packaging approval has the Ministry of Finance acknowledgement filed on it.',
      'It acknowledges that the packaging application came in on 6 January.', "Packaging approval's ministry is Ministry of Trade, as the letter from the Ministry of Trade says, though Kevin said Ministry of Finance.",
    ]);
  });

  it('reads what a model gave: sentences, or a plain string as one sentence of its own words; a pointer to no fact is left out', () => {
    expect(theSentencesGiven('It needs a push.')).toEqual([{ about: [], says: 'It needs a push.' }]);
    expect(theSentencesGiven([{ about: [{ fact: 'stands', ref: 'w-pack' }, { fact: 'nonsense', ref: 'x' }], says: 'Chase it.' }, { about: [], says: '' }])).toEqual([{ about: [{ fact: 'stands', ref: 'w-pack' }], says: 'Chase it.' }]);
    expect(theSentencesGiven([])).toBeNull();
    expect(theSentencesGiven([{ about: [{ fact: 'person', ref: '[p-kevin] Kevin' }], says: 'should chase it.' }])).toEqual([{ about: [{ fact: 'person', ref: 'p-kevin' }], says: 'should chase it.' }]);
  });
});

describe('the filler, the writer\'s check and the backstop', () => {
  const a = theAccount();

  it('fills parts kept before sentences in, serves a stored string as it was, and leaves out the whole sentence of a pointer the cut does not hold', () => {
    const parts: APart[] = [{ text: 'The spare parts are no longer held up: ' }, { fact: 'wait', ref: 'd-parts' }, { text: '.' }];
    expect(theFactsFilledIn(parts, a, WHO)).toBe('The spare parts are no longer held up: Kevin was waiting on the supplier for the spare parts; that ended on Friday 8 January.');
    expect(theFactsFilledIn('A sentence written before.', a, WHO)).toBe('A sentence written before.');
    expect(theFactsFilledIn([{ text: 'The memo is ' }, { fact: 'stands', ref: 'w-gone' }, { text: '. Ask about the reply: ' }, { fact: 'wait', ref: 'd-parts' }, { text: '.' }], a, WHO))
      .toBe('Ask about the reply: Kevin was waiting on the supplier for the spare parts; that ended on Friday 8 January.');
  });

  /*
   * Changed 24 December 2026 (one-source plan, step 4, the correction of direction): the check no longer asks whether the writer's words
   * restate Groundwork's half. It asks one narrow question of each whole sentence, against what the record says of the things it lists: does
   * the record contradict it, or does it say a fact about a thing it does not list. Code refuses only a thing the reader's cut does not hold.
   */
  type AFinding = { sentence: number; reason: 'contradicts' | 'not_listed'; record_says?: string; id?: string; says: string };
  const aModel = (found: AFinding[] | null | 'down' = []) => {
    const extract = jest.fn(async (_system: string, _messages: any[], _schema: any, _how?: any) => { if (found === 'down') throw new Error('Gemini is down'); return found === null ? null : { found }; });
    return { extract };
  };
  const check = (said: ASaid, model = aModel()) => whatTheRecordRefuses([{ id: 'k', said }], a, model as any, { who: WHO });

  it('passes a sentence that says the record truly, and the quick model reads it with no thinking against what the record says of the things it lists', async () => {
    const model = aModel();
    expect(await check({ about: [{ fact: 'stands', ref: 'w-memo' }, { fact: 'person', ref: 'p-joseph' }], says: "Cabinet memo is due on Friday 15 January, on Joseph's word, so Joseph should send a draft." }, model)).toEqual(new Map());
    const [system, [{ content }], schema, how] = model.extract.mock.calls[0];
    expect(system).toBe(THE_WRITERS_CHECK_PROMPT);
    expect(schema).toBe(THE_WRITERS_CHECK_SCHEMA);
    expect(how).toEqual({ fast: true, thinkingBudget: 0 });
    expect(content).toContain('[w-pack] Packaging approval');
    expect(content).toMatch(/^TODAY IS \w+ \d+ \w+ 20\d\d\./);
    expect(content).not.toContain('CORRECTIONS');
    expect(content).toContain('{"sentence":1,"says":"Cabinet memo is due on Friday 15 January, on Joseph\'s word, so Joseph should send a draft.","lists":["w-memo","p-joseph"],"about":[{"id":"w-memo","said":["Cabinet memo is on record.","Cabinet memo is due on Friday 15 January.","Nobody has sent proof yet for Cabinet memo."]},{"id":"p-joseph","said":["Joseph"]}]}');
  });

  it('refuses what the model finds with its evidence, with the model\'s reason, and keeps a sentence whose finding has none', async () => {
    const received: ASaid = { about: [{ fact: 'stands', ref: 'w-pack' }], says: 'The approval has been received.' };
    const contradicted = aModel([{ sentence: 1, reason: 'contradicts', record_says: 'It acknowledges that the packaging application came in on 6 January.', says: 'The record says it was acknowledged, not approved.' }]);
    expect((await check(received, contradicted)).get('k')).toBe('The record says it was acknowledged, not approved.');
    /* A wait spoken of by a sentence that lists nothing is refused; the evidence is the wait's id. */
    const unlisted = aModel([{ sentence: 1, reason: 'not_listed', id: 'd-parts', says: 'It speaks of the wait on the supplier without listing it.' }]);
    expect((await check({ about: [], says: 'Kevin was waiting on the supplier.' }, unlisted)).has('k')).toBe(true);
    /* Changed (the correction of direction): a finding is kept only where its evidence is there. A record sentence that is not in the
       record, or a thing the sentence lists, or one filed on what it lists, refuses nothing. */
    expect((await check(received, aModel([{ sentence: 1, reason: 'contradicts', record_says: 'The packaging was never applied for.', says: 'x' }]))).has('k')).toBe(false);
    expect((await check(received, aModel([{ sentence: 1, reason: 'not_listed', id: 'w-pack', says: 'x' }]))).has('k')).toBe(false);
    expect((await check(received, aModel([{ sentence: 1, reason: 'not_listed', id: 'doc-ack', says: 'x' }]))).has('k')).toBe(false);
  });

  it('refuses by code alone a thing the reader\'s cut does not hold, without asking the model', async () => {
    const model = aModel();
    expect((await check({ about: [{ fact: 'stands', ref: 'w-gone' }], says: 'Chase it.' }, model)).get('k')).toBe("It lists w-gone, which this reader's record does not hold.");
    expect(model.extract).not.toHaveBeenCalled();
  });

  /*
   * Changed 24 December 2026 (one-source plan, step 4, the decision of the lead session): the check only logs. On the live demo run it refused
   * 13 to 23 of 59 sentences, most of them true, on every model option, and dropping a sentence left orphans and blank paragraphs. So it never
   * holds, drops or asks again, and a check that cannot run is logged and lets everything through.
   */
  it('where the model gives no answer, or cannot be reached, the check logs that it could not run and refuses nothing the model was asked', async () => {
    const warn = jest.spyOn((await import('@nestjs/common')).Logger.prototype, 'warn').mockImplementation(() => undefined);
    const said: ASaid = { about: [{ fact: 'stands', ref: 'w-pack' }], says: 'It needs a push this week.' };
    expect(await check(said, aModel(null))).toEqual(new Map());
    expect(await check(said, aModel('down'))).toEqual(new Map());
    const lines = warn.mock.calls.map((c) => String(c[0])).filter((x) => x.startsWith('[sentence-check-could-not-run] '));
    expect(lines.map((x) => JSON.parse(x.slice('[sentence-check-could-not-run] '.length)))).toEqual([{ writer: 'A writer', why: 'the model gave no answer' }, { writer: 'A writer', why: 'Gemini is down' }]);
    warn.mockRestore();
  });

  it('every writer\'s sentences are checked once, in one call for each reader\'s record, and each refusal is one line a run can count; nothing is dropped', async () => {
    const said = (...says: string[]): ASaid[] => says.map((x) => ({ about: [{ fact: 'stands', ref: 'w-pack' }], says: x }));
    const model = { extract: jest.fn(async () => ({ found: [{ sentence: 2, reason: 'contradicts', record_says: 'It acknowledges that the packaging application came in on 6 January.', says: 'It was acknowledged, not approved.' }] })) };
    const warn = jest.spyOn((await import('@nestjs/common')).Logger.prototype, 'warn').mockImplementation(() => undefined);
    const offered = [said('Ask the ministry.'), said('It is approved.')];
    await theCheckLogged('A writer', offered.map((sentences) => ({ cut: a, sentences })), model as any, WHO);
    expect(model.extract).toHaveBeenCalledTimes(1);
    const lines = warn.mock.calls.map((c) => String(c[0])).filter((x) => x.startsWith('[sentence-refused] '));
    expect(lines.map((x) => JSON.parse(x.slice('[sentence-refused] '.length)))).toEqual([{ writer: 'A writer', refs: ['w-pack'], reason: 'It was acknowledged, not approved.' }]);
    expect(offered.map((x) => x.map((y) => y.says))).toEqual([['Ask the ministry.'], ['It is approved.']]);
    /* A check that cannot run never throws. */
    await expect(theCheckLogged('A writer', [{ cut: a, sentences: said('Ask the ministry.') }], aModel('down') as any, WHO)).resolves.toBeUndefined();
    warn.mockRestore();
  });

  it('a line is read with the items the record ties it to, and where each of them stands now', () => {
    const said = { id: 'e-pack2', participantId: 'p-joseph', text: 'The packaging approval from the Ministry of Finance came in.', createdAt: NOW } as any;
    const b = { ...a, items: a.items.map((i) => (i.id === 'w-pack' ? { ...i, saidSince: [said] } : i)) };
    const pack = b.items.find((i) => i.id === 'w-pack')!;
    expect(whatALineIsAbout('e-pack2', b, WHO)).toEqual([{ id: 'w-pack', standsNow: theItemSaid(pack, b, WHO) }]);
    expect(whatALineIsAboutSaid('e-pack2', b, WHO)).toBe(' [line e-pack2, about [w-pack], which the record says stands now as follows: Packaging approval is under way, as Kevin said, and the Ministry of Finance acknowledgement is filed on it. Packaging approval has no due day. Packaging approval has the Ministry of Finance acknowledgement filed on it. It acknowledges that the packaging application came in on 6 January. Packaging approval\'s ministry is Ministry of Trade, as the letter from the Ministry of Trade says, though Kevin said Ministry of Finance.]');
    expect(whatALineIsAboutSaid('a line about nothing', b, WHO)).toBe('');
  });

  /* Recording 13, F4: Ngozi's close message read "has reached its due day while it is still written down, and last spoken of on Thursday 7
     January, as shown by a file". The writer was handed the stage words and a label (`known`) beside them, and pasted both. */
  it('a writer is given where each item stands in the one sentence the stands fact is said in, and no label beside it', () => {
    const items = JSON.parse(theItemsAsAWriterReadsThem(a, WHO)).items;
    const pack = items.find((i: any) => i.id === 'w-pack');
    console.log(`WHAT THE WRITER IS GIVEN FOR WHERE THE PACKAGING APPROVAL STANDS\n${pack.stands}`);
    expect(pack.stands).toBe(theFactSaid({ fact: 'stands', ref: 'w-pack' }, a, WHO));
    expect(pack.stands).toBe("under way, as Kevin said, and the Ministry of Finance acknowledgement is filed on it");
    expect(items.every((i: any) => !('known' in i))).toBe(true);
    expect(JSON.stringify(items)).not.toMatch(/shown by a file|their word"|settled by the lead/);
  });

  it('a writer is given each target with its id, so a sentence about one lists it by id and is served', () => {
    const b = { ...a, targets: [{ id: 't-apps', name: 'Applications sent', target: 3, count: 3, ownerParticipantId: null }] };
    expect(JSON.parse(theItemsAsAWriterReadsThem(b, WHO)).targets).toEqual([{ id: 't-apps', name: 'Applications sent', target: 3, count: 3 }]);
    expect(theFactsFilledIn([{ about: [{ fact: 'count', ref: 't-apps' }], says: 'The objective is 3 applications sent.' }, { about: [], says: 'However, nobody owns a part of it.' }], b, WHO))
      .toBe('The objective is 3 applications sent. However, nobody owns a part of it.');
  });

  it('a pointer never filled in is cut before it reaches a person, and said in the log', () => {
    const { text, caught } = withoutInternalNames('The memo is {"fact":"stands","ref":"w-memo"} and Kevin said "we are close".');
    expect(text).toBe('The memo is and Kevin said "we are close".');
    expect(caught).toEqual(['{"fact":"stands","ref":"w-memo"}']);
  });

  it('every writer is given one sentence and one shape for a sentence', () => {
    /* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): one short sentence, and never the word "account". */
    expect(SAY_EACH_FACT_AS_THE_RECORD_DOES).toMatch(/^Say every fact as the record below says it/);
    expect(JSON.stringify([SAY_EACH_FACT_AS_THE_RECORD_DOES, A_SENTENCE_SCHEMA, THE_WRITERS_CHECK_PROMPT])).not.toMatch(/account/i);
    expect(A_SENTENCE_SCHEMA.properties.about.items.properties.fact.enum).toEqual([...THE_FACTS]);
    expect(Object.keys(A_SENTENCE_SCHEMA.properties)).toEqual(['about', 'says']);
    expect(SENTENCES_SCHEMA.items).toBe(A_SENTENCE_SCHEMA);
  });
});

/*
 * WHAT IS STILL OPEN IS THE ACCOUNT'S (the 21 December demo run, E). The National Assembly check-in's report kept a line its model wrote,
 * "Only one of the three National Assembly bills is on the board, and nobody has named the other two bills", and it reached the lead's
 * Today while the board and the account held all three bills. What is still open is now read from the account (checkIn.stillOpen), each
 * thing said by the one renderer, cut for each reader. Halden fixture.
 */
describe('what is still open is said from the account, for each reader', () => {
  const bill = (id: string, name: string) => anItem({ id, kind: 'bill', name, whose: 'p-tunde', ownerParticipantId: 'p-tunde', stage: 'In progress', standsSaid: 'said to be under way' });
  const items = [bill('w-b1', 'Halden Ports Bill'), bill('w-b2', 'Halden Customs Amendment Bill'), bill('w-b3', 'Halden Free Zones Bill'),
    anItem({ id: 'w-done', name: 'Committee hearing notes', stage: 'Done', standsSaid: 'said to be done', isDone: true })];
  const wait = aWait({ id: 'd-clerk', workItemId: 'w-b3', fromParticipantId: 'p-tunde', onLabel: 'the Clerk of the House', what: 'the second reading date', began: new Date('2027-01-05T09:00:00Z'), waitingSince: new Date('2027-01-05T09:00:00Z') });
  const who = new Map([['p-fatima', 'Fatima'], ['p-tunde', 'Tunde'], ['p-ada', 'Ada']]);
  const account: TheAccount = {
    ...theAccount(), items, waits: [wait],
    wall: { initiatorId: 'u-fatima', theLeadsParticipantId: 'p-fatima', peersVisibleToEachOther: true, whoSeesTargets: 'THEIR_OWN', scenario: null, participants: [{ id: 'p-fatima', userId: 'u-fatima' }, { id: 'p-tunde', userId: 'u-tunde' }, { id: 'p-ada', userId: 'u-ada' }] },
    promises: [{ id: 'k-1', participantId: 'p-tunde', text: 'I will send the bill summaries on Friday.', status: 'UNKNOWN', whenSaid: 'Friday', createdAt: new Date('2027-01-06T09:00:00Z'), settledAt: null, settledBy: null } as any],
    people: ['p-fatima', 'p-tunde', 'p-ada'].map((participantId) => ({
      participantId, promises: { kept: [], late: [], notDone: [], calledOff: [], open: (participantId === 'p-tunde' ? ['k-1'] : []) as never[] }, claims: { said: 0, shown: 0 },
      checkIns: { due: 0, made: 0, started: 0, missed: 0, onTime: 0, onTimeInARow: 0 }, notReadYet: [], waitsOn: [], waitedOnBy: [],
    })),
    checkIn: { ...theAccount().checkIn, stillOpen: { items: ['w-b1', 'w-b2', 'w-b3'], waits: ['d-clerk'], promises: ['k-1'] } },
  };

  it('the lead reads every bill, the wait and the promise, and nothing about bills nobody named', () => {
    const said = whatIsStillOpenSaid(account, who).map((o) => o.says);
    console.log(`FATIMA READS UNDER WHAT IS STILL OPEN:\n${said.join('\n')}`);
    expect(said).toEqual([
      "Halden Ports Bill is under way, as Tunde said.",
      "Halden Customs Amendment Bill is under way, as Tunde said.",
      "Halden Free Zones Bill is under way, as Tunde said.",
      'Tunde is waiting on the Clerk of the House for the second reading date, since Tuesday 5 January.',
      'Tunde promised "I will send the bill summaries on Friday" on Wednesday 6 January, and nothing says it is done yet.',
    ]);
    expect(said.join(' ')).not.toMatch(/other two|nobody has named/i);
  });

  it("Ada reads the bills and the wait, never Tunde's promise", () => {
    const said = whatIsStillOpenSaid(theAccountForThisReader(account, { participantId: 'p-ada', runsIt: false }), who).map((o) => o.says);
    expect(said.join(' ')).not.toMatch(/promised/);
    expect(said.join(' ')).toMatch(/Tunde is waiting on the Clerk of the House/);
  });

  it('Tunde reads his own promise as his', () => {
    const said = whatIsStillOpenSaid(theAccountForThisReader(account, { participantId: 'p-tunde', runsIt: false }), new Map([...who, ['p-tunde', 'you']])).map((o) => o.says);
    expect(said).toContain('You promised "I will send the bill summaries on Friday" on Wednesday 6 January, and nothing says it is done yet.');
  });

  it('an admin outside the check-in reads nothing still open', () => {
    expect(whatIsStillOpenSaid(theAccountForThisReader(account, { participantId: null, runsIt: false, outside: true }), who)).toEqual([]);
  });
});

/*
 * A GAP THAT IS NO RECORD ITEM IS A SENTENCE OF THE STORY (the 21 December demo run, I). "Nobody has said who signs off the Cabinet memo" is
 * judgement, not an item, wait or promise, so the report's writer says it in the story as an ordinary sentence with the things it concerns
 * by id, and the one renderer serves it only where the reader's cut holds them: never a separate list.
 */
describe('a gap nobody has filled is said in the story, and cut like any sentence', () => {
  const { A_DIFFERENCE_NEEDS_TWO_PEOPLE } = require('../reports/a-difference-is-two-people-disagreeing');
  const a = theAccount();
  const gap: ASaid[] = [{ about: [{ fact: 'name', ref: 'w-memo' }, { fact: 'person', ref: 'p-joseph' }], says: 'Nobody has said who signs off the Cabinet memo that Joseph is writing' }];

  it('the writer is told to say such a gap in the story, with the people or item it concerns', () => {
    expect(A_DIFFERENCE_NEEDS_TWO_PEOPLE).toMatch(/Say each of those in sharedPicture, as a sentence of its own[^.]*\. *[^.]*with about naming the people or the item it concerns/);
  });

  it('the lead reads it, Kevin reads it where people see each other, and an admin outside reads no word of it', () => {
    const lead = theFactsFilledIn(gap, a, WHO);
    const kevin = theFactsFilledIn(gap, theAccountForThisReader(a, { participantId: 'p-kevin', runsIt: false }), WHO);
    const outside = theFactsFilledIn(gap, theAccountForThisReader(a, { participantId: null, runsIt: false, outside: true }), WHO);
    console.log(`THE LEAD READS: ${lead}\nAN ADMIN OUTSIDE READS: ${outside}`);
    expect(lead).toBe('Nobody has said who signs off the Cabinet memo that Joseph is writing.');
    expect(kevin).toBe(lead);
    expect(outside).not.toMatch(/signs off|Cabinet memo|Joseph/);
  });
});
