import { readFileSync } from 'fs';
import { join } from 'path';
import { wordedByTheModel } from './the-engine-drafts-it-the-model-words-it';

/**
 * A TILE'S SUB-LINE IS WORDED ON ITS OWN (Msingi round 9). Each tile on the session report was drafted as "Label: value, sub." with the
 * value to keep. The model answered with the sub-line alone, the value was missing, and the whole block was refused, 12 times in round 9,
 * so every line of the session report shipped in the engine's own words. The tile keeps its label and value as its own fields, so only
 * the sub-line is drafted, and the worded sub-line is used as it comes back.
 */
const reports = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8');

describe("a tile's sub-line", () => {
  it('is drafted alone, with nothing it must keep, and used as it comes back', () => {
    expect(reports).toContain("shape.atAGlance.forEach((t, i) => { if (t.sub) drafts.push({ key: `sub${i}`, text: t.sub }); });");
    expect(reports).not.toMatch(/text: `\$\{t\.label\}: \$\{t\.value\}/);
    expect(reports).not.toContain('const subOf');
  });

  it('worded by the model, it is kept, and the block beside it is kept too', async () => {
    const drafts = [
      { key: 'say0', text: 'Nobody committed to anything specific this session.' },
      { key: 'sub0', text: 'two of them are waiting on somebody else' },
      { key: 'sub1', text: 'the Thika depot has not sent its spend' },
    ];
    const refusals: string[] = [];
    const out = await wordedByTheModel(drafts, async () => [
      'Nobody made a specific promise this session.',
      'two of them are waiting on somebody else to act',
      'the Thika depot has still not sent its spend',
    ].join('\n'), (why) => refusals.push(why));
    console.log(`THE TILES READ\n${out.filter((d) => d.key.startsWith('sub')).map((d) => d.text).join('\n')}`);
    expect(refusals).toEqual([]);
    expect(out.find((d) => d.key === 'sub1')?.text).toBe('the Thika depot has still not sent its spend');
    expect(out.find((d) => d.key === 'say0')?.text).toBe('Nobody made a specific promise this session.');
  });
});
