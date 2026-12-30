/**
 * THE FOUR INTRODUCTIONS, WORD FOR WORD FROM THE PLAN (Ebele, increment 5; plan sections 4.1, 4.2, 6.1 and 6.2).
 *
 * The three emails are in Hafsah's words of 30 December 2026; their first line is the headline (withAHeadline). The WhatsApp messages are the
 * customer's own scripts and they are kept exactly, including the colon in "whatever you have: emails" and the dash in the
 * team subject; the plain-words rule bends to them, as the brief says. Only three things change, and only where the script has a blank:
 * her first name, the address she can write to (one function owns it, email/the-assistants-address.ts), and the name of the office in
 * the two team notes ("the Abuja office"), which the admin gives when adding her. Paragraph breaks follow the plan's own paragraphs.
 *
 * Nothing is added to a script. What a team member is told about who sees what they send is said in the reply to their first message
 * (team-introductions.ts), not here.
 */

export interface AnIntroduction { subject: string | null; text: string }

const join = (...paragraphs: string[]) => paragraphs.join('\n\n');

/** 4.1. WhatsApp to the principal. */
export function whatsAppToThePrincipal(first: string, address: string): AnIntroduction {
  return {
    subject: null,
    text: join(
      `Hello ${first}, I’m your Groundwork assistant.`,
      'I understand you’re trying to bring together your office’s work, government engagements, outstanding commitments and reports, and that you need your year-end report and presentation prepared.',
      'You can start by forwarding me whatever you have: emails, documents, reports, spreadsheets or WhatsApp messages. You don’t need to organise anything. You can also just send me a voice note.',
      'I’ll start putting things together, let you know what I’m finding and follow up on gaps where I can.',
      'Are there other members of your team working on these things? Share their names and contacts and, with your permission, I’ll start collecting their documents and updates too.',
      'What would you like to send me first?',
    ),
  };
}

/** 4.2. Email to the principal. */
export function emailToThePrincipal(first: string): AnIntroduction {
  return {
    subject: 'I’m your assistant for the year-end report',
    text: join(
      `Hello ${first}, I’m your assistant`,
      'I’ll help you bring together your office’s work, meetings with government, reports and unfinished business, and write your year-end report and presentation.',
      'How it works\n1. Forward me what you have. Emails, reports, spreadsheets and letters are fine. You don’t need to sort them.\n2. I put it together. If something is missing, I ask the right person, if you allow it.\n3. You check the draft. I send the final version when you say yes.',
      'Do other people handle some of this? Send me their contacts and tell me I can ask them.',
      'What would you like to start with? Just reply to this email, or send me a WhatsApp message or voice note.',
    ),
  };
}

/**
 * THE INTRODUCTION FOR SOMEBODY ADDED WITH NO YEAR-END WORK (20-day run day 01, D-025). The customer's scripts above speak of "government
 * engagements" and "your year-end report and presentation", which is true only for a senior person whose administrator asked for that work.
 * Tausi Pottery's board member read them too. Everybody else is told only what the record holds and what the admin said: who added them, for
 * which organisation, what the admin called them, the admin's own words if any, that nothing needs signing into, and how to write back.
 */
export interface WhatTheAdminSaid {
  first: string;
  /** "Lerato Moyo", the admin who added them. */
  by: string | null;
  organisation: string | null;
  /** What the admin called them, for example "board member". */
  role: string | null;
  /** The admin's own words about why, as written. */
  brief: string | null;
  /** Whether a WhatsApp number is on record for them, so the email may say they can write there too. */
  onWhatsApp: boolean;
}

const anOrA = (w: string) => (/^[aeiou]/i.test(w.trim()) ? 'an' : 'a');
const whoAddedYou = (a: WhatTheAdminSaid): string => {
  const who = a.by?.trim() || 'Your administrator';
  const where = a.organisation?.trim() ? ` for ${a.organisation.trim()}` : '';
  const role = a.role?.trim() ? `, as ${anOrA(a.role)} ${a.role.trim().replace(/[.\s]+$/, '')}` : '';
  return `${who} has added you to Groundwork${where}${role}.`;
};
const theirWords = (a: WhatTheAdminSaid): string[] => {
  const words = a.brief?.trim().replace(/\s+/g, ' ');
  if (!words) return [];
  const by = a.by?.trim().split(/\s+/)[0] || 'Your administrator';
  return [`${by} wrote: “${words.replace(/[“”"]/g, '')}”`];
};

export function emailToSomebodyAdded(a: WhatTheAdminSaid): AnIntroduction {
  const by = a.by?.trim().split(/\s+/)[0] || 'Your administrator';
  const role = a.role?.trim().replace(/[.\s]+$/, '');
  const words = a.brief?.trim().replace(/\s+/g, ' ').replace(/[“”"]/g, '');
  return {
    subject: `${by} has set me up to help you`,
    text: join(
      `Hello ${a.first}`,
      `${by}${a.organisation?.trim() ? ` at ${a.organisation.trim()}` : ''} has set me up to help you.${role ? ` You were added as ${anOrA(role)} ${role}.` : ''}`,
      ...(words ? [`“${words}”\n${by}`] : []),
      `You don’t need to sign up or sign in. To ask me something or send me something, reply to this email${a.onWhatsApp ? ' or write to me on WhatsApp' : ''}.`,
    ),
  };
}

export function whatsAppToSomebodyAdded(a: WhatTheAdminSaid): AnIntroduction {
  return {
    subject: null,
    text: join(
      `Hello ${a.first}. ${whoAddedYou(a)}`,
      ...theirWords(a),
      'You do not need to sign up or sign in to anything. You can write to me here whenever you want to ask me something or send me something.',
    ),
  };
}

/** 6.1. WhatsApp to a team member. `office` is "the Abuja office" for her; "her office" when the admin did not say. */
export function whatsAppToATeamMember(principalFirst: string, office: string, first?: string | null): AnIntroduction {
  return {
    subject: null,
    text: join(
      `Hello${first ? ` ${first}` : ''}, I’m Groundwork. I’m helping ${principalFirst} bring together the work and updates from ${office}.`,
      `${principalFirst} asked me to reach out to you. Could you forward me any reports, documents or updates you have on the work you’re handling? You can also just tell me what’s happening or send a voice note.`,
      'I’ll help organise the information and can assist you with follow-ups and preparing your updates. You don’t need to sign up to anything.',
      'What are you currently working on?',
    ),
  };
}

/** 6.2. Email to a team member. */
export function emailToATeamMember(principalFirst: string, office: string, first?: string | null): AnIntroduction {
  return {
    subject: `${principalFirst} asked me to get your updates`,
    text: join(
      `Hello${first ? ` ${first}` : ''}`,
      `I’m helping ${principalFirst} bring together ${office}’s work and reports. ${principalFirst} said I can ask you for updates and documents.`,
      'What are you working on now? If any recent documents would help me understand it, send them too.',
      'Reply here, forward files, or send a WhatsApp voice note. You don’t need to register or install anything. I can also help you keep track of your own next steps.',
    ),
  };
}

/** "the Abuja office" for the first, and "the Abuja office’s" in the email, from one name the admin gave. */
export const theOffice = (name: string | null | undefined): string => {
  const n = (name ?? '').trim();
  if (!n) return 'the office';
  /* A name that already says whose it is takes no "the": "Ebele's office", never "the Ebele's office" (D20). */
  return /^the\s/i.test(n) || /^\S+['’]s?(?:\s|$)/i.test(n) ? n : `the ${n}`;
};
