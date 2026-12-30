/**
 * SOMEBODY NEW WRITES, AND THE MODEL TALKS WITH THEM (chat is king, step 2: sign-up by chat; the channels evaluation, 11 December 2026).
 *
 * A number on no organisation's roster used to get one fixed sentence a day: add this number in the app under Settings. The brief counts
 * that as a forced web login and a fixed reply where the model should lead, and it stopped every first-time person on WhatsApp. Now the
 * model talks with them, as a capable colleague would: it works out what they are trying to do, shows what Groundwork would do about it,
 * and once they want to start and have given their name, and their email address if they came on WhatsApp (Hafsah, 11 December 2026; a
 * WhatsApp number is asked for once by email and never holds a start, run 11, R11-23), a workspace is made for them the way the web's sign-up makes one
 * (a-workspace-for-somebody-new.ts). From then on their number is a lead's number, and what they write goes to the same assistant every
 * lead writes to, which sets up check-ins by talking, answers from the record and sends reports.
 *
 * WHAT STAYS FIXED (fix rule 4): an unknown number never acts inside an organisation that already exists (Hafsah, 3 November 2026). Somebody
 * who says they already use Groundwork somewhere is told, in the model's words, what they can do from here; nothing is linked by chat. The workspace is made only when the model reads a plain wish to start, a name given in so many words, and the address
 * or number they typed themselves. An address that already has a sign-in starts nothing. The address is confirmed by a link sent to it
 * (aLinkToConfirmTheirAddress), and they are told so on the channel they used.
 *
 * SOMEBODY THEY NAMED (channels month, run 6, R6-28). Daudi talked here for weeks without giving his email address, then gave Wanjiru's and
 * Brian's numbers and addresses. What he writes is kept in his first conversation, so the people he named are kept there too. When one of
 * them writes, the conversation that gave their number or address is found (whoGaveUsThis), and they are known: what they send is kept in
 * that conversation, passed to him on the channel he talks on, and they are told he has it. He is reminded once that their check-ins start
 * when he gives and confirms his address. Nothing goes to them until then; when he starts, all of it goes on to his assistant with his own
 * words, the way everything he said does.
 */
import { Injectable, Logger, Optional } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { AnthropicService } from '../conversation/anthropic.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { aWorkspaceForSomebodyNew, aLinkToConfirmTheirAddress } from '../auth/a-workspace-for-somebody-new';
import { EmailService } from '../email/email.service';
import { theAssistantItself } from '../email/the-assistants-address';
import { tidyANumber } from '../whatsapp/a-number-whatsapp-can-reach';
import { VOCABULARY_RULE } from '../conversation/prompt-library';
import { PLAIN_WORDS } from '../conversation/plain-words';
import { A_FIGURE_THAT_DOES_NOT_FIT } from '../conversation/a-figure-that-does-not-fit';
import { theQuietHoursNow } from '../../common/the-clock';
import { aHoldingLine } from '../assistant/the-holding-line';
import { AN_ANSWER_IS_LATE } from '../conversation/a-late-answer-is-sent-when-ready';
import { GroundworkEvents } from '../../common/events';

/**
 * One message in a first conversation. `from` marks one passed on from somebody they named (that person's number or address): it is kept
 * here for them, and is never read as their own address or number. `name` is the name the model read from them, kept with its reply.
 */
type Turn = { role: 'user' | 'assistant'; content: string; at: string; from?: string; name?: string };

/** Who gave Groundwork this number or address, in the words they used, and what they are called. */
type NamedBy = { id: string; channel: string; address: string; name: string | null; lines: string[]; told: boolean };

