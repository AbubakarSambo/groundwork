import { aNumber, button, circles, headline, list, sayAll, section, type AWrittenEmail } from './the-email-parts';

/**
 * WHEN A MAIL MAY GO, AND WHAT IT MAY SAY.
 *
 * Two rules from §13D, and they fail in opposite directions if you get them wrong. Send at the wrong
 * hour and somebody's phone lights up at three in the morning about work. Send the wrong CONTENT and
 * it is in a mailbox their administrators can read, forward and export, permanently, and no later
 * decision about permissions can pull it back.
 *
 * The second is why the headline rule is here as a function rather than as care taken while writing
 * a template. A template is edited by whoever needs one more field in it.
 */

/** The hours nobody wants to hear about work in, when they have not said otherwise. */
/* Mail may go from 7 in the morning where the person is (Hafsah, 14 October 2026). It was 8, and read in UTC where no zone was known. */
export const DEFAULT_QUIET_BEFORE = 7;
export const DEFAULT_QUIET_AFTER = 20;

export type Prefs = {
  quietBeforeHour: number | null;
  quietAfterHour: number | null;
  unsubscribedAt: Date | null;
  roundDigest: boolean;
  nudges: boolean;
};

/**
 * Their local hour, from an IANA zone.
 *
 * `Intl` rather than arithmetic on an offset, because an offset is wrong twice a year and the days
 * it is wrong on are exactly the ones somebody notices.
 */
export function localHour(now: Date, timezone: string | null): number {
  if (!timezone) return now.getUTCHours();
  try {
    return Number(new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone, hour: 'numeric', hour12: false,
    }).format(now));
  } catch {
    /* An unrecognised zone is a data problem, not a reason to mail somebody at 3am. Falling back to
       UTC is the conservative direction: it can only ever make the window narrower for most people,
       never wider. */
    return now.getUTCHours();
  }
}

export type MayNotSend = 'unsubscribed' | 'opted_out' | 'quiet_hours' | 'already_nudged_today';

/** Whether this moment is inside their quiet hours. The one rule, for every sender. */
export function inQuietHours(now: Date, timezone: string | null, prefs: { quietBeforeHour: number | null; quietAfterHour: number | null } | null): boolean {
  const hour = localHour(now, timezone);
  const before = prefs?.quietBeforeHour ?? DEFAULT_QUIET_BEFORE;
  const after = prefs?.quietAfterHour ?? DEFAULT_QUIET_AFTER;
  return hour < before || hour > after;
}

/**
 * THE NEXT MOMENT A MAIL MAY GO. Held, not dropped: a message refused for quiet hours is sent at the
 * start of the next allowed hour in the recipient's own zone. Found by walking forward an hour at a
 * time, because the zone's clock and not ours decides, and an offset is wrong twice a year.
 */
export function nextAllowedMoment(now: Date, timezone: string | null, prefs: { quietBeforeHour: number | null; quietAfterHour: number | null } | null): Date {
  const onTheHour = new Date(now);
  onTheHour.setUTCMinutes(0, 0, 0);
  for (let i = 1; i <= 48; i++) {
    const t = new Date(onTheHour.getTime() + i * 60 * 60 * 1000);
    if (!inQuietHours(t, timezone, prefs)) return t;
  }
  return new Date(now.getTime() + 60 * 60 * 1000);
}

/**
 * Every reason not to send, in the order they matter.
 *
 * Unsubscribed first and unconditionally: it is the promise most easily broken by a later feature
 * that only checks the specific flag for the thing it is sending.
 */
export function mayNotSend(args: {
  kind: 'round_digest' | 'nudge';
  prefs: Prefs | null;
  timezone: string | null;
  now: Date;
  nudgedInPanelToday?: boolean;
}): MayNotSend | null {
  const p = args.prefs;

  if (p?.unsubscribedAt) return 'unsubscribed';
  if (p && args.kind === 'round_digest' && !p.roundDigest) return 'opted_out';
  if (p && args.kind === 'nudge' && !p.nudges) return 'opted_out';

  /*
   * ONE BUDGET, SHARED WITH THE PANEL (§12/§13D.3). Somebody already nudged in the panel today is
   * not nudged again by mail for the same thing - otherwise the two channels each behave reasonably
   * and the person receives twice as much as either intended.
   */
  if (args.kind === 'nudge' && args.nudgedInPanelToday) return 'already_nudged_today';

  /*
   * SYMMETRIC WITH THE MORNING SIDE. `hour < before` already reads "don't send before this
   * hour, but the hour itself is fine" - `quietBeforeHour: 8` sends starting at 8am. The
   * evening side used `>=`, so `quietAfterHour: 23` (the fixture's own "no restriction, the
   * whole day is fine" value) refused every mail sent during the 23:00 hour - a real send
   * outside anybody's stated quiet hours, and a test that only failed when CI happened to run
   * in that hour. `>` matches "don't send after this hour ends." (inQuietHours)
   */
  if (inQuietHours(args.now, args.timezone, p)) return 'quiet_hours';

  return null;
}

