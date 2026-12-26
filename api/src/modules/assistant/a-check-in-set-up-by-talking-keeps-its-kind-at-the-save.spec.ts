import { AssistantService } from './assistant.service';

/*
 * D-359M (20-day run, day 02, retest 8, Kwabena by email). "D2W2 Engagement fees", fee notes raised and GHS collected, was saved after his yes
 * with no kind of work, so its board was the generic one until a later read. The set-up by talking now keeps the kind at the save, on both
 * save paths (her own check-in, and one set up for somebody else to run), reading it again where the say-back's read gave none.
 */
function theSetUp() {
  const s: any = Object.create(AssistantService.prototype);
  s.logger = { warn: () => undefined, log: () => undefined, error: () => undefined };
  s.prisma = { person: { findMany: jest.fn(async () => []) }, ground: { update: jest.fn(async () => ({})) } };
  s.grounds = { create: jest.fn(async () => { throw new Error('stop here'); }), createForLead: jest.fn(async () => { throw new Error('stop here'); }) };
  s.theSituationAndKindSheMeans = jest.fn(async () => ({ scenario: 'TEAM_UPDATES', kindOfWork: 'debt_collection' }));
  return s;
}
const ENGAGEMENT: any = { label: 'D2W2 Engagement fees', cadence: 'WEEKLY', updatesOn: 'the fee notes raised to tax clients and what has been collected', people: [{ name: 'Kojo Antwi', email: 'kojo.antwi@mba-advisory.test' }] };
const SAID = [{ words: 'Please set up a weekly check-in called D2W2 Engagement fees for me to run, on the fee notes we raise to tax clients and what has been collected.' }];

describe('a check-in set up by talking keeps its kind of work at the save (D-359M)', () => {
  it('her own check-in: read again at the save when the say-back gave none, and saved with it', async () => {
    const s = theSetUp();
    await s.openANewCheckIn('org', 'u-kwabena', SAID, ENGAGEMENT);
    expect(s.theSituationAndKindSheMeans).toHaveBeenCalledTimes(1);
    expect(s.grounds.create.mock.calls[0][2]).toMatchObject({ kindOfWork: 'debt_collection' });
    /* Read at the save, never said back, so it stays a read a later read may change. */
    expect(s.grounds.create.mock.calls[0][3]).toEqual({ theKindWasAgreed: false });
  });
  it('the kind read with the say-back is kept as it is, with no second read', async () => {
    const s = theSetUp();
    await s.openANewCheckIn('org', 'u-kwabena', SAID, { ...ENGAGEMENT, kindOfWork: 'office_open_items' });
    expect(s.theSituationAndKindSheMeans).not.toHaveBeenCalled();
    expect(s.grounds.create.mock.calls[0][2].kindOfWork).toBe('office_open_items');
    /* D-03-R4-01: Patrick said yes to "It gets the board for distribution operations", so it is kept as his choice and no re-read empties it. */
    expect(s.grounds.create.mock.calls[0][3]).toEqual({ theKindWasAgreed: true });
  });
  it('one set up for somebody else to run is saved with the kind too', async () => {
    const s = theSetUp();
    await s.openANewCheckIn('org', 'u-efua', SAID, { ...ENGAGEMENT, lead: { name: 'Kwabena Boateng', email: 'kwabena.boateng@mba-advisory.test' } });
    expect(s.grounds.createForLead.mock.calls[0][2]).toMatchObject({ kindOfWork: 'debt_collection', leadEmail: 'kwabena.boateng@mba-advisory.test' });
  });
});
