import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { CheckInStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsAppService } from './whatsapp.service';
import { theCheckInIsOpen } from './what-goes-to-a-phone';
import { theNumberOnRecord } from './one-number-for-a-person';
import { whatsAppIsOnFor } from './only-where-whatsapp-is-turned-on';
import { keptOffThePhone } from './a-check-in-kept-off-the-phone';
import { isHeldForTheNight } from './quiet-hours-are-the-organisations';
import { NOT_TODAY } from './a-message-outside-the-window';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { theOrganisationsPausedNow } from '../billing/the-trial-grace';
import { isAGuestIn } from '../participants/a-guest-is-never-somebody-on-the-hosts-list';
import { leaveOfThePeopleOn, awayUntilOn } from '../suites/who-is-away';

/** The row in `platform_settings` that says the announcement ran. Written once; its value is what happened. */
export const EVERYONE_TOLD_KEY = 'release.everyone_told_they_can_check_in';

/** What the announcement did, for the log and the settings row. */
export interface WhatTheAnnouncementDid {
  sent: number;
  /** Held for quiet hours: it goes at seven where their organisation is (held-for-the-night.cron.ts). */
  heldUntilMorning: number;
  skipped: Record<string, number>;
}

/**
 * EVERYBODY ON A RUNNING CHECK-IN IS TOLD, ONCE, THAT THEY CAN CHECK IN ON WHATSAPP (Kestrel, 2 December 2026).
 *
 * Until this release a number People showed could fail to reach anybody, and a number told once that it was unknown heard nothing
 * again. So on the first start of this release, every person with a WhatsApp number on a running check-in, in every organisation,
 * is sent the opening of one of their running check-ins: the same words and the same sender as when a check-in opens
 * (`theCheckInIsOpen`, `WhatsAppService.sendFor`), which keep STOP, "Not now", quiet hours, the 24 hours and the approved template
 * (`groundwork_checkin_open_v2` where it is approved, otherwise `checkin_open`).
 *
 * ONCE, ACROSS EVERY COPY. The row `release.everyone_told_they_can_check_in` is written in the same transaction that reads who is
 * told; the copy whose insert wrote it is the one that sends, and no copy ever sends it again. With no approved "check-in is open"
 * template nothing can go outside the 24 hours, so nothing is sent, the row is not written, and the log says so.
 */
@Injectable()
export class EveryoneToldTheyCanCheckIn implements OnApplicationBootstrap {
  private readonly logger = new Logger(EveryoneToldTheyCanCheckIn.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsapp: WhatsAppService,
  ) {}

  /** Not awaited: the start of the server never waits on a few hundred messages. */
  onApplicationBootstrap(): void {
    void this.tellEveryoneOnce().catch((err: any) => this.logger.error(`Everybody could not be told they can check in on WhatsApp: ${err?.message}`));
  }

