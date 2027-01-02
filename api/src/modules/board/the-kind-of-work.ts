import { everyDayNamedRight } from '../conversation/a-day-is-named-right';
import { withTheValueWorkedOut, theBuyingDateOf, aBuyingDateSaid, aLineIsAbout, theDayItCouldBeSigned, BUYING_DATE, COULD_SIGN } from './a-deals-value-and-buying-date';
import { theDetailsWithTheirSources } from '../account/a-detail-keeps-its-source';
import { DUE_FOR } from './what-is-due-on-a-due-date';
import { MAY_MOVE_TO } from './what-the-lead-set-stays-set';
import { PLAIN_WORDS, A_DAY_IN_A_SENTENCE } from '../conversation/plain-words';
import { withoutTheAimsAnswer } from '../grounds/what-a-participant-is-told-about-this';

/**
 * THE KIND OF WORK A CHECK-IN IS ABOUT, AND THE RECORDS ITS BOARD NEEDS.
 *
 * Request 76, and Hafsah's ruling of 29 September 2026: all eleven kinds of board in the prototype
 * stay, each matching its example (docs/modules.md G1, and SEED2 in docs/prototype/source/seed2.js
 * and s36.js, s48.js, s52.js). The situation (the scenario) decides which sections a board has. The
 * kind of work decides what goes inside them: a sales board's deal grid holds deals and their
 * stages, an engineering board's holds releases and tasks, a law firm matter's timeline holds its
 * deadlines.
 *
 * Until this, nothing recorded "sales" or "engineering" anywhere, so every board was drawn from its
 * family alone.
 *
 * WHAT IS STORED. `Ground.kindOfWork` holds one of the sixteen names below, exactly, or null (the eleven kinds of
 * the prototype's boards, with "sales team" beside "sales org" since Release 1). It is
 * read from the lead's own words and the brief when setup is saved, checked here against the sixteen
 * (anything else is null, never the nearest match), and the lead can change it. A lead's choice is
 * never overwritten by a later read.
 *
 * THE RECORDS. `WorkItem` rows, one table for every kind, each written either from a line somebody
 * said in a check-in or by the lead. Nothing here is invented: a row the model offers from a check-in
 * is kept only when every word of its name is a word of the line it points at.
 */

export const KINDS_OF_WORK = [
  'sales team',
  'sales org',
  'engineering release',
  'support desk',
  'distribution operations',
  'trader training programme',
  "founder's own check-in",
  'asset loans',
  'MarketView where next',
  'MarketView Q4',
  'a law firm matter',
  'a government programme',
  /* Release 4: a leadership team, its priorities across the teams. Offered only where Release 4 is on; read from the lead's words like any other kind (15 November, so that typing it reaches its board), and given only where it is offered. */
  'leadership',
  /* Release 5: a funded or client project, its plan and milestones, money in and out, and stakeholders. Offered only where Release 5
     is on; read from the lead's words, and given only where it is offered. */
  'a funded project',
  /* Client delivery is a type of project (Hafsah, 25 October): the same board, for work delivered to a client. */
  'client delivery',
  /*
   * An office tracking items it must act on by a date (Hafsah, 27 November 2026): letters and requests from government bodies, duty
   * exemption applications, bills and hearings, payments to reconcile. Real tracked work, so it is never the generic update board: it is
   * drawn by the collections board, in the words of an item rather than of money (an-offices-open-items.ts).
   */
  "an office's open items",
] as const;

export type KindOfWork = (typeof KINDS_OF_WORK)[number];

/**
 * THE TWO SALES KINDS (release plan, Release 1: "Set Drop Access's type to sales team, not sales org"). A "sales team" is
 * one team selling, with one lead and the reps who report to them. A "sales org" is an organisation with several sales
 * teams (the kit's salesorg board, Release 4). Until Release 4 builds that board, both are served the same sales board:
 * the same deal rows, stages and every other sales path. Every place that asks "is this a sales check-in" asks this,
 * never `=== 'sales org'`, so a sales team is never left out.
 */
export const THE_SALES_KINDS: readonly KindOfWork[] = ['sales team', 'sales org'];

export function isASalesKind(kind: unknown): boolean {
  const k = oneOfTheKinds(kind);
  return !!k && THE_SALES_KINDS.includes(k);
}

/**
 * ONE OF THE TWELVE, OR NOTHING. The code check on the model's answer and on what a lead sends: an
 * exact name (ignoring capitals and spaces at the ends) is that kind; anything else is null. Never
 * the nearest match, because a sales board drawn for a law firm is worse than the family's board.
 */
export function oneOfTheKinds(v: unknown): KindOfWork | null {
  if (typeof v !== 'string') return null;
  const t = v.trim().toLowerCase();
  if (!t) return null;
  return KINDS_OF_WORK.find((k) => k.toLowerCase() === t) ?? null;
}

/** A section of the board a kind of work fills from its own records, or says it cannot. */
export interface ARecordSection {
  /** The switchboard's own section name (docs/modules.md G2), exactly. */
  section: string;
  /** What the rows are, in plain words, plural: "deals", "releases and tasks". */
  holds: string;
  /** The `WorkItem.kind` values that belong here. Empty means Groundwork keeps no such record. */
  itemKinds: string[];
  /** The kind's default stage names, in order, from the prototype's example. The lead can change them. */
  stages?: string[];
  /** Said when Groundwork keeps no such record, so the screen can tell "not known" from "none yet". */
  whyNotKnown?: string;
}

/*
 * THE EXAMPLE FITS ITS OWN SECTION (screens request 88). One sentence said "such as payment records or
 * a helpdesk" under the helpdesk's own section, which read oddly: the example named the very thing the
 * section was about. Each section now names the kind of system that would hold its numbers.
 */
const FROM_ANOTHER_SYSTEM = '';
const FROM_PAYMENT_RECORDS = '';
const FROM_THE_HELPDESK = '';

/** A deal's stages, in order: the one list every reader of a deal counts by. A check-in may have names of its own (Ground.workStages). */
export const THE_DEAL_STAGES = ['Contacted', 'Need established', 'Pitched', 'Qualified', 'Quoted', 'Negotiating', 'Won'] as const;

/* One sales board for both sales kinds until Release 4 draws the sales organisation's own (see THE_SALES_KINDS). */
const THE_SALES_RECORDS: ARecordSection[] = [
  { section: 'Deal grid', holds: 'deals', itemKinds: ['deal'], stages: [...THE_DEAL_STAGES] },
  { section: 'Forecast', holds: 'where the sales numbers are likely to end up', itemKinds: [], whyNotKnown: FROM_PAYMENT_RECORDS },
];

/**
 * EACH KIND'S RECORDS, FROM ITS PROTOTYPE EXAMPLE. The sections a kind fills, what each holds and,
 * where the example shows them, the stages in order. A section listed with no `itemKinds` is one the
 * example board draws but Groundwork has no record for; it is served as not known.
 */
export const RECORDS_FOR_EACH_KIND: Record<KindOfWork, ARecordSection[]> = {
  'sales team': THE_SALES_RECORDS,
  'sales org': THE_SALES_RECORDS,
  'engineering release': [
    { section: 'Deal grid', holds: 'releases and tasks', itemKinds: ['release', 'task'], stages: ['Worked on', 'Written', 'Merged', 'Tested', 'Deployed', 'Used'] },
  ],
  'support desk': [
    { section: 'Deal grid', holds: 'tickets', itemKinds: ['ticket'] },
    { section: 'Themes', holds: 'ticket volume and causes from the helpdesk', itemKinds: [], whyNotKnown: FROM_THE_HELPDESK },
  ],
  'distribution operations': [
    { section: 'Deal grid', holds: 'incidents', itemKinds: ['incident'] },
  ],
  'trader training programme': [
    { section: 'Deal grid', holds: 'trader groups', itemKinds: ['group'], stages: ['Enrolled', 'Check-in 1', 'Check-in 2', 'Completed'] },
  ],
  "founder's own check-in": [
    { section: 'Work plan', holds: 'commitments and decisions', itemKinds: ['commitment', 'decision'] },
  ],
  'asset loans': [
    { section: 'Deal grid', holds: 'loans and their repayments', itemKinds: ['loan'], stages: ['Disbursed', 'Repaying', 'Late', 'Repaid'] },
  ],
  'MarketView where next': [
    { section: 'Themes', holds: 'priorities people named', itemKinds: ['priority'] },
  ],
  'MarketView Q4': [
    { section: 'Deal grid', holds: 'subscriptions and the metrics people state', itemKinds: ['subscription', 'metric'], stages: ['Said', 'Paid'] },
    { section: 'Forecast', holds: 'where paying subscribers are likely to end up', itemKinds: [], whyNotKnown: FROM_PAYMENT_RECORDS },
  ],
  'a law firm matter': [
    { section: 'Timeline', holds: 'deadlines', itemKinds: ['deadline'] },
    { section: 'Obligations', holds: 'the parties', itemKinds: ['party'] },
  ],
  'a government programme': [
    { section: 'Deal grid', holds: 'counties and their projects', itemKinds: ['county', 'project'] },
  ],
  'a funded project': [
    { section: 'Timeline', holds: 'milestones', itemKinds: ['milestone'], stages: ['Planned', 'Started', 'At risk', 'Delivered', 'Accepted', 'Paid for'] },
    { section: 'Forecast', holds: 'money in and out, by month', itemKinds: ['money'] },
    { section: 'Obligations', holds: 'stakeholders', itemKinds: ['stakeholder'] },
  ],
  'client delivery': [
    { section: 'Timeline', holds: 'milestones', itemKinds: ['milestone'], stages: ['Planned', 'Started', 'At risk', 'Delivered', 'Accepted', 'Paid for'] },
    { section: 'Forecast', holds: 'money in and out, by month', itemKinds: ['money'] },
    { section: 'Obligations', holds: 'stakeholders', itemKinds: ['stakeholder'] },
  ],
  leadership: [
    { section: 'Themes', holds: 'the priorities across the teams', itemKinds: ['priority'] },
    { section: 'Work plan', holds: 'commitments and decisions', itemKinds: ['commitment', 'decision'] },
  ],
  "an office's open items": [
    { section: 'Deal grid', holds: 'open items', itemKinds: ['office item'], stages: ['Logged', 'In progress', 'Waiting on someone else', 'Done'] },
  ],
};

