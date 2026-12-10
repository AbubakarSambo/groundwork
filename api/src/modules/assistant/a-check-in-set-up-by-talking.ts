/**
 * A CHECK-IN SET UP BY TALKING, LED BY THE MODEL (Hafsah, 24 November 2026, after a set-up on her own WhatsApp failed).
 *
 * It was a form: it asked what she wanted updates on, then who, then how often, and read one answer at a time into slots, with fixed
 * sentences doing the talking. "I want updates from Abubakar on specifics on the Ai project" lost both the topic and Abubakar, "He is under
 * my team" was read as a person's name, and "Can I setup a checkin from here" started it all again. Now, on every turn, the model reads the
 * whole set-up conversation, the organisation's people and what has been gathered, and writes the next reply in its own words. It finds
 * people by what she means ("Abubakar", "my team") and asks only for what is still missing.
 *
 * Fixed rules stay only where something is opened or sent (fix rule 4). An address is taken only from the roster or from her own words,
 * read by its form, never from the model alone. Once nothing is missing, the whole check-in is said back in the product's words, naming
 * everybody with how they will be reached, and it is opened only on her plain yes, through the same writers a check-in made on screen
 * goes through (assistant.service.ts, writeTheCheckInSetUp).
 *
 * ONE CONVERSATION OVER THE LIVE CHECK-INS (Halden round 3, group 6). It could only draft one new check-in. A team list of seven names and
 * numbers got "Which check-in do you mean?", business-unit contacts got "This is done in Groundwork on the web", "four check-ins please" got
 * "one at a time", a fifth draft was started beside four that existed, and the draft opened on 31 August never let go. Now each turn reads the
 * check-ins she runs, and what it gathers can be new check-ins, as many as she asks for, changes to the ones she runs (what each is for, how
 * often, people added, or handing it to somebody in it, D3), and her own WhatsApp number. It is one draft, updated in place, given to the one
 * reading as something waiting, and let go when the reading takes a message for something else. Each write returns what it wrote, and what
 * she reads afterwards is made from those results (whatWasDone, what-was-done.ts).
 */
import { saidAsAList, whichSituation } from './what-a-new-check-in-would-be';
import { type TheRhythm } from '../entry/what-they-asked-for-in-so-many-words';
import { THE_SCENARIO_TABLE } from '../conversation/the-scenario-table';

export const CHECK_IN_SETUP_KIND = 'check_in_setup';

export interface APerson {
  name: string;
  email?: string;
  phone?: string;
  /** Their roster id, when they are on the roster. */
  id?: string;
}

/** A check-in to open, as the set-up has it so far. */
export interface ANewCheckIn {
  /** What she calls it, in her own words ("IDEC", "the finance office"), when she named it. */
  name?: string;
  updatesOn?: string;
  /** What the check-in is for, in plain sentences made from her words, as the people in it will read it. */
  brief?: string;
  people: APerson[];
  cadence?: TheRhythm;
  /** The situation and the kind of work, from the one reading of her words at the say-back, said back and opened with. */
  scenario?: string;
  kindOfWork?: string;
}

/**
 * A change to a check-in she already runs (Halden round 3, group 6): what it is for, how often, people added, or handing it to somebody in
 * it to run (D3, Hafsah, 1 December 2026). Written on her yes through the same writers People and setup use.
 */
export interface AChange {
  checkInId: string;
  label: string;
  brief?: string;
  cadence?: TheRhythm;
  add: APerson[];
  /** Somebody in it, with a sign-in, who will run it. She stays on it as the person it reports to. */
  handTo?: { participantId: string; name: string };
}

/**
 * ONE SET-UP CONVERSATION OVER THE LIVE CHECK-INS (Halden round 3, group 6). It used to draft one new check-in and nothing else: a team list
 * got "Which check-in do you mean?", "four check-ins please" got "one at a time", and a change to the finance check-in could not be made.
 * Now one draft holds everything she asked for: new check-ins, changes to the ones she runs, and her own WhatsApp number.
 */
