import { theTwoSides, theOtherCompanysName } from './the-two-sides-of-an-agreement';
import { THE_LEAD, thePerson, theLinesThisReaderMayRead } from '../conversation/who-may-read-a-line';

/**
 * THE TWO SIDES OF AN AGREEMENT, AS EACH READER READS THEM (D-040). Kevin of Kodi runs the office cleaning agreement; Halima Juma of Safi
 * Cleaners is the other side, a guest. Each side is named, with its people and its own reading, and a difference between them is said.
 */
const PEOPLE = [
  { participantId: 'p-kevin', name: 'Kevin Otieno', theirs: false },
  { participantId: 'p-halima', name: 'Halima Juma', theirs: true },
];
/* What each side promised, as the board serves it: the one source both sections read (D-040, retest 12). */
const OBLIGATIONS = [
  { participantId: 'p-kevin', who: 'Kevin Otieno', promised: ['The offices are cleaned every weekday before 8am'], othersWaitFor: [] },
  { participantId: 'p-halima', who: 'Halima Juma', promised: ['We clean three times a week, in the evening.'], othersWaitFor: [] },
];
const DIVERGENCE = { items: [{ topic: 'how often the offices are cleaned', positions: [{ who: 'Kevin Otieno' }, { who: 'Halima Juma' }] }] };

describe('the two sides of an agreement', () => {
  it('the lead reads each side named, its people, its own reading, and the difference said plainly', () => {
    expect(theTwoSides({ ourName: 'Kodi Facilities', theirName: 'Safi Cleaners', people: PEOPLE, readerParticipantId: 'p-kevin', obligations: OBLIGATIONS, divergence: DIVERGENCE })).toEqual({
      sides: [
        { name: 'Kodi Facilities', yours: true, people: ['Kevin Otieno'], reading: ['Kevin Otieno said, "The offices are cleaned every weekday before 8am."'], beingRead: null },
        { name: 'Safi Cleaners', yours: false, people: ['Halima Juma'], reading: ['Halima Juma said, "We clean three times a week, in the evening."'], beingRead: null },
      ],
      differences: ['Kodi Facilities and Safi Cleaners see differently how often the offices are cleaned.'],
    });
  });

  it('the guest reads her own side as hers', () => {
    const sides = theTwoSides({ ourName: 'Kodi Facilities', theirName: 'Safi Cleaners', people: PEOPLE, readerParticipantId: 'p-halima', obligations: OBLIGATIONS, divergence: DIVERGENCE })!.sides;
    expect(sides.map((s) => [s.name, s.yours])).toEqual([['Kodi Facilities', false], ['Safi Cleaners', true]]);
  });

  it('never guesses a company name, and says when no difference has been found', () => {
    const out = theTwoSides({ ourName: 'Kodi Facilities', theirName: null, people: PEOPLE, obligations: OBLIGATIONS, divergence: null })!;
    expect(out.sides[1].name).toBe('The other side');
    expect(out.differences).toEqual(['No difference between the two readings has been found so far.']);
  });

  it('a line already in Groundwork\'s words, naming its person, is said as it is', () => {
    const said = [{ participantId: 'p-halima', who: 'Halima Juma', promised: ['Halima Juma committed to sending the signed copy by Friday.'] }];
    expect(theTwoSides({ ourName: 'Kodi Facilities', theirName: 'Safi Cleaners', people: PEOPLE, obligations: said })!.sides[1].reading).toEqual(['Halima Juma committed to sending the signed copy by Friday.']);
  });

  it('a side whose terms reach What each side promised has its reading in The two sides, not "has not said" (D-040, retest 12)', () => {
    const sides = theTwoSides({ ourName: 'Kodi Facilities', theirName: 'Safi Cleaners', people: PEOPLE, readerParticipantId: 'p-halima', obligations: OBLIGATIONS })!.sides;
    expect(sides.every((s) => s.reading.length > 0)).toBe(true);
  });

  it('names the other side as the company the record says they answer for, before the organisation their sign-in belongs to (D-258A)', async () => {
    const prisma = { organizationMembership: { findMany: jest.fn().mockResolvedValue([]) } };
    expect(await theOtherCompanysName(prisma, 'org-kodi', [{ userId: 'u-halima', organisationGiven: 'Safi Cleaners' }])).toBe('Safi Cleaners');
    /* Halima's only membership is her guest one here: no company is known, and the side stays "The other side", never "Guests". */
    expect(await theOtherCompanysName(prisma, 'org-kodi', [{ userId: 'u-halima', organisationGiven: null }])).toBeNull();
    prisma.organizationMembership.findMany.mockResolvedValue([{ organization: { name: 'Safi Cleaners' } }]);
    expect(await theOtherCompanysName(prisma, 'org-kodi', [{ userId: 'u-halima', organisationGiven: '' }])).toBe('Safi Cleaners');
  });

  it('a check-in with nobody from another company has no sides', () => {
    expect(theTwoSides({ ourName: 'Kodi', theirName: null, people: [PEOPLE[0]] })).toBeNull();
  });
});

