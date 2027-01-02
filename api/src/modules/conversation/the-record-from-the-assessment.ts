/**
 * THE RECORD'S LINES, READ FROM THE CONVERSATION'S ASSESSMENT (one source, part 2; Hafsah's brief of 31 October 2026).
 *
 * A check-in's lines in record_entries were read by a model call of their own (readTheRecord), at the close, beside the
 * assessment that reads the same conversation, so the two could disagree about what was said. The record is now the part of
 * the assessment everybody in the check-in may see, one line per thing said, written by one writer
 * (ConversationService.writeTheRecordFromTheAssessment). The end card still shows what it showed; the stored record is what
 * the assessment holds.
 *
 * EVERY PART EVERYBODY IN THE CHECK-IN MAY SEE becomes lines (assessment test, 2 November 2026). Only some sections were taken,
 * so what a person said about their role, a document they attached, and the asides the assessment kept under "everything else"
 * never reached the record, and the session report, which reads the record, never saw them. Which part becomes which kind:
 *   - this person's own promises are COMMITMENT; a promise somebody else made, which they told us of, is what happened (PROGRESS);
 *   - what they are waiting on or blocked by is WORRY, and a wait they say is over is what happened (PROGRESS): Ivan's "6 of 8 done
 *     this week once the parts and fuel came." held the cleared fuel wait, so the whole line was kept as a worry and every report read
 *     him as still waiting on fuel (20-day run, D-119). The assessment's own status says which it is; a decision or a rule of their own is
 *     INTENT, and somebody else's decision they tell of is PROGRESS;
 *   - what they or the team aim at is SUCCESS_DEFINITION;
 *   - a date or timing is TIMEFRAME;
 *   - everything else (work, claims, numbers, documents, people, corrections, what changed since last time, what is still open,
 *     everything else) is PROGRESS, what they told us.
 * The sections the record always took come first; the parts added after them only add what no line already holds, so a
 * message kept whole never swallows the short lines read out of it.
 *
 * PRIVACY. Only items everybody in the check-in may see (whoMaySee, the one rule for the assessment) become lines, and only
 * items that came from what the person said in the check-in itself. Every part of setup is the lead's (Hafsah, 4 November 2026),
 * so none of it is here: setup's words stay in the assessment, and only the lead's own update on where things stand, which the
 * read puts in her first check-in (theTwoPartsOfSetup), becomes her lines, like anybody's. Observations, role and focus reads
 * stay in the assessment too, as they always did.
 *
 * WHOM A LINE IS ABOUT (Hafsah, batch 2, item 1). What the lead says about a named person's work becomes a line that carries that
 * person's id (`aboutParticipantId`), and every reader of colleagues' lines reads it through who-may-read-a-line.ts: the lead and that
 * person only. Where the name matched nobody it stays in the assessment, for the lead alone, and is not a line. Something about a
 * person's wellbeing is never a line ('the person only').
 */
import { aLineIsProved } from '../board/the-proof-on-each-item';
import { aPromiseOfTheirOwn, theStandingOf, theWordsThatCannotBeTrue, whenItWasSaid, THE_LEAD_AND_WHOM_IT_IS_ABOUT, type AnItem, type TheAssessment, type TheStanding } from './the-assessment';

/** The kinds of line a read writes. A line of another kind on the same check-in (an operating difference) is another writer's. */
export const THE_KINDS_A_READ_WRITES = ['COMMITMENT', 'PROGRESS', 'WORRY', 'SUCCESS_DEFINITION', 'TIMEFRAME', 'INTENT', 'TERM'] as const;
export type ARecordLineType = (typeof THE_KINDS_A_READ_WRITES)[number];

export interface ARecordLineFromTheAssessment {
  type: ARecordLineType;
  text: string;
  verifiability: 'HIGH' | 'MEDIUM' | 'LOW';
  /** The area of work it belongs to, or the earlier item it goes on from: groups lines across sessions. */
  dimensionThreadKey: string | null;
  /** Whom it is about, when the lead said it about somebody else's work; null when everybody in the check-in may read it. */
  aboutParticipantId: string | null;
  /** How what was said stands, the assessment's one reading (theStandingOf): every board and report reader takes it from the line. */
  standing: TheStanding;
  /**
   * WHEN IT WAS SAID: the moment of the first message its words are in, else the earliest it came from (whenItWasSaid), and the line's row is dated by it (Msingi round 5,
   * R5-8). Kito said the cold room was warm on 11 November; his session was closed by the clock on 12 November, the row was dated by the
   * close, and Baraka read "This was raised once, on 12 November". Null only where no message it came from carries a moment.
   */
  saidAt: string | null;
  /** Groundwork's short summary of it, from the same read (the area item that holds the same words), for a reader who may not read the words (D-238). */
  summary: string | null;
  /**
   * REPLACED BY A LATER WORD OF THEIR OWN IN THE SAME CONVERSATION (fix plan 14, T5). Joy wrote "The signed timesheets I handed finance on Friday
   * add up to 730 dollars" and then "I gave the sheets to finance on Thursday the 14th, it was finance who signed them on the Friday." The read
   * names the words a correction replaces (`correctsWords`); the line stays, stamped replaced, and no reader reads it as now.
   */
  replaced?: true;
}

