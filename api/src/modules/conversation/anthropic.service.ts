import { HOW_A_COLLEAGUE_SAYS_IT, ONE_VOICE, WHAT_YOU_WERE_GIVEN } from './plain-words';
import { TheTwoLanes } from './a-person-never-waits-behind-a-report';
import { Injectable, Logger, OnApplicationBootstrap, ServiceUnavailableException } from '@nestjs/common';
import { A_CONNECTION_OPENS_WITHIN_MS, aConnectionOpensWithin, neverOpened } from './a-connection-opens-within';
import { THE_ENGINE_COULD_NOT_BE_REACHED } from './a-failed-open-says-the-right-thing-to-each-reader';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { whyThisModelIsNotAllowed } from './a-preview-model-has-no-data-terms';
import { withoutTheEmptyOnes } from './an-item-the-model-left-empty-is-not-an-item';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { theModelStandInIsOn, theStandInReply, THE_STAND_IN_READ_NO_FILE } from './a-stand-in-for-the-model';
import { TheFixedInstructions, asACachedAsk } from './the-fixed-instructions-are-cached';
import { THE_ONE_CALL_RUNS_ON, theModelProfile, TheModelProfile } from './the-model-profile';
import { theNewConversationIsForSomebody } from './the-lean-conversation';


/**
 * What the person in the check-in is allowed to be told when the engine fails.
 *
 * The provider's own error used to travel all the way to the browser. During a
 * real outage a clinic manager opening their check-in link was shown a Google
 * Cloud 403 naming our internal project and linking to a billing console - our
 * infrastructure, in front of a customer, at the exact moment they were being
 * asked to trust the product with an account of their work.
 *
 * The real error is logged in full, because we need it. What is returned says
 * what happened, says it is not their fault, and says their answers are safe -
 * which is the thing they will actually worry about.
 */
/**
 * A RATE LIMIT IS NOT AN OUTAGE, AND WAS BEING TREATED AS ONE.
 *
 * Driven through a twelve-session cohort with four people, the provider answered 429
 * RESOURCE_EXHAUSTED under sustained load and the session simply stopped: the person was told "The
 * conversation could not be reached just now", mid-check-in, and two of the four never finished
 * their remaining sessions. Nothing was broken and nothing was retried.
 *
 * A 429 says "not this second", which is the one error worth waiting out. Two retries with a short
 * backoff cover the burst that a team checking in on the same morning actually produces. Anything
 * else - a bad request, a missing key, a malformed tool - is not going to improve by being sent
 * again, and retrying it would turn one clear failure into three slow ones.
 */
export function worthWaitingOut(err: any): boolean {
  const status = err?.status ?? err?.code ?? err?.response?.status;
  if (status === 429 || status === 503) return true;
  const said = String(err?.message ?? '');
  /* Space OR underscore: the provider sends the status as RESOURCE_EXHAUSTED and the human message
     as "Resource exhausted. Please try again later." - the underscore form alone missed the real
     one, which is the message this whole thing exists for. Caught by the spec, not by reading it. */
  /*
   * A CALL THAT RAN OUT OF ITS OWN TIME IS NOT ASKED AGAIN (Msingi round 9, R9-12). It had been, on the reasoning that a slow call and a busy
   * one are the same fact from our side. They are not: a call cut off at its deadline already had the whole wait its kind of call is given,
   * so asking again costs that wait twice more. Measured on a real run: one rewrite of a five-person report took 17 to 30 minutes, because
   * a background read that ran out at five minutes was asked twice more. A busy answer (429, 503), a line that dropped and a provider that
   * said it is unavailable are still waited out; they come back in seconds.
   *
   * What a live stream does when it does not open, or stops before its first word, is its own (respondStream): nothing has been said,
   * its clocks are short, and a person is looking at the composer (Msingi round 4 and R6-1). Those deadlines say "did not open" and
   * "stalled", and are still asked again; a call that "timed out" is not.
   */
  /*
   * AND A LINE THAT DROPPED IS THE SAME (assessment test, 1 November 2026). One network blip at a setup's save failed the record and
   * the promise read with "fetch failed" within a second, and neither was asked again: 21 of the run's failures came from it. A
   * connection that dropped, reset or could not be found is not a bad request, so it is waited out like a busy one.
   */
  if (/^(ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|UND_ERR_\w+)$/.test(String(err?.code ?? err?.cause?.code ?? ''))) return true;
  return /resource[ _]exhausted|rate limit|too many requests|overloaded|unavailable|did not open|stalled|fetch failed|network|socket hang up|connection (?:reset|closed|refused)/i.test(said);
}

/**
 * WHAT WENT WRONG, WITH WHAT WAS UNDERNEATH IT (channels month, run 8). Node's fetch says only "fetch failed" and keeps the reason in
 * `err.cause` (a connect timeout, a reset socket, a lookup that failed), so the logs said nothing about why. Every model failure is logged
 * with the whole chain of causes, each with its code.
 */
export function whatWentWrong(err: any): string {
  const parts: string[] = [];
  for (let e = err, depth = 0; e && depth < 5; e = e.cause, depth++) {
    const code = e?.code ?? e?.errno;
    parts.push(`${code && !String(e?.message ?? '').includes(String(code)) ? `${code} ` : ''}${e?.message ?? String(e)}`);
  }
  return parts.join(', because ');
}

/** Short, and short enough that nobody is left staring at a composer. */
export const BACKOFF_MS = [800, 2500];

/**
 * A QUOTA THAT IS SPENT IS WAITED OUT FOR A MINUTE, WHEN NOBODY IS WAITING (fix round 2, C1: D-12-05, D-320A, D-360W, D-17-01). The
 * provider's quota is per minute ("TPM quota exhausted"), so a background read that met it tried twice more within three and a half seconds,
 * met it again, and failed; the record of what people said was then owed for five minutes and more, and every page and Ask said nothing had
 * come in. A background read that meets a spent quota waits 20 and then 45 seconds, about the rest of the minute, and keeps its place.
 * A person waiting still gets the short waits.
 */
export const A_SPENT_QUOTA_WAITS_MS = [20_000, 45_000];

/** How long to wait before try `i + 2`: none for a line that never opened, the rest of the minute for a spent quota nobody waits on. */
export function theWaitBeforeTry(i: number, err: any, inTheBackground: boolean): number {
  if (neverOpened(err)) return 0;
  return inTheBackground && theQuotaIsSpent(err) ? A_SPENT_QUOTA_WAITS_MS[i] : BACKOFF_MS[i];
}

/** Whether the provider said its quota is spent for now (429, "resource exhausted"), rather than that a line dropped. */
export function theQuotaIsSpent(err: any): boolean {
  const status = err?.status ?? err?.code ?? err?.response?.status;
  return status === 429 || /resource[ _]exhausted|quota|rate limit|too many requests/i.test(String(err?.message ?? ''));
}

/*
 * AN ANSWER THAT RAN OUT OF TIME IS ASKED ONCE MORE (channels month, run 7, R7-1). R9-12 stopped asking again a call that ran out of its
 * time, and what it measured was report rewrites: background reads of five and ten minutes, asked three times, so one rewrite took half an
 * hour with nobody waiting. A read a person waits on (an answer, 90 seconds) that runs out leaves them with nothing, and a hung line is
 * usually fine on the next try (Amani's came back in 15 seconds). So an answer's timeout is asked again once, on the same retry a dropped
 * line takes; a background read's still is not.
 *
 * EVERY READ A PERSON WAITS ON, NOT ONLY ASK'S (20-day run, fix round 5, F1: D-03-R4-03, Felix's "Yes that one" on day 18). Only Ask's
 * answer was asked again. A check-in turn (respond) and a fast read of a reply (extract, fast) that ran out at 45 seconds ended the turn at
 * once: Ruth's email answer got nothing, and Felix was told to send his yes again. "A person waits" is one fact, the same one that picks the
 * lane, and it decides this too.
 */
