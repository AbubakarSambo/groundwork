import { AssistantService } from './assistant.service';
import { NOTHING_YET, saidBack, theModelsTurn, theTurnForTheModel, type OnTheRosterForSetUp } from './a-check-in-set-up-by-talking';
import { withoutTheLeadAsSomebodyToInvite } from './the-roster-a-set-up-reads';
import { WhatsAppAddOnService } from '../billing/whatsapp-add-on.service';

/*
 * 20-day run, fix round 6, group G3 (Ask's side). What a lead reads when she sets a check-in up by talking to Groundwork, and what is kept.
 *  - D-01-R5-02: a guest "from Sahihi Office Supplies" was set up with no company, so the check-in had no two sides.
 *  - D-08-R1-02: Amani said she answers too and was never told so.
 *  - D-03-R1-03: WhatsApp was dropped from the say-back without saying the free places were full.
 *  - D-19-R5-01: the set-up read "joined" from a sign-in, while the board reads the one joined rule.
 */
const ROSTER: OnTheRosterForSetUp[] = [
  { externalId: 'x-amani', displayName: 'Amani Wekesa', email: 'amani@studio.test' },
  { externalId: 'x-kito', displayName: 'Kito Mwangi', email: 'kito@studio.test' },
  { externalId: 'x-wambui', displayName: 'Wambui Njoroge', email: 'wambui@studio.test' },
];
const aCheckIn = (people: any[], extra: any = {}) => ({
  reply: 'Here it is.', stops: false, somethingElse: false,
  newCheckIns: [{ name: 'Studio direction', updatesOn: 'where the studio should go next', asks: 'where they think the studio should go next', brief: 'Each week you tell Amani where you think the studio should go next.', cadence: 'WEEKLY', people, ...extra }],
});
const readAsTheSetUpReadsIt = (raw: any, message: string) => {
  const turn = theModelsTurn(raw, NOTHING_YET, ROSTER, 'x-amani', message)!;
  return withoutTheLeadAsSomebodyToInvite(turn.so, ROSTER, 'x-amani');
};

