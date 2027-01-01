import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

/**
 * STOPPING THE MAIL WE DECIDE TO SEND, FOR EVERYONE, WITH A QUESTION FIRST (decision 109, spec 27 to 31).
 *
 * Three things were wrong. The footer link existed only for people on a roster, so somebody invited by
 * address, or who had an account and no roster row, had no way out. The link stopped the mail on the
 * first GET, which a mail security scanner makes without a person. And nothing said what they would stop
 * receiving, or how to get it back.
 *
 * NOW. The link opens a question. Only an answer stops anything: a person pressing the button, or a mail
 * program making the one-click POST that the List-Unsubscribe header promises. The wording differs by
 * role, because what a lead loses is not what a participant loses. It stops only what we decided to send
 * (`whetherToSend`): sign-in links, invitations, reports somebody took part in, approvals and billing
 * notices keep arriving, and the page says so.
 */

export const LEAD_LOSES =
  "If you turn these emails off, you won't receive Groundwork's email insights about team progress, stalled engagement, emerging differences, positive contributions or recommendations for what to do next, and reminders that your check-in is open or running out of time. You can still access Groundwork directly.";
export const PARTICIPANT_LOSES =
  "If you turn these emails off, you won't receive Groundwork's email summaries about your progress, open commitments, blockers, things you're waiting on, or useful changes between check-ins, and reminders that your check-in is open or running out of time. You can still use Groundwork directly.";
export const OTHER_LOSES =
  "If you turn these emails off, you won't receive Groundwork's email summaries, or reminders that a check-in is open or running out of time. You can still use Groundwork directly.";
export const WHAT_STILL_ARRIVES =
  'Emails you ask for will still reach you, such as sign-in links, invitations, reports from check-ins you took part in, anything you asked the assistant to send you, approvals waiting for you, and notices about billing.';
export const THE_TEAM_CONSEQUENCE =
  'You can still read everything here, but you may miss a reminder or a follow-up that would have reached you by email.';

export const THE_SETTINGS_LABEL = {
  title: 'Emails Groundwork decides to send',
  detail: 'Reminders, summaries and insights Groundwork sends without being asked.',
  /** Shown instead of the switch being on, when they used the link in a mail. */
  stoppedFromAMail:
    'You turned these off from a link in one of these emails. Turn them back on here whenever you like.',
};

export const NOT_A_LINK_WE_KNOW_TITLE = 'That link is not one I recognise';
export const NOT_A_LINK_WE_KNOW_SAYS = 'Nothing has been changed. If emails you do not want are still arriving, reply to one and I will stop them by hand.';

/* What somebody reads when they asked in words, on email, WhatsApp or Ask (stopFor, turnBackOnFor). Short, because they asked in a sentence
   (channels month, run 6, R6-16: Grace read eight kinds of email that still reach her, in one long sentence). The link's page keeps the full
   list (WHAT_STILL_ARRIVES), where somebody is deciding. */
/* Said by the assistant, so it never names Groundwork as somebody else who sends them (the 21 December demo run, F5.D5, round 6 group C item 2). */
export const STOPPED_BY_ASKING = 'I have stopped the reminders and summaries sent to you by email, and the ones that say a check-in is open.';
export const ALREADY_STOPPED = 'The reminders and summaries sent to you by email were already stopped.';
export const WHAT_YOU_STILL_GET = 'You will still get sign-in links, approvals waiting for you, and anything you ask me for.';
export const HOW_TO_GET_THEM_BACK = 'If you want them back, ask me to turn them back on.';
export const BACK_ON_BY_ASKING = 'I have turned the reminders, summaries and insights sent to you by email back on, so they will reach you again.';
/* Plain, as a person says it (recording 21, F1.8: "were not stopped, so they will keep reaching you. Nothing has changed." read like a notice). */
export const WERE_NOT_STOPPED = 'You will still get your reminders, summaries and insights by email.';
/*
 * AND WHERE THE REPORTS GO, FROM THE REAL SETTING (the 21 December demo run, F1.8). Hajiya Fatima asked "Please send me the reports by email as
 * well." Since 11 December everyone gets both email and WhatsApp, and a report from a check-in somebody takes part in is mail they asked for
 * (whetherToSend), which no switch stops. So she is told the true thing, with the address it goes to: they already come by email.
 */
