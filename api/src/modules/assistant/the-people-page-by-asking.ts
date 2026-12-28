import { aNumberAsItReads } from '../whatsapp/one-number-for-a-person';
/**
 * WHAT THE PEOPLE PAGE AND A CHECK-IN'S REPORT DO, DONE BY ASKING (chat is king; channels month, run 6, after R6-20).
 *
 * Six things in Ask's guide were answered with the web's steps ("This is done in Groundwork on the web. Open People in the menu ..."): changing
 * a phone number, inviting somebody to the organisation, changing somebody's role, who can join, sending a check-in's report to everyone, and
 * starting a review. Each now goes the way every other change in Ask goes: the model reads what was asked into one draft, the rules check it
 * against what is on record (a number or an address only as typed, a person or a check-in only from the list), the change is said back, and
 * only a yes writes it, through the same service the web page calls.
 */
import { thePersonNamed } from './the-role-map-said-in-chat';

export const PEOPLE_BY_ASKING_KIND = 'people_by_asking';

export type PeopleByAskingKey = 'change_your_phone_number' | 'invite_someone' | 'change_someones_role' | 'who_can_join' | 'share_a_report' | 'start_a_review';
export const PEOPLE_BY_ASKING_KEYS: PeopleByAskingKey[] = ['change_your_phone_number', 'invite_someone', 'change_someones_role', 'who_can_join', 'share_a_report', 'start_a_review'];

export type ARole = 'ADMIN' | 'LEAD' | 'MEMBER' | 'GUEST';

/** Somebody here, as the reading is shown them. */
export interface SomebodyHere { externalId: string; userId: string | null; name: string; isMe: boolean }
/** A check-in this person runs. */
export interface ACheckInTheyRun { id: string; label: string }

/** Somebody on a pasted team list, as typed. The manager is somebody on the same list, by address, or somebody already here. */
export interface APersonOnTheList { email: string; name: string; phone?: string; title?: string; team?: string; manager?: string; managerEmail?: string; managerUserId?: string }

/** One change, checked, waiting for the yes. */
export type APeopleChange =
  | { key: 'change_your_phone_number'; phone: string; person: SomebodyHere | null }
  | { key: 'invite_someone'; emails: string[]; role: ARole; people?: APersonOnTheList[]; managersNotFound?: string[] }
  | { key: 'change_someones_role'; people: SomebodyHere[]; role: ARole; leftOut?: string[] }
  | { key: 'who_can_join'; guestsMayJoin?: boolean; whoMayAddPeople?: 'ADMINS' | 'ANYONE' }
  | { key: 'share_a_report'; checkIn: ACheckInTheyRun; withoutNames: boolean }
  | { key: 'start_a_review'; person: SomebodyHere };

export const PEOPLE_BY_ASKING_PROMPT = `Somebody asked their work assistant, Groundwork, to change something about the people in their organisation, or to send a check-in's report. You are told which of these it is. Read their message into a draft. You decide nothing and you never make a value up.

- phone: the phone number they typed, exactly as typed, when they want a number changed.
- person: the number, in the list of people, of the one person they mean. Leave it out when they mean themselves for a phone number, or when you cannot tell.
- emails: every email address they typed of people to invite.
- people: each person to invite who was given with an email address and anything else about them, such as a pasted team list. Give their email address, and their name, phone number, job title, team and manager exactly as typed, leaving out what was not given. When the list is grouped under team names, the team is the heading the person is under. The manager is the name of the person they report to.
- toACheckIn: true when the people to invite are for check-ins or areas of work ("Comfort Adaji, +234 803 000 0000, inventory"), when any of them is given by a phone number, or when they have not said who yet ("Please invite our team"). False when they give email addresses to join the organisation, alone or as a team list with job titles, teams or who each person reports to.
- roleFor: the number, in the list of people, of every person whose role they want changed. "Let Amina, Brian and Chidi open check-ins" is all three.
- notHere: the name of anybody whose role they want changed who is not in the list of people.
- role: the role they want somebody to have: ADMIN for an admin, LEAD for somebody who can open check-ins, MEMBER for somebody who takes part, GUEST for a guest who sees only the check-ins they are added to.
- guestsMayJoin: true when they want guests to be able to join, false when they do not.
- whoMayAddPeople: ANYONE when anyone here may add people, ADMINS when only admins may.
- checkIn: the number, in the list of check-ins they run, of the check-in whose report they want sent. With only one check-in, it is that one.
- withoutNames: true when they want the report sent without names.`;

