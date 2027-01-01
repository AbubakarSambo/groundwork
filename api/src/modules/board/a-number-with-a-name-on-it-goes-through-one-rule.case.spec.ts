import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { targetsFor, UNLESS_SOMEBODY_SAYS } from './whose-number-is-whose-business';
import { ReportsService } from '../reports/reports.service';
import { BoardService } from './board.service';
import { prismaFor } from './__fixtures__/a-page-that-contradicts-itself';

/**
 * THE RULE WAS RIGHT, WRITTEN ONCE, AND USED ONCE.
 *
 * `targetsFor` has existed since targets gained owners, and it says the thing this product believes:
 * a person sees their own number and the total it belongs to, and nobody else's, unless the lead
 * chose otherwise. It had exactly one caller - the conversation.
 *
 * The board showed every owned target to everybody, and read `whoSeesTargets` only to nudge the lead
 * about targets that had no owner. The ground read - which the whole Context tab renders from - sent
 * `ownerParticipantId` for every row, filtered by nobody. So the rule held in the one place somebody
 * had remembered it and nowhere else, which is the same shape as `isCovered` being used in billing
 * and no gate.
 *
 * Asked of the real read on 23 September 2026, as a participant on a default THEIR_OWN ground: two
 * numbers that were not hers, one of them her colleague's and one the lead's. The same symptom the
 * expectations fix was written for, back through a second field.
 */
describe('a number with somebody\'s name on it', () => {
  const t = (name: string, target: number, owner: string | null) => ({ name, target, ownerParticipantId: owner });
  const all = [t('the whole team', 500, null), t('hers', 150, 'rita'), t('his', 150, 'kunle'), t('the lead\'s', 50, 'lead')];

  it('reaches its owner, the lead, and nobody else', () => {
    const hers = targetsFor(all, 'rita', 'their own');
    expect(hers.shown.map((x) => x.name)).toEqual(['the whole team', 'hers']);
    /* The whole it belongs to, because a number with no whole is a chore rather than a target. */
    expect(hers.alsoSay).toBeTruthy();
    expect(targetsFor(all, 'lead', 'their own', { isLead: true }).shown).toHaveLength(4);
    expect(targetsFor(all, 'rita', 'everybody').shown).toHaveLength(4);
  });

  it('and the default is the narrow one', () => {
    expect(UNLESS_SOMEBODY_SAYS).toBe('their own');
  });
});

/**
 * AND EVERY SURFACE THAT SHOWS A TARGET ASKS IT.
 *
 * Three surfaces render targets: the conversation, the board, and the ground read behind the Context
 * tab. Each one that hands out `ownerParticipantId` has to have gone through `targetsFor` first, and
 * this fails on a fourth that forgets - which is how the second one happened.
 */