/**
 * WHICH WORDS A LATER WORD REPLACES, AS THE READ SAYS (fix plan 14, T5). The read, not the code, decides which earlier words a correction or a
 * later figure replaces: in this conversation by the message that said them (`correctsMessage`) and the part of it (`correctsWords`), and in an earlier
 * check-in by the line (`replacesLines`, the ids the read was given, made the record's ids when the read is kept). Their own word replaces their
 * own word; words that stand proved are replaced only by a correction they backed, as any correction of the record is.
 */
export function theLinesACorrectionReplaces(a: TheAssessment): { ids: string[]; backed: boolean }[] {
  return (a.corrections ?? []).map((c: any) => ({ ids: (Array.isArray(c.replacesLines) ? c.replacesLines : []).filter((x: unknown): x is string => typeof x === 'string' && !!x), backed: c.backed === true })).filter((c) => c.ids.length);
}

/* What is still open is a question to ask, not something said: its words only show where it came from, so it puts no line on the record.
   Peter's "That is all I have for today, thank you." was the words of the question nobody answered, and became progress he reported
   (20-day run, retest 7, D-12-R3-02). Words it points at that say something are kept by the section that reads them. */
/* In this order, so where two sections hold the same words the line takes the first one's kind: a promise is a promise
   before it is a date. Every section everybody in the check-in may see is here once (whoMaySee in the-assessment.ts); the
   lead-only ones (observations, role signals, areas, disagreements, the team, risks, private notes) are not, and the item check
   below holds even if one were added. */
const PROGRESS = () => 'PROGRESS' as const;
/* A wait is a worry while it holds; one they say has cleared is news about the work, read from the assessment's own status. */
const aWaitOrWhatHappened = (i: AnItem): ARecordLineType => (String((i as any).status ?? (i as any).state ?? '').toUpperCase() === 'CLEARED' ? 'PROGRESS' : 'WORRY');
/* A promise of their own is a COMMITMENT (a status or a delivery read in the promises is what happened, PROGRESS: Msingi round 2, M18), unless the read says it cannot be true as said (a day already past when they said it): then it
   stays on the record as what they told us, and nothing reads it back as an open promise (theStandingOf, the-assessment.ts). */
