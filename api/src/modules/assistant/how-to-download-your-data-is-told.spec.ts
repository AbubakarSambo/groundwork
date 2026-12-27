import * as fs from 'fs';
import * as path from 'path';
import { GUIDE_BY_KEY } from './what-the-assistant-can-do';

/*
 * D-17-06 in Ask (20-day run, round 4, Collins). "I'd like a download of everything you keep on me ... How do I get it?" read "I cannot tell
 * you how to download a copy of your details because nothing here explains how to do that", while Settings has "Download it". The guide
 * now holds it, so a how-to is answered with the steps, in the words the Settings page shows.
 */
describe('how to download your own data is told from the guide (D-17-06)', () => {
  it('names the page, the section and the button as Settings shows them', () => {
    const g = GUIDE_BY_KEY.get('download_your_data')!;
    expect(g.onScreen).toBe('Open Settings in the menu. Under Your data, beside Everything you’ve written, press Download it. The file holds every answer you gave and which check-in it came from, and nothing anyone else wrote.');
    const page = fs.readFileSync(path.join(__dirname, '../../../../client/src/pages/settings/SettingsPage.tsx'), 'utf8');
    for (const w of ['heading="Your data"', 'Everything you’ve written', "'Download it'"]) expect(page).toContain(w);
  });
});