export async function tryAgainIfItIsJustBusy<T>(
  attempt: () => Promise<T>,
  onRetry?: (n: number, err: any) => void,
  aPersonIsWaiting = false,
  /** When nobody waits on it, a spent quota is waited out for the rest of the minute (A_SPENT_QUOTA_WAITS_MS). */
  inTheBackground = false,
): Promise<T> {
  let lastErr: any;
  let timedOutOnce = false;
  for (let i = 0; i <= BACKOFF_MS.length; i++) {
    try {
      return await attempt();
    } catch (err: any) {
      lastErr = err;
      const anAnswerRanOut = aPersonIsWaiting && !timedOutOnce && /timed out/i.test(String(err?.message ?? ''));
      if (anAnswerRanOut) timedOutOnce = true;
      if (i === BACKOFF_MS.length || !(worthWaitingOut(err) || anAnswerRanOut)) break;
      onRetry?.(i + 1, err);
      /* A connection that never opened is dead, not busy: it is tried again at once, on a fresh one (aConnectionOpensWithin). */
      await new Promise((r) => setTimeout(r, theWaitBeforeTry(i, err, inTheBackground)));
    }
  }
  throw lastErr;
}

export function engineUnavailable(err: any): ServiceUnavailableException {
  return new ServiceUnavailableException(THE_ENGINE_COULD_NOT_BE_REACHED);
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Groundwork house style: no em/en dashes, straight quotes only, no ellipsis
 * character, no non-breaking spaces, no double hyphens. The model tends to echo
 * en-dashes back (our own prompts contain "3-5 sentence" phrasing), so we
 * normalize every AI response at the output boundary. This text is shown to
 * customers in check-ins and reports.
 */
/**
 * A CONDITIONAL WITH NOTHING IN FRONT OF IT.
 *
 * The engine has a template it uses often and well: "Does the new hire know that is how you see the
 * role? And if so, how did you describe it to them?" - two halves of one fact, which the ONE
 * QUESTION RULE explicitly allows.
 *
 * About one time in four it drops the first half. Read on a real setup:
 *
 *   "That third one, the behavioural change, is often the hardest and the most important.
 *    And if so, how was that communicated?"
 *
 * "And if so" refers to nothing. The person is left working out what they were asked, in the one
 * exchange where the product is supposed to be the clearest thing in the room. Counted across 1,901
 * AI turns: three well-formed, one orphaned.
 *
 * The connective is dropped rather than the question repaired - inventing the missing half would be
 * writing somebody a question nobody asked. "How was that communicated?" is complete and loses
 * nothing. Only when there is no question before it in the same turn: where the first half IS
 * there, this leaves it exactly alone.
 */
export function noDanglingConditional(text: string): string {
  if (!text) return text;
  return text.replace(
    /(^|[.!?]\s+)(And |But |So )?[Ii]f so,\s*(\w)/g,
    (whole, before: string, _connective: string, firstLetter: string, at: number) => {
      /* A question mark anywhere before this is the other half doing its job. */
      if (text.slice(0, at + before.length).includes('?')) return whole;
      /* The word that followed "if so," now starts the sentence, so it is capitalised - otherwise
         dropping the connective leaves "That is the hardest one. how was that communicated?" */
      return before + firstLetter.toUpperCase();
    },
  );
}

/**
 * THE PUNCTUATION HALF OF THE HOUSE STYLE, FOR STRUCTURED OUTPUT.
 *
 * `houseStyle` runs on every conversational reply and never ran on `extract`, which is what writes
 * reports - so a report reached a customer reading "The consultant's advice about the November
 * budget cycle was noted as useful" with a curly apostrophe, and the sentence before it ended
 * "...it is in their own session.]" with a bracket that had no opener anywhere in the text.
 *
 * Only punctuation here, deliberately. `noDanglingConditional` rewrites a sentence, which is right
 * for a chat turn being read once and wrong to do silently to every string in a structured result -
 * some of those strings are enum values and identifiers.
 *
 * THE ORPHANED BRACKET IS REMOVED ONLY WHERE IT NEVER OPENED. A closing bracket with a matching
 * opener is somebody's parenthesis and stays exactly as written.
 */
export function justThePunctuation(text: string): string {
  if (!text) return text;
  let out = text
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')
    .replace(/--+/g, '-');
  for (const [open, close] of [['[', ']'], ['(', ')'], ['{', '}']] as [string, string][]) {
    const opens = out.split(open).length - 1;
    let closes = out.split(close).length - 1;
    while (closes > opens) {
      const at = out.lastIndexOf(close);
      if (at < 0) break;
      out = out.slice(0, at) + out.slice(at + 1);
      closes -= 1;
    }
  }
  return out;
}

/** Every string in a structured result, punctuation normalised, shape untouched. */
export function punctuationEverywhere<T>(value: T): T {
  if (typeof value === 'string') return justThePunctuation(value) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => punctuationEverywhere(v)) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = punctuationEverywhere(v);
    return out as T;
  }
  return value;
}

export function houseStyle(text: string): string {
  if (!text) return text;
  return noDanglingConditional(text)
    .replace(/[—–]/g, '-') // em/en dash -> hyphen
    .replace(/[“”]/g, '"') // curly double quotes -> straight
    .replace(/[‘’]/g, "'") // curly single quotes/apostrophes -> straight
    .replace(/…/g, '...') // ellipsis char -> three dots
    .replace(/ /g, ' ') // non-breaking space -> space
    .replace(/--+/g, '-'); // collapse double hyphens
}

// gemini-2.5-pro is a thinking model: reasoning tokens are drawn from the same
// budget as maxOutputTokens. Bound thinking so it cannot consume the whole
// budget and truncate the visible answer mid-sentence (observed in real
// transcripts, e.g. "...pipeline reviews. What" cut off cold).
//
// BOTH HALVES OF THAT ARE 2.5-ONLY (22 December 2026). The 3 and 4 models reject this field
// outright - "Thinking budget is not supported for this model. Use thinking level instead." (400) -
// and they do NOT draw reasoning from maxOutputTokens, so that ceiling bounds nothing. Every budget
// in this file therefore goes through thinkingFor(), which sends the field the model's own family
// accepts. GEMINI_THINKING_LEVEL (low, medium or high; low when unset) sets one level for every call on the 3 and 4 models.
const THINKING_BUDGET = 2048;

// Conversational turns (respond / respondStream) use a much smaller thinking budget.
// A chat reply does not need deep reasoning, and the 2048 budget was the dominant
// latency cost on live turns (20-37s): thinking tokens are generated before the
// visible answer, so they also block time-to-first-token. Report/synthesis (extract,
// which sets no explicit budget) and document vision (respondWithMedia) keep the
// deeper budget - a one-time spinner there is fine.
const CONVERSATION_THINKING_BUDGET = 256;

/**
 * A THINKING BUDGET, AS EACH MODEL TAKES IT. Every call says its budget in tokens and this is the one place it becomes the model's
 * setting, read from the model's profile (the-model-profile.ts): a number of tokens for the 2.x models, a level for gemini-4-neon,
 * which refuses a number (MINIMAL is refused too).
 */
