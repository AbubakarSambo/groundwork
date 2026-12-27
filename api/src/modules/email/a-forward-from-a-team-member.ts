import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { NOT_IN_A_RUNNING_CHECK_IN } from '../grounds/the-session-for-a-day';
import { PLAIN_WORDS } from '../conversation/plain-words';
import * as crypto from 'crypto';
import { whoSentIt, readableBody } from './a-message-sent-to-us';
import { theNewWordsOnly } from './the-new-words-only';
import { whichOrganisationAmongThese } from './the-assistants-address';
import type { InboundAttachmentMeta } from './inbound-mail-client';
import { theVoiceNoteInTheMail } from '../voice/the-transcriber';
import { WHICH_ORGANISATION, whichOrganisationAsText, pickedOrganisation } from '../public-api/a-whatsapp-message-is-routed';
import { whoHasItSaid } from '../assistant/what-somebody-in-no-check-in-sends';

/**
 * MAIL A TEAM MEMBER SENDS TO THEIR ORGANISATION'S ASSISTANT, as opposed to mail sent to the
 * company (a-message-sent-to-us.ts, which is never evidence and is left exactly as it was).
 *
 * This file only reads one webhook body and says things back in words. It decides nothing about
 * who the sender is or where the content goes; the service next to the check-in does that.
 */

export interface AForward {
  providerId: string | null;
  fromAddress: string;
  fromName: string | null;
  /** The assistant address it was sent to, and the organisation slug that address means. */
  toAddress: string;
  /** Null when it was written to Groundwork itself (theAssistantItself), not to one organisation's assistant. */
  organisationSlug: string | null;
  subject: string | null;
  body: string | null;
  /** The body as it was sent, before their message was read out of it: what tells the same mail sent twice. */
  asSent?: string | null;
  /** True where the message says it is automatic: a bounce, an out-of-office, a list. Never answered. */
  automatic: boolean;
  receivedAt: Date;
  attachments: InboundAttachmentMeta[];
  /** Every attachment the message carried, up to a larger limit. A senior person's material takes all of these; a check-in takes the first ten. */
  allAttachments: InboundAttachmentMeta[];
  /** How many more were attached than even that, so it is said and never quietly cut. */
  beyondTheLimit: number;
}

const MOST_ATTACHMENTS = 10;
const MOST_FOR_A_SENIOR_PERSON = 40;

function theAddressesIn(d: any): string[] {
  const out: string[] = [];
  for (const field of [d?.to, d?.cc]) {
    for (const one of Array.isArray(field) ? field : field ? [field] : []) if (typeof one === 'string') out.push(whoSentIt(one).address);
  }
  return out;
}

function sayingItIsAutomatic(d: any, from: string): boolean {
  const h = d?.headers ?? {};
  const get = (k: string) => String((Array.isArray(h) ? h.find((x: any) => String(x?.name).toLowerCase() === k)?.value : h[k] ?? h[k.replace(/(^|-)(\w)/g, (_m: string, a: string, b: string) => a + b.toUpperCase())]) ?? '');
  if (/^(?!no$)\S+/i.test(get('auto-submitted')) || /bulk|list|junk/i.test(get('precedence'))) return true;
  return /^(?:no-?reply|do-?not-?reply|mailer-daemon|postmaster)@/i.test(from);
}

