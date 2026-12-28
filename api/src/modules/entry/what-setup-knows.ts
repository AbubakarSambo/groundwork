import { howOftenItRuns } from '../grounds/the-check-ins-own-schedule';
import { hasABoardOfItsOwn } from './which-situation-this-is';
import { THE_SCENARIO_TABLE } from '../conversation/the-scenario-table';
import { KEY_FACTS_SHOWN } from '../grounds/references-and-resources';

/**
 * WHAT SETUP KNOWS: ONE READING, BUILT ON THE SERVER EACH TURN (fix plan, release batch 1, group 5; Hafsah, 4 November 2026).
 *
 * Every lead in round 39 named the same thing first: setup asks the same questions again and again. The cause was that setup had no one
 * reading of what it knew. The model got the transcript and a block built from whatever the screen chose to send back; the summary panel
 * kept its own copy, merged on the client field by field; and word matchers tried to catch the repeats after the reply was written.
 *
 * Now there is one reading. Each turn the server merges what it knew before this turn with what this turn's reading of the conversation
 * found (`whatSetupKnowsNow`) and sends the whole of it back. The panel shows it as it is, the screen hands it back with the next message,
 * and the model gets it as "known, don't ask" (`knownDontAsk`). The reply and the reading still run side by side, so the model's block is
 * the reading as of the lead's previous message; the transcript underneath it carries the one message since.
 */

/** The one reading of a setup conversation. Every field is something the lead said, or picked on the screen. */
export interface WhatSetupKnows {
  mode?: string;
  /** They said in words that there is no target. See a-check-in-with-no-aim-has-nothing-to-read-against. */
  noAimAndTheySaidSo?: boolean;
  initial?: string;
  whoInvolved?: string;
  peopleNamed?: string[];
  /** Each person's email, by the name on the list, exactly as typed. */
  peopleEmails?: Record<string, string>;
  /** Each person's phone number, by the name on the list, exactly as typed. */
  peoplePhones?: Record<string, string>;
  /** What each person does, by the name on the list, in the lead's words. */
  peopleRoles?: Record<string, string>;
  /** The company each person answers for, where it is not the lead's own, by the name on the list, as said (D-258A). */
  peopleOrganisations?: Record<string, string>;
  decision?: string;
  goals?: string[];
  brief?: string;
  cadence?: string;
  cadenceDays?: number[];
  /** The days of the week it runs on, 0 is Sunday: the days she said, else the default every check-in takes (theDaysItRunsOn). */
  workingDays?: number[];
  timelineDays?: number;
  /** The day the whole period ends, YYYY-MM-DD, where they named when it ends ("by March"). */
  endsOn?: string;
  /** They said it runs until they end it (request 37). */
  runsUntilEnded?: boolean;
  yourRole?: string;
  /** Who runs it, when the person setting it up said somebody else does (D-190): one of peopleNamed. */
  leadName?: string;
  /** The one weekday it happens on, as the reading heard it (D-223). */
  anchorDay?: number;
  /** The time of day it asks, HH:MM in the organisation's zone, when they named one; none is 8 in the morning. */
  opensAt?: string;
  /** The name they gave the check-in, as the setup reading heard it, however they said it. */
  name?: string;
  /** The kind of check-in, read once from what they first said (or the card they picked). */
  classifiedScenario?: string;
  /** The kind's name, from the one owner of situation names (the scenario table). */
  kindName?: string;
  /** The kind of work, from the same reading as the situation (which-situation-this-is.ts), and the one the check-in is saved with. */
  kindOfWork?: string;
  /**
   * WHAT THE LEAD SAID THE CHECK-IN IS ABOUT, AS ITS KEY FACTS (20-day run, D-073). Kevin gave an agreement's four terms and setup kept the
   * rhythm, the people and the situation and dropped the terms. The reading reads them, the panel says them back, and saving keeps them on
   * References and resources as the check-in's key facts, the store the page already reads. At most three, as the page shows.
   */
  keyFacts?: AKeyFactSaid[];
  /**
   * THE QUESTIONS THE CHECK-IN WILL ASK, WORD FOR WORD (20-day run, row 02.05; decided for the client, 17 December). The reading drafts
   * them in its say-back from what the lead wants to find out, the reading keeps the ones said back with her changes and drops, and
   * saving is her yes only to a question she heard word for word and answered (theQuestionsSheWasShown, D-272W). Each is kept once per
   * person through the one place a question for a person lives (GroundsService.keepTheQuestionsSetUpAsked), and sessions ask a confirmed one.
   */
  questions?: AQuestionSetUp[];
}

