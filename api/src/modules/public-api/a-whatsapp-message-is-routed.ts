import { theDayItCame } from '../documents/a-documents-name';
import { NOT_IN_A_RUNNING_CHECK_IN } from '../grounds/the-session-for-a-day';
import { withoutRepeats } from '../engagement/a-sentence-said-twice';
/**
 * HOW A WHATSAPP MESSAGE FINDS ITS CHECK-IN, AND HOW A REPORT READS AS A TEXT.
 *
 * Pure. The service does the reading and writing; this file holds the rules a person could argue
 * with: which session a number is talking to, what "2" means when two are open, what a session is
 * called on a phone, and how much of a report fits in a message.
 */

import { askName } from '../assistant/ask-name';
import { theFindingOnItsOwn } from '../engagement/the-first-insight';
import { A_NUMBER } from '../../common/a-number-as-written';

export interface AnOpenCheckIn {
  id: string;
  /** The check-in this session is of, so a reading that names the check-in finds its open session. */
  groundId?: string | null;
  status: string;
  sessionNumber: number;
  label: string;
  /** The lead keeps this check-in in the app (`overWhatsApp = false`). It is never answered from the phone. */
  keptOffThePhone?: boolean;
  /** The lead set this check-in to use simpler words: what is sent about it afterwards has its plainer form. */
  simplerWords?: boolean;
  /** When it is due, for "the one closing soonest first" (decision 106 item 1). */
  dueAt?: Date | null;
  /** When this session opened, so an older message about another check-in is not taken for what they are answering now. */
  openedAt?: Date | null;
  /** This is the person's first session of this check-in, whatever round the check-in is on (run 6, R6-27). */
  theirFirst?: boolean;
}

/**
 * WHICH SESSION THIS IS, AS THE PERSON READS IT (run 6, R6-27). Rehema was added to Amani's check-in on its second round, and her very first
 * message on WhatsApp said "session 2". The round is the check-in's; to a person in it for the first time it is "your first session".
 */
export function whichSession(c: { sessionNumber: number; theirFirst?: boolean }): string {
  return c.theirFirst ? 'your first session' : `session ${c.sessionNumber}`;
}

/** Their first session in this check-in: session 1, or the first one they are in, on a later round. What whichSession says, as a yes or no. */
export function theirFirstSession(c: { sessionNumber: number; theirFirst?: boolean }): boolean {
  return !!c.theirFirst || c.sessionNumber === 1;
}

/**
 * WHICH CHECK-IN AND WHICH SESSION, IN ONE PLAIN SENTENCE, so somebody on three check-ins knows which this is. It read "Federal requests,
 * session 1." at the top of Tunde's first message, a label rather than a sentence (the 21 December demo run, F1.8). Now "This is the first
 * session of your check-in for "Federal requests"." and "This is session 3 of your check-in for "September sprint"."
 */
export function sessionHeader(c: { label: string; sessionNumber: number; theirFirst?: boolean }): string {
  return `This is ${theSessionOf(c)}.`;
}

/** "the first session of your check-in for "Federal requests"", or "session 3 of your check-in for "September sprint"". */
function theSessionOf(c: { label: string; sessionNumber: number; theirFirst?: boolean }): string {
  return `${theirFirstSession(c) ? 'the first session' : `session ${c.sessionNumber}`} of your check-in for "${c.label}"`;
}

/**
 * The reply to "which one?", as list rows Meta can render as tappable, and as a numbered text
 * fallback. Ids are the check-in ids so a tap and a typed number resolve the same way.
 */
export function whichOneRows(open: AnOpenCheckIn[]): { id: string; title: string; description: string }[] {
  return open.slice(0, 10).map((c) => ({
    id: c.id,
    title: c.label.slice(0, 24),
    description: `${whichSession(c).replace(/^./, (x) => x.toUpperCase())}${c.status === 'IN_PROGRESS' ? ', started' : ''}`.slice(0, 72),
  }));
}

/** What is open for somebody in each organisation they are in, the one their messages go to first, so a check-in they name next is done where it is. */
export function whatIsOpenInEach(orgs: AnOrganisationTheyAreIn[], currentId: string | null): string {
  const checkIns = (o: AnOrganisationTheyAreIn) => (o.open ?? []).map((c) => `"${c.label}"`).join(' and ');
  const here = orgs.find((o) => o.id === currentId);
  const others = orgs.filter((o) => o !== here);
  const open = others.filter((o) => o.open?.length);
  return [
    here ? `Your messages go to ${here.name} now. ${here.open?.length ? `Your check-in ${checkIns(here)} is open there.` : 'No check-in is open for you there.'}` : '',
    ...open.map((o) => `At ${o.name}, your check-in ${checkIns(o)} is open.`),
    others.length > open.length ? `Nothing is open for you at ${others.filter((o) => !o.open?.length).map((o) => o.name).join(', ')}.` : '',
    here?.open?.length || open.length ? 'Tell me the name of the one you want to do, and we will do it here.' : '',
  ].filter(Boolean).join('\n');
}

