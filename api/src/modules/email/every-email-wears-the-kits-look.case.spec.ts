import { readFileSync } from 'fs';
import { join } from 'path';
import { block, button, headline, MAIL_FONT, say, section, small, theFoot, thePage } from './the-email-parts';
import { plainTextOf } from './email.service';
import { theLinesOf } from './a-mail-as-it-is-read-for-specs';

/**
 * EVERY EMAIL WEARS ONE LOOK (Hafsah, 20 October: every screen and every HTML email).
 *
 * Changed 30 December 2026 (every email looks right): the look is Hafsah's email design now, held in the-email-parts.ts. What a person sees when
 * the mail opens: a white page with no box round the message, whose email it is on top, one clean font with fallbacks a mail program has, ink
 * and brown text, the navy button with 8px corners, small print never grey and never below 12px, and no shadow. The frame adds no words but
 * whose email it is, and a sender holds no sizes or colours of its own.
 */
const HERE = __dirname;
const code = (p: string) => readFileSync(join(HERE, p), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const PARTS = 'the-email-parts.ts';
const SENDERS = [
  'email.service.ts', 'the-leads-weekly-letter.ts', 'nothing-lands-at-3am.ts', '../engagement/the-daily-delivery-alert.ts', '../back-office/the-daily-usage-summary.ts',
  '../billing/the-free-month-emails.ts', '../conversation/chasing-belongs-to-the-lead.ts', '../reports/one-email-however-many-people.ts', '../suites/a-review-appeal.ts',
];

describe('every email wears the one look', () => {
  const body = headline('Time to check in, Wanjiru') + say('Sales team, Q4 is open.') + block('blue', 'One thing') + section('Needs you')
    + button('https://app.test/checkin/1', 'Check in') + small('The link works once.') + theFoot([{ url: 'https://app.test/u/1', words: 'Stop these emails' }]);
  const ours = { from: 'organisation', name: 'Ask Kijani Cooling', logoUrl: 'https://api.test/logo.png' } as const;
  const mail = thePage(body, ours);

  it('is a whole document on a white page, light only, with no box round the words', () => {
    expect(mail.startsWith('<!doctype html>')).toBe(true);
    expect(mail).toContain('bgcolor="#ffffff" style="background:#ffffff"');
    expect(mail).toContain('<meta name="color-scheme" content="light">');
    expect(mail).toContain('max-width:520px');
    expect(mail).toContain(body);
  });

  it('says whose email it is on top: the organisation\'s logo and name, or Groundwork\'s mark', () => {
    expect(mail).toMatch(/<img src="https:\/\/api\.test\/logo\.png" height="22"[\s\S]*Ask Kijani Cooling[\s\S]*Time to check in/);
    const groundworks = thePage(body, { from: 'groundwork', markUrl: 'https://app.test/groundwork-mark.png' });
    expect(groundworks).toMatch(/<img src="https:\/\/app\.test\/groundwork-mark\.png"[^>]*alt="Groundwork"/);
    expect(mail).not.toContain('groundwork-mark');
  });

  it('reads in one font, with a fallback every mail program has', () => {
    expect(MAIL_FONT).toMatch(/^'DM Sans',.*Arial,sans-serif$/);
    expect(mail).toContain(`font-family:${MAIL_FONT};font-size:15px;line-height:23px;color:#4E4236`);
    expect(mail).not.toMatch(/Atkinson|Literata|<link/);
  });

  it('the button is flat navy with white words and 8px corners', () => {
    expect(button('https://x.test', 'Go')).toMatch(/background:#0C447C;border-radius:8px"><a href="https:\/\/x\.test" style="[^"]*font-size:14px;line-height:20px;font-weight:500;color:#ffffff;text-decoration:none">Go</);
  });

  it('small print is warm brown, and so is the foot every sender shares', () => {
    expect(small('x')).toContain('font-size:13px;line-height:20px;color:#7D6A55');
    expect(theFoot([{ url: 'https://app.test/u/1', words: 'Stop these emails' }])).toContain('font-size:12px;line-height:18px;color:#7D6A55');
  });

  it('the frame adds no words but whose email it is', () => {
    expect(theLinesOf(mail).filter((l) => !/^table,td/.test(l))).toEqual(['Ask Kijani Cooling', ...theLinesOf(body)]);
    expect(plainTextOf(body)).not.toMatch(/Ask Kijani/);
  });

  it('is dressed once, however many times it is handed over', () => {
    expect(thePage(mail, ours)).toBe(mail);
  });

  it('no email paints a grey, a shadow, or small print below 12px, and no sender holds a size or a colour of its own', () => {
    const GREY = /#(9B9590|6B6560|888|999|666|555|ccc|eee|E2E0DB|E8E5DE|4A4540|F5F3EF)(?![0-9A-Fa-f])/i;
    const found: string[] = [];
    for (const p of [PARTS, ...SENDERS]) {
      const src = code(p);
      if (GREY.test(src)) found.push(`${p}: grey ${src.match(GREY)![0]}`);
      if (/box-shadow/.test(src)) found.push(`${p}: a shadow`);
      /* 0 is a gap, and 9px is the tick drawn in a small circle, hidden from a reader. */
      if (/font-size:\s*(1|2|3|4|5|6|7|8|10|11)(\.\d+)?px/.test(src)) found.push(`${p}: small print below 12px`);
      if (p !== PARTS && /font-(size|family|weight):|background:|color:#/.test(src)) found.push(`${p}: a look of its own`);
    }
    expect(found).toEqual([]);
  });
});