export const theReportsComeTo = (address: string): string => `Your reports already come to you by email, at ${address}.`;
export const NO_ADDRESS_TO_STOP = 'I cannot find an email address for you here, so there are no emails for me to stop.';
/* Asked together with leaving, the question whether they are sure follows it as its own answer (AssistantService, eachAskAnswered). */
export const whatTheySeeWhenTheyAskToStop = (alreadyStopped: boolean): string =>
  [alreadyStopped ? ALREADY_STOPPED : STOPPED_BY_ASKING, WHAT_YOU_STILL_GET, HOW_TO_GET_THEM_BACK].join(' ');
export const whatTheySeeWhenTheyAskForThemBack = (wereStopped: boolean, address: string): string =>
  [theReportsComeTo(address), wereStopped ? BACK_ON_BY_ASKING : WERE_NOT_STOPPED].join(' ');

export type TheirRole = 'lead' | 'participant' | 'other';

@Injectable()
export class TheWaysToStopMail {
  constructor(private readonly prisma: PrismaService) {}

  /** Who a token belongs to: an address, and the rows it speaks for. Null when the link is not one of ours. */
  private async whoseToken(token: string): Promise<{ email: string | null } | null> {
    const t = (token ?? '').trim();
    if (!t) return null;
    const row = await this.prisma.emailPreference.findUnique({ where: { unsubscribeToken: t }, select: { organizationId: true, personExternalId: true } });
    if (row) {
      const p = await this.prisma.person.findFirst({ where: { organizationId: row.organizationId, externalId: row.personExternalId }, select: { email: true } });
      return { email: p?.email?.trim().toLowerCase() ?? null };
    }
    const byAddress = await this.prisma.emailAddressPreference.findUnique({ where: { unsubscribeToken: t }, select: { email: true } });
    return byAddress ? { email: byAddress.email } : null;
  }