/** Reads one `email.received` body. Null when nothing in it is sent to an assistant's address, or it has no sender. */
export function whatAForwardIs(event: any, env: Record<string, string | undefined> = process.env): AForward | null {
  const d = event?.data ?? {};
  const { address, name } = whoSentIt(d.from);
  if (!address.includes('@')) return null;
  const to = whichOrganisationAmongThese(theAddressesIn(d), env);
  if (!to) return null;
  const when = d.created_at ?? event?.created_at;
  const receivedAt = when ? new Date(when) : new Date();
  const everyAttachment: any[] = Array.isArray(d.attachments) ? d.attachments : [];
  const meta = (a: any, i: number): InboundAttachmentMeta => ({
    id: typeof a?.id === 'string' ? a.id : null,
    fileName: String(a?.filename ?? a?.file_name ?? `attachment-${i + 1}`).replace(/[\\/\0]/g, '_').slice(0, 200),
    mimeType: String(a?.content_type ?? a?.contentType ?? 'application/octet-stream'),
    size: typeof a?.size === 'number' ? a.size : null,
    contentBase64: typeof a?.content === 'string' ? a.content : null,
  });
  const allAttachments = everyAttachment.slice(0, MOST_FOR_A_SENIOR_PERSON).map(meta);
  const attachments = allAttachments.slice(0, MOST_ATTACHMENTS);
  return {
    providerId: typeof d.email_id === 'string' ? d.email_id : null,
    fromAddress: address,
    fromName: name,
    toAddress: to.address,
    organisationSlug: to.slug,
    subject: typeof d.subject === 'string' ? d.subject.slice(0, 500) : null,
    body: readableBody(d.text, d.html),
    automatic: sayingItIsAutomatic(d, address),
    receivedAt: Number.isNaN(receivedAt.getTime()) ? new Date() : receivedAt,
    attachments,
    allAttachments,
    beyondTheLimit: Math.max(0, everyAttachment.length - MOST_FOR_A_SENIOR_PERSON),
  };
}

/**
 * ONE HASH FOR "THE SAME THING SENT TWICE", whatever id the provider gave it: who sent it, what it
 * says and what was attached. A person who forwards the same report twice has sent it once.
 */
export function theHashOfAForward(parts: { fromAddress: string; subject: string | null; body: string | null; fileHashes: string[] }): string {
  const h = crypto.createHash('sha256');
  h.update(parts.fromAddress.toLowerCase()).update('\0').update((parts.subject ?? '').trim()).update('\0').update((parts.body ?? '').replace(/\s+/g, ' ').trim()).update('\0').update([...parts.fileHashes].sort().join(','));
  return h.digest('hex');
}

export function theHashOfBytes(bytes: Buffer): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

/** The text a forwarded message is kept as when it becomes a document on a check-in: what it was, who sent it, and the words. Context, never somebody's account. */
export function theMessageAsAFile(f: Pick<AForward, 'fromAddress' | 'fromName' | 'subject' | 'body' | 'receivedAt'>): { fileName: string; text: string } {
  /* The organisation's own day (whenItWas), as every other date a person reads: it was the day in UTC (retest 6, D-12-R6-02). */
  const day = whenItWas(f.receivedAt, 'full');
  return {
    fileName: `Email forwarded on ${day}.txt`,
    text: [`Subject: ${f.subject ?? '(no subject)'}`, `Sent by: ${f.fromName ?? f.fromAddress}`, `Date: ${day}`, '', f.body ?? ''].join('\n'),
  };
}

/*
 * ONE EMAIL IS ONE THING ON RECORD (the 21 December demo run, F5.E2 and F5.E3). Tunde forwarded the ministry's letter under the subject
 * "Request for documents on the boiler parts IDEC". The forward's own words were kept as a document of their own and read alone, so they
 * read as a second request "though the attached letter was not included", a boiler parts item with no letter went on the record, and the
 * letter itself was read without the subject that named it differently. The words of an email that carries files are read with those files,
 * as a caption is on WhatsApp: the person's new words for a reply, the whole forwarded message for a forward. Only a forward with nothing
 * attached is kept as a document of its own, because then its words are the material.
 */
export function oneEmailIsOneThing(f: Pick<AForward, 'fromAddress' | 'fromName' | 'subject' | 'body' | 'receivedAt'>, files: number): { wordsWithIt: string | undefined; asAFile: { fileName: string; text: string } | null } {
  const forwarded = /^\s*fwd?:/i.test(f.subject ?? '');
  if (!forwarded) return { wordsWithIt: theNewWordsOnly(f.body ?? '') || undefined, asAFile: null };
  if (!f.body?.trim()) return { wordsWithIt: undefined, asAFile: null };
  const message = theMessageAsAFile(f);
  return files ? { wordsWithIt: message.text, asAFile: null } : { wordsWithIt: undefined, asAFile: message };
}