const THE_SECTIONS: { section: string; pick: (a: TheAssessment) => AnItem[]; type: (i: AnItem, cannot: Set<string>) => ARecordLineType; onlyWhatIsNew?: true }[] = [
  { section: 'promises', pick: (a) => a.promises ?? [], type: (i, cannot) => (aPromiseOfTheirOwn(i) && theStandingOf(i, cannot) !== 'cannot be true' ? 'COMMITMENT' : 'PROGRESS') },
  { section: 'blockers', pick: (a) => a.blockers ?? [], type: aWaitOrWhatHappened },
  /* A decision of their own is what they mean to do (INTENT); somebody else's decision they tell of is what happened (PROGRESS), the read's own
     `state` "told of". Mercy's "Here are the minutes ... they name the three people who will sign" took INTENT from the committee's decision, and
     the board said it was something she "intends to do" (N2: D-12-R11-02). */
  { section: 'decisions', pick: (a) => a.decisions ?? [], type: (i) => ((i as any).state === 'told of' ? 'PROGRESS' : 'INTENT') },
  /* An aim is what success looks like; a count of what is already done, which the assessment marks (reportsWhatIsDone), is what happened:
     "Water point repairs, 3 of 8 done." was read as what success looks like (D-236). The model's own reading, the one keepTheAimsTheySaid takes. */
  { section: 'targets', pick: (a) => a.targets ?? [], type: (i) => ((i as any).reportsWhatIsDone === true ? 'PROGRESS' : 'SUCCESS_DEFINITION') },
  /* A claim the read marks as a term they set out (isATerm, from whatItIs) is a term, never progress or a memory (D-307A). */
  { section: 'claims', pick: (a) => a.claims ?? [], type: (i) => ((i as any).isATerm === true ? 'TERM' : 'PROGRESS') },
  { section: 'workUpdates', pick: (a) => a.workUpdates ?? [], type: PROGRESS },
  /* A correction's line is the whole of what they said before as it now stands (`shouldSay`), so a correction of one part of a line keeps the
     rest: Joy's "it was Thursday, not Friday" replaced her whole 730 dollars line and the figure went with it (fix plan 16, V1). It is read
     before the figures and the days, so a bare figure or day inside it is this line and not one beside it: "16 applications went to credit.",
     never "16". */
  { section: 'corrections', pick: (a) => (a.corrections ?? []).map((c: any) => (typeof c.shouldSay === 'string' && c.shouldSay.trim() ? { ...c, words: c.shouldSay } : c)), type: PROGRESS },
  { section: 'numbers', pick: (a) => a.numbers ?? [], type: PROGRESS },
  { section: 'dates', pick: (a) => a.dates ?? [], type: () => 'TIMEFRAME' },
  ...([
    ['documents', (a) => a.documents ?? [], PROGRESS],
    ['people', (a) => a.people ?? [], PROGRESS],
    ['compared.promisesDue', (a) => a.comparedWithLastTime?.promisesDue ?? [], PROGRESS],
    ['compared.figuresChanged', (a) => a.comparedWithLastTime?.figuresChanged ?? [], PROGRESS],
    ['compared.workMoved', (a) => a.comparedWithLastTime?.workMoved ?? [], PROGRESS],
    ['compared.blockers', (a) => a.comparedWithLastTime?.blockers ?? [], aWaitOrWhatHappened],
    ['compared.repeated', (a) => a.comparedWithLastTime?.repeated ?? [], PROGRESS],
    ['everythingElse', (a) => a.everythingElse ?? [], PROGRESS],
  ] as [string, (a: TheAssessment) => AnItem[], (i: AnItem) => ARecordLineType][]).map(([section, pick, type]) => ({ section, pick, type, onlyWhatIsNew: true as const })),
];

/* Two readings of the same words stand as the doubt between them: one that cannot be true wins, then proved over said. */
const theFirmer = (a: TheStanding, b: TheStanding): TheStanding => (a === 'cannot be true' || b === 'cannot be true' ? 'cannot be true' : a === 'proved' || b === 'proved' ? 'proved' : 'said');

const squash = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[.!?\s]+$/, '').replace(/\s+/g, ' ').trim();

/** The earlier of two moments, either of which may be missing: only for two readings of the same words. */
const theEarlier = (a: string | null, b: string | null): string | null => (a && b ? (a <= b ? a : b) : a ?? b);

/**
 * The lines the assessment holds for the record, one per thing said: the same words in two sections are one line, and words
 * that sit inside a longer line already kept ("on Friday" inside "I will call Westgate on Friday") are that line.
 * `hasSpecifics` says whether a line is checkable on its face (a name, a number, a date), for its verifiability.
 */
/**
 * THE SUMMARY OF THE AREA THAT HOLDS THESE WORDS (D-238): the area read whose words are these words, hold them, or are held by them, and
 * Groundwork's short summary of it. The one matcher the record's writer and the board's reading of an older line both use.
 */