describe('her terms, as she set them out (D-040, retest 13)', () => {
  const TERMS = [
    { participantId: 'p-halima', words: 'We are quoting KES 12,000 a month for the windows. That is all the glass on both floors, one Saturday each month.', summary: 'Halima Juma quoted KES 12,000 a month for cleaning the windows each month' },
    { participantId: 'p-halima', words: 'If he is more than 30 minutes late we want KES 1,000 extra.', summary: 'Halima Juma asked for KES 1,000 more if the guard is late' },
  ];
  const PROMISE = [{ participantId: 'p-halima', who: 'Halima Juma', promised: ['In check-in 1, Halima Juma said, "I will email Kevin the quote tomorrow." Nobody has said yet whether it happened.'] }];

  it('Kevin, who runs it, reads each of her terms in her words, once, never a quote inside a quote', () => {
    const halima = theTwoSides({ ourName: 'Kodi', theirName: 'Safi Cleaners', people: PEOPLE, readerParticipantId: 'p-kevin', obligations: PROMISE, terms: TERMS })!.sides[1];
    expect(halima.reading).toEqual([
      'Halima Juma said, "We are quoting KES 12,000 a month for the windows. That is all the glass on both floors, one Saturday each month."',
      'Halima Juma said, "If he is more than 30 minutes late we want KES 1,000 extra."',
    ]);
  });

  it('an admin who reads it in Groundwork\'s words reads the summary of each term', () => {
    const halima = theTwoSides({ ourName: 'Kodi', theirName: 'Safi Cleaners', people: PEOPLE, obligations: PROMISE, terms: TERMS.map((t) => ({ ...t, words: null })) })!.sides[1];
    /* Changed for D-354W: the read writes each summary as one whole sentence naming who, and it is said as written. */
    expect(halima.reading).toEqual(['Halima Juma quoted KES 12,000 a month for cleaning the windows each month.', 'Halima Juma asked for KES 1,000 more if the guard is late.']);
  });
});

/* D-040, retest 14: the sides read the terms the record keeps as terms (TERM, D-307A), with the summary the same read wrote (D-238). */
describe('the terms the record keeps as terms', () => {
  const { theTermsEachPersonSetOut } = require('./the-two-sides-of-an-agreement');
  const checkIns = [
    { id: 'c-new', participantId: 'p-halima', sessionReport: { kind: 'assessment', version: 1, areas: [{ item: 'An item of the read', words: 'Something else she said.' }] } },
    { id: 'c-old', participantId: 'p-halima', sessionReport: { kind: 'assessment', version: 1, areas: [{ item: 'the quote of KES 4,500 a month', words: 'KES 4,500 a month for six bins.' }] } },
  ];
  const lines = [
    { checkInId: 'c-new', participantId: 'p-halima', text: 'KES 4,500 a month for six bins, emptied on Tuesdays.', summary: 'the monthly price for six bins and the day they are emptied' },
    { checkInId: 'c-new', participantId: 'p-halima', text: 'Twelve months, with 30 days notice.', summary: null },
  ];
  const prisma = { checkIn: { findMany: async () => checkIns }, recordEntry: { findMany: async () => lines } };

  it('reads the record lines of a check-in that has them, and the read\'s items of one that has none', async () => {
    const terms = await theTermsEachPersonSetOut(prisma, 'g-1', THE_LEAD);
    expect(terms).toEqual([
      { participantId: 'p-halima', words: 'KES 4,500 a month for six bins, emptied on Tuesdays.', summary: 'the monthly price for six bins and the day they are emptied' },
      { participantId: 'p-halima', words: 'Twelve months, with 30 days notice.', summary: '' },
      { participantId: 'p-halima', words: 'KES 4,500 a month for six bins.', summary: 'the quote of KES 4,500 a month' },
    ]);
  });

  it('an admin never reads her words, even where no summary is kept', async () => {
    const terms = (await theTermsEachPersonSetOut(prisma, 'g-1', THE_LEAD)).map((t: any) => ({ ...t, words: null }));
    const halima = theTwoSides({ ourName: 'Kodi', theirName: 'Safi Cleaners', people: PEOPLE, terms })!.sides[1];
    /* Changed for D-354W: a summary is said as the read wrote it. */
    expect(halima.reading).toEqual(['The monthly price for six bins and the day they are emptied.', 'The quote of KES 4,500 a month.']);
    /* "set out one more term" under the summaries told the reader nothing (D-325A, retest 16), so it is no longer said. */
    expect(halima.reading.join(' ')).not.toMatch(/Twelve months|Tuesdays/);
  });
});

