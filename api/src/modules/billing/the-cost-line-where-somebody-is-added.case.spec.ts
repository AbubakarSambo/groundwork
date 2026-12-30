import { whatAddingSomebodySays, anOrdinal } from './what-a-month-costs';

/**
 * THE COST LINE WHERE SOMEBODY IS ADDED (Hafsah, 21 November 2026). One line, worked out from the prices Plan and billing reads,
 * and a price only when it will be charged.
 */
describe('the cost line', () => {
  const PAYING = { charged: true, taken: 15, included: 20, extraSeatCents: 500 } as const;
  it('within the seats: the seat it is, and that the bill does not change, with no yes needed', () => {
    expect(whatAddingSomebodySays(PAYING)).toEqual({ line: 'This is your 16th of 20 seats, so your bill doesn’t change.', needsAYes: false });
  });
  it('a new seat: what it adds from today, and a yes, by name', () => {
    expect(whatAddingSomebodySays({ ...PAYING, taken: 20, name: 'Juma' })).toEqual({ line: 'This needs a new seat. It adds $5 a month from today. Add Juma?', needsAYes: true });
  });
  /* Hafsah, 10 December 2026: WhatsApp is part of every plan; the add-on, its switch, the $4 per person and the 20-person cap are gone. */
  it('WhatsApp adds nothing: no line about it, whoever is added', () => {
    const r = whatAddingSomebodySays({ ...PAYING, name: 'Juma' });
    expect(r).not.toHaveProperty('whatsappLine');
    expect(JSON.stringify(r)).not.toMatch(/WhatsApp/);
  });
  it('while the free trial\'s switch is off, nothing is charged and no price is said', () => {
    /* Changed in recording 19 (F1): one plain statement, true for the free time, with the day it ends where one is known. */
    const r = whatAddingSomebodySays({ ...PAYING, charged: false, freeUntil: new Date('2027-02-01T00:00:00Z'), taken: 25 });
    expect(r).toEqual({ line: 'Adding people costs nothing until 1 February 2027.', needsAYes: false });
    expect(JSON.stringify(r)).not.toMatch(/\$/);
    expect(whatAddingSomebodySays({ ...PAYING, charged: false, taken: 25 }).line).toBe('Adding people costs nothing now.');
  });
  it('the 21st, 22nd, 23rd, 11th and 112th seat', () => {
    expect([21, 22, 23, 11, 112].map(anOrdinal)).toEqual(['21st', '22nd', '23rd', '11th', '112th']);
  });
});
