/**
 * A PERSON CORRECTING THEMSELVES SETTLES IT (Drop Access short run, item 1).
 *
 * Mercy said on 13 October "That's 25 units, KES 120,000, in the bag." and on 14 October "I mistakenly said it was KES 120,000, but
 * it's actually KES 125,000." The team report then kept a difference, "The value of the signed deal with Greenfield Supermarket is
 * reported differently in the same week", with both sides Mercy's ("Mercy Wairimu first reported the Greenfield deal as 25 units for
 * KES 120,000."), and its judgement said "Ask Mercy Wairimu which of the two figures for the Greenfield Supermarket deal, KES 120,000
 * or KES 125,000, is the correct one." Grace's What needs you read "People in this check-in said different things", and Mercy's own
 * board "You first reported ...". Nobody said different things: Mercy corrected herself, and her correction is her latest word.
 *
 * FROM THE RECORD, IN CODE. A correction is a person's own line that says an earlier figure of theirs was wrong ("I mistakenly said",
 * "I said ... but it's actually", "I meant", "correction") and gives the right one. What it settles, wherever the report keeps it:
 *   - a difference whose every side is that one person, and which names the figure they corrected;
 *   - a line of the judgement (what to do, what the numbers say) that names the figure they corrected.
 * Nothing else is touched: their earlier words stay in the record as what they said.
 */
import { theSentencesOf } from '../../common/sentences';
import { A_NUMBER } from '../../common/a-number-as-written';

export interface ALineOnRecord {
  participantId: string | null;
  text: string;
  createdAt?: Date | string | null;
}

export interface ACorrection {
  participantId: string;
  /** The figures they said were wrong, as numbers ("KES 120,000" is 120000). */
  wrong: number[];
  /** The figures they gave in their place. */
  right: number[];
  text: string;
}

