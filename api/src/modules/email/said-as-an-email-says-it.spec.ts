import { inPlainEmailWords, isACutOffSentence, saidAsAnEmailSaysIt } from './said-as-an-email-says-it';

const BRIEF = 'The goal is to better understand how the shops pay. Ask each person what they saw this week.';
const prismaWith = (grounds: any[]) => ({ ground: { findMany: jest.fn(async () => grounds) } });

describe('a check-in whose name is the start of a sentence', () => {
  it('is known by the sentence going on after it, and an ordinary name never is', () => {
    expect(isACutOffSentence('The goal is to better understand', BRIEF)).toBe(true);
    expect(isACutOffSentence('The goal is to better understand…', BRIEF)).toBe(true);
    expect(isACutOffSentence('Freezer sales', BRIEF)).toBe(false);
    expect(isACutOffSentence('Ask each person what they saw this week', BRIEF)).toBe(false);
    expect(isACutOffSentence('What the shops need to pay', null)).toBe(false);
  });

  it('is said as "your check-in" in the subject and the email', async () => {
    const mail = await saidAsAnEmailSaysIt(prismaWith([{ label: 'The goal is to better understand', brief: BRIEF }]), {
      subject: 'Freed up: The goal is to better understand is closed',
      html: '<p>Your <b>The goal is to better understand</b> check-in is open.</p><a href="https://x.test/grounds/abcdefgh1234">Open</a>',
    });
    expect(mail.subject).not.toContain('The goal is');
    expect(mail.subject).toContain('our check-in');
    expect(mail.html).toContain('Your check-in is open.');
  });

  it('leaves every other email exactly as it was written', async () => {
    const mail = { subject: 'Your Freezer sales check-in closed', html: '<p>Your <b>Freezer sales</b> check-in has closed.</p><a href="https://x.test/grounds/abcdefgh1234">Open</a>' };
    expect(await saidAsAnEmailSaysIt(prismaWith([{ label: 'Freezer sales', brief: BRIEF }]), mail)).toEqual(mail);
  });

  it('still sends when the check-ins cannot be read', async () => {
    const mail = { subject: 'Your report', html: '<p>Ready.</p>' };
    expect(await saidAsAnEmailSaysIt({ ground: { findMany: async () => { throw new Error('down'); } } }, mail)).toEqual(mail);
  });
});

describe('words an email never uses', () => {
  it('says the day a risk must be acted on in a plain way', () => {
    expect(inPlainEmailWords('The latest useful day to act is Friday 8 January.')).toBe('Act on it by Friday 8 January.');
    expect(inPlainEmailWords('Today, Monday 4 January, is the latest useful day to act.')).toBe('It needs somebody today.');
    expect(inPlainEmailWords('The latest useful day to act was Monday 4 January, so it needs acting on now.')).toBe('It needed somebody by Monday 4 January, so act now.');
    expect(inPlainEmailWords('The latest useful day to act is Friday 8 January. It is yours to act on.')).toBe('Act on it by Friday 8 January.');
    expect(inPlainEmailWords('The record shows two shops.')).toBe('What’s on file shows two shops.');
  });
});
