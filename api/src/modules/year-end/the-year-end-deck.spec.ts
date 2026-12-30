import { aYearEndWorld } from './a-world-for-the-year-end';
import { loadTheRecord } from './the-year-end-versions';
import { buildTheContent } from './the-year-end-content';
import { slidesOf, oneFile } from './the-year-end-files';
import { A_SLIDE_LINE, DECK_ID, theLinesForTheDeck, withTheSlides, YEAR_END_SLIDES_PROMPT, YEAR_END_SLIDES_PROMPT_KEY, YEAR_END_SLIDES_SCHEMA } from './the-year-end-deck';
import { YearEndNarratorService } from './the-year-end-narrator.service';
import { SEED_PROMPTS } from '../conversation/prompt-library';
import type { TheNarrator } from './the-year-end-narrative';

const JSZip = require('jszip') as typeof import('jszip');

/**
 * THE YEAR-END PRESENTATION'S LINES ARE WRITTEN SHORT AND NEVER CUT (Halden round 3, group 15 review; R82).
 *
 * Ebele's deck read "March: Musa Ibrahim visited the Kano state office on 17 March. A letter from the Abuja…": a month and its notes joined
 * with a colon, cut in the middle of a sentence. The writer now gives each line as one short, full sentence, held to 90 characters by its
 * schema, as the report on request's deck is. Read here as Ebele reads it: the text of the slides in the file she is sent.
 */
const NOW = new Date('2026-11-12T10:00:00Z');
const V = { version: 1, status: 'draft' };

const slideText = async (b: Buffer): Promise<string[]> => {
  const zip = await JSZip.loadAsync(b);
  const names = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, c) => Number(a.match(/\d+/)![0]) - Number(c.match(/\d+/)![0]));
  return Promise.all(names.map(async (n) => [...(await zip.file(n)!.async('string')).matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')).join(' ')));
};

async function aYear() {
  const w = aYearEndWorld(NOW);
  w.t.principalMaterial = w.aTable([], 'pm');
  const note = (id: string, fileName: string, text: string) => w.t.principalMaterial.rows.push({ id, organizationId: w.ORG, principalUserId: 'u-ebele', batchId: 'b1', fromUserId: 'u-ebele', fromAddress: 'ebele@example.com', channel: 'email', kind: 'file', fileName, mimeType: 'text/plain', text, state: 'kept', receivedAt: new Date('2026-11-11T15:00:00Z') });
  note('pm-mar', 'activity-2026-03-March.txt', 'Abuja office activity note, March 2026\n\nDate: 14-03-2026\nKano state office visit by Musa Ibrahim on 17 March. Letter from the Abuja office delivered and signed for by the Kano liaison officer.');
  note('pm-may', 'activity-2026-05-May.txt', 'Abuja office activity note, May 2026\n\nDate: 18-05-2026\nNational Assembly monitoring started. First weekly report received on 8 May.');
  return buildTheContent(await loadTheRecord(w.prisma, { organizationId: w.ORG, principalUserId: 'u-ebele', now: NOW }), []);
}

/** A writer that writes March short, gives May a line with a colon in it, and the first payment a line too long. */
function aWriter(seen: { lines?: any[] } = {}): TheNarrator {
  return {
    write: async () => null as any,
    slides: async (a) => {
      seen.lines = a.lines;
      return {
        promptVersionId: 'pv-slides-2',
        lines: a.lines.map((l) => ({
          id: l.id,
          slide: l.id.endsWith('03') ? 'In March, Musa Ibrahim visited the Kano state office on 17 March.'
            : l.id.endsWith('05') ? 'May: National Assembly monitoring started.'
            : `${'A very long line about this matter that keeps on going '.repeat(3)}.`,
        })),
      };
    },
  };
}

describe('the year-end presentation, as Ebele reads it', () => {
  it('says each month in one short, full sentence the writer wrote, and never "March:" and a cut', async () => {
    const seen: { lines?: any[] } = {};
    const c = await withTheSlides(await aYear(), aWriter(seen), null);
    /* The writer is handed every line the deck may show, each once, by id. */
    expect(seen.lines!.map((l) => l.id)).toEqual(expect.arrayContaining([DECK_ID.month('2026-03'), DECK_ID.month('2026-05')]));
    expect(c.slides!.promptVersionId).toBe('pv-slides-2');
    const slides = await slideText((await oneFile('presentation', c, V)).content);
    const all = slides.join('\n');
    console.log(`EBELE'S SLIDES\n${slides.join('\n')}`);
    expect(all).toContain('In March, Musa Ibrahim visited the Kano state office on 17 March.');
    /* A line with a colon joining pieces is not kept: May is said as its note says it, whole, in a sentence. */
    expect(all).not.toContain('May: National Assembly');
    expect(all).toContain('The note for May says, "National Assembly monitoring started."');
    /* Nothing on a slide is cut: no line ends in "…", and no "Month:" opens a line. */
    expect(all).not.toMatch(/…/);
    for (const s of slidesOf(c, V)) for (const l of s.lines) expect(l).not.toMatch(/^(January|February|March|April|May|June|July|August|September|October|November|December): /);
  });

  it('holds each line to the schema\'s length, and a line too long is never kept', async () => {
    const line = YEAR_END_SLIDES_SCHEMA.input_schema.properties.lines.items.properties.slide;
    expect(line.maxLength).toBe(A_SLIDE_LINE);
    const c = await withTheSlides(await aYear(), aWriter(), null);
    for (const slide of Object.values(c.slides!.byId)) expect(slide.length).toBeLessThanOrEqual(A_SLIDE_LINE);
    expect(Object.values(c.slides!.byId).some((x) => /A very long line/.test(x))).toBe(false);
  });

  it('writes the same lines once: a version with the same lines reuses them and asks no model', async () => {
    const c = await aYear();
    const first = await withTheSlides(c, aWriter(), null);
    const asked = jest.fn();
    const again = await withTheSlides(c, { write: async () => null as any, slides: async (a) => { asked(); return { lines: [], promptVersionId: null }; } }, first.slides!);
    expect(asked).not.toHaveBeenCalled();
    expect(again.slides).toEqual(first.slides);
    expect(theLinesForTheDeck(c).length).toBeGreaterThan(0);
  });

  it('is seeded, so the version that runs is the stored one, and its id is kept', async () => {
    expect(SEED_PROMPTS.find((p) => p.key === YEAR_END_SLIDES_PROMPT_KEY)?.content).toBe(YEAR_END_SLIDES_PROMPT);
    const calls: string[] = [];
    const engine: any = { extract: jest.fn(async (system: string) => { calls.push(system); return { lines: [{ id: 'month:2026-03', slide: 'In March, Musa visited Kano.' }] }; }) };
    const stored = new YearEndNarratorService(engine, { getActive: async () => ({ id: 'pv-stored-slides', content: 'STORED SLIDE WORDS' }) } as any);
    expect(await stored.slides({ lines: [{ id: 'month:2026-03', text: 'x' }], principalName: 'Ebele Bello', year: 2026 })).toEqual({ lines: [{ id: 'month:2026-03', slide: 'In March, Musa visited Kano.' }], promptVersionId: 'pv-stored-slides' });
    expect(calls[0]).toBe('STORED SLIDE WORDS');
    expect(engine.extract.mock.calls[0][2]).toBe(YEAR_END_SLIDES_SCHEMA);
  });
});