/** One question the check-in will ask: who it is for ("everyone", or a name on the list) and the sentence as it will be asked. */
export interface AQuestionSetUp { who: string; question: string }

/** A time of day as HH:MM on a 24-hour clock, or null when it is not one. */
export function aTimeOfDay(said: unknown): string | null {
  const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(String(said ?? ''));
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

/** "7:30 in the morning", "2 in the afternoon": a time of day as people say it. */
export function aTimeOfDaySaid(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const part = h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : 'in the evening';
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${part}`;
}

/**
 * THE ONE WRITER OF THE TIME A CHECK-IN ASKS, FROM WHATEVER SET IT UP (the 19 December demo recording, F1.2): the setup page and the set-up by talking both
 * keep the time agreed on the check-in (Ground.opensAt, HH:MM in the organisation's zone; none is 8 in the morning), and the sessions still
 * to open move to it. Logged by the caller, never a failed save.
 */
export async function keepTheTimeACheckInAsks(prisma: any, groundId: string, said: unknown): Promise<boolean> {
  const time = aTimeOfDay(said);
  if (!time) return false;
  /* Cast until the client is generated with the column, added with the mornings change. */
  await prisma.ground.update({ where: { id: groundId }, data: { opensAt: time } as any });
  /* The sessions still to open move to the new time, through the mornings change's own mover, read by name until both are merged. */
  const schedule: any = await import('../grounds/the-session-for-a-day');
  await schedule.theCheckInsStillToOpenMoveToTheTime?.(prisma, groundId);
  return true;
}

/** As many as a check-in asks, each one sentence a person can read in one look. */
export const QUESTIONS_SET_UP_AT_MOST = 5;
export function theQuestionsSetUp(read: unknown): AQuestionSetUp[] {
  if (!Array.isArray(read)) return [];
  return read
    .map((q: any) => ({ who: String(q?.who ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'everyone', question: String(q?.question ?? '').replace(/\s+/g, ' ').trim().slice(0, 400) }))
    .filter((q) => q.question)
    .slice(0, QUESTIONS_SET_UP_AT_MOST);
}

/** A sentence as it is compared with what was said: one space between words, straight quotes, any case. */
const asSaid = (t: string | null | undefined): string => String(t ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * WHICH QUESTIONS SHE SAID YES TO (D-272W, a release blocker). A question counts as hers only when Groundwork said it, word for word, in
 * this set-up's conversation, and she answered after it; saving is then her yes to what she read. A question the reading drafted but
 * nobody said back is kept unconfirmed, for her to confirm, change or leave out on References and resources, and nobody is asked it.
 */
export function theQuestionsSheWasShown(questions: AQuestionSetUp[] | undefined, history: { role: string; content: string }[] | undefined): (AQuestionSetUp & { sheSaidYes: boolean })[] {
  const turns = (history ?? []).map((t) => ({ role: t?.role, said: asSaid(t?.content) }));
  return theQuestionsSetUp(questions).map((q) => {
    const sentence = asSaid(q.question);
    const saidAt = turns.findIndex((t) => t.role === 'assistant' && t.said.includes(sentence));
    return { ...q, sheSaidYes: saidAt >= 0 && turns.slice(saidAt + 1).some((t) => t.role === 'user' && t.said) };
  });
}

/** One key fact as the lead gave it: a few words saying what it is about, and the fact in one full sentence. */
export interface AKeyFactSaid { label: string; fact: string }

/** As many as References shows, each within the limits its own writer keeps (aLineToKeep). */
export function theKeyFactsSaid(read: unknown): AKeyFactSaid[] {
  if (!Array.isArray(read)) return [];
  return read
    .map((f: any) => ({ label: String(f?.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 60), fact: String(f?.fact ?? '').replace(/\s+/g, ' ').trim().slice(0, 600) }))
    .filter((f) => f.label && f.fact)
    .slice(0, KEY_FACTS_SHOWN);
}

/** The old name, kept for the anchor's own reading, which shares the shape. */
export type WhatSetupHasSoFar = WhatSetupKnows;

function itIsThere(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'object') return Object.keys(value as object).length > 0;
  return true;
}

const digits = (s: string) => String(s ?? '').replace(/\D/g, '');
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** By-name details, for people still on the list. A number already known whole is never replaced by part of itself. */
function byName(before: Record<string, string> | undefined, now: Record<string, string> | undefined, people: string[], isPhone = false): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const person of people) {
    const old = Object.entries(before ?? {}).find(([n]) => sameName(n, person))?.[1];
    const fresh = Object.entries(now ?? {}).find(([n]) => sameName(n, person))?.[1];
    const kept = isPhone && old && fresh && digits(old).includes(digits(fresh)) ? old : (fresh ?? old);
    if (kept && String(kept).trim()) out[person] = String(kept).trim();
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * The reading after this turn: what this turn read wins where it found something, and what was known before stays where it did not.
 * The reading of the conversation reads the whole transcript each turn, so its list of people is the whole list.
 */
export function whatSetupKnowsNow(before: WhatSetupKnows | null | undefined, read: Partial<WhatSetupKnows> | null | undefined): WhatSetupKnows {
  const was = before ?? {};
  const now = read ?? {};
  const out: WhatSetupKnows = {};
  const scalars: (keyof WhatSetupKnows)[] = [
    'mode', 'noAimAndTheySaidSo', 'initial', 'whoInvolved', 'decision', 'goals', 'brief', 'cadence', 'cadenceDays', 'workingDays', 'timelineDays', 'endsOn',
    'runsUntilEnded', 'yourRole', 'leadName', 'anchorDay', 'opensAt', 'name', 'keyFacts', 'questions',
  ];
  for (const key of scalars) {
    const value = itIsThere(now[key]) ? now[key] : was[key];
    if (itIsThere(value)) (out as any)[key] = value;
  }
  const people = itIsThere(now.peopleNamed) ? now.peopleNamed! : (was.peopleNamed ?? []);
  if (people.length) {
    out.peopleNamed = people;
    const emails = byName(was.peopleEmails, now.peopleEmails, people);
    const phones = byName(was.peoplePhones, now.peoplePhones, people, true);
    const roles = byName(was.peopleRoles, now.peopleRoles, people);
    const organisations = byName(was.peopleOrganisations, now.peopleOrganisations, people);
    if (organisations) out.peopleOrganisations = organisations;
    if (emails) out.peopleEmails = emails;
    if (phones) out.peoplePhones = phones;
    if (roles) out.peopleRoles = roles;
  }
  /* The kind is read once and then stays; "It's something else" is the lead clearing it. */
  /* The kind of work is read with the situation, and once read it stays, as the situation does. */
  const work = was.kindOfWork || now.kindOfWork;
  if (work) out.kindOfWork = work;
  const kind = was.classifiedScenario || now.classifiedScenario;
  if (kind) {
    out.classifiedScenario = kind;
    const name = (THE_SCENARIO_TABLE as Record<string, { name: string } | undefined>)[kind]?.name;
    if (name) out.kindName = name;
  }
  return out;
}

/** Each thing setup can know, in the words the model reads it under, in the order a person would give them. */
const WHAT_EACH_ONE_IS: { key: keyof WhatSetupKnows; said: string }[] = [
  { key: 'initial', said: 'What this is about' },
  { key: 'kindName', said: 'The kind of check-in' },
  { key: 'yourRole', said: 'Their own part in it' },
  { key: 'leadName', said: 'Who runs it, if not them' },
  { key: 'whoInvolved', said: 'Who else is in it' },
  { key: 'decision', said: 'What makes now the right time' },
  { key: 'goals', said: 'What they want out of it' },
  { key: 'cadence', said: 'How often they check in' },
  { key: 'opensAt', said: 'The time of day it asks' },
  { key: 'timelineDays', said: 'How long it runs, in days' },
  { key: 'endsOn', said: 'The day it ends' },
  { key: 'runsUntilEnded', said: 'It runs until they end it, with no set length' },
  { key: 'brief', said: 'What they want the questions to focus on' },
  { key: 'name', said: 'What they called it' },
];

/**
 * What setup exists to get. Anything else is welcome and none of it is chased. Why now is not on it: it is asked once and kept when given
 * (round 2, 31 October 2026), and listing it as missing had the model ask again whenever the reading took the answer for a restatement.
 */
const WHAT_SETUP_IS_FOR: (keyof WhatSetupKnows)[] = ['initial', 'whoInvolved', 'goals'];

function asWords(value: unknown): string {
  return Array.isArray(value) ? value.join(', ') : value === true ? 'yes' : String(value);
}

/** One person, with everything the lead gave for them, whole: "Mugisha Okello, mugisha@startup.test, +256-772-332372, runs sales". */
function onePerson(name: string, k: WhatSetupKnows): string {
  const find = (m?: Record<string, string>) => Object.entries(m ?? {}).find(([n]) => sameName(n, name))?.[1];
  return [name, find(k.peopleEmails), find(k.peoplePhones), find(k.peopleRoles)].filter(Boolean).join(', ');
}

/**
 * WHAT SAVING THIS MAKES, AND WHO "YOU" IS (Ebele's Halden office, 23 November 2026). Setup told her "You have set up four collections ...
 * from January until now, and then weekly from 2027", and saved one weekly check-in. And "follow up with him yourself, not through me" was
 * said back, in four setups, as "you will follow up with him directly". Both are facts about the product, not judgements, so they are told
 * to the model here, the one block every setup turn reads, rather than matched in its words afterwards.
 */
export const WHAT_SAVING_THIS_MAKES = [
  'WHAT SAVING THIS MAKES. One setup makes one check-in, with the people listed, on the schedule in the panel. It opens on its start day or later and never collects from a past date by itself: to gather what already happened, the people are asked for it in that check-in.',
  'If they want several check-ins (one for each team, area or period), say plainly that this conversation sets up the first one, and that each of the others is set up the same way with Start a check-in once this one is saved. Never say more than one check-in is set up, never promise to group, sort or split the answers, and never say back anything the panel does not hold.',
  'The panel is this setup as it stands, and it changes when they ask you for a change here, so never tell them to change the panel themselves.',
  'WHO IS WHO. Above, "Groundwork" is you, the one writing, and "the lead" is the person you are talking to: say "I" for Groundwork and "you" for the lead, so "Groundwork follows up, not the lead" is said "I will follow up, not you".',
  'WHO "YOU" IS. In what they write, "you", "yourself" and "Groundwork" mean Groundwork, and "I" and "me" mean them. Say back what they asked Groundwork to do as yours ("I will follow up with them about anything missing"), never as theirs.',
];

/**
 * The block the model reads above the transcript: everything setup knows, and what it has not read from their words yet. Empty on the
 * first turn, when there is nothing known and a heading saying so would be noise.
 */
/**
 * WHICH BOARD IT GETS, IN ONE SENTENCE, FOR EVERY SAY-BACK (Hafsah, 17 December 2026: never the generic board). The set-up page and a set-up
 * made in Ask or on WhatsApp say the same words. A new hire's, an evaluation's and an agreement's check-ins have boards of their own: nothing
 * is said for them. A kind the reading named is carried to the save and kept, so it is said by name. Nothing else is decided before the save:
 * the situation's own board was said by name from the situation alone, and the save's own read then stored client delivery (D-08-R4-02), so
 * without a kind the sentence says the board is picked once it is saved, which the save's read does.
 */
export function theBoardSaidBack(kind: string | null | undefined, scenario?: string | null): string {
  if (!kind && hasABoardOfItsOwn(scenario)) return '';
  return kind
    /* "the board for", so a kind said with its article reads whole: never "the an office's open items board" (D-364M). */
    ? `It gets the board for ${kind}, because that fits what it tracks. You can change it on the People page.`
    : 'Groundwork picks the board that fits what it tracks as soon as it is saved. You can change it on the People page.';
}

/** The say-back's line on the board, for the set-up conversation: the sentence above, word for word. */
export function theBoardItGets(kind: string | null | undefined, scenario?: string | null): string {
  const said = theBoardSaidBack(kind, scenario);
  return said ? `- THE BOARD. When you say back what you will set up, say this about its board, word for word: "${said}"` : '';
}

export function knownDontAsk(soFar?: WhatSetupKnows | null): string {
  if (!soFar) return '';
  /* Read through the same merge, so a reading handed back without the kind's name still names it. */
  const known = whatSetupKnowsNow(soFar, null);
  const settled = WHAT_EACH_ONE_IS.filter((f) => itIsThere(known[f.key]));
  const people = known.peopleNamed ?? [];
  if (!settled.length && !people.length) return '';

  const lines = [
    'WHAT SETUP KNOWS, FROM WHAT THEY HAVE SAID. This is known: do not ask for any of it again, in any words.',
    'Build the next question on it, and use the specific thing they said.',
    '',
    /* How often, in the schedule's one wording (howOftenItRuns), which the panel says too: the chat said "daily" beside the panel's
       "Every weekday, Monday to Friday" (recording 19, F1). */
    ...settled.map((f) => (f.key === 'cadence'
      ? `- ${f.said}: ${howOftenItRuns({ cadence: known.cadence, cadenceDays: known.cadenceDays, cadenceAnchorDay: known.anchorDay })}. Say how often in exactly these words, never as "daily" or another word for it.`
      : `- ${f.said}: ${asWords(known[f.key])}`)),
    ...(people.length ? ['- The team, as they gave it:', ...people.map((p) => `  - ${onePerson(p, known)}`)] : []),
  ];
  if (known.noAimAndTheySaidSo) lines.push('- They have said there is no target to work to. Do not ask for one again.');
  if (known.questions?.length) {
    lines.push(
      '- The questions the check-in will ask, as you said them back:',
      /* Who is asked, once, then their questions (recording 19, F1: "Tunde Adeyemi is asked" three times in one paragraph). */
      ...[...new Set(known.questions.map((q) => q.who))].flatMap((who) => [`  ${/^everyone$/i.test(who) ? 'Everyone' : who} is asked these.`, ...known.questions!.filter((q) => q.who === who).map((q) => `    "${q.question}"`)]),
    );
  }
  /* The say-back drafts the questions itself, so the ones she reads are the ones kept: the reading only keeps what was said (D-272W). */
  lines.push(
    '- THE QUESTIONS. When you say back what you will set up, say the questions the check-in will ask its people, at most five, each one word for word in quotation marks on its own line. Name who is asked once, in one whole sentence before the questions they are asked, as in Sam is asked these two questions., and never again before each question; where different people are asked different questions, name each of them once before their own. Never put a name with a colon before a question, and ask whether to keep, change or leave out each one. Offer questions she did not give once only, never again after she has asked to finish. Nobody is asked any of them until the lead has heard it and said yes. When they change one, say the new question back word for word in quotation marks. A question the lead gave herself to be asked in exactly her words is said back exactly as she wrote it, in quotation marks, never reworded or summed up. Every word inside the quotation marks stays as she wrote it, its "me", "my" and "you" included, because her people will read it as her question: "What do you need from me this week?" stays exactly that, never "from you".',
  );
  /* Anything else they asked of it is said back too (recording 21, F1.2: "his first check in shld ask him. he will also send us the records he
     already has" was given as an answer to another question, and the say-back went straight to the questions without it). */
  lines.push(
    '- WHAT THEY ASKED OF IT. When you say back what you will set up, also say back, in a sentence of its own, everything they asked the check-in or one of its rounds to do or collect beyond the questions, even when they said it while answering something else. "the first one should ask her for the invoices she already has" is said back as "In her first check-in I will ask Amina for the invoices she already has."',
  );
  /* Which board it gets, said once in the say-back, and that the lead can change it (Hafsah, 17 December 2026: never the generic board). */
  if (theBoardItGets(known.kindOfWork, (known as any).scenario)) lines.push(theBoardItGets(known.kindOfWork, (known as any).scenario));
  lines.push('', ...WHAT_SAVING_THIS_MAKES);

  /* The team they named answers who else is in it. */
  const missing = WHAT_SETUP_IS_FOR.filter((k) => !itIsThere(known[k]) && !(k === 'whoInvolved' && people.length))
    .map((k) => WHAT_EACH_ONE_IS.find((f) => f.key === k)!.said);
  if (missing.length) {
    /* Not read yet is not the same as not answered (round 5, 1 November 2026): the reading runs a turn behind and keeps only what it is sure of. */
    lines.push(
      '',
      `NOT READ FROM THEIR WORDS YET: ${missing.join('; ')}.`,
      'Read the conversation before you ask for any of these. If they have already answered one, in any words, or said they do not know,',
      'or said it does not apply, it is answered. Ask for one only when nothing they have said answers it.',
    );
  } else {
    lines.push('', 'NOTHING IS MISSING. Setup has what it needs, so offer to wrap up in your own words (HOW SETUP ENDS, below).');
  }
  return lines.join('\n');
}