export const theSubjectOfOurReply = (subject: string | null): string => {
  const s = (subject ?? '').trim();
  if (!s) return 'Thank you for your message';
  return /^re:/i.test(s) ? s : `Re: ${s}`;
};

/* ---- What a person reads. Plain, full sentences; no colons joining pieces; no labels on anybody. ---- */

export function aFirstName(name: string | null | undefined): string {
  const first = (name ?? '').trim().split(/\s+/)[0] ?? '';
  return first && !first.includes('@') ? first : '';
}

const hello = (first: string) => (first ? `Hello ${first},` : 'Hello,');
/* The one line every reply by email ends with: how to carry on. Nothing else is explained (R13-14). */
const JUST_REPLY = 'You can just reply to this email.';
const inWords = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? '' : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** What was heard in the voice notes in the mail: the ones that could not be read, and the phrases the transcriber was unsure of. Said once, in plain words. */
export interface WhatWasHeard { couldNotHear: string[]; unsure: string[] }
export const NOTHING_TO_SAY_ABOUT_VOICE: WhatWasHeard = { couldNotHear: [], unsure: [] };

export function whatWeSayWhenItWasKept(first: string, checkIn: string, files: string[], couldNotOpen: string[], readBack: string | null, voice: WhatWasHeard = NOTHING_TO_SAY_ABOUT_VOICE): string {
  const lines = [hello(first), ''];
  lines.push(`Thank you. I have read what you sent and added it to your check-in "${checkIn}".${files.length ? ` That includes ${aList(files)}.` : ''}`);
  if (couldNotOpen.length) lines.push(`I could not open ${aList(couldNotOpen)}. Please send ${couldNotOpen.length === 1 ? 'it' : 'them'} again as a PDF, a Word file or plain text.`);
  for (const f of voice.couldNotHear) lines.push(theVoiceNoteInTheMail(f));
  for (const u of voice.unsure) lines.push(u);
  if (readBack) lines.push('', readBack);
  lines.push('', JUST_REPLY);
  return lines.join('\n');
}

/** Their reply was an answer in the check-in, as a WhatsApp message is: the check-in's own reply, and how to carry on. */
export function whatWeSayToTheirAnswer(first: string, reply: string): string {
  return [hello(first), '', reply.trim(), '', JUST_REPLY].join('\n');
}

/** Several check-ins are open, so nothing is added until the person says which. What they sent is kept. */
export function whatWeSayWhenWeNeedToKnowWhich(first: string, labels: string[]): string {
  return [
    hello(first), '',
    'Thank you. You have more than one check-in open, and I do not want to guess which one this belongs to. Which is it for?', '',
    ...labels.map((l, i) => `${i + 1}. ${l}`), '',
    'Reply to this email with the number or the name. I have kept what you sent, and I will add it to that check-in as soon as you tell me.',
  ].join('\n');
}

/**
 * WHICH ONE THEY MEANT, from the first thing they wrote back (quoted text and the earlier thread are not read): its number in the list we sent,
 * or exactly one check-in's name. Anything else is not an answer, and nothing is guessed.
 */
export function whichOneDidTheySay<T extends { label: string }>(reply: string | null, open: T[]): T | null {
  const firstLine = (reply ?? '').split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('>') && !/^on .{3,80} wrote:?$/i.test(l)) ?? '';
  if (!firstLine) return null;
  const n = /^\d{1,2}\.?$/.test(firstLine) ? Number(firstLine.replace('.', '')) : NaN;
  if (Number.isInteger(n) && n >= 1 && n <= open.length) return open[n - 1];
  const named = open.filter((c) => firstLine.toLowerCase().includes(c.label.toLowerCase()));
  return named.length === 1 ? named[0] : null;
}