describe('every surface that hands out whose number it is', () => {
  const API = join(__dirname, '../..');
  const walk = (at: string, out: string[] = []): string[] => {
    for (const name of readdirSync(at)) {
      const p = join(at, name);
      if (statSync(p).isDirectory()) { if (name !== 'node_modules' && name !== 'dist') walk(p, out); }
      else if (/\.ts$/.test(p) && !/\.spec\.ts$/.test(p)) out.push(p);
    }
    return out;
  };

  /**
   * EVERY FILE THAT TOUCHES THE COLUMN IS EITHER A READER THAT ASKS THE RULE, OR ON THIS LIST.
   *
   * Classified rather than pattern-matched, because the pattern cannot tell a surface handing a
   * number to a person from code that writes an owner or adds figures up. A new file touching the
   * column fails here and somebody has to say which of the two it is - the same shape as the mail
   * classification that caught two unclassified senders earlier today.
   */
  const NOT_HANDING_IT_TO_A_READER: Record<string, string> = {
    'modules/board/board.listener.ts': 'writes owners onto targets read out of a sheet',
    /* Request 76: the owner of a deal, a release or a deadline (WorkItem), never of a target. The board serves those rows behind its own walls. */
    'modules/board/the-kind-of-work.ts': 'the owner of a record of the kind of work, such as a deal or a deadline, not of a target',
    'modules/documents/documents.service.ts': 'writes owners when a document of targets is read',
    'modules/documents/what-a-document-holds.ts': 'the shape a document is read into, before anybody reads it',
    /* 30 September (58960b6d): the one write, on a yes, of the owners a document's read already resolved. */
    'modules/documents/write-a-documents-numbers.ts': 'writes the owners a document read resolved, once somebody says yes',
    /* Week 13: the one place it names an owner is the goal it writes when the lead confirms a
       proposal from their own plan. Every proposal route is the lead's alone (403 for everyone else). */
    /* Ask Groundwork's recall (f25e97d9) selects each target's owner only to hand it to
       targetsHiddenFrom, which asks targetsFor itself; it never serves an owner or a number. */
    'modules/assistant/assistant.service.ts': 'reads owners only to hand them to targetsHiddenFrom, which asks the one rule; serves neither',
    'modules/grounds/a-plan-is-many-proposals.service.ts': 'writes an owner onto a goal the lead confirmed from their own plan; only the lead reads proposals',
    /*
     * Arithmetic, not a field: the report selects the column to add per-person figures up for the
     * synthesis. What the report RENDERS goes through its own reader wall - own-reads-only and
     * a-manager-sees-the-report-not-the-words - which is a different rule with different questions
     * about departments and exact words. Whether that wall says the same thing as this one about a
     * peer's target is a question of its own and is not answered here.
     */
    'modules/reports/reports.service.ts': 'adds per-person figures up for the synthesis; its own reader wall decides what renders',
    /* Week 16: rows a test hands the report and the board, which then go through targetsFor there. */
    'modules/reports/__fixtures__/today-sales-team.ts': 'test rows for the week 16 specs; what-today-reads-from-the-record asks targetsFor',
    /* 1 October (ece6f8cd): joins rows that are one thing. It reads the owner only to keep two people's
       numbers apart, and it is handed `out.objectives` after the board has asked targetsFor, so it
       only ever sees what this reader may read. Proved below on the real board, as each reader. */
    'modules/board/one-count-per-thing.ts': 'joins rows the board already passed through targetsFor; it reads the owner only to keep two people apart',
    /* Week 12b (d45afaca): the shape of one target in a week, and the sentence for it. It is handed only
       the rows the-weekly-report.service.ts has already passed through targetsFor for this reader. */
    'modules/reports/the-weekly-report.ts': 'the shape and sentence of a target in a week; its service asks targetsFor before handing rows in',
    /* Hafsah, 4 October (decision 89): the four suites files are excused. None shows anybody a number
       they could not already read. */
    'modules/suites/__fixtures__/aisha-review.ts': 'test rows a review spec hands in, like the other fixtures here',
    'modules/suites/a-week-drafted-from-the-record.ts': "reads only the person's own work records to draft their own week; never a target",
    'modules/suites/what-they-own-while-away.ts': "reads only a target's name and due date, never its number, for a reader who may read that board",
    'modules/suites/the-record-read-for-a-review.ts': "the person's own goals, served only to them and whoever runs that check-in, no wider than targetsFor",
    /* Request 70: the forecast reads the owner only to leave out a target that is one person's. It is handed
       `out.objectives` after the board has asked targetsFor, so it only ever sees what this reader may read. */
    'modules/board/the-switchboards-own-sections.ts': 'the forecast reads the owner only to leave one person\'s number out; it is handed rows the board passed through targetsFor',
    'modules/board/__fixtures__/a-page-that-contradicts-itself.ts': 'test rows for a-board-that-does-not-contradict-itself; the board asks targetsFor',
    /* Anchor piece 24: it reads the owner of an aim only to see whether an aim has no owner. It reads no
       number and no target, and what it writes is offered to the lead alone (the 'recommended check-ins'). */
    'modules/detectors/the-anchor-recommendations.ts': 'reads only whether an aim has an owner, never a number; the offer it writes is the lead\'s alone',
    /* Anchor piece 19: ideas are work items of kind 'idea'. These read who raised an idea, never a target or a number,
       and an idea is served only to the people in that check-in (decision 96 item 10). */
    'modules/conversation/ideas-from-the-team.ts': 'reads who raised an idea (a work item), never a target or a number',
    'modules/board/the-anchor-month-record.ts': 'reads who raised each captured idea, never a target or a number; served to the lead and to the people in that check-in',
    /* Anchor pieces 26 and 27: a request offered in the check-in waits as a work item of its own; it holds no target and no number. */
    'modules/conversation/a-request-offered-in-the-check-in.ts': 'keeps which request was offered to whom (a work item), never a target or a number',
    /* Request 117: the sales board as the fifth review read it; the board asks targetsFor over these rows. */
    /* Decision 120: the lead's daily nudge names a team target that is behind. It selects only targets with nobody's name on them (ownerParticipantId null, never a decision about a person), so it
       serves no owner and no one person's number, and it goes to the lead who runs the check-in, whom targetsFor shows every target. */
    'modules/engagement/the-leads-daily-nudge.ts': 'reads only team targets with nobody\'s name on them, for the lead who runs the check-in; never an owner and never one person\'s number',
    /* Drop Access, 16 October: a sales check-in's conversation is given the person's own deals and leads (work items), read by their own id. Never a target or anybody else's. */
    'modules/conversation/what-a-sales-check-in-gathers.ts': "reads only the person's own deals and leads (work items), by their own id, for their own check-in; never a target or a number",
    'modules/board/__fixtures__/sales-board-review-5.ts': 'test rows for the request 117 specs; the board asks targetsFor',
    /* Drop Access, 17 October: counts a sales aim from the deals on record. It reads a deal's owner and an aim's owner only to count each
       person's own deals; the board and the weekly report hand the counts on only through targetsFor. */
    'modules/board/a-sales-aim-is-counted-from-the-deals.ts': "counts each aim from the deals its holder owns; serves nobody, and its callers ask targetsFor before anything is read",
    /* Drop Access, 17 October: places a wait on a customer on its deal. It reads a deal's owner (a work item), never a target or a number. */
    'modules/board/a-customers-reply-is-on-its-deal.ts': 'reads the owner of a deal (a work item) to place a wait on it, never a target or a number',
    /* Drop Access run 1, item 15: the lead's morning summary says which deals have stalled. It reads a deal's name and owner (work items), never a target or a number, for the lead who runs the check-in. */
    'modules/board/the-deals-that-have-stalled.ts': "reads each deal's name and owner (work items) to say which has stalled, for the lead who runs the check-in; never a target or a number",
    /* Drop Access, 17 October: the sales week in numbers. It is handed only the rows the-weekly-report.service.ts has already passed through targetsFor for this reader. */
    'modules/reports/the-sales-week-in-numbers.ts': 'the shape and sentence of a sales target in a week; its service asks targetsFor before handing rows in',
    /* Drop Access, 18 October: a sales check-in's reports read from the deals. It reads a deal's owner (a work item) to say what moved and to
       ask a person about their own deal; it never reads a target or an aim. Its caller hands each reader only their own deals or the team's day. */
    'modules/reports/a-sales-report-read-from-the-deals.ts': "reads the owner of a deal (a work item) to say what moved or ask about one's own deal; never a target or a number",
    /* Hafsah, 18 October: a lost deal is listed once, with whose it is. It reads a deal's owner (a work item) from rows the board has already narrowed for this reader; never a target or a number. */
    'modules/board/each-deal-in-its-group.ts': "lists each lost deal with its owner (a work item), from rows already narrowed for this reader; never a target or a number",
    /* Hafsah, 18 October: the Context tab reads each target once. It only leaves out a target or an expectation that says a target again; grounds.service asks targetsFor over what is left before anything is served. */
    'modules/grounds/the-context-reads-each-target-once.ts': 'only leaves out targets said again; serves nobody, and grounds.service asks targetsFor over what is left',
    /* Hafsah, 18 October: the targets from the lead's words wait for her yes. It shapes a held target (whose it is) for a card served to the lead alone, whom targetsFor shows every target. */
    'modules/grounds/the-leads-targets-wait-for-her-yes.ts': "shapes a held target for the lead's own confirm card, which only the lead is served; she reads every target",
    /* Drop Access short run, item 6: a rep is asked only about their own deals. It reads a deal's owner (a work item) to leave another rep's customers out of what this rep is asked; never a target or a number. */
    /* Hafsah's quality pass, 18 October: what each deal still needs, and from whom. It reads a deal's owner (a work item) to say whose step it is, from rows and waits the board has already narrowed for this reader; never a target or a number. */
    'modules/board/what-a-deal-still-needs.ts': "reads the owner of a deal (a work item) to say whose step it is, from rows and waits already narrowed for this reader; never a target or a number",
    /* Hafsah's quality pass, 18 October, Q6: what to coach each rep this week. It reads each deal's owner (a work item) to say whose work a line is about, for the lead alone; never a target or a number. */
    'modules/board/what-to-coach-this-week.ts': "reads the owner of a deal (a work item) to say whose work a line is about, for whoever runs the check-in; never a target or a number",
    'modules/conversation/asking-for-what-they-left-out.ts': "reads the owner of a deal (a work item) only to leave another rep's customers out of what this rep is asked; never a target or a number",
    /* Hafsah's quality pass, 18 October, sections 4 to 6: the sales reports read from the record. Each reads a deal's owner (a work item), and each person's
       own target only where the reader may read it: the lead, who runs the check-in and whom targetsFor shows every target, or that person about their own. */
    'modules/reports/the-sales-readings-for-a-report.ts': "reads a deal's owner (a work item) and each person's target only for the lead who runs it, or for that person's own report; never another person's number to a person",
    'modules/reports/the-sales-team-report-from-the-record.ts': "shapes the team's report from the deals and the targets its caller hands in for the lead alone; serves nobody itself",
    'modules/reports/the-sales-week-in-words.ts': "keeps each person's lines by label with their own target; the weekly read hands a person only their own lines and the lead every line",
    /* Release 1B, pull request 2 of 3: proof added in a check-in is filed on its item. It reads a work item's owner only to prefer the person's own item when filing; it serves nobody, and never reads a target or a number. */
    'modules/documents/proof-filed-on-its-item.ts': "reads a work item's owner only to file proof on the person's own item; serves nobody, never a target or a number",
    /* Release 2, pull request 2 of 3: the collections record, board and reports. Each reads a bill's owner (a work item: a fee note, an invoice or a loan) to say who
       follows it up, and the service walls the bills to the reader before anything is built (the lead every bill, a person their own). None reads a target or a number on one. */
    'modules/board/the-collections-record.ts': "writes each bill as a work item owned by the person who said it; serves nobody, never a target or a number",
    'modules/board/the-collections-board.ts': "reads a bill's owner (a work item) to say who follows it up, from bills already walled for this reader; never a target or a number",
    'modules/board/the-collections-board.service.ts': "reads each bill's owner (a work item) to wall the bills to the reader before the board is built; never a target or a number",
    'modules/reports/the-collections-reports.ts': "reads a bill's owner (a work item) to say whose it is, from bills already walled for this reader; never a target or a number",
    'modules/board/a-fee-note-due-on-an-event.ts': "reads the bills that wait for an event (work items) to write their day from a matter check-in's line; serves nobody, never a target or a number",
    'modules/board/the-matter-board.ts': "reads a deadline's or a wait's owner (work items) to say they are the reader's own, from rows already walled for this reader; never a target or a number",
    'modules/board/the-matter-board.service.ts': "reads each deadline's owner (a work item) to wall the matter board to the reader before it is built; never a target or a number",
    'modules/grounds/__fixtures__/muchemi-and-co.ts': 'hand-written test rows for Release 2: fee notes as work items, never a target',
    'modules/grounds/__fixtures__/a-small-lender.ts': 'hand-written test rows for Release 2: loans as work items, never a target',
    /* Engine test, second run: the facts each conversation and each judgement is given about deals. */
    'modules/conversation/their-own-deals-and-what-is-on-file.ts': "reads a deal's owner (a work item) to keep only the person's own deals, and only their own target, which the caller reads for them; never another person's number",
    'modules/reports/proof-on-file-is-never-asked-for.ts': "reads a sale's owner (a work item) to name whose sale it is in the judgement, which only the lead who runs the check-in reads; never a target or a number",
    /* The direct morning, 19 October. The lead's four parts read the team's aim only from the board as already served to her (objectives that
       went through targetsFor in board.service), and a matter's deadlines by their owner (work items) to say whose they are. It is sent to
       the lead who runs the check-in alone. */
    'modules/engagement/the-direct-morning.ts': "reads the team's aim only from the lead's board as served (already through targetsFor), and a deadline's owner (a work item); sent to the lead alone",
    /* "Somebody has checked in" says what they reported: it reads that person's own work items (deals and fee notes) by their own id, for the lead who runs the check-in. Never a target or a number on one. */
    'modules/engagement/what-they-reported.ts': "reads one person's own work items by their own id to say what they reported, for the lead who runs the check-in; never a target or a number",
    /* Each team member's personal opening: their own deals (work items), kept by their own id, and the people at each of their customers. Never a target or anybody else's number. */
    'modules/conversation/the-one-thing-today.ts': "keeps only the person's own deals and bills (work items) by their own id for their own opening; never a target or anybody else's number",
    /* Groundwork does the managing, part 1: each person's record reads a deal's or a bill's owner (a work item) to keep figures and focus to their own items. */
    'modules/board/the-persons-record-store.ts': "reads a deal's or a bill's owner (a work item) to keep a person's figures and focus to their own items; never a target or a number",
    /* Groundwork does the managing, part 2: each person's part of the lead's board reads their own records (work items) by their own id, for the deadline and reassign taps, and is served to the lead who runs the check-in alone. Never a target. */
    /* The final real-model check's follow-up: which of a person's own deals a promise of theirs is about, read from their own conversation. Never a target. */
    'modules/board/the-deal-a-promise-is-about.ts': "reads a deal's owner (a work item) only to keep a person's promise to their own deals; serves nobody, never a target or a number",
    /* Release 3, raising invoices on time: who raises a bill is read from the bill's owner (a work item), to tell that person in their own check-in. */
    'modules/board/raising-invoices-on-time.ts': "reads a bill's owner (a work item) to tell the person who raises it in their own check-in; never a target or a number",
    /* Release 6, direction: a person's goals, to keep a version of each when they recommit, and to say who has realigned. Read by that person,
       and named to others only for an admin and the lead of that goal's team (who-reads-a-persons-goal-on-the-direction-page.spec.ts). */
    'modules/direction/direction.service.ts': "reads a person's own goals to recommit them, and names a goal only to an admin and the lead of its team",
    'modules/direction/the-direction.ts': "says which goals the brief stops, from the goals the service already walled for this reader",
    'modules/direction/__fixtures__/baridi-direction.ts': 'hand-written test data for the direction specs',
    /* The offline eval bench, 17 December 2026: it writes made-up goals into a temporary database on this computer before asking for a reply. It is left out of the production build. */
    'modules/conversation/eval-bench/target.ts': 'writes invented test data into a temporary local database for the eval bench; serves nobody',
    /* Release 7, a review built from check-ins: the person's own goals and their versions, read for that person's review only. */
    'modules/suites/the-reviews.service.ts': "reads the reviewed person's own goals and their versions, for that person's review, under the review's own readers",
    'modules/suites/the-running-record.ts': "reads a person's own goal versions for their own running record and self-review, read by that person alone",
    /* Polish round 1, 26 October 2026: Ask reads the record a reader may read. A lead reads their team's deals and whose each is; anybody else only their own. Never a target or a number. */
    'modules/assistant/a-question-is-answered-from-the-documents.ts': "reads each deal's owner (a work item) for Ask: the lead who runs the check-in reads the team's, anybody else only their own; never a target or a number",
    /* Fix plan, pattern 1 (28 October 2026): one counter for an aim's number. It counts only the aims its caller hands in, after the caller has
       read them through targetsFor (my-work.ts, your-board.service.ts, board.service.ts), and reads a deal's or a bill's owner to count each aim's own. */
    'modules/board/an-aim-is-counted-now.ts': "counts only the aims its caller hands in, already read through targetsFor, from each aim's own deals or bills; serves nobody",
    /* Fix plan 17 November, group B: the material for one person's assessment holds the team's aims and that person's own and never another person's, stricter than targetsFor for every reader (even the lead's own read keeps only her own share), because the assessment is read by pages for other readers. It serves nobody itself. Added to this list 19 November, when the spec was found failing on it. */
    'modules/conversation/assess-the-conversation.ts': "builds one person's assessment material from the team's aims and that person's own, never another person's, a stricter rule than targetsFor for every reader; serves nobody itself",
    /* A goal changed by its lead, 22 November 2026: works out and writes the change to the one goal row from the lead's own words, and names whose goal
       it was in the check-in's log. It serves nobody itself; who may read what the goal was is decided by its callers (theChangeAsASentence's whatItWas). */
    'modules/grounds/a-goal-changed-by-its-lead.ts': "writes a goal changed by its lead to the one goal row and keeps whose it was in the log; serves nobody itself, and its callers decide who reads what it was",
    'modules/board/your-team-person-by-person.ts': "reads each person's own records (work items) by their own id, for the lead who runs the check-in alone; never a target or a number",
    /* Halden quarter test, R49 and R50 (27 November 2026): the patterns across an office's open items are the model's reading, and it is told whose
       each item is. Added here 2 December, when the spec was found failing on it. */
    'modules/board/the-patterns-in-an-offices-items.ts': "reads each office item's owner (a work item) to tell the model whose it is when it reads the patterns across the items, and writes the patterns back on the items; serves nobody itself, never a target or a number",
    /* Round 3 whole suite, 2 December: the reconciliation's differences (eb3fb733e). A difference's owner is whoever sent the cash book it is
       about, and every reader is walled by that owner (theDifferencesThisReaderMaySee, theDifferencesThisReaderMayRead). Never a target. */
    'modules/alignment/the-reconciliation-runs.ts': "reads who sent the cash book a difference is about, so the difference and its amount go only to that person and whoever runs the check-in; never a target",
    /* Round 3 whole suite, 2 December: a message carried from Ask (7eb6b9e62). It reads a work item's owner, and each line goes only where
       the board's one rule for a record says the sender may read it (who-may-read-a-record.ts). Never a target. */
    'modules/assistant/a-message-is-carried.ts': "reads a work item's owner and who said its line, to carry only lines the board's record rule lets the sender read; never a target or a number on one",
    /* Targets a lead adds in Ask (D-173, D-209, D-226): the targets she said, each with the person in her check-in she named as its holder,
       said back to her alone for her yes. Added here 17 December, when the spec was found failing on it. */
    'modules/assistant/a-goal-changed-in-ask.ts': "builds the targets a lead said for a check-in she runs, each with the holder she named, and says them back to her alone; reads nobody else's number",
    /* D-344M (20-day run, 17 December): the rule on every write of a target row, so a team target's name never holds a person's share.
       It reads a row's owner only to know whether the row is the team's; it writes, and serves nobody. Added here 17 December, when the spec was found failing on it. */
    'modules/prisma/a-team-target-names-nobody.ts': "reads a target row's owner on a write only to tell a team target from a person's, so the team's name holds nobody's share; writes, serves nobody",
    /* Fix plan 13, Q1 (20-day run, retest 13, 20 December): the one builder of where each thing stands now reads each target with its holder,
       and every writer it hands them to reads them through its own reader's rule (the risk writer's team reading and the shared picture
       through targetsFor and theTargetsEverybodyMayRead). Added here 20 December, when the spec was found failing on it. */
    'modules/board/where-each-thing-stands-now.ts': "reads each target with its holder for the writers, each of which passes them through its own reader's rule (targetsFor, theTargetsEverybodyMayRead) before any reader sees one; serves nobody itself",
    /* 31 December 2026: a project's goals put on record as its items, each with its goal's holder. It writes, and serves nobody: the board's wall and the
       account's cut (thePlanIsReadable, the-account-for-this-reader.ts) decide who reads an item. */
    'modules/board/the-plan-on-the-items.ts': "writes each planned goal as an item with its holder; serves nobody, and a colleague's planned item goes with its goal's rule in the account's cut",
    'modules/prisma/prisma.service.ts': "wires the write rule above into every write of a target row, reading the row's owner on an update only; serves nobody",
    /* The 19 December demo run, issues 4 and 10 (f0a91b92a): the one reader of a check-in's work items for Ask and the report on request. Its
       callers hand it the owners a reader may read: whoever runs the check-in reads every item, anybody else only their own. Added here 20 December, when the spec was found failing on it. */
    'modules/board/the-work-on-record.ts': "reads a check-in's work items, only those of the owners its caller hands in (the lead every item, anybody else their own), with the proof on each; never a target",
    /* The 21 December demo run, round 8 (c56d49762): each numbered thing in a lead's morning keeps the item or wait it named, and Ask reads
       that item as it stands now. It reads only the items her own morning already named to her, by their ids. Added here 23 December, when the spec was found failing on it. */
    'modules/engagement/what-the-morning-said.ts': "reads only the work items a lead's own morning named to her, by their ids, to say where each stands now; never a target or a number on one",
    /* A signed contract set up as its project (24d29b689, 26 December): it closes the deal it is the contract of. It reads a deal's owner (a work item) only to find that
       deal among the ones the person setting it up runs or owns. */
    'modules/assistant/a-contract-in-the-set-up.ts': "reads a deal's owner (a work item) only to find the one deal of the person's own, or on a check-in they run, that the contract closes; never a target or a number",
  };

  it('goes through the one rule, or says why it is not a reader', () => {
    const offenders: string[] = [];
    for (const file of walk(API)) {
      const rel = file.slice(API.length + 1);
      if (rel.endsWith('whose-number-is-whose-business.ts')) continue;
      if (rel in NOT_HANDING_IT_TO_A_READER) continue;
      const src = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      if (!/ownerParticipantId:/.test(src)) continue;
      if (!/targetsFor\(/.test(src)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  /* And nothing on that list has quietly become a reader since. */
  it('and the ones excused are still not readers', () => {
    for (const rel of Object.keys(NOT_HANDING_IT_TO_A_READER)) {
      const src = readFileSync(join(API, rel), 'utf8');
      expect(src).not.toMatch(/out\.objectives\s*=|objectives: targetsFor|objectives: \(\(ground/);
    }
  });

  /* And the three that do, so a caller cannot be quietly removed either. */
  it('and all three of them still call it', () => {
    for (const rel of [
      'modules/conversation/conversation.service.ts',
      'modules/board/board.service.ts',
      'modules/grounds/grounds.service.ts',
    ]) {
      expect(readFileSync(join(API, rel), 'utf8')).toMatch(/targetsFor\(/);
    }
  });

  /*
   * AND THE TWO FIELDS ON ONE RESPONSE AGREE ABOUT ONE READER.
   *
   * The expectations path narrows on `!viewerIsInitiator`; the targets path is handed the same
   * `viewerIsInitiator`. Two rules for one reader on one payload is how the Context tab came to
   * withhold somebody's expectations and publish their number in the same breath.
   */
  it('and the ground read asks one question about who is reading', () => {
    const src = readFileSync(join(API, 'modules/grounds/grounds.service.ts'), 'utf8');
    /* Each person's goals are held back from anyone who does not run the check-in (the lead, and the admins who read it: decisions 5, 56 and
       86, privacy sweep finding 4). The table of target numbers below shows every share to the lead and to an admin who reads the check-in
       (decision 86 item 3, decision 93), and keeps a decision about a person for the lead alone. */
    expect(src).toMatch(/const peersKeepTheirNumbers =\s*\n?\s*!viewerRunsIt/);
    const at = src.indexOf('objectives: targetsFor(');
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 420)).toMatch(/\{ isLead: viewerIsInitiator, seesEveryShare: viewerRunsThisGround \}/);
  });
});

/*
 * AND THE STEP THAT JOINS ONE THING'S ROWS ONLY EVER SEES WHAT THE READER MAY READ (1 October 2026).
 * `oneCountPerThing` runs after `targetsFor` on the board, so nobody reads a colleague's number
 * through a row it joined. Read on the sales board of api/journey/all-24/re-a, where Ngozi and Kwame
 * each hold 14 approved facilities and the lead holds the team's 40.
 */
describe('one count per thing, as each reader reads it', () => {
  async function boardFor(userId: string, role = 'MEMBER') {
    const { prisma } = prismaFor('sales', role);
    const reports = Object.create(ReportsService.prototype) as ReportsService;
    const svc = new BoardService(prisma, { respond: jest.fn(async () => null) } as any, { getSessionProgress: async () => null } as any, reports);
    return (await svc.get('g-credit', userId)) as any;
  }
  const owners = (b: any) => (b.objectives as any[]).filter((o) => o.target === 14).map((o) => o.ownerParticipantId).sort();

  it('the lead, Bisi, reads both people\'s 14', async () => {
    expect(owners(await boardFor('u-bisi'))).toEqual(['p-kwame', 'p-ngozi']);
  });
  it('Kwame reads his own 14 and not Ngozi\'s', async () => {
    expect(owners(await boardFor('u-kwame'))).toEqual(['p-kwame']);
  });
  it('Femi, who holds no 14, reads neither', async () => {
    expect(owners(await boardFor('u-femi'))).toEqual([]);
  });
  /* Decision 86 reverses decision 73 for admins: this used to pin that an admin read neither. */
  it('an admin not in the check-in reads both, as the lead does', async () => {
    expect(owners(await boardFor('u-admin', 'ADMIN'))).toEqual(['p-kwame', 'p-ngozi']);
  });
});
