import { readFileSync } from 'fs';
import { join } from 'path';
import { EmailService, escapeHtml } from './email.service';
import { aNumber, b, button, facts, headline, inParagraphs, linked, list, quoted, rows, say, section, small, t } from './the-email-parts';
import { theWordsOf } from './a-mail-as-it-is-read-for-specs';

/**
 * A NAME WITH AN AMPERSAND DOES NOT BREAK THE MAIL. Ground labels, names, notes and reasons somebody
 * typed were interpolated raw into HTML. A team whose project is "Q3 <finance & ops>" got half a
 * sentence. Every interpolation of a user-supplied value in an HTML body is escaped, once.
 */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const service = strip(readFileSync(join(__dirname, 'email.service.ts'), 'utf8'));

describe('the values somebody typed', () => {
  it.each(['groundLabel', 'founderName', 'adminName', 'note', 'reason', 'participantEmail', 'who', 'addedBy', 'checkInLabel', 'orgName', 'endStateLabel'])(
    '%s never reaches an HTML body raw',
    (name) => {
      /* Changed 30 December 2026 (every email looks right): a body is made of parts that escape what they are given, so the service writes no markup round a value. */
      const bodies = [...service.matchAll(/html: (?:headline|this\.)[\s\S]*?\n    \}/g)].map((m) => m[0]);
      expect(bodies.length).toBeGreaterThan(20);
      for (const b of bodies) for (const words of b.match(/`[^`]*`/g) ?? []) {
        if (words.includes('${' + name + '}')) expect(words).not.toMatch(/<[a-z/]/i);
      }
    },
  );

  const NASTY = 'Q3 <finance & ops>';
  const ESCAPED = 'Q3 &lt;finance &amp; ops&gt;';
  it.each<[string, () => string]>([
    ['headline', () => headline(NASTY)], ['say', () => say(NASTY)], ['small', () => small(NASTY)], ['section', () => section(NASTY)],
    ['a value inside t', () => say(t`For ${NASTY}.`)], ['bold', () => say(t`${b(NASTY)}`)], ['a link', () => say(linked('https://x.test', NASTY))],
    ['quoted', () => quoted(NASTY, 'Ada')], ['whose words they are', () => quoted('Yes', NASTY)], ['a button', () => button('https://x.test', NASTY)],
    ['a list', () => list([NASTY])], ['facts', () => facts([['Check-in', NASTY]])], ['a row', () => rows([{ title: NASTY }])], ['a row\'s line', () => rows([{ title: 'Ada', line: NASTY }])],
    ['a number', () => aNumber({ colour: 'blue', n: 1, after: NASTY })], ['words written as text', () => inParagraphs(NASTY)],
  ])('%s says it whole, escaped once', (_part, made) => {
    expect(made()).toContain(ESCAPED);
    expect(made()).not.toContain('<finance');
    expect(made()).not.toContain('&amp;lt;');
  });

  it('and as somebody receives it: the check-in, the lead and the note each whole', async () => {
    const email: any = new EmailService({ get: () => undefined } as any, {} as any, { groundParticipant: { findUnique: async () => null } } as any);
    const sent: any[] = [];
    email.sendEmail = async (m: any) => { sent.push(m); };
    email.theWhatsAppLine = async () => null;
    await email.sendParticipantInvite('ada@x.test', 'Tom <& co>', NASTY, 'tok', 'Bring the <big> file & a pen');
    expect(sent[0].subject).toBe(`Tom <& co> wants to hear from you: ${NASTY}`);
    const read = theWordsOf(sent[0]);
    for (const whole of ['Tom <& co> wants to hear from you', NASTY, 'Bring the <big> file & a pen']) expect(read).toContain(whole);
  });

  it('and is escaped once, never twice', () => {
    expect(escapeHtml('Q3 <finance & ops>')).toBe('Q3 &lt;finance &amp; ops&gt;');
    expect(service).not.toMatch(/escapeHtml\(escapeHtml\(/);
  });
});

describe('dates and money', () => {
  /* Changed 30 December 2026 (every email looks right): the design says money as "$700", so the currency is its sign, put on by one function. */
  it('a date is printed in ISO order and money names its currency', () => {
    expect(service).not.toMatch(/toLocaleDateString\('en-US'/);
    expect(service).toMatch(/function inDollars\(cents: number\): string \{\s*return `\$\$\{\(cents \/ 100\)\.toLocaleString\(/);
    expect(service.match(/cents \/ 100/g)).toHaveLength(1);
    expect(service).not.toMatch(/\$\$\{amount\}/);
  });
});

describe('the word', () => {
  it('"account" is only ever somebody\'s account of the work, never a login', () => {
    /* "Add my account", "their account is on record": the product's own sense, a person's account of the work. */
    const logins = service.split('\n').filter((l) => /\baccount\b/i.test(l) && !/account of|accounts agree|their account|own account|your account and|an account of|my account|account is on record|corrected their account/i.test(l) && !/^\s*\*/.test(l));
    expect(logins).toEqual([]);
  });
});