/**
 * WHICH ORGANISATION, ASKED BY EMAIL AS ON WHATSAPP (channels month, run 6, R6-26). Mail written to Groundwork itself by somebody two
 * organisations know, that names neither, is not guessed into one. The question is WhatsApp's own (whichOrganisationAsText), and what they sent
 * is written under it, so their reply carries it back and it goes where they say.
 */
export const WHAT_YOU_SENT_GOES_THERE = 'This is what you sent. It will go there as soon as you tell me.';

export function whatWeSayWhenWeNeedToKnowWhichOrganisation(first: string, orgs: { id: string; name: string }[], words: string | null, hadFiles: boolean): string {
  return [
    hello(first), '',
    whichOrganisationAsText(orgs),
    ...(hadFiles ? ['', 'Please attach your files again to your reply, because a reply does not carry them.'] : []),
    ...(words?.trim() ? ['', WHAT_YOU_SENT_GOES_THERE, '', words.trim()] : []),
  ].join('\n');
}

/**
 * THEIR ANSWER TO "WHICH ONE IS THIS FOR?": a reply to that question whose own first words name one organisation or give its number. Returns
 * that organisation and what they had sent, read back out of the question they replied to. Anything else is not an answer.
 */
export function theOrganisationTheyChose<T extends { id: string; name: string }>(newWords: string, repliedTo: string, orgs: T[]): { org: T; words: string | null } | null {
  if (!repliedTo.includes(WHICH_ORGANISATION)) return null;
  const firstLine = newWords.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? '';
  const org = pickedOrganisation(firstLine.replace(/[.!]+$/, ''), orgs);
  if (!org) return null;
  const at = repliedTo.indexOf(WHAT_YOU_SENT_GOES_THERE);
  const words = at >= 0 ? repliedTo.slice(at + WHAT_YOU_SENT_GOES_THERE.length).split(/\r?\n(?:On .{5,200}wrote:)/i)[0].trim() || null : null;
  return { org, words };
}

/**
 * WHAT THE MODEL IS TOLD WHEN IT WRITES THE PASS-ON REPLY (channels month, run 11, R11-21). The reply was one fixed sentence, "Thank you.
 * You are not in a check-in that is running, so I have passed this to Amani Otieno.", whatever Juma, Faith or Halima had sent. Who it goes
 * to is still the fixed rule (whoAnUpdateGoesTo); the words they read are written by a model call already being made for the message (the
 * one reading, or the reading of an email for the lead), from what they said and in their language. One instruction for both, and it carries
 * the product's one plain-wording instruction (run 12, R12-1: "your update on the Bamburi meter routes-three completed and two waiting for
 * keys" joined two pieces with a dash, because the writer was never given PLAIN_WORDS).
 */
export function howToSayItWasPassedOn(to: string, sentBefore: string | null = null): string {
  return [
    `No check-in of theirs is running, so if this message is not a question for you or something for you to do, it is passed on to ${to}.`,
    'For passed_on, write what they read when it is: one or two short, plain sentences to them as "you", in the language of their message.',
    `Thank them, say back in a few words what they sent, and say that you have passed it to ${to}, with the name exactly as written.`,
    ...(sentBefore ? [`Where it is the same thing as something they sent before, listed below, say that you have told ${to} it has happened again, and how many times.`] : []),
    'Ask nothing, promise nothing, and add nothing that is not in what they sent.',
    ...(sentBefore ? [`What they sent before that no check-in held, newest first:\n${sentBefore}`] : []),
    `\n\nWrite passed_on as everything a person reads is written here:\n${PLAIN_WORDS}`,
  ].join(' ');
}

/**
 * THE ONE LINE FOR WHAT IS PASSED ON (channels month, run 9, R9-18). `written` is the model's own reply for this message (R11-21), and the
 * plain sentence below is said only when the model wrote none. Somebody in no check-in that is running read the same thing five ways,
 * "Thanks for letting us know!", "Thanks for sending this over", "I have forwarded your note", because a model wrote it each time on one road
 * and the mail door wrote its own on another. Now every road says this, by WhatsApp, by email and in Ask. `to` is who has it, by name.
 * `alsoSaid` is anything else the reply has to say, such as the promise they made being written down, or the answer to their question.
 */
