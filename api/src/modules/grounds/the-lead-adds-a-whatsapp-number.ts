import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { onlyAfterAProperSignIn } from '../../common/guards/an-email-button-opens-pages-only.guard';
import { tidyANumberFor } from '../whatsapp/the-organisations-country';
import { theCheckInIsOpen, theWelcome, theWelcomeToTheOrganisation } from '../whatsapp/what-goes-to-a-phone';
import { TEMPLATES, WELCOME_KIND } from '../whatsapp/a-message-outside-the-window';
import { FIRST_CONTACT } from '../whatsapp/the-first-message-to-a-number';
import { theScheduleOfACheckIn } from '../participants/when-it-asks';
import { unlessItIsAboutTheReader } from './what-someone-who-does-not-run-it-reads';
import { whereTheyAreOnWhatsApp, WHERE_ON_WHATSAPP_SAYS, type WhereOnWhatsApp } from '../whatsapp/where-they-are-on-whatsapp';
import { aSignInsNumberChanged, everyRosterEntryTakesTheNumber, theNumberOnRecord, theSignInFor } from '../whatsapp/one-number-for-a-person';
import { formsOfTheSameNumber, WRITE_THE_FULL_NUMBER } from '../whatsapp/a-number-whatsapp-can-reach';
import { organisationsWhereWhatsAppIsOn } from '../whatsapp/only-where-whatsapp-is-turned-on';
import { isHeldForTheNight, heldUntilTheMorning } from '../whatsapp/quiet-hours-are-the-organisations';
import { AN_UNCLAIMED_ADDRESS } from '../entry/an-unclaimed-address';
import { theFirstNameOfAParticipant } from '../reports/a-title-is-not-a-first-name';
import { suiteOf } from '../suites/the-ten-suites';
import type { WhatTheyHold } from '../email/the-direct-words';
import { FIRST_CONTACT_NOT_APPROVED } from '../whatsapp/the-first-message-to-a-number';
import { OUTSIDE_THE_WINDOW } from '../whatsapp/a-message-outside-the-window';
import { onceAcrossCopies } from '../prisma/once-across-copies';

/**
 * THE LEAD ADDS SOMEBODY'S WHATSAPP NUMBER (Hafsah, 13 October 2026, evening, D1 and D2: "add your phone number, or your
 * lead can"; "First contact can be on WhatsApp if your company adds your number").
 *
 * Whoever runs the check-in, or an administrator of the organisation, gives the number of somebody on it. It is kept on
 * the organisation's roster against that person's address, which is where every WhatsApp message and every reply is
 * matched, and on their sign-in when they have one and gave no number of their own. A number somebody already has is
 * never replaced from here: it is theirs, changed by them in Settings or by an administrator on People.
 */
export const A_NUMBER_IS_THEIRS = (name: string) => `${name} already has a WhatsApp number. Only they or an administrator can change it, by sending the new number in chat.`;
export const THE_NUMBER_IS_KEPT = (name: string) => `${name}'s WhatsApp number is kept. Groundwork will write to them there as well as by email.`;
export const THE_NUMBER_IS_REMOVED = (name: string) => `${name}'s WhatsApp number is removed. Groundwork will write to them by email only.`;
export const NOT_A_NUMBER = 'That does not look like a phone number. Write it with the country code, for example +254 712 345 678.';

