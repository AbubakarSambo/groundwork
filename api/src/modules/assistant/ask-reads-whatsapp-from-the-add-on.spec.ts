import { AssistantService } from './assistant.service';
import { WhatsAppAddOnService } from '../billing/whatsapp-add-on.service';

/**
 * 20-day retest 5, D-03-R5-01. Patrick asked whether Brian was doing the Kagadi fridge check-ins on WhatsApp and read "No, WhatsApp is not
 * switched on for your organisation", a guess from the plan and its price. Ask reads the platform's switch, the month's limit and, for each
 * person in the check-ins the reader runs, WhatsAppService.reaches, the one rule the door reads.
 *
 * Changed 24 December 2026: WhatsApp is part of every plan and of the free month for a team of any size (Hafsah, 10 December 2026), so the
 * 20 free places and the organisation's own switch, which these cases used to check, are gone. The month's limit is what can hold it now.
 */
function aService(reaches: boolean, isOn = true) {
  const service: any = Object.create(AssistantService.prototype);
  service.prisma = {
    ground: { findMany: jest.fn(async () => [{ label: 'R5-03 Kagadi solar fridge installs', participants: [{ userId: null, email: 'brian@mwangaza.test' }] }]) },
    person: { findFirst: jest.fn(async () => ({ displayName: 'Brian Okello' })), findMany: jest.fn(async () => [{ phone: '+256700000001' }]) },
  };
  service.whatsapp = { reaches: jest.fn(async () => reaches), isEnabled: jest.fn(async () => isOn) };
  return service;
}

afterEach(() => jest.restoreAllMocks());

describe('Ask reads WhatsApp from its one owner, not from the plan (D-03-R5-01)', () => {
  it('says why nothing goes, and that Brian is reached by email, once the month\'s limit is reached', async () => {
    jest.spyOn(WhatsAppAddOnService.prototype, 'standing').mockResolvedValue({ sending: false, heldBecause: 'at the limit' } as any);
    const said = await aService(false).whatsAppAsAskReadsIt('org-mwangaza', 'u-patrick');
    expect(said).toContain('Your organisation has used all its WhatsApp messages for this month');
    expect(said).toContain('In "R5-03 Kagadi solar fridge installs", Brian Okello is not reached on WhatsApp, so is reached by email and in the app.');
  });

  it('says it is included for everybody, and that Brian is reached, when the one rule says so', async () => {
    jest.spyOn(WhatsAppAddOnService.prototype, 'standing').mockResolvedValue({ sending: true, heldBecause: null } as any);
    expect(await aService(true).whatsAppAsAskReadsIt('org-mwangaza', 'u-patrick')).toBe('WhatsApp is included in every plan and in the free month, for everybody in your organisation.\nIn "R5-03 Kagadi solar fridge installs", Brian Okello is reached on WhatsApp.');
  });

  it('says WhatsApp is not working only while Groundwork\'s own WhatsApp is off', async () => {
    jest.spyOn(WhatsAppAddOnService.prototype, 'standing').mockResolvedValue({ sending: true, heldBecause: null } as any);
    expect(await aService(false, false).whatsAppAsAskReadsIt('org-mwangaza', 'u-patrick')).toMatch(/^WhatsApp is not working on Groundwork at the moment, so check-ins stay in the app and go by email\./);
  });
});