/**
 * WHAT A ROUND DIGEST MAY CARRY: a headline, a count, one thing to look at, and a link.
 *
 * §13D.2 spells out what it may not - not the full finding set, not attributed content, never a
 * transcript. So this takes counts and a permalink and has nowhere to put anything else: there is
 * no field for a quote, a name, or a finding body, and adding one means editing this rather than
 * passing more into a template.
 */
export type DigestFacts = {
  groundLabel: string;
  sessionNumber: number;
  participantCount: number;
  /** Of those, how many gave an account, from the record. Absent where the caller did not count it. */
  accountsGiven?: number;
  /**
   * How many risks this reader may read are on the check-in now, from the risk writer's one store (board/the-risk-writer.ts). A number,
   * never the things.
   */
  needsAttention: number;
  /** The first day one of them must be acted on, in words ("Saturday 14 November"). A day, never the thing. */
  firstActBy?: string | null;
  /**
   * Where that day stands against today in the organisation's zone, by the one rule every risk is said by (theDayToActOn in
   * board/the-risk-writer.ts): 'past', 'today' or 'ahead'. Absent is 'ahead' (Msingi round 8, R8-9: Lerato read "by Friday 20 November"
   * on Monday 23 November while Baraka, the same minute, read that it needed acting on now).
   */
  firstActByIs?: 'past' | 'today' | 'ahead';
  /**
   * True for a reader who does not run the check-in, whose count is only of the risks on their own records (theRisksThisReaderMayRead). It is
   * then said to be theirs (Msingi round 9, R9-5): Tobi read "One risk needs acting on" of a check-in whose other three people were told of
   * none, as if the same report had two counts. Nobody is told of a risk they may not read, nor that there is one.
   */
  onlyTheirOwn?: boolean;
  /**
   * WHAT THE CHECK-IN FOUND, FOR THIS READER (channels month, run 11, R11-7; run 12, R12-7): the report's first findings and its risks in full
   * sentences, as this reader reads them on the board (whatTheReportFoundAndWhatIsAtRisk): the lead's as her weekly letter reads them, and
   * anybody else's own finding and the risks on their own part. Given, they are the message, and the link is an extra; the count of risks
   * is not said again.
   */
  found?: string[];
  /** The same, apart, for the email's own layout. */
  foundParts?: { findings: string[]; risks: string[] };
  /**
   * THEIR OWN PART OF IT, FOR SOMEBODY WHO IS ASKED IN IT (channels month, run 13, R13-7). Faith and Zawadi read only "3 of 4 people checked in"
   * and a link, and Zawadi, the one who had not checked in, was never told so. Whether they answered this one, from the one count, and their
   * own next check-in, from its row: open now, or when it opens. Absent for the person who runs it, whose message is what it found.
   * `when` is said from the moment the message goes, not the moment it was written (recording 24, F4.E1): "today at 8:00 am" or "on Friday 8 January".
   */
  yours?: { answered: boolean; next: { number: number; openNow: boolean; when: string | null } | null };
  permalink: string;
};

/** What somebody asked in the check-in reads about their own part: that their answer is in, or that they missed it and it still counts, and what comes next. */
export function theirOwnPart(y: NonNullable<DigestFacts['yours']>): string[] {
  const next = y.next;
  if (y.answered) {
    return ['Your answer is in.' + (!next ? '' : next.openNow ? ` Check-in ${next.number} is open now.` : next.when ? ` The next one opens ${next.when}.` : '')];
  }
  if (next?.openNow) return [`You did not check in for this one. Check-in ${next.number} is open now, so you can still send your update, and it will count.`];
  return [`You did not check in for this one. You can still send me your update, and it will count.${next?.when ? ` The next one opens ${next.when}.` : ''}`];
}