/**
 * WORK ITEMS THAT ARE NOT WORK (anchor pieces 19, 26 and 27; review of 1d9ef0a5). An idea, an idea waiting for its yes,
 * and a request offered in a check-in are kept as work items, and none of them is a piece of work anybody owns. Every
 * read of work items that shows them as work leaves these kinds out.
 */
export const KINDS_THAT_ARE_NOT_WORK = ['idea', 'idea-offered', 'request-offered'];

/** Every `WorkItem.kind` a kind of work may hold. */
export function itemKindsFor(kind: KindOfWork): string[] {
  return RECORDS_FOR_EACH_KIND[kind].flatMap((s) => s.itemKinds);
}

/**
 * THE SECTIONS SERVED WHEN NOBODY KNOWS THE KIND OF WORK. Every section any kind fills from its
 * records, each as not known, so the screen draws the family's board and leaves these out.
 */
export const RECORD_SECTIONS: string[] = [...new Set(Object.values(RECORDS_FOR_EACH_KIND).flatMap((l) => l.map((s) => s.section)))];

export const NOT_KNOWN_KIND = '';

/** What one row looks like on the board. */
export interface AServedRecord {
  id: string;
  kind: string;
  name: string;
  stage: string | null;
  owner: string | null;
  ownerParticipantId: string | null;
  /**
   * THE ITEM'S OWN OWNER (owner_participant_id), as this reader names them ("You" for their own). `owner` is whose record it is, the
   * speaker of its line (who-may-read-a-record.ts); who keeps in touch with a stakeholder is a fact about the item, and a correction moves it
   * (retest 21, D-08-R21-03: Amani's correction stored her as the owner and the board went on naming the speaker of the row's line).
   */
  keptBy?: string | null;
  due: string | null;
  /** What is due on `due`, where it is not the item itself ("the memo"), from theDayAThingIsDue. */
  dueWhat?: string | null;
  /** True where its stage is a finished one, from the one list (release-5-projects THE_FINISHED_STAGES). */
  finished?: boolean;
  /** The day somebody last spoke about it in a check-in, "2026-09-30": the day of the line it came from. Null for one added on the board. */
  lastSaidOn?: string | null;
  /** The target whose due day it carries (theDayAThingIsDue): that target's milestone on the plan. */
  partOf?: string | null;
  /** Its group on a sales deal grid (request 112 a), and why it is there, in sentences from its own record. */
  group?: 'likely' | 'possible' | 'next-quarter' | 'cooling' | 'cold' | 'won';
  groupSays?: string;
  fields: Record<string, string>;
  /** "said" when it came from a check-in line, "lead" when the lead added it. */
  from: 'said' | 'lead' | 'goal';
  /** The line it came from, word for word, when it came from a check-in. */
  said?: string;
  /**
   * WHO SAID IT, beside whose it is (screens request 89). One person can name another person's deal,
   * so "in the owner's words" was wrong. A first name, named under the same rule as every other name
   * on the board ("a colleague" where this reader may not name them), and the id only where they may.
   * Both null for a record the lead added, which nobody said.
   */
  saidBy?: string | null;
  saidByParticipantId?: string | null;
  /** How it is known (request 107 c): "proof" where a document is behind its line, "said", or "lead" where it was added on the board. */
  known?: 'proof' | 'said' | 'lead';
  knownSays?: string;
  /**
   * THE PROOF MARK (request 108 c), the shape ProofMark reads: `proven`, `confirmed`, `said` or `memory`
   * from the line it came from, and `none` for a record added on the board. Never upgraded.
   */
  mark?: 'proven' | 'confirmed' | 'said' | 'memory' | 'none';
  /** True where the proof is on another line that names this deal's customer, read by this reader (pilots, problem 2). */
  proofOnAnotherLine?: boolean;
  /** The day the customer stopped answering, as a check-in said it (YYYY-MM-DD), or null (pilots after fixes, A4). */
  notAnsweringSince?: string | null;
  /**
   * Somebody says this record, which has nobody's name on it, is theirs (decision 76, item 3). Served to the lead
   * alone, with the question in a plain sentence ("Amani Wekesa says the Westgate Deli deal is theirs. Is it?").
   * Only her yes, through POST work-items/:itemId/claim, sets the owner.
   */
  ownerClaim?: { participantId: string; who: string; says: string };
  /** What happens next, only as somebody said it: an open commitment that names it. Null where nobody has said. */
  next?: string | null;
  /** The step alone, short, for the deal grid's Next step column and the gap list; `next` says whose it is. */
  nextStep?: string | null;
  /** Each stage somebody said a deal was at (a-deals-stages-are-kept), for "Reported vs criteria met". */
  stagesSaid?: string[];
  /** The day the customer said they will buy, YYYY-MM-DD, filed on the deal (Release 1's sales board; a-deals-value-and-buying-date). */
  buyingDate?: string | null;
  /** A payment or deposit record backs it (Release 1's sales board; a-deals-four-criteria). "With proof of payment" counts these alone. */
  paymentRecord?: boolean;
  /** A signed order backs it. Won is met with a signed order or a payment record (Hafsah, 18 October, answer 2). */
  signedOrder?: boolean;
  /** Its four criteria, ticked as the kit ticks them, and the stages its record meets (Release 1's sales board). */
  criteria?: { criterion: string; label: string; met: boolean; says: string | null }[];
  criteriaSays?: string;
  stagesMet?: string[];
  stageMet?: string | null;
  nextKnown?: 'said' | null;
  nextSays?: string;
  /** What it is worth, where somebody said (request 115 b), and the sentence where nobody has. */
  value?: string | null;
  valueSays?: string | null;
  /** Each day somebody spoke about it in a check-in, newest first, and what those dates are. */
  contactHistory?: { on: string; how: 'with proof' | 'in their words'; says: string }[];
  contactHistorySays?: string;
  /** The owner's own latest sentence that names it, word for word, where this reader may read their words. */
  theirRead?: { who: string; words: string; says: string } | null;
  /**
   * DROPPED (Release 1's sales board; a-deal-that-was-dropped): the customer turned it down, or the rep gave it up. Not an open
   * deal: the grid shows it once, as one line at the foot of the group it would be in, and no count of open deals reads it.
   */
  lost?: { on: string; reason: string | null; reasonFrom: string; lesson: string | null; says: string } | null;
}

export type AServedSection =
  | { section: string; holds?: string; state: 'not-known'; why: string }
  | { section: string; holds: string; state: 'none-yet' | 'filled'; stages?: string[]; rows: AServedRecord[] };

/** Only plain string pairs survive in `fields`: a record's details are words, never nested data. Read as the account reads them (theDetailsWithTheirSources). */
export function plainFields(v: unknown): Record<string, string> {
  return Object.fromEntries(theDetailsWithTheirSources(v).filter((d) => d.label.trim()).map((d) => [d.label.trim().slice(0, 120), d.value.slice(0, 300)]));
}

/**
 * The stage names this check-in uses: the lead's or the organisation's own, or the kind's defaults. A milestone's own names stand where
 * "Started" does: planned, at risk, delivered, accepted and paid for are kept, because what is finished and what to invoice is read from them.
 */
export function stagesFor(section: ARecordSection, leadsOwn: unknown): string[] | undefined {
  if (!section.stages) return undefined;
  if (Array.isArray(leadsOwn)) {
    const own = leadsOwn.filter((s): s is string => typeof s === 'string' && !!s.trim()).map((s) => s.trim());
    if (own.length && section.itemKinds.includes('milestone')) {
      const kept = section.stages.filter((s) => s !== 'Started');
      return [kept[0], ...own.filter((s) => !kept.some((k) => k.toLowerCase() === s.toLowerCase())), ...kept.slice(1)];
    }
    if (own.length) return own;
  }
  return section.stages;
}

/**
 * THE STAGES A LINE MAY PUT AN ITEM AT: its own, and for a deal, Lost (Hafsah, 18 October 2026: "add a lost stage"). Lost is where a deal left,
 * not a step of the way, so it is not in the steps a board draws (stagesFor). It is read by the model with the other stages, in any words.
 */
export const LOST = 'Lost';
export const WHY_IT_WAS_LOST = 'Why it was lost';
export const isLost = (stage: string | null | undefined): boolean => String(stage ?? '').trim().toLowerCase() === LOST.toLowerCase();
export function theStagesALineMayGive(section: ARecordSection, leadsOwn: unknown): string[] {
  const own = stagesFor(section, leadsOwn) ?? [];
  return section.itemKinds.includes('deal') && !own.some(isLost) ? [...own, LOST] : own;
}