export interface TheSetupSoFar {
  newOnes: ANewCheckIn[];
  changes: AChange[];
  /** Her own WhatsApp number, typed by her, kept through the one writer for a lead's number. */
  myPhone?: string;
  /** 'confirm' once the whole of it has been said back, so a plain yes writes it. */
  asked: 'talking' | 'confirm';
  /**
   * The conversation so far: each thing she said, with what Groundwork had said just before it. The model reads it on every turn, and a new
   * check-in is read from her words once it is opened, as one set up on /start is (openTheCheckInSetUpByTalking).
   */
  said: { words: string; asked: string | null }[];
}

/** A check-in she runs now, as the set-up reads it: never an address, only whether there is one. */
export interface ALiveCheckIn {
  id: string;
  label: string;
  brief: string | null;
  cadence: string | null;
  people: { participantId: string; name: string; email: string | null; hasSignIn: boolean; isHer: boolean }[];
}

/** What the set-up is given about her besides the roster: the check-ins she runs, and whether her own WhatsApp number is needed. */
export interface WhatSheRuns {
  live: ALiveCheckIn[];
  /** WhatsApp is on for the organisation and no number of hers is on record. */
  herNumberIsMissing: boolean;
}

export const NOTHING_YET: TheSetupSoFar = { newOnes: [], changes: [], asked: 'talking', said: [] };

