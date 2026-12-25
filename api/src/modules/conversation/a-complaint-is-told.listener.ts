import { Injectable, Logger, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { GroundworkEvents, type AssessmentReadyEvent } from '../../common/events';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { theAssessmentIn } from './the-assessment';
import { theDayInWords } from '../board/the-day-in-words';
import { whoHearsAComplaintAbout, theComplaintAsTheyReadIt, theComplaintsIn } from './a-complaint-about-the-lead';
import { createHash } from 'crypto';
import { wasItSent, itWent } from '../../common/the-one-outbox';

const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const squash = (t: string) => t.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const hash = (t: string) => createHash('sha1').update(t).digest('hex').slice(0, 16);
const nameOf = (u: any, given?: string | null) => [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim() || (given ?? '').trim();

/**
 * A COMPLAINT ABOUT THE LEAD REACHES WHOEVER HEARS IT (Hafsah, 3 November 2026), once, when the conversation's assessment is ready: by
 * email to the HR person, or each admin, who is neither the lead nor the person (a-complaint-about-the-lead.ts). Never to the lead.
 * When nobody hears it, nothing is sent; the person was told so in the conversation.
 *
 * TOLD TO EACH PERSON WHO HEARS IT, AT LEAST ONCE, AND NOT AGAIN (Halden quarter, R7-16). The assessment is read again each time a check-in
 * that was opened again closes, and since R7-14 the half-hourly sweep reads one mid-way, so a person who wrote in two bursts sent HR the
 * same complaint once a burst. Now each person who hears it is told each complaint once: after their own email went, a mark is kept in
 * the one outbox (OutboxClaim) for that person and that complaint, and a later read tells them only what they have no mark for. The mark
 * is written only after their send went, so a crash or a refused send means they are told at the next read, never that it is lost: a
 * rare second email is better than a complaint nobody heard. Somebody else who hears it is marked on their own send alone.
 *
 * WHICH COMPLAINT IT IS, without reading the model's wording, which changes from one read to the next: the lead it is about, and for
 * each message it came from, the message (its ConversationTurn id) and where in that message the person's own quoted words begin. So
 * a second complaint in a message already told is a different complaint, and is told. Only where their words are not in the message, or
 * it names no message, does their quoted wording stand in, which at worst tells it twice. Each message is one part, marked on its own
 * (R7-17): a complaint is told to somebody when any of its parts was, so a later read that also names a newer message for the same
 * complaint does not tell it again, and after a send every part of it is marked. The marks are read and written through the one
 * outbox's own helpers (wasItSent, itWent), never claimed before the send.
 */
@Injectable()
export class AComplaintIsToldListener {
  private readonly logger = new Logger(AComplaintIsToldListener.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly email?: EmailService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  @OnEvent(GroundworkEvents.ASSESSMENT_READY)
  async onAssessmentReady(event: AssessmentReadyEvent): Promise<{ told: number }> {
    try {
      const row: any = await (this.prisma as any).checkIn.findUnique({
        where: { id: event.checkInId },
        select: {
          sessionReport: true, completedAt: true,
          participant: { select: { userId: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } },
          ground: { select: { label: true, initiatorId: true, organizationId: true, initiator: { select: { firstName: true, lastName: true } }, organization: { select: { name: true } } } },
        },
      });
      const complaints = theComplaintsIn(theAssessmentIn(row?.sessionReport));
      if (!row || !complaints.length || !this.email) return { told: 0 };
      const people = await whoHearsAComplaintAbout(this.prisma, { organizationId: row.ground.organizationId, leadUserId: row.ground.initiatorId, personUserId: row.participant?.userId ?? null });
      if (!people.some((p) => p.email)) return { told: 0 };
      const parts = await this.thePartsOfEachComplaint(complaints, row.ground.initiatorId);
      const base = (this.config?.get<string>('resend.frontendUrl') || '').replace(/\/$/, '');
      const about = {
        personName: nameOf(row.participant?.user, row.participant?.nameGiven) || 'Somebody on the team',
        leadName: nameOf(row.ground.initiator) || 'their lead',
        checkIn: row.ground.label ?? null,
        organisation: row.ground.organization?.name ?? null,
      };
      let told = 0;
      for (const p of people) {
        if (!p.email) continue;
        /* What this person has not been told yet, each complaint once, in the order said. A complaint was told to them when any one of
           its parts was (R7-17): a later read that also names a newer message for it is still the same complaint. */
        const mark = (part: string) => `complaint-told|${event.checkInId}|${p.userId}|${part}`;
        const toTell: number[] = [];
        for (let i = 0; i < complaints.length; i++) {
          let toldBefore = false;
          for (const part of parts[i]) if (await wasItSent(this.prisma, mark(part))) { toldBefore = true; break; }
          if (!toldBefore) toTell.push(i);
        }
        const words = [...new Set(toTell.map((i) => complaints[i].says))];
        if (!words.length) continue;
        /* The day it was said, not the day the check-in closed (R7-17): the first of the complaints told now. */
        const saidAt = toTell.map((i) => complaints[i].saidAt).filter((d): d is string => !!d).sort()[0] ?? (row.completedAt ? String(row.completedAt) : null);
        const m = theComplaintAsTheyReadIt(p, { ...about, on: saidAt ? theDayInWords(new Date(saidAt)) : null, again: toTell.length < complaints.length }, words);
        const r = await this.email.sendTeamAlert(p.email, m.subject, m.lines.map(escape), 'Open Groundwork', `${base}/today`).catch(() => ({ sent: false }));
        if (!r?.sent) continue;
        told += 1;
        /* Marked only now that it went: every part of each complaint told. */
        for (const i of toTell) for (const part of parts[i]) await itWent(this.prisma, mark(part));
      }
      if (!told) this.logger.log(`Nobody was told a complaint in check-in ${event.checkInId} at this read: it was told before, or the mail did not go.`);
      return { told };
    } catch (err: any) {
      this.logger.warn(`A complaint in check-in ${event.checkInId} could not be told: ${err?.message ?? err}`);
      return { told: 0 };
    }
  }

  /**
   * The parts of each complaint, as above: for each message it came from, the lead it is about, the message, and where the person's words
   * begin in it.
   */
  private async thePartsOfEachComplaint(complaints: ReturnType<typeof theComplaintsIn>, leadUserId: string | null): Promise<string[][]> {
    const ids = [...new Set(complaints.flatMap((c) => c.messages.map((m) => m.turnId)).filter((x): x is string => !!x))];
    const turns = ids.length
      ? (((await Promise.resolve().then(() => (this.prisma as any).conversationTurn?.findMany?.({ where: { id: { in: ids } }, select: { id: true, content: true } })).catch(() => [])) ?? []) as any[])
      : [];
    const said = new Map(turns.map((t) => [String(t.id), squash(String(t.content ?? ''))]));
    const lead = leadUserId ?? 'the lead';
    return complaints.map((c) => {
      const own = squash(c.words || c.says);
      const parts = c.messages.map((m) => {
        const where = m.turnId ?? `message ${m.n}`;
        const at = m.turnId && c.words ? (said.get(m.turnId) ?? '').indexOf(squash(c.words)) : -1;
        return `${lead}|${at >= 0 ? `${where}@${at}` : `${where}#${hash(own)}`}`;
      });
      return parts.length ? parts : [`${lead}|#${hash(own)}`];
    });
  }
}