export function whichOneAsText(open: AnOpenCheckIn[]): string {
  return [
    'You have more than one check-in open. Which is this for? Reply with the number.',
    ...open.slice(0, 10).map((c, i) => `${i + 1}. ${c.label}, ${whichSession(c)}${c.status === 'IN_PROGRESS' ? ' (started)' : ''}`),
    ...(open.length > 10 ? [theOnesNotShown(open)] : []),
  ].join('\n');
}

/** A LIST THAT HOLDS TEN SAYS WHEN THERE ARE MORE (31 December 2026): Wairimu had fourteen open, was shown ten, and nothing told her of the other four. */
const theOnesNotShown = (open: AnOpenCheckIn[]): string => `You have ${open.length - 10} more open. If the one you want is not in this list, write its name.`;

/** The question, its tappable rows, and the same as a numbered text: what the door sends whenever somebody has to say which check-in. */
export function whichOne(open: AnOpenCheckIn[], first = ''): [string, ReturnType<typeof whichOneRows>, string] {
  return [`${first}You have more than one check-in open. Which is this for?${open.length > 10 ? ` ${theOnesNotShown(open)}` : ''}`, whichOneRows(open), `${first}${whichOneAsText(open)}`];
}

/** A typed number or a tapped row id picks one; anything else picks nothing. */
export function pickedOne(said: string, open: AnOpenCheckIn[]): AnOpenCheckIn | null {
  const t = (said ?? '').trim();
  const byId = open.find((c) => c.id === t || (!!c.groundId && c.groundId === t));
  if (byId) return byId;
  const n = /^\d{1,2}$/.test(t) ? Number(t) : NaN;
  if (Number.isInteger(n) && n >= 1 && n <= open.length) return open[n - 1];
  return null;
}

/**
 * WHAT A FILE IS CALLED IN THE SENTENCE THAT SAYS IT ARRIVED: what kind of thing it is, "Your photo" or "Your document". A photo has no
 * name, so it was stored under one made from WhatsApp's message number ("image-wamid.HBgM...png") and the person was told that name. A
 * stored file name is never said (Halden round 3, group 8; R20, R93): the file's own reply that follows names it by what it is, who sent
 * it and the day (a-documents-name).
 */
export function whatTheFileIsCalled(arrived: { what?: string }): string {
  return `Your ${arrived.what ?? 'file'}`;
}

/** The kind of thing that arrived, from Meta's message shape. */
export function whatArrived(message: any): { kind: 'text'; text: string } | { kind: 'pick'; id: string } | { kind: 'media'; mediaId: string; mimeType: string; fileName: string; caption: string; /** The sender gave the file a name. A photo has none, and is named here only so it can be stored. */ named?: boolean; /** What it is, for a sentence: photo, document, recording or video. */ what?: 'photo' | 'document' | 'recording' | 'video' } | { kind: 'location'; latitude: number; longitude: number; name: string | null; address: string | null; sentAt: Date | null } | { kind: 'other' } {
  if (!message) return { kind: 'other' };
  if (message.type === 'text') return { kind: 'text', text: (message.text?.body ?? '').trim() };
  /* A template's quick-reply button ("Start", "Not now") arrives as its own type, with the words on it. */
  if (message.type === 'button' && (message.button?.text || message.button?.payload)) return { kind: 'text', text: String(message.button.text ?? message.button.payload).trim() };
  if (message.type === 'interactive') {
    const id = message.interactive?.list_reply?.id ?? message.interactive?.button_reply?.id;
    return id ? { kind: 'pick', id } : { kind: 'other' };
  }
  /* A location pin: the coordinates, and the name and address only where WhatsApp sent them with it. */
  if (message.type === 'location' && Number.isFinite(Number(message.location?.latitude)) && Number.isFinite(Number(message.location?.longitude))) {
    const l = message.location;
    const sent = Number(message.timestamp);
    return {
      kind: 'location', latitude: Number(l.latitude), longitude: Number(l.longitude),
      name: typeof l.name === 'string' && l.name.trim() ? l.name.trim() : null,
      address: typeof l.address === 'string' && l.address.trim() ? l.address.trim() : null,
      sentAt: Number.isFinite(sent) && sent > 0 ? new Date(sent * 1000) : null,
    };
  }
  for (const t of ['image', 'document', 'audio', 'video'] as const) {
    if (message.type === t && message[t]?.id) {
      const m = message[t];
      const mime: string = m.mime_type ?? 'application/octet-stream';
      const ext = mime.split('/')[1]?.split(';')[0] ?? 'bin';
      const what = t === 'image' ? 'photo' : t === 'audio' ? 'recording' : t === 'video' ? 'video' : 'document';
      /*
       * A FILE WITH NO NAME IS STORED UNDER ONE A PERSON CAN READ (Halden round 3, group 8; R20, R72, M20). It was stored as
       * "image-wamid.in.f377295b3b194180.jpeg", made from WhatsApp's message number, and that name reached people. It is now "photo sent on
       * 3 November.jpeg": what it is and the day. Its readable name, once read, is what it shows (documents/a-documents-name).
       */
      const sent = Number(message.timestamp);
      const day = theDayItCame(Number.isFinite(sent) && sent > 0 ? new Date(sent * 1000) : new Date());
      return { kind: 'media', mediaId: m.id, mimeType: mime, fileName: m.filename ?? `${what} sent on ${day}.${ext}`, caption: (m.caption ?? '').trim(), named: !!m.filename, what };
    }
  }
  return { kind: 'other' };
}