/**
 * THE SECTIONS FOR ONE BOARD. Pure: given the kind, the lead's stage names and the rows this reader
 * may see (already walled and named by the caller), it says what each section holds.
 */
export function theRecordSections(kind: KindOfWork | null, leadsStages: unknown, rows: AServedRecord[]): AServedSection[] {
  if (!kind) {
    return RECORD_SECTIONS.map((section) => ({ section, state: 'not-known' as const, why: NOT_KNOWN_KIND }));
  }
  return RECORDS_FOR_EACH_KIND[kind].map((s) => {
    if (!s.itemKinds.length) return { section: s.section, holds: s.holds, state: 'not-known' as const, why: s.whyNotKnown ?? FROM_ANOTHER_SYSTEM };
    const seenNames = new Set<string>();
    const mine = rows.filter((r) => s.itemKinds.includes(r.kind) && aNameThatNamesSomething((r as any).name)).filter((r) => {
      /* Per person: two borrowers' tricycles are two loans, whatever article each was said with. A priority people name
         together (the where-next board's themes) is one theme whoever named it. */
      const key = `${r.kind}|${r.kind === 'priority' ? '' : ((r as any).ownerParticipantId ?? '')}|${theSameName((r as any).name)}`;
      if (seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    });
    const stages = stagesFor(s, leadsStages);
    return {
      section: s.section,
      holds: s.holds,
      state: mine.length ? ('filled' as const) : ('none-yet' as const),
      ...(stages ? { stages } : {}),
      rows: mine,
    };
  });
}

/** The details on a record, for the model to read which record a line is about: each label the line or a document gave, never a kept stage or claim. */
export function theDetailsOf(fields: unknown): string {
  const said = Object.entries((fields && typeof fields === 'object' ? fields : {}) as Record<string, unknown>)
    .filter(([k, v]) => !k.startsWith('_') && typeof v === 'string' && v.trim())
    .map(([k, v]) => `${k} ${String(v).trim()}`);
  return said.length ? ` (${said.join('; ')})` : '';
}

/** What the check-in is for, in the lead's words: her brief, never its answer about the aims (whoSeesTargets decides who is given each target; D-02-R4-01). */
export function whatTheCheckInIsFor(ground: { brief?: string | null } | null | undefined): string | null {
  return withoutTheAimsAnswer(ground?.brief).slice(0, 2000).trim() || null;
}

// --- Reading the kind of work from setup -------------------------------------------------------

/*
 * THE KINDS, IN WORDS, AND HOW ONE IS CHOSEN: one source (Hafsah, 21 November 2026; release test bug 3). The kind's own read at setup
 * (below) and the reading of the situation at the door (entry/which-situation-this-is.ts) both read these, so the situation and the kind
 * are worked out from the same words by the same understanding and cannot be told two different things.
 */
export const THE_KINDS_IN_WORDS_PROMPT = `- "sales team": one team selling to customers, with one lead and the people who sell under them (for example reps, sales executives or account managers), and deals that move through stages.
- "sales org": a sales organisation of several sales teams, each with its own lead, such as teams for different regions or products, selling to customers with deals that move through stages.
- "engineering release": engineers building and shipping software, with tasks and releases.
- "support desk": a customer support team answering customers' questions and problems, as tickets, emails or chats, however its work is described.
- "distribution operations": the day-to-day running of sites, warehouses, routes, deliveries, freight, equipment and suppliers, by an organisation whose work is moving, storing or supplying goods, with incidents and losses as they happen. A break-in or a loss at an organisation whose work is something else is a one-off event, not distribution operations. A project that changes how the sites work, such as moving them onto a new system, is not distribution operations: it is a project, so give the project kind that fits best.
- "trader training programme": a training or development programme for groups of people across places, with check-ins.
- "founder's own check-in": a founder, owner or chief executive checking in on their own, about their own commitments and decisions and a read on everything they run.
- "asset loans": a cohort of people who borrowed money to buy equipment or stock for their business and are repaying it. Money that customers or clients owe for work done, such as unpaid invoices, bills or fee notes, is not a loan.
- "MarketView where next": a workshop of many people choosing priorities or where to focus next. Choosing between a few options, such as suppliers or vendors, is a decision, which is a situation, not this kind.
- "MarketView Q4": a quarter's goals for a product, such as paying subscribers and weekly users, checked against a payments system.
- "a law firm matter": a legal case or matter, with parties, a court and deadlines.
- "a government programme": a government or public programme run through counties or regions and their projects. A company or office dealing with what a legislature, a ministry or a regulator asks of it (bills, hearings, letters, waivers, permits) is not running one: it is an office's open items.
- "leadership": a leadership or executive team, such as a chief executive and the directors, agreeing the company's priorities across its teams and where they are not aligned. The lead has to say it is that team. "The business", "the company" or "my team" with something going wrong is not leadership.
- "a funded project": one project paid for by a donor, funder or grant, with a workplan, milestones, a budget, money in and out, and partners or stakeholders to report to. A team telling its lead which projects each person works on, and their part in each, is not itself a project, whatever the team is called: it is an office's open items.
- "client delivery": work delivered to a client under an agreement, such as a website, a software build or a branding project, with deliverables, approvals, milestones and invoices. Money that clients owe for work already done, such as unpaid invoices, bills or fee notes, is not client delivery: the work is finished and the question is collecting what is owed.
- "an office's open items": an office tracking items it must act on by a date, such as letters, invitations and requests from government bodies, applications such as import duty exemptions, bills and hearings before a legislature, or payments to reconcile against a bank, or files, returns and requests to complete. Each item has an owner and a due date, and it is done only when it is shown. An offer or an agreement with another company, whose terms the two sides set out (a price, a visit day, a term, notice), is not an office's open items: its terms are the two sides of the agreement.`;

/**
 * The lead's words the read is given: the name, the brief, and the end they are working toward; and, where they are known,
 * the job titles of the people in it (release plan, Release 1: a sales team is detected from its words and its job titles).
 */
/*
 * WHAT THE KIND IS READ FROM (Hafsah, 21 November 2026): the check-in's purpose and what the lead said it is for, never the people's job
 * titles. "The new stock system, four depots" (a new project) and "Imani Hassan, first ninety days" (a new hire) were read as
 * "distribution operations" from an operations analyst's title and the word depots; the purpose says what the check-in is.
 */
export function theSetupWords(
  g: { label?: string | null; brief?: string | null; endState?: string | null; resolutionState?: string | null },
  /** What the check-in is for, in the scenario table's words ("Get a new project off to a good start"). */
  purpose?: string | null,
  /**
   * What the lead said at set-up (grounds/what-the-lead-said-at-set-up.ts). A check-in set up in the chat is saved with an empty brief and
   * end state, so without it the reading saw only "A check-in at Drop Access" and gave no kind (existing customers, 22 November 2026).
   */
  atSetUp?: string | null,
): string {
  return [
    purpose ? `What the check-in is for: ${purpose}` : '',
    atSetUp?.trim() ? atSetUp.trim() : '',
    g.label ? `What the lead called it: ${g.label}` : '',
    g.brief ? `What the lead said about it: ${g.brief}` : '',
    g.endState ? `What they are working toward: ${g.endState}` : '',
    g.resolutionState ? `How they hope it ends: ${g.resolutionState}` : '',
  ].filter(Boolean).join('\n\n');
}

// --- Reading records from what people said -----------------------------------------------------

/**
 * THE NEXT STEP, ONE WAY FOR EVERY KIND (fix plan 12, P3: D-02-R12-01). Each kind asked for it "in a few words" but the incidents, so a
 * board said a deal's "send the quote" and an incident's whole sentence side by side, and put the sentence in quote marks as somebody's
 * words. It is a whole sentence of the reading, said as written, never quoted as anybody's.
 */
const THE_NEXT_STEP = 'Next step (what happens next, as one whole plain sentence that says who does it, such as "Ruth asks the technician for a photo of the job card on Tuesday.")';

/**
 * A SALES DEAL AND ITS DETAILS (Hafsah, 16 October 2026). What reps say becomes deals and leads on the record, one per
 * customer, with the details the board shows: what it is worth, who they dealt with, and the next step with its day. A lead is
 * a deal at its first stage. The labels are fixed so the board can read them (theValueOf reads "Value"; the next step is read
 * from "Next step" where no commitment names the customer).
 */
export const A_DEAL_AND_ITS_DETAILS = `For a sales team, every customer a line names is one deal, a new lead included: give it once per customer, named only as the business is named ("Savannah Cafe", never "Jane Mwende at Savannah Cafe"; the person goes in Contact), and never as a person in the team. A line that names no business ("two shops on Ngong Road") names no deal. What each stage means: Contacted is a business and a person reached, and a new lead is Contacted; Need established is the customer's need said; Pitched is an offer made with its price; Qualified is a need, a budget the customer stated, who decides and a buying date; Quoted is a quote or a proposal the customer received; Negotiating is the customer and the team working out the price, the dates or the terms after a quote or a proposal, or the customer saying they want it with the terms still to settle; Won is paid or an order signed, and a yes with the payment or the order still to come is not Won; Lost is a deal that is over with no sale, in whatever words: the customer said no, chose somebody else or stopped it, or the team gave it up. A no for now only ("not this month") is not Lost. Give the stage the line supports, and none when it does not say. Read every line about a customer together, with the document a line was added with: where one line says the customer signed up and another says it is a verbal yes, or that they will sign later, or the document shows another customer's order, it is not Won. A customer said in two ways in these lines or on record (a short name and a longer one, such as a shop's name with and without the word for shop, where the lines and the documents make clear it is one shop) is one customer: give one record, by the fullest name said, and sameAs where it is on record. Use only these labels for details, each only when the line says it: Value (what the whole deal is worth, such as KES 30,000 for 6 units; never the price of one unit, and never a discount), Price each (the price of one unit, such as KES 4,500, when that is what the line says), Units (how many), Contact (the person they dealt with at the customer), ${THE_NEXT_STEP}, Next step by (its day, as said), Buying date (the day the customer said they will buy, as YYYY-MM-DD; it is the customer's date, never the rep's own next step), Country (the country the work is in), Could sign (when it could be signed, as said, such as "October"), Need (what the customer needs, in the customer's own words as the line gives them, such as "3 units for the members' area", or what the study or project is about; a discount or a lower price the customer asks for is never their need), Budget stated (the money the customer said they have or will spend, as said: an amount such as KES 15,000, or a range kept as the range, such as KES 10,000 to 15,000; never the rep's own price or quote), Decision maker (who at the customer decides, by name or by role, such as "the owner" or "Mrs Njeri, the buyer"), ${WHY_IT_WAS_LOST} (only for a deal at Lost, and only where a reason was said: the reason in their own words, as it reads after the word because, such as "they already buy from another supplier"). A discount the customer asked for is not a value. A line that names only the person at a customer, as the deals on record give them ("Rose said she will buy on October 30th", where Rose is the contact at Mama Mboga Mart), is about that customer's deal: give the deal by its name on record, and its id as sameAs.`;

/**
 * A LOAN AND THE FIGURES THE TRADER GAVE (pilot, Hafsah's ruling of 14 November 2026, build order 3). The loans board draws
 * what each trader said in their own check-in, as said and never as proven. The labels are fixed so the board can read them.
 * The model gives only what the line says; nothing is worked out or added up.
 */
export const A_LOAN_AND_ITS_DETAILS = `For an asset loans cohort, every loan a person speaks of is one loan, named as they name it. Use only these labels for details, each only when the line says it, in the person's own words and figures: Business (what they sell or run), Place (where, such as a market or a town), Sales (what they say they have sold lately, with the amount and the period as said, such as KES 38,000 in four weeks; never a repayment, and never a figure added up from several lines), Repayment (how they say their repayments stand, such as "on time" or "two weeks behind"), In the way (what they say is getting in the way of selling or repaying, as they say it), ${THE_NEXT_STEP}. A figure the line does not say is left out.`;

/**
 * A TICKET, INCIDENT OR TASK AND THE FIGURES PEOPLE GAVE ABOUT IT (pilot, tickets family, November 2026). The support, operations and
 * engineering boards draw what people said in their own check-ins, as said and never as proven; a figure a system would count (tickets
 * a week, on-time dispatch, downtime) is kept only where a person said it. The labels are fixed so the board can read them. The model
 * gives only what the line says: nothing is worked out, added up or filled in.
 */
const THE_TICKET_DETAILS_RULE = 'Use only these labels for details, each only when the line says it, in the person\'s own words and figures, and never a figure added up from several lines or worked out';
export const THE_TICKETS_FAMILY_DETAILS: Partial<Record<KindOfWork, string>> = {
  'support desk': `For a support desk, every ticket a line names is one ticket, named as it is named (its number and what it is about). ${THE_TICKET_DETAILS_RULE}: Where it stands (one short plain sentence about the ticket, such as "It is waiting on engineering.", "It was opened again." or "It was passed to engineering."), Queue (the group of tickets it sits in), Cause (what caused it, as the person says it, as one whole plain sentence), Seen before (how many like it, as said), Within a day (the share or number of tickets answered within a day, with its period and queue, as said), Reopened (how many were opened again, as said), Passed to engineering (how many, as said), ${THE_NEXT_STEP}.`,
  'distribution operations': `For an operations team, every incident a line names is one incident, named as it is named. ${THE_TICKET_DETAILS_RULE}: Where it stands (one short plain sentence about the incident, such as "It has happened before." or "It missed its plan."), Site (the branch or place), Type (what kind of problem it is, in one or two words as said, such as equipment, transport or power), Impact (what it cost, such as hours down or orders late, as one whole plain sentence, such as "Kigulya sent mothers to Bulima for their vaccines."), Cause (why it happened, as the person says it, as one whole plain sentence), Fix (what was done, as one whole plain sentence), Prevention (what will stop it happening again, as one whole plain sentence), On time (the share of orders on time at the site, as said), Downtime (hours down, as said), ${THE_NEXT_STEP}. An overtime bill, a weekly figure or a question to Groundwork is no incident: an incident is something that went wrong.`,
  'engineering release': `For an engineering team, every task or release a line names is one record, named as it is named. ${THE_TICKET_DETAILS_RULE}: Area (the part of the work it belongs to, such as payments), Done (how far along it is, as said, such as 60% done), Change (what was changed), Test (what testing was done, as said), Deploy (when or whether it went out, as said), Blocked (what it is blocked on, as said), Released (whether it has been released, as said), ${THE_NEXT_STEP}.`,
};

/**
 * A PROGRAMME'S GROUPS, COUNTIES AND PRIORITIES, AND THE FIGURES PEOPLE GAVE (pilot, programme family, November 2026). The trader
 * training, government programme and where-next boards draw what people said in their own check-ins, as said and never as proven; a
 * figure a register or an attendance sheet would hold (women in a group, who attended, what was spent) is kept only where a person
 * said it. The labels are fixed so the board can read them. The model gives only what the line says: nothing is worked out, added up
 * or filled in.
 */
export const THE_PROGRAMME_FAMILY_DETAILS: Partial<Record<KindOfWork, string>> = {
  'trader training programme': `For a trader training programme, every group of traders a line names is one group, named as it is named. ${THE_TICKET_DETAILS_RULE}: County (where the group trains), Group size (how many people are in it), Women (how many or what share are women, as said, such as 26 of 42 or 62%), Attended (who came to a check-in, with the check-in, as said, such as 38 of 42 at check-in 2), Completed (how many or what share finished all the check-ins, as said), Reached (how many traders have been reached in a place, as said), Drop-off (where people stopped coming, as said), Why missed (why people missed a check-in, as said), Budget spent (what has been spent, as said), Cost per trainee (as said), ${THE_NEXT_STEP}.`,
  'a government programme': `For a government programme, every county and every project a line names is one record, named as it is named, with kind "county" or "project". ${THE_TICKET_DETAILS_RULE}: County (for a project, the county it belongs to), Reached (how many people or farmers have been reached, and any change, as said), Activity (the work done, such as visits made, and any change, as said), In the way (what is holding it back, as said).`,
  'MarketView where next': `For a workshop choosing where to focus next, every priority a person names is one priority, named as they name it. ${THE_TICKET_DETAILS_RULE}: Theme (what the priority is about, in a few words, taken from the person's own words, such as a market, a product or a kind of customer), Would pay (whether they say they would pay, and for what, as said), ${THE_NEXT_STEP}.`,
};

/**
 * A FOUNDER'S MONEY, RUNWAY AND WEEKLY FIGURES, AND A QUARTER'S METRICS AND GOALS (pilot, number-tracking family, November 2026). The
 * founder's and the MarketView Q4 boards draw what people said in their own check-ins, as said and never as proven; a figure a bank or
 * a payments system would hold (money, runway, subscribers, weekly users) is kept only where a person said it, and a goal only where a
 * person stated it as theirs. The labels are fixed so the board can read them. The model gives only what the line says: nothing is
 * worked out, added up or filled in.
 */
export const THE_NUMBER_TRACKING_DETAILS: Partial<Record<KindOfWork, string>> = {
  "founder's own check-in": `For a founder's own check-in, the commitments and decisions a line names are records, named as they are named. ${THE_TICKET_DETAILS_RULE}: Money (an amount of money the commitment or decision is about, with its currency and what it is for, as said, such as KES 2.1 million in deals with a signed letter), Runway (how long the money lasts, as said, such as 11 months), Each week (how many the person says they do or will do each week, as said, such as 3 investor emails), ${THE_NEXT_STEP}.`,
  'MarketView Q4': `For a quarter's numbers, every metric a line states is one record with kind "metric", named as it is named (such as paid subscriptions or weekly users), and it is separate from a subscription. ${THE_TICKET_DETAILS_RULE}: Said (the figure the person gives for it now, as said, such as 31 or 31 of 40), Goal (the goal a person states for it, as said, such as 40 or 40 this quarter; never a figure the person gives only as where it is now), Source (where the person says the figure comes from, such as Paystack, as said).`,
};

/**
 * AN OFFICE'S OPEN ITEM AND ITS DETAILS (Hafsah, 27 November 2026). A government-affairs office keeps letters, invitations and requests
 * from ministries, import duty exemption applications, bills and hearings, and payments to reconcile, each with an owner and a day it
 * must be acted on. The labels are fixed so the collections board can read them (an-offices-open-items.ts). Done is what a person said;
 * a document filed on the item is what shows it.
 *
 * DONE IS FINISHED, AND A LINE NAMES ITS ITEM (fix-plan-round-2, change D; Halden quarter test, round 1). "048 filed today." made IDEC
 * 048 Done, because Done was "answered, sent, filed, approved, paid or received", so a filed application read as finished. And "We've
 * responded to the ministry.", said beside "The pre-budget one I am still waiting for Hajiya", was read as the FMF pre-budget
 * invitation, so the RSVP the office then missed read Done from 9 October. Done is now what was asked being finished, filing or sending
 * a request waits for its answer, and a line that could be any of several items names none.
 *
 * THE NAME IS THE THING (Msingi round 9, R9-15). An alert was titled with a whole clause somebody said, with "needs you today" joined on.
 * Every alert, morning and board row is titled by this name. Asked of the real model on 10 December, part of a sentence was an item's
 * name in 7 readings of 8 without the rule and none of 10 with it, and 1 of 4 without its second sentence (journey/live/round-10-item-names-live.ts).
 */
export const AN_OFFICES_OPEN_ITEM_PROMPT = `For an office's open items, every item a line names is one record with kind "office item", named word for word as the line names it (a short form such as IDEC in capitals, however it was typed), using as much of the line's own words as lets somebody find it again: an application by its number and what it is for where the line says both (such as "IDEC-2026-030 girth gear"), a letter, a request or an invitation by who sent it or what it is about, in words the line has (such as "trade fair invitation"; and from "The Ministry of Works wrote to us about the road levy", "Ministry of Works", never "letter from the Ministry of Works", because that line has no "letter" and no "from"), a bill by its number (such as "HB. 1423"), a payment by what it is. Give the stage the line supports: Logged (it came in and is written down), In progress (a line says somebody has started working on it and nothing is sent yet; what is wrong with it, that nobody has it, or what somebody will do about it later has started nothing), Waiting on someone else (the office filed it, sent it or queried it and an answer is still to come, it failed a check or an inspection and waits for a repair or a fix, or it waits for another office, a ministry, a committee or a business unit to act or decide), Done (what was asked is finished and nothing more is owed on it: the certificate or the approval came back, the reply or the information that was asked for was sent, the meeting was attended). Filing an application or sending a request is not Done: the item then waits for the answer. A reply that came back is not Done either, where no line or file says what it decided (approved, granted, refused, issued): the item stays at the stage it stood at, with a detail Reply that says on which day the reply came and that what it decided is not said yet. When the other side asks the office for something on it, such as documents by a day, the next move is the office's: the item is In progress where the office has already worked on it, and Logged where no line says anybody has started, with that day as its due date and what was asked as dueFor. A payment is never Done from a line, a cash book or a voucher: somebody saying it was paid, or a cash book line, gives it In progress, and only the bank statement filed on it shows it Done. A line that does not say which item it is about, where more than one item on record could be the one ("We've responded to the ministry" while several ministry items are open), names no item: give no record for it. Give the due date as the day it must be answered or finished by, or the day whoever does it says it will be done or ready by, as YYYY-MM-DD: that day is the item's due date, never a detail beside it. ${THE_TICKET_DETAILS_RULE}: From (who sent it or asked for it, such as a ministry, a committee or a business unit), What is asked (what the office is asked to do, as one whole plain sentence that says who asks it, such as "Jubilee asks for the KPLC outage notice before the claim is filed."), Business unit (the part of the company it is for), Amount at stake (an amount of money it is about, with its currency exactly as said, such as ₦45 million or USD 12,000; never changed into another currency), Sent (the day the office filed, sent or submitted it, as YYYY-MM-DD, read against the day the line was said, so "sent today" is that day), Waiting on (only for an item that is Waiting on someone else: who has to act on it next, as named, such as "Kevin" from "filled in, waiting for Kevin to sign it", or the ministry, the committee or the business unit), Raised by (the person who brought it up, by name, or "Groundwork" when the line says it was Groundwork that saw the risk). For a bill, also: Bill number, Sponsor, Stage in the house (such as second reading), Committee, Who must respond, How (such as a memorandum or an appearance at a hearing), By when (as said). For goods, a permit or a certificate, also: ETA (the day a shipment is expected, as YYYY-MM-DD), Expiry (the day a permit, a certificate or a Form M runs out, as YYYY-MM-DD), Cost per day (what each day of delay costs, with its currency exactly as said). Read these from the document a line was added with as well as from the line: a tracker or a shipping notice often gives the ETA and the expiry when the line does not. Who sent it and which business unit it is for are often named in the letter, the notice or the tracker a line was added with, even when the line does not repeat them. A line about an item already on record is about that item, however it is worded: "Petition adjourned again, to 21st Oct" is about the petition on record, so give that item's id as sameAs, and give the new day it must be acted on as its due date. Read each line against the items on record by what it is about, never by its exact words, and make a new item only for something none of them is.`;

export function theRecordsPrompt(kind: KindOfWork, ownStages?: unknown): string {
  const sections = RECORDS_FOR_EACH_KIND[kind].filter((s) => s.itemKinds.length);
  const lines = sections.map((s) => `- ${s.holds} (give kind as one of: ${s.itemKinds.map((k) => `"${k}"`).join(', ')})${s.stages ? `. Stages, in order: ${theStagesALineMayGive(s, ownStages).join(', ')}` : ''}`);
  return `You are reading lines people said in a check-in about ${kind === "founder's own check-in" ? 'their own work' : /^an? /.test(kind) ? kind : `a ${kind}`}, to pick out the records its board keeps:
${lines.join('\n')}

Each line has an id. A line may give the question it was answering, the whole message it was cut from, and what Groundwork read it to mean: read the line with them, so "Done." answering "Has the reply on the packaging machinery IDEC come back yet?" names that item and says only what the question asked, that the reply came back, a line that names a thing in a few words ("One more order is stuck.") is about what the rest of its message says that thing is, and "₦90,000." answering "What is the generator repair worth?" is that repair's value, said in that line. For every record a line names, give the id of the line, the kind, and the record's name as it was said in that line, word for word, such as a customer's name, a release's name, a ticket, a county or a party. The name is always words the line itself says, in the order it says them. It is the thing itself, never what the line says about it: from "Front door is a bit stiff, two or three tries" the name is "Front door". A line that only says more about a thing another line names, such as why it is so, what is in it or what it is worth, is about that thing: give it the same "thing", and never an item of its own. The name is a whole thing that is delivered or due, never a step of work or the rest of a sentence: from "I need about two weeks to retouch the rest, so mid-February for all 60", said after a line about the photos, the thing is those photos, so give it the same "thing" (and the item on record as sameAs), never an item named "retouch the rest". A name that only points back at things said before ("both pages", "the two pages", "her report", "it") names nothing anybody could find again: the line is about those things, so give each of them its own "thing" (and the item on record as sameAs), never an item under those words. The pages of a website and the copy for them, said in two ways, are one thing. The check-in's own name, or the job as a whole, is never an item of it. One item is one real thing that is followed up: a count, a figure or a list of places inside a line ("15 tanks", "the other 9", "Delivered 5, Accepted 1", the sites where the work was done, "the other three clinics") says more about the thing the line is about, so give it that thing's "thing", never an item of its own. One day, session, visit or round of work that is done again and again and counted ("the lab day", "today's interviews", "Friday's session") is how far the work has got, never a milestone or an item, unless the kinds above keep sessions or visits: give no record for it. Two items on record that are one real thing named in two ways ("bank account" and "account at the Kabarnet branch of the cooperative bank") are one: give the fuller one as sameAs and the other in merges. Read every line about a thing, and the item on record, before you give its stage or its date, the lines said in the other check-ins included: they are about the same items, but give records only for the lines of this check-in. A line marked as proved, however it was proved, says where a thing stands over a line that is only somebody's word, even a later one, unless a later line says the thing itself changed since, or somebody says the document behind it is not what it says it is (not theirs, never seen, from somewhere else): then that document shows nothing about where the thing stands, so its stage is where the other lines say it stands, and where they say it is not done, give the stage that says so, never a finished one. Its stage is where the latest line about it says it stands now, read for what it means, using one of the stages above. A condition or a plan is not where it stands: from "We hand over all four together once Chemka 2 is fixed", Chemka 2 has no stage, because the line does not say anybody is working on it. A thing that failed a check or an inspection, or waits for a repair, a part, a payment or somebody else's answer, is not under way: from "Chemka 2 failed because the tap stand is leaking", it waits on the repair, so give the stage for waiting on somebody else where there is one, and otherwise none; it is under way only where a line says somebody has started the work. Somebody who was only handed a thing, who phoned or asked about it, or who says they do not know where it stands, has not said that: give it no stage. A thing a line says is finished or works again (shot, delivered, repaired, opened, handed over) takes the stage that says so, and no stage where none of the stages above says it is finished, never one that says it is still worked on. Its due date is the day any line about it gives, as YYYY-MM-DD, even when that line names it in other words: where one line says the rooms are shot on Wednesday next week and another says "Restaurant can be done the same day", both are due that Wednesday. A day said of only part of a thing is not the whole thing's due date: from "Six are repaired, and the other 9 should be finished by around 26 February", said of 15 tanks, 26 February is when those 9 are due, never the 15 tanks. Give the whole thing a due date only from a line that gives the day for all of it, and say the part's day in a detail, such as Still to do and "The other 9 should be finished by around 26 February." A date belongs to the thing that is due that day, never to the person or the company who said it. Give no due date where no line gives one. A day somebody asks for something by ("can you ask him to send the prices by Wednesday?") is when that request is due, never the due date of the work it is for. The day of a step somebody will take about a thing (a call, a visit, a meeting, chasing somebody) is that step's day, never that thing's due date: from "Next on the chapel roof, I will ring the roofer on 3 March" the roof has no due date. Nor is how long something else lasts: from "We may use the hired van until 9 March", said while our own van waits for a part, our van has no due date. A date said loosely is the day it names: "mid-February" is the 15th of February, "the end of March" is its last day. Each line says the day it was said: a date the line gives without a year ("next sitting 2nd Dec") is in the year that puts it nearest that day, never another year. Give other details only when the line says them, each as a short label and, unless the kind's own labels above say how its value is given, one whole plain sentence about the thing as its value, ending with its full stop, such as Status and "It is closed for an audit until Monday." or Retouched and "Seven of the 18 photos are retouched.": a value is read on its own, so never a bare word or figure. A line that says something on an item was fixed, done or changed is progress on that item, whatever else it asks for or waits on: where it changes what one of the item's details on record says, such as a new valve fitted where the detail says the tap stand is leaking, give that detail again under the same label as it stands now (what is in the way now, such as the re-inspection still to come), so the item never keeps saying what is no longer true. A detail is only what a sentence of a line, or the document it was added with, says: a count or a figure only where that sentence gives the number, and a count nobody gave is left out, never 0 or 1. What the check-in is for tells you what the work is, never labels to fill.

A PERSON IS NEVER A PIECE OF WORK. Somebody who does a part of the work, is waited on, or is asked for something ("the sunset photos the photographer shot", "ask the photographer to reshoot") is no record of any kind, a stakeholder included: a stakeholder is a party the work is reported to or delivered for. Nor is something a piece of work needs from somebody, such as photos, prices, a menu or a signature, or materials and the approval to get them ("I am short of iron sheets for two more roofs, can you approve another 20?"), nor a request to pass something on: it says more about the work that waits for it, so give it that work's "thing", and where no item on record is that work, give no record for it. A place where the work is done (a school, a clinic, a site visited) is a record only where the kinds above keep places; otherwise it says more about the work done there.

${isASalesKind(kind) ? `${A_DEAL_AND_ITS_DETAILS}\n\n` : ''}${kind === 'asset loans' ? `${A_LOAN_AND_ITS_DETAILS}\n\n` : ''}${THE_TICKETS_FAMILY_DETAILS[kind] ? `${THE_TICKETS_FAMILY_DETAILS[kind]}\n\n` : ''}${THE_PROGRAMME_FAMILY_DETAILS[kind] ? `${THE_PROGRAMME_FAMILY_DETAILS[kind]}\n\n` : ''}${THE_NUMBER_TRACKING_DETAILS[kind] ? `${THE_NUMBER_TRACKING_DETAILS[kind]}\n\n` : ''}${kind === "an office's open items" ? `${AN_OFFICES_OPEN_ITEM_PROMPT}\n\n` : ''}Leave out anything the line does not say. Never make up a record, a name, a stage or a date. When no line names a record, give an empty list.

A DAY IN A DETAIL. A detail's value is read by a person, so a day in it is said the one way: ${A_DAY_IN_A_SENTENCE} Only the due date itself is given as YYYY-MM-DD.

WHAT IS DUE ON THE DUE DATE. Where the day is due for something other than the item itself, such as a memo on a bill or a hearing on a petition, give what is due in a few words as dueFor, as a thing that reads in "it has ... due on Friday" ("the memo", "the public hearing", "the end of free storage", never "free storage ends"), so nobody reads that the bill itself is due. Leave it out where the item itself is what is due. The day somebody else is expected to answer, call or send something is no due day for the item that waits for it, and nothing is due on it: "the council will tell us about the market stall on 12 May" leaves both due and dueFor out.

A FILE THAT BEARS ON AN ITEM. A line that is a file somebody sent ("[sent a file, its name, which reads] ...") and bears on an item on record, by a rule, a deadline, a sum or a decision in it, gives that item (by sameAs) one detail labelled "What <the file's name> means for it", the file named as what it is in a few words ("the bill's text", "the customs law"), never its stored file name, whose value is one plain sentence saying what the file means for that item and what is at stake, such as, for a customs law read against the IDEC for the spare parts, "Section 7(2) lapses an IDEC not cleared within 30 days, so the ₦185,000,000 IDEC for the spare parts is at risk." A file that is the item's own document (the text of a bill on record, the application itself) bears on that item too, and gives it the same detail: what in it matters most for the office, above all a rule that puts its other work at risk, said by its number, such as, for the text of a finance bill, "Clause 12 ends the waiver on late filing from 1 July, so the office's pending returns would pay the penalty." Only what the file says, and only for an item it bears on.

Read all the lines together, with the items on record, before you give anything. One thing said in several ways, in several lines or by several people ("the levy bill", "HB 1423" and "the solid minerals bill"), is one thing: give every line about it the same "thing", a few words of your own that name it, and give the item on record it is as sameAs. A line that says two items on record are one thing, or corrects which thing a line was about, gives the item it is as sameAs and each other one in merges.

WORK ALREADY PLANNED. An item on record marked "planned" is a piece of the plan the lead gave, under the plan's own name. People seldom say that name: they say the work itself, or that it is finished, begun, held up or late. A line about that work, in whatever words, is about the planned item, so give its id as sameAs. A step inside a planned piece of work, or towards it, says how far that work has got and is never an item beside it: give the planned item its stage only as far as the planned work itself has got. Give a new record only for work that no planned item covers. The plan's day stays the plan's: where a line says planned work may or will move to another day, leave due out and give the detail "${MAY_MOVE_TO}", whose value is that day and what it waits for, in a few words that follow "It may move to". Work that is at risk of missing its planned day, or that waits for something it needs before it can begin, is at risk. Where an item not marked planned is the same work as a planned one, give both ids in alreadyPlanned, even when no line of this check-in speaks of them.

A LINE SOMEBODY TOOK BACK OR REPLACED IS NO LONGER TRUE. Where lines are given that a person later took back or replaced with a newer word, read each item on record's details against them and against what was said since: a detail that only a line taken back said, that rests on a document sent with one, or that a newer word says differently, and that no other line says now, is no longer said, so give the item's id and that detail's label in noLongerSaid. A detail another line still says, even in other words, stays. A detail nothing said since speaks of stays too: after "Early talks about a farming study in Ghana, about 50,000 dollars." and then "The proposal went out.", the study, Ghana and the 50,000 dollars all still stand, and "nothing else has changed" keeps every detail. A next step on record that a line now says is done is no longer said, so give the labels Next step and Next step by; where a line gives a new next step with no day, give the label Next step by. Never give a record for a replaced line.

A STAGE SOMEBODY TAKES BACK. Where a line of this check-in shows that an item of the speaker's own never reached the stage on record ("I have not submitted it to credit yet", of a deal on record as Won), give that item's id in noLongerSaid with stageToo true, and give its record the stage it is at now. A line that only tells what is still going on with the item ("they are still gathering some papers") takes no stage back, and nor does a line about somebody else's item.

THE WAITS ON AN ITEM ARE READ WITH IT. An item on record may list somebody waiting on somebody else for something about it, each wait with its own id. Read each wait with the lines as you read the item's stage, in one reading, so the two never disagree: where a line of this check-in shows that what was waited for came, was done, was decided or is no longer needed, in any words, give the wait's id in waitsOver with that line's id, and give the item the stage it is at now. A message people in this check-in sent each other through Groundwork is something its sender said: where one shows a wait is over, give the wait's id with the message's id, and never give a record or a detail from a message. An item that stands waiting stays waiting while a wait on it is open, and an item done has nothing left to wait for. A later stage alone ends no wait: a deal put at Quoted does not end a wait for the price approval on it.

Each line says who said it. The owner of a record is whoever will do the thing, which is often the speaker and may be somebody else in the check-in, the lead included: "Draft for you to sign this week", said to the lead, is the lead's to sign. Give owner when it is somebody other than the speaker, by their name exactly as the list of people in this check-in gives it; for a stakeholder, give the person who deals with them even when that is the speaker. Something an outside party will do ("Cement legal will come") stays with the speaker who follows it up: leave owner out. A stakeholder is owned by the person the lines say deals with them, never by whoever named them last: from "Halima at the guesthouse does not answer my messages, only yours", said to Amani, the guesthouse is Amani's.

${PLAIN_WORDS}`;
}

export const THE_RECORDS_SCHEMA = {
  name: 'emit_work_records',
  description: 'Emit the records the lines name.',
  input_schema: {
    type: 'object',
    properties: {
      records: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            lineId: { type: 'string' },
            kind: { type: 'string' },
            name: { type: 'string', description: 'Made only of words its own line has. A record with any other word in its name is not kept, so leave out a word of yours such as "letter" or "request" where the line does not have it.' },
            stage: { type: 'string' },
            due: { type: 'string' },
            dueFor: { type: 'string', description: 'What is due on that day, in a few words that read in "it has ... due on Friday", where it is not the item itself ("the memo", "the end of free storage", never "free storage ends"). Omit where the item itself is due.' },
            details: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'string', description: 'Written in the house form, however the line typed it: an amount with every digit, and with its currency sign only where the currency was said or the item already holds it ("₦185,000,000", never "N185m" or "40m naira"; "6,250" said alone stays "6,250"), and a short form such as IDEC in capitals. A value the item already holds is never written again in a worse form.' } } } },
            sameAs: { type: 'string', description: 'The id of the item on record this line is about, when it is one of them: the same customer or thing, however it is named ("Mama Rose" and "Mama Rose\'s kiosk"). Omit when it is new.' },
            thing: { type: 'string', description: 'A few words naming the thing this record is about, the same for every line in this batch about the same thing, however each line names it.' },
            owner: { type: 'string', description: 'Who will do it, by name as the list of people gives it, only when that is not the speaker.' },
            merges: { type: 'array', items: { type: 'string' }, description: 'Ids of other items on record that this line shows are the same thing as sameAs.' },
          },
          required: ['lineId', 'kind', 'name'],
        },
      },
      waitsOver: {
        type: 'array',
        description: 'Waits on items on record that a line of this check-in shows are over.',
        items: {
          type: 'object',
          properties: { waitId: { type: 'string', description: 'The id of the wait, as the item on record lists it.' }, lineId: { type: 'string', description: 'The id of the line, or of the message sent through Groundwork, that shows it is over.' } },
          required: ['waitId', 'lineId'],
        },
      },
      alreadyPlanned: {
        type: 'array',
        description: 'Items on record, not marked planned, that are the same work as an item marked planned.',
        items: { type: 'object', properties: { id: { type: 'string', description: 'The id of the item not marked planned.' }, plannedId: { type: 'string', description: 'The id of the planned item it is.' } }, required: ['id', 'plannedId'] },
      },
      noLongerSaid: {
        type: 'array',
        description: 'Items on record with a detail that the same person took back or now says differently, or a next step that is done, so the detail is no longer true.',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'The id of the item on record.' },
            labels: { type: 'array', items: { type: 'string' }, description: 'The labels of its details, exactly as on record, that are no longer true. Empty when only its stage is taken back.' },
            stageToo: { type: 'boolean', description: 'True only when the person whose item it is says it never reached the stage on record.' },
          },
          required: ['id', 'labels'],
        },
      },
    },
    required: ['records'],
  },
};

