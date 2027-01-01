import { InTheOrderTheyCame } from '../../common/in-the-order-they-came';
import { itLooksLikeItIsFor } from '../assistant/what-a-message-means-at-the-door';
import { answerFirst } from './answer-the-webhook-then-do-the-work';
import * as crypto from 'crypto';
import { Controller, Get, Post, Query, Body, Logger, ForbiddenException, Req, Res, Optional } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsAppService } from './whatsapp.service';
import { A_STOP_WORD, UNKNOWN_NUMBER_SAYING } from './a-message-outside-the-window';
import { theFirstTimeThisIsSaidTo, toldTheNumberIsNotLinkedOn } from './said-once-to-a-number';
import { WhatsAppForAnOrganisationService } from '../public-api/whatsapp-for-an-organisation.service';
import { SomebodyNewWritesService } from '../public-api/somebody-new-writes.service';
import { pickWasAsked, pickedOrganisation, anotherOrganisationNamed, whichOrganisationAsText, whatIsOpenInEach, anOrganisationSaid, A_SWITCH_WORD, type AnOrganisationTheyAreIn } from '../public-api/a-whatsapp-message-is-routed';
import { theOrganisationsZone } from '../../common/the-organisations-own-day';

/**
 * Inbound WhatsApp webhook. Meta calls GET once to verify the endpoint, then POSTs every inbound
 * message here. Both routes are unauthenticated by necessity — Meta cannot hold a Groundwork
 * session token — so each carries its own proof: GET is guarded by the shared verify token, and
 * POST verifies `X-Hub-Signature-256` over the raw body before a single field is read.
 *
 * THAT LAST SENTENCE USED TO READ "POST trusts Meta's payload shape (add X-Hub-Signature-256
 * verification before going live with real traffic)". The verification was implemented and this
 * comment was not updated, so an audit of the code found an unsigned webhook that had in fact been
 * signed for some time. A comment that understates the code is not harmless: it is what somebody
 * reads when deciding whether this endpoint is safe to expose.
 */