/**
 * A SESSION REPORT AS ONE MESSAGE. Where things stand, the reads at a glance, the conversation worth
 * having. The same card the panel shows at the end, said rather than drawn.
 */
/**
 * A REPORT THAT HAS NOTHING TO READ YET IS NOT ANNOUNCED AS READY (B-021). While the round is open and nothing is agreed or open between
 * people, "Your report is ready. Not everyone has answered yet, so there is nothing to agree or differ with." was sent to the person who had
 * just answered. They are thanked, and told when they will hear.
 */
export function nothingToReadYet(report: any): boolean {
  return !!report && report.state === 'forming' && (report.whereThingsStand?.agreed ?? 0) === 0 && (report.whereThingsStand?.stillOpen ?? 0) === 0;
}

/**
 * A REPORT NOTICE WITH NOTHING IN IT IS NOT A REPORT NOTICE (Drop Access run 1, items 22 and 23). Outside the 24 hours the notice can only go
 * as groundwork_report_ready, "Your report for {{1}} is ready. {{2}} Open Groundwork to read it.", and with nothing agreed or open yet {{2}}
 * was "Not everyone has answered yet, so there is nothing to agree or differ with." or "Everybody has answered. The report has not yet found
 * anything they agree or differ on." The second went to Joseph at 11:30 on days Grace was told at 15:30 that two differences were still open;
 * the first was Grace's very first WhatsApp message. A notice is worth its template only when the report has something agreed or open;
 * otherwise it is a thank-you said inside the 24 hours only (its own kind, with no template), and nothing outside them.
 */
export const THANKS_ONLY = 'report-thanks';
const SAYS_NOTHING_YET = /has not yet found anything|nothing to agree or differ/i;
export function aReportWorthItsTemplate(report: any): boolean {
  if (!report) return false;
  const counted = (report.whereThingsStand?.agreed ?? 0) > 0 || (report.whereThingsStand?.stillOpen ?? 0) > 0;
  if (counted) return true;
  /* A report of one person's own work has no agreements to count and still says something; only "nothing yet" says nothing. */
  return !nothingToReadYet(report) && !SAYS_NOTHING_YET.test(String(report.whereThingsStand?.saying ?? ''));
}

/* Thanked, and told what comes, with no "shared picture". */
export const THANKS_YOUR_ANSWER_IS_IN = (label: string) => `Thank you, your answer for ${label} is in. You will be told when the report is ready.`;

/**
 * WHERE THINGS STAND, DIRECTLY (direct morning, part 4). The first thing the report served to this reader names as still open, as a whole
 * sentence, in place of "Three things are settled, and one is still open." Where nothing is open it says so; where the report says nothing
 * yet, its own line stands. The same report as the reader is served it, so it carries the same walls.
 */