  async tellEveryoneOnce(now: Date = new Date()): Promise<WhatTheAnnouncementDid | null> {
    if (!(await this.whatsapp.isEnabled())) {
      this.logger.warn('WhatsApp is not set up on this server, so nobody was told they can check in on WhatsApp. It is tried again at the next start.');
      return null;
    }
    if (!(await this.whatsapp.aCheckInOpenTemplateIsApproved(null))) {
      this.logger.warn('No "your check-in is open" template is approved (groundwork_checkin_open_v2 or checkin_open), so nothing was sent outside the 24 hours and nobody was told. It is tried again at the next start.');
      return null;
    }
    const paused = await theOrganisationsPausedNow(this.prisma, now).catch(() => [] as string[]);
    const running = await this.prisma.$transaction(async (tx) => {
      const wrote = await tx.$executeRaw`
        INSERT INTO platform_settings (key, value, updated_at, updated_by)
        VALUES (${EVERYONE_TOLD_KEY}, ${JSON.stringify({ startedAt: now.toISOString() })}::jsonb, now(), 'the release')
        ON CONFLICT (key) DO NOTHING`;
      if (Number(wrote) !== 1) return null;
      return tx.checkIn.findMany({
        where: {
          status: { in: [CheckInStatus.NOT_STARTED, CheckInStatus.IN_PROGRESS] },
          OR: [{ availableFrom: null }, { availableFrom: { lte: now } }],
          participant: {
            awaitingSeat: false,
            leftAt: null,
            OR: [{ userId: null }, { user: { awaitingOrgApproval: false, deletedAt: null } }],
            ground: { status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT }, organizationId: { notIn: paused } },
          },
        },
        /* A check-in they are part-way through first, then the one that opened most recently: the one they are told about. */
        orderBy: [{ status: 'desc' }, { availableFrom: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
        select: {
          id: true,
          groundId: true,
          participant: {
            select: {
              id: true, email: true, userId: true,
              user: { select: { firstName: true, email: true } },
              ground: { select: { organizationId: true, label: true, overWhatsApp: true, simplerWords: true, organization: { select: { whatsappAddOnOn: true, whatsappFreeUntil: true } } } },
            },
          },
        },
      });
    });
    if (!running) {
      this.logger.log('Everybody was already told they can check in on WhatsApp, so nothing was sent this time.');
      return null;
    }

    const did: WhatTheAnnouncementDid = { sent: 0, heldUntilMorning: 0, skipped: {} };
    /* Why each person not told was not told, counted once a person: one with three check-ins kept in the app is one person skipped. */
    const notTold = new Map<string, string>();
    const leave = await leaveOfThePeopleOn(this.prisma, [...new Set(running.map((c) => c.groundId))]).catch(() => new Map());
    const told = new Set<string>();
    const toldNumbers = new Set<string>();
    for (const ci of running) {
      const p = ci.participant;
      const g = p.ground;
      const who = p.userId ?? String(p.user?.email ?? p.email ?? '').toLowerCase();
      if (!who || told.has(who)) continue;
      const skip = (why: string) => notTold.set(who, why);
      try {
        if (keptOffThePhone(g)) { skip('their check-in is kept in the app'); continue; }
        if (!whatsAppIsOnFor(g.organization, now)) { skip('their organisation has WhatsApp off'); continue; }
        if (await isAGuestIn(this.prisma, g.organizationId, { userId: p.userId, email: p.email, userEmail: p.user?.email })) { skip('a guest in that organisation'); continue; }
        if (awayUntilOn(leave.get(p.id), now)) { skip('on approved leave'); continue; }
        const phone = await theNumberOnRecord(this.prisma as any, g.organizationId, { userId: p.userId, email: p.user?.email ?? p.email });
        if (!phone) { skip('no WhatsApp number'); continue; }
        const number = WhatsAppService.normalize(phone);
        if (toldNumbers.has(number)) { skip('somebody else was told on the same number'); continue; }
        const optedOut = await this.whatsapp.hasOptedOut(phone);
        if (optedOut) { skip(optedOut); continue; }
        if (!(await this.whatsapp.aCheckInOpenTemplateIsApproved(g.organizationId))) { skip('no approved template on their organisation\'s own number'); continue; }
        told.add(who);
        toldNumbers.add(number);
        notTold.delete(who);
        const said = theCheckInIsOpen({ firstName: p.user?.firstName ?? null, label: g.label }, g.simplerWords);
        const went = await this.whatsapp.sendFor(g.organizationId, phone, said.text, { checkInId: ci.id, kind: said.kind, params: said.params });
        if (went?.sent) did.sent += 1;
        else if (isHeldForTheNight(went?.error)) did.heldUntilMorning += 1;
        else notTold.set(who, went?.error === NOT_TODAY ? 'already written to today' : (went?.error ?? 'not sent'));
      } catch (err: any) {
        skip('something failed');
        this.logger.warn(`Could not tell the person on check-in ${ci.id} they can check in on WhatsApp: ${err?.message}`);
      }
    }
    for (const why of notTold.values()) did.skipped[why] = (did.skipped[why] ?? 0) + 1;
    const skipped = Object.entries(did.skipped).map(([why, n]) => `${n} ${why}`).join('; ') || 'nobody';
    this.logger.log(`Everybody on a running check-in was told they can check in on WhatsApp: ${did.sent} sent, ${did.heldUntilMorning} held until the morning for quiet hours, skipped ${skipped}.`);
    await this.prisma.platformSetting
      .update({ where: { key: EVERYONE_TOLD_KEY }, data: { value: { startedAt: now.toISOString(), ...did } as any, updatedBy: 'the release' } })
      .catch((err: any) => this.logger.warn(`The count of who was told could not be kept: ${err?.message}`));
    return did;
  }
}