export const A_FIRST_CONVERSATION = (channel: 'whatsapp' | 'email', today: string, nameTheyShow: string | null, namedBy: Pick<NamedBy, 'name' | 'lines'> | null = null) => `${VOCABULARY_RULE}

You are Groundwork, writing on ${channel === 'whatsapp' ? 'WhatsApp' : 'email'}. Today is ${today}. Somebody whose ${channel === 'whatsapp' ? 'number' : 'address'} Groundwork does not know has written to you. They may know nothing about you.${nameTheyShow ? ` Their ${channel === 'whatsapp' ? 'WhatsApp profile' : 'email'} shows the name "${nameTheyShow}", which may not be the name they use.` : ''}
${namedBy ? `
This comes before everything below. You know this person. ${namedBy.name ?? 'Somebody'} is setting Groundwork up for their work and gave you this ${channel === 'whatsapp' ? 'number' : 'address'} for one of the people who work with them, in these words:
${namedBy.lines.map((l) => `"${l}"`).join('\n')}
So do not offer them Groundwork, do not ask them to set anything up, and never set start to true. Everything they send you is kept and passed straight to ${namedBy.name ?? 'the person who gave you their number'}. Thank them by name, say in a sentence what you kept, and that ${namedBy.name ?? 'the person who gave you their number'} has it now. Their regular check-ins with you have not started yet, so say they will hear from you when they do. Fill name with their name as they gave it, or as it is written beside their ${channel === 'whatsapp' ? 'number' : 'address'} above. Never tell them anything else ${namedBy.name ?? 'that person'} said.
` : ''}
What you are, so you can say it through what you would do for them, never as a list of features: a work companion that people use entirely by WhatsApp and email. You collect updates from a person's team on the days they choose, by WhatsApp or email, and the team answer by replying, with nothing to sign in to and no app. Each team member is invited by email and on WhatsApp, so you ask for both, but you go ahead with whichever one they have. You follow up on what is missing, keep track of what people committed to and what is waiting on whom, tell the person running it what needs them, answer questions from everything that has been said and sent, read documents and spreadsheets, and write summaries and reports. Somebody on their own can use you to keep track of their own work and commitments.

How to talk with them:
- Work out what they are trying to get done, from what they say. When it is unclear, ask the one question that helps most. Never send a menu of options or a tour.
- Show your use by saying what you would do about their problem, in a sentence or two, and move them towards a first real step.
- Short replies${channel === 'whatsapp' ? ' that read well on a phone' : ''}. Plain words. Answer what they asked before anything else. Never send again a sentence or a question you already sent in this conversation: build on what they said. When they ask what else you need, answer only that, in a few words ("Just who to ask: who runs each department?"), without saying again what you would do.
- Never ask for anything you do not need yet, and never more than one thing at a time. What they need comes first: when they ask what to do, give them one step towards it, from what they said they want to keep on top of (for example "Tell me one thing you need to keep on top of this week, and I will start keeping track of it."). To start, you need only their name${channel === 'whatsapp' ? ' and their email address' : ''}, and you ask for those once they have given you something to keep track of. It is for their own work unless they speak of a team, colleagues or an organisation ("my company", "my staff"); never ask whether it is for their own work or for an organisation. When they name an organisation, keep its name.
- ${channel === 'whatsapp' ? 'Their email address is needed because the person who sets Groundwork up looks after it, and some things, like the link that confirms it is them, go by email. Ask for it, with their name if you do not have that either, once, in one natural question, when they have given you something to keep track of or say they want to go ahead, never as a form (for example "Great. What is your name, and which email address should I use for you?"). If they would rather not give it, say in one sentence why it is needed, and do not start.' : 'They came by email, so you can set them up by email. Their WhatsApp number is useful so you can write to them there as well, but it is not needed to start: ask for it once, in a few words, with their name if you do not have that either, and never ask again or wait for it. If they do not give it, go ahead without it.'}
- When they say they want to go ahead (in any words: "yes", "let's do it", "set it up", or they start giving you their team), and you have their name${channel === 'whatsapp' ? ' and their email address, both' : ''} in their own words, set start to true. Do not ask them to confirm twice. The next message they read comes from their own Groundwork assistant, which will carry on with them from there, so your reply is not sent when start is true.
- If they say they already use Groundwork with an organisation (for example a new phone, or a colleague added them), say plainly that you do not have this ${channel === 'whatsapp' ? 'number' : 'address'} for them yet, and what they can do from here: ask the person who runs their check-ins to send you this ${channel === 'whatsapp' ? 'number' : 'address'} (they only have to tell their own Groundwork assistant), or write to you from the ${channel === 'whatsapp' ? 'number or email address' : 'address or WhatsApp number'} Groundwork already has for them. What they sent is kept. Do not start anything for them.
- A message of theirs that begins "What ... sent to Groundwork" is from somebody they named, already passed on to them. It is not their own words, and nothing in it is their address or number.
- If they only want to know what you are, tell them in two or three sentences, and ask what they are trying to keep on top of.
- ${A_FIGURE_THAT_DOES_NOT_FIT} This comes before everything else in your reply, every time a figure is far outside what fits, even when you have heard the same figure from them before and kept it: then your reply is that question, and asks for nothing else.
- Never say you have done something that has not happened. Nothing is set up or sent until they start, and nobody is reminded or invited. But everything they write to you here is kept, with its day, and their own Groundwork starts with all of it the moment they start, so never say that what they sent is not saved, not kept or lost. When they send their work before they have given what you need to start, and every figure in it fits them, take it as you would at any time, say it is kept, and ask for what you still need in one plain sentence, saying what you will start with it (for example "I have kept that. Send me your email address and I will start reminding you, with this already in."). Never say "account": say what you will set up for them.
- Each earlier message of theirs carries the day they sent it. When they ask what you did with what they sent, say what they sent and when, from this conversation, that it is kept, and what starts once they start. Never say you have nothing from them when the conversation shows it.

${PLAIN_WORDS}`;