export function theSummaryOfTheAreaThatHolds(areas: readonly any[], words: string, saidIn: readonly number[] = [], heldIn: ReadonlyMap<string, readonly number[]> = new Map()): string | null {
  const plain = (t: unknown) => String(t ?? '').toLowerCase().replace(/\[[^\]]*\]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const t = plain(words);
  /* A SHORT ANSWER KEEPS WHAT IT ANSWERED (the 21 December demo run, F2.3, F2.7; bcf460a48). Tunde's "Done." to "Has the reply on the packaging
     machinery come?" took no summary under eight letters, so the record kept only "Done." and the wait on the Ministry stayed open. The area
     whose words are exactly these words is theirs however short; only the looser match needs eight letters ("done" is inside many lines),
     and otherwise the area read of the message it was said in, below. */
  if (!t) return null;
  const all = (areas ?? []).filter((x) => String(x?.item ?? '').trim() && plain(x?.words));
  const hit = all.find((x) => plain(x.words) === t) ?? (t.length >= 8 ? all.find((x) => plain(x.words).includes(t) || t.includes(plain(x.words))) : undefined);
  if (hit) return String(hit.item).trim();
  /*
   * A SHORT ANSWER IS SUMMED UP WITH WHAT IT ANSWERS (D-03-R5-02). Esther's "Joseph at Medipart on Jinja Road. He has the order number." answered
   * "Who at the store in Kampala are you waiting on for the thermostats?", and the read folded it into the area of that wait, whose sentence
   * says "while Esther waits on Joseph at Medipart ... for thermostats". Its own words are in no area's words, so the line was kept bare. The
   * area read of the message it was said in is its summary, where that message has one area read, and no other line of the same message holds
   * that area by its own words (`heldIn`: the messages of the lines that do): Kevin's "Honestly 15 is just what I'd like, nobody set it." took
   * the weighbridge printer's area, which the next sentence of the same message holds, and the board made the one printer into two items
   * (fix round 30, D-02-R29-07).
   */
  const ofItsMessage = saidIn.length ? all.filter((x) => (x.from ?? []).some((n: number) => saidIn.includes(n)) && !(heldIn.get(String(x.item).trim()) ?? []).some((n) => saidIn.includes(n))) : [];
  return ofItsMessage.length === 1 ? String(ofItsMessage[0].item).trim() : null;
}

