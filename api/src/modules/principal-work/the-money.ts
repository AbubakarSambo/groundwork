import { A_NUMBER } from '../../common/a-number-as-written';
/**
 * MONEY, DONE IN CODE (Ebele, increment 6b; plan section 12: "All financial arithmetic must be deterministic").
 * An amount is read once into whole minor units (kobo, cents), every sum is a sum of those whole numbers, and a total is only ever added within one
 * currency. No model reads, adds or compares an amount.
 */
export interface AMoney { minor: number; currency: string | null }

const SYMBOLS: [RegExp, string][] = [[/₦|\bNGN(?![a-z])|\bnaira\b/i, 'NGN'], [/\bUSD(?![a-z])|\$|\bdollars?\b/i, 'USD'], [/€|\bEUR(?![a-z])|\beuros?\b/i, 'EUR'], [/£|\bGBP(?![a-z])|\bpounds?\b/i, 'GBP'], [/\bKES(?![a-z])|\bKShs?(?![a-z])/i, 'KES'],
  [/\bUGX(?![a-z])/i, 'UGX'], [/\bTZS(?![a-z])/i, 'TZS'], [/\bZAR(?![a-z])|\brand\b/i, 'ZAR'], [/\bGHS(?![a-z])|\bcedis?\b/i, 'GHS'], [/\bRWF(?![a-z])/i, 'RWF']];

/** The currency said first in these words, by its code, its sign or its name; null where none is said, or only "shillings", which are several countries'. */
export function currencyIn(text: string | null | undefined): string | null {
  const t = String(text ?? '');
  return SYMBOLS.map(([re, code]) => ({ at: t.search(re), code })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.code ?? null;
}

/** The first amount said with its currency, before or after it ("KES 90,000", "36,000 dollars"); null where every number stands alone. */
export function theAmountWithItsCurrency(text: string): string | null {
  const before = String.raw`(?:[₦$€£]|\b(?:NGN|USD|EUR|GBP|KES|KShs?|UGX|TZS|ZAR|GHS|RWF)\.?)\s?`;
  const after = String.raw`\s?(?:NGN|USD|EUR|GBP|KES|KShs?|UGX|TZS|ZAR|GHS|RWF|naira|dollars?|euros?|pounds?|rand|cedis?)\b`;
  const amount = String.raw`\d[\d,]*(?:\.\d+)?`;
  return new RegExp(`${before}${amount}|${amount}${after}`, 'i').exec(String(text ?? ''))?.[0] ?? null;
}

/** "₦1,250,000.50", "NGN 1.25m", "500k", "1250000". Null when no amount can be read, so nothing is guessed. */
export function readMoney(raw: string | number | null | undefined, currencyHint?: string | null): AMoney | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text) return null;
  const currency = currencyIn(text) ?? (currencyHint ? currencyIn(currencyHint) ?? currencyHint.trim().toUpperCase().slice(0, 3) : null);
  const m = new RegExp(String.raw`(-?${A_NUMBER}(?:\.\d+)?)\s*(k|m|bn|b)?\b`, 'i').exec(text.replace(/\s+/g, ' '));
  if (!m) return null;
  const number = m[1].replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(number)) return null;
  const mult = { k: 1_000, m: 1_000_000, b: 1_000_000_000, bn: 1_000_000_000 }[(m[2] ?? '').toLowerCase() as 'k'] ?? 1;
  const [whole, frac = ''] = number.replace('-', '').split('.');
  const minorOfFraction = Number((frac + '00').slice(0, 2));
  const minor = (Number(whole) * 100 + minorOfFraction) * mult;
  if (!Number.isSafeInteger(minor)) return null;
  return { minor: number.startsWith('-') ? -minor : minor, currency };
}

export const sameAmount = (a: AMoney | null, b: AMoney | null): boolean => !!a && !!b && a.minor === b.minor && (!a.currency || !b.currency || a.currency === b.currency);

/** "NGN 1,250,000" or "NGN 1,250,000.50". The kobo are shown only when there are some. */
export function sayMoney(m: AMoney): string {
  const sign = m.minor < 0 ? '-' : '';
  const abs = Math.abs(m.minor);
  const whole = Math.floor(abs / 100).toLocaleString('en-US');
  const cents = abs % 100;
  return `${m.currency ? `${m.currency} ` : ''}${sign}${whole}${cents ? `.${String(cents).padStart(2, '0')}` : ''}`;
}

/**
 * AN AMOUNT AS DOCUMENTS WRITE IT: "₦600,000" for naira, as Halden's papers write it, and "KES 1,180,000" for any other currency, as Sokoware's
 * letter writes it. With no currency, the number alone; a currency is never assumed.
 */
export function anAmountAsDocumentsWriteIt(m: AMoney): string {
  const said = sayMoney({ minor: m.minor, currency: null });
  if (m.currency === 'NGN') return said.startsWith('-') ? `-₦${said.slice(1)}` : `₦${said}`;
  return m.currency ? `${m.currency} ${said}` : said;
}

/** Totals by currency, in whole minor units. An amount with no currency is totalled under "no currency", never added to another. */
export function totalsByCurrency(amounts: (AMoney | null)[]): { currency: string | null; minor: number; count: number }[] {
  const out = new Map<string, { currency: string | null; minor: number; count: number }>();
  for (const a of amounts) {
    if (!a) continue;
    const k = a.currency ?? '';
    const t = out.get(k) ?? { currency: a.currency, minor: 0, count: 0 };
    t.minor += a.minor;
    t.count += 1;
    out.set(k, t);
  }
  return [...out.values()];
}

export const sayTotals = (totals: { currency: string | null; minor: number }[]): string => totals.map((t) => sayMoney({ minor: t.minor, currency: t.currency })).join(' and ');

/**
 * HOW AN AMOUNT IS STORED. Whole minor units go into a 64-bit column (a figure's and a difference's `minorUnits`), because ₦92,500,000 is
 * 9,250,000,000 kobo, past what a 32-bit column holds. The database hands a 64-bit column back as a bigint; every reader turns it back into a
 * number here, so all the arithmetic above stays on whole numbers. Every amount an office handles is a safe integer in kobo.
 */
export const minorUnitsStored = (stored: bigint | number | null | undefined): number => Number(stored ?? 0);

/** The Decimal column's text, "1250000.50", from minor units. */
export const toDecimalText = (minor: number): string => `${minor < 0 ? '-' : ''}${Math.floor(Math.abs(minor) / 100)}.${String(Math.abs(minor) % 100).padStart(2, '0')}`;
export function fromDecimal(d: unknown, currency: string | null): AMoney | null {
  const m = d === null || d === undefined ? null : readMoney(String(d), null);
  return m ? { minor: m.minor, currency } : null;
}
