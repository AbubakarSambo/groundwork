/**
 * THE WORDS OF AN EMAIL WITH THE DIRECT MORNING ON (a-direct-email.ts). What happened, with names, numbers, customers and days, and the
 * link. No paragraph about Groundwork, no note about who sees what, no "shared picture", no count of things settled, and nothing that
 * hedges. Only ever used where the switch is on: with it off, each sender writes what it always wrote.
 */
import { ABOUT_HOW_LONG } from '../../common/how-long-a-check-in-takes';
import { MAIL_BUTTON } from './the-kits-look-in-an-email';
import { isAMadeUpWorkspaceName } from '../assistant/ask-name';

const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const p = (s: string) => `<p>${esc(s)}</p>`;
const BUTTON = MAIL_BUTTON;
const button = (url: string, label: string) => `<p><a href="${url}" style="${BUTTON}">${esc(label)}</a></p>`;

/** The report is ready: the finding first, as the reader is served it, then the link. */
export function theReportReadyDirectly(
  label: string,
  reportUrl: string,
  insight: string[] | null | undefined,
  whoCheckedIn: string[] | null | undefined,
  sharedByAnAdminSentence: string | null | undefined,
  chat: { url: string; label: string } | null | undefined,
): string {
  const lines = insight?.length ? insight : whoCheckedIn?.length ? whoCheckedIn : [`Everybody on ${label} has checked in, and the report is ready.`];
  return lines.map(p).join('') +
    (sharedByAnAdminSentence ? p(sharedByAnAdminSentence) : '') +
    (chat ? button(chat.url, chat.label) + `<p><a href="${reportUrl}">Read the report</a></p>` : button(reportUrl, 'Read the report'));
}

/**
 * A check-in invitation: who asks, what it is, how long it takes, and the button. No note about who sees what they say (Hafsah's
 * standards of 2 November 2026: "no privacy notes in messages or screens"; channels month, run 12, R12-11). Who may read what is unchanged.
 */
export function theInvitationDirectly(a: { hello: string; from: string; label: string; organisation?: string | null; schedule?: string | null; forWhat?: string | null; joining: string; noteHtml: string; url: string; whatsApp: string; stopLine: string }): string {
  return p(a.hello) +
    /* The invitation page's own sentence (client InvitePage theInvitation), so the mail and the page say the same thing to every side: "what you
       are seeing ... from where you sit" was said to the side making an offer, which sets out terms, not a view (D-312A). */
    p(`${theInvitationSaid(a.from, a.label, a.organisation)}.`) +
    /* What it is for, in the words the lead was shown and promised the people in it would read (D-207, D-213). */
    (a.forWhat?.trim() ? p(a.forWhat.trim()) : '') +
    /* How often and for how long, where the check-in is known (D-104); its length is in that sentence, so it is said once. */
    (a.schedule ? p(a.schedule) : p(`It is a short check-in, ${ABOUT_HOW_LONG}.`)) +
    a.joining + a.noteHtml +
    /* A reply reaches the check-in (its reply-to is the organisation's assistant), so it is said: the button was the only way in anybody read
       (channels month, run 3: the brief counts a web sign-in for a core journey as a release blocker). */
    p(THE_REPLY_LINE) +
    `<p><a href="${a.url}" style="${BUTTON}">Start my check-in</a></p>` +
    a.whatsApp + a.stopLine;
}

/**
 * "Akinyi invited you to the Deal progress check-in at Kodi Labs", as the invitation page says it (client/src/pages/invite/InvitePage.tsx,
 * theInvitation). The organisation is named where it is known and is a real name, in the email's subject and first line as on WhatsApp
 * (recording 21, F1.6A: the email named the office only in its sender).
 */