export function whereThingsStandDirectly(report: any, label: string): string {
  const found = theFindingOnItsOwn(report, label);
  const nothingOpen = (report?.whereThingsStand?.stillOpen ?? 0) === 0 && (report?.whereThingsStand?.agreed ?? 0) > 0;
  /* With no finding, the report's own line, whole where it fits and else its first sentence (whereThingsStandInOneLine). */
  if (!found?.finding && !nothingOpen) return whereThingsStandInOneLine(report);
  const said = found?.finding ?? 'Nothing in it is still open.';
  const x = said.replace(/\s+/g, ' ').trim();
  return x.length <= ONE_SHORT_LINE ? x : `${x.slice(0, ONE_SHORT_LINE - 1).replace(/\s+\S*$/, '')}…`;
}

export function reportAsText(report: any, label: string): string {
  const lines: string[] = [`Your report for ${label} is ready.`];
  const d = whereThingsStandDirectly(report, label);
  const glance = (report?.atAGlance ?? []) as { label: string; value: string; sub?: string }[];
  /* Each read is its own sentence, not "Label: value (note)". The note is already a sentence; without one, the label and value make one. */
  const sentence = (t: string) => { const x = t.trim().replace(/\s+/g, ' '); return `${x.charAt(0).toUpperCase()}${x.slice(1)}${/[.!?]$/.test(x) ? '' : '.'}`; };
  const lower = (t: string) => `${t.charAt(0).toLowerCase()}${t.slice(1)}`;
  const reads = glance.map((g) => (g.sub?.trim() ? sentence(g.sub) : g.value?.trim() ? sentence(`${g.label} is ${lower(g.value.trim())}`) : '')).filter(Boolean);
  const talk = report?.theConversationWorthHaving ? String(report.theConversationWorthHaving) : '';
  /*
   * EACH THING ONCE, BY THE MAIL'S OWN RULE (release test, 21 November 2026, bug 38). The report often writes its one finding in where things
   * stand, in a glance note and in the conversation worth having, and the WhatsApp message said all three, so the lead read the same
   * sentence three times. The mail already keeps a line only if none before it says the same (a-sentence-said-twice.ts); this reads the
   * same rule, so the phone and the mail say it once.
   */
  const once = withoutRepeats([d, ...reads, talk].filter((x): x is string => !!x && !!x.trim()));
  if (d && once.includes(d)) lines.push(d);
  const readsKept = reads.filter((r) => once.includes(r));
  if (readsKept.length) lines.push(readsKept.join(' '));
  if (talk && once.includes(talk)) lines.push(talk);
  const whole = lines.join('\n\n');
  /* Where the whole report would not fit in one WhatsApp message, one short line, and the app for the rest. */
  return whole.length <= A_TEXT_MESSAGE_LIMIT ? whole : `${reportAsOneLine(report, label)} Open Groundwork to read it.`;
}

/** WhatsApp's limit for one ordinary message. */
export const A_TEXT_MESSAGE_LIMIT = 4096;
/** The longest "where things stand" line that goes into a template's blank. */
export const ONE_SHORT_LINE = 200;

/**
 * Where things stand, on one line and short: the whole of it when it fits, else its first sentence.
 *
 * THE FIRST SENTENCE ALONE CAN BE UNTRUE (Pulse check rerun, 15 October 2026). "Everybody who has joined
 * has answered. One person has not joined yet." reached Zawadi as "Everybody who has joined has
 * answered." while Chidi, in the same check-in, had not answered at all. The second sentence is the
 * part that keeps the first one honest, so when the whole line fits it is sent whole.
 */
export function whereThingsStandInOneLine(report: any): string {
  const saying = String(report?.whereThingsStand?.saying ?? '').replace(/\s+/g, ' ').trim();
  if (saying && saying.length <= ONE_SHORT_LINE) return saying;
  const first = (saying.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? saying).trim();
  return first.length <= ONE_SHORT_LINE ? first : `${first.slice(0, ONE_SHORT_LINE - 1).replace(/\s+\S*$/, '')}…`;
}

/** "Your report for the sales team is ready. <where things stand, one line>" */
export function reportAsOneLine(report: any, label: string): string {
  const line = whereThingsStandDirectly(report, label);
  return line ? `Your report for ${label} is ready. ${line}` : `Your report for ${label} is ready.`;
}

/**
 * THE REPORT AS ITS TEMPLATE'S BLANKS (groundwork_report_ready): the check-in's name, and one short
 * line of where things stand. Never a line break: WhatsApp refuses a blank with one, and the report
 * as written has several. The template says "Open Groundwork to read it." itself.
 */