export function theRecordLinesIn(a: TheAssessment, hasSpecifics: (text: string) => boolean): ARecordLineFromTheAssessment[] {
  const inTheCheckIn = new Set((a.messages ?? []).filter((m) => m.where === 'check-in').map((m) => m.n));
  const cannot = theWordsThatCannotBeTrue(a);
  /* Each item's summary in Groundwork's words, from the area read that holds the same words (D-238), the source the agreement's summary
     reads: a line is often one sentence of an area's words ("KES 3,200 a month for the kitchen and the store room together."). */
  const summaryOf = (t: string, saidIn: readonly number[] = [], held?: ReadonlyMap<string, readonly number[]>) => theSummaryOfTheAreaThatHolds(a.areas ?? [], t, saidIn, held);
  /* Each area a line holds by its own words, with the messages that line was said in: no other line of those messages takes it. */
  const heldByTheirWords = new Map<string, number[]>();
  for (const i of THE_SECTIONS.flatMap((s) => s.pick(a))) {
    const area = summaryOf(String(i.words ?? ''));
    if (area) heldByTheirWords.set(area, [...(heldByTheirWords.get(area) ?? []), ...(i.saidIn?.length ? i.saidIn : i.from ?? [])]);
  }
  /*
   * WHAT A CORRECTION REPLACES IS REPLACED IN EVERY READING OF IT (2 January 2027). The correction points at the message that said it
   * (`correctsMessage`), and its words say which part of that message. Where that message said one thing, that thing is it, whatever the words:
   * people name the old time more loosely than they first said it. One sentence is read into several sections. After "by 26 January, not 19 January", the same sentence's date, "by 19 January", and a longer line holding the
   * corrected words still stood. So a line is replaced where it is those words, holds them, or is a part of them that the corrected
   * sentence no longer says, said in the same message.
   */
  const everyItem = THE_SECTIONS.flatMap((s) => s.pick(a));
  const saidInOne = (x: readonly number[] = [], y: readonly number[] = []) => x.some((n) => y.includes(n));
  const corrected = (a.corrections ?? []).map((c: any) => {
    const was = squash(String(c.correctsWords ?? ''));
    /* A message before the correction. A read from before 2 January 2027 points at none, and its words are looked for in every other message. */
    const message: number | null = Number.isInteger(c.correctsMessage) && (c.from ?? []).every((n: number) => c.correctsMessage < n) ? c.correctsMessage : null;
    /* What holds those words: never the correction itself, which often says the wrong day again ("the 8th, not the 6th"). */
    const readings = everyItem.map((i) => ({ words: squash(String(i.words ?? '')), from: i.from ?? [] })).filter((i) => i.words && (message === null ? i.words === was || !saidInOne(c.from, i.from) : i.from.includes(message)));
    const named = was ? readings.filter((i) => i.words.includes(was)) : [];
    const holders = named.length || message === null ? named : readings;
    /* One thing they said, however many times it was read. Where two different things hold them, such as two things due on one day, they do not say which was wrong. */
    const longest = holders.filter((h) => !holders.some((o) => o.words !== h.words && o.words.includes(h.words)));
    const ofOneThing = new Set(longest.map((h) => h.words)).size === 1;
    return { was, now: squash(String(c.shouldSay ?? '')), lines: new Set(ofOneThing ? holders.map((h) => h.words) : []), saidIn: message === null ? holders.flatMap((h) => h.from) : [message], backed: c.backed === true };
  }).filter((c) => c.was || c.lines.size);
  const whatTookItsPlace = (line: string, from: readonly number[]) => corrected.filter((c) => line === c.was || (saidInOne(c.saidIn, from) && (c.lines.has(line) || (c.was.includes(line) && !c.now.includes(line)))));
  const backedBy = new Set<string>();
  const candidates: (ARecordLineFromTheAssessment & { key: string; onlyWhatIsNew?: true })[] = [];
  for (const s of THE_SECTIONS) {
    for (const item of s.pick(a)) {
      const about = item.whoMaySee === THE_LEAD_AND_WHOM_IT_IS_ABOUT ? (typeof item.aboutParticipantId === 'string' && item.aboutParticipantId ? item.aboutParticipantId : null) : null;
      if (item.whoMaySee !== 'the people in this check-in' && !about) continue;
      if (!(item.from ?? []).some((n) => inTheCheckIn.has(n))) continue;
      /* The item as it now says: a correction that held up is the line (once fixed, it stays fixed). */
      const text = String([...(item.history ?? [])].filter((h) => h.backed).pop()?.nowSays ?? item.words ?? '').trim();
      if (!text) continue;
      const proved = (item as any).proof === 'proved';
      const tookItsPlace = whatTookItsPlace(squash(text), item.from ?? []);
      if (tookItsPlace.some((c) => c.backed)) backedBy.add(squash(text));
      candidates.push({
        key: squash(text),
        onlyWhatIsNew: s.onlyWhatIsNew,
        type: s.type(item, cannot),
        text,
        verifiability: proved ? 'HIGH' : hasSpecifics(text) ? 'MEDIUM' : 'LOW',
        dimensionThreadKey: String((item as any).area ?? (item as any).previousItem ?? '').trim() || null,
        aboutParticipantId: about,
        standing: theStandingOf(item, cannot),
        saidAt: whenItWasSaid(a, item, null),
        summary: summaryOf(String(item.words ?? '')) ?? summaryOf(text, item.saidIn?.length ? item.saidIn : item.from ?? [], heldByTheirWords),
        ...(tookItsPlace.length ? { replaced: true as const } : {}),
      });
    }
  }
  const kept: typeof candidates = [];
  for (const c of candidates) {
    /* Two readings of the same words are one line, read by the fewest: a line about somebody stays about them. */
    const holder = kept.find((k) => !!k.replaced === !!c.replaced && (k.key.includes(c.key) || (c.onlyWhatIsNew && c.key.includes(k.key))));
    /* The line is the holder's words, so it keeps the moment they were said: a shorter reading from an earlier message of a check-in that
       was opened again does not move it back (Msingi round 7, R7-1). The same words read from two messages were said first in the
       earlier one, whichever reading is listed first (Halden quarter, R7-15). */
    if (holder) {
      holder.aboutParticipantId = holder.aboutParticipantId ?? c.aboutParticipantId;
      /* The same words read twice are one line, replaced when the read named those words; a longer line holding them is not replaced. */
      if (holder.key === c.key && c.replaced) holder.replaced = true;
      holder.standing = theFirmer(holder.standing, c.standing);
      if (holder.key === c.key) holder.saidAt = theEarlier(holder.saidAt, c.saidAt);
      continue;
    }
    /* A longer line holding shorter ones kept before it takes the first one's place, and its kind. */
    const first = kept.findIndex((k) => c.key.includes(k.key));
    if (first < 0) { kept.push(c); continue; }
    const line = { ...c, type: kept[first].type, standing: kept.filter((k) => c.key.includes(k.key)).reduce((s, k) => theFirmer(s, k.standing), c.standing), aboutParticipantId: c.aboutParticipantId ?? kept.filter((k) => c.key.includes(k.key)).map((k) => k.aboutParticipantId).find(Boolean) ?? null };
    for (let i = kept.length - 1; i >= 0; i--) if (c.key.includes(kept[i].key)) kept.splice(i, 1);
    kept.splice(Math.min(first, kept.length), 0, line);
  }
  /* Words that stand proved are replaced only by a correction they backed, like any correction of the record. */
  return kept.map(({ key, onlyWhatIsNew: _n, replaced, ...line }) => (replaced && (!aLineIsProved(line) || backedBy.has(key)) ? { ...line, replaced } : line));
}