describe('Ask set-up keeps what was said (G3, round 6)', () => {
  it('D-01-R5-02: a guest from another company is said back with her company and invited with it', async () => {
    const message = 'Set up a one-time check-in on the supply agreement with Wanza Kioko from Sahihi Office Supplies, wanza@sahihi.test';
    const so = readAsTheSetUpReadsIt(aCheckIn([{ name: 'Wanza Kioko', email: 'wanza@sahihi.test', organisation: 'Sahihi Office Supplies' }], { cadence: 'ONE_TIME' }), message);
    expect(saidBack(so)).toContain('Wanza Kioko from Sahihi Office Supplies (wanza@sahihi.test) will be in it');

    const s: any = Object.create(AssistantService.prototype);
    s.prisma = { scheduledWhatsApp: { findFirst: jest.fn(async () => null) } };
    s.grounds = { addParticipant: jest.fn(async () => ({ id: 'p1', invitedAt: new Date() })) };
    await s.inviteToIt('org', 'u-amani', 'g1', so.newOnes[0].people);
    expect(s.grounds.addParticipant.mock.calls[0][3]).toMatchObject({ email: 'wanza@sahihi.test', displayName: 'Wanza Kioko', organisationGiven: 'Sahihi Office Supplies' });
  });

  it('D-08-R1-02: a lead who answers too is told so, and her part stays hers', () => {
    const so = readAsTheSetUpReadsIt(aCheckIn([{ name: 'Amani', id: 'x-amani' }, { name: 'Kito', id: 'x-kito' }, { name: 'Wambui', id: 'x-wambui' }]), 'Me, Kito and Wambui, every week');
    const n = so.newOnes[0];
    expect(n.takesPart).toBe(true);
    expect(n.people.map((p) => p.name)).toEqual(['Kito Mwangi', 'Wambui Njoroge']);
    expect(n.lead).toBeUndefined();
    const said = saidBack(so);
    expect(said).toContain('You, Kito and Wambui each answer.');
    expect(said).not.toMatch(/Amani Wekesa \(/);
    /* The model is shown her part on the next turn, so it keeps her in. */
    expect(theTurnForTheModel(so, ROSTER, 'x-amani', 'ok')).toContain('the person setting it up answers in it too');
  });

  it('D-03-R1-03: a number WhatsApp will not carry is said with why, in the add-on\'s own words', () => {
    const full = 'Your organisation has used all its WhatsApp messages for this month, so this check-in stays in the app. WhatsApp starts again on 1 January 2027.';
    const so: any = readAsTheSetUpReadsIt(aCheckIn([{ name: 'Kito', id: 'x-kito', phone: '+254700000001' }, { name: 'Wambui', id: 'x-wambui', phone: '+254700000002' }]), 'Kito +254700000001 and Wambui +254700000002, weekly');
    so.newOnes[0].people = so.newOnes[0].people.map((p: any) => ({ ...p, invited: { byEmail: true, onWhatsApp: false, notOnWhatsAppBecause: full } }));
    expect(saidBack(so)).toContain(`will be in it, and each of them will be invited by email. Kito and Wambui will not get it on WhatsApp. ${full}`);
  });

  it('D-03-R1-03: the reason is read from the add-on when WhatsApp will not carry the number', async () => {
    const s: any = Object.create(AssistantService.prototype);
    s.prisma = { person: { findFirst: jest.fn(async () => null) }, groundParticipant: { findFirst: jest.fn(async () => null) }, organization: { findUnique: jest.fn(async () => null) } };
    s.whatsapp = { isEnabled: async () => true, reaches: jest.fn(async () => false) };
    jest.spyOn(WhatsAppAddOnService.prototype, 'mayWeSend').mockResolvedValue({ send: false, why: 'at the limit', saying: 'The month is used up.' } as any);
    const so = { ...NOTHING_YET, newOnes: [{ people: [{ name: 'Kito Mwangi', email: 'kito@studio.test', phone: '+254700000001' }] }] } as any;
    const read = await s.howEachIsInvited('org', so);
    expect(read.newOnes[0].people[0].invited).toMatchObject({ onWhatsApp: false, notOnWhatsAppBecause: 'The month is used up.' });
    jest.restoreAllMocks();
  });

  it('D-19-R5-01: somebody with a sign-in who has not accepted reads as not joined yet, by the one joined rule', async () => {
    const s: any = Object.create(AssistantService.prototype);
    const omari = { id: 'p-omari', userId: 'u-omari', email: 'omari@audit.test', nameGiven: null, user: { firstName: 'Omari', lastName: 'Juma' }, partyType: 'CONTRIBUTOR', cameThroughTheLink: false, acceptedAt: null, checkIns: [] };
    const neema = { id: 'p-neema', userId: 'u-neema', email: 'neema@audit.test', nameGiven: null, user: { firstName: 'Neema', lastName: 'Said' }, partyType: 'CONTRIBUTOR', cameThroughTheLink: false, acceptedAt: new Date(), checkIns: [] };
    s.prisma = {
      person: { findFirst: jest.fn(async () => ({ linkedUserId: 'u-zuri', email: 'zuri@audit.test', phone: '+254700000009' })) },
      ground: { findMany: jest.fn(async () => [{ id: 'g-s20', label: 'S20 Audit fieldwork', cadence: 'WEEKLY', cadenceAnchorDay: 4, status: 'ACTIVE', checkIns: [], participants: [omari, neema] }]) },
      organization: { findUnique: jest.fn(async () => null) },
      groundParticipant: { findMany: jest.fn(async () => []) },
    };
    const runs = await s.whatSheRuns('org', 'x-zuri');
    const turn = theTurnForTheModel(NOTHING_YET, [], 'x-zuri', 'Has Omari joined?', runs);
    expect(turn).toContain('Omari Juma, not joined yet');
    expect(turn).toContain('Neema Said, joined');
  });
});