/** THE CLOSE MESSAGE, BY EMAIL. The same facts as `digestBody`, which is what WhatsApp says, in the email's own layout. */
export function theDigestByEmail(f: DigestFacts): AWrittenEmail {
  const of = f.participantCount;
  const gave = f.accountsGiven ?? of;
  const all = gave >= of;
  const y = f.yours;
  const next = y?.next;
  const theirs = !y ? null
    : y.answered ? `Your answer is in.${next?.openNow ? ` Check-in ${next.number} is open now.` : next?.when ? ` The next one opens ${next.when}.` : ''}`
      : next?.openNow ? `You missed this one. Check-in ${next.number} is open now, so you can still send your update, and it will count.`
        : `You missed this one. You can still send me your update, and it will count.${next?.when ? ` The next one opens ${next.when}.` : ''}`;
  const findings = f.foundParts?.findings ?? [];
  const risks = f.foundParts?.risks ?? [];
  const n = f.needsAttention;
  const by = !f.firstActBy ? '' : f.firstActByIs === 'past' ? ' now' : f.firstActByIs === 'today' ? ' today' : ` by ${f.firstActBy}`;
  const attention = n && !findings.length && !risks.length ? `${n} ${n === 1 ? 'thing' : 'things'}${f.onlyTheirOwn ? ' in your part of the work' : ''} ${n === 1 ? 'needs' : 'need'} somebody to act${by}. The board shows what to do.` : null;
  const headlineSaid = all ? 'Everybody has checked in' : `${f.groundLabel} has closed`;
  return {
    subject: all ? `Everybody has checked in: ${f.groundLabel}` : `${f.groundLabel} has closed. ${gave} of ${of} checked in`,
    html: headline(headlineSaid)
      + aNumber({ colour: all ? 'green' : 'amber', n: gave, after: `of ${of} ${all ? 'took part' : 'checked in'}`, picture: circles(gave, of) })
      + sayAll(theirs, findings.length > 0 && `The main thing the report found: ${findings[0]}`, ...findings.slice(1), attention)
      + (risks.length ? section('What could go wrong') + list(risks) : '')
      + button(f.permalink, findings.length ? 'Read the report' : 'See the board'),
  };
}

/**
 * The link is said in a sentence, and the second
 * way to stop these emails is left out: the footer every mail of this kind carries already has it.
 */
export function digestBody(f: DigestFacts): string {
  /*
   * THE RISKS, AS A COUNT AND A DAY, WITH NO NAME IN IT (Halden round 3, group 11). The count was of the waits still open, read by a fixed
   * rule, and with none it said "Nothing is flagged for attention" (56 times to Ebele, while the Form M expired and the Kribi Star came
   * closer). It is the risks the risk writer keeps that this reader may read, and the first day one must be acted on. With none, nothing
   * is said about them. What each risk is, and who should act, stays behind the link.
   */
  const n = f.needsAttention;
  const inWords = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const count = n <= 10 ? inWords[n] : String(n);
  const when = !f.firstActBy ? '' : f.firstActByIs === 'past'
    ? `now, because ${n === 1 ? 'the' : 'its'} latest useful day to act was ${f.firstActBy}`
    : f.firstActByIs === 'today' ? `today, ${f.firstActBy}` : `by ${f.firstActBy}`;
  const by = when ? (n === 1 ? ` ${when}` : `, the first ${when}`) : '';
  const attention = n === 0
    ? ''
    : ` ${count.charAt(0).toUpperCase()}${count.slice(1)} ${n === 1 ? 'risk' : 'risks'}${f.onlyTheirOwn ? ' in your part of the work' : ''} ${n === 1 ? 'needs' : 'need'} acting on${by}, and the check-in's board shows what ${n === 1 ? 'it is' : 'they are'} and who should act.`;

  /* Reviewer, 14 October: "Everyone has checked in... 3 people took part" when only the lead had.
     "Everyone" only when everyone gave an account; otherwise how many of how many, from the record: the one count every page and the
     report-ready mail read (howManyHaveAnswered), never the event's (Msingi round 8, R7-7: "2 people took part" where 2 of 4 had). */
  const gave = f.accountsGiven ?? f.participantCount;
  const of = f.participantCount;
  const found = [...(f.yours ? theirOwnPart(f.yours) : []), ...(f.found ?? []).filter((x) => x.trim())];
  const said = gave >= of
    ? [`Everyone has checked in for check-in ${f.sessionNumber} of ${f.groundLabel}.`,
      `${of} ${of === 1 ? 'person' : 'people'} took part.${found.length ? '' : attention}`]
    : [`Check-in ${f.sessionNumber} of ${f.groundLabel} has closed.`,
      `${gave} of ${of} ${of === 1 ? 'person' : 'people'} checked in.${found.length ? '' : attention}`];
  if (found.length) return [...said, ...found, `You can read all of it on the check-in's board at ${f.permalink}`].join('\n');
  return [...said, `Read it on the check-in's board at ${f.permalink}`].join('\n');
}