/** Somebody on the organisation's roster, as the set-up reads them. */
export interface OnTheRosterForSetUp {
  externalId: string;
  displayName: string | null;
  email: string | null;
  phone?: string | null;
  title?: string | null;
  department?: string | null;
  managerExternalId?: string | null;
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /\+?\d[\d\s-]{7,16}\d/g;
const digits = (s: string) => s.replace(/\D/g, '');

export const CHECK_IN_SETUP_PROMPT_KEY = 'assistant.check-in-set-up-by-talking';

export const CHECK_IN_SETUP_PROMPT = `You are Groundwork, helping somebody set up their check-ins by chat, on WhatsApp or in the app. A check-in is a regular conversation Groundwork has with each person in it to get their updates. In one conversation they can open new check-ins, as many as they ask for, change the check-ins they already run, and add people to them.

To open a new check-in, Groundwork needs three things: what they want updates on; who is in it, each person with an email address, because the invitation goes by email, and a phone number as well if they want that person's check-ins on WhatsApp; and how often people check in, every day, every week, every two weeks or every month.

You get the organisation's people, the check-ins they run now, what the set-up has gathered so far, the conversation so far and their new message. Read the whole conversation, not only the last message, and work out what they mean. One message can say several things at once: "updates from Abubakar on the AI project, he's on my team" gives you what it is about and who is in it, and "four check-ins please, one for each office" asks for four.

Give back:
- newCheckIns: every new check-in they want opened so far, the whole list, in the order they asked, keeping what was gathered unless they change it. For each:
  - name: what they call it, in their own words, when they named it ("IDEC", "the finance office"). Leave it out if they did not name it. Never make up a name.
  - updatesOn: what they want updates on, in a few of their own words, as it reads after "Updates on", for example "the AI project" or "deals, payments and visits". A topic is enough: never ask them to be more specific about it.
  - brief: what the check-in is for, in one or two plain sentences made from what they said, written for the people in it to read, in full sentences with no colons, for example "Each week you tell me how deals, payments and visits went, and what is stuck." Leave out anything rude or private. Write it from what they have said; never ask them for more to write it with.
  - people: everybody who should be in it so far, the whole list. For somebody on the list of people, give their id. A first name means the person on the list with that first name. Put the whole team in, the people marked as reporting to them, only when they ask for the whole team; "I want updates from my team" said before they name anybody is a general wish, and once they name people, it is those people. "He is under my team" says where he is; it adds nobody. For somebody who is not on the list, give the name they used, and an email address or a phone number only if they typed it. A list of names with numbers or addresses is the people to put in.
  - cadence: how often, if they said: DAILY, WEEKLY, FORTNIGHTLY or MONTHLY.
- changes: every change to a check-in they already run, the whole list. Give the number of the check-in from the list of check-ins they run. A check-in they name that is on that list is a change to it, never a new one. For each:
  - brief: what it is for, written again in full with the change in it, when they change what it asks for or what is due, for example "the statement is due in three working days".
  - cadence: how often, when they change it.
  - addPeople: people to add to it, as for a new check-in's people.
  - handTo: when they want somebody in it to run it instead of them, that person's number in that check-in's list of people. Only somebody marked as joined can run it.
- myPhone: their own WhatsApp number, only if they typed it.
- stops: true only when they ask to stop or cancel setting it up. Being unsure is not stopping: say in a sentence or two what they can change, that nothing is done until they say yes, and ask whether to go ahead.
- somethingElse: true only when the message is plainly about something else, not this set-up, for example "how is Amara doing?". Asking whether they can set it up here, asking how it works, being annoyed, or correcting you is about this set-up.
- reply: what Groundwork says to them next.

How to write the reply:
- Plain, short, direct sentences, the way a capable colleague talks. No lists, no headings, no colons, no emoji. Use people's names, and call the person you are talking to "you".
- Answer what they asked first. If they ask whether they can set it up here, say yes, right here, and carry on from what you already have. Never start again, and never say you can only do one at a time.
- Say briefly what you understood, then ask only about what is listed under "Still missing", after you have taken in their new message. Ask nothing else: never ask what about the topic they want, never ask for more detail, and never ask whether anybody else should be in it. The people you name in your reply are exactly the people in your lists.
- When their own WhatsApp number is marked as not on record, ask for it once, in a few words, so their check-ins reach them there as well. They do not have to give it.
- When you looked for somebody on the list and could not find them, say who you looked for, and ask who they mean or for their email address. When more than one person fits, name them and ask which. When somebody has no email address on file, say so and ask for it.
- If they are annoyed, acknowledge it in a few words, without repeating what they said, and get on with it.
- Never repeat their words back as if they were somebody's name.
- You never report a change. Only Groundwork says what was done, from what was written, once it is done. Your reply looks ahead: what you understood, what is still missing, and what will happen once they say yes. Never say anything is open, changed, updated, added, handed over, saved or sent, and never say anybody is invited, even when they thank you or seem to agree. When nothing is missing, Groundwork says the whole of it back instead of your reply, and asks for their yes. So while anything is still missing, never say "here is the check-in" or that you will do it once they say yes: ask for what is missing.`;

const A_PERSON_SCHEMA = { type: 'object', properties: { id: { type: 'string', description: 'Their id on the list of people, if they are on it.' }, name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' } }, required: ['name'] };

export const CHECK_IN_SETUP_SCHEMA = {
  name: 'the_check_in_set_up',
  description: 'What the set-up holds now, and what Groundwork says next.',
  input_schema: {
    type: 'object',
    properties: {
      reply: { type: 'string', description: 'What Groundwork says next, in plain sentences, looking ahead. It never says anything was done.' },
      newCheckIns: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            updatesOn: { type: 'string' },
            brief: { type: 'string', description: 'What the check-in is for, in one or two plain sentences, for the people in it to read.' },
            people: { type: 'array', items: A_PERSON_SCHEMA },
            cadence: { type: 'string', enum: ['DAILY', 'WEEKLY', 'FORTNIGHTLY', 'MONTHLY'] },
          },
        },
      },
      changes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            checkIn: { type: 'integer', description: 'The number of the check-in they run.' },
            brief: { type: 'string' },
            cadence: { type: 'string', enum: ['DAILY', 'WEEKLY', 'FORTNIGHTLY', 'MONTHLY'] },
            addPeople: { type: 'array', items: A_PERSON_SCHEMA },
            handTo: { type: 'integer', description: "The number of the person, in that check-in's list of people, who will run it." },
          },
          required: ['checkIn'],
        },
      },
      myPhone: { type: 'string' },
      stops: { type: 'boolean' },
      somethingElse: { type: 'boolean' },
    },
    required: ['reply'],
  },
};

export const RHYTHM_SAID: Record<TheRhythm, string> = { DAILY: 'every day', WEEKLY: 'every week', FORTNIGHTLY: 'every two weeks', MONTHLY: 'every month' };
const RHYTHMS = Object.keys(RHYTHM_SAID);

export const SETUP_STOPPED = 'I have stopped setting it up. Nothing was opened or changed, and nobody was invited.';