export interface AnOfferedRecord {
  lineId?: string;
  kind?: string;
  name?: string;
  stage?: string;
  due?: string;
  /** What is due on that day, where it is not the item itself ("the memo"). */
  dueFor?: string;
  /** The person the line names as the one whose record it is, when that is not the speaker. */
  owner?: string;
  details?: { label?: string; value?: string }[];
  /** The item on record it is, by id, as the model read it. */
  sameAs?: string;
  /** The model's own few words for the thing, the same across every line of one batch about it: how two lines of one batch are one item. */
  thing?: string;
  /** Other items on record this line shows are the same thing as sameAs, to be folded into it. */
  merges?: string[];
}

/** A person in the check-in, with the names a line may call them by. */
export interface APersonALineMayName {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  nameGiven?: string | null;
}

const aWord = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const theNamesOf = (p: APersonALineMayName): string[] => {
  const full = [p.firstName, p.lastName].map((x) => (x ?? '').trim()).filter(Boolean).join(' ');
  const given = (p.nameGiven ?? '').trim();
  return [...new Set([full, (p.firstName ?? '').trim(), given, given.split(/\s+/)[0] ?? ''].filter((n) => n.length >= 2))];
};
const saysTheName = (text: string, name: string) => new RegExp(`(?:^|[^\\p{L}])${aWord(name)}(?=$|[^\\p{L}])`, 'iu').test(text);