export function reportAsTemplateBlanks(report: any, label: string): string[] {
  /* The blank carries the finding; the template's approved words around it are never changed. */
  return [label, whereThingsStandDirectly(report, label) || 'It is in Groundwork under Report.'];
}

/** ISO 639-1 codes we will converse in. Anything else falls back to English with the person told so. */
export const LANGUAGES_WE_CONVERSE_IN: Record<string, string> = {
  en: 'English', ha: 'Hausa', sw: 'Swahili', yo: 'Yoruba', ig: 'Igbo', fr: 'French', pt: 'Portuguese', ar: 'Arabic', am: 'Amharic', es: 'Spanish',
};

/**
 * A NUMBER IS NOT ALWAYS A MENU PICK. With two check-ins open, any bare one-or-two-digit text was read
 * as a choice from the list - so "7", typed in answer to "how many did you close?", switched check-in.
 * A typed number is a pick only while the question is fresh: the list was sent, and not long ago.
 */
export const A_PICK_IS_GOOD_FOR_MS = 10 * 60 * 1000;

export function pickWasAsked(pickPendingAt: Date | string | null | undefined, now: Date = new Date()): boolean {
  if (!pickPendingAt) return false;
  return now.getTime() - new Date(pickPendingAt).getTime() <= A_PICK_IS_GOOD_FOR_MS;
}

/** A tapped row is always a pick; a typed id is; a typed number is only when the list was just sent. */
export function pickedFromText(text: string, open: AnOpenCheckIn[], pickPendingAt: Date | string | null | undefined, now: Date = new Date()): AnOpenCheckIn | null {
  const t = (text ?? '').trim();
  if (open.some((c) => c.id === t)) return pickedOne(t, open);
  if (/^\d{1,2}$/.test(t)) return pickWasAsked(pickPendingAt, now) ? pickedOne(t, open) : null;
  return null;
}

/** A greeting and nothing else. The only text that opens a session without being handed in as an answer. */
export const A_GREETING_ALONE = /^\s*((hi|hello|hey|hiya|yo)(\s+there)?|good\s+(morning|afternoon|evening))\s*[.!]*\s*$/i;

/** "Not now" (the quick reply on checkin_open, or typed): nothing more is written first today (decision 83). */
export const A_NOT_NOW = /^\s*(not\s+now|later|not\s+today)\s*[.!]?\s*$/i;
export const NOT_NOW_SAYING = 'All right. I will not write to you first again today. Your check-in is still open, and you can answer here whenever you are ready.';


/** The words that close a session. Matched before the status is looked at, so "finish" on a session not yet opened gets an honest answer. */
/* "end" and "end session" too, as the opening line says on the phone (26 October). Never "stop", which is WhatsApp's own opt-out. */
/* The one list, read on WhatsApp and in Ask alike (gap list, 12 December: "close" or "end session" after a check-in closed got "I cannot answer that one yet").
   Only the command words: "I am done" or "finished" in a sentence is read by the model, which closes a check-in in its own words.
   NOT "DONE" (Halden Abuja recording, issue 3, from 6c4941b59). "Done." is what somebody answers about a thing they were asked about ("The reply
   on the packaging machinery was due today. Is there any news?"). As a command word it told Tunde there was nothing to finish, instead of
   closing the item, so it is read by the model with the question it answers, like any answer. */
export const A_FINISH_WORD = /^\s*(finish|complete|close|end|end session|end check-?in|end it|end the (?:check-?in|session)|stop the (?:check-?in|session))\s*[.!]*\s*$/i;

/** What tells one organisation from another for the person writing: when they joined it, how many people are in it, and what is open for them there. */
export interface AnOrganisationTheyAreIn {
  id: string;
  name: string;
  /** The day they joined it, already written for reading ("3 November 2026"). */
  joinedOn?: string | null;
  people?: number | null;
  /** The check-ins open for them there right now. */
  open?: { id: string; label: string }[];
}

const andJoined = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const howMany = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/**
 * WHICH ORGANISATION, WHEN A NUMBER IS ON MORE THAN ONE (Hafsah, 10 December 2026). Each is said by its name and the check-ins open for them
 * there. When they joined it and how many people are in it are said only where another has the same name: Ebele was asked "1. Halden 2. Halden"
 * and could not answer it, and to everybody else they are only more to read (31 December 2026).
 */
