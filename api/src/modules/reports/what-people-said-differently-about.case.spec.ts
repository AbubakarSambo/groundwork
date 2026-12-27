import { peopleSaidDifferentThingsAbout, isAWholeSentence } from './what-people-said-differently-about';
import { atAGlanceTiles } from './what-this-session-holds';

/** The Differences tile, as every reader of re-d (sales) read it in sessions 1 to 3. */
describe('the Differences tile says what people differed about in a sentence', () => {
  const base = { agreed: 0, movedOnTargets: null, blocked: 0, waiting: 0, proof: null, numberWasSaid: false };
  const differences = (topic: string, stillOpen: number) => atAGlanceTiles({ ...base, stillOpen, theDifference: topic } as any).find((t) => t.label === 'Differences')!.sub;

  it.each([
    ['The team is not aligned on the primary reason that applications are being held up.', 1,
      'People said different things. The team is not aligned on the primary reason that applications are being held up.'],
    ['The accounts differ on the primary cause of delays in the application process.', 2,
      'People said different things. The accounts differ on the primary cause of delays in the application process. 1 more difference is still open.'],
    ['The sum of the targets described in individual records is higher than the overall team target.', 2,
      'People said different things. The sum of the targets described in individual records is higher than the overall team target. 1 more difference is still open.'],
  ])('%s', (topic, open, says) => {
    expect(differences(topic, open)).toBe(says);
    expect(differences(topic, open)).not.toMatch(/about the (?:team|accounts|sum) /);
  });

  it('a topic that is a noun phrase still follows "about"', () => {
    expect(peopleSaidDifferentThingsAbout('Whether a price range counts as a budget')).toBe('People said different things about whether a price range counts as a budget.');
    expect(peopleSaidDifferentThingsAbout('The price list')).toBe('People said different things about the price list.');
  });
});

/**
 * FOUND ON THE TEST BED, 8 OCTOBER. "Who owns the next step with the distributor is not agreed upon by the team." is a whole sentence, and was read as a noun
 * clause because the check wanted the sentence to end at "agreed upon". The report's question then read "That is what settles who owns the next step with the
 * distributor is not agreed upon by the team." Said of the people (by the team, to the team), it is still the same sentence.
 */
describe('a clause that says something of the people it is about is a whole sentence', () => {
  it.each([
    'Who owns the next step with the distributor is not agreed upon by the team.',
    'Who has the authority to sign off on discounts is not clear to the team.',
    'Who signs off the discount is not agreed among the sales leads.',
    /* Found on the test bed, 5 November: "see" was not among the verbs, so this read "differ on" and "That is what settles the parties see different things...". */
    'The parties see different things as the biggest safety risk at the depots.',
  ])('%s', (t) => {
    expect(isAWholeSentence(t)).toBe(true);
  });
  it('and a noun clause with nothing said of it is still not one', () => {
    for (const t of ['Who owns the next step with the distributor', 'Whether a price range counts as a budget', 'Who is accountable for pricing']) expect(isAWholeSentence(t)).toBe(false);
  });
  it('so the question reads as a sentence, never after "settles"', () => {
    expect(peopleSaidDifferentThingsAbout('Who owns the next step with the distributor is not agreed upon by the team.')).toBe('People said different things. Who owns the next step with the distributor is not agreed upon by the team.');
  });
});

/* F5 part 3 (stage 8 and 9): named people "see it differently"; unnamed, the sentence every board says is unchanged. */
describe('a difference between people named for the reader', () => {
  const say = peopleSaidDifferentThingsAbout;
  it('reads as the approved journey says it', () => {
    expect(say('the Westgate deal', 'Jane and John')).toBe('Jane and John see the Westgate deal differently.');
    expect(say('The accounts differ on the primary cause of delays.', 'You and Kwame')).toBe('You and Kwame see this differently. The accounts differ on the primary cause of delays.');
    expect(say('whether the order is signed', 'Brian and Miriam')).toBe('Brian and Miriam see differently whether the order is signed.');
    expect(say('the price list')).toBe('People said different things about the price list.');
    expect(say('the price list', 'People in this check-in')).toBe('People in this check-in said different things about the price list.');
  });
});

/* Run 6, 20 November: a topic that already says people differ was put after "see" and ended "differently differently", or after "about" with no verb to read. */
describe('a topic that itself says people differ', () => {
  const topic = 'Lucy Njeri and participants count sales differently';
  it('is said as its own sentence, named or not', () => {
    expect(peopleSaidDifferentThingsAbout(topic, 'You, Lucy and Asha')).toBe('You, Lucy and Asha see this differently. Lucy Njeri and participants count sales differently.');
    expect(peopleSaidDifferentThingsAbout(topic)).toBe('People said different things. Lucy Njeri and participants count sales differently.');
    expect(peopleSaidDifferentThingsAbout(topic, 'You, Lucy and Asha')).not.toMatch(/differently differently/);
  });
});

/*
 * A DIFFERENCE NAMES WHO SEES WHAT (20-day run, retest 16, D-02-R16-04; fix plan 16, V3). D2U2's cards read "Achieng Oduya and Wairimu
 * Kamau see this differently." and nothing more, because the topic named nothing. The caller passes the sides, and the sentence says them.
 */
describe('a difference whose topic says nothing names who sees what', () => {
  const sides = [
    { who: 'Achieng Oduya', view: '58 containers were stuffed in the week of 11 January' },
    { who: 'Wairimu Kamau', view: 'Wairimu Kamau reported 60 stuffed containers on Wednesday 13 January.' },
  ];
  it('as the lead reads it, with both people named', () => {
    expect(peopleSaidDifferentThingsAbout('', 'Achieng Oduya and Wairimu Kamau', sides)).toBe(
      'Achieng Oduya and Wairimu Kamau see this differently. Achieng Oduya said 58 containers were stuffed in the week of 11 January. Wairimu Kamau reported 60 stuffed containers on Wednesday 13 January.',
    );
  });
  it('and a topic that only says people differ is said through the sides too', () => {
    expect(peopleSaidDifferentThingsAbout('people see two things differently', 'People', [{ who: 'You', view: 'You count 58.' }, { who: 'Wairimu Kamau', view: 'Wairimu Kamau counts 60.' }]))
      .toBe('People said different things. You count 58. Wairimu Kamau counts 60.');
  });
  it('and with no sides it stays as it was', () => {
    expect(peopleSaidDifferentThingsAbout('', 'Achieng Oduya and Wairimu Kamau')).toBe('Achieng Oduya and Wairimu Kamau see this differently.');
  });
});
