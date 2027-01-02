/**
 * A DAY THAT HAS NOT COME IS NEVER ASKED ABOUT AS IF IT HAD (messages test, fourth run).
 *
 * The model is told today's day and the day each earlier thing was for (each-earlier-thing-has-its-day), and still, putting back last
 * time's words in its opening, it asked:
 *  - Amos, Wednesday 14 October: "You also said you needed to go back to Westlands Pharmacy on Friday. What happened when you went back
 *    on Friday?" He had said on Tuesday "For Westlands Pharmacy, I need to go back on Friday." He answered "Today is Wednesday."
 *  - Mercy, Wednesday 14 October: "... and that Joseph would have them for you on Thursday. What happened with that?" She had said that
 *    morning "Joseph said he'd have them for me on Thursday."
 *
 * So this is the check on what is sent. A question that asks what happened, in the past, about a weekday (named in it, or in the
 * sentence just before it) is read against the person's own earlier words that name that weekday: the day they meant is counted from
 * the day they said it. Where that day is after today, the question is not sent, and the model is
 * asked once more with the reason (aTurnTheyCanAnswer). "What has happened since then?" went in its place, and asked the same thing about a
 * day still to come: somebody had said she would chase a reply on Tuesday, and Tuesday was five days away (31 December 2026). And where the turn puts back that weekday, it is said with its date ("on
 * Friday 16 October"), so nobody reads it as a day gone by. Only from their own words on record; a weekday nobody said is left alone.
 * The day each weekday meant is read by the product's one day reader (`theDayTheyMeant`); this file only finds the weekdays.
 */
import { intoSentences } from './nothing-invented-reaches-them';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
export interface AnEarlierWord { content: string; at: Date | string }
import { outsideTheirQuotes } from './a-day-is-named-right';
import { theDayTheyMeant, theDayIn } from '../grounds/when-a-handoff-is-due';

const A_WEEKDAY = /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/gi;
/* Asked as something that has happened. */
const ASKED_AS_PAST = /\b(?:what happened|what has happened with|how did|how was|how were|did you|did (?:he|she|they|it|joseph|\w+) |when you went|when (?:he|she|they) (?:came|brought|went|did)|what came of|what was the outcome|what did (?:you|he|she|they) (?:find|learn|hear|get))\b/i;
/* A date said already, beside its weekday ("Friday 16") or with its month ("12 January"). */
const A_DATE = /\b(?:sun|mon|tues|wednes|thurs|fri|satur)day\s*,?\s*\d{1,2}\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
const A_FUTURE = /\b(?:will|shall|going to|gonna|need to|needs to|have to|has to|plan(?:ning)? to|would|until|by|next)\b|'ll\b|'d\b/i;

/** The day `d` falls on, in the zone. */
const dayIn = (d: Date, zone?: string): number => theDayIn(zone || 'Africa/Lagos', d).getTime();

/** For each weekday their earlier words name ("friday"), the latest day it meant, as the one day reader reads it from the day it was said. */
function theWeekdaysTheySaid(earlier: readonly AnEarlierWord[], zone?: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of earlier) {
    const at = new Date(e.at);
    if (Number.isNaN(at.getTime())) continue;
    const saidOn = new Date(dayIn(at, zone));
    /* Only a weekday said of what is to come ("I need to go back on Friday", "he'd have them for me on Thursday"); "I called him on
       Tuesday" is a day gone by, and a question about it is right. */
    for (const sentence of intoSentences(String(e.content ?? ''))) {
      if (!A_FUTURE.test(sentence.replace(/[‘’]/g, "'"))) continue;
      for (const m of sentence.matchAll(A_WEEKDAY)) {
        const w = m[1].toLowerCase();
        const meant = theDayTheyMeant(w, saidOn)?.getTime() ?? 0;
        out.set(w, Math.max(out.get(w) ?? 0, meant));
      }
    }
  }
  return out;
}

export function withNoPastQuestionAboutADayToCome(reply: string, earlier: readonly AnEarlierWord[], now: Date, opts: { zone?: string; /** A question keeps the weekday as it was written: "Which Tuesday are you going to call?" went out as "Which Tuesday 5 January are you going to call?". */ questionsAsWritten?: boolean } = {}): { text: string; cut: string[] } {
  if (!reply || !earlier.length || !A_WEEKDAY.test(reply)) return { text: reply, cut: [] };
  A_WEEKDAY.lastIndex = 0;
  const today = dayIn(now, opts.zone);
  const said = theWeekdaysTheySaid(earlier, opts.zone);
  /* The weekdays in this reply that, as they said them, are still to come. */
  const toCome = (s: string): string[] => [...s.matchAll(A_WEEKDAY)].map((m) => m[1].toLowerCase()).filter((w) => (said.get(w) ?? 0) > today);
  const sentences = intoSentences(reply);
  const cut: string[] = [];
  const out: string[] = [];
  let changed = false;
  let inAQuote = false;
  sentences.forEach((s, i) => {
    const startsInAQuote = inAQuote;
    inAQuote = outsideTheirQuotes(s, inAQuote, (part) => part)[1];
    const q = /\?\s*$/.test(s) && ASKED_AS_PAST.test(s.replace(/"[^"\n]*"|“[^”]*”/g, ' '));
    const named = toCome(s);
    const before = i > 0 ? toCome(sentences[i - 1]) : [];
    if (q && (named.length || (!A_WEEKDAY.test(s) && before.length))) {
      A_WEEKDAY.lastIndex = 0;
      cut.push(s.trim());
      changed = true;
      return;
    }
    A_WEEKDAY.lastIndex = 0;
    /* Put back with its date: "on Friday" is "on Friday 16 October", where that Friday is still to come. Never inside quotation marks:
       a quotation is their words as they wrote them (D-02-R3-01: Achieng's "on Wednesday", a day gone by, was quoted back to her as
       "on Wednesday 20 January", a day she never wrote, because another line of hers named a Wednesday to come). A sentence that already
       says a date needs none: "Tuesday afternoon, 12 January" went to Tunde as "Tuesday 12 January afternoon, 12 January". */
    if (named.length && !A_DATE.test(s) && !(opts.questionsAsWritten && /\?\s*$/.test(s))) {
      const [dated] = outsideTheirQuotes(s, startsInAQuote, (part) => part.replace(A_WEEKDAY, (w: string) => {
        const at = said.get(w.toLowerCase());
        if (!at || at <= today) return w;
        return `${w} ${whenItWas(new Date(at), 'dayAndMonthLong', 'UTC')}`;
      }));
      if (dated !== s) changed = true;
      out.push(dated);
      return;
    }
    out.push(s);
  });
  if (!changed) return { text: reply, cut: [] };
  return { text: out.join('').replace(/[ \t]{2,}/g, ' ').trim(), cut };
}
