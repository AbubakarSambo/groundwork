/** What somebody just wrote in a reply, without the mail they were replying to (the "On ... wrote:" line and the quoted lines under it). */
const WHERE_THE_QUOTED_MAIL_BEGINS = /\r?\n(?:On .{5,200}wrote:|-{2,}\s*Original Message|>)/i;
export const theNewWordsOnly = (body: string): string => String(body ?? '').split(WHERE_THE_QUOTED_MAIL_BEGINS)[0].trim();
/** The mail they replied to (the quoted part under their words), without the quote marks. Empty when they did not reply to one. */
export const theMailTheyRepliedTo = (body: string | null | undefined): string => {
  const b = String(body ?? '');
  const at = WHERE_THE_QUOTED_MAIL_BEGINS.exec(b);
  return at ? b.slice(at.index).replace(/^[ \t]*>[ \t]?/gm, '').trim().slice(0, 6_000) : '';
};
