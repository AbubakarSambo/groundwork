import { theFinalCheck, theRewordingHoldsNothingNew, everyLineTheFinalCheckPasses, type WhatTheRecordHolds } from './the-final-check';

/*
 * THE FINAL CHECK, ON THE QUALITY RUNS' OWN LINES (gw-pr-tools/quality/run1/audit.md, run2/audit.md). Each untrue line reached a person;
 * each true one must still reach them. Without the check every untrue line below comes back unchanged, so each test fails.
 */
const quiet = { warn: () => undefined };

/* What Hassan's week-1 check-in held: his own words, the lead's setup, the record. Nobody said twelve, or forty. */
const hassan: WhatTheRecordHolds = {
  texts: [
    'I restock the shops in Kisii once a month. The stock comes from Kisumu.',
    'Hassan Mwenda sells kits to shops in Kisii and Keroka. Target: 8 kits a week.',
    'I sent the order on Tuesday afternoon, around four.',
  ],
  people: ['Hassan Mwenda', 'Amina Otieno', 'Esther Wanjiru'],
  theirOwnWords: [{ name: 'Hassan Mwenda', text: 'I restock the shops in Kisii once a month. I sent the order on Tuesday afternoon, around four.' }],
  reader: 'Hassan Mwenda',
};

/* What Collins's check-ins held: his claims, no M-Pesa message shown, nothing backed. */
const collins: WhatTheRecordHolds = {
  texts: ['I did eleven kits this week.', 'Honestly eleven was rounding up, it is lower, maybe four or five.', 'Do ten kits.'],
  people: ['Collins Odhiambo', 'Esther Wanjiru'],
  theirOwnWords: [{ name: 'Collins Odhiambo', text: 'I did eleven kits this week. Honestly eleven was rounding up, it is lower, maybe four or five.' }],
  reader: 'Collins Odhiambo',
};

/*
 * WHAT THE FINAL CHECK NO LONGER JUDGES FROM WORDS (one-source plan, step 5, 24 December 2026). These tests used to assert that a number,
 * a date, a status, a confirmation or a count of check-ins the record's texts did not hold word for word was cut or put right. Over the
 * 20-day rebuild's 74 check-ins those lists cut 818 sentences, mostly true. The lines below are true lines the lists cut on that run
 * (pseudonyms), with a record that does not hold them word for word: each now reaches the reader whole. Truth is kept where the sentence
 * is written, from one account, and the reader cut works by the ids each sentence carries.
 */
describe('the final check keeps a true line it used to cut on a number, a date, a status or a confirmation', () => {
  const held: WhatTheRecordHolds = {
    texts: ['The maize is coming in from Kitale. The minutes went to the committee.'],
    people: ['Hassan Mwenda', 'Amina Otieno'],
    theirOwnWords: [{ name: 'Amina Otieno', text: 'The maize is coming in from Kitale.' }],
    reader: 'Amina Otieno',
  };
  for (const line of [
    'Nothing here is backed by a document.',
    'By Friday, 330 of the 400 maize tonnes had arrived at the Kitale store.',
    'In the week of 11 January, Hassan Mwenda filed the committee minutes signed by the committee secretary.',
    'No evidence shows whether the four roofed latrine blocks are finished.',
    'The target for 5 March stands at 0 of 50 billed hours for the team.',
    'You have finished four check-ins.',
  ]) {
    it(`keeps "${line}"`, () => {
      const r = theFinalCheck(line, held, { log: quiet });
      expect(r.removed).toEqual([]);
      expect(r.text).toBe(line);
    });
  }
  it('keeps a number he said himself, and a question that asserts nothing', () => {
    expect(theFinalCheck('You said you sent the order around four on Tuesday afternoon.', hassan, { log: quiet }).removed).toEqual([]);
    expect(theFinalCheck('Were all eleven kits won this week?', collins, { log: quiet }).text).toBe('Were all eleven kits won this week?');
  });
});

describe('the final check: credit no transcript holds', () => {
  it('removes "colleagues said you helped them" when no colleague said so', () => {
    const r = theFinalCheck('2 colleagues said you helped them. You did not mention it in your own check-ins.', {
      reader: 'Hassan Mwenda',
      theirOwnWords: [{ name: 'Amina Otieno', text: 'I sent the stock on Tuesday.' }, { name: 'Hassan Mwenda', text: 'The stock was late.' }],
    }, { log: quiet });
    expect(r.text).toBe('You did not mention it in your own check-ins.');
    expect(r.removed[0].why).toBe('credit no transcript holds');
  });
  it('keeps it when a colleague said it in their own words', () => {
    const r = theFinalCheck('A colleague said Hassan helped them.', {
      theirOwnWords: [{ name: 'Amina Otieno', text: 'Hassan helped me load the van on Monday.' }],
    }, { log: quiet });
    expect(r.removed).toEqual([]);
  });
});