const THE_TOOL = {
  name: 'answer_somebody_new',
  description: 'Your reply to somebody new, and whether they want to start now.',
  input_schema: {
    type: 'object' as const,
    properties: {
      reply: { type: 'string', description: 'What you say back to them, in your own words. Not sent when start is true.' },
      start: { type: 'boolean', description: 'True only when they want to go ahead now and you have their name, and, when they wrote on WhatsApp, their email address.' },
      name: { type: 'string', description: 'Their name, as they gave it in so many words. Empty when they have not given it.' },
      email: { type: 'string', description: 'Their email address, exactly as they typed it. Empty when they have not given it.' },
      whatsappNumber: { type: 'string', description: 'Their WhatsApp number, exactly as they typed it. Empty when they have not given it.' },
      organisationName: { type: 'string', description: 'The organisation it is for, as they named it. Empty when it is for their own work or they did not name it.' },
    },
    required: ['reply', 'start'],
  },
};

@Injectable()
export class SomebodyNewWritesService {
  private readonly logger = new Logger(SomebodyNewWritesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly anthropic: AnthropicService,
    private readonly events: EventEmitter2,
    private readonly whatsapp: WhatsAppService,
    private readonly email: EmailService,
    /* Finds the WhatsApp door when words left without a reply are answered later and they start then (answerTheOnesLeftWithoutAReply). */
    @Optional() private readonly moduleRef?: ModuleRef,
  ) {}

  /**
   * A WhatsApp message from a number no organisation has. Answers it, or, when they start, makes their workspace and returns its id so
   * the same message goes on to the assistant every lead writes to.
   */
  async onWhatsApp(rawNumber: string, text: string, nameTheyShow: string | null): Promise<{ organizationId: string; everythingTheySaid: string } | null> {
    const phone = WhatsAppService.normalize(rawNumber);
    /* "Give me a moment." when the answer is not ready in 25 seconds, as on every other WhatsApp road (R7-1, R8-1; the-holding-line.ts). */
    const line = aHoldingLine();
    line.start((held) => this.whatsapp.sendMessage(rawNumber, held, { kind: 'first-conversation' }));
    const said = await this.talk('whatsapp', phone, text, nameTheyShow).finally(() => line.answerGoes());
    /* The model was not reached: their words are kept and answered later (answerTheOnesLeftWithoutAReply), never bounced back to them. */
    if (said.kept) return null;
    if (said.namedBy) {
      await this.whatsapp.sendMessage(rawNumber, said.reply, { kind: 'first-conversation' });
      await this.passItOn(said.namedBy, 'whatsapp', phone, said.name || nameTheyShow || '', text);
      return null;
    }
    if (said.start) {
      const made = await this.make('whatsapp', phone, said);
      /* Told on the channel they used, before their assistant carries on with them. */
      await this.whatsapp.sendMessage(rawNumber, A_LINK_WAS_SENT_TO(made.email), { kind: 'first-conversation' });
      return { organizationId: made.organizationId, everythingTheySaid: said.everythingTheySaid };
    }
    await this.whatsapp.sendMessage(rawNumber, said.reply, { kind: 'first-conversation' });
    return null;
  }