export function whatWeSayWhenItIsPassedOn(to: string, alsoSaid: string | null = null, written: string | null = null): string {
  return [written?.trim() || `Thank you. ${NOT_IN_A_RUNNING_CHECK_IN}, so I have passed this to ${to}.`, alsoSaid?.trim() || null].filter(Boolean).join(' ');
}

/**
 * THE SAME THING SENT AGAIN (channels month, run 9, R9-14). Joseph sent the same email, with the same file, twice in two minutes, read the same
 * reply twice, and Amani was told twice. A repeat is recognised by what it says and carries (theHashOfAForward): it is not passed on again, and
 * they are told so in one line. `when` is when the first one came, as a person says it ("earlier today", "on Monday 25 January"). `what` is
 * what was not done twice: passed on, or added to their check-in (run 11, R11-20).
 */
export function whatWeSayWhenItCameBefore(when: string, what: 'passed it on' | 'added it' = 'passed it on'): string {
  return `I already have this one. You sent me the same thing ${when}, so I have not ${what} again.`;
}

/** When the first copy came, said as a person says it: "earlier today", or the day. */
export function whenItCameSaid(first: Date, now: Date, zone: string): string {
  const day = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: zone });
  return day(first) === day(now) ? 'earlier today' : `on ${day(first)}`;
}

/**
 * MATERIAL ABOUT THE PAST, KEPT AS THE ORGANISATION'S HISTORY (Halden round 3, group 9). `kept` is what the sender reads about what was kept
 * (memory/the-organisations-history.ts, KEPT_AS_HISTORY); `left` names the files that were not about the past, which are kept as before.
 */
export function whatWeSayWhenThePastWasKept(first: string, kept: string, left: string[], written: string | null = null): string {
  const rest = left.length ? written?.trim() || whatIsSaidOfTheRest(left) : '';
  return [hello(first), '', kept.trim(), ...(rest ? ['', rest] : [])].join('\n');
}

/**
 * The files that were not about the past, said plainly. The model writes this from where they stand (said-with-no-check-in-running.ts, R12-17),
 * and the plain line is `written`'s fallback when that call fails.
 */
export function whatIsSaidOfTheRest(left: string[]): string {
  const one = left.length === 1;
  return `${inWords(left)} ${one ? 'is' : 'are'} not about the past. ${NOT_IN_A_RUNNING_CHECK_IN}, so I have not added ${one ? 'it' : 'them'} to one. I have kept ${one ? 'it' : 'them'}.`;
}

/** What the assistant says by email, greeted by name as every email from it is ("Hello Joseph,"). */
export function greeted(first: string, said: string): string {
  return [hello(first), '', said.trim()].join('\n');
}

/** Somebody who has left writes again (channels month, run 9, R9-8): greeted as everybody is, then told what was done and how to come back. */
export const whatWeSayToSomebodyWhoLeft = greeted;

/**
 * AN EMAIL THAT SAYS IT ATTACHES SOMETHING, WITH NOTHING ATTACHED (Halden x-w01-off-05, XS5). Ebele's "Attached is Group's 2026 objectives
 * letter" came with no file and was answered "Which check-in do you mean?". The one reading says what the email says is attached; this says
 * plainly that it did not come, and asks for it. Nothing about the missing file is described, because nothing of it was read.
 */
export function whatWeSayWhenAFileIsMissing(first: string, missing: string): string {
  const what = missing.replace(/\s+/g, ' ').replace(/[.!?]+$/, '').trim() || 'the file';
  return [hello(first), '', `Your email says ${what} is attached, but no file came with it, so I have not read anything. Please attach it to a reply to this email.`].join('\n');
}