const SAYS_IT_WAS_WRONG = new RegExp(String.raw`\b(?:mistakenly|wrongly|accidentally|by mistake|incorrectly)\s+(?:said|told|gave|put|wrote|reported)\b|\bI\s+(?:said|told you|gave|reported)\b[^.?!]*?\b(?:but|when)\b[^.?!]*?\b(?:actually|really|in fact)\b|\bI\s+meant\b|\bcorrection\b|\bthat\s+was\s+wrong\b|\bnot\s+(?:KES|KSh|Ksh|NGN|USD|\$|₦)?\s?${A_NUMBER}(?:\.\d+)?\s*,?\s*(?:it['’]s|but|it\s+is)\b`, 'i');
const THE_TURN = /\b(?:but|actually|really|in fact|I\s+meant|it['’]s|it\s+is|instead)\b/i;
/** The figures in a stretch of words: "KES 120,000", "120000", "25 units". Only figures of three digits or more, or with a currency. */
export function theFiguresIn(text: string): number[] {
  const out: number[] = [];
  for (const m of String(text ?? '').matchAll(/(?:(KES|KSh|Ksh|NGN|USD|\$|₦)\s?)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*(k|m)?\b/gi)) {
    let n = Number(m[2].replace(/,/g, ''));
    if (!Number.isFinite(n)) continue;
    if (m[3]?.toLowerCase() === 'k') n *= 1000;
    if (m[3]?.toLowerCase() === 'm') n *= 1_000_000;
    if (m[1] || n >= 100) out.push(n);
  }
  return out;
}

/** Each correction a person made of a figure of their own, from their lines on record. */
export function theCorrectionsOnRecord(lines: readonly ALineOnRecord[]): ACorrection[] {
  const out: ACorrection[] = [];
  for (const l of lines) {
    if (!l.participantId) continue;
    const t = String(l.text ?? '');
    for (const sentence of theSentencesOf(t)) {
      if (!SAYS_IT_WAS_WRONG.test(sentence)) continue;
      const turn = THE_TURN.exec(sentence.replace(/^[^]*?\b(?:said|told you|gave|reported|not)\b/i, (m) => ' '.repeat(m.length)));
      if (!turn) continue;
      const wrong = theFiguresIn(sentence.slice(0, turn.index));
      const right = theFiguresIn(sentence.slice(turn.index));
      if (!wrong.length || !right.length) continue;
      const w = wrong.filter((n) => !right.includes(n));
      if (w.length) out.push({ participantId: l.participantId, wrong: w, right, text: sentence.trim() });
    }
  }
  return out;
}

const everyText = (v: unknown, acc: string[] = []): string[] => {
  if (typeof v === 'string') acc.push(v);
  else if (Array.isArray(v)) v.forEach((x) => everyText(x, acc));
  else if (v && typeof v === 'object') Object.values(v as Record<string, unknown>).forEach((x) => everyText(x, acc));
  return acc;
};

/** Every figure said in a stretch of words, of any size: "58 containers", "KES 120,000", "1.5k". The differences' sides are read with it. */
export function everyFigureIn(text: string): number[] {
  const out: number[] = [];
  for (const m of String(text ?? '').matchAll(/(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(k|m)?\b/gi)) {
    let n = Number(`${m[1].replace(/,/g, '')}${m[2] ?? ''}`);
    if (!Number.isFinite(n)) continue;
    if (m[3]?.toLowerCase() === 'k') n *= 1000;
    if (m[3]?.toLowerCase() === 'm') n *= 1_000_000;
    out.push(n);
  }
  return out;
}

/**
 * Whether a difference stands on a figure somebody has since corrected: one side gives a figure the other sides do not (what the
 * difference is about), and the person on that side has corrected that figure, in their own words or by a later line that replaced
 * it. `whoIs` reads a side's label as their row. Mercy's two sides (KES 120,000 then KES 125,000) and Achieng's 58 containers against
 * Hamid's 60, after her own later line said 60, both stand on a figure that is no longer anybody's word.
 */
export function isOnlyACorrection(d: any, corrections: readonly ACorrection[], whoIs: (label: string) => string | null): boolean {
  const sides: any[] = Array.isArray(d?.positions) ? d.positions : Array.isArray(d?.perspectives) ? d.perspectives : [];
  if (!sides.length || !corrections.length) return false;
  const figures = sides.map((s) => everyFigureIn(everyText(s?.view ?? s?.position ?? s?.says ?? s).join(' ')));
  return sides.some((s, i) => {
    /* A side that cites its lines is settled by the record, not by its figures: it goes only once a line it cites is put right or taken
       back (theDifferencesHeld). Read by its figures, Wairimu's 40 minutes against Zawadi's two and a half hours on bay 14 went because a
       figure of hers that she had put right was in it, and Achieng's board said nobody saw anything differently (retest 34, D-02-R34-01). */
    if (Array.isArray(s?.lines) && s.lines.length) return false;
    const who = whoIs(String(s?.participantLabel ?? s?.who ?? '').trim());
    if (!who) return false;
    const theirsAlone = figures[i].filter((f) => !figures.some((o, j) => j !== i && o.includes(f)));
    return corrections.some((c) => c.participantId === who && theirsAlone.some((f) => c.wrong.includes(f)));
  });
}

/**
 * A LINE REPLACED BY THEIR OWN LATER WORD IS A CORRECTION TOO (fix plan 17, W1: D-02-R14-09). Achieng said "Hamid is on 58 containers.",
 * then "Hamid has hit all 60 containers."; the record's writer marked the first line replaced (replacedAt). The report still set "you
 * reported 58" against Hamid's 60. Each person's corrected figures are those of their replaced lines that none of their current lines
 * says. Read with every figure, small ones too, since only a side that gives one of them alone is settled by it.
 */
export function theCorrectionsByALaterWord(lines: readonly (ALineOnRecord & { replacedAt?: Date | string | null })[]): ACorrection[] {
  const out: ACorrection[] = [];
  for (const participantId of new Set(lines.filter((l) => l.replacedAt && l.participantId).map((l) => l.participantId as string))) {
    const theirs = lines.filter((l) => l.participantId === participantId);
    const now = new Set(theirs.filter((l) => !l.replacedAt).flatMap((l) => everyFigureIn(l.text)));
    const wrong = [...new Set(theirs.filter((l) => l.replacedAt).flatMap((l) => everyFigureIn(l.text)))].filter((f) => !now.has(f));
    if (wrong.length) out.push({ participantId, wrong, right: [...now], text: '' });
  }
  return out;
}

/**
 * A sentence that still stands on a figure somebody corrected: it names a figure they said was wrong, either a large one or one with a
 * currency ("overtime reached 815 dollars"), or one set against the figure that replaced it ("you reported 58 sealed containers and Hamid
 * Qureshi reported 60"). Small figures alone are left, since "58" by itself could be anything.
 */
export function leansOnACorrectedFigure(sentence: string, corrections: readonly ACorrection[]): boolean {
  const all = everyFigureIn(sentence);
  if (!all.length) return false;
  const large = theFiguresIn(sentence);
  return corrections.some((c) => all.some((f) => c.wrong.includes(f) && (large.includes(f) || all.some((g) => g !== f && c.right.includes(g)))));
}

/**
 * THE ONE CLEANER OF A REPORT, OVER THE WHOLE REPORT (fix plan 18, X3: D-02-R14-09). Achieng's 58 went from the differences, while Hamid's
 * row, the summary, the quick read and the judgement still set it against his 60: the cleaner before this one read only the differences
 * and two lists of the judgement. Now, wherever the report keeps it:
 *   - a difference that is only a correction goes, with the question and the focus drawn from it;
 *   - every other sentence in the report that stands on a corrected figure goes (leansOnACorrectedFigure);
 *   - an entry of a list whose own words were only that (a judgement line, "Ask Mercy which of the two figures ...") goes whole.
 * Returns what it left out, for the log. A report written from current lines has none of this; it is for one written before.
 */
export function withWhatACorrectionSettled<R extends Record<string, any>>(
  report: R,
  corrections: readonly ACorrection[],
  whoIs: (label: string) => string | null,
): { report: R; leftOut: string[] } {
  if (!corrections.length || !report) return { report, leftOut: [] };
  const out: any = { ...report };
  const leftOut: string[] = [];
  if (Array.isArray(out.divergences)) {
    const gone = (out.divergences as any[]).filter((d) => isOnlyACorrection(d, corrections, whoIs));
    if (gone.length) {
      out.divergences = (out.divergences as any[]).filter((d) => !gone.includes(d));
      const topics = gone.map((d) => String(d?.topic ?? '').trim().replace(/[.!?]+$/, '')).filter(Boolean);
      leftOut.push(...topics.map((t) => `difference: ${t}`));
      if (typeof out.centralQuestion === 'string' && topics.some((t) => out.centralQuestion.includes(t))) out.centralQuestion = null;
      if (out.engagement && Array.isArray(out.engagement.session2Focus)) {
        out.engagement = { ...out.engagement, session2Focus: out.engagement.session2Focus.filter((f: string) => !topics.some((t) => String(f ?? '').includes(t))) };
      }
    }
  }
  /* Each value with its leaning sentences left out; `emptied` where a piece of prose had nothing else in it. */
  const clean = (v: any): { v: any; emptied: boolean } => {
    if (typeof v === 'string') {
      if (!/[A-Za-z]/.test(v) || !/\s/.test(v.trim())) return { v, emptied: false };
      const sentences = theSentencesOf(v);
      const kept = sentences.filter((x) => !leansOnACorrectedFigure(x, corrections));
      if (kept.length === sentences.length) return { v, emptied: false };
      leftOut.push(...sentences.filter((x) => !kept.includes(x)).map((x) => `sentence: ${x.slice(0, 80)}`));
      return { v: kept.join(' '), emptied: !kept.length };
    }
    if (Array.isArray(v)) {
      const kept: any[] = [];
      for (const x of v) {
        const c = clean(x);
        if (!c.emptied) kept.push(c.v);
      }
      return { v: kept, emptied: false };
    }
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      let emptied = false;
      const o: any = {};
      for (const [k, x] of Object.entries(v)) {
        const c = clean(x);
        o[k] = c.v;
        emptied = emptied || c.emptied;
      }
      return { v: o, emptied };
    }
    return { v, emptied: false };
  };
  const cleaned = clean(out).v;
  return { report: cleaned as R, leftOut };
}

/**
 * The corrections on a check-in, read from each person's own words: their lines on record and their own answers in their own
 * check-ins (the record keeps "It's actually KES 125,000." where they said "I mistakenly said it was KES 120,000, but it's actually
 * KES 125,000."). Read only, to leave out what a correction settled; nothing of them is served.
 */
export async function theCorrectionsOnTheCheckIn(prisma: any, groundId: string): Promise<ACorrection[]> {
  const read = <T,>(p: Promise<T> | undefined, fallback: T): Promise<T> => Promise.resolve(p ?? fallback).catch(() => fallback);
  const [lines, turns] = await Promise.all([
    read(prisma?.recordEntry?.findMany?.({ where: { disputedAt: null, participant: { groundId } }, select: { participantId: true, text: true, createdAt: true, replacedAt: true } }), [] as any[]),
    read(prisma?.conversationTurn?.findMany?.({ where: { role: 'PERSON', checkIn: { groundId } }, select: { content: true, createdAt: true, checkIn: { select: { participantId: true } } } }), [] as any[]),
  ]);
  const onRecord = ((lines ?? []) as any[]).map((l) => ({ participantId: l.participantId ?? null, text: String(l.text ?? ''), createdAt: l.createdAt, replacedAt: l.replacedAt ?? null }));
  return [
    ...theCorrectionsOnRecord([
      ...onRecord,
      ...((turns ?? []) as any[]).map((t) => ({ participantId: t.checkIn?.participantId ?? null, text: String(t.content ?? ''), createdAt: t.createdAt })),
    ]),
    ...theCorrectionsByALaterWord(onRecord),
  ];
}

/**
 * Who is behind a side's label: a stored label ("Participant B", "the initiator"), or a name where the report was served with names
 * ("Mercy Wairimu", "Mercy"). Null where nobody is.
 */
export function whoIsBehindALabel(participants: readonly any[], labelOf: Map<string, string>): (label: string) => string | null {
  return (label: string) => {
    const n = String(label ?? '').trim().toLowerCase();
    if (!n) return null;
    for (const [pid, l] of labelOf.entries()) if (String(l ?? '').trim().toLowerCase() === n) return pid;
    const p = (participants ?? []).find((x: any) => {
      const full = [x.user?.firstName, x.user?.lastName].filter(Boolean).join(' ').trim().toLowerCase();
      return (full && full === n) || (x.user?.firstName ?? '').trim().toLowerCase() === n || (x.nameGiven ?? '').trim().toLowerCase() === n;
    });
    if (p) return p.id;
    if (/^(?:the\s+)?(?:initiator|lead)$/.test(n)) return (participants ?? []).find((x: any) => x.partyType === 'INITIATOR')?.id ?? null;
    return null;
  };
}
