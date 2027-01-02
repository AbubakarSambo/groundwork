import { WHAT_ENDS_A_CHECK_IN, WHAT_THEY_MEAN_PART } from './ask-understands-with-the-model';
import { whatTheMessageMeans, whereTheyStandSaid, THE_DOOR_PROMPT, THE_DOOR_SCHEMA } from './what-a-message-means-at-the-door';

/* The one reading at the door, on every channel (Hafsah, 10 December 2026: "It should be model first"). */
describe('what a message means at the door', () => {
  const where = {
    channel: 'whatsapp' as const,
    organisations: [{ id: 'o1', said: 'Coamana. It has 12 people.' }, { id: 'o2', said: 'Kestrel. It has 40 people.' }],
    currentOrganisationId: 'o1',
    openCheckIns: [{ id: 'c1', label: 'Sales team, Q4' }],
  };
  const engine = (answer: any) => ({ extract: jest.fn(async () => answer) });

  it('says what the model read, with the organisation and check-in it named from the lists it was given', async () => {
    const e = engine({ means: 'switch_organisation', organisationId: 'o2', checkInId: '' });
    expect(await whatTheMessageMeans(e, null, 'Switch kestrel', where)).toEqual({ means: 'switch_organisation', organisationId: 'o2', checkInId: null });
    expect((e.extract.mock.calls[0] as any[])[2]).toBe(THE_DOOR_SCHEMA);
  });

  it('drops an id that is not in the lists, and gives no reading for a meaning it does not know', async () => {
    expect(await whatTheMessageMeans(engine({ means: 'switch_organisation', organisationId: 'made-up' }), null, 'switch', where)).toEqual({ means: 'switch_organisation', organisationId: null, checkInId: null });
    expect(await whatTheMessageMeans(engine({ means: 'delete_everything' }), null, 'switch', where)).toBeNull();
  });

  it('gives no reading with no model, no words, or a model that fails, so the old rules decide', async () => {
    expect(await whatTheMessageMeans(null, null, 'hello', where)).toBeNull();
    expect(await whatTheMessageMeans(engine({ means: 'ask' }), null, '   ', where)).toBeNull();
    expect(await whatTheMessageMeans({ extract: jest.fn(async () => { throw new Error('down'); }) }, null, 'hello', where)).toBeNull();
  });

  it('tells the model where they stand in plain lines', () => {
    const said = whereTheyStandSaid({ ...where, listOffered: 'organisations', lastAsked: 'What moved since last time?' });
    expect(said).toContain('1. id o1: Coamana. It has 12 people. (their messages go here now)');
    /* Only the list they were just sent is numbered (31 December 2026): a "1" was read as the first of a list nobody had sent. */
    expect(said).toContain('2. id o2: Kestrel. It has 40 people.');
    expect(said).toContain('- id c1: Sales team, Q4');
    expect(said).toContain('Groundwork just sent them the numbered list of organisations.');
    expect(said).toContain('What Groundwork last asked them: "What moved since last time?"');
  });

  it('a number alone is read only beside a list that was just sent', async () => {
    const e = engine({ means: 'switch_organisation', organisationId: 'o1' });
    for (const n of ['1', ' 2. ', '40', '1)']) expect(await whatTheMessageMeans(e, null, n, where)).toBeNull();
    expect(e.extract).not.toHaveBeenCalled();
    expect(await whatTheMessageMeans(e, null, '1', { ...where, listOffered: 'organisations' })).toEqual({ means: 'switch_organisation', organisationId: 'o1', checkInId: null });
    /* With no list sent, neither the organisations nor the check-ins carry a number for the model to match. */
    expect(whereTheyStandSaid(where)).not.toMatch(/^\d+\. /m);
  });

  /* Halima, in the middle of a check-in, asked what Yusuf had said and was asked which of her four organisations she meant (31 December 2026). */
  it('a question in the middle of a conversation stays in its organisation, and news that could be for either is still asked about', async () => {
    const talking = { ...where, lastAsked: 'Which office is Batch 8 with right now?' };
    expect(await whatTheMessageMeans(engine({ means: 'ask', whichIsUnclear: true }), null, 'What did Yusuf say about me?', talking)).not.toHaveProperty('whichIsUnclear');
    expect(await whatTheMessageMeans(engine({ means: 'the_check_in', whichIsUnclear: true }), null, 'the letter came today', talking)).toHaveProperty('whichIsUnclear', true);
    expect(await whatTheMessageMeans(engine({ means: 'ask', whichIsUnclear: true }), null, 'What is my deadline?', where)).toHaveProperty('whichIsUnclear', true);
  });
});

/* 31 December 2026: "yo", a hello back, then "nvm" closed Yusuf's check-in for good; and Halima's "I feel like quitting" was answered with a menu of organisations. */
describe('what ends a check-in, and how somebody feels', () => {
  it('both readings that can end a check-in read the one definition of an end, against what was said just before', () => {
    expect(THE_DOOR_PROMPT).toContain(WHAT_ENDS_A_CHECK_IN);
    expect(WHAT_THEY_MEAN_PART).toContain(WHAT_ENDS_A_CHECK_IN);
    expect(WHAT_ENDS_A_CHECK_IN).toContain('When it could be either, it is not an end.');
    /* Three of 18 live chats closed on "I do not know", one of them after "Before we finish, what will you do ...?" (2 January 2027). */
    expect(WHAT_ENDS_A_CHECK_IN).toContain('"I do not know" is such an answer');
  });
  it('how somebody feels is for the conversation they are in, and never asks which organisation', () => {
    expect(THE_DOOR_PROMPT).toContain('they are answered as a person, at once, in the conversation they are in');
    expect(THE_DOOR_PROMPT).toContain('how somebody feels, and a greeting or anything else with no news in it, is never unclear');
  });
});
