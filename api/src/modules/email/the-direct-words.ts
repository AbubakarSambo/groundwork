/**
 * THE WORDS OF AN EMAIL WITH THE DIRECT MORNING ON (a-direct-email.ts). What happened, with names, numbers, customers and days, and the
 * link. No paragraph about Groundwork, no note about who sees what, no "shared picture", no count of things settled, and nothing that
 * hedges. Only ever used where the switch is on: with it off, each sender writes what it always wrote.
 */
import { isAMadeUpWorkspaceName } from '../assistant/ask-name';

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
