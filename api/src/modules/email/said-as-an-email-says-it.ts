import type { DeliveryContext } from './delivery.service';
import { esc } from './the-email-parts';

/**
 * THE LAST READ OF AN EMAIL'S WORDS, AT THE ONE DOOR (Hafsah, 30 December 2026), for what no single template can put right: a sentence the
 * board and WhatsApp say in their own way, and a check-in whose name is the start of a sentence.
 */

const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** The day a risk must be acted on (theDayToActOn in board/the-risk-writer.ts), said as an email says it. */
export function inPlainEmailWords(words: string): string {
  return words
    .replace(/The latest useful day to act was ([^.<]+?), so it needs acting on now\./g, 'It needed somebody by $1, so act now.')
    .replace(/Today, [^.<]+?, is the latest useful day to act\./g, 'It needs somebody today.')
    .replace(/The latest useful day to act is ([^.<]+)\./g, 'Act on it by $1.')
    .replace(/\s*\bIt is yours to act on\./g, '')
    .replace(/\b([Tt])he record shows\b/g, (_m, t: string) => (t === 'T' ? 'What’s on file shows' : 'what’s on file shows'));
}

/** A name that is a sentence cut short: it opens a sentence of the check-in's own description, has a verb in it, and the sentence goes on after it. */
export function isACutOffSentence(label: string | null | undefined, brief: string | null | undefined): boolean {
  const flat = (x: string | null | undefined) => (x ?? '').replace(/\s+/g, ' ').trim();
  const name = flat(label).replace(/(?:\.\.\.|…)$/, '').trim();
  const all = flat(brief);
  if (name.split(' ').length < 4 || !/\b(?:is|are|was|were|want|wants|need|needs|should|will|would|have|has|to)\b/i.test(name)) return false;
  const at = all.toLowerCase().indexOf(name.toLowerCase());
  if (at < 0 || (at > 0 && !/[.!?:]\s*$/.test(all.slice(0, at)))) return false;
  return /^\s?[\p{L}\p{N}]/u.test(all.slice(at + name.length));
}

/** Every mention of the name, as "your check-in". */
export function withoutTheCutOffName(words: string, label: string): string {
  const it = label.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const named = `(?:<b[^>]*>)?["“]?${it}["”]?(?:</b>)?`;
  return words
    .replace(new RegExp(`:\\s*${named}(?=\\s*(?:$|<))`, 'g'), '')
    .replace(new RegExp(`\\b(?:[Yy]our|[Tt]heir|[Tt]he)\\s+${named}(?:\\s+check-ins?)?`, 'g'), (m) => (/^[A-Z]/.test(m) ? 'Your check-in' : 'your check-in'))
    .replace(new RegExp(`(^|>|[.!?]\\s+)${named}(?:\\s+check-in)?`, 'g'), '$1Your check-in')
    .replace(new RegExp(`${named}(?:\\s+check-in)?`, 'g'), 'your check-in');
}

const OPENS = /\/(grounds|checkin)\/([A-Za-z0-9-]{8,})/g;

/** The cut-off names of the check-ins this email is about. */
async function theCutOffNames(prisma: any, html: string, context?: DeliveryContext): Promise<string[]> {
  const pages = [...html.matchAll(OPENS)];
  const of = (page: string) => pages.filter((m) => m[1] === page).map((m) => m[2]);
  const or = [
    { id: { in: [...of('grounds'), ...(context?.groundId ? [context.groundId] : [])] } },
    { checkIns: { some: { id: { in: of('checkin') } } } },
    ...(context?.participantId ? [{ participants: { some: { id: context.participantId } } }] : []),
  ];
  const grounds: any[] = (await Promise.resolve(prisma?.ground?.findMany?.({ where: { OR: or }, select: { label: true, brief: true }, take: 20 })).catch(() => [])) ?? [];
  return (Array.isArray(grounds) ? grounds : []).filter((g) => isACutOffSentence(g?.label, g?.brief)).map((g) => g.label as string);
}

export async function saidAsAnEmailSaysIt<T extends { subject: string; html: string; text?: string }>(prisma: any, mail: T, context?: DeliveryContext): Promise<T> {
  let { subject, html, text } = { ...mail, subject: inPlainEmailWords(mail.subject), html: inPlainEmailWords(mail.html), text: mail.text && inPlainEmailWords(mail.text) };
  for (const name of await theCutOffNames(prisma, html, context)) {
    subject = cap(withoutTheCutOffName(subject, name));
    html = withoutTheCutOffName(html, esc(name));
    text = text && withoutTheCutOffName(text, name);
  }
  return { ...mail, subject, html, ...(text ? { text } : {}) };
}