export function thinkingFor(model: string, budget: number): { thinkingBudget: number } | { thinkingLevel: ThinkingLevel } {
  if (theModelProfile(model).thinking === 'tokens') return { thinkingBudget: Math.min(budget, theModelProfile(model).thinksAtMost) };
  /* The same level for every call: low, the floor these models serve, unless the operator raises it. Their thinking is billed as output with
     nothing bounding it: report synthesis on gemini-4-neon billed 12,000 to 18,000 thinking tokens for an answer of 600 to 2,500 (22 December 2026). */
  const set = process.env.GEMINI_THINKING_LEVEL?.toUpperCase();
  return { thinkingLevel: set && set in ThinkingLevel ? (set as ThinkingLevel) : ThinkingLevel.LOW };
}

/**
 * THINKING NEVER TAKES THE ANSWER'S ROOM (the 20-day rebuild on 3ec7c5025: on a check-in of 31 items the risk writer thought all 32,768
 * tokens of its room twice and wrote nothing, so no risks were kept). Thinking is drawn from the room the answer has, and a read that set
 * no budget took the model's own, which stops only at the room. Every read now thinks at most the room less what its answer needs: a
 * quarter of the room at least, more as the request is longer (about four characters a token), and at most half.
 */
export function theThinkingThatLeavesRoom(room: number, requestChars: number, asked?: number): number {
  const theAnswer = Math.min(Math.floor(room / 2), Math.max(Math.floor(room / 4), Math.ceil(requestChars / 4)));
  return Math.min(asked ?? Infinity, room - theAnswer);
}

/*
 * HOW LONG ANYBODY WAITS is the model's own, in its profile (the-model-profile.ts): a turn, a small read, Ask's answer, a background
 * read and a workbook. A call that runs out of time is cut off and not asked again (worthWaitingOut). The five constants that held
 * these, sized for gemini-2.5 and left at 20 seconds for a live turn on gemini-4-neon, are gone.
 */
/** How long a stream that has opened may go quiet between chunks: a stall, on any model, and not a model's setting. */
export const A_CHUNK_WAITS = 30_000;

/**
 * A promise with a clock on it, and the clock is always cleared.
 *
 * Written out rather than inlined because the version that leaks is the one that looks right: a
 * `Promise.race` against a bare `setTimeout` keeps the timer alive after the race is won, and in a
 * chat that is one dangling timer per answer.
 */
export async function withADeadline<T>(work: Promise<T>, ms: number, whatFailed: string, stop?: AbortController): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          /* THE CALL IS STOPPED, NOT ONLY STOPPED WAITING FOR (Msingi R6-7, R7-11): a call cut off at its deadline kept its connection
             open, so under quota pressure the hung ones piled up beside the retry that replaced them. Its request is aborted. */
          stop?.abort();
          reject(new Error(`${whatFailed} after ${Math.round(ms / 1000)}s`));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** ONE VOICE FOR EVERY CALL (R12-20): the rule is added once to instructions that do not already hold it, as PLAIN_WORDS does. */
export function withOneVoice(systemPrompt: string): string {
  const s = String(systemPrompt ?? '');
  const missing = [ONE_VOICE, WHAT_YOU_WERE_GIVEN, HOW_A_COLLEAGUE_SAYS_IT].filter((r) => !s.includes(r));
  return missing.length ? [s, ...missing].join('\n\n') : s;
}