/** How each new check-in is told apart in a sentence, only when there is more than one. */
const forWhich = (s: TheSetupSoFar, n: ANewCheckIn) => (s.newOnes.length > 1 ? ` for ${n.updatesOn || n.name ? `"${theNameFor(n)}"` : 'one of them'}` : '');

/** What is still needed before it can be said back, in words. The model is told it, and it is said when the model cannot be reached. */
export function whatIsStillMissing(s: TheSetupSoFar): string[] {
  const out: string[] = [];
  if (!s.newOnes.length && !s.changes.length) return ['what you want updates on', 'who should be in it', 'how often they should check in'];
  for (const n of s.newOnes) {
    if (!n.updatesOn) out.push(`what you want updates on${forWhich(s, n)}`);
    if (!n.people.length) out.push(`who should be in it${forWhich(s, n)}`);
    if (!n.cadence) out.push(`how often they should check in${forWhich(s, n)}`);
  }
  const noEmail = [...s.newOnes.flatMap((n) => n.people), ...s.changes.flatMap((c) => c.add)].filter((p) => !p.email).map((p) => p.name);
  if (noEmail.length) out.push(`an email address for ${saidAsAList([...new Set(noEmail)])}`);
  return out;
}

/** Said only when the model cannot be reached: what is still needed, so nothing is guessed. */
export function whatToSayWithNoModel(s: TheSetupSoFar): string {
  return `To open it, I still need to know ${saidAsAList(whatIsStillMissing(s))}.`;
}

/** What the model is given on each turn: the people, the check-ins she runs, what is gathered, what is missing, the conversation and the new message. */
export function theTurnForTheModel(s: TheSetupSoFar, roster: OnTheRosterForSetUp[], me: string, message: string, runs: WhatSheRuns = { live: [], herNumberIsMissing: false }): string {
  const nameOf = (id: string | null | undefined) => roster.find((r) => r.externalId === id)?.displayName ?? null;
  const people = roster
    .filter((r) => r.displayName)
    .slice(0, 300)
    .map((r) => {
      const about = [r.title, r.department].filter(Boolean).join(', ');
      const reports = r.managerExternalId === me ? 'reports to you' : nameOf(r.managerExternalId) ? `reports to ${nameOf(r.managerExternalId)}` : '';
      const reach = [r.email ? 'has an email address' : 'has no email address', r.phone ? 'has a phone number' : ''].filter(Boolean).join(', ');
      return `- id ${r.externalId}: ${r.displayName}${r.externalId === me ? ' (this is the person setting it up)' : ''}${about ? `, ${about}` : ''}${reports ? `, ${reports}` : ''}, ${reach}`;
    });
  const live = runs.live.map((c, i) => [
    `${i + 1}. "${c.label}"${c.cadence && RHYTHMS.includes(c.cadence) ? `, every ${RHYTHM_SAID[c.cadence as TheRhythm].replace(/^every /, '')}` : ''}${c.brief ? `. What it is for: "${c.brief.slice(0, 400)}"` : ''}`,
    `   People in it: ${c.people.length ? c.people.map((p, j) => `${j + 1}. ${p.name}${p.isHer ? ' (them)' : ''}${p.hasSignIn ? ', joined' : ', not joined yet'}`).join('; ') : 'nobody yet'}`,
  ].join('\n'));
  const aNewOne = (n: ANewCheckIn, i: number) => [
    `New check-in ${i + 1}: ${n.name ? `called "${n.name}", ` : ''}updates on ${n.updatesOn ?? 'not said yet'}`,
    `people ${n.people.length ? n.people.map((p) => `${p.name}${p.id ? ` (id ${p.id})` : ''}, ${p.email ? 'email known' : 'no email yet'}${p.phone ? ', phone known' : ''}`).join('; ') : 'nobody yet'}`,
    `how often ${n.cadence ? RHYTHM_SAID[n.cadence] : 'not said yet'}`,
  ].join(', ');
  const aChange = (c: AChange) => `A change to "${c.label}": ${[
    c.brief ? `what it is for becomes "${c.brief}"` : '',
    c.cadence ? `people check in ${RHYTHM_SAID[c.cadence]}` : '',
    c.add.length ? `add ${c.add.map((p) => `${p.name}, ${p.email ? 'email known' : 'no email yet'}`).join('; ')}` : '',
    c.handTo ? `${c.handTo.name} runs it` : '',
  ].filter(Boolean).join(', ') || 'nothing said yet'}`;
  const gathered = [...s.newOnes.map(aNewOne), ...s.changes.map(aChange)];
  const missing = whatIsStillMissing(s);
  const before = s.said.flatMap((t) => [...(t.asked ? [`Groundwork: ${t.asked}`] : []), `Them: ${t.words}`]);
  return [
    'The organisation\'s people:', people.length ? people.join('\n') : 'Nobody is on the list yet.',
    '', 'The check-ins they run now:', live.length ? live.join('\n') : 'None yet.',
    ...(runs.herNumberIsMissing && !s.myPhone ? ['', 'Their own WhatsApp number: not on record.'] : []),
    '', 'What the set-up has so far:', ...(gathered.length ? gathered.map((g) => `- ${g}`) : ['- Nothing yet.']),
    `Still missing: ${missing.length ? missing.join('; ') : 'nothing'}`,
    '', 'The conversation so far:', before.length ? before.join('\n') : 'Nothing yet.',
    '', `Their new message: ${message.trim() ? message.slice(0, 4000) : '(they asked Groundwork to set one up for them)'}`,
  ].join('\n');
}