export const PEOPLE_BY_ASKING_SCHEMA = {
  name: 'the_people_change',
  description: 'What they asked to change, as typed.',
  input_schema: {
    type: 'object',
    properties: {
      phone: { type: 'string' },
      person: { type: 'integer' },
      emails: { type: 'array', items: { type: 'string' } },
      people: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' }, title: { type: 'string' }, team: { type: 'string' }, manager: { type: 'string' } }, required: ['email'] } },
      toACheckIn: { type: 'boolean' },
      roleFor: { type: 'array', items: { type: 'integer' } },
      notHere: { type: 'array', items: { type: 'string' } },
      role: { type: 'string', enum: ['ADMIN', 'LEAD', 'MEMBER', 'GUEST'] },
      guestsMayJoin: { type: 'boolean' },
      whoMayAddPeople: { type: 'string', enum: ['ADMINS', 'ANYONE'] },
      checkIn: { type: 'integer' },
      withoutNames: { type: 'boolean' },
    },
  },
};

const WHAT_IT_IS: Record<PeopleByAskingKey, string> = {
  change_your_phone_number: 'changing a phone number',
  invite_someone: 'inviting people to the organisation',
  change_someones_role: "changing somebody's role",
  who_can_join: 'whether guests can join, and who can add people',
  share_a_report: "sending a check-in's report to everyone who answered",
  start_a_review: 'starting a performance review of somebody',
};