/**
 * WHOSE A RECORD IS: WHOEVER WILL DO THE THING (Halden round 3, group 8; R10, R39). It was always the speaker (run-26), so Ibrahim's
 * "Draft for you to sign this week", said to Hajiya, was his open promise for nine weeks while the draft sat with her to sign. The
 * reading names the owner from what the line means, and only a person in this check-in can be named: the name must be exactly one
 * of them. Anything else, or nothing, is the speaker, so run-26's "I signed for the loan" (Musa's own doing) stays Musa's. Who may
 * READ a record is unchanged: the board serves each record under the person who said it (board.service, run-26), so nobody reads a
 * line they could not read before.
 */
export function theOwnerTheLineNames(
  offered: string | null | undefined,
  line: { text: string; participantId: string },
  people: readonly APersonALineMayName[] | null | undefined,
): string {
  const named = squash(String(offered ?? ''));
  if (!named) return line.participantId;
  const hits = (people ?? []).filter((p) => theNamesOf(p).some((n) => squash(n) === named));
  return hits.length === 1 ? hits[0].id : line.participantId;
}

const squash = (s: string) => s.toLowerCase().replace(/[‘’“”'"]/g, '').replace(/\s+/g, ' ').trim();

/*
 * A NAME IS IN A LINE'S WORDS WHEN EVERY WORD OF IT IS ONE OF THE LINE'S WORDS (the 20 December demo run, F2.3). Tunde said "We also sent
 * a new IDEC application to the ministry today, for the boiler parts.", the reading named it "IDEC application for the boiler parts", and
 * the name was dropped because those words are not one unbroken run of the line, so the application and its ₦40,000,000 never reached
 * the board. The name still has to be made of the line's own words; only their being next to each other is no longer asked.
 */
const theWordsOf = (s: string) => new Set(String(s ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
export function theLineSaysTheName(line: string, name: string): boolean {
  const said = theWordsOf(line);
  const named = [...theWordsOf(name)];
  return named.length > 0 && named.every((w) => said.has(w));
}

/*
 * A WORD THAT POINTS AT SOMETHING ELSE IS NOT A RECORD'S NAME (item 21, the engineering board). Ifeoma's task list
 * held rows named "it" ("I expect it to take about five weeks."), "that migration" and "this": a name that is only a
 * pronoun, or "that", "this", "these" or "those" before one or two words, names nothing anybody could find again. Not
 * kept when a check-in is read, and not served from rows already stored.
 */
const ONLY_POINTS_ELSEWHERE = /^(?:it|its|this|that|these|those|them|they|he|she|him|her|one|ones|something|everything|anything|the same|(?:this|that|these|those|which|what)(?:\s+[\p{Ll}-]+){1,2}|(?:\d+|some|all|most|many|few|each|one|two|three|four|five|six|seven|eight|nine|ten)\s+of\s+(?:those|these|them|it|that))$/u;
/*
 * ONE THING UNDER TWO ARTICLES IS ONE RECORD (item 21, the law firm matter). Adaeze's deadlines held "a four-hour
 * acknowledgement" and "the four-hour acknowledgement" as two rows. A name is compared without a leading "a", "an" or
 * "the", and without its case.
 */
/* And "to improve our customer retention" is "improve our customer retention" (the where-next board's themes). */
export const theSameName = (name: string | null | undefined): string => squash(String(name ?? '').replace(/^\s*(?:a|an|the|to)\s+/i, ''));

export function aNameThatNamesSomething(name: string | null | undefined): boolean {
  const n = (name ?? '').trim().replace(/[.,;:!?]+$/, '');
  /* "something I don't have" (the loans board): a name that starts with "something" names nothing. */
  if (/^(?:something|anything|nothing|everything)\b/i.test(n)) return false;
  /* "two shops on Ngong Road" (Drop Access, 16 October): a count of places names no customer anybody could find again. */
  if (/^(?:\d+|a few|a couple of|some|several|many|two|three|four|five|six|seven|eight|nine|ten)\s+(?:other\s+|new\s+|more\s+)?(?:shops?|stores?|customers?|businesses|business|hotels?|supermarkets?|clients?|leads?|offices?|kiosks?|outlets?|places?)\b/i.test(n)) return false;
  return !!n && !ONLY_POINTS_ELSEWHERE.test(n.charAt(0).toLowerCase() + n.slice(1));
}

/**
 * ONLY WHAT THE LINE SAYS. A record the model offers is kept only when its line is one of the lines
 * it was given, its kind belongs to this kind of work, and its name is in that line's words. A stage
 * must be one of the stages; a date must be a real date. Everything else is dropped, never guessed.
 */
/* A line that names a business of its own ("Ngong Road Minimart wants ...") does not go on from the line before it. */
const A_CUSTOMER_NAMED = /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:Cafe|Gym|Hotel|Stores?|Shop|Mart|Minimart|Supermarket|Hardware|Electricals|Offices|Supplies|Spa|Fresh|Foods|Deli|Butchery|Ltd|Limited)\b/;

export function onlyRecordsTheLinesSay(
  kind: KindOfWork,
  offered: AnOfferedRecord[] | null | undefined,
  /** `type` is the record's own kind of line: COMMITMENT where it is somebody's promise. */
  lines: { id: string; text: string; participantId: string; createdAt?: Date | string | null; type?: string | null }[],
  leadsStages: unknown,
  /** The people in the check-in, so a record the speaker says is somebody else's is theirs. See theOwnerTheLineNames. */
  people: readonly APersonALineMayName[] = [],
  /** The deals on record, so a line that names only a deal's contact ("Rose said she will buy") is about that deal (point 6). */
  dealsOnRecord: readonly { name: string; fields?: Record<string, string> | null; ownerParticipantId?: string | null }[] = [],
  /** Every record on file, so a line the model reads as about one of them ("Petition adjourned again") is that record, however it is worded. */
  onRecord: readonly { id: string; kind: string; name: string }[] = [],
): { kind: string; name: string; saidAs: string | null; stage: string | null; dueAt: Date | null; fields: Record<string, any>; sourceEntryId: string; ownerParticipantId: string; ownerNamed: boolean; sameAs: string | null; thing: string | null; merges: string[] }[] {
  const byId = new Map(lines.map((l) => [l.id, l]));
  const allowed = new Set(itemKindsFor(kind));
  const out: ReturnType<typeof onlyRecordsTheLinesSay> = [];
  const seen = new Set<string>();
  /*
   * A LINE ABOUT A THING ANOTHER LINE OF THE BATCH NAMES IS KEPT ON IT, UNDER THAT NAME (the 19 December demo run, F5.E3). "We sent a new IDEC
   * application for the boiler parts" and then "₦40,000,000." are one thing, and the reading gives both the same `thing`; the second was
   * dropped because the name was not in its words, so the value never reached the item. The name only has to be said once in the batch.
   */
  const namedInTheBatch = new Map<string, string>();
  for (const r of offered ?? []) {
    const line = r.lineId ? byId.get(r.lineId) : undefined;
    const n = (r.name ?? '').trim();
    if (line && r.thing && n && theLineSaysTheName(line.text, n) && !namedInTheBatch.has(squash(r.thing))) namedInTheBatch.set(squash(r.thing), n);
  }
  for (let r of offered ?? []) {
    const line = r.lineId ? byId.get(r.lineId) : undefined;
    /*
     * THE RECORD A LINE IS ABOUT, BY WHAT IT IS ABOUT (Halden quarter test, R49). "Petition adjourned again, to 21st Oct" is about the
     * petition hearing on record. The model reads which record a line is about from its meaning and says so in sameAs; that record is
     * kept under its own name, so the update reaches it, never a second item named from the new wording.
     */
    /* The item on record it is, by its id alone: the model read it by meaning. Its kind is what this reading says it is, where that is a
       kind this check-in keeps, else the item's own (rule 2: no kind check). An item kept before the check-in's kind was read is what the
       latest reading says, so Ruth's Kigulya fridge, kept as an office's item, is an incident once she reports on distribution (D-03-R7-02). */
    const onFile = r.sameAs ? onRecord.find((a) => a.id === r.sameAs) : undefined;
    const namedElsewhere = !onFile && r.thing ? namedInTheBatch.get(squash(r.thing)) : undefined;
    const name = (onFile?.name ?? namedElsewhere ?? r.name ?? '').trim();
    const theKind = r.kind && allowed.has(r.kind) ? r.kind : onFile?.kind ?? r.kind;
    if (!line || !theKind || !allowed.has(theKind) || !name || name.length > 120 || !aNameThatNamesSomething(name)) continue;
    r = { ...r, kind: theKind };
    if (!onFile && !namedElsewhere && !theLineSaysTheName(line.text, name)) {
      /* A line that names only the contact at a customer the speaker already has on record is about that deal (Hafsah's point 6). */
      const theirs = r.kind === 'deal' ? dealsOnRecord.find((d) => squash(d.name) === squash(name) && (!d.ownerParticipantId || d.ownerParticipantId === line.participantId)) : undefined;
      /*
       * AN ANSWER THAT GOES ON FROM THE LINE BEFORE IT (the four criteria, Drop Access test bed, 18 October). Joseph said "Juja
       * Hardware: I met Mr Kariuki again, he still wants 5 units." and then "He has about KES 22,500 for the 5 units.", which names
       * nobody. A deal line that names no customer is about the deal that the same person's line just before it, in this check-in,
       * named. Only the line just before, and only by the same person.
       */
      const at = lines.indexOf(line);
      const before = at > 0 ? lines[at - 1] : null;
      const goesOn = r.kind === 'deal' && !!before && before.participantId === line.participantId && !A_CUSTOMER_NAMED.test(line.text)
        && (theLineSaysTheName(before.text, name) || (!!theirs && aLineIsAbout(before.text, theirs)));
      if (!goesOn && (!theirs || !aLineIsAbout(line.text, theirs))) continue;
    }
    /* A person in the check-in is never a customer, a deal or any other record (pilots after fixes, 14 October): Joseph's
       "She wants 12,000 for 10 units" became a deal called "Mercy". */
    if (isOneOfThePeople(name, people)) continue;
    const section = RECORDS_FOR_EACH_KIND[kind].find((s) => s.itemKinds.includes(r.kind!))!;
    const stage = theStagesALineMayGive(section, leadsStages).find((s) => s.toLowerCase() === (r.stage ?? '').trim().toLowerCase()) ?? null;
    const saidOn = line.createdAt ? new Date(line.createdAt) : new Date();
    /* A day given for something other than the item, in a line that is somebody's promise, is that promise's own day, kept on the promise: never
       the item's (retest 34, D-17-R34-01: George's "I'll get a photo of the voucher on Monday morning" made Monday 25 January the payment's due
       day, and every writer then said "the payment is due on Monday 25 January", after the promise was called off too). */
    const forTheirPromise = !!String(r.dueFor ?? '').trim() && line.type === 'COMMITMENT';
    const dueDay = forTheirPromise ? null : aDayInTheYearItWasSaid((r.due ?? '').trim(), line.text, saidOn);
    const due = dueDay ? new Date(`${dueDay}T00:00:00.000Z`) : null;
    let fields: Record<string, any> = everyDayNamedRight(plainFields(Object.fromEntries((r.details ?? []).map((d) => [d?.label ?? '', d?.value ?? '']))), saidOn);
    /* What is due on that day, kept with the day, so a day a later line moves never carries it (theThingDue). */
    if (dueDay && String(r.dueFor ?? '').trim()) fields[DUE_FOR] = { day: dueDay, what: String(r.dueFor).trim() };
    if (isASalesKind(kind) && r.kind === 'deal') {
      /*
       * The value is the whole deal's: a price for one unit or a discount is kept under its own name (Hafsah's point 5). And only
       * the units and value this line says, or the same person's line just before it that it goes on from (Drop Access run 1, A2:
       * "Units: 40" was written on Juja Hardware from "I can ask Grace again. I'll do it today.").
       */
      const at = lines.indexOf(line);
      const before = at > 0 && lines[at - 1].participantId === line.participantId ? [lines[at - 1].text] : [];
      fields = withTheValueWorkedOut(fields, [line.text, ...before], { onlyNumbersSaid: true });
      /* A buying date is a real day, or it is not kept; where the model gave none, the line's own words are read for one (point 6). */
      const day = theBuyingDateOf(fields) ?? theDayItCouldBeSigned(fields[COULD_SIGN], saidOn) ?? aBuyingDateSaid(line.text, saidOn);
      delete fields[BUYING_DATE];
      if (day) { fields[BUYING_DATE] = day; delete fields[COULD_SIGN]; }
    }
    const key = `${r.kind}|${squash(name)}|${line.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    /* Named, the speaker included: a stakeholder the speaker says they deal with is theirs, never left with whoever named it first (D-08-R14-05). */
    const named = theOwnerTheLineNames(r.owner, { ...line, participantId: '' }, people);
    const owner = named || line.participantId;
    /* The name this line gives an item on record, where the line says it word for word: the item's own name stays its name unless the reading
       that owns the item gives it again (board.listener, D-08-R19-01). */
    const saidAs = onFile && r.name?.trim() && squash(line.text).includes(squash(r.name)) && aNameThatNamesSomething(r.name.trim()) ? r.name.trim() : null;
    out.push({
      kind: theKind, name, saidAs, stage, dueAt: due && !isNaN(due.getTime()) ? due : null, fields, sourceEntryId: line.id,
      ownerParticipantId: owner, ownerNamed: !!named,
      sameAs: onFile?.id ?? null,
      thing: squash(String(r.thing ?? '')) || null,
      merges: onFile ? [...new Set((r.merges ?? []).filter((m) => m !== onFile.id && onRecord.some((a) => a.id === m)))] : [],
    });
  }
  return out;
}

/**
 * A DAY GIVEN WITHOUT A YEAR IS IN THE YEAR IT WAS SAID (Halden quarter test, R49). Ibrahim said "next sitting 2nd Dec" in September 2026,
 * and the board read 2 December 2024, "728 days ago". The model gives a day as YYYY-MM-DD; where the line's own words do not say that
 * year, the year is the one that puts the day nearest the day the line was said. A year the line says is kept as said. Null where the
 * day is not a real one.
 */
export function aDayInTheYearItWasSaid(day: string, words: string, saidOn: Date): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day ?? '').trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const real = (yy: number) => { const t = new Date(Date.UTC(yy, mo - 1, d)); return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? t : null; };
  if (!real(y)) return null;
  if (new RegExp(`\\b${y}\\b`).test(String(words ?? '')) || isNaN(saidOn.getTime())) return m[0];
  const at = saidOn.getUTCFullYear();
  const nearest = [at - 1, at, at + 1]
    .map((yy) => ({ yy, t: real(yy) }))
    .filter((x): x is { yy: number; t: Date } => !!x.t)
    .sort((a, b) => Math.abs(a.t.getTime() - saidOn.getTime()) - Math.abs(b.t.getTime() - saidOn.getTime()) || b.yy - a.yy)[0];
  return nearest ? nearest.t.toISOString().slice(0, 10) : null;
}

/** Whether a record's name is only a person in the check-in: their first name, their full name, or the name given for them. */
export function isOneOfThePeople(name: string, people: readonly APersonALineMayName[]): boolean {
  const n = squash(name.replace(/['’]s$/i, ''));
  if (!n) return false;
  return people.some((p) => {
    const first = squash(p.firstName ?? '');
    const full = squash([p.firstName, p.lastName].filter(Boolean).join(' '));
    const given = squash(p.nameGiven ?? '');
    return (!!first && n === first) || (!!full && n === full) || (!!given && n === given);
  });
}