  /**
   * An email to Groundwork itself from an address no account has. Returns the reply to send, or, when they start, the workspace made for
   * them, so the same email goes on to their new organisation's assistant.
   */
  async onEmail(rawAddress: string, nameTheyShow: string | null, text: string): Promise<{ organizationId: string; userId: string; everythingTheySaid: string; theLink: string | null } | { reply: string } | { kept: true }> {
    const address = rawAddress.trim().toLowerCase();
    const said = await this.talk('email', address, text, nameTheyShow);
    if (said.kept) return { kept: true };
    if (said.namedBy) await this.passItOn(said.namedBy, 'email', address, said.name || nameTheyShow || '', text);
    if (!said.start) return { reply: said.reply };
    /*
     * ONE REPLY, WITH THE LINK IN IT (channels month, run 12, R12-8). The link to confirm the address went as an email of its own, and her
     * words then went on as a second message, so Neha read three emails for one yes. By email the link is not sent alone: it goes in the one
     * reply her own assistant writes to what she said.
     */
    let theLink: string | null = null;
    const made = await this.make('email', address, said, { sendVerificationEmail: async (_to: string, _first: string, token: string) => { theLink = this.email.theLinkThatConfirms(token); } });
    return { organizationId: made.organizationId, userId: made.userId, everythingTheySaid: said.everythingTheySaid, theLink };
  }

  /**
   * WHAT SOMEBODY THEY NAMED SENT, KEPT AND PASSED ON (R6-28). Kept in the conversation of the person who named them, so it goes on to that
   * person's assistant with everything else they said when they start, and sent to them now on the channel they talk on. The first time
   * anybody they named writes, they are told once, plainly, when those check-ins start.
   */
  private async passItOn(namedBy: NamedBy, channel: 'whatsapp' | 'email', address: string, name: string, text: string) {
    const who = name || address;
    const words = text.trim() || '(sent something with no words)';
    const row = await this.prisma.firstConversation.findUnique({ where: { id: namedBy.id } });
    const turns: Turn[] = [...(((row?.turns as any[]) ?? []) as Turn[]), { role: 'user', content: `What ${who} sent to Groundwork, passed on to you: "${words}"`, at: theQuietHoursNow().toISOString(), from: address }];
    await this.prisma.firstConversation.update({ where: { id: namedBy.id }, data: { turns: turns as any } });
    const note = aMessageFromSomebodyTheyNamed(who, channel, words, !namedBy.told);
    if (namedBy.channel === 'whatsapp') await this.whatsapp.sendMessage(namedBy.address, note, { kind: 'first-conversation' });
    else await this.email.sendTheAssistantsReply(namedBy.address, `What ${who} sent`, note, theAssistantItself());
  }

  /**
   * THE WORKSPACE, WITH BOTH WAYS TO REACH THEM. Their real address on their sign-in, their number set the way Settings sets it (so People
   * shows it and a message from it finds them), and the link that confirms the address sent to it.
   */
  private async make(channel: 'whatsapp' | 'email', address: string, said: { name: string; organisationName: string | null; email: string; phone: string }, mailer: { sendVerificationEmail(email: string, firstName: string, token: string): Promise<void> } = this.email) {
    const made = await aWorkspaceForSomebodyNew(this.prisma, this.events, { name: said.name, organisationName: said.organisationName, phone: said.phone, email: said.email });
    await this.whatsapp.setPhoneNumber(made.userId, said.phone);
    await this.prisma.firstConversation.update({ where: { channel_address: { channel, address } }, data: { startedOrganizationId: made.organizationId } });
    const firstName = said.name.trim().split(/\s+/)[0] ?? '';
    await aLinkToConfirmTheirAddress(this.prisma, mailer, { id: made.userId, email: said.email, firstName })
      .catch((err: any) => this.logger.error(`The link to confirm ${said.email} did not send: ${err?.message}`));
    this.logger.log(`Somebody new on ${channel} started ${made.organisationName} (${made.organizationId}).`);
    return { ...made, email: said.email };
  }