export function anOrganisationSaid(o: AnOrganisationTheyAreIn, among: AnOrganisationTheyAreIn[]): string {
  const sameName = among.filter((x) => x.name.trim().toLowerCase() === o.name.trim().toLowerCase()).length > 1;
  const first = [o.name, sameName && o.joinedOn ? `which you joined on ${o.joinedOn}` : ''].filter(Boolean).join(', ');
  const people = sameName && typeof o.people === 'number' ? `It has ${o.people} ${o.people === 1 ? 'person' : 'people'}` : '';
  const open = o.open === undefined ? '' : o.open.length ? `your check-in for ${andJoined(o.open.map((c) => c.label))} is open there` : 'nothing is open for you there right now';
  const second = people && open ? `${people}, and ${open}.` : people ? `${people}.` : open ? `${open.charAt(0).toUpperCase()}${open.slice(1)}.` : '';
  return `${first}.${second ? ` ${second}` : ''}`;
}

/** The question itself, so a reply to it by email is known by it (theOrganisationTheyChose). */
export const WHICH_ORGANISATION = 'Which one is this message for?';

export function whichOrganisationAsText(orgs: AnOrganisationTheyAreIn[]): string {
  const n = orgs.length;
  return [`You are in ${howMany[n] ?? n} organisations on Groundwork. ${WHICH_ORGANISATION} Reply with its name or its number.`, ...orgs.map((o, i) => `${i + 1}. ${anOrganisationSaid(o, orgs)}`)].join('\n');
}

export function pickedOrganisation<T extends { id: string; name: string }>(text: string, orgs: T[]): T | null {
  const n = /^\s*\d{1,2}\s*$/.test(text ?? '') ? Number(text.trim()) : NaN;
  if (Number.isInteger(n) && n >= 1 && n <= orgs.length) return orgs[n - 1];
  /* Or one of the names on the list, as they wrote it ("Tumaini.", channels week 1, run 3): the answer was read only as a number, so a name was asked again, the repeat was held back as a duplicate, and she heard nothing. */
  const said = String(text ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (said.length < 3 || said.split(' ').length > 6) return null;
  const fits = orgs.filter((o) => {
    const name = o.name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    return name.includes(said) || said.includes(name.split(' ')[0]);
  });
  return fits.length === 1 ? fits[0] : null;
}

/**
 * THE MESSAGE NAMES ANOTHER OF THEIR ORGANISATIONS (channels week 1, run 4). Zawadi, on Kijani's and Tumaini's lists, chose Tumaini on Tuesday;
 * on Thursday "Kijani spend this week is KES 212,400" went to Tumaini. An organisation is a name on a list they were shown, so this is a fixed
 * rule (where a message goes): the message names exactly one of their other organisations by its first word, and not the one chosen.
 * With nothing chosen (`chosenId` null), it is the one organisation the message names. Email reads it the same way (channels month, run 6,
 * R6-26: Zawadi's mail about Tumaini went to Kijani).
 */
export function anotherOrganisationNamed<T extends { id: string; name: string }>(text: string, orgs: T[], chosenId: string | null): T | null {
  const words = new Set(String(text ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean));
  const first = (o: { name: string }) => o.name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/)[0] ?? '';
  const chosen = orgs.find((o) => o.id === chosenId);
  if (chosen && words.has(first(chosen))) return null;
  const named = orgs.filter((o) => o.id !== chosenId && first(o).length >= 3 && words.has(first(o)));
  return named.length === 1 ? named[0] : null;
}

/* ---------------- switching between a check-in and Ask Groundwork (survey items 2 and 12) ---------------- */

/** "ask" or "Ask Groundwork": the next messages go to Ask, until "back". "Ask <the organisation>" is read by `isAnAskWord`. */
export const AN_ASK_WORD = /^\s*(ask|ask\s+groundwork)\s*[.!]?\s*$/i;
/** "ask", "Ask Groundwork" or the organisation's own Ask name ("Ask Coamana"). */
export const isAnAskWord = (text: string, ask: string): boolean =>
  AN_ASK_WORD.test(text) || text.trim().replace(/[.!]$/, '').replace(/\s+/g, ' ').toLowerCase() === ask.toLowerCase();
/** "back": from Ask Groundwork to the check-in. */
export const A_BACK_WORD = /^\s*(back|go\s+back|back\s+to\s+(my\s+)?check-?in)\s*[.!]?\s*$/i;
/**
 * SOMEBODY WHO IS IN ASK AND WRITES AS IF TO THEIR CHECK-IN (B-143). After she approved a request on WhatsApp, Wairimu's thread stayed in
 * Ask, her reminders said "you can answer here now", and "Hi", "I want to do my check-in" and "START" were each answered "I cannot answer
 * that one yet". Those words are a return to the check-in, as "back" is. A question ("when is my next check-in?") stays with Ask. Read only
 * through isAGreetingOrARequestToStart, below, so a long message is the model's to read (D-088).
 */