/* One-source audit R1: a person reads their own terms, from the lines they may read, and never a line about somebody else. */
describe('the terms a person reads', () => {
  const { theTermsEachPersonSetOut } = require('./the-two-sides-of-an-agreement');
  it('asks only for their own check-ins, and only for the lines the one rule lets them read', async () => {
    const asked: any = {};
    const prisma = {
      checkIn: { findMany: async (q: any) => { asked.checkIns = q; return [{ id: 'c-1', participantId: 'p-halima', sessionReport: null }]; } },
      recordEntry: { findMany: async (q: any) => { asked.lines = q; return []; } },
    };
    await theTermsEachPersonSetOut(prisma, 'g-1', thePerson('p-halima'), null);
    expect(asked.checkIns.where).toEqual({ groundId: 'g-1', status: 'COMPLETED', participantId: 'p-halima' });
    expect(asked.lines.where).toEqual({ checkInId: { in: ['c-1'] }, disputedAt: null, ...theLinesThisReaderMayRead(thePerson('p-halima'), null) });
  });
});

/* D-040, retest 15: seven terms with no summary are said once, as a count. */
describe('terms with no summary', () => {
  it('are counted once', () => {
    const terms = Array.from({ length: 7 }, () => ({ participantId: 'p-halima', words: null, summary: '' }));
    expect(theTwoSides({ ourName: 'Kodi', theirName: 'Safi Cleaners', people: PEOPLE, terms })!.sides[1].reading).toEqual(['Halima Juma set out seven terms.']);
  });
});

describe('one summary for several terms (D-325A, retest 16)', () => {
  it('is said once, as the read wrote it', () => {
    const one = 'Halima Juma set out a two-year fixed price, written notice to end it, and access to the site';
    const terms = [
      { participantId: 'p-halima', words: null, summary: one },
      { participantId: 'p-halima', words: null, summary: one },
      { participantId: 'p-halima', words: null, summary: one },
      { participantId: 'p-halima', words: null, summary: '' },
    ];
    expect(theTwoSides({ ourName: 'Kodi', theirName: 'Safi Cleaners', people: PEOPLE, terms })!.sides[1].reading).toEqual([`${one}.`]);
  });
});

/* D-341A, D-01-R1-03: her start date was filed as an intent and her insurance as progress, and both left her side. Every line the record
   keeps from her check-in is read, whatever its kind. */
describe('a guest\'s answers reach her side whatever kind the record gives them (D-341A)', () => {
  const { theTermsEachPersonSetOut } = require('./the-two-sides-of-an-agreement');
  it('asks the record for every undisputed line, never only TERM', async () => {
    let asked: any = null;
    const prisma = {
      checkIn: { findMany: async () => [{ id: 'c-1', participantId: 'p-halima', sessionReport: null }] },
      recordEntry: { findMany: async (q: any) => { asked = q; return [
        { checkInId: 'c-1', participantId: 'p-halima', text: 'We can start Saturday 6 February if Kevin says yes this month.', summary: 'Halima Juma can start on Saturday 6 February if Kevin agrees this month.' },
        { checkInId: 'c-1', participantId: 'p-halima', text: 'We have insurance for that.', summary: 'Halima Juma said Safi Cleaners is insured for damage.' },
      ]; } },
    };
    const terms = await theTermsEachPersonSetOut(prisma, 'g-1', THE_LEAD);
    expect(asked.where.type).toBeUndefined();
    const halima = theTwoSides({ ourName: 'Kodi', theirName: 'Safi Cleaners', people: PEOPLE, terms })!.sides[1];
    expect(halima.reading).toEqual([
      'Halima Juma said, "We can start Saturday 6 February if Kevin says yes this month."',
      'Halima Juma said, "We have insurance for that."',
    ]);
  });
});