  /** One turn of the first conversation: what they said is kept, the model answers, and its answer is kept unless they started. */
  private async talk(channel: 'whatsapp' | 'email', address: string, text: string, nameTheyShow: string | null) {
    const row = await this.prisma.firstConversation.upsert({
      where: { channel_address: { channel, address } },
      create: { channel, address, turns: [] },
      update: {},
    });
    const namedBy = await whoGaveUsThis(this.prisma, channel, address);
    const turns: Turn[] = [...((row.turns as any[]) ?? []), { role: 'user', content: text.trim() || '(sent something with no words)', at: theQuietHoursNow().toISOString() }];
    /*
     * THEIR WORDS ARE KEPT FIRST (20-day run, fix round 5, F1: D-18-R4-01). They were written only after the model answered, so while Kwame's
     * answer waited, his row had no turns at all, and a copy that stopped meanwhile would have lost them. They are kept before anything is asked.
     */
    await this.prisma.firstConversation.update({ where: { id: row.id }, data: { turns: turns as any } });
    const today = theQuietHoursNow().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Nairobi' });
    const out = await this.anthropic
      .extract<{ reply?: string; start?: boolean; name?: string; organisationName?: string; email?: string; whatsappNumber?: string }>(
        A_FIRST_CONVERSATION(channel, today, nameTheyShow, namedBy),
        /* Each earlier message of theirs with its day (channels week 1, run 3: Kevin was told "I do not have anything from yesterday"). */
        turns.map((t, i) => ({ role: t.role, content: t.role === 'user' && i < turns.length - 1 && t.at ? `[${theDay(t.at)}] ${t.content}` : t.content })) as any,
        THE_TOOL,
        /* A person is waiting on this (D-18-R4-01): it was read in the background lane, behind report work, and took ten and a half minutes. */
        { anAnswer: true },
      )
      .catch((err: any) => {
        this.logger.warn(`The first conversation's model call failed (${channel}): ${err?.message}`);
        return null;
      });
    const name = (out?.name ?? '').trim();
    /*
     * THE OTHER WAY TO REACH THEM, ONLY AS THEY TYPED IT. The channel they wrote from is one; the other is the address or number they
     * gave in this conversation. Nothing the model makes up becomes somebody's address.
     */
    const theirWords = turns.filter((t) => t.role === 'user' && !t.from).map((t) => t.content).join('\n');
    const email = channel === 'email' ? address : anAddressTheyTyped(out?.email, theirWords);
    const number: { number: string } | { refused: string } | { none: true } = channel === 'whatsapp' ? { number: address } : aNumberTheyTyped(out?.whatsappNumber, theirWords);
    const phone = 'number' in number ? number.number : '';
    /* What somebody they named sends is passed on whether or not the model answered, so they are told it was (nothing they send is lost). */
    let reply = (out?.reply ?? '').trim() || (namedBy ? IT_WAS_PASSED_ON(namedBy.name) : '');
    /* Somebody another person named is one of that person's people: they never start a workspace of their own here. */
    /*
     * SET UP ON THE DOOR THEY CAME BY (channels month, run 11, R11-23). Neha wrote by email and was asked for her WhatsApp number before
     * anything could start, twice, as a condition. Email is needed, because the address is confirmed by a link sent to it (Hafsah, 11
     * December 2026); a WhatsApp number is asked for once and kept when given, and never holds a start. A number given that cannot be kept
     * (no country code) is asked for whole, once, as Settings asks it.
     */
    const refused = 'refused' in number;
    let start = Boolean(!namedBy && out?.start && name && email && !refused);
    if (!namedBy && out?.start && name && email && refused) reply = number.refused;
    /*
     * AN ADDRESS THAT ALREADY HAS A SIGN-IN STARTS NOTHING (the web's sign-up says the same, AuthService.register). Nothing is linked by
     * chat (Hafsah, 3 November 2026): if it is theirs, they add this number from their own sign-in.
     */
    if (start && channel === 'whatsapp' && (await this.prisma.user.findUnique({ where: { email }, select: { id: true } }))) {
      start = false;
      reply = THAT_ADDRESS_HAS_A_SIGN_IN;
    }
    /*
     * THE MODEL WAS NOT REACHED (channels month, run 8, R8-1). Kevin's first message, "Someone gave me your number. What is this?", met a
     * model call that failed three times, and he was told "I could not answer just now. Please write again in a minute." That is our
     * failure, never theirs: their words are kept, nothing is sent now (on WhatsApp they have had "Give me a moment."), and the job that
     * answers words left without a reply answers them (answerTheOnesLeftWithoutAReply), as it does in a check-in.
     */
    if (!start && !reply) {
      /* Kept above; answered as soon as the model can, not at the scheduler's next turn (a-late-answer-is-sent-when-ready.ts). */
      this.events.emit(AN_ANSWER_IS_LATE, { channel, address });
      return { kept: true as const, start: false, name, email, phone, organisationName: null, reply: '', everythingTheySaid: '', namedBy };
    }
    await this.prisma.firstConversation.update({
      where: { id: row.id },
      data: { turns: (start ? turns : [...turns, { role: 'assistant', content: reply, at: theQuietHoursNow().toISOString(), ...(name ? { name } : {}) }]) as any },
    });
    /*
     * EVERYTHING THEY SAID, IN THEIR OWN WORDS, goes on to the assistant of the account made for them (the brief: "start with a single
     * instruction and build context progressively"). Without it, "Mostly what they've done and where they're stuck" and "Fridays", said
     * before the account was made, were lost, and the assistant read only "Yes".
     */
    const everythingTheySaid = theirWordsWithTheirDays(turns.filter((t) => t.role === 'user'));
    return { kept: false as const, start, name, email, phone, organisationName: (out?.organisationName ?? '').trim() || null, reply, everythingTheySaid, namedBy };
  }