const A_WISH_TO_CARRY_ON_THE_CHECK_IN = /^\s*(?:(?:hi|hello|hey)[\s,!.]*|(?:start|begin|continue|resume)\s*[.!]?\s*|(?!(?:when|what|how|who|why|is|are|can|could|do|does|where)\b)[^?]*\b(?:do|start|begin|continue|resume|finish|answer)\b[^?]*\bcheck-?in[^?]*)$/i;
/**
 * WORDS THAT ONLY ASK TO BEGIN ARE NOT THE FIRST ANSWER (B-108). "Hi, I want to do my check-in" was handed to the check-in as what the person said,
 * and the reply quoted it back ("You mentioned last time that you wanted to do your check-in"), after the opener had already asked its question, so the
 * message carried two openers (B-101). A greeting alone, or a short message that only asks to start, opens the check-in and is not put in it. A long
 * message that happens to mention a check-in is an answer, or whatever the one reading says it is: Tomas's "That was meant for me only, not for the
 * check-in. Please keep it as my own private note" was taken as a wish to go back to the check-in, by its "check-in. Please" (20-day run, D-088),
 * and Wanjiru's "Nudge Tomas about the Friday finance check-in please" was told there was nothing to go back to (D-178). Only a wish to do,
 * start, carry on or finish a check-in is one; "check-in" followed by "please" or "now" is no longer read as one.
 */
export const isAGreetingOrARequestToStart = (text: string): boolean =>
  A_GREETING_ALONE.test(text) || ((text ?? '').trim().length <= 60 && A_WISH_TO_CARRY_ON_THE_CHECK_IN.test(text));
/** "switch": the list of check-ins again, or, on Groundwork's number, the list of organisations. */
export const A_SWITCH_WORD = /^\s*switch\s*[.!]?\s*$/i;
export const A_YES = /^\s*(?:(?:yes|yeah|yep|ok|okay|sure)(?:\s+(?:please|thanks|thank\s+you|do))?|y|please\s+do|go\s+ahead|yes,?\s+please)\s*[.!]?\s*$/i;
export const A_NO = /^\s*(no|nope|n|no thanks|keep it|keep it in the check-?in)\s*[.!]?\s*$/i;

/* Somebody from outside the organisation (a guest, an aide, a partner) is offered only what they may ask about: their own check-ins (Ebele's aide, 25 January 2027, was offered "anything about the company"). */
export const NOW_ASKING = (ask: string = askName(null), fromOutside = false) => fromOutside
  ? `You are now talking to ${ask}. Ask me about your own check-ins and what you have sent. Write "back" to return to your check-in.`
  : `You are now talking to ${ask}. Ask me anything about the company, your work or your check-ins. Write "back" to return to your check-in.`;
export const ASKING_NEEDS_A_ROSTER_ENTRY = (ask: string = askName(null)) => `${ask.charAt(0).toUpperCase()}${ask.slice(1)} needs your number on your organisation's roster. Ask your admin to add it, then write "ask" again.`;
export const ONLY_ONE_OPEN = (label: string, ask: string = askName(null)) => `You have one check-in open, "${label}". Carry on here, or write "ask" to talk to ${ask}.`;
export const NONE_OPEN = (ask: string = askName(null)) => `${NOT_IN_A_RUNNING_CHECK_IN}. Write "ask" to talk to ${ask}.`;
export const BACK_IN = (c: { label: string; sessionNumber: number; theirFirst?: boolean }) => `You are back in ${theSessionOf(c)}. Carry on where you left off.`;
export const BACK_TO_NOTHING = (ask: string = askName(null)) => `${NOT_IN_A_RUNNING_CHECK_IN}, so there is nothing to go back to. ${ask.charAt(0).toUpperCase()}${ask.slice(1)} is still here.`;

/** The thread remembers Ask Groundwork as "ask:" and the check-in to go back to, when there was one. */
export const ASKING = 'ask:';
export function isAsking(checkInId: string | null | undefined): boolean {
  return !!checkInId && checkInId.startsWith(ASKING);
}
export function wasIn(checkInId: string | null | undefined): string | null {
  return isAsking(checkInId) ? checkInId!.slice(ASKING.length) || null : null;
}