export interface TheModelsTurn {
  reply: string;
  stops: boolean;
  somethingElse: boolean;
  /** What the set-up holds now. */
  so: TheSetupSoFar;
}

/**
 * The model's turn, laid over what is kept. Its words are its own, but every address is checked: somebody on the roster is reached at the
 * roster's address unless she typed another, and anybody else only at an address she typed. A change is only to a check-in she runs, and a
 * check-in is handed only to somebody in it who has joined. Nothing the model makes up reaches anybody.
 */
export function theModelsTurn(raw: any, s: TheSetupSoFar, roster: OnTheRosterForSetUp[], me: string, message: string, live: ALiveCheckIn[] = []): TheModelsTurn | null {
  if (!raw || typeof raw !== 'object' || typeof raw.reply !== 'string') return null;
  const herWords = [...s.said.map((t) => t.words), message].join('\n');
  const emailsShe = new Set((herWords.match(EMAIL) ?? []).map((e) => e.toLowerCase()));
  const phonesShe = (herWords.match(PHONE) ?? []).map((p) => p.trim());
  const theEmail = (said: unknown) => (typeof said === 'string' && emailsShe.has(said.trim().toLowerCase()) ? said.trim().toLowerCase() : undefined);
  const thePhone = (said: unknown) => (typeof said === 'string' && digits(said).length >= 9 ? phonesShe.find((p) => digits(p) === digits(said)) : undefined);
  const rhythm = (said: unknown) => (typeof said === 'string' && RHYTHMS.includes(said) ? (said as TheRhythm) : undefined);
  const words = (said: unknown, most: number) => (typeof said === 'string' && said.trim() ? said.trim().slice(0, most) : undefined);

  const thePeople = (given: unknown, already: string[] = []): APerson[] => {
    const people: APerson[] = [];
    for (const p of Array.isArray(given) ? given : []) {
      if (!p || typeof p.name !== 'string' || !p.name.trim()) continue;
      /* By the id the model gives, or else by the name exactly as the roster writes it, when only one person has it: the model put Wairimu's
         whole team in by name with no ids, and each was asked for an email address the roster already holds (local run, 27 November 2026). */
      const byName = roster.filter((r) => r.externalId !== me && r.displayName && r.displayName.trim().toLowerCase() === p.name.trim().toLowerCase());
      const onRoster = (typeof p.id === 'string' ? roster.find((r) => r.externalId === p.id && r.externalId !== me && r.displayName) : undefined)
        ?? (byName.length === 1 ? byName[0] : undefined);
      const email = theEmail(p.email) ?? onRoster?.email?.toLowerCase() ?? undefined;
      const phone = thePhone(p.phone);
      const name = onRoster?.displayName ?? p.name.trim().slice(0, 120);
      if (people.some((q) => (onRoster && q.id === onRoster.externalId) || q.name.toLowerCase() === name.toLowerCase())) continue;
      /* Somebody already in the check-in is not added again. */
      if (email && already.includes(email)) continue;
      people.push({ name, ...(email ? { email } : {}), ...(phone ? { phone } : {}), ...(onRoster ? { id: onRoster.externalId } : {}) });
    }
    return people;
  };

  const so: TheSetupSoFar = { ...s, newOnes: s.newOnes.map((n) => ({ ...n, people: [...n.people] })), changes: s.changes.map((c) => ({ ...c, add: [...c.add] })) };
  if (Array.isArray(raw.newCheckIns)) {
    so.newOnes = raw.newCheckIns.filter((n: any) => n && typeof n === 'object').map((n: any, i: number): ANewCheckIn => {
      const was = s.newOnes[i] ?? { people: [] };
      const name = words(n.name, 120);
      const updatesOn = words(n.updatesOn, 200)?.replace(/[.!?]+$/, '');
      return {
        ...(name ?? was.name ? { name: name ?? was.name } : {}),
        ...(updatesOn ?? was.updatesOn ? { updatesOn: updatesOn ?? was.updatesOn } : {}),
        ...(words(n.brief, 600) ?? was.brief ? { brief: words(n.brief, 600) ?? was.brief } : {}),
        people: Array.isArray(n.people) ? thePeople(n.people) : was.people,
        ...(rhythm(n.cadence) ?? was.cadence ? { cadence: rhythm(n.cadence) ?? was.cadence } : {}),
      };
    });
  }
  if (Array.isArray(raw.changes)) {
    const changes: AChange[] = [];
    for (const c of raw.changes) {
      const n = Number(c?.checkIn);
      const it = Number.isInteger(n) && n >= 1 && n <= live.length ? live[n - 1] : null;
      if (!it || changes.some((x) => x.checkInId === it.id)) continue;
      const was = s.changes.find((x) => x.checkInId === it.id);
      const h = Number(c.handTo);
      const to = Number.isInteger(h) && h >= 1 && h <= it.people.length ? it.people[h - 1] : null;
      const already = it.people.map((p) => String(p.email ?? '').toLowerCase()).filter(Boolean);
      const change: AChange = {
        checkInId: it.id, label: it.label,
        ...(words(c.brief, 600) ?? was?.brief ? { brief: words(c.brief, 600) ?? was?.brief } : {}),
        ...(rhythm(c.cadence) ?? was?.cadence ? { cadence: rhythm(c.cadence) ?? was?.cadence } : {}),
        add: Array.isArray(c.addPeople) ? thePeople(c.addPeople, already) : was?.add ?? [],
        /* Only somebody in it who has joined, and never her: she already runs it. */
        ...(to && to.hasSignIn && !to.isHer ? { handTo: { participantId: to.participantId, name: to.name } } : was?.handTo ? { handTo: was.handTo } : {}),
      };
      if (change.brief || change.cadence || change.add.length || change.handTo) changes.push(change);
    }
    so.changes = changes;
  }
  const myPhone = thePhone(raw.myPhone);
  if (myPhone) so.myPhone = myPhone;
  return { reply: raw.reply.trim(), stops: raw.stops === true, somethingElse: raw.somethingElse === true, so };
}

