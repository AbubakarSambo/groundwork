import { aTargetSaid, saidBack } from './a-check-in-set-up-by-talking';
import { aFigureWithItsUnit } from '../board/release-4-teams';

/*
 * D-361M (20-day run, day 02, retest 8, Kwabena on WhatsApp and by email). He wrote "GHS 240,000" and read "240000 GHS"; "Yaw 1" read
 * "1 VAT refund claims"; and Kojo, added alone to D2W2 VAT returns, was "they". The figure is said as the board writes it, one owner, and one
 * person is named.
 */
describe('a target said back reads as it was written', () => {
  it('money with its currency first and commas, and one of something said as one', () => {
    expect(aTargetSaid({ name: 'Tax fees collected', target: 240000, unit: 'GHS', whose: 'team', dueOn: '2027-03-26' } as any)).toBe("The team's target is Tax fees collected, GHS 240,000, due on Friday 26 March.");
    expect(aTargetSaid({ name: 'VAT refund claims lodged with GRA', target: 1, unit: 'VAT refund claims', whose: 'Yaw Darko', dueOn: '2027-02-19' } as any)).toBe("Yaw Darko's target is VAT refund claims lodged with GRA, 1 VAT refund claim, due on Friday 19 February.");
    expect(aFigureWithItsUnit(2, 'VAT refund claims')).toBe('2 VAT refund claims');
    expect(aFigureWithItsUnit(1, 'business')).toBe('1 business');
    /* D-364M (retest 9): "1 audit querie". */
    expect(aFigureWithItsUnit(1, 'GRA VAT audit queries')).toBe('1 GRA VAT audit query');
    expect(aFigureWithItsUnit(1, 'boxes')).toBe('1 box');
    expect(aFigureWithItsUnit(1, 'businesses')).toBe('1 business');
    expect(aFigureWithItsUnit(1, 'days')).toBe('1 day');
  });
  it('one person added is named, never "they"', () => {
    const said = saidBack({ newOnes: [], changes: [{ checkInId: 'g-vat', label: 'D2W2 VAT returns', add: [{ name: 'Kojo Antwi', email: 'kojo.antwi@mba-advisory.test', phone: '+233244500006', invited: { byEmail: true, onWhatsApp: true } }] }], asked: 'talking', said: [] } as any);
    console.log(`KWABENA READS (D-361M)\n${said}`);
    expect(said).toContain('and Kojo will be invited by email and on WhatsApp');
    expect(said).not.toMatch(/\bthey will be invited/);
  });
});