/**
 * MAIL FROM AN ADDRESS NOBODY ADDED (Hafsah, 30 November 2026, decision 2 of fix-plan-round-2; 1 December 2026, D1 of fix-plan-round-3). Tunde's
 * email with the levy came from a Halden Cement address nobody had added, and Sokoware's licence renewal from a company nobody here writes from.
 * Both were refused and thrown away. Every such mail is kept, read as from "someone at Sokoware", and the lead of the check-in it fits is told it
 * came in. The sender is thanked; nothing from the record is said to them.
 */
export function whatWeSayToSomeoneNobodyAdded(organisationName: string | null, first: string | null = null, answer: string | null = null, readBy: string[] = [], theNameTheyGave: string | null = null, written: string | null = null): string {
  /* Who it went to (channels week 1, run 4: Halima and an auditor were told only "I have passed it on"). `readBy` holds the names the caller
     may say to this writer: a colleague reads them, and the one line every road says (R9-18; run 11, R11-2: Faith, writing from an address
     nobody had added, still read the old "Your message has reached Tumaini Water Services"). Somebody outside is told nothing from the record
     (30 November 2026), not even that there are check-ins, so `readBy` is empty for them, and they read only that it reached the person it is for. */
  const greeting = first ? hello(first) : theNameTheyGave ? hello(theNameTheyGave) : 'Hello,';
  if (!readBy.length) return [greeting, '', `Thank you for writing. Your message has reached ${organisationName || 'the team'}, and I have passed it on to the person it is for.`, ...(answer ? ['', answer] : [])].join('\n');
  const to = whoHasItSaid(readBy.map((name) => ({ name })), organisationName);
  /* Greeted by the name they signed with when nobody added them (channels week 1, run 5: "this is Faith from customer care" read "Hello,"). */
  return [greeting, '', whatWeSayWhenItIsPassedOn(to, answer, written)].join('\n');
}

/**
 * What the lead reads: who wrote, from which address, what in it matters to them, and where it is kept. `writtenBy` is "someone at Sokoware",
 * or null for a public mail address. With no check-in it fits (`checkIn` null), the people who run the organisation read its words here, since
 * there is nowhere else to keep them.
 *
 * WHAT MATTERS, NEVER ITS SUBJECT LINE (Msingi round 2, M5). Baraka was told only "It is about StockPro licence SP-MSF-0412: renewal confirmed",
 * and never the KES 1,180,000, the 20 November notice date or the KES 155,000 extension. `means` is now the model's one or two sentences about
 * what the email and its files mean for the reader, read whole (conversation/a-files-own-reply.ts). `onTheBoard` is the latest useful day of the
 * risk the risk writer kept from it, said as the board says it (board/the-risk-writer.ts), and only when that risk was written.
 */