/** The situation the check-in is, from what they want updates on: a regular read unless the words plainly name another one. */
export function theSituationFor(updatesOn: string): { scenario: string; says: string } {
  const read = whichSituation(updatesOn);
  return read && !('ambiguous' in read) ? read : { scenario: 'PULSE_CHECK', says: 'a regular read on live work' };
}

/** What they want updates on, as it reads inside a sentence: a capital that only starts their answer is dropped, a name or an acronym is kept. */
function inASentence(updatesOn: string): string {
  const t = updatesOn.trim().replace(/[.!?]+$/, '');
  return /^[A-Z][a-z]/.test(t) && !/^[A-Z][a-z]+\s+[A-Z]/.test(t) ? `${t.charAt(0).toLowerCase()}${t.slice(1)}` : t;
}

/** The check-in's name, from her own words, never a template's: what she called it, or what she wants updates on. */
export function theNameFor(n: Pick<ANewCheckIn, 'name' | 'updatesOn'>): string {
  const called = (n.name ?? '').trim().replace(/[.!?]+$/, '');
  return (called || `Updates on ${inASentence(n.updatesOn ?? '')}`).slice(0, 120);
}

/** The situation it runs as, in the words its card says on /start (the scenario table), so both doors name a situation the same way. */
function theSituationInWords(scenario: string): string {
  const name = (THE_SCENARIO_TABLE as Record<string, { name?: string }>)[scenario]?.name ?? 'Keep a read on live work';
  return `${name.charAt(0).toLowerCase()}${name.slice(1)}`;
}

