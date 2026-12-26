import { whatHappenedSaid } from './what-happened-on-the-platform';

/** The console's recent activity, said in the counts' own words (20-day run, day 01, D-016 and D-028). */
describe('what happened, as staff read it', () => {
  it('says each event as a sentence, with the check-in and the organisation by name', () => {
    expect(whatHappenedSaid('ground_created', 'Glaze orders', 'Kiln and Clay')).toBe('The check-in “Glaze orders” was created at Kiln and Clay.');
    expect(whatHappenedSaid('checkin_completed', 'Glaze orders', 'Kiln and Clay')).toBe('Somebody at Kiln and Clay checked in on “Glaze orders”.');
    expect(whatHappenedSaid('ground_resolved', 'Glaze orders', 'Kiln and Clay')).toBe('The check-in “Glaze orders” at Kiln and Clay came to an end.');
  });
  it('never shows a code', () => {
    for (const t of ['ground_created', 'checkin_completed', 'ground_resolved'] as const) {
      expect(whatHappenedSaid(t, 'Glaze orders', 'Kiln and Clay')).not.toMatch(/[A-Z]{4,}|_/);
    }
  });
});