export async function theLeadAddsAWhatsAppNumber(
  prisma: any,
  input: { groundId: string; participantId: string; organizationId: string; userId: string; role: string; phone: string },
): Promise<{ said: string; phone?: string | null }> {
  const ground = await prisma.ground.findFirst({ where: { id: input.groundId, organizationId: input.organizationId }, select: { id: true, initiatorId: true, createdByUserId: true } });
  if (!ground) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');
  const runsIt = ground.initiatorId === input.userId || (!!ground.createdByUserId && ground.createdByUserId === input.userId);
  if (!runsIt && input.role !== 'ADMIN') throw new ForbiddenException('Only the person who runs this check-in, or an administrator of the organisation, can add a WhatsApp number for somebody on it.');

  /*
   * TYPED ANY COMMON WAY, KEPT IN ONE FORMAT, AND CHANGED OR REMOVED BY WHOEVER MAY SET IT (pilots on WhatsApp, 14 October).
   * "0722 000 202", "+254722000202" and "254 722-000-202" are the same number: a number without a country code takes the
   * organisation's. An empty number removes it. The lead who runs the check-in and an admin may change it, not only add it.
   */
  const removing = !String(input.phone ?? '').trim();
  let phone: string | null = null;
  if (!removing) {
    try {
      phone = await tidyANumberFor(prisma, input.organizationId, String(input.phone));
    } catch (err: any) {
      /* The sentence that says what is wrong with it ("write the whole number with the country code"), not a guess that it is not a number. */
      const said = typeof err?.response?.message === 'string' ? err.response.message : null;
      throw new BadRequestException(said === WRITE_THE_FULL_NUMBER ? said : NOT_A_NUMBER);
    }
  }

  const p = await prisma.groundParticipant.findFirst({
    where: { id: input.participantId, groundId: input.groundId },
    select: { id: true, email: true, userId: true, nameGiven: true, user: { select: { firstName: true, lastName: true, phoneNumber: true } } },
  });
  if (!p?.email) throw new NotFoundException('That person is not in this check-in, so check the name and try again.');
  const name = (p.user?.firstName || p.nameGiven || 'This person').toString().trim();

  /* Their sign-in, found from their address when they have not opened this invitation yet (theSignInFor), so the number is kept where
     every reader looks. A number somebody else here also has is saved too: several people can share one phone (Kestrel, 3 December
     2026), and a message from it is asked who is writing. */
  const signIn = await theSignInFor(prisma, { userId: p.userId ?? null, email: p.email });
  /* Whoever writes from a sign-in's number is read as that person. */
  if (signIn) onlyAfterAProperSignIn();

  /* EVERY ROSTER ENTRY THAT IS THIS PERSON takes it, not the first one found (Drop Access, 21 October): with two entries, the number
     was saved on one and the screen and the sender could read the other. */
  const entries = await everyRosterEntryTakesTheNumber(prisma, input.organizationId, { userId: signIn, email: p.email }, phone);
  if (!entries && phone) {
    await prisma.person.create({
      data: {
        organizationId: input.organizationId,
        sourceSystem: 'groundwork',
        externalId: `participant:${p.id}`,
        userName: p.email,
        displayName: [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ') || p.nameGiven || null,
        givenName: p.user?.firstName || (p.nameGiven ?? '').split(/\s+/)[0] || null,
        familyName: p.user?.lastName || null,
        email: p.email,
        phone,
        linkedUserId: signIn,
        active: true,
      },
    });
  }
  /* One number for a person: their sign-in holds the same number, so the opening and inbound routing read one thing. */
  if (signIn) {
    /* Never silently: a sign-in that could not take the number says so, and the screen shows it (Drop Access, 21 October). */
    try {
      await prisma.user.update({ where: { id: signIn }, data: { phoneNumber: phone } });
    } catch {
      throw new BadRequestException(`${name}'s WhatsApp number could not be saved on their sign-in, so Groundwork would not reach them there. Try again, and if it happens again, contact Groundwork.`);
    }
    await aSignInsNumberChanged(prisma, signIn, phone, input.organizationId).catch(() => undefined);
  }
  return { said: phone ? THE_NUMBER_IS_KEPT(name) : THE_NUMBER_IS_REMOVED(name), phone };
}

/**
 * EACH PERSON ON THIS CHECK-IN, ON WHATSAPP (pilots on WhatsApp, 14 October): their number and where they are, for whoever
 * runs the check-in and an admin of the organisation only, the same people who may set it. The number is the one the
 * opening and the inbound routing read: the roster's, else the sign-in's.
 */
export async function whereEachPersonIsOnWhatsApp(
  prisma: any,
  input: { groundId: string; organizationId: string; userId: string; role: string },
): Promise<{ participantId: string; phone: string | null; whatsapp: WhereOnWhatsApp; says: string }[]> {
  const ground = await prisma.ground.findFirst({ where: { id: input.groundId, organizationId: input.organizationId }, select: { id: true, initiatorId: true, createdByUserId: true } });
  if (!ground) throw new NotFoundException('That check-in could not be found, so go back to your check-ins and open it from the list.');
  const runsIt = ground.initiatorId === input.userId || (!!ground.createdByUserId && ground.createdByUserId === input.userId);
  if (!runsIt && input.role !== 'ADMIN') throw new ForbiddenException('Only the person who runs this check-in, or an administrator of the organisation, can see the WhatsApp numbers on it.');
  const people: any[] = await prisma.groundParticipant.findMany({
    where: { groundId: input.groundId },
    select: { id: true, email: true, userId: true, user: { select: { phoneNumber: true } } },
  });
  const out = [];
  for (const p of people) {
    /* Every roster entry that is this person, then their sign-in: the same number the opening reads (one-number-for-a-person.ts). */
    const phone = (await theNumberOnRecord(prisma, input.organizationId, { userId: p.userId ?? null, email: p.email }).catch(() => null)) ?? p.user?.phoneNumber ?? null;
    const whatsapp = await whereTheyAreOnWhatsApp(prisma, phone).catch(() => (phone ? 'not-connected' : 'no-number') as WhereOnWhatsApp);
    out.push({ participantId: p.id, phone, whatsapp, says: WHERE_ON_WHATSAPP_SAYS[whatsapp] });
  }
  return out;
}

/**
 * THE NUMBER IS ADDED, SO THE OPENING GOES (pilots on WhatsApp, 14 October; D2, "first contact can be on WhatsApp if your
 * company adds your number"). When a lead or an admin adds a number for somebody with a session open and nothing ever sent to
 * or received from that number, that session's opening goes there at once, by the approved opening template. Never twice,
 * never for a check-in kept in the app, and only where WhatsApp is on for the organisation.
 * The invitation's WhatsApp half is this message too, to any number (20-day run, D-094). True only when it went or waits for the morning.
 */
export async function theOpeningGoesToTheNumberJustAdded(
  prisma: any,
  send: { sendFor: (organizationId: string, phone: string, text: string, ctx: any) => Promise<any> },
  input: { groundId: string; participantId: string; organizationId: string; phone: string },
  whatsAppIsOnHere: boolean,
  now: Date = new Date(),
  /** Why it goes: a number just added, the invitation, or the invitation sent again on the lead's ask (channels month, run 6, R6-20), which goes whatever went before. */
  why: 'a number just added' | 'the invitation' | 'sent again' = 'a number just added',
): Promise<boolean> {
  const o = await theOpeningThatWouldGo(prisma, input, whatsAppIsOnHere, now, why);
  if (!o) return false;
  const { ci, isNew, said, tries } = o;
  /* The invitation, and one sent again, were asked for now: nothing retries them, so they are never held back by the day's count (D-289M:
     Funke and Tolu had had two openings that day, and their invitation was dropped without a word). A number just added is the day's own.
     Two saves of the same number a moment apart both read no try; only the one that claims this try sends it. */
  let went: any;
  const claimed = await onceAcrossCopies(prisma, `opening-to-a-saved-number.${ci?.id ?? input.participantId}.${input.phone.replace(/\D/g, '')}`, `try ${tries + 1}`, async () => {
    went = await send.sendFor(input.organizationId, input.phone, said.text, {
      ...(ci ? { checkInId: ci.id } : {}), kind: said.kind, params: said.params,
      ...(isNew ? { paramsFor: { [TEMPLATES[FIRST_CONTACT].name]: [said.text] } } : {}),
      ...(why === 'a number just added' && !isNew ? {} : { askedFor: true }),
    });
  });
  return claimed && (went?.sent === true || isHeldForTheNight(went?.error));
}

/** The opening (or, for somebody not joined yet, the welcome) that would go to the number just saved, and how many times it was tried there; null when none would. Reads only. */
export async function theOpeningThatWouldGo(
  prisma: any,
  input: { groundId: string; participantId: string; phone: string },
  whatsAppIsOnHere: boolean,
  now: Date = new Date(),
  why: 'a number just added' | 'the invitation' | 'sent again' = 'a number just added',
): Promise<{ ci: { id: string; availableFrom: Date | null } | null; isNew: boolean; said: { text: string; kind: string; params?: any }; tries: number } | null> {
  if (!whatsAppIsOnHere || !input.phone) return null;
  const p: any = await prisma.groundParticipant.findFirst({
    where: { id: input.participantId },
    select: { userId: true, nameGiven: true, addedByUserId: true, user: { select: { firstName: true } }, ground: { select: { label: true, overWhatsApp: true, simplerWords: true, toldToParticipants: true, initiator: { select: { firstName: true } }, organization: { select: { name: true } } } } },
  });
  if (!p || p.ground?.overWhatsApp === false) return null;
  /*
   * SOMEBODY NOT JOINED YET IS WELCOMED, ONCE (the 19 December demo run, issue 5; theWelcome): who invited them, what it is for, when it asks and how to
   * answer, whether or not its first round is open yet. Somebody who has joined is told a round is open, as before.
   */
  const isNew = !p.userId;
  if (!isNew && why === 'a number just added' && (await whereTheyAreOnWhatsApp(prisma, input.phone)) !== 'not-connected') return null;
  /* The invitation, and one sent again, go at once on both doors, as the say-back tells the lead (D-08-R4-01: "by email and on WhatsApp", and
     nothing reached WhatsApp because the first check-in opens on its own day). An early answer fills the first check-in, so they are for that
     one whatever its day. A number just added, for somebody who has joined, waits for a check-in that is open. */
  const anyDay = isNew || why !== 'a number just added';
  const ci = await prisma.checkIn.findFirst({
    where: { participantId: input.participantId, status: 'NOT_STARTED', ...(anyDay ? {} : { OR: [{ availableFrom: null }, { availableFrom: { lte: now } }] }) },
    orderBy: { sessionNumber: anyDay ? 'asc' : 'desc' },
    select: { id: true, availableFrom: true },
  });
  if (!ci && !isNew) return null;
  const openNow = !!ci && (!ci.availableFrom || new Date(ci.availableFrom).getTime() <= now.getTime());
  /* Told once per number (Drop Access, 21 October; findings 1.4 E): an opening that went to the old number, or failed there, never stops the one to the number just added.
     On this number, an opening that went, or waits for the morning (quiet hours), was told. One refused for a reason that will not change (Meta's own refusal, such
     as a number not on WhatsApp) is never sent again. Only a refusal that changes once a template is approved goes again, at most TRIES_AT_MOST times (a pilot
     client, 10 December 2026: openings refused while groundwork_first_contact was not approved stayed refused for good). One sent again on the lead's ask goes whatever went before. */
  const theirRounds = isNew ? ((await prisma.checkIn.findMany({ where: { participantId: input.participantId }, select: { id: true } }).catch(() => [])) ?? []).map((c: any) => c.id) : [];
  const tries: { sentAt: Date | null; kind: string | null; error: string | null }[] = (await prisma.whatsAppSend?.findMany?.({
    where: {
      ...(isNew ? { checkInId: { in: theirRounds }, OR: [{ kind: { startsWith: WELCOME_KIND } }, { kind: { startsWith: 'checkin-open' } }] } : { checkInId: ci.id, kind: { startsWith: 'checkin-open' } }),
      phone: { in: formsOfTheSameNumber(input.phone) },
    },
    select: { sentAt: true, kind: true, error: true },
  })) ?? [];
  if (why !== 'sent again') {
    if (tries.some((t) => t.sentAt || /:quiet-hours$/.test(t.kind ?? '') || !REFUSED_UNTIL_A_TEMPLATE_IS_APPROVED.has(t.error ?? ''))) return null;
    if (tries.length >= TRIES_AT_MOST) return null;
  }
  const firstName = theFirstNameOfAParticipant(p);
  const said = isNew
    ? theWelcome({
      firstName, label: p.ground.label, openNow,
      from: (await theInviterOf(prisma, p)) || 'Your team',
      organisation: p.ground.organization?.name?.trim() || 'your organisation',
      forWhat: unlessItIsAboutTheReader(p.ground.toldToParticipants, { firstName }),
      schedule: await theScheduleOfACheckIn(prisma, input.groundId).catch(() => null),
    })
    : theCheckInIsOpen({ firstName, label: p.ground.label }, p.ground.simplerWords);
  return { ci, isNew, said, tries: tries.length };
}

/**
 * THE WELCOME TO THE ORGANISATION, ON WHATSAPP, FOR SOMEBODY INVITED WITH A NUMBER AND ON NO CHECK-IN (the 19 December demo run, F4.D2). Once
 * per number in an organisation, on the first-contact template outside the window, asked for by whoever invited them. Somebody on a check-in
 * here is welcomed by that check-in's invitation instead (theOpeningGoesToTheNumberJustAdded), so nobody is welcomed twice. A welcome sent on
 * the template is written down as "welcome:template", so "went before" reads every form of the kind (the 20 December demo run, F4.D2: Hajiya
 * Fatima was sent two welcomes 70 milliseconds apart, because the first was never found).
 */
export async function theWelcomeHereGoesToTheirNumber(
  prisma: any,
  send: { sendFor: (organizationId: string, phone: string, text: string, ctx: any) => Promise<any>; isEnabled(): Promise<boolean> },
  /* `list`: a list they were just asked to keep and what its keeper is asked first (tellTheKeeper), said once when it is given, whatever went before; with no welcome before it, it is their welcome too. */
  input: { organizationId: string; email: string; phone: string; by: string | null; list?: { duty: string; asked: string } | null },
): Promise<boolean> {
  if (!(await organisationsWhereWhatsAppIsOn(send as any, [input.organizationId])).has(input.organizationId)) return false;
  /* Somebody answering a check-in here is welcomed by its invitation; whoever runs one is not, so a lead is welcomed here (F4.D3: Hajiya got nothing). */
  const onACheckIn = await prisma.groundParticipant.findFirst({ where: { leftAt: null, partyType: { not: 'INITIATOR' }, ground: { organizationId: input.organizationId }, OR: [{ email: input.email }, { user: { email: input.email } }] }, select: { id: true } });
  if (onACheckIn && !input.list) return false;
  const before = await prisma.whatsAppSend?.findFirst?.({ where: { organizationId: input.organizationId, kind: { startsWith: WELCOME_KIND }, phone: { in: formsOfTheSameNumber(input.phone) } }, select: { id: true } });
  if (before && !input.list) return false;
  const [who, by, org]: any[] = await Promise.all([
    prisma.user.findFirst({ where: { email: input.email }, select: { id: true, firstName: true } }),
    input.by ? prisma.user.findUnique({ where: { id: input.by }, select: { firstName: true } }) : null,
    prisma.organization.findUnique({ where: { id: input.organizationId }, select: { name: true } }),
  ]);
  const holds = await whatTheyHoldHere(prisma, input.organizationId, who?.id ?? null);
  const said = theWelcomeToTheOrganisation({ firstName: who?.firstName, from: by?.firstName ?? null, organisation: org?.name?.trim() || 'your organisation', holds, list: input.list ?? null, invitedNow: !before && !onACheckIn });
  const went = await send.sendFor(input.organizationId, input.phone, said.text, { kind: said.kind, params: said.params, paramsFor: { [TEMPLATES[FIRST_CONTACT].name]: [said.text] }, askedFor: true });
  const sent = went?.sent === true || isHeldForTheNight(went?.error);
  /*
   * WHAT IT ASKED THEM IS KEPT AS WHAT ASK SAID TO THEM (the 21 December demo run, F3.3). The welcome is Ask speaking, and the stock list's keeper is
   * asked for her list in it, but it was kept nowhere Ask reads: Comfort's "Hi" two minutes later was told only that no check-in was waiting.
   * Kept as theirs alone, as any of Ask's answers is, so their next words are read against it.
   */
  if (sent) {
    const me: any = await Promise.resolve(prisma.person?.findFirst?.({ where: { organizationId: input.organizationId, OR: [...(who?.id ? [{ linkedUserId: who.id }] : []), { phone: { in: formsOfTheSameNumber(input.phone) } }] }, select: { externalId: true } })).catch(() => null);
    if (me?.externalId) await Promise.resolve(prisma.assistantTurn?.create?.({ data: { organizationId: input.organizationId, personExternalId: me.externalId, role: 'assistant', content: said.text, lane: said.kind, composedBy: 'rules' } })).catch(() => undefined);
  }
  return sent;
}

/**
 * WHAT SOMEBODY HOLDS HERE, READ WHEN THEIR WELCOME GOES (the 19 December demo run, F1.8, F4.D3, F5.D3): the check-ins they run, by name, and the
 * lists they keep, by the suite's own name ("the stock list"). The one reader the WhatsApp and email welcomes both say it from.
 */
export async function whatTheyHoldHere(prisma: any, organizationId: string, userId: string | null | undefined): Promise<WhatTheyHold> {
  if (!userId) return { leads: [], keeps: [] };
  const [grounds, suites]: any[][] = await Promise.all([
    Promise.resolve(prisma.ground?.findMany?.({ where: { organizationId, initiatorId: userId, status: { notIn: ['RESOLVED', 'STALLED'] } }, orderBy: { createdAt: 'asc' }, select: { label: true } })).catch(() => []),
    Promise.resolve(prisma.organizationSuite?.findMany?.({ where: { organizationId, isOn: true }, select: { suite: true, answers: true } })).catch(() => []),
  ]);
  return {
    leads: [...new Set(((grounds ?? []) as any[]).map((g) => String(g?.label ?? '').trim()).filter(Boolean))],
    keeps: ((suites ?? []) as any[]).filter((r) => (r?.answers as any)?.keeper === userId).map((r) => suiteOf(String(r.suite))?.name).filter((n): n is string => !!n).map((n) => `the ${n.toLowerCase()}`),
  };
}

/**
 * WHO INVITED THEM, BY FIRST NAME: whoever added them, else whoever runs the check-in. The email and the WhatsApp welcome both read it, so they
 * name the same person (the 19 December demo run, issue 5: Patience invited the team, and every invitation named Abubakar, who runs the check-ins).
 */
export async function theInviterOf(prisma: any, p: { addedByUserId?: string | null; ground?: { initiator?: { firstName?: string | null } | null } | null }): Promise<string | null> {
  const adder: any = p.addedByUserId ? await Promise.resolve(prisma.user?.findUnique?.({ where: { id: p.addedByUserId }, select: { firstName: true } })).catch(() => null) : null;
  return adder?.firstName?.trim() || p.ground?.initiator?.firstName?.trim() || null;
}

/**
 * HOW AN INVITATION GOES, DECIDED ONCE (20-day run, D-094): by email to a real address, on WhatsApp to a number where it is on and the
 * check-in is not kept in the app, and whether that WhatsApp message waits for seven in the morning (D-138). The sender acts on it and whatever tells a lead how somebody will be invited reads it.
 */
export async function howTheInvitationGoes(
  prisma: any,
  whatsapp: { isEnabled(): Promise<boolean>; reaches(organizationId: string, phone: string | null | undefined): Promise<boolean> } | null | undefined,
  input: { organizationId: string; email?: string | null; phone?: string | null; overWhatsApp?: boolean | null },
): Promise<{ byEmail: boolean; onWhatsApp: boolean; whatsAppWaits: boolean }> {
  const byEmail = !!input.email && !input.email.endsWith(AN_UNCLAIMED_ADDRESS);
  const onWhatsApp = !!input.phone && input.overWhatsApp !== false && !!whatsapp && await (whatsapp as any).reaches(input.organizationId, input.phone);
  /* In the organisation's night the sender holds the WhatsApp message until seven in the morning, so what the lead reads says so (D-138). */
  const whatsAppWaits = onWhatsApp && !!(await heldUntilTheMorning(prisma, input.organizationId).catch(() => null));
  return { byEmail, onWhatsApp, whatsAppWaits };
}

/**
 * HOW THIS PERSON'S INVITATION GOES, FROM THE NUMBER ON RECORD (D-289M). Funke and Tolu were told "by email and on WhatsApp" from the
 * number said at set-up, while the sender read the number on record and found none. Whatever says how somebody is invited and the
 * sender both read this, after the number is kept, so the two cannot disagree.
 */
export async function howThisPersonIsInvited(
  prisma: any,
  whatsapp: { isEnabled(): Promise<boolean>; reaches(organizationId: string, phone: string | null | undefined): Promise<boolean> } | null | undefined,
  input: { organizationId: string; email: string; overWhatsApp?: boolean | null },
): Promise<{ byEmail: boolean; onWhatsApp: boolean; whatsAppWaits: boolean; phone: string | null }> {
  const phone = whatsapp ? await theNumberOnRecord(prisma, input.organizationId, { userId: null, email: input.email }).catch(() => null) : null;
  return { ...(await howTheInvitationGoes(prisma, whatsapp, { ...input, phone })), phone };
}

/** The refusals Groundwork writes itself while the template a message needs is not approved: they change once it is. Every other refusal stands. */
export const REFUSED_UNTIL_A_TEMPLATE_IS_APPROVED: ReadonlySet<string> = new Set([FIRST_CONTACT_NOT_APPROVED, OUTSIDE_THE_WINDOW]);
/** How many times an opening goes to a saved number before it is left to the next opening. */
export const TRIES_AT_MOST = 3;

/**
 * A NUMBER JUST SAVED, BY THE PERSON IN SETTINGS, BY AN ADMIN ON PEOPLE, OR BY A LEAD ON A CHECK-IN'S PEOPLE (Drop Access, 21 October).
 * Each check-in open for them in this organisation sends its opening there now: the first one as Groundwork's approved first contact,
 * on a number nothing has gone to yet. The sender keeps quiet hours, STOP and the day's one routine message; never twice per number.
 */
export async function theOpeningsGoToANumberJustSaved(
  prisma: any,
  whatsapp: { sendFor: (organizationId: string, phone: string, text: string, ctx: any) => Promise<any>; isEnabled(): Promise<boolean> },
  input: { organizationId: string; phone: string; userId?: string | null; participantIds?: string[] },
  /* Only count what would go, sending and claiming nothing: a dry run. */
  onlyLook = false,
): Promise<number> {
  const on = (await organisationsWhereWhatsAppIsOn(whatsapp as any, [input.organizationId])).has(input.organizationId);
  if (!on) return 0;
  const or = [...(input.userId ? [{ userId: input.userId }] : []), ...((input.participantIds ?? []).length ? [{ id: { in: input.participantIds } }] : [])];
  if (!or.length) return 0;
  /*
   * NEVER BEFORE THEIR INVITATION (the 19 December demo run, issue 1). Abubakar chose "Check in on your own first, invite later", and Tunde and Ngozi
   * were each sent "your check-in is open" the moment their number was saved with the check-in. Somebody whose invitation is still to go (held by
   * the lead, waiting for the start date, an admin's yes or a seat) hears first from the invitation itself, which carries the WhatsApp message.
   */
  const theirs: any[] = (await prisma.groundParticipant.findMany({ where: { OR: or, leftAt: null, ground: { organizationId: input.organizationId }, NOT: { invitedAt: null, inviteToken: { not: null } } }, select: { id: true, groundId: true } })) ?? [];
  let went = 0;
  for (const p of theirs) {
    const one = { groundId: p.groundId, participantId: p.id, organizationId: input.organizationId, phone: input.phone };
    if (onlyLook ? await theOpeningThatWouldGo(prisma, one, true) : await theOpeningGoesToTheNumberJustAdded(prisma, whatsapp, one, true)) went += 1;
  }
  return went;
}