  async roleOf(email: string | null): Promise<TheirRole> {
    if (!email) return 'other';
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (user) {
      const led = await this.prisma.ground.findFirst({ where: { initiatorId: user.id }, select: { id: true } });
      return led ? 'lead' : 'participant';
    }
    const took = await this.prisma.groundParticipant.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true } });
    return took ? 'participant' : 'other';
  }

  private async stoppedFor(email: string | null, token: string): Promise<boolean> {
    if (email) {
      const a = await this.prisma.emailAddressPreference.findUnique({ where: { email }, select: { unsubscribedAt: true } });
      if (a?.unsubscribedAt) return true;
      const people = await this.prisma.person.findMany({ where: { email: { equals: email, mode: 'insensitive' } }, select: { organizationId: true, externalId: true } });
      if (people.length) {
        const rows = await this.prisma.emailPreference.findMany({
          where: { OR: people.map((p) => ({ organizationId: p.organizationId, personExternalId: p.externalId })) },
          select: { unsubscribedAt: true },
        });
        return rows.some((r) => !!r.unsubscribedAt);
      }
      return false;
    }
    const r = await this.prisma.emailPreference.findUnique({ where: { unsubscribeToken: token }, select: { unsubscribedAt: true } });
    return !!r?.unsubscribedAt;
  }

  /** What the link's page shows. Changes nothing: a scanner that opens it stops no mail. */
  async describe(token: string) {
    const who = await this.whoseToken(token);
    if (!who) {
      return { known: false, stopped: false, title: NOT_A_LINK_WE_KNOW_TITLE, says: [NOT_A_LINK_WE_KNOW_SAYS] };
    }
    const role = await this.roleOf(who.email);
    const stopped = await this.stoppedFor(who.email, token);
    const loses = role === 'lead' ? LEAD_LOSES : role === 'participant' ? PARTICIPANT_LOSES : OTHER_LOSES;
    return {
      known: true,
      stopped,
      role,
      title: stopped ? 'These emails are already turned off' : 'Do you want to stop the emails Groundwork decides to send?',
      says: stopped ? [WHAT_STILL_ARRIVES] : role === 'other' ? [loses, WHAT_STILL_ARRIVES] : [loses, THE_TEAM_CONSEQUENCE, WHAT_STILL_ARRIVES],
      keepLabel: 'Keep email insights',
      stopLabel: 'Turn off email insights',
      turnBackOnLabel: 'Turn email insights back on',
    };
  }

  /** The answer. Stops every row for the address, so one choice holds everywhere they are written to. */
  async stop(token: string) {
    const who = await this.whoseToken(token);
    if (!who) return { ok: true, known: false, stopped: false, title: NOT_A_LINK_WE_KNOW_TITLE, says: NOT_A_LINK_WE_KNOW_SAYS, canUndo: false };
    await this.setStopped(who.email, token, new Date());
    /* Settings is where somebody with an account turns them back on. Somebody without one has only this link, so it is the way back. */
    const account = who.email ? await this.prisma.user.findUnique({ where: { email: who.email }, select: { id: true } }) : null;
    const way = account ? 'You can turn them back on in Settings.' : 'Open this link again to turn them back on.';
    return { ok: true, known: true, stopped: true, title: 'These emails are turned off', says: `Groundwork will stop sending these emails. ${WHAT_STILL_ARRIVES} ${way}`, canUndo: true, hasAnAccount: !!account };
  }

  async turnBackOn(token: string) {
    const who = await this.whoseToken(token);
    if (who) await this.setStopped(who.email, token, null);
    return { ok: true, stopped: false, says: 'These emails are back on.' };
  }

  /**
   * ASKED FOR IN WORDS (chat is king, channels month run 3): a reply to one of our emails, a WhatsApp message or Ask saying "stop the emails".
   * The same stop as the link, for the address they wrote from. Says whether it was already stopped, so the reply can say so.
   */
  async stopFor(email: string): Promise<{ alreadyStopped: boolean }> {
    const address = email.trim().toLowerCase();
    const alreadyStopped = await theyHaveStoppedTheseEmails(this.prisma, address);
    if (!alreadyStopped) await this.setStopped(address, '', new Date());
    return { alreadyStopped };
  }

  /**
   * Settings, or asking in words: they are turned back on, whichever way they were stopped, the link's rows and the Settings switch
   * alike, so one ask is enough.
   */
  async turnBackOnFor(email: string): Promise<{ wereStopped: boolean }> {
    const address = email.trim().toLowerCase();
    const wereStopped = await theyHaveStoppedTheseEmails(this.prisma, address);
    await this.setStopped(address, '', null);
    await this.prisma.user.updateMany({ where: { email: address, emailNotifications: false }, data: { emailNotifications: true } });
    return { wereStopped };
  }

  async stoppedFromAMail(email: string): Promise<boolean> {
    return this.stoppedFor(email.trim().toLowerCase(), '');
  }

  private async setStopped(email: string | null, token: string, at: Date | null) {
    if (!email) {
      await this.prisma.emailPreference.updateMany({ where: { unsubscribeToken: token }, data: { unsubscribedAt: at } });
      return;
    }
    const people = await this.prisma.person.findMany({ where: { email: { equals: email, mode: 'insensitive' } }, select: { organizationId: true, externalId: true } });
    if (people.length) {
      await this.prisma.emailPreference.updateMany({ where: { OR: people.map((p) => ({ organizationId: p.organizationId, personExternalId: p.externalId })) }, data: { unsubscribedAt: at } });
    }
    /* The address row too: whoever has no roster row, and whoever is on a roster that is later removed. */
    if (at) {
      await this.prisma.emailAddressPreference.upsert({
        where: { email },
        create: { email, unsubscribeToken: crypto.randomBytes(32).toString('base64url'), unsubscribedAt: at },
        update: { unsubscribedAt: at },
      });
    } else {
      await this.prisma.emailAddressPreference.updateMany({ where: { email }, data: { unsubscribedAt: null } });
    }
  }
}

/**
 * WHETHER THIS ADDRESS HAS STOPPED THE MAIL WE DECIDE TO SEND (the footer link, the same choice in Settings). For a message that would make a promise about
 * reminding somebody: it is not made about a person who will not be reminded by email, and nothing is said to anyone about why.
 */
export async function theyHaveStoppedTheseEmails(prisma: any, address: string | null | undefined): Promise<boolean> {
  const a = (address ?? '').trim().toLowerCase();
  if (!a) return false;
  const [byAddress, user] = await Promise.all([
    Promise.resolve(prisma.emailAddressPreference?.findUnique?.({ where: { email: a }, select: { unsubscribedAt: true } })).catch(() => null),
    Promise.resolve(prisma.user?.findUnique?.({ where: { email: a }, select: { emailNotifications: true } })).catch(() => null),
  ]);
  return !!(byAddress as any)?.unsubscribedAt || (user as any)?.emailNotifications === false;
}