/** What the check-in is for, as the people in it read it: the model's sentences from her words, or what she wants updates on. */
export function theBriefOf(n: Pick<ANewCheckIn, 'brief' | 'cadence' | 'updatesOn'>): string {
  return n.brief ?? `You check in ${n.cadence ? RHYTHM_SAID[n.cadence] : 'regularly'} with your updates on ${inASentence(n.updatesOn ?? '')}.`;
}

/** Nothing is missing, and there is something to do, so it can be said back. */
export function readyToSayBack(s: TheSetupSoFar): boolean {
  return (s.newOnes.length > 0 || s.changes.length > 0) && whatIsStillMissing(s).length === 0;
}

const reachedAt = (people: APerson[]) => saidAsAList(people.map((p) => `${p.name} (${[p.email, p.phone].filter(Boolean).join(', ')})`));

/** One new check-in, said back in the product's words. Everybody is named with how they will be reached, never counted. */
function aNewOneSaidBack(n: ANewCheckIn, first: boolean): string {
  const updatesOn = inASentence(n.updatesOn ?? '');
  const one = n.people.length === 1;
  return [
    `${first ? 'Here is the check-in I will open.' : 'Here is another check-in I will open.'} It is called "${theNameFor(n)}", and it asks for updates on ${updatesOn}. I will run it as a check-in to ${theSituationInWords(n.scenario ?? theSituationFor(updatesOn).scenario)}.`,
    `${reachedAt(n.people)} will be in it, and ${one ? 'they' : 'each of them'} will be emailed an invitation.`,
    `${one ? 'They' : 'Each of them'} will read what it is for in these words, "${theBriefOf(n)}"`,
    `They will check in ${RHYTHM_SAID[n.cadence as TheRhythm]}.`,
  ].join(' ');
}

/** One change to a check-in she runs, said back in the product's words before anything is written. */
function aChangeSaidBack(c: AChange): string {
  const out: string[] = [];
  if (c.brief) out.push(`In "${c.label}", the people in it will read what it is for in these words, "${c.brief}"`);
  if (c.cadence) out.push(`In "${c.label}", people will check in ${RHYTHM_SAID[c.cadence]}.`);
  if (c.add.length) out.push(`I will add ${reachedAt(c.add)} to "${c.label}", and ${c.add.length === 1 ? 'they' : 'each of them'} will be emailed an invitation.`);
  if (c.handTo) out.push(`I will hand "${c.label}" to ${c.handTo.name} to run. You stay on it as the person it reports to, and you still read all of it. ${c.handTo.name} will read it as the person who runs it does, for this check-in only.`);
  return out.join(' ');
}

/** The whole of it, said back before anything is opened, changed or sent, with the one question her yes answers. */
export function saidBack(s: TheSetupSoFar, runs: Pick<WhatSheRuns, 'herNumberIsMissing'> = { herNumberIsMissing: false }): string {
  const parts = [...s.newOnes.map((n, i) => aNewOneSaidBack(n, i === 0)), ...s.changes.map(aChangeSaidBack)];
  if (s.myPhone) parts.push(`I will keep ${s.myPhone} as your own WhatsApp number, so your check-ins reach you there as well as by email.`);
  else if (runs.herNumberIsMissing && s.newOnes.length) parts.push('Your own WhatsApp number is not on record, so your check-ins will reach you by email. Tell me your number if you want them on WhatsApp as well.');
  const ask = s.myPhone || s.newOnes.length + s.changes.length > 1 ? 'Shall I do all of this?' : s.newOnes.length ? 'Shall I open it?' : 'Shall I make this change?';
  return [...parts, ask].join(' ');
}

/* What was written is said from each writer's own result, in what-was-done.ts (whatWasDone), the one place every lane that writes says it. */