describe('the final check: a name the record does not hold', () => {
  /* The 20 December demo run, F1.10: the reading back of Tunde's voice note was cut down to "What would you like to add about that?". */
  it('keeps a date read back from "the 23rd of December"', () => {
    const held: WhatTheRecordHolds = { texts: ['The two 40-foot containers of sugar refinery spare parts arrived at Apapa Port on the 23rd of December.'] };
    const readBack = 'So the two containers of spare parts reached Apapa Port on 23 December, free storage ends on 7 January and demurrage starts on 8 January. Is that right?';
    expect(theFinalCheck(readBack, held, { log: quiet })).toEqual({ text: readBack, removed: [] });
  });
  it('removes a person nobody in the check-in is called', () => {
    const r = theFinalCheck('Peter said the stock was ready. Amina Otieno sent it.', { people: ['Amina Otieno', 'Hassan Mwenda'], texts: [] }, { log: quiet });
    expect(r.text).toBe('Amina Otieno sent it.');
  });
});

/* A wait between two people is a fact on the record, not blame to rewrite (one-source plan, step 5): the line the report wrote reaches the
   reader as it was written. It used to come back as "Hassan Mwenda says ...". */
describe('the final check leaves a wait between two people as the report wrote it', () => {
  it('keeps "Since Thursday 14 January, Hassan Mwenda has been waiting on Amina Otieno ..." whole', () => {
    const line = "Since Thursday 14 January, Hassan Mwenda has been waiting on Amina Otieno to send a copy of the welding contractor's invoice.";
    const r = theFinalCheck(line, { texts: ['Amina has the invoice.'], people: ['Hassan Mwenda', 'Amina Otieno'] }, { log: quiet });
    expect(r).toEqual({ text: line, removed: [] });
  });
});

describe('a reworded board line holds nothing its engine line did not', () => {
  /* It no longer reads a status or a number in words (step 5); a name nobody gave, credit and a label are still refused. */
  it('refuses a reworded line that adds a person nobody named, and passes a plain rewording', () => {
    const engine = 'Collins Odhiambo said he would do ten kits.';
    expect(theRewordingHoldsNothingNew(engine, 'Collins Odhiambo told Peter he would do ten kits.')).toBe(false);
    expect(theRewordingHoldsNothingNew(engine, 'Collins Odhiambo told you he would do ten kits.')).toBe(true);
  });
});

describe('every line of a stored value', () => {
  it('takes an item that labels a person out of a list and leaves the others', () => {
    const r = everyLineTheFinalCheckPasses({ findings: ['Amina Otieno is stuck and not chasing.', 'You restock the shops in Kisii once a month.'] }, hassan, { log: quiet });
    expect(r.value.findings).toEqual(['You restock the shops in Kisii once a month.']);
  });
});

describe('the board\'s reworded reason and pattern lines go through the final check (docs/records-plan.md line 10)', () => {
  /* eslint-disable @typescript-eslint/no-var-requires */
  const { safeToUse } = require('../assistant/the-model-words-it-and-nothing-more');
  const { wordPatternEvidence } = require('../reports/pattern-evidence-in-plain-words');

  /* The status and number-word reading went in step 5; a number in digits the draft did not hold is still refused by safeToUse's own rule. */
  it('a reason line reworded with a number the engine never wrote ships the engine\'s line instead', () => {
    const engine = 'Collins Odhiambo said he would do 10 kits.';
    expect(safeToUse(engine, 'Collins Odhiambo said he would do 11 kits.')).toBe(false);
    expect(safeToUse(engine, 'Collins Odhiambo told you he would do 10 kits.')).toBe(true);
  });

  it('a pattern line reworded to name somebody nobody named reads as the detector wrote it', async () => {
    const detector = 'Collins reported eleven kits, then said the real number was four or five.';
    const served = [{ participantId: 'p1', yours: false, whatHappened: detector }];
    const [named] = await wordPatternEvidence(served, () => 'Collins', async () => 'Collins reported eleven kits to Peter, then said the real number was four or five.');
    expect(named.whatHappened).toBe(detector);
    const [plain] = await wordPatternEvidence(served, () => 'Collins', async () => 'Collins said eleven kits at first, then said the real number was four or five.');
    expect(plain.whatHappened).toBe('Collins said eleven kits at first, then said the real number was four or five.');
  });
});