export function whatTheLeadIsToldAboutMailFromOutside(a: { first: string; writtenBy: string | null; address: string; means: string | null; onTheBoard?: string | null; files: string[]; keptForTheLeads?: string[]; checkIn: string | null; words?: string | null; onTheRoster?: boolean; onWhatsApp?: boolean; aColleague?: boolean; theFirstTheyHear?: boolean }): string {
  const from = a.writtenBy ? `${a.writtenBy}, from ${a.address}` : a.address;
  const lines = [
    hello(a.first), '',
    /* Somebody on the list who is in no check-in that is running takes this road too (channels week 1, run 3), and is named as who they are. */
    a.onTheRoster
      ? `${a.onWhatsApp ? 'A WhatsApp message' : 'An email'} came in from ${from}. They are on your list of people but in no check-in that is running, so I am passing it to you.`
      : a.writtenBy && !/^someone /i.test(a.writtenBy)
        ? `An email came in from ${from}. Nobody has added that address to Groundwork, so the name is the one they signed with.`
        : `An email came in from ${from}. Nobody has added that address to Groundwork, so I do not know who wrote it.`,
  ];
  /* Said once, the first time this lead or admin is passed an update from somebody in no check-in (Hafsah, 11 December 2026). */
  if (a.onTheRoster && !a.checkIn && a.theFirstTheyHear) lines.push(WHERE_UPDATES_FROM_NO_CHECK_IN_GO);
  const means = String(a.means ?? '').replace(/\s+/g, ' ').trim();
  if (means) lines.push(means);
  else if (a.checkIn) lines.push('I could not read it for you, so open it in your check-in to see what it says.');
  if (a.checkIn) {
    lines.push(`I have kept it${a.files.length ? `, with ${aList(a.files)},` : ''} with your check-in “${a.checkIn}”${a.writtenBy ? `, and I read it as from ${a.writtenBy}` : ''}.`);
    if (a.onTheBoard) lines.push(`I have put it on your board as something that needs you. ${a.onTheBoard}`);
  } else {
    /* Each thing said once (channels week 1, run 4: the file was said twice, and "which of your check-ins" after "in no check-in"). */
    const keptHere = a.keptForTheLeads ?? [];
    if (keptHere.length) lines.push(`I have kept ${aList(keptHere)}, which came with it, so you can ask me about ${keptHere.length === 1 ? 'it' : 'them'}.`);
    if (a.files.length) lines.push(`It came with ${aList(a.files)}, which I could not keep without a check-in, so ask for ${a.files.length === 1 ? 'it' : 'them'} again if you need ${a.files.length === 1 ? 'it' : 'them'}.`);
    if (a.words?.trim()) lines.push('', 'Here is what it says.', '', a.words.trim().slice(0, 6_000), '');
  }
  /* Offered only for somebody who reads as a colleague, never an auditor or a supplier (channels week 1, run 4). */
  if (a.aColleague !== false) lines.push(a.onTheRoster
    ? 'If they should be asked for their updates, tell me and I will set up a check-in for them.'
    : 'Tell me if this person works with you. I will add them, so their next email is theirs, and I will ask them for their updates in a check-in.');
  return lines.join('\n');
}

export const WHERE_UPDATES_FROM_NO_CHECK_IN_GO = 'Updates from people who are not in a check-in that is running come to you. If you add somebody to a check-in, their updates go there instead.';

/** The kind of the one row that records it was said, in the store of what was said back to each person (AssistantProposal), keyed by their address. */
export const TOLD_WHERE_UPDATES_GO_KIND = 'told_where_updates_from_no_check_in_go';

type SaidOnceStore = {
  assistantProposal: {
    findFirst: (a: any) => Promise<unknown>;
    create: (a: any) => Promise<unknown>;
  };
};

/**
 * WHETHER THIS IS THE FIRST TIME (Hafsah, 11 December 2026). True once for each lead or admin in an organisation, and recorded as it is said,
 * so it is never said again. Both roads that pass on an update from somebody in no check-in read it: Ask and WhatsApp, and email.
 */
export async function theFirstTheyHearOfIt(prisma: SaidOnceStore, organizationId: string, email: string): Promise<boolean> {
  const address = String(email ?? '').trim().toLowerCase();
  if (!address) return false;
  const said = await prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: address, kind: TOLD_WHERE_UPDATES_GO_KIND }, select: { id: true } });
  if (said) return false;
  await prisma.assistantProposal.create({ data: { organizationId, personExternalId: address, kind: TOLD_WHERE_UPDATES_GO_KIND, state: 'ACCEPTED', resolvedAt: new Date(), summary: WHERE_UPDATES_FROM_NO_CHECK_IN_GO, payload: {} } });
  return true;
}

function aList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * THE ONE FOLLOW-UP, WHEN THE CHECK OF A FILE FINISHED AFTER OUR FIRST EMAIL ABOUT IT AND FOUND SOMETHING (Msingi round 9, R9-9). Baraka was
 * told a Ledgerline invoice asks for KES 846,800 and never that it bills a depot Msingi does not have. `found` is each finding in the
 * product's own sentences, worked out from the figures.
 */
export function whatWeSayWhenTheCheckFinishedLater(first: string, about: string, found: string[]): string {
  return [hello(first), `I have now finished checking the figures in ${about}. My earlier email was sent before the check had finished, so it did not say this.`, ...found, 'You can reply to this email if any of this is not right.'].join('\n\n');
}
