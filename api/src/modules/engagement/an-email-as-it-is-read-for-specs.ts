/**
 * AN EMAIL AS ITS READER READS IT, for the specs: its subject, each line of words on its own, the same words as one text, and where each link
 * goes. The look (email/the-email-parts.ts) is taken off, and so is what only draws (a tick, somebody's initials, hidden from a screen reader).
 */
export interface AnEmailAsRead { subject: string; lines: string[]; words: string; links: { words: string; url: string }[] }

const plain = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;|&#847;|&zwnj;/g, ' ').replace(/&#10003;/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export function anEmailAsRead(mail: { subject: string; html: string }): AnEmailAsRead {
  const html = mail.html.replace(/<(td|span)\b[^>]*aria-hidden="true"[^>]*>[^<]*<\/\1>/g, '');
  const lines = html.replace(/<br\s*\/?>|<\/(?:p|div|td|th|tr|h\d|li)>|<hr[^>]*>|<span[^>]*display:block[^>]*>/g, '\n').split('\n').map(plain).filter(Boolean);
  return {
    subject: mail.subject, lines, words: lines.join('\n'),
    links: [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map(([, url, words]) => ({ words: plain(words), url: plain(url) })),
  };
}