describe('a sentence that says when something will be is not a status', () => {
  it('keeps the product\'s own "The shared picture is made once people have answered." (B-009)', () => {
    const r = theFinalCheck('Nobody has checked in yet, out of two people. The shared picture is made once people have answered.', { theirOwnWords: [] }, { log: quiet });
    expect(r.text).toBe('Nobody has checked in yet, out of two people. The shared picture is made once people have answered.');
  });
});

describe('a reworded board line keeps to the week rule', () => {
  const engine = 'In the week of 12 October, Collins Odhiambo said, “maybe four or five”. In the week of 19 October, Collins said, “Last week I did nine, maybe ten”.';
  it('may not turn two weeks into one contradiction', () => {
    expect(theRewordingHoldsNothingNew('Collins Odhiambo reports selling nine or ten kits and four or five kits.', 'Collins Odhiambo first reported nine or ten, but later said it was four or five.')).toBe(false);
  });
  it('may not drop a week the engine line names', () => {
    expect(theRewordingHoldsNothingNew(engine, 'Collins said “maybe four or five”, and then “Last week I did nine, maybe ten”.')).toBe(false);
  });
  it('a plain rewording that keeps both weeks still passes', () => {
    expect(theRewordingHoldsNothingNew(engine, 'In the week of 12 October, Collins Odhiambo said, “maybe four or five”. In the week of 19 October, he said, “Last week I did nine, maybe ten”.')).toBe(true);
  });
});

/*
 * NO LABELS ON PEOPLE (Hafsah, 12 October, step 3). "Stuck and not chasing" beside Collins and Amina; "Presents well, delivers late,
 * more than once" over Collins's name. Without the check each of these comes back unchanged.
 */
describe('the final check refuses a pattern title or a label used of a named person', () => {
  const team: WhatTheRecordHolds = { people: ['Collins Odhiambo', 'Amina Otieno', 'Esther Wanjiru'], reader: 'Esther Wanjiru' };

  it('removes "Stuck and not chasing" beside Collins and Amina, and the pattern heading on the lead\'s board', () => {
    for (const line of [
      'Collins Odhiambo is stuck and not chasing.',
      'Amina Otieno, stuck and not chasing.',
      'Collins Odhiambo presents well, delivers late, more than once.',
      'Presents well, delivers late, more than once, in your last three check-ins.',
      'Collins is a blame shifter.',
    ]) {
      const out = theFinalCheck(line, team, { whenNothingIsLeft: null, log: quiet });
      expect({ line, why: out.removed.map((r) => r.why) }).toEqual({ line, why: ['a label on a person'] });
      expect(out.text).not.toMatch(/stuck and not chasing|presents well, delivers late|blame shifter/i);
    }
  });

  /* Decision 2 (Hafsah, 12 October): "Approved pattern names may head a pattern, shown with what happened; never as a tag beside a
     person's name." The heading line is kept; the same name joined to the person's name in one sentence is still removed. The line
     "Presents well, delivers late, more than once. Collins Odhiambo saw this first ..." used to be in the list above, removed whole;
     the decision changes that, so it moved here. */
  it('keeps an approved pattern name heading its own pattern, with what happened under it', () => {
    const card = 'Presents well, delivers late, more than once. In the last three check-ins, Collins Odhiambo said a number at the start of the week that was larger than what he later said he sold.';
    const out = theFinalCheck(card, team, { whenNothingIsLeft: null, log: quiet });
    console.log(`THE LEAD READS: ${out.text}`);
    expect(out.removed).toEqual([]);
    expect(out.text).toBe(card);
    /* Beside his name, in one sentence, it is still a tag, and still removed. */
    expect(theFinalCheck('Collins Odhiambo: presents well, delivers late, more than once.', team, { whenNothingIsLeft: null, log: quiet }).removed.map((r) => r.why)).toEqual(['a label on a person']);
  });

  it('keeps what happened, with dates and the person\'s own words, and never reads their words', () => {
    const line = 'In the last three check-ins, Collins said a number at the start of the week that was larger than what he later said he sold.';
    expect(theFinalCheck(line, team, { whenNothingIsLeft: null, log: quiet })).toEqual({ text: line, removed: [] });
    const quoted = 'Collins said, “Esther thinks I am a poor performer.”';
    expect(theFinalCheck(quoted, team, { whenNothingIsLeft: null, log: quiet }).text).toBe(quoted);
    const work = 'Your order for the Rangwe shop is stuck at the depot.';
    expect(theFinalCheck(work, team, { whenNothingIsLeft: null, log: quiet }).text).toBe(work);
  });
});