@Public()
@Controller('webhooks/whatsapp')
export class WhatsAppController {
  private readonly logger = new Logger(WhatsAppController.name);

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
    private whatsapp: WhatsAppService,
    private inbound: WhatsAppForAnOrganisationService,
    /* Somebody no organisation knows: a conversation led by the model, and their own workspace when they start (sign-up by chat). */
    @Optional() private somebodyNew?: SomebodyNewWritesService,
  ) {}

  /* Bare text, not the { success, data } envelope: Meta compares the body to the challenge byte for byte. Found 10 Sep 2026. */
  @Get()
  async verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: Response,
  ): Promise<void> {
    /* Saved in the back office first, then the server setting (groundworks-own-number.ts). */
    const expected = (await this.whatsapp.ours()).verifyToken;
    if (mode === 'subscribe' && expected && WhatsAppController.sameToken(token, expected)) {
      res.status(200).type('text/plain').send(challenge);
      return;
    }
    throw new ForbiddenException('That request could not be checked as coming from WhatsApp, so it was not accepted.');
  }

  /**
   * THE VERIFY TOKEN, COMPARED IN CONSTANT TIME. A plain === stops at the first wrong character, so
   * how long a refusal takes can say how much of a guess was right. Lengths first, because
   * timingSafeEqual throws on unequal lengths rather than answering false.
   */
  static sameToken(given: string | undefined | null, expected: string): boolean {
    if (typeof given !== 'string') return false;
    const a = Buffer.from(given, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  private readonly whichIsRead = new InTheOrderTheyCame();

  @Post()
  @Throttle({ global: { limit: 120, ttl: 60_000 } })
  async receive(@Req() req: RawBodyRequest<Request>): Promise<{ received: true }> {
    /**
     * SIGNATURE FIRST, BEFORE A SINGLE FIELD OF THE BODY IS READ.
     *
     * Everything below derives identity from `message.from` and then writes to that person's
     * private check-in as them, so the only safe place for this check is before any of it. Throws
     * on a missing secret, missing header or mismatch - see `verifySignature` for why fail-closed
     * is the right default here.
     */
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    await this.whatsapp.verifySignature(req.headers as Record<string, string | string[] | undefined>, raw);

    /**
     * AND NOT AT ALL WHEN THE CHANNEL IS OFF. The toggle and the credentials govern SENDING; this
     * makes them govern receiving too, so an unconfigured deployment has no live inbound path.
     */
    if (!(await this.whatsapp.isEnabled())) return { received: true };

    const body = req.body as any;
    await answerFirst(async () => {
    try {
      /*
       * ONE INBOUND HANDLER, NOT TWO. This route had its own routing body: an organisation-unscoped
       * identity lookup, the oldest open check-in picked in silence, every non-text message dropped,
       * no report on finish. The organisation handler is a superset on every axis that matters and the
       * only one whose identity lookup is tenant-scoped, so this route now does exactly two things of
       * its own - the shared-secret signature above, and working out WHICH organisation the sender
       * means - and hands the message to it. Fixes written once, not twice.
       */
      const message = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
      if (!message?.from) return { received: true };
      const fromNumber: string = message.from;
      const shown = (body?.entry?.[0]?.changes?.[0]?.value?.contacts?.[0]?.profile?.name ?? null) as string | null;
      /* Which organisation is read one message at a time for each number, so a slow reading never lets a later message past it. STOP waits for nothing. */
      const which = () => this.whichOrganisation(fromNumber, message, shown);
      const organizationId = A_STOP_WORD.test(message.text?.body ?? '') ? await which() : await this.whichIsRead.inTurn(WhatsAppService.normalize(fromNumber), null, which);
      /* Written to Groundwork's number, so every reply goes back on Groundwork's number (survey item 8). */
      if (organizationId) await this.inbound.handle(organizationId, body, 'ours');
    } catch (err: any) {
      /*
       * SILENCE IS THE ONE OUTCOME THIS CHANNEL CANNOT PRODUCE. A spent balance, a paused ground, an
       * already-complete check-in and a failed model call all throw with a sentence written for the
       * person - and this caught every one of them, logged it, and told the person nothing. The
       * sentence goes back to them; only if THAT send fails is it a log line.
       */
      const said = err?.response?.message ?? err?.message ?? 'Something went wrong on my side. Try again in a moment.';
      const to = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.from;
      const told = to ? await this.whatsapp.sendMessage(to, Array.isArray(said) ? said.join(' ') : String(said), { kind: 'refusal' }).catch(() => ({ sent: false })) : { sent: false };
      if (!told.sent) this.logger.error(`WhatsApp inbound handling failed and the person could not be told: ${err?.message}`);
    }
    }, (err) => this.logger.error(`WhatsApp inbound handling stopped: ${err?.message}`));
    return { received: true };
  }

  /**
   * WHICH ORGANISATION THE SENDER MEANS, READ BY THE MODEL FIRST (Hafsah, 10 December 2026: "It should be model first"). On one roster: that
   * one. On none: told how to be added. On more than one, the model reads the message beside the organisations, each told apart by when
   * they joined it, how many people are in it and what is open for them there (what-a-message-means-at-the-door.ts): "switch to Kestrel",
   * "try 1" and "the second one" move them; anything else goes to the one their messages go to. With none chosen yet, the one that has a
   * check-in open for them is used without asking; only when that does not settle it are they asked, and what they wrote is kept and
   * answered in the one they choose. With no model, a bare number answers the list and a bare "switch" asks again, as before.
   *
   * A REPLY, OR A BUTTON PRESSED, BELONGS TO WHAT IT ANSWERS (Hafsah's own test, 30 December 2026). Start on one organisation's opening was
   * answered in the organisation she had last written to, and naming the check-in she wanted did not move her, because this read neither the
   * message she had answered nor what is open in the others. The send record says which organisation a message of ours was about, and the
   * reading is given what is open in each. Where the words choose another place, the words win.
   */
  private async whichOrganisation(fromNumber: string, message: any, shown: string | null = null): Promise<string | null> {
    const orgs = await (this.whatsapp.whichOrganisationsWhereItWorks?.(fromNumber) ?? this.whatsapp.whichOrganisations(fromNumber));
    /*
     * ON NO ROSTER: A CONVERSATION, NOT A REFUSAL (sign-up by chat, 11 December 2026). The number still never acts inside an
     * organisation that exists; it is talked with, and gets its own workspace when the person starts (somebody-new-writes.service.ts).
     */
    if (orgs.length === 0) {
      if (this.somebodyNew) {
        const text: string = message?.type === 'text' ? (message.text?.body ?? '') : (message?.caption ?? message?.[message?.type]?.caption ?? '');
        const started = await this.somebodyNew.onWhatsApp(fromNumber, text, shown);
        if (!started) return null;
        /* The new account's assistant reads all they said before it was made, as one message of theirs. */
        if (message?.type === 'text' && message.text) message.text.body = started.everythingTheySaid;
        return started.organizationId;
      }
      if (await theFirstTimeThisIsSaidTo(this.prisma, fromNumber, toldTheNumberIsNotLinkedOn(), null)) await this.whatsapp.sendMessage(fromNumber, UNKNOWN_NUMBER_SAYING, { kind: 'refusal' });
      return null;
    }
    if (orgs.length === 1) return orgs[0].id;
    const phone = WhatsAppService.normalize(fromNumber);
    const kept: any = await this.prisma.whatsAppOrganisationPick.findUnique({ where: { phone } }).catch(() => null);
    /* The words of it, however they came: typed, written with a photo or a file, or said in a voice note, which is heard here first so that nothing
       of it is kept in an organisation it is not for. */
    const typed: string = message?.type === 'text' ? (message.text?.body ?? '') : '';
    const text: string = typed || (message?.[message?.type]?.caption ?? '') || (message?.type === 'audio' ? (await this.inbound.heardAtTheDoor?.(message, orgs.map((o) => o.id)).catch(() => null)) ?? '' : '');
    const listOffered = !!kept && pickWasAsked(kept.pickPendingAt);
    const current = kept?.organizationId && orgs.some((o) => o.id === kept.organizationId) ? kept.organizationId as string : null;
    const described = await this.whatEachIsLike(fromNumber, orgs);
    /* Each reply answers the message it is about, so the same words said again (the list asked for twice) are sent again. */
    const reply = (words: string, kind?: string) => this.whatsapp.sendMessage(fromNumber, words, { ...(kind ? { kind } : {}), ...(message?.id ? { answering: String(message.id) } : {}) } as any);
    const askWhich = async (held: any) => {
      const data = { pickPendingAt: new Date(), heldMessage: held ?? Prisma.DbNull };
      await this.prisma.whatsAppOrganisationPick.upsert({ where: { phone }, create: { phone, ...data }, update: data });
      /* A reply to what they just wrote, keyed by it, so asking again after another message is sent again (W11). */
      await reply(whichOrganisationAsText(described));
    };
    /*
     * Their messages go there from now, and the conversation goes on with what they sent: what they wrote before they were asked, or this
     * message where it says more than where to go, or else the check-in they named or the only one open. Two of the same name: which one is said
     * by when they joined it.
     */
    const moveTo = async (to: AnOrganisationTheyAreIn, held: any, checkInId: string | null = null, saysMore = false) => {
      const data = { organizationId: to.id, pickPendingAt: null, heldMessage: Prisma.DbNull };
      await this.prisma.whatsAppOrganisationPick.upsert({ where: { phone }, create: { phone, ...data }, update: data });
      const sameName = orgs.filter((o) => o.name.trim().toLowerCase() === to.name.trim().toLowerCase()).length > 1;
      const open = to.open ?? [];
      const next = held?.from ? held : saysMore ? message
        : checkInId || open.length === 1 ? { from: fromNumber, type: 'interactive', interactive: { list_reply: { id: checkInId ?? open[0].id } } }
          : open.length ? { from: fromNumber, type: 'text', text: { body: 'switch' } } : to.open ? null : { from: fromNumber, type: 'text', text: { body: 'Hi' } };
      await reply(`Thank you. Your messages now go to ${to.name}${sameName && to.joinedOn ? `, the one you joined on ${to.joinedOn}` : ''}. To change it, write "switch".${next || !to.open ? '' : ' Nothing is waiting for you there. What would you like to ask or tell me?'}`);
      if (!next) return;
      await this.inbound.handle(to.id, { entry: [{ changes: [{ value: { messages: [next] } }] }] }, 'ours');
    };

    /* What they replied to, or whose button they pressed, says where it is about unless their words say otherwise. */
    const answered = message?.context?.id ? await this.inbound.whatARepliedMessageWasAbout?.(String(message.context.id)).catch(() => null) : null;
    const goesTo = orgs.find((o) => o.id === answered?.organizationId)?.id ?? current;
    const looksLike = listOffered ? orgs.find((o) => o.id === kept?.heldMessage?.looksLike) ?? null : null;
    /* What it is, read beside where it goes, as if it stays where their messages go now (whatsapp-for-an-organisation.service readAheadIn). An answer to the list just sent moves them, so it is not. */
    if (typed && goesTo && !listOffered) void this.inbound.readAheadIn?.(goesTo, typed, { channel: 'whatsapp', from: fromNumber, repliesTo: typeof message.context?.id === 'string' ? message.context.id : null });
    const read = text && typeof (this.inbound as any).whatItMeans === 'function' ? await this.inbound.whatItMeans(text, {
      channel: 'whatsapp',
      organisations: described.map((o) => ({ id: o.id, said: anOrganisationSaid(o, described), open: o.open })),
      currentOrganisationId: goesTo,
      lastAsked: goesTo ? (looksLike ? itLooksLikeItIsFor(looksLike.name) : await this.inbound.whatWasLastSaidTo?.(goesTo, fromNumber).catch(() => null)) ?? null : null,
      listOffered: listOffered ? 'organisations' : null,
    }).catch(() => null) : null;
    const held = listOffered ? kept?.heldMessage : null;
    if (read) {
      if (read.means === 'which_are_mine') { await reply(whatIsOpenInEach(described, current)); return null; }
      if (read.means === 'switch_organisation') {
        const to = described.find((o) => o.id === read.organisationId);
        if (!to) { await askWhich(listOffered ? held : read.saysMore || !typed ? message : null); return null; }
        if (to.id === current && !listOffered) {
          if (read.checkInId || read.saysMore || !typed) return current;
          await reply(`Your messages already go to ${to.name}.`);
          return null;
        }
        /* News that only looks like it is for another of them: said which, and asked once, before any of it is kept there. */
        if ((read.saysMore || !typed) && !read.namesIt && !listOffered && message?.from && to.id !== goesTo) {
          const data = { pickPendingAt: new Date(), heldMessage: { ...message, looksLike: to.id } };
          await this.prisma.whatsAppOrganisationPick.upsert({ where: { phone }, create: { phone, ...data }, update: data });
          await reply(itLooksLikeItIsFor(to.name));
          return null;
        }
        /* A photo, a file or a voice note always holds something for that place. */
        await moveTo(to, held, read.checkInId, read.saysMore || !typed);
        return null;
      }
      /* Truly unclear: one question, and what they sent is held, kept nowhere, until they answer it. */
      if (read.whichIsUnclear && !answered?.organizationId) { await askWhich(message); return null; }
    } else {
      /* No model: a bare number answers a fresh list, and a bare "switch" asks again. */
      const picked = listOffered ? pickedOrganisation(text, described) : null;
      if (picked) { await moveTo(picked, held); return null; }
      if (current && A_SWITCH_WORD.test(text)) { await askWhich(null); return null; }
    }
    /* They wrote about something else, so the list is no longer the last thing asked, and a number after this is not an answer to it. */
    const theListIsPassed = async () => {
      if (listOffered) await this.prisma.whatsAppOrganisationPick.update({ where: { phone }, data: { pickPendingAt: null, heldMessage: Prisma.DbNull } });
    };
    /* What they replied to, or the button they pressed, was about one of the others; or, with no model, they named one: it goes there, and so does what they write next. */
    const other = orgs.find((o) => o.id === answered?.organizationId && o.id !== current) ?? (current && !answered?.organizationId && !read ? anotherOrganisationNamed(text, orgs, current) : null);
    if (other) {
      const data = { organizationId: other.id, pickPendingAt: null, heldMessage: Prisma.DbNull };
      await this.prisma.whatsAppOrganisationPick.upsert({ where: { phone }, create: { phone, ...data }, update: data });
      if (current) await reply(`This is about ${other.name}, so it goes there, and so does what you write next. Write "switch" to choose again.`);
      return other.id;
    }
    if (current) { await theListIsPassed(); return current; }
    const withSomethingOpen = described.filter((o) => (o.open ?? []).length > 0);
    if (withSomethingOpen.length === 1) { await theListIsPassed(); return withSomethingOpen[0].id; }
    /* What they wrote is kept, and answered in the organisation they choose. */
    await askWhich(message?.from ? message : null);
    return null;
  }

  /** For each organisation the number is in: when they joined it, how many people are in it, and the check-ins open for them there. Read from the record; a read that fails is left out, never guessed. */
  private async whatEachIsLike(fromNumber: string, orgs: { id: string; name: string }[]): Promise<AnOrganisationTheyAreIn[]> {
    /* Every read is its own, and one that fails is left out of the sentence, never guessed. */
    const read = <T>(f: () => Promise<T> | T, otherwise: T): Promise<T> => Promise.resolve().then(f).catch(() => otherwise);
    const places = await read(() => this.whatsapp.whoIsOnTheNumber(fromNumber), [] as Awaited<ReturnType<WhatsAppService['whoIsOnTheNumber']>>);
    return Promise.all(orgs.map(async (o) => {
      const here = places.find((p) => p.organization.id === o.id);
      const userId = here?.userId ?? null;
      const [membership, person, people, zone] = await Promise.all([
        userId ? read(() => this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId: o.id } }, select: { createdAt: true } }), null) : null,
        here?.personId ? read(() => this.prisma.person.findUnique({ where: { id: here.personId! }, select: { createdAt: true } }), null) : null,
        read(() => this.prisma.organizationMembership.count({ where: { organizationId: o.id } }), null as number | null),
        read(() => theOrganisationsZone(this.prisma as any, o.id), null as string | null),
      ]);
      const joined = membership?.createdAt ?? person?.createdAt ?? null;
      const open = here ? (await read<any[] | undefined>(() => this.inbound.whatIsOpenFor(o.id, { personId: here.personId ?? null, userId }), undefined))?.filter((c: any) => !c.keptOffThePhone).map((c: any) => ({ id: String(c.id), label: String(c.label) })) : undefined;
      return {
        ...o,
        joinedOn: joined ? new Date(joined).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: zone ?? 'Africa/Lagos' }) : null,
        people: typeof people === 'number' && people > 0 ? people : null,
        open,
      };
    }));
  }
}