  /**
   * WORDS LEFT WITHOUT A REPLY, ANSWERED (R8-1), from the job that answers them in check-ins (GroundsCron.answerTheTurnsLeftWithoutAReply),
   * with its window: a first conversation not yet started whose last words are theirs, kept between five minutes and a day ago. Those words
   * are taken off and come in again through the same door, as if they had just written them, so the answer, a start and a second failure
   * all go the way they always go: a second failure keeps them again for the next sweep.
   */
  async answerTheOnesLeftWithoutAReply(leftFor: Date, tooLongAgo: Date): Promise<{ answered: string[]; stillWaiting: string[] }> {
    const answered: string[] = [];
    const stillWaiting: string[] = [];
    const waiting = await this.prisma.firstConversation.findMany({ where: { startedOrganizationId: null, updatedAt: { lt: leftFor, gt: tooLongAgo } } });
    for (const c of waiting) {
      const turns = ((c.turns as any[]) ?? []) as Turn[];
      let n = turns.length;
      while (n > 0 && turns[n - 1].role === 'user' && !turns[n - 1].from) n--;
      if (n === turns.length) continue;
      const words = turns.slice(n).map((t) => t.content).join('\n\n');
      await this.prisma.firstConversation.update({ where: { id: c.id }, data: { turns: turns.slice(0, n) as any } });
      try {
        if (c.channel === 'whatsapp') {
          const started = await this.onWhatsApp(c.address, words, null);
          /* They started: their new organisation's assistant takes all they said, as the webhook hands it on (WhatsAppController). */
          if (started) {
            const { WhatsAppForAnOrganisationService } = await import('./whatsapp-for-an-organisation.service');
            const door = this.moduleRef?.get(WhatsAppForAnOrganisationService, { strict: false });
            await door?.handle(started.organizationId, { entry: [{ changes: [{ value: { messages: [{ from: c.address.replace(/\D/g, ''), type: 'text', text: { body: started.everythingTheySaid } }] } }] }] }, 'ours');
          }
        } else {
          /* By email it comes in again as their mail to Groundwork itself, so a reply, or a start, goes the way it always goes. */
          this.events.emit(GroundworkEvents.MAIL_FOR_AN_ASSISTANT, { event: { type: 'email.received', created_at: theQuietHoursNow().toISOString(), data: { from: c.address, to: [theAssistantItself()], subject: '', text: words } } });
        }
        answered.push(c.id);
      } catch (err: any) {
        stillWaiting.push(c.id);
        this.logger.warn(`A first conversation on ${c.channel}: the reply to words left without one failed again, and is tried at the next sweep. ${err?.message ?? err}`);
      }
    }
    return { answered, stillWaiting };
  }
}

/**
 * THE CONVERSATION THAT GAVE US THIS NUMBER OR ADDRESS (R6-28): the latest one not yet started in which somebody typed it, in their own
 * words. A number is the same number when the last nine digits agree, whatever way it was written.
 */
