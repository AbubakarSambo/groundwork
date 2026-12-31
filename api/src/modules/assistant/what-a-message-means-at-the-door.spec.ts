import { whatTheMessageMeans, whereTheyStandSaid, THE_DOOR_SCHEMA } from './what-a-message-means-at-the-door';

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
});