export function theInvitationSaid(from: string, label: string, organisation?: string | null): string {
  const who = String(from ?? '').trim() || 'Someone';
  const name = String(label ?? '').trim().replace(/^the\s+/i, '');
  const the = /^\S+['’]s\s/.test(name) ? '' : 'the ';
  const at = organisation?.trim() && !isAMadeUpWorkspaceName(organisation) ? ` at ${organisation.trim()}` : '';
  return `${who} invited you to ${the}${name}${/\bcheck-?in$/i.test(name) ? '' : ' check-in'}${at}`;
}

/**
 * Said in every invitation: answering is a reply, with nothing to sign in to, and what a reply may carry (the 19 December demo run, issue 5: nobody was
 * told an attachment or a forwarded email works, and the officers' records were what the office needed first).
 */
export const THE_EMAIL_REPLY_LINE = 'You can answer by replying to this email, and you can attach a photo or a document, or forward an email or a letter to me.';
export const THE_REPLY_LINE = `${THE_EMAIL_REPLY_LINE} The button below works too.`;

/**
 * THE WELCOME TO SOMEBODY INVITED TO THE ORGANISATION, WITH NO CHECK-IN YET (the 19 December demo run, F1.6, F4.D2, F5.D3): who invited them,
 * by name, and what happens next. Comfort was told "Halden has added you to Groundwork" and to accept an invite, nothing on what she would
 * be asked or how to answer. The email and the WhatsApp welcome both say it in these words; each adds how to answer where it is read.
 */
export function theWelcomeHere(from: string | null | undefined, organisation: string, holds?: WhatTheyHold | null): string {
  return `${theInvitationHereSaid(from, organisation)}. ${whatTheyWillBeAskedAbout(holds)}`;
}

/** What somebody holds in an organisation that they will be asked about: the check-ins they run, and the lists they keep, by name. */
export interface WhatTheyHold { leads: string[]; keeps: string[] }

/**
 * WHAT THEY WILL BE ASKED ABOUT, SAID THE SAME ON EVERY CHANNEL (the 19 December demo run, F1.8, F4.D3, F5.D3). The stock keeper was told only
 * she would be asked "when there is something for you to answer", and the lead was welcomed on no channel but her lead emails. The welcome
 * names the check-ins they run and the lists they keep, read from the record when it is sent (whatTheyHoldHere); with neither, it says so.
 */
export function whatTheyWillBeAskedAbout(holds?: WhatTheyHold | null): string {
  const quoted = (xs: string[]) => inWords(xs.map((x) => `"${x}"`));
  const leads = holds?.leads?.length
    /* And asked for the records they already hold, as the people in it are in their first session (the 21 December demo run, F4.D4: Hajiya
       Fatima, who runs both check-ins, was never asked for hers). */
    ? `You run the ${quoted(holds.leads)} check-in${holds.leads.length === 1 ? '' : 's'}, so I will tell you what the people in ${holds.leads.length === 1 ? 'it' : 'them'} send, and ask you when something needs you. If you already have papers for ${holds.leads.length === 1 ? 'it' : 'them'}, such as letters, applications or lists, send them to me and I will keep each one with its check-in.`
    : '';
  const keeps = holds?.keeps?.length
    ? `You keep ${inWords(holds.keeps)}, so I will ask you about ${holds.keeps.length === 1 ? 'it' : 'them'} when something needs you, and you can tell me what changes at any time.`
    : '';
  return [leads, keeps].filter(Boolean).join(' ') || 'I will ask you about your work here when there is something for you to answer, and you can write to me about it at any time.';
}

const inWords = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? '' : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * "Patience has asked you to keep the stock list at Halden": the first words when somebody is given a list to keep. Given it with their invitation
 * (`invitedToo`), the one welcome says both: "Patience has invited you to Halden and asked you to keep the stock list there" (the 21 December demo
 * run, F4.D3: Comfort was sent a welcome and then the stock list's welcome, one after the other).
 */
export function theDutySaid(from: string | null | undefined, duty: string, organisation: string, o: { invitedToo?: boolean } = {}): string {
  const who = String(from ?? '').trim();
  if (o.invitedToo) return `${who ? `${who} has invited you` : 'You have been invited'} to ${organisation} and asked you to keep ${duty} there`;
  return `${who ? `${who} has asked you` : 'You have been asked'} to keep ${duty} at ${organisation}`;
}

/** "Patience has invited you to Halden", the welcome's first words and its subject line. */
export function theInvitationHereSaid(from: string | null | undefined, organisation: string): string {
  const who = String(from ?? '').trim();
  return `${who ? `${who} has invited you` : 'You have been invited'} to ${organisation}`;
}

/** The same, for WhatsApp: the invitation there is a welcome that says how to answer (theWelcome). */
export const THE_WHATSAPP_REPLY_LINE = 'You can answer here with a message, a photo, a voice note or a document, and you can forward me a letter or a message too.';

/** Somebody checked in: who, on which check-in, what they reported where the lead may read it, who is still to come, and the link. */
export function somebodyCheckedInDirectly(a: { name: string; label: string; reported: string[]; stillToCome: string | null; url: string }): string {
  return `<p><strong>${esc(a.name)}</strong> has checked in on <strong>${esc(a.label)}</strong>.</p>` +
    a.reported.map(p).join('') +
    p(a.stillToCome ?? 'Everyone has now checked in.') +
    button(a.url, 'Read the check-in');
}
