import { canTheyCheckInOnWhatsApp, theirPhoneLine, itAsksOnWhatsApp } from './can-they-check-in-on-whatsapp';

/**
 * WHETHER A PERSON CAN CHECK IN ON WHATSAPP, FROM THE RECORD (Hafsah, 21 November 2026; corrected the same day after a browser
 * test). "Checks in" only once they have written from that number; before that, "Can check in". And their row's number, connection
 * and WhatsApp read as one plain line, every fact kept.
 */
describe('can they check in on WhatsApp', () => {
  const ON = { organisationName: 'Msingi Foods', phone: '+254700100008', where: 'connected' as const, checkInsOnWhatsApp: ['Sales team, Q4'] };
  it('"Checks in" once they have written from the number', () => {
    expect(canTheyCheckInOnWhatsApp(ON)).toBe('Checks in on WhatsApp in Sales team, Q4.');
    expect(canTheyCheckInOnWhatsApp({ ...ON, checkInsOnWhatsApp: ['Sales team, Q4', 'Deliveries', 'Stock'] })).toBe('Checks in on WhatsApp in Sales team, Q4, Deliveries and Stock.');
  });
  it('"Can check in" while nothing has come from the number yet, never that it has happened', () => {
    for (const where of ['not-connected', 'waiting'] as const) {
      expect(canTheyCheckInOnWhatsApp({ ...ON, where })).toBe('Can check in on WhatsApp in Sales team, Q4.');
      expect(canTheyCheckInOnWhatsApp({ ...ON, where })).not.toMatch(/^Checks/);
    }
  });
  /* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
  it('never because the organisation\'s WhatsApp is off: there is no such thing any more', () => {
    expect(canTheyCheckInOnWhatsApp({ ...ON, ...({ whatsappIsOn: false } as any) })).toBe('Checks in on WhatsApp in Sales team, Q4.');
    expect(canTheyCheckInOnWhatsApp(ON)).not.toMatch(/WhatsApp is off/);
  });
  it('not without a number, nor when none of their check-ins asks on WhatsApp', () => {
    expect(canTheyCheckInOnWhatsApp({ ...ON, phone: null, where: 'no-number' })).toBe('Can’t check in on WhatsApp yet, because no phone number is saved for them.');
    expect(canTheyCheckInOnWhatsApp({ ...ON, checkInsOnWhatsApp: [] })).toBe('Can’t check in on WhatsApp yet, because none of their check-ins asks on WhatsApp.');
  });
  /* Recording 17, F1.6: Fatima's row said "Runs 2 check-ins" and "Can check in on WhatsApp in Federal requests and National Assembly". */
  it('somebody who runs every check-in they are on and takes part in none is asked nothing on WhatsApp, with a number or without', () => {
    /* Changed in recording 19 (F1): the check-ins she runs are named; Fatima's row said "Runs these check-ins" without saying which. */
    expect(canTheyCheckInOnWhatsApp({ ...ON, where: 'waiting', checkInsOnWhatsApp: [], onlyRuns: ['Federal requests', 'National Assembly'] })).toBe('Runs Federal requests and National Assembly but takes part in neither, so WhatsApp asks nothing.');
    expect(theirPhoneLine({ ...ON, where: 'waiting', checkInsOnWhatsApp: [], onlyRuns: ['Federal requests', 'National Assembly'] })).toBe('+254 700 100 008, waiting for their first message on WhatsApp. Runs Federal requests and National Assembly but takes part in neither, so WhatsApp asks nothing.');
    expect(canTheyCheckInOnWhatsApp({ ...ON, where: 'waiting', checkInsOnWhatsApp: [], onlyRuns: ['Federal requests'] })).toBe('Runs Federal requests but does not take part in it, so WhatsApp asks nothing.');
    /* And Patience, on no check-in, read "none of their check-ins asks on WhatsApp", as if she had some. */
    expect(canTheyCheckInOnWhatsApp({ ...ON, checkInsOnWhatsApp: [], onNone: true })).toBe('Not in a check-in yet, so WhatsApp asks nothing.');
  });
  it('a check-in asks on WhatsApp while it runs, unless its lead kept it in the app', () => {
    expect(itAsksOnWhatsApp({ status: 'ACTIVE', overWhatsApp: null })).toBe(true);
    expect(itAsksOnWhatsApp({ status: 'ACTIVE', overWhatsApp: false })).toBe(false);
    expect(itAsksOnWhatsApp({ status: 'COMPLETED', overWhatsApp: true })).toBe(false);
  });
});

describe('their row\'s phone line, as one line', () => {
  const ON = { organisationName: 'Msingi Foods', phone: '+254700100008', where: 'connected' as const, checkInsOnWhatsApp: ['Sales team, Q4'] };
  it('the number, whether it is connected, and WhatsApp', () => {
    expect(theirPhoneLine(ON)).toBe('+254 700 100 008, connected. Checks in on WhatsApp in Sales team, Q4.');
    expect(theirPhoneLine({ ...ON, where: 'not-connected' })).toBe('+254 700 100 008, not connected yet. Can check in on WhatsApp in Sales team, Q4.');
    expect(theirPhoneLine({ ...ON, where: 'waiting' })).toBe('+254 700 100 008, waiting for their first message on WhatsApp. Can check in on WhatsApp in Sales team, Q4.');
  });
  it('no number', () => {
    expect(theirPhoneLine({ ...ON, phone: null, where: 'no-number' })).toBe('No phone number yet, so they can’t check in on WhatsApp.');
  });
  /* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
  it('never says WhatsApp is off: the number and its connection are always said', () => {
    expect(theirPhoneLine({ ...ON, ...({ whatsappIsOn: false } as any) })).toBe('+254 700 100 008, connected. Checks in on WhatsApp in Sales team, Q4.');
    expect(theirPhoneLine({ ...ON, phone: null, where: 'no-number' })).toBe('No phone number yet, so they can’t check in on WhatsApp.');
  });
  it('no colon joins the pieces', () => {
    for (const r of [ON, { ...ON, where: 'not-connected' as const }, { ...ON, where: 'waiting' as const }]) expect(theirPhoneLine(r)).not.toMatch(/:/);
  });
});