/** What the model is shown. */
export function theTurnForThePeopleChange(key: PeopleByAskingKey, message: string, people: SomebodyHere[], runs: ACheckInTheyRun[]): string {
  return [
    `It is about ${WHAT_IT_IS[key]}.`,
    '', 'The people here:', ...(people.length ? people.slice(0, 300).map((p, i) => `${i + 1}. ${p.name}${p.isMe ? ' (this is them)' : ''}`) : ['Nobody listed.']),
    '', 'The check-ins they run:', ...(runs.length ? runs.map((c, i) => `${i + 1}. ${c.label}`) : ['None.']),
    '', `Their message: ${String(message ?? '').slice(0, 12000)}`,
  ].join('\n');
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const digits = (s: string) => String(s ?? '').replace(/\D/g, '');
const ROLES: ARole[] = ['ADMIN', 'LEAD', 'MEMBER', 'GUEST'];
const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * AN INVITATION BY NAME, NUMBER AND AREA IS AN INVITATION TO A CHECK-IN (the 19 December demo run, issue 5). Patience, the office's admin, sent on WhatsApp
 * "Please invite our team", then each person's name, phone number and area, and was asked for email addresses five times: this lane took
 * addresses only, and nobody was invited. People given with a number, with the check-in or area they belong to, or not named yet, are invited
 * by the one conversation that adds people to check-ins by email or by WhatsApp number (a-check-in-set-up-by-talking.ts), which asks for what
 * is missing in its own words and invites through the check-in's own invitation. This lane keeps the one thing that conversation does not do:
 * email addresses alone, to join the organisation.
 */
/** What the set-up conversation is told they asked for, so it invites people to the check-ins they belong to rather than opening new ones. */
export const INVITING_TO_CHECK_INS = 'invite people, each to the check-in they belong to, with their name and a WhatsApp number or an email address; anybody whose work fits none of the check-ins is invited to the organisation, in no check-in for now';

export function theyAreInvitedToCheckIns(raw: any, message: string): boolean {
  if (raw && typeof raw === 'object' && typeof raw.toACheckIn === 'boolean') return raw.toACheckIn;
  /* No reading (the model could not be asked): a phone number typed can only be invited to a check-in; otherwise the organisation's
     invitation, as before, which asks who in a sentence ("How do I add someone?" is not a new check-in). */
  return A_NUMBER.test(String(message ?? ''));
}

const A_NUMBER = /\+?\d[\d\s-]{6,}\d/;

/** The one question when somebody wants people invited and has named nobody yet, the same on the web, WhatsApp and email. */
export const WHO_SHOULD_I_INVITE = 'Who should I invite? Tell me each person\'s name, their email address or WhatsApp number, and the area they work in, for example "Amina Yusuf, amina@example.com, finance".';

/** Nobody to invite is named yet: no email address and no phone number in what they wrote, the two ways an invitation reaches anybody. */
export function nobodyIsNamedIn(message: string): boolean {
  return !(String(message ?? '').match(EMAIL) ?? []).length && !A_NUMBER.test(String(message ?? ''));
}

/** The pasted team list, checked: each thing only as typed in the message, and a manager only somebody on the list or already here. */
function thePeopleOnTheList(raw: unknown, message: string, inMessage: Set<string>, here: SomebodyHere[]): { list: APersonOnTheList[]; managersNotFound: string[] } {
  const typed = String(message).replace(/\s+/g, ' ').toLowerCase();
  const asTyped = (v: unknown) => { const t = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''; return t && t.length <= 120 && typed.includes(t.toLowerCase()) ? t : undefined; };
  const list: APersonOnTheList[] = [];
  for (const p of Array.isArray(raw) ? raw : []) {
    const email = String(p?.email ?? '').trim().toLowerCase();
    const name = asTyped(p?.name);
    if (!inMessage.has(email) || !name || list.some((x) => x.email === email)) continue;
    const [phone, title, team, manager] = [asTyped(p.phone), asTyped(p.title), asTyped(p.team)?.replace(/\s+team$/i, ''), asTyped(p.manager)];
    list.push({ email, name, ...(phone ? { phone } : {}), ...(title ? { title } : {}), ...(team ? { team } : {}), ...(manager ? { manager } : {}) });
  }
  const managersNotFound: string[] = [];
  const named = (name: string, people: { id: string | null; name: string }[]) => thePersonNamed(name, people.filter((p) => p.id).map((p) => ({ userId: p.id!, name: p.name, firstName: p.name.split(/\s+/)[0] })));
  for (const p of list.filter((x) => x.manager)) {
    const onTheList = named(p.manager!, list.filter((x) => x !== p).map((x) => ({ id: x.email, name: x.name })));
    const alreadyHere = onTheList ? null : named(p.manager!, here.map((x) => ({ id: x.userId, name: x.name })));
    if (onTheList) p.managerEmail = onTheList;
    else if (alreadyHere) p.managerUserId = alreadyHere;
    else { managersNotFound.push(p.manager!); delete p.manager; }
  }
  return { list, managersNotFound: [...new Set(managersNotFound)] };
}

/** The people to invite as the invitation's writer reads them, one line each, with a name and a number where they were given. */
export const linesToInvite = (c: { emails: string[]; people?: APersonOnTheList[] }): string => c.emails.map((e) => {
  const p = c.people?.find((x) => x.email === e);
  return [p?.name, e, p?.phone].filter(Boolean).join(', ');
}).join('\n');

/** One person of the list in one sentence: "Naledi Okoro will be on the Health team as Research associate and will report to Kofi Mensah." */
function onTheListSaid(p: APersonOnTheList): string {
  const parts = [p.team ? `will be on the ${p.team} team` : '', p.manager ? `will report to ${p.manager}` : ''].filter(Boolean);
  return `${p.name}${p.title ? `, ${p.title},` : ''} ${parts.length ? listed(parts) : 'will be invited'}.`;
}

/** The draft, checked: a number or an address only as they typed it, a person or a check-in only from the lists. A string is what to ask. */
export function theChangeChecked(key: PeopleByAskingKey, raw: any, message: string, people: SomebodyHere[], runs: ACheckInTheyRun[]): APeopleChange | string {
  const r = raw && typeof raw === 'object' ? raw : {};
  const n = Number(r.person);
  const person = Number.isInteger(n) && n >= 1 && n <= people.length ? people[n - 1] : null;
  const role: ARole | null = ROLES.includes(r.role) ? r.role : null;
  switch (key) {
    case 'change_your_phone_number': {
      const typed = typeof r.phone === 'string' ? r.phone.trim() : '';
      if (!typed || digits(typed).length < 7 || !digits(message).includes(digits(typed))) return 'Which number should it be? Write it with the country code, for example "Change my number to +254 712 345 678".';
      return { key, phone: typed, person: person && !person.isMe ? person : null };
    }
    case 'invite_someone': {
      const inMessage = new Set((String(message).match(EMAIL) ?? []).map((e) => e.toLowerCase()));
      const emails = [...new Set((Array.isArray(r.emails) ? r.emails : []).map((e: unknown) => String(e).trim().toLowerCase()).filter((e: string) => inMessage.has(e)))] as string[];
      const { list, managersNotFound } = thePeopleOnTheList(r.people, message, inMessage, people);
      const all = [...new Set([...emails, ...list.map((p) => p.email)])];
      if (!all.length) all.push(...inMessage);
      if (!all.length) return WHO_SHOULD_I_INVITE;
      return { key, emails: all, role: role ?? 'MEMBER', ...(list.length ? { people: list } : {}), ...(managersNotFound.length ? { managersNotFound } : {}) };
    }
    case 'change_someones_role': {
      const named = [...new Set((Array.isArray(r.roleFor) && r.roleFor.length ? r.roleFor : [r.person]).map((x: unknown) => people[Number(x) - 1]).filter(Boolean))] as SomebodyHere[];
      const able = named.filter((p) => p.userId);
      if (!able.length) return 'Whose role should change, and to what? For example "Make Amina Yusuf an admin".';
      if (!role) return `What should ${listed(able.map((p) => p.name))} be: an admin, somebody who can open check-ins, somebody who takes part, or a guest?`;
      const leftOut = [...named.filter((p) => !p.userId).map((p) => p.name), ...(Array.isArray(r.notHere) ? r.notHere : []).filter((x: unknown) => typeof x === 'string' && !!x.trim() && message.toLowerCase().includes(x.trim().toLowerCase()))];
      return { key, people: able, role, ...(leftOut.length ? { leftOut } : {}) };
    }
    case 'who_can_join': {
      const g = typeof r.guestsMayJoin === 'boolean' ? r.guestsMayJoin : undefined;
      const w = r.whoMayAddPeople === 'ANYONE' || r.whoMayAddPeople === 'ADMINS' ? r.whoMayAddPeople : undefined;
      if (g === undefined && !w) return 'What should change? You can let guests join or not, and let anyone here add people or only admins.';
      return { key, ...(g !== undefined ? { guestsMayJoin: g } : {}), ...(w ? { whoMayAddPeople: w } : {}) };
    }
    case 'share_a_report': {
      if (!runs.length) return 'You do not run a check-in, so there is no report of yours to send.';
      const c = Number(r.checkIn);
      const it = Number.isInteger(c) && c >= 1 && c <= runs.length ? runs[c - 1] : runs.length === 1 ? runs[0] : null;
      if (!it) return `Which check-in's report should I send? You run ${listed(runs.map((x) => `"${x.label}"`))}.`;
      return { key, checkIn: it, withoutNames: r.withoutNames === true };
    }
    case 'start_a_review':
      if (!person || person.isMe) return 'Who should the review be of? For example "Start a review of Joseph Kirui".';
      return { key, person };
  }
}

const ROLE_SAID: Record<ARole, string> = { ADMIN: 'an admin', LEAD: 'somebody who can open check-ins', MEMBER: 'somebody who takes part', GUEST: 'a guest, who sees only the check-ins they are added to' };
const ROLES_SAID: Record<ARole, string> = { ADMIN: 'admins', LEAD: 'people who can open check-ins', MEMBER: 'people who take part', GUEST: 'guests, who see only the check-ins they are added to' };
const theRoleOf = (people: SomebodyHere[], role: ARole) => (people.length > 1 ? ROLES_SAID : ROLE_SAID)[role];
const AS_INVITED: Record<ARole, string> = { ADMIN: 'as admins', LEAD: 'able to open check-ins', MEMBER: 'to take part', GUEST: 'as guests, who see only the check-ins they are added to' };

/** The change, said back before anything is written. */
export function thePeopleChangeSaidBack(c: APeopleChange, organisation: string): string {
  switch (c.key) {
    case 'change_your_phone_number':
      return c.person ? `I will change ${c.person.name}'s WhatsApp number to ${aNumberAsItReads(c.phone)}. Shall I change it?` : `I will change your WhatsApp number to ${aNumberAsItReads(c.phone)}, and Groundwork will write to you there. Shall I change it?`;
    case 'invite_someone':
      return [
        `I will invite ${listed(c.emails.map((e) => c.people?.find((p) => p.email === e)?.name ?? e))} to ${organisation}, ${AS_INVITED[c.role]}. Each gets an email with a link to join.`,
        (c.people ?? []).filter((p) => p.title || p.team || p.manager).map(onTheListSaid).join('\n'),
        c.managersNotFound?.length ? `I could not find ${listed(c.managersNotFound)} on your list or among your people, so I have left that manager out. You can tell me who they are afterwards.` : '',
        `Shall I send ${c.emails.length === 1 ? 'the invitation' : 'the invitations'}?`,
      ].filter(Boolean).join(c.people?.length ? '\n\n' : ' ');
    case 'change_someones_role':
      return `I will make ${listed(c.people.map((p) => p.name))} ${theRoleOf(c.people, c.role)}.${c.leftOut?.length ? ` I could not find a sign-in here for ${listed(c.leftOut)}, so I have left ${c.leftOut.length > 1 ? 'them' : 'that name'} out.` : ''} Shall I make ${c.people.length > 1 ? 'these changes' : 'this change'}?`;
    case 'who_can_join': {
      const parts = [
        c.guestsMayJoin === undefined ? '' : c.guestsMayJoin ? 'guests can be invited to join' : 'guests can no longer be invited',
        c.whoMayAddPeople === undefined ? '' : c.whoMayAddPeople === 'ANYONE' ? 'anyone here can add people' : 'only admins can add people',
      ].filter(Boolean);
      return `From now on, ${listed(parts)}. Shall I make this change?`;
    }
    case 'share_a_report':
      return `I will send this round's report of "${c.checkIn.label}" to everyone who answered and asked for it, ${c.withoutNames ? 'without names' : 'with names'}. Shall I send it?`;
    case 'start_a_review':
      return `I will start a review of ${c.person.name} today, written first from their check-ins and their record. Shall I start it?`;
  }
}

/** What was done, from what the writer handed back. */
export function thePeopleChangeDone(c: APeopleChange, result: any): string {
  switch (c.key) {
    case 'change_your_phone_number':
      return c.person ? `${c.person.name}'s WhatsApp number is now ${aNumberAsItReads(c.phone)}.` : `Your WhatsApp number is now ${aNumberAsItReads(result?.phoneNumber ?? c.phone)}.`;
    case 'invite_someone':
      return String(result?.summary ?? '').trim() || 'The invitations were sent.';
    case 'change_someones_role':
      return `${listed(c.people.map((p) => p.name))} ${c.people.length > 1 ? 'are' : 'is'} now ${theRoleOf(c.people, c.role)}.`;
    case 'who_can_join':
      return thePeopleChangeSaidBack(c, '').replace(/^From now on, /, 'Done. From now on, ').replace(/ Shall I make this change\?$/, '');
    /* The server is still sharing it when this is said (reports/a-share-is-a-job.ts), so it is never said to be sent. */
    case 'share_a_report':
      return `I am sharing the report of check-in ${result.sessionNumber} of "${c.checkIn.label}" now. It is not finished yet, and the check-in’s Report page will say when it is shared.`;
    case 'start_a_review':
      return `I have started a review of ${c.person.name}. It is written first from their check-ins and their record, and it waits for you to read and finish.`;
  }
}