/** A check-in named by the person: its number in the list, or its name. */
export function namedCheckIn(text: string, open: AnOpenCheckIn[]): AnOpenCheckIn | null {
  const t = (text ?? '').trim().toLowerCase().replace(/[.!]$/, '');
  if (!t) return null;
  const byNumber = /^\d{1,2}$/.test(t) ? open[Number(t) - 1] : undefined;
  if (byNumber) return byNumber;
  return open.find((c) => c.label.trim().toLowerCase() === t) ?? null;
}

/* ---------------- a request said during a check-in (decision 82, item 2) ---------------- */

export type ARequest = 'leave' | 'spending' | 'hours';

const ASKS = /\b(i\s+(want|need|would\s+like|'d\s+like|wish)|i'd\s+like|can\s+i|could\s+i|may\s+i|please|request|apply\s+for|book)\b/i;
const LEAVE = /\b(leave|day\s+off|days\s+off|time\s+off|holiday|vacation|annual\s+leave|sick\s+leave)\b/i;
const A_DAY = /\b(\d{1,2}(st|nd|rd|th)?\s+(of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next\s+week|\d{4}-\d{2}-\d{2})\b/i;
const LOG_HOURS = /^\s*(please\s+)?(log|record|put\s+down|add)\s+(\d+(?:[.,]\d+)?|an?|half\s+an)\s*(hours?|hrs?|h)\b/i;
const SPEND = /\b(i\s+(need|want|would\s+like|have)\s+to\s+spend|i'd\s+like\s+to\s+spend|(can|may|could)\s+(i|we)\s+spend|request\s+to\s+spend|approve\s+(spending|a\s+spend))\b/i;
const A_SUM = /\d/;
/*
 * SPENDING ASKED FOR WITHOUT THE WORD "SPEND" (the coordinator, 5 October): "I need 15,000 shillings
 * approved for fuel for the van this week." got no offer. A sum of money (a currency, or "k", "thousand",
 * "million") asked for in the person's own words. Telling ("I spent 12,000 on fuel") still is not one.
 */
const MONEY = String.raw`(?:(?:KES|KSh|Ksh|NGN|N|₦|\$|USD|GHS|£|GBP|€|EUR|ZAR|R)\s?${A_NUMBER}(?:\.\d+)?\s*(?:k|m|thousand|million)?|${A_NUMBER}(?:\.\d+)?\s*(?:k|m|thousand|million)?\s*(?:shillings?|bob|naira|dollars?|pounds?|euros?|cedis?|rand|KES|KSh|NGN|USD|GHS)|${A_NUMBER}(?:\.\d+)?\s*(?:k|thousand|million)\b)`;
const SPENDING_ASKED = [
  new RegExp(String.raw`\bi\s+need\s+(?:about\s+|around\s+)?${MONEY}[^.?!]*\b(?:approved|for)\b`, 'i'),
  new RegExp(String.raw`\b(?:can|could|may)\s+(?:i|we)\s+(?:get|have)\s+(?:about\s+|around\s+)?${MONEY}\s+(?:for|to)\b`, 'i'),
  new RegExp(String.raw`\bplease\s+approve\b[^.?!]*${MONEY}`, 'i'),
  new RegExp(String.raw`\brequesting\s+(?:about\s+|around\s+)?${MONEY}`, 'i'),
  new RegExp(String.raw`\bcan\s+you\s+approve\b[^.?!]*${MONEY}`, 'i'),
];

/**
 * WHETHER A MESSAGE IS PLAINLY A LEAVE, HOURS OR SPENDING REQUEST, rather than an answer. Narrow on
 * purpose: "I was on leave on Monday" or "I spent 12,000 on fuel" are things a person tells their
 * check-in, and stay there. Only a request in the person's own words is asked about, and the person's
 * answer decides; nothing is guessed.
 */
export function looksLikeARequest(text: string): ARequest | null {
  const t = (text ?? '').trim();
  if (!t) return null;
  if (LOG_HOURS.test(t)) return 'hours';
  if (SPEND.test(t) && A_SUM.test(t)) return 'spending';
  if (SPENDING_ASKED.some((rx) => rx.test(t))) return 'spending';
  if (LEAVE.test(t) && ASKS.test(t) && A_DAY.test(t)) return 'leave';
  return null;
}

/** The one question, in Hafsah's words (decision 82, item 2). */
export function shallITreatThisAs(kind: ARequest): string {
  return kind === 'leave' ? 'Shall I treat this as a leave request?' : kind === 'spending' ? 'Shall I treat this as a spending request?' : 'Shall I treat this as hours?';
}
