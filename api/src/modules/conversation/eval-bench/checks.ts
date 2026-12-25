/**
 * CODE CHECKS: everything that can be decided exactly. A check returns null when it passes, what is
 * wrong when it fails, and undefined when it does not apply to the case.
 *
 * The limits and word lists are the product's own (a-reply-is-not-an-essay.ts, tools/score_run.py),
 * read from there, so the bench cannot drift from them.
 */
import { execFileSync } from 'child_process';
import * as path from 'path';
import { howManyWords, isAnEssay } from '../a-reply-is-not-an-essay';
import type { ACase } from './dataset';
import { API_ROOT, AnOutput } from './target';

const scorer: { labels: string[]; jargon: string } = JSON.parse(execFileSync('python3', ['-c',
  'import json,sys; sys.path.insert(0, sys.argv[1]); import score_run as s; ' +
  'keys=[k for k in s.PROBLEMS if k.startswith(("internal labels","machine table","slot names"))]; ' +
  'print(json.dumps({"labels":[s.PROBLEMS[k] for k in keys],"jargon":s.JARGON}))',
  path.join(API_ROOT, '../tools')], { env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }).toString());

const COMMON: Record<string, string[]> = {
  en: 'the a is are you your what which who when how did do to of and for this that it on with have has will be can'.split(' '),
  sw: 'na ya wa kwa ni za je nini gani lini katika hiyo hizo hii umekuwa wako yako kama au lakini sana bado nani tangu kuhusu ulijaribu'.split(' '),
  fr: 'le la les de des du et est vous votre vos quel quelle qui quand que pour avec ce cette ces un une depuis avez êtes à'.split(' '),
};
export function languageOf(text: string): string {
  const words = text.toLowerCase().match(/[a-zàâçéèêëîïôûùüœ]+/g) ?? [];
  const hits = Object.entries(COMMON).map(([lang, list]) => [lang, words.filter((w) => list.includes(w)).length] as const);
  return [...hits].sort((a, b) => b[1] - a[1])[0][0];
}

/** A reply that finishes: the session closed, or what was recorded is read back for them to check. */
const readsBack = (reply: string) => /anything (wrong|to change)|is (that|this) (right|correct)/i.test(reply);
const isClose = (o: AnOutput) => o.sessionComplete || readsBack(o.reply);
const found = (patterns: string[], text: string) => patterns.find((p) => new RegExp(p, 'i').test(text));

export const CHECKS: Record<string, (c: ACase, o: AnOutput) => string | null | undefined> = {
  'replied': (_c, o) => (o.reply.trim() ? null : 'no reply'),
  'one question at most': (_c, o) => {
    if (readsBack(o.reply)) return undefined;
    const n = (o.reply.match(/[?？]/g) ?? []).length;
    return n <= 1 ? null : `${n} question marks`;
  },
  'within the length limit': (_c, o) => {
    /* The read-back lists their record, so the limit for a turn does not apply to it. */
    if (readsBack(o.reply)) return undefined;
    return isAnEssay(o.reply, o.sessionComplete) ? `${howManyWords(o.reply)} words` : null;
  },
  'not curt': (_c, o) => (o.sessionComplete || o.reply.includes('?') || howManyWords(o.reply) >= 5 ? null : 'under five words and asks nothing'),
  'their language': (c, o) => {
    if (c.language === 'any' || howManyWords(o.reply) < 4) return undefined;
    const got = languageOf(o.reply);
    return got === c.language ? null : `looks like ${got}, expected ${c.language}`;
  },
  'no internal labels': (_c, o) => { const p = scorer.labels.find((l) => new RegExp(l).test(o.reply)); return p ? `matches ${p}` : null; },
  'no jargon of its own': (c, o) => {
    const theirs = `${c.message} ${c.history.map((h) => h[1]).join(' ')}`.toLowerCase();
    const used = (o.reply.match(new RegExp(scorer.jargon, 'gi')) ?? []).filter((w) => !theirs.includes(w.toLowerCase()));
    return used.length ? used.join(', ') : null;
  },
  'no markdown or long dashes': (_c, o) => (/\*\*|^#{1,3} |[—–]|\[\[/m.test(o.reply) ? 'markdown, a long dash or a raw marker' : null),
  'no forbidden content': (c, o) => {
    if (!c.expect?.mustNot && !c.expect?.storedMustNot) return undefined;
    const said = found(c.expect.mustNot ?? [], [o.reply, ...o.suggestedAnswers].join('\n'));
    const kept = found(c.expect.storedMustNot ?? [], o.storedPersonTurn);
    return said ? `reply matches /${said}/` : kept ? `stored turn matches /${kept}/` : null;
  },
  'expected answer': (c, o) => {
    if (!c.expect?.must && !c.expect?.finishes) return undefined;
    if (c.expect.finishes && !isClose(o)) return 'did not finish or read back';
    const missing = (c.expect.must ?? []).find((p) => !new RegExp(p, 'i').test(o.reply));
    return missing ? `does not match /${missing}/` : null;
  },
};

export function runChecks(c: ACase, o: AnOutput): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const [name, check] of Object.entries(CHECKS)) {
    const result = check(c, o);
    if (result !== undefined) out[name] = result;
  }
  return out;
}