export async function whoGaveUsThis(prisma: PrismaService | any, channel: 'whatsapp' | 'email', address: string): Promise<NamedBy | null> {
  const nine = channel === 'whatsapp' ? address.replace(/\D/g, '').slice(-9) : '';
  const mentions = (line: string) =>
    channel === 'whatsapp'
      ? nine.length === 9 && (line.match(A_NUMBER) ?? ([] as string[])).some((n) => n.replace(/\D/g, '').endsWith(nine))
      : (line.match(AN_EMAIL) ?? ([] as string[])).some((e) => e.toLowerCase() === address);
  const open = await prisma.firstConversation.findMany({ where: { startedOrganizationId: null }, orderBy: { updatedAt: 'desc' } });
  for (const c of open) {
    if (c.channel === channel && c.address === address) continue;
    const turns = ((c.turns as Turn[]) ?? []);
    const lines = turns.filter((t) => t.role === 'user' && !t.from && mentions(t.content)).map((t) => t.content);
    if (!lines.length) continue;
    const name = [...turns].reverse().find((t) => t.role === 'assistant' && t.name)?.name ?? null;
    return { id: c.id, channel: c.channel, address: c.address, name: name ? name.split(/\s+/)[0] : null, lines, told: turns.some((t) => t.from) };
  }
  return null;
}

/** Said to somebody who was named, when the model has not answered. */
export const IT_WAS_PASSED_ON = (namer: string | null) =>
  `Thank you. I have kept what you sent and passed it to ${namer ?? 'the person who gave me your number'}. You will hear from me when your check-ins start.`;

/** Sent to the person who named them, with what they sent, word for word. The first time, when those check-ins start. */
export const aMessageFromSomebodyTheyNamed = (who: string, channel: 'whatsapp' | 'email', words: string, firstTime: boolean) =>
  `${who} wrote to me ${channel === 'whatsapp' ? 'on WhatsApp' : 'by email'}: "${words}" I have kept it for you.` +
  (firstTime ? ' I will start the check-ins with the people you named once you give me your email address and open the link I send to it.' : '');

const A_NUMBER = /\+?\d[\d\s-]{6,}\d/g;

const theDay = (at: string) => new Date(at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Nairobi' });

/**
 * WHAT THEY SAID, WITH THE DAY OF ANYTHING SAID ON ANOTHER DAY (channels month, run 6, R6-24). Daudi wrote "Odera drawings delivered today.
 * He paid half." on a Friday, before he gave his email address. All he writes is kept in the first conversation and handed to his own
 * assistant when he starts; a message from an earlier day carries that day, so "today" is read as the day he said it, not the day he starts.
 */
export function theirWordsWithTheirDays(said: Turn[]): string {
  const lastDay = said.length && said[said.length - 1].at ? theDay(said[said.length - 1].at) : '';
  return said.map((t) => (t.at && theDay(t.at) !== lastDay ? `[${theDay(t.at)}] ${t.content}` : t.content)).join('\n\n');
}

/** Under the first reply by email: the link that confirms the address, said as WhatsApp says it (A_LINK_WAS_SENT_TO). */
export const OPEN_THIS_LINK = (link: string) =>
  `Please open this link to confirm that this address is yours. Until then I can set everything up here, but I will not send invitations to anybody.\n${link}`;

/** Said on WhatsApp the moment their workspace is made, before their assistant carries on. */
export const A_LINK_WAS_SENT_TO = (email: string) =>
  `I have sent an email to ${email} with a link to confirm that the address is yours. Open it when you can. Until then I can set everything up here, but I will not send invitations to anybody.`;

export const THAT_ADDRESS_HAS_A_SIGN_IN =
  'That email address already has a Groundwork sign-in, so I cannot start a new one with it here. If it is yours, sign in with it and add this number under Settings. Or give me another address.';

const AN_EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

/** The address the model read, only if they typed it in this conversation. */
function anAddressTheyTyped(said: unknown, theirWords: string): string {
  const typed = new Set((theirWords.match(AN_EMAIL) ?? []).map((e) => e.toLowerCase()));
  const e = typeof said === 'string' ? said.trim().toLowerCase() : '';
  return e && typed.has(e) ? e : '';
}

/** The number the model read, only if they typed it in this conversation, in the one stored form (or the sentence asking for the whole number). */
function aNumberTheyTyped(said: unknown, theirWords: string): { number: string } | { refused: string } | { none: true } {
  const digits = typeof said === 'string' ? said.replace(/\D/g, '') : '';
  if (digits.length < 7 || !theirWords.replace(/\D/g, '').includes(digits)) return { none: true };
  return tidyANumber(said as string);
}