@Injectable()
export class AnthropicService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AnthropicService.name);
  private client: GoogleGenAI;
  /** A client for each other region a model in use answers in, made when it is first asked. */
  private elsewhere = new Map<string, GoogleGenAI>();
  private model: string;
  /** A local browser test's stand-in for the model (a-stand-in-for-the-model.ts). Never on in production. */
  private readonly standIn: boolean;
  /** What a person in a conversation talks to: the reports model's profile names it (aPersonTalksTo). */
  private conversationModel: string;
  /** The profile of each model in use (the-model-profile.ts): every region, thinking form, room and wait is read from these. */
  private reports: TheModelProfile;
  private talking: TheModelProfile;
  /** The engine's fixed rules, cached once per text and sent by name (the-fixed-instructions-are-cached.ts). */
  /** A person never waits behind a report: background calls take turns, a call somebody waits on never does (a-person-never-waits-behind-a-report.ts). */
  private theLanes?: TheTwoLanes;
  private get lanes(): TheTwoLanes {
    return (this.theLanes ??= new TheTwoLanes());
  }
  private readonly fixedInstructions = new TheFixedInstructions(() => this.client.caches as any, () => this.conversationModel, (s) => this.logger.warn(s));

  constructor(private config: ConfigService) {
    this.standIn = theModelStandInIsOn();
    if (this.standIn) this.logger.warn('THE MODEL STAND-IN IS ON (GROUNDWORK_MODEL_STAND_IN=fixed-questions): no model is called; every reply is a fixed question. Local test only.');
    const inlineJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
    if (inlineJson) {
      const keyPath = path.join(os.tmpdir(), 'gcp-service-account.json');
      fs.writeFileSync(keyPath, inlineJson, { encoding: 'utf8' });
      process.env.GOOGLE_APPLICATION_CREDENTIALS = keyPath;
    } else {
      process.env.GOOGLE_APPLICATION_CREDENTIALS = path.resolve(process.cwd(), 'credentials/service-account.json');
    }

    this.model = this.config.get<string>('gemini.model') || 'gemini-2.5-pro';
    /*
     * A PREVIEW MODEL SITS OUTSIDE THE DATA PROCESSING TERMS. See
     * a-preview-model-has-no-data-terms.ts — Google's Service Specific Terms exclude Pre-GA
     * Offerings from the Cloud Data Processing Addendum, and the model is one environment variable.
     * Refused loudly at boot rather than logged: a deployment processing check-ins outside the DPA
     * should not start, and a warning in a log is a thing nobody reads until afterwards. The model a
     * person talks to is named by this one's profile, and every profile's is a model we have terms
     * for (the-model-profile.spec.ts).
     */
    const notAllowed = whyThisModelIsNotAllowed(this.model) ?? whyThisModelIsNotAllowed(THE_ONE_CALL_RUNS_ON);
    if (notAllowed) throw new Error(`Refusing to start: ${notAllowed}`);
    /* A model with no profile does not start: nothing would know its region, thinking form, room or waits (the-model-profile.ts). */
    this.reports = theModelProfile(this.model);
    this.conversationModel = this.reports.aPersonTalksTo;
    this.talking = theModelProfile(this.conversationModel);
    this.client = this.buildClient();
  }


  /**
   * A fresh client. Held in one place so it can be REBUILT, which is the whole
   * point of the recovery below.
   */
  /** The longest deadline any model call has: the client's ceiling and the transport's stream timeouts (aConnectionOpensWithin) are this one value. */
  get theLongestCall(): number {
    return Math.max(...[this.reports, this.talking, theModelProfile(THE_ONE_CALL_RUNS_ON)].map((p) => p.waits.aWorkbook));
  }

  private clientIn(region: string): GoogleGenAI {
    if (region === this.reports.region) return this.client;
    const there = this.elsewhere.get(region) ?? this.buildClient(region);
    this.elsewhere.set(region, there);
    return there;
  }

  private buildClient(region = this.reports.region): GoogleGenAI {
    return new GoogleGenAI({
      vertexai: true,
      project: this.config.get<string>('gemini.projectId') || 'groundwork-500011',
      location: region,
      /* EVERY CALL HAS A CEILING, ONE OWNER FOR IT (Msingi round 9): the health check and extract()'s two retries had none, and one
         hung socket held the night's jobs, and with them the whole test clock, for nine hours. The client stops any call at the longest
         wait either profile allows; calls with a shorter deadline of their own still stop at theirs. */
      httpOptions: { timeout: this.theLongestCall },
    });
  }

  /**
   * A long-lived client can die while the process stays healthy.
   *
   * Observed twice in a 12-session run: after roughly 250 conversations every
   * AI call from the running app failed, while a brand new process on the same
   * credentials worked immediately. Process-local, so not quota and not the
   * network - most likely a pooled connection or a credential held inside the
   * client. Meanwhile /health kept returning "ok", because it never made an AI
   * call, so nothing would have alerted in production.
   *
   * Rather than guess at the cause, recover from it: after a few consecutive
   * failures, throw the client away and build a new one. Any single call can
   * still fail; what must not happen is the engine staying dead until someone
   * notices by hand.
   */
  private consecutiveFailures = 0;
  private static readonly REBUILD_AFTER_FAILURES = 3;
  private lastRebuildAt: Date | null = null;

  private noteSuccess() {
    this.consecutiveFailures = 0;
  }

  /**
   * ONE LINE FOR EVERY MODEL CALL, WITH WHAT IT WAS AND HOW LONG IT TOOK (standards, Speed: the number of AI calls per reply is measured).
   * Run 12's 47 slow replies could be counted only by their phases, because a call that succeeded left no trace (R12-21).
   */
  private aCallTook(what: string, startedAt: number, letInAt = startedAt, used?: { thoughtsTokenCount?: number; candidatesTokenCount?: number } | null) {
    this.logger.log(`A model call, ${what}, took ${Date.now() - letInAt} ms${letInAt > startedAt ? ` after ${letInAt - startedAt} ms in the queue` : ''}${used ? `, thinking ${used.thoughtsTokenCount ?? 0} tokens and writing ${used.candidatesTokenCount ?? 0}` : ''}.`);
  }

  private noteFailure(where: string, err: unknown) {
    this.consecutiveFailures++;
    if (this.consecutiveFailures >= AnthropicService.REBUILD_AFTER_FAILURES) {
      this.logger.error(
        `${this.consecutiveFailures} consecutive AI failures (${where}). Rebuilding the client - a stale client is the known failure mode here.`,
      );
      this.client = this.buildClient();
      this.elsewhere.clear();
      this.lastRebuildAt = new Date();
      this.consecutiveFailures = 0;
    }
  }

  /**
   * THE PROBE RUNS FROM INSIDE, ON A CLOCK, AND WRITES DOWN WHAT IT SAW.
   *
   * /health/ai used to make the real call on every request. That kept the lesson below and opened
   * the model budget to anyone on the internet, because the route sits outside every guard. Now the
   * same call happens here every five minutes - and once at boot, so a monitor is not told "no
   * probe yet" for the first five minutes of every deploy - and the route reads the record.
   */
  private lastProbe: { ok: boolean; at: Date; latencyMs: number; error?: string } | null = null;
  private static readonly PROBE_EVERY_MS = 5 * 60_000;

  async onApplicationBootstrap() {
    if (!(await aConnectionOpensWithin(A_CONNECTION_OPENS_WITHIN_MS, this.theLongestCall).catch(() => false))) this.logger.warn('Node keeps its fetch dispatcher somewhere new, so a connection that does not open still waits the default ten seconds.');
    this.probeTheEngine().catch((err) => this.logger.warn(`First engine probe failed to run: ${err?.message}`));
  }

  @Cron('*/5 * * * *', { timeZone: 'UTC' })
  async probeTheEngine(): Promise<void> {
    const result = await this.healthCheck();
    this.lastProbe = { ok: result.ok, at: new Date(), latencyMs: result.latencyMs, ...(result.error ? { error: result.error } : {}) };
    if (!result.ok) this.logger.error(`Engine probe failed: ${result.error ?? 'empty response'}`);
  }

  /**
   * What the last probe saw, for /health/ai. Not ok when the probe failed, has not run, or is more
   * than two intervals old - a stale "ok" is the exact thing the original incident taught us not to
   * trust.
   */
  lastProbeOutcome(): { ok: boolean; probedAt: Date | null; ageMs: number | null; latencyMs: number | null; model: string; models: { conversation: string; reports: string }; lastRebuildAt: Date | null; error?: string } {
    const common = { model: this.model, models: this.modelsInUse(), lastRebuildAt: this.lastRebuildAt };
    if (!this.lastProbe) return { ok: false, probedAt: null, ageMs: null, latencyMs: null, ...common, error: 'no probe has completed yet' };
    const ageMs = Date.now() - this.lastProbe.at.getTime();
    const stale = ageMs > 2 * AnthropicService.PROBE_EVERY_MS;
    return {
      ok: this.lastProbe.ok && !stale,
      probedAt: this.lastProbe.at,
      ageMs,
      latencyMs: this.lastProbe.latencyMs,
      ...common,
      ...(stale ? { error: `last probe is ${Math.round(ageMs / 60_000)} minutes old` } : this.lastProbe.error ? { error: this.lastProbe.error } : {}),
    };
  }

  /**
   * Is the engine actually reachable RIGHT NOW, from THIS process?
   *
   * Deliberately makes a real call. A health check that does not touch the model
   * cannot tell you the model is unreachable, which is exactly how this went
   * unnoticed. Called by the probe above and nothing else: an inbound request
   * must never be what triggers a model call on an unguarded route.
   */
  private async healthCheck(): Promise<{ ok: boolean; latencyMs: number; model: string; models: { conversation: string; reports: string }; lastRebuildAt: Date | null; error?: string }> {
    const started = Date.now();
    if (this.standIn) return { ok: true, latencyMs: 0, model: this.model, models: this.modelsInUse(), lastRebuildAt: this.lastRebuildAt, error: 'the model stand-in is on (local test only); no model was called' };
    try {
      /*
       * ON THE CONVERSATION MODEL, THE CHEAPER OF THE TWO WE USE (3 November 2026). Both are reached through one
       * client, project and region, so one answer from either proves both are up. The one call's model may be in another region, so it is
       * asked too, where anybody has the one call; this was a reports-model call
       * with thinking, every five minutes, and now it is the conversation turn's own setting. Real headroom still: a
       * tiny cap would make a working engine report unhealthy.
       */
      const answers = await Promise.all([this.conversationModel, ...(theNewConversationIsForSomebody() ? [THE_ONE_CALL_RUNS_ON] : [])].map((model) => this.clientIn(theModelProfile(model).region).models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: 'Reply with the single word: ok' }] }],
        config: { maxOutputTokens: 1024, thinkingConfig: thinkingFor(model, theModelProfile(model).thinksOnATurn) },
      })));
      const ok = answers.every((res) => !!res?.text);
      if (ok) this.noteSuccess();
      else this.noteFailure('healthCheck', new Error('empty response'));
      return { ok, latencyMs: Date.now() - started, model: this.model, models: this.modelsInUse(), lastRebuildAt: this.lastRebuildAt };
    } catch (err: any) {
      this.noteFailure('healthCheck', err);
      return {
        ok: false,
        latencyMs: Date.now() - started,
        model: this.model,
        models: this.modelsInUse(),
        lastRebuildAt: this.lastRebuildAt,
        error: String(err?.message ?? err).slice(0, 300),
      };
    }
  }

  /**
   * Streaming variant of respond(). Yields answer text deltas as they arrive.
   * Each delta is passed through houseStyle() so nothing un-normalized reaches
   * the user live. Every banned character we normalize is a single code point
   * (em/en dash, curly quote, ellipsis, nbsp), so it cannot be split across two
   * chunks - per-delta sanitizing is safe for those. The only straddle-sensitive
   * rule is the "--" collapse; the caller still applies houseStyle() once to the
   * accumulated text at the end, which catches a double hyphen split across deltas.
   */
  async *respondStream(systemPrompt: string, history: ChatTurn[]): AsyncGenerator<string, void, unknown> {
    systemPrompt = withOneVoice(systemPrompt);
    if (this.standIn) { yield theStandInReply(history); return; }
    const contents = history.map((t) => ({
      role: t.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: t.content }],
    }));
    const cached = this.fixedInstructions.for(systemPrompt);
    /*
     * A STREAM THAT NEVER ARRIVES USED TO WAIT FOR EVER.
     *
     * `respond()` has had a ninety-second ceiling since the hour every model call failed while
     * /health said ok. This one, the path the chat actually uses, had none - not on opening the
     * stream and not between chunks. Watched live: an answer typed into a check-in sat for over ten
     * minutes with the dots still going, because nothing was ever going to give up.
     *
     * Two clocks, because there are two ways to hang. One on opening the stream, and one between
     * chunks - a stream that opens and then stalls halfway through a sentence never trips a total
     * budget that a long healthy answer would also trip. Both throw, and a throw is something the
     * caller can say out loud. Waiting is not.
     */
    /*
     * AND AN OPENING THAT RAN OUT OF TIME IS ASKED AGAIN, as every other call is (Msingi round 4, 2 December 2026: Baraka's first setup
     * turn did not open in 45 seconds, and setup, which unlike the check-in had no second try, showed him an error). Nothing has been
     * said yet when it is asked again, so the person only ever sees the one reply.
     */
    /*
     * AND A REPLY THAT NEVER COMES IS ASKED AGAIN, NOT ONLY ONE THAT DID NOT OPEN (Msingi round 6, R6-1: Baraka's first spend-setup message
     * was read, the stream opened, and no answer came; he was told "The conversation could not be reached just now", and sending it again
     * worked). Until the first word of the answer has gone out nothing has been said, so a stream that stalls, or ends, before it is asked
     * again, by the same policy as every other call. Once a word has gone out, a stall is said as a failure: asking again would say it twice.
     */
    const open = (stop: AbortController) => withADeadline(
      this.client.models.generateContentStream({
        model: this.conversationModel,
        ...this.withTheFixedInstructions(systemPrompt, contents, cached),
        config: { abortSignal: stop.signal, ...this.theSystemOrTheCache(systemPrompt, cached), maxOutputTokens: this.talking.room.aTurn, thinkingConfig: thinkingFor(this.conversationModel, this.talking.thinksOnATurn) },
      }).catch((err: any) => {
        /* A cache Gemini no longer has is forgotten, and this reply is asked the plain way. */
        if (!cached) throw err;
        this.fixedInstructions.forget(cached.name);
        this.logger.warn(`respondStream() with the cached instructions failed (${err?.message ?? err}); asking with them whole.`);
        return this.client.models.generateContentStream({ model: this.conversationModel, contents, config: { abortSignal: stop.signal, systemInstruction: systemPrompt, maxOutputTokens: this.talking.room.aTurn, thinkingConfig: thinkingFor(this.conversationModel, this.talking.thinksOnATurn) } });
      }),
      this.talking.waits.aTurn,
      'Gemini respondStream() did not open',
      stop,
    );
    /*
     * A CHUNK OF THE ANSWER WENT MISSING, MID-SENTENCE, AND WAS SAVED THAT WAY.
     *
     * Read off a real transcript: "That's a strong,waiting more than an hour in September" and "a
     * named on-call person published by Friday each week." A clause and an opening quote mark are
     * gone. Nothing in the join drops text; the only line here that discards a part is the one that
     * skips `thought` parts, and a thinking model interleaves thought and answer parts on one
     * stream. A part flagged thought that arrives AFTER the answer has started is not the model
     * thinking, whatever the flag says, and skipping it is how a sentence loses its middle.
     *
     * So thought parts are skipped only until the first answer text has been seen. From then on a
     * part with text is answer.
     */
    const done = this.lanes.aPersonStartsWaiting();
    try {
    for (let attempt = 0; ; attempt += 1) {
      let answerHasBegun = false;
      const stop = new AbortController();
      try {
        const stream = await open(stop);
        const chunks = (stream as AsyncIterable<unknown>)[Symbol.asyncIterator]();
        for (;;) {
          const next = await withADeadline(chunks.next(), A_CHUNK_WAITS, 'Gemini respondStream() stalled mid-answer', stop);
          if (next.done) break;
          const parts = (next.value as any)?.candidates?.[0]?.content?.parts ?? [];
          for (const part of parts) {
            if (part?.thought && !answerHasBegun) continue;
            if (part?.text) {
              answerHasBegun = true;
              yield houseStyle(part.text as string);
            }
          }
        }
        if (!answerHasBegun) throw new Error('Gemini respondStream() stalled: it ended before any answer');
        return;
      } catch (err: any) {
        if (answerHasBegun || attempt >= BACKOFF_MS.length || !worthWaitingOut(err)) throw err;
        this.logger.warn(`respondStream() gave no answer (${err?.message ?? err}); asking again, try ${attempt + 2}.`);
        await new Promise((r) => setTimeout(r, BACKOFF_MS[attempt]));
      }
    }
    } finally {
      done();
    }
  }

  /**
   * THE ENGINE'S FIXED RULES, SAID ONCE (the-fixed-instructions-are-cached.ts). Whoever composes a conversation's prompt names the part
   * of it that is the same for every reply of its kind; it is cached in the background, and from then on a reply whose prompt starts
   * with it sends only the rest.
   */
  keepTheFixedInstructions(fixed: string): void {
    /* A model with no explicit cache (gemini-4-neon, R77) is sent the instructions whole, and is not asked to cache them on every reply. */
    if (this.standIn || !this.talking.caches) return;
    this.fixedInstructions.keep(fixed);
  }
  private withTheFixedInstructions(systemPrompt: string, contents: { role: string; parts: { text: string }[] }[], cached: { fixed: string } | null) {
    return { contents: cached ? asACachedAsk(systemPrompt, cached.fixed, contents) : contents };
  }
  private theSystemOrTheCache(systemPrompt: string, cached: { name: string } | null): { systemInstruction?: string; cachedContent?: string } {
    return cached ? { cachedContent: cached.name } : { systemInstruction: systemPrompt };
  }

  /** For logs and the health page. */
  modelsInUse() {
    return { conversation: this.conversationModel, reports: this.model, ...(theNewConversationIsForSomebody() ? { theOneCall: THE_ONE_CALL_RUNS_ON } : {}) };
  }

  /**
   * `options` is for callers that need a steadier answer than the default sampling gives, such as
   * the pattern detector's confirming call (see the-detector-read-twice.ts and the long comment
   * above `temperature` in extract() for why this is opt-in, not a change to what anybody already
   * gets). Every existing caller passes nothing and keeps the model's own default behaviour.
   */
  async respond(systemPrompt: string, history: ChatTurn[], options: { /** The new conversation's own (THE_ONE_CALL_RUNS_ON), as in extract(). */ model?: string; temperature?: number; seed?: number } = {}): Promise<string> {
    systemPrompt = withOneVoice(systemPrompt);
    if (this.standIn) return theStandInReply(history);
    const contents = history.map((t) => ({
      role: t.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: t.content }],
    }));

    let res: Awaited<ReturnType<typeof this.client.models.generateContent>>;
    const startedAt = Date.now();
    const theModel = options.model ?? this.conversationModel;
    const profile = options.model ? theModelProfile(options.model) : this.talking;
    /* The cache is the usual model's, in its region: no other model can be given it. */
    const cached = options.model ? null : this.fixedInstructions.for(systemPrompt);
    /* A 429 under load is "not this second", not an outage - see tryAgainIfItIsJustBusy. The
       deadline sits inside the retry, so each try is its own request with its own clock; a try
       that ran out of its whole time is not asked again (worthWaitingOut). */
    try {
      res = await this.lanes.aPersonWaits(() => tryAgainIfItIsJustBusy(
        (stop = new AbortController()) => withADeadline(
          this.clientIn(profile.region).models.generateContent({
            model: theModel,
            ...this.withTheFixedInstructions(systemPrompt, contents, cached),
            config: {
              abortSignal: stop.signal,
              ...this.theSystemOrTheCache(systemPrompt, cached),
              maxOutputTokens: profile.room.aTurn,
              thinkingConfig: thinkingFor(theModel, profile.thinksOnATurn),
              ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
              ...(options.seed !== undefined ? { seed: options.seed } : {}),
            },
          }),
          profile.waits.aTurn,
          'Gemini respond() timed out',
          stop,
        ),
        (n, err) => this.logger.warn(`respond() busy (${whatWentWrong(err)}); retry ${n}`),
        /* A turn is always read while a person waits, so a turn that ran out of time is asked once more (fix round 5, F1). */
        true,
      ));
      this.noteSuccess();
      this.aCallTook('respond', startedAt, startedAt, res.usageMetadata);
    } catch (err: any) {
      /* A cache Gemini no longer has is forgotten, and the reply is asked once more with the instructions whole. */
      if (cached) {
        this.fixedInstructions.forget(cached.name);
        this.logger.warn(`respond() with the cached instructions failed (${err?.message ?? err}); asking with them whole.`);
        return this.respond(systemPrompt, history, options);
      }
      this.logger.error(`respond() Gemini call failed: ${whatWentWrong(err)}`);
      this.noteFailure('respond', err);
      throw engineUnavailable(err);
    }

    const text = res.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('').trim() ?? '';
    if (!text) {
      throw engineUnavailable(new Error('AI returned an empty response'));
    }
    return houseStyle(text);
  }

  /**
   * Multimodal call: send Gemini a piece of raw media (image, PDF-as-image,
   * etc.) alongside a text prompt in the same turn. Used for document
   * assessment - Gemini can read images and PDFs directly rather than going
   * through separate OCR/parsing libraries.
   */
  async respondWithMedia(systemPrompt: string, prompt: string, media: { mimeType: string; base64: string }): Promise<string> {
    systemPrompt = withOneVoice(systemPrompt);
    if (this.standIn) return THE_STAND_IN_READ_NO_FILE;
    let res: Awaited<ReturnType<typeof this.client.models.generateContent>>;
    try {
      res = await tryAgainIfItIsJustBusy(
        (stop = new AbortController()) => withADeadline(
          this.client.models.generateContent({
            model: this.model,
            contents: [{
              role: 'user',
              parts: [
                { inlineData: { mimeType: media.mimeType, data: media.base64 } },
                { text: prompt },
              ],
            }],
            config: { abortSignal: stop.signal, systemInstruction: systemPrompt, maxOutputTokens: this.reports.room.aRead, thinkingConfig: thinkingFor(this.model, THINKING_BUDGET) },
          }),
          /* A document read is bigger than a chat turn and nobody is watching a composer for it. */
          this.reports.waits.aBackgroundRead,
          'Gemini respondWithMedia() timed out',
          stop,
        ),
        (n, err) => this.logger.warn(`respondWithMedia() busy (${whatWentWrong(err)}); retry ${n}`),
      );
    } catch (err: any) {
      this.logger.error(`respondWithMedia() Gemini call failed: ${whatWentWrong(err)}`);
      throw engineUnavailable(err);
    }
    const text = res.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('').trim() ?? '';
    if (!text) throw engineUnavailable(new Error('AI returned an empty response'));
    return houseStyle(text);
  }

  /**
   * How long an answer may be and how long it is waited for, from the profile of the model that answers. A whole report from a year
   * of documents (`long`) has the model's full room; a small read while a person waits (`fast`) a turn's; every other read the room
   * for its thinking as well as its answer, since gemini-4-neon thinks about six thousand tokens on a report and at 8,192 every report
   * ran out before the tool was called (run 5, 28 November 2026). A read of a hundred accounts (`patient`) is waited for as a workbook.
   */
  private theRoomAndTheWait(p: TheModelProfile, o: { fast?: boolean; long?: boolean; patient?: boolean; anAnswer?: boolean; notWorthALongWait?: boolean }): { room: number; wait: number } {
    const room = o.long ? p.room.aLongRead : o.fast ? p.room.aReading : p.room.aRead;
    const wait = o.anAnswer || o.notWorthALongWait ? p.waits.anAnswer : o.long || o.patient ? p.waits.aWorkbook : o.fast ? p.waits.aReading : p.waits.aBackgroundRead;
    return { room, wait };
  }

  /**
   * WORK IT OUT, DON'T GUESS IT (the documents test of 24 November 2026). A workbook's value is in its arithmetic: a summary that misses
   * rows, a figure typed in that is in no ledger, a line over its budget. A model reading a sheet as words can only guess at those, so here
   * it is given the sheets as files and Gemini's own code execution, and it decides what to add up and check. What it ran and what came
   * back are returned with its words, so every figure keeps its working. It can cause nothing outside the sandbox the provider runs.
   */
  async workItOut(systemPrompt: string, question: string, files: { name: string; mimeType: string; text: string }[]): Promise<{ said: string; workings: string[] }> {
    systemPrompt = withOneVoice(systemPrompt);
    if (this.standIn) return { said: '', workings: [] };
    let res: Awaited<ReturnType<typeof this.client.models.generateContent>>;
    try {
      res = await this.lanes.inTheBackground(() => tryAgainIfItIsJustBusy(
        (stop = new AbortController()) => withADeadline(
          this.client.models.generateContent({
            model: this.model,
            contents: [{ role: 'user', parts: [...files.map((f) => ({ inlineData: { mimeType: f.mimeType, data: Buffer.from(f.text, 'utf8').toString('base64') } })), { text: question }] }],
            config: { abortSignal: stop.signal, systemInstruction: systemPrompt, maxOutputTokens: this.reports.room.aRead, tools: [{ codeExecution: {} }] },
          }),
          this.reports.waits.aWorkbook,
          'Gemini workItOut() timed out',
          stop,
        ),
        (n, err) => this.logger.warn(`workItOut() busy (${whatWentWrong(err)}); retry ${n}`),
        false,
        true,
      ));
    } catch (err: any) {
      this.logger.error(`workItOut() Gemini call failed: ${whatWentWrong(err)}`);
      this.noteFailure('extract', err);
      throw engineUnavailable(err);
    }
    const parts: any[] = res.candidates?.[0]?.content?.parts ?? [];
    const said = parts.map((p) => p.text ?? '').join('').trim();
    const workings: string[] = [];
    for (const p of parts) {
      if (p.executableCode?.code) workings.push(`Ran:\n${String(p.executableCode.code).trim()}`);
      if (p.codeExecutionResult?.output) workings.push(`Got:\n${String(p.codeExecutionResult.output).trim()}`);
    }
    return { said, workings };
  }

  /**
   * `thinkingBudget` is for the small, live extractions: the Setup turn pulls a handful of typed
   * fields out of a short conversation while a person waits, and with the model's default budget
   * that pull took longer than the reply it followed (28s observed, against 2s for the reply).
   * Report synthesis leaves it unset, and thinks as deeply as leaves its answer room (theThinkingThatLeavesRoom).
   *
   * A `fast` read thinks as much as a conversation turn does unless its caller says otherwise (3 November
   * 2026). Measured on one check-in: the suggested answers, the session plan and Ask's reading of a
   * question each ran on the fast model with its own default thinking, 500 to 1,800 tokens of it, and took
   * 2 to 12 seconds while a person waited. A fast read is a small one by definition.
   */
  async extract<T = any>(
    systemPrompt: string,
    history: ChatTurn[],
    tool: { name: string; description: string; input_schema: any },
    /** `anAnswer`: Ask's answer from the record, a read a person waits on that is bigger than a chat turn; it waits as the profile says an answer does. */
    /** `theRecord`: the read that puts what somebody said on the record; `aPersonWaits`: a read a reply waits for (the brief's subjects and
        frame: Grace's first answer waited 21 minutes behind pattern reads for one, D-01-R25-02). Neither ever queues.
        `nothingWaitsForIt`: a read no page, reply or report waits for (the patterns): let in after the rest of the background work. */
    /** `model`: the new conversation's own (THE_ONE_CALL_RUNS_ON), with its region, room and waits. Nothing else names one. */
    options: { model?: string; thinkingBudget?: number; fast?: boolean; patient?: boolean; long?: boolean; temperature?: number; seed?: number; anAnswer?: boolean; theRecord?: boolean; aPersonWaits?: boolean; nothingWaitsForIt?: boolean; notWorthALongWait?: boolean } = {},
  ): Promise<T | null> {
    /* The stand-in finds nothing, as a model that found nothing would. */
    if (this.standIn) return null;
    systemPrompt = withOneVoice(systemPrompt);
    const contents = history.map((t) => ({
      role: t.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: t.content }],
    }));

    const profile = options.model ? theModelProfile(options.model) : options.fast ? this.talking : this.reports;
    const { room, wait } = this.theRoomAndTheWait(profile, options);
    const thinkingBudget = theThinkingThatLeavesRoom(room, systemPrompt.length + history.reduce((n, t) => n + String(t.content ?? '').length, 0), options.thinkingBudget ?? (options.fast ? this.talking.thinksOnATurn : undefined));
    /*
     * ONE WAY THIS READ IS ASKED (Msingi round 9, R9-12). The first try and both second tries below are the same request, with the same
     * model, room, thinking and clock. The second tries used to be bare calls with no deadline and the reports model whatever the first
     * used, so a hung one waited for as long as the socket held.
     */
    const theModel = options.model ?? (options.fast ? this.conversationModel : this.model);
    /* Same treatment as respond(): an extraction lost to a burst is a report built from less. */
    /*
     * THIS ONE HAD NO CEILING AT ALL. `respond` and `respondWithMedia` each carried ninety
     * seconds and this carried nothing, so a hung extraction waited for as long as the socket
     * held - and some extractions run while a person is mid-check-in, not in the background.
     *
     * `fast` is the live one, pulled out while somebody waits, so it gets the short ceiling the
     * chat uses. Everything else is a report or a record read and gets the longer one.
     */
    /* In its lane: a read somebody waits on starts at once, a background one waits its turn before its clock starts (a-person-never-waits-behind-a-report.ts).
       The read that puts what was said on the record is one somebody waits on: Ask's answer waits for it (the 21 December demo run, slowness). */
    const aPersonWaits = !!(options.fast || options.anAnswer || options.theRecord || options.aPersonWaits);
    const lane = <R>(work: () => Promise<R>) => (options.theRecord ? this.lanes.theRecordIsRead(work) : aPersonWaits ? this.lanes.aPersonWaits(work) : this.lanes.inTheBackground(work, options.nothingWaitsForIt));
    let letInAt: number | undefined;
    const ask = () => lane(() => (letInAt = Date.now(), tryAgainIfItIsJustBusy((stop = new AbortController()) => withADeadline(this.clientIn(profile.region).models.generateContent({
        model: theModel,
        contents,
        config: {
          abortSignal: stop.signal,
          systemInstruction: systemPrompt,
          /* A patient read is a big one: eight thousand tokens is not a hundred organisations laid
             out in ten sections, and a truncated tool call comes back as an empty object. */
          maxOutputTokens: room,
          /*
           * TEMPERATURE, WHICH NO CALLER SETS, AND THE MEASUREMENT THAT SAYS SO.
           *
           * Added to answer a fair question: a lead should get the same judgement twice from the
           * same record, so would a lower temperature make the judgement steadier? Measured the
           * only way that settles it - the same material, five samples, at the model's default
           * and at zero, on five scenarios, scoring both how alike the answers were AND whether
           * they still reached the right answer:
           *
           *   scenario         default: alike / right      temperature 0: alike / right
           *   loans                38% / 5 of 5                35% / 5 of 5
           *   pip                  45% / 3 of 5                57% / 0 of 5
           *   contractreview       49% / 5 of 5                47% / 5 of 5
           *   workplan             41% / 1 of 5                56% / 0 of 5
           *   renewal              31% / 5 of 5                43% / 5 of 5
           *
           * Consistency rose about seven points. Correctness fell from 19 of 25 to 15 of 25, and
           * on the performance-plan scenario the five answers became MORE alike and all five
           * wrong: at zero it converged on "they are working to two different targets" every
           * time, and stopped saying the target was never written down, which is the finding.
           *
           * A steadier wrong answer is worse than a varying right one, so nothing sets this. The
           * option stays because it is what made the measurement possible; anybody switching it
           * on owes the same two columns, not just the first.
           */
          ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
          ...(options.seed !== undefined ? { seed: options.seed } : {}),
          thinkingConfig: thinkingFor(theModel, thinkingBudget),
          tools: [{ functionDeclarations: [this.convertTool(tool)] }],
          toolConfig: {
            functionCallingConfig: {
              mode: 'ANY' as any,
              allowedFunctionNames: [tool.name],
            },
          },
        },
      }), wait, 'Gemini extract() timed out', stop), (n, err) => this.logger.warn(`extract() busy (${whatWentWrong(err)}); retry ${n}`), aPersonWaits, !aPersonWaits)));
    let res: Awaited<ReturnType<typeof this.client.models.generateContent>>;
    const startedAt = Date.now();
    try {
      res = await ask();
      this.aCallTook(`extract(${tool?.name})`, startedAt, letInAt, res.usageMetadata);
    } catch (err: any) {
      /* Named by its tool and its size: a refusal of the request itself ("Request contains an invalid argument") says nothing of which of the
         twenty-six reads it was, and for a month the only trace of the assessment's was the provider's own sentence. */
      this.logger.error(`extract(${tool?.name}, a request of ${JSON.stringify(tool?.input_schema ?? {}).length} characters of shape) Gemini call failed: ${whatWentWrong(err)}`);
      this.noteFailure('extract', err);
      throw engineUnavailable(err);
    }

    let fnCall = res.candidates?.[0]?.content?.parts?.find((p: any) => p.functionCall);

    /**
     * ONE RETRY WHEN THE MODEL DOES NOT CALL THE TOOL, AND HERE IS WHAT IT COST
     * NOT TO HAVE ONE.
     *
     * On a live twelve-session run, the CLOSING synthesis - the one that writes
     * the closing tiers, the end states and closingComplete - failed on exactly
     * this: the model returned prose instead of calling emit_report. One attempt,
     * no retry, the listener logged the error, and the ground's report kept its
     * mid-ground state permanently. Nothing told anybody, and the report looks
     * finished.
     *
     * The tool config is `mode: 'ANY'` with a single allowed name, so a missing
     * call is not the model disagreeing with the request - it is a transient
     * failure of the kind a second attempt fixes. Retrying once is the cheapest
     * honest fix, and it is at the seam rather than at the twelve call sites.
     *
     * One retry, not a loop: if the second attempt also comes back as prose,
     * something about the request is wrong and hammering it would just spend
     * money on the same answer.
     */
    /* Why there was no call, from the answer itself: how it finished and what it spent thinking and writing against the room it had. */
    const why = (r: typeof res) => `it finished with ${r.candidates?.[0]?.finishReason ?? 'no reason given'}, having thought ${r.usageMetadata?.thoughtsTokenCount ?? 0} tokens and written ${r.usageMetadata?.candidatesTokenCount ?? 0} of a room of ${room}, reading ${r.usageMetadata?.promptTokenCount ?? 0}`;
    let last = res;
    if (!fnCall?.functionCall) {
      this.logger.warn(`extract(): model did not call tool ${tool.name} (${why(res)}). Trying once more.`);
      try {
        const again = await ask();
        fnCall = again.candidates?.[0]?.content?.parts?.find((p: any) => p.functionCall);
        last = again;
      } catch (err: any) {
        this.logger.error(`extract() retry failed: ${err.message}`);
        this.noteFailure('extract', err);
      }
    }

    /*
     * PROSE THAT IS THE ANSWER IS THE ANSWER. Twenty-four discovery accounts, read in chunks of six:
     * on half the chunks the model wrote the eight lists as a JSON block in a text part instead of
     * calling the tool, twice, and the direction came back null (rerun, 20 Sep 2026). If what came
     * back parses and carries the tool's required fields, it is taken as the call it should have been.
     */
    if (!fnCall?.functionCall) {
      const asText = this.theJsonInTheText(res, tool);
      if (asText) {
        this.logger.warn(`extract(): tool ${tool.name} was answered as JSON text; taking it as the call.`);
        fnCall = { functionCall: { name: tool.name, args: asText } } as any;
      }
    }

    if (!fnCall?.functionCall) {
      this.logger.warn(`extract(): model did not call tool ${tool.name} on either attempt (the second time ${why(last)})`);
      return null;
    }
    // Enum values are passed through untouched - only schema.type is uppercased.
    const args = fnCall.functionCall.args;
    if (args === null || args === undefined) {
      this.logger.warn(`extract(): tool ${tool.name} returned null/undefined args`);
      return null;
    }

    /*
     * AND ITEMS WITH NOTHING IN THEM ARE NOT ITEMS. See
     * an-item-the-model-left-empty-is-not-an-item.ts for the live report this was found on: three
     * headed cards on somebody's own report with no words under any of them.
     *
     * Asked again once when it happens, because the same request answered correctly on every
     * reproduction - so a second attempt is likely to have the content, and the count is the only
     * signal there is that the first one did not. Then whichever answer we keep is cleaned, so a
     * page can never be handed an item it has to draw and has nothing to draw.
     */
    /*
     * PUNCTUATION NORMALISED HERE, at the one boundary every structured result passes through.
     * `houseStyle` has always run on conversational replies and never on this, which is what writes
     * reports - see justThePunctuation for the two defects that reached a customer's report.
     */
    const first = withoutTheEmptyOnes(punctuationEverywhere(args) as T);
    if (first.dropped === 0) return first.value;
    /*
     * Only when cleaning took a whole array with it. A stray empty item among real ones costs the
     * reader nothing once it is gone, and this retry is a second call to the slowest step there is.
     */
    if (!first.emptiedAnArray) {
      this.logger.warn(`extract(): dropped ${first.dropped} empty item(s) from ${tool.name}; the rest stand.`);
      return first.value;
    }

    this.logger.warn(
      `extract(): tool ${tool.name} returned ${first.dropped} item(s) with nothing in them. Asking once more.`,
    );
    try {
      const cleaner = await ask();
      const retryArgs = cleaner.candidates?.[0]?.content?.parts?.find((p: any) => p.functionCall)?.functionCall?.args;
      if (retryArgs) {
        const second = withoutTheEmptyOnes(punctuationEverywhere(retryArgs) as T);
        /* The better of the two, not simply the newer: a retry that is emptier is not an improvement. */
        if (second.dropped < first.dropped) return second.value;
      }
    } catch (err: any) {
      this.logger.warn(`extract(): the retry for empty items failed: ${err?.message ?? err}`);
    }
    return first.value;
  }

  /** A JSON object in the text parts of a response that has the tool's required fields, or null. */
  private theJsonInTheText(res: any, tool: { input_schema?: any }): Record<string, unknown> | null {
    const text = (res?.candidates?.[0]?.content?.parts ?? [])
      .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
      .join('\n');
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try {
      const parsed = JSON.parse(text.slice(start, end + 1));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const required: string[] = Array.isArray(tool?.input_schema?.required) ? tool.input_schema.required : [];
      return required.every((k) => k in parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  private convertTool(tool: { name: string; description: string; input_schema: any }) {
    /*
     * A TOOL WITH NO NAME IS A CALL THAT CAN NEVER SUCCEED.
     *
     * Gemini answers `tools[0].function_declarations[0].name: [REQUIRED_FIELD_MISSING]` and the
     * whole extraction fails - every time, for as long as that caller exists. Seen repeatedly in a
     * real run's logs, where the only trace was the provider's own error and nothing said which of
     * the twenty-six extractions it belonged to.
     *
     * Thrown here rather than sent, with the description in the message, because the failure then
     * names its own caller instead of arriving as an anonymous 400 from somebody else's API.
     */
    if (!tool?.name?.trim()) {
      throw new Error(
        `extract() was given a tool with no name, so the call could never succeed. Description: "${tool?.description ?? '(none)'}".`,
      );
    }
    return {
      name: tool.name,
      description: tool.description,
      parameters: this.convertSchema(tool.input_schema),
    };
  }

  private convertSchema(schema: any): any {
    if (!schema || typeof schema !== 'object') return schema;
    const out: any = {};
    // JSON Schema allows a union type (["string","null"]) to mean nullable.
    // Gemini wants a single scalar type plus a nullable flag, and calling
    // toUpperCase() on the array threw - which silently killed the whole
    // extraction. Dependency extraction used union types, so "waiting on" never
    // populated from a real conversation.
    if (Array.isArray(schema.type)) {
      const nonNull = schema.type.filter((t: any) => t !== 'null');
      if (nonNull.length) out.type = String(nonNull[0]).toUpperCase();
      if (schema.type.includes('null')) out.nullable = true;
    } else if (typeof schema.type === 'string') {
      out.type = schema.type.toUpperCase();
    }
    if (schema.description) out.description = schema.description;
    if (schema.enum) out.enum = schema.enum;
    if (schema.required) out.required = schema.required;
    /*
     * A LIMIT IN THE SCHEMA IS ONE THE MODEL MUST MEET (Halden round 3, group 15; R67, R82). A move has to say something and a deck line
     * has to be short, and both are written into the schemas as limits; this used to drop them on the way to Gemini. The lengths, the
     * counts and the pattern now go through, as Gemini's own schema reads them. A schema that sets none of them is sent as before.
     */
    /* And the order a schema says its parts are written in, where it says one: a conclusion is written after what it is drawn from (round 4 review). */
    for (const k of ['minLength', 'maxLength', 'minItems', 'maxItems', 'pattern', 'propertyOrdering'] as const) if (schema[k] !== undefined) out[k] = schema[k];
    if (schema.properties) {
      out.properties = {};
      for (const [k, v] of Object.entries(schema.properties)) {
        out.properties[k] = this.convertSchema(v);
      }
    }
    if (schema.items) out.items = this.convertSchema(schema.items);
    return out;
  }
}
