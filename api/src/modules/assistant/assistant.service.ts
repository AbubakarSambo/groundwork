import { isAnAccountGiven } from '../grounds/an-answer-includes-a-refusal';
import { theGuestsQuestionAnswered } from './a-guest-asks-about-their-own-record';
import { askNameOf } from './ask-name';
import { THE_TIME_IT_OPENS } from '../grounds/the-check-ins-own-schedule';
import { A_FINISH_WORD } from '../public-api/a-whatsapp-message-is-routed';
import { aLineIsProved, WHAT_PROOF_READS } from '../board/the-proof-on-each-item';
import { heldUntilTheMorning } from '../whatsapp/quiet-hours-are-the-organisations';
import { theRestOfWhatWentAtOnce } from './a-message-is-carried';
import { asATextMessage } from '../public-api/a-reply-reads-as-a-text-message';
import { whatConfirmingSays } from '../grounds/a-question-asked-word-for-word';
import { withTheirNamesFromTheOrganisation } from '../../common/colleagues';
import { WhoIsWaitingAtTheDoorService } from '../participants/who-is-waiting-at-the-door.service';
import { AskingForMoreTimeService } from '../grounds/asking-for-more-time.service';
import { theDifferencesThisReaderMayRead } from '../alignment/the-reconciliation-runs';
import { ReadingsStartedAhead } from './a-reading-started-ahead';
import { whatTheMessageMeans, type WhereTheyStand, type WhatTheyMeanAtTheDoor } from './what-a-message-means-at-the-door';
import { aDaySaidInFull } from '../board/a-day-said-in-full';
import { theRecordChanged } from '../account/the-record-changed';
import { aCheckInWasSpecific } from '../board/a-day-they-checked-in';
import { theRolesTheyMayGive, howPeopleJoinHere } from '../users/the-role-an-invitation-gives';
import { cleanText } from '../reports/what-the-record-actually-holds';
import { understandTheMessage, theTitlesTheyMean, type TheMessageUnderstood } from './ask-understands-with-the-model';
import { A_PRIVATE_NOTE_KEPT, ARE_YOU_SURE, GUIDE_BY_KEY, isSwitchedOn, LEAVING_KIND, mayUse, NOTHING_TO_LEAVE, theDescriptionFor, WHO_SHOULD_TAKE_OVER, whyTheyMayNot, youHaveLeft, youHaveNotLeft, type TheReader } from './what-the-assistant-can-do';
import { leaveGroundwork, whatLeavingMeans } from '../users/leaving-groundwork';
import { NO_ADDRESS_TO_STOP, TheWaysToStopMail, whatTheySeeWhenTheyAskForThemBack, whatTheySeeWhenTheyAskToStop } from '../engagement/the-ways-to-stop-mail';
import { REPORT_GAPS_KIND, ReportsOnRequestService, REPORT_ON_REQUEST_KIND, type WhatWasSaid } from '../reports-on-request/reports-on-request.service';
import { whatTheReportWaitsOn } from '../reports-on-request/the-report-on-request';
import { FOLLOW_UP_KIND, whoStillOwesAnAnswer, theFollowUpSaidBack, whatBecameOfTheReminders, type SomebodyToFollowUp } from './follow-up-with-whoever-has-not-answered';
import { TheLeadsOwnNudgeService } from '../engagement/the-leads-own-nudge';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
const DELEGATE_GRANT_KIND = 'delegate_grant';
const DELEGATE_REVOKE_KIND = 'delegate_revoke';
/** END, done or finish, on its own: what a check-in that has closed is told (it reaches Ask only when nothing is open). */
const NOTHING_TO_END = 'There is no check-in open here, so there is nothing to end.';
/** What an update said in Ask is told, where nothing of theirs on record is what it changes. Ask is private, so it is not put on the record from here. */
const YOURE_WELCOME = 'You’re welcome.';
const NOTHING_NEEDS_CHANGING = 'Good. Then nothing needs changing.';
/** Said to a yes with nothing said before it, only when the model cannot be reached. */
const NOTHING_WAITS_FOR_YOU = 'Nothing is waiting for an answer from you right now. You can tell me about your work here at any time.';
/** How many waiting steps have let one message go in this turn: see answer(). */
const PASSES_OVER_A_MESSAGE = new Map<string, number>();
const AN_UPDATE_SAID_IN_ASK = 'Thank you. I have not added that to your check-in yet. To put it there, say it in your check-in, or press Add something on your check-in.';
/** The lane a question kept for later is marked with, and the door it came by (NotReachedNow). */
export const A_QUESTION_LEFT_WITHOUT_A_REPLY = (door: string) => `left_without_a_reply:${door}`;
/**
 * WORDS FOR THEIR CHECK-IN ARE HANDED BACK TO THE WHATSAPP DOOR, WHICH PUTS THEM THERE (20-day retest 6, D-145, D-125). Mercy's "Yep send it. Oh and
 * Tomas still has not paid my December commission" sent the request, and the commission part was told to "write back and send it again"; she
 * did, was asked which check-in, answered "1", and the complaint was stored nowhere. Ask still never writes to the record: on WhatsApp, words
 * the one reading says are for a check-in (itIsForACheckIn) go back to the door, which puts them in the check-in she means, asking which once.
 */
const anUpdateSaidInAsk = (message: string, reading: TheReading | null): Reply =>
  askedOnWhatsApp() && reading && itIsForACheckIn(reading) ? { ...rules('an_update'), forTheCheckIn: message } : rules('an_update', text(AN_UPDATE_SAID_IN_ASK));
import { theCheckInIsCompleteSaying } from '../grounds/what-is-sent-in-simpler-words';
import { keptWithTheSetUp, whatTheyAreToldOfNewsWithNoCheckInRunning } from './news-with-no-check-in-running';
import { saidWithNoCheckInRunning } from './said-with-no-check-in-running';
import { clearTheWaitsTheRecordEnds } from '../conversation/a-wait-is-over-from-what-it-means';
import { theFactsOnRecord } from '../conversation/the-facts-on-record';
import { theMessagesSentThroughGroundwork, whatHappenedToIt } from '../conversation/what-was-sent-through-groundwork';
import { theWorkAskedForInWords, whatTheirLeaveTouches } from './the-work-asked-for';
import { itAskedThemSomething, whatTheyToldMe } from './what-a-message-changes-in-the-work';
import { keepTheCorrectionOnItsItem, keepItSettledByTheLead, aLineOfNewsWritten } from '../conversation/a-correction-is-kept-on-its-item';
import { aWaitIsStillWaitedFor, theOpenWaits, whenAWaitEnded } from '../account/a-wait-is-open';
import { theirRecordAcrossTimeReadAgain } from '../conversation/assess-the-conversation';
import { theAssessmentIn } from '../conversation/the-assessment';
import { theReplyToACorrection, whatTheCheckFoundAndDidNotWrite, whatTheReadOfTheItemsChanged, type AChangeWritten, type AnItemAsKept } from './the-reply-to-a-correction';
import { theWordsToRead, keepACorrectionOnTheDocument } from '../documents/what-a-document-says';
import { keepTheTimeACheckInAsks } from '../entry/what-setup-knows';
import { checkTheCorrection, type APromiseTheyMade, type WhatTheRecordHolds, type ADocumentTheySent, type TheCorrectionChecked, type ANumberShownThem, type AnItemOfTheirs, type AnAskStillOpen, type APersonTheyLead } from './a-correction-is-checked-like-a-claim';
import { settleAPromiseByACorrection, foldACopyIntoItsPromise } from './a-commitment-has-one-writer';
import { thePromisesOfReplacedLinesGo } from '../conversation/a-promise-goes-with-its-line';
import { aDocumentsName } from '../documents/a-documents-name';
import { oneOfTheKinds, RECORDS_FOR_EACH_KIND, theStagesALineMayGive } from '../board/the-kind-of-work';
import { keepTheStageNames, withTheOrganisationsStages } from '../board/the-organisations-stage-names';
import { withTheStageKept, whereItStands } from '../board/a-deals-stages-are-kept';
import { thePromisesOf, thePromisesCounted } from '../grounds/the-promises-counted-once';
import { theTargetsNow, howManyTargetsNow, thePromisesNow, EVERY_STATE_A_PROMISE_IS_IN } from '../board/where-each-thing-stands-now';
import { forHumans } from '../presentation/outbound';
import { aDeskKeyFor, mayAddToTheDesk, answerFromTheDesk, aReadableTitle } from '../knowledge/the-desk';
import { thePersonJudgementsAreOn } from '../organisation/person-judgements';
import { WAITING_FOR_AN_ADMINS_YES, waitingForAnAdminsYesIn } from '../participants/held-for-a-seat';
import { asksWhatWeKnowOfTheirJob, parseAJobCorrection, theCorrectionSaidBack, whatTheyToldUs, SHARE_KIND as JOB_CORRECTION_KIND } from './my-job-in-ask';
import { correctTheirJob, theirJobForThem } from '../suites/correct-their-job';
import { SHARE_WITH_THE_ROLE_MAP_KIND } from '../conversation/their-role-in-the-first-check-in';
import { withoutComparisonsAnywhere } from '../reports/no-comparison-between-people';
import { LOOKING_THROUGH_THE_RECORD } from './the-holding-line';
import { A_LINK_IS_NOT_READ } from './a-link-is-not-read';
import { namesTheyCanTellApart } from '../../common/check-ins-you-can-tell-apart';
import { whatWasSaid } from './what-was-said-is-what-is-kept';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { whoAskedLast } from './who-asked-last';
import { ownAskTurns, ONE_CONVERSATION_MS, oneOwnAskTurn, keptQuestionsWaiting, whatWasSaidJustBefore } from './a-persons-own-ask-turns';
import { AN_ANSWER_IS_LATE } from '../conversation/a-late-answer-is-sent-when-ready';
import { contextIsInAskGroundwork } from '../admin/what-is-hidden-at-release';
import { DependencyStatus, Prisma } from '@prisma/client';
import { aQuestionAskedAboutARequest, aQuestionSaidBack, aQuestionSent, aQuestionNotSent, WHICH_REQUEST_TO_ASK_ABOUT, NOTHING_TO_ASK_ABOUT, HOURS_TAKE_NO_QUESTION, WHAT_IS_YOUR_QUESTION } from '../suites/an-approver-asks-by-saying-so';
import { HOW_DO_I_CAN_BE_ASKED, whatYouCanAskSaid, WHAT_YOU_CAN_DO_AS_A_COLLEAGUE, WHAT_YOU_CAN_DO_TOOL, whatYouCanDoForTheModel } from './what-you-can-ask-here';
import { route, whatICanDoWith, itIsAHello, Lane } from './the-router-is-deterministic';
import { withoutItsMaker } from '../conversation/what-they-said-they-would-do-next';
import { aPromiseAsASentence, whatTheyWouldDo } from './a-promise-as-a-sentence';
import { noSeatYetSays, whenIsMyNextCheckIn, whatMyCheckInIsFor, theCompanysPriorities, asksWhatTheCompanyIsWorkingOn, isTheStrategyMoving, THE_REQUEST_STARTERS, howToAskForLeaveOrSpending } from './about-your-check-ins-and-the-company';
import { Reply, rules, text, whyNot, picker, type Block, SourceBlock, NotReachedNow, notReachedNow } from './a-reply-is-a-payload-not-a-string';
import { isACorrection, whatTheyMean, theCorrectionAnswered, aWaitingRequestNamed, stillWaitingSaid } from './a-correction-said-in-ask';
import { ReportsService } from '../reports/reports.service';
import { WHAT_THEY_SAID_OPENS_WHEN_SHARED } from '../reports/the-session-report';
import { theirNewestWaitingRequest } from '../suites/the-spend-requests-read-elsewhere';
import { checkInsTheyMayRead, latestRounds } from './what-they-said-that-you-may-read';
import { inOurWordsOn } from '../reports/who-reads-their-exact-words';
import { theOpenSession as theOpenSessionOfACheckIn, whereOneStands } from '../engagement/heres-what-is-new';
import { A_GROUND_NO_MESSAGE_IS_ABOUT, leadsACheckInHere } from '../grounds/a-ground-that-has-ended';
import { NO_SIGN_IN_FOR_A_HISTORY } from './a-persons-history-by-asking';
import {
  aDelegateGranted, aDelegateLeftAlone, aDelegateRevoked, aDelegateSaidBack, aRevokeLeftAlone, aRevokeSaidBack,
  grantADelegate, hasAStandingOfTheirOwn, myDelegates, noOneActsForYouCalled, noOneOnYourListIsCalled, NO_ONE_TO_ACT_IS_NAMED, NOT_YOURS_TO_GIVE,
  readWhoItIsAbout, recordWhatADelegateDid, revokeADelegate, whichOneDoYouMean, whoIsTheReader, whoOnThePeopleListIs,
} from '../outstanding/a-delegate-acts-for-a-principal';
import { buildTheRegister } from '../outstanding/the-outstanding-register';
import { theRegisterInFull } from '../outstanding/the-register-in-plain-words';
import { YearEndService } from '../year-end/year-end.service';
import { theYearEndWorkTheyRead } from '../year-end/her-year-end-record';
import { withoutAPromiseOfWhoSees } from '../grounds/what-a-participant-is-told-about-this';
import { ExecutiveOnboardingService } from '../executive-onboarding/executive-onboarding.service';
import { mightBeHerWords } from '../executive-onboarding/her-words';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { YOUR_TO_DOS_SOURCE, YOUR_COMMITMENTS_SOURCE } from './a-source-says-where-it-came-from';
import { freshnessOf } from '../subjects/a-pointer-goes-stale';
import { quietUntil } from '../subjects/detection-holds-its-tongue';
import { AnthropicService } from '../conversation/anthropic.service';
import { STYLE, STYLE_VERSION, safeToUse, composePrompt } from './the-model-words-it-and-nothing-more';
import { theOneToRaise } from './what-somebody-said-they-would-do';
import { catchCommitment, resolveConfirmation, type Resolution } from './something-said-in-passing';
import { forSomeoneWithNoScreen, THEIR_ANSWER_WAS_NOT_READ } from './a-reply-for-someone-with-no-screen';
import { askTheModelForAnAnswer } from '../executive-onboarding/her-answer';
import { BoardService } from '../board/board.service';
import { thePersonWaitingAsTheyRead, atTheStartOfASentence, somebodyIn, aNameFor } from '../board/the-person-waiting-by-name';
import { theAccountOf } from '../account/the-account';
import { theAccountForThisReader } from '../account/the-account-for-this-reader';
import { theRecordsClock, theDayItBegan } from '../board/a-wait-is-dated-not-counted';
import { theDayInItsSentence, theDayOfAWait } from '../grounds/when-a-wait-began';
import { WELCOME_KIND } from '../whatsapp/a-message-outside-the-window';
import { formsOfTheSameNumber } from '../whatsapp/a-number-whatsapp-can-reach';
import { OnboardingService } from '../grounds/onboarding.service';
import { KnowledgeService } from '../knowledge/knowledge.service';
import {
  ADDED_TO_THE_DESK, FOR_THE_ORGANISATION, NOT_ADDED, NO_WORDS_IN_IT, OFFER_FOR_THE_ORGANISATION, NOT_YOURS_TO_ADD,
  ORGANISATION_DOCUMENT_KIND, SAYS_IT_IS_FOR_THE_ORGANISATION, SAYS_IT_IS_FOR_THE_WHOLE_ORGANISATION, itsParts, whatTheDocumentSays, WHAT_IS_IN_IT_PROMPT, aTitleFor, theOrganisation,
} from './a-document-for-the-whole-organisation';
import { keptForTheOrganisation, keptThatTouches, mayReadWhatIsKept } from '../knowledge/organisation-memory';
import { LeaveBoardService } from '../suites/the-leave-board.service';
import { LEAVE_NOT_SENT, LEAVE_NOTHING_WAITING, LEAVE_WHICH_DAYS, LEAVE_IS_NOT_ON, LEAVE_IS_NOT_ON_YET_FOR_YOU, plainlyAsksForLeave, whenNoDaysAreSaid, readLeaveDates, sayBackLeave, sendLeave, soundsLikeLeave } from '../suites/leave-said-in-chat';
import { TimeSheetsService } from '../suites/the-time-sheets.service';
import { lagosMonday } from '../suites/the-time-sheet-rules';
import { theirRosterEntry } from '../suites/a-roster-entry-and-its-sign-in';
import { theHoursTheySaidThisWeek, type HoursTheySaid } from '../suites/hours-said-in-their-check-ins';
import { StockService } from '../suites/the-stock.service';
import { EquipmentService } from '../suites/the-equipment.service';
import { readWhatTheEquipmentSays, whatWasDoneToTheEquipmentSaid, NOT_READ_FOR_THE_EQUIPMENT, ONLY_WHO_LOOKS_AFTER_IT } from '../suites/the-equipment-said';
import { whatIsInStockBeforeBuying } from '../suites/what-is-in-stock-before-buying';
import { NOT_READ_FOR_THE_STOCK, ONLY_THE_KEEPER, readWhatTheStockSays, whatWasDoneSaidInBlocks, WHAT_THE_STOCK_LIST_KEEPS } from '../suites/the-stock-said';
import { SpendingService } from '../suites/the-spending.service';
import { SuitesService } from '../suites/suites.service';
import { readDuties, STAND_IN_REFUSED } from '../suites/who-holds-each-duty';
import { setsSpendingSteps, theStepsSaid, theStepsSetSaid } from './spending-steps-said-in-ask';
import type { Duties } from '../suites/who-holds-each-duty';
import type { Weekday } from '../suites/the-time-sheet-rules';
import {
  SUITE_SETUP_KIND, SUITE_SETUP_CONFIRM_KIND, STOP as STOP_SETTING_UP, asksToSetUpASuite, startPlan, nextQuestion, takeAnswer, takeAChange,
  theSayBack, theSetUpSaid, whatToWrite, planFromStored, onlyAnAdminSetsThisUp, THE_DUTY_FOR,
  SET_UP_DONE, SET_UP_NOT_DONE, SET_UP_STOPPED, SET_UP_CHANGED, SET_UP_STILL_WAITS, SET_UP_REFUSED, SUITE_IN_WORDS, SET_UP_SUITES,
  type Plan as ASetUpPlan, type SetUpSuite, type WhatIsKnown as WhatIsKnownToSetUp,
} from './a-suite-set-up-by-talking';
import { COLLECT_WHATS_OWED, theBillsPlural, theWordForTheBill } from '../grounds/collect-whats-owed';
import { theTypeOfferedFor } from '../grounds/people-and-setup';
import { whereInvoicesWait, THE_FINISHED_STAGES, THE_PROJECT_KINDS } from '../board/release-5-projects';
import { ResolutionService } from '../resolution/resolution.service';
import { endStatesFor, theEndingsAreOf } from '../resolution/end-states';
import { thePoliciesPasted, thePoliciesSaid, theRulesNotHeld, thePoliciesSet, withThemPutIn, withTheUsualForTheRest, type ThePoliciesToSet } from './the-policies-pasted';
import { reportingLinesIn, theLinesSaid, theLinesSaidBack, numbersForSomePeopleIn, theGroupsNamedIn, theNumbersSaid, thePeopleNamed, type ALine, type ANumberSaid } from './the-role-map-said-in-chat';
import { theArrangementSaid, theArrangementSaidBack, somethingToSave, onlyTheirOwnStandIn, theDutyAsWritten, DUTY_NAMES, aBudgetSaid, theStagesSaid, type TheArrangementSaid } from './an-arrangement-said-in-ask';
import { aStandInDone } from '../suites/somebody-approves-in-their-place';
import { thePeopleHere, type APersonHere } from '../suites/the-people-and-their-lines';
import { howTheInvitationGoes, howThisPersonIsInvited } from '../grounds/the-lead-adds-a-whatsapp-number';
import { theNumberOnRecord } from '../whatsapp/one-number-for-a-person';
import { SUITE_OF, readForWhom, type ForWhom } from '../suites/who-a-rule-is-for';
import { readForTheCheck, theSetupCheck } from '../suites/the-setup-check';
import { setWhoTheyReportTo } from '../users/who-they-report-to';
/** Batch S: a reporting line or numbers for some people, said back in Ask and kept only on a yes. */
const ROLE_MAP_CONFIRM_KIND = 'role_map_confirm';
/** The reading says it is the organisation's arrangement (teams, lines, the time zone, a senior person): never a reply to a check-in being set up (D-021). */
const anArrangement = (r: { is?: string; means?: { kind?: string } | null } | null | undefined) => (r as any)?.means?.kind === 'arrangement';
/** The emails Groundwork decides to send, stopped or turned back on: a setting of their own, done when they say it, whatever is being set up. */
const aboutTheirEmails = (r: any) => r?.means?.kind === 'wants' && ['stop_my_emails', 'turn_my_emails_back_on'].includes(r.means.guide);
/** Neither is ever a reply to a check-in being set up, so the set-up is not taken up again by it. */
const notForTheSetUp = (r: any) => anArrangement(r) || aboutTheirEmails(r);
const ONLY_AN_ADMIN_ARRANGES = 'Only an admin can set teams, a team’s budget, who looks after finance or HR, the time zone or add somebody senior here, so I have not changed anything. Ask one of your admins to tell me.';
const ONLY_AN_ADMIN_SETS_TITLES = 'Only an admin can set titles, teams and managers, so I have not set those.';
const ONLY_AN_ADMIN_SETS_LINES = 'Only an admin can set who people report to, so I have not changed anything. An admin can do it by telling me, or on the People page.';
import { theirSignIn } from '../suites/a-roster-entry-and-its-sign-in';
import { withoutCommitmentsFromGoalsNotToldYet } from '../grounds/a-commitment-from-a-goal-not-told-is-not-read-by-its-person';
import { onWhatsApp, byEmail, askedOnWhatsApp, keptInTheApp, mayBeRead, notFromAKeptCheckIn, notAKeptCheckIn, theMailTheyRepliedTo, theChannel, whatWaitsBesideTheMailTheyRepliedTo, theCheckInTheMailAnswers, theMailAnswersAnotherCheckIn } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { askedInTheApp } from '../prisma/a-waiting-step-stays-on-its-door';
import { thePeriodAskedAbout, theClashesSaid } from './the-period-asked-about';
import { besideTheDecision, theDaysInFront } from './the-decision-set-aside';
/** A request to spend its own asker takes back, said back and withdrawn on their yes (D-14-R2-03). */
const WITHDRAWAL_KIND = 'request_withdrawal';
import { saidAsADay } from '../suites/who-is-away';
import { theRosterASetUpReads, withoutTheLeadAsSomebodyToInvite } from './the-roster-a-set-up-reads';
import { whoHasNotJoinedYet, WHAT_SAYS_SOMEBODY_JOINED } from '../grounds/invited-not-joined-yet';
import { theLatestReleasedSession } from '../reports/each-sessions-picture-is-released-on-its-own';
/** The parked kinds that belong to the app's setup conversation (Add context), never to a message on WhatsApp. */
import { itMovesMoney, opensWithTheFixedYes, theFixedYes, theMoneyQuestionAgain } from './a-yes-that-moves-money';
import { aDecisionIn, onlyTheDecision, aDecisionSaidBack, aDecisionDone, aDecisionNotMade, severalCheckInsSaidBack, severalCheckInsDone, severalCheckInsNotDecided, whichDecision, NOTHING_TO_DECIDE, nothingFiledToDecide, HOURS_ARE_NOT_DECLINED, NOTHING_TO_PAY, whichToPay, aPaymentSaidBack, aPaymentRecorded, spendInWords, whose, aSuitesRequest, type AWaitingRequest, type AWaitingDecision } from '../suites/a-request-in-words';
import { whatWaitsForYouToDecide } from '../suites/what-waits-for-you-to-decide';
import { whoApprovesFor } from '../suites/who-approves';
import {
  HOURS_ARE_OFF_FOR_YOUR_QUESTION, LEAVE_IS_OFF_FOR_YOUR_QUESTION, NEITHER_SUITE_IS_ON, NO_SIGN_IN_FOR_YOUR_QUESTION, SPENDING_IS_OFF_FOR_YOUR_QUESTION,
  daysOfLeaveLeftSaid, noSuchRequestWaits, theDaysAskedAbout, theSuiteRefusal, whatIsDueSaid, whatWaitsForYouSaid, whereYourRequestsAre, whichOfYourRequests, whichSuite, whoApprovesSaid, whoIsAwaySaid,
  type AwayRow,
} from './your-own-requests-asked-about';
import { LEAVE_ANSWER_KIND, LEAVE_QUESTION_KIND, LONGEST, NO_QUESTION_WAITING, QUESTION_REFUSED, aDeclineWithAReasonSaidBack, anAnswerNotSent, anAnswerSaidBack, anAnswerSent, noQuestionWaiting, type AQuestionWaiting, type QuestionSuite } from '../suites/a-question-about-a-request';
import { HOURS_NOT_SENT, HOURS_NOTHING_WAITING, HOURS_SUITE_OFF, hoursSaidBack, hoursSent, readHours, soundsLikeHours, type HoursSaid } from '../suites/hours-said-in-chat';
import { billableSaidBack, billableSaidIn, type TimeRules } from '../suites/the-time-sheet-rules';
import { DRAFT_CHANGE_NOT_READ, DRAFT_NOT_SENT, HOURS_WEEK_DRAFT_KIND, aLineRemoved, asksToDraftMyWeek, theClientNamedIn, theDraftChanged, theDraftSaidBack, theHoursAtTheEndOfTheWeek, theDraftSent, type ADraftEntry } from '../suites/a-week-drafted-from-the-record';
import { aReasonInASentence, SPEND_PURPOSE_KIND, SPEND_MISSING_KIND, SPEND_NOT_SENT, SPEND_NOTHING_WAITING, SPEND_SUITE_OFF, readSpending, soundsLikeSpending, spendingSaidBack, spendingSent, aFileWentWithTheRequest, money, type SpendSaid } from '../suites/spend-said-in-chat';
import { A_FILE_SENT_KIND, theFile, ON_THEIR_CHECK_IN, whereAFileGoes, type AnotherCheckIn, type WhereAFileGoes, whatIsItFor, nothingItCanGoWith, SHALL_I_ATTACH, NOT_ATTACHED, ATTACHED, KEPT_FOR_THE_REQUEST, type AFileIsFor, type AFileThatArrived, type WhereAFileCouldGo } from './what-a-file-is-for';
import { theCategoryCalled, whichCategory, whichCategoryAgain, type SpendRules } from '../suites/the-spending-rules';
import { NOT_KEPT, NOT_KEPT_ANYWHERE, theRuleIsTheAnswerRefused } from '../knowledge/what-the-organisation-keeps';
import { ScenariosService } from '../detectors/scenarios.service';
import { DraftsService } from '../drafts/drafts.service';
import { whatToAskForNext } from '../drafts/a-number-nobody-argued-for';
import { NOT_IN_A_RUNNING_CHECK_IN } from '../grounds/the-session-for-a-day';
import { theirRemindersSaid, whatTheyAskedOfTheirReminders } from './a-reminder-they-asked-for';
import { readToDo, toDoProposal, whichToDo, listToDos, addedToYourToDos } from './a-to-do-is-yours';
import {
  readTheDay, theDay, readAMove, thereIsNoMoveToRead, moveProposal, moveDone, NOTHING_WAS_CHANGED, onlyTheyCanChangeIt,
  readACommitment, noCommitmentToRead, additionProposal, additionDone, tickProposal, tickDone,
  type AMove, type AnAddition, type ATick,
} from './a-change-said-back-first';
import { keepAPromise, markACommitmentDone, moveACommitmentsDeadline } from './a-commitment-has-one-writer';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE, inTheOrganisationsOwnDay, theDayZone } from '../../common/the-organisations-own-day';
import { theAdminsToAsk } from '../grounds/who-may-open-a-check-in';
import { SUITE_OF_A_REQUEST } from '../suites/a-request-is-recorded';
import { inTheirLanguage, theLanguageToAnswerIn } from '../public-api/the-language-they-write-in';
import { whatItTakesToStart } from './what-it-takes-to-start';
import {
  ROLE_INTERVIEW_KIND, THE_FOUR, whatTheInterviewAsks, theirTurnInTheInterview, atTheSayBack, pressed, theFactsAboutTheInterview, CHANGED, aCorrection,
  LONGEST_ANSWER, tidy, SAVED, LEFT, NOT_NOW_SAID, TOO_LONG, EMPTY,
  type InterviewPayload, type TheFourAnswers, type TheFourKeys,
} from './the-role-interview';
import {
  saidAsAList,
  ASKS_FOR_A_NEW_ONE_BY_SAYING_SO, ASKS_TO_SET_ONE_UP,
} from './what-a-new-check-in-would-be';
import { WhatIsTrueService } from './what-is-true.service';
import { EmailService } from '../email/email.service';
import { theAssistantsAddress } from '../email/the-assistants-address';
import { theFirstTheyHearOfIt, whatTheLeadIsToldAboutMailFromOutside, whatWeSayWhenItIsPassedOn, whatWeSayWhenItCameBefore, whenItCameSaid, theHashOfAForward } from '../email/a-forward-from-a-team-member';
import { whoAnUpdateGoesTo, whoHasItSaid, whatYouSentThatNoCheckInHeld, whatWasPassedToYou } from './what-somebody-in-no-check-in-sends';
import { GroundsService, DEFAULT_TIMELINE_DAYS } from '../grounds/grounds.service';
import {
  whereItLives,
  whatToCallIt,
  whatWeCanAndCannotDo,
} from '../documents/where-a-document-lives';
import { ReadItIfWeCanService } from '../documents/read-it-if-we-can.service';
import {
  whyThereIsNowhereToPutIt,
  askWhoItIsFor,
  whoTheyMeant,
  askAgain,
  whoCanReadIt,
} from './a-document-is-private-until-you-say-otherwise';
import {
  whyThisCannotBeSent,
  askBeforeSending,
  theMail,
  whatBecameOfIt,
} from './anything-it-can-say-it-can-send';
import { whatTheyWantToCallIt } from './what-they-want-to-call-it';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConversationService } from '../conversation/conversation.service';
import { readTheSituationAndTheKind, whatTheReadingSets } from '../entry/which-situation-this-is';
import { keepTheUsualDaysToPay, theClientsOf, theContractIsOpened, theContractSoFar, theUsualDaysToPay, whatTheContractSettles } from './a-contract-in-the-set-up';
import { THE_PROJECT_KIND } from '../board/release-5-projects';
import { keepWhatTheLeadTyped, readTheTargetsSheGaveAtSetUp } from '../grounds/what-the-lead-said-at-set-up';
import { keepTheTargetsGiven } from './the-targets-given-at-set-up';
import { keepTheFile, theFileAsItCame } from '../documents/a-file-as-it-came';
import { theNewYearMessageWaitingFor } from '../engagement/the-new-year';
import { ModuleRef } from '@nestjs/core';
import { PEOPLE_BY_ASKING_KIND, PEOPLE_BY_ASKING_PROMPT, PEOPLE_BY_ASKING_SCHEMA, INVITING_TO_CHECK_INS, WHO_SHOULD_I_INVITE, nobodyIsNamedIn, theyAreInvitedToCheckIns, theChangeChecked, thePeopleChangeDone, thePeopleChangeSaidBack, theTurnForThePeopleChange, linesToInvite, type APersonOnTheList, type APeopleChange, type PeopleByAskingKey } from './the-people-page-by-asking';
import { whatAPersonMayReadOf } from '../../common/what-a-person-may-read-of-an-error';
import { aTargetSaid, aDateSaid, theDayMoved, theCheckInAsksAtAnotherTime, theTimeMoved, theChangesSoFar, theQuestionsLeftOut, CHECK_IN_SETUP_KIND, keepWhatTheSetUpSuggested, whatTheSetUpMayNotOffer, theChasingSaid, type TheChasing, setUpsHere, waitingHere, stampedHere, CHECK_IN_SETUP_PROMPT, CHECK_IN_SETUP_PROMPT_KEY, CHECK_IN_SETUP_SCHEMA, NOTHING_YET, SETUP_STOPPED, readyToSayBack, saidBack, theReadyPart, stillToAskAbout, itIsHersAlone, theSetUpSetAsideIn, theSetUpWaitingOn, aSayBackWaitingFor, whatWaitsForTheirAnswer, notASayBack, THE_APPS_OWN_SETUP_KINDS, theBriefOf, theModelsTurn, theNameFor, theSituationFor, theTurnForTheModel, whatToSayWithNoModel, type AChange, type ALiveCheckIn, type ANewCheckIn, type APerson, type OnTheRosterForSetUp, type TheSetupSoFar, type WhatSheRuns, waitsWhileParked } from './a-check-in-set-up-by-talking';
import { theQuietHoursNow } from '../../common/the-clock';
import { whenTheTeamsNextCheckInOpens } from '../grounds/when-the-teams-next-check-in-opens';
import { theInvitationsThatLapsed } from '../engagement/the-direct-morning';
import { AN_UNCLAIMED_ADDRESS } from '../entry/an-unclaimed-address';
import { theNumberedThingsSheWasSent, theNumberedThingsAsTheyStandNow } from '../engagement/what-the-morning-said';
import { NOTHING_CHANGED, NOT_KEPT_HERE, notWritten, whatWasDone, type AnInvitation, type ASetUpWrite, type AWrite } from './what-was-done';
import { A_GROUND_IS_OVER, A_GROUND_HAS_STOPPED, A_GROUND_IS_HELD, howACheckInStands } from '../grounds/a-ground-that-has-ended';
import { A_RUNNING_CHECK_IN } from '../whatsapp/can-they-check-in-on-whatsapp';
import { asALine, whatIsMissingAcrossThem } from './what-a-target-was-for';
import {
  THINK_IT_THROUGH_PROMPT, THINK_IT_THROUGH_PROMPT_KEY, THINK_IT_THROUGH_SCHEMA, WHAT_TO_THINK_ABOUT, NOT_ENOUGH_TO_GO_ON,
  whatToThinkAbout, thePromptFor, theAdviceThatStays, theAdviceSaid,
} from './think-it-through';
import { whatSomeoneWhoDoesNotRunItReads } from '../grounds/what-someone-who-does-not-run-it-reads';
import { theBriefAsTheLeadReadsIt, theirOwnFirstNameAsYour } from '../grounds/what-a-participant-is-told-about-this';
import { PromptsService } from '../prompts/prompts.service';
import { Librarian } from '../memory/the-librarian';
import { keepAsHistory, KEPT_AS_HISTORY, KEPT_OFF_THE_DESK, PUT_ON_THE_DESK, type WhatWasKept } from '../memory/the-organisations-history';
import { GroundworkEvents } from '../../common/events';
import { COOLING_DAYS } from '../detectors/a-conversation-the-record-suggests';
import {
  Suggestible, fromRow, suggestionLine, askAbout, acceptedLine, acceptedNextStep, declinedLine, NOTHING_PENDING,
} from './a-suggestion-you-can-answer';
import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { keepWhatWasAttached } from '../suites/what-was-attached-to-a-spend-request';
import { looksLikeADump } from '../grounds/a-dump-is-many-things';
import { aQuestionSaid, asksToAddADocument, LINE_KINDS, whatKindOfThingWasSaid } from './what-kind-of-thing-was-said';
import { isAGuestsKey } from './a-guests-questions-are-kept-apart';
import { runsIt, groundsAViewerMayList, NOT_SHARED_YET } from '../grounds/who-may-read-this-check-in';
import { connectingSaid, whichPlatform, ONLY_AN_ADMIN_CONNECTS } from './connecting-a-platform-by-asking';
import { theRoleMapSaid, ASKS_TO_CHANGE_THE_MAP, THE_MAP_IS_NOT_CHANGED_HERE } from './the-role-map-by-asking';
import { RoleInterviewService } from '../suites/the-role-interview.service';
import { DirectionService, theCurrentDirection, WHO_SETS_THE_DIRECTION } from '../direction/direction.service';
import { readTheDirection, theBriefInSentences, theDirectionSaidBack, type ABriefVerb } from '../direction/the-direction';
import { theChoices, theListFrom, theListSaidBack, theListKept, theListLeftAsItWas, readWhoMustAgree, WHO_MUST_AGREE_QUESTION, type AChoice } from '../direction/who-must-agree';
import { theNextStep, NEXT_YOU_CAN } from './the-next-step-offered';
import { whoIsOnWhichProject } from './who-is-on-which-project';
import { SUITES_OFFER_KIND, theyAreOfferedTheSuites, theSuitesOfferedAtTheStart, theSuitesTheyWant, type TheSuitesWanted, LEFT_OFF as SUITES_LEFT_OFF } from './the-suites-offered-at-the-start';
import { whereTheyStandWithNothingRunning } from './said-with-no-check-in-running';
import { SUITE_SWITCH_ASK_KIND, SUITE_SWITCH_KIND, readTheSwitch, thisSuiteSays, ONLY_WHO_MAY_SWITCH, theNextQuestion, thePersonNamed, thePeopleTheyNamed, theSayBack as theSwitchSaidBack, NOT_DONE as SWITCH_NOT_DONE, STOPPED as SWITCH_STOPPED, DONE as SWITCH_DONE, COULD_NOT as SWITCH_COULD_NOT, whoDoesIt, type SwitchableSuite } from './a-suite-switched-by-talking';
import { suiteOf, SUITES, type SuiteKey } from '../suites/the-ten-suites';
import { anAwayNote } from './an-away-note-when-asking';
import { RoleMapService, whoReadsTheRoleMap } from '../suites/the-role-map.service';
import { parseContextLine, parseLeadNote, labelForContextKind, parseChangeContextLine, parseAskAPerson } from './a-line-or-a-note-typed-in-chat';
import { quotedThenEnding } from './a-quote-takes-no-second-mark';
import { readTheRequest, type TheDraft } from './a-request-read-by-the-model';
import { aKindSaid, readLeaveRules } from '../suites/the-leave-rules';
import { draftThePublicHolidays, policyFromStored, theYearToDraft, type LeavePolicyPlan } from './a-leave-policy-set-up-by-talking';
import { theMessageOffered, whoTheyCanCarryTo, aCarryWaitingForTheReading, theCarriesWaiting, whatTheyWereAsked } from './a-message-is-carried';
import { theAsksSheGaveSaid } from '../team-loop/standing-instructions';
import { A_SIGN_IN_WAITS_FOR_AN_ADDRESS_KIND, aSignInMadeByChat, aSignInMadeSaid, aSignInToLetInSaid, theAddressIn, whatIsYourAddress } from './a-sign-in-made-by-chat';
import { NOT_FOUND_TO_TAKE_BACK, takenBackSaid } from '../conversation/what-was-meant-for-them-only';
import { whatTheyDoWithTheStep, theirReplyToTheStep, type TheirReplyToTheStep, whatTheyDoWithTheSayBack, whatTheMessageIs, whereItGoes, itIsForACheckIn, itMayChangeTheWork, type TheReading, type WhatTheReadingIsGiven, type SomethingWaiting, type TheGuideForTheReading } from './who-a-message-is-for';
import { besideWhatIsAlreadySaid, withTheReadingOf, theReadingOfThisMessage, theReadingAlreadyMade, withTheFileTheySent, withTheWordsOfItsFile, theirWordsAndTheFile, theWordsTheyWrote, thePoliciesInThisMessage } from './the-reading-of-this-message';
import { theirSessionsNow } from '../grounds/the-session-for-a-day';
import { readIntoTheSetUp, whatWasHeard, thePolicyOnTheDesk, SEND_ME_THE_POLICY, READ_FROM_THE_DESK } from './a-policy-read-into-the-set-up';
import { readTheDesk, readOneDocument } from '../knowledge/the-desk';
import { confirmTheLine } from '../conversation/confirmed-by-who-received-it';
import { WhatNeedsYouService } from '../grounds/what-needs-you.service';
import { theContextWeHave, WhatLanded } from '../documents/what-a-document-holds';
import { writeADocumentsNumbers } from '../documents/write-a-documents-numbers';


/**
 * NOTHING FROM ANY OF THESE FOUR LANES IS REMEMBERED IN A PERSON'S ORDINARY ASK GROUNDWORK HISTORY
 * (inventory item 2). All four are setup-side administration of a check-in a lead runs, in the same
 * spirit as `add_context` itself, which decision 50 already settled this way - see `respond`. And
 * hours, which are for billing only (decision 10).
 *
 * ONLY THOSE (20-day run, D-051). Leave, spending, a decision on a request, and setting up a suite or
 * the organisation's arrangement had been added here one by one, though each is Ask's own conversation.
 * Wanjiru's "Yes, add her." and the question it answered, her leave set-up and her finance change were
 * never kept, so her Ask history lost them as soon as the panel was drawn again.
 */
const LONGEST_QUESTION = 1000;
/** For one part of a message, what waited before the message came: what another part of it has just offered waits for their yes, and is never answered or let go by this one. A set-up they are still talking through is carried on by it. */
const waitingBefore = (takenUp: Date | null) => (takenUp ? { AND: [{ OR: [{ createdAt: { lt: takenUp } }, setUpsHere()] }] } : {});

/** One of several asks that is news for who they report to: not answered on its own, but passed on with the whole message (eachAskAnswered). */
const TO_BE_PASSED_ON: Reply = rules('passed_on');
const isToBePassedOn = (r: Reply) => r === TO_BE_PASSED_ON;

const SETUP_LANES = new Set<string>(['add_context', 'context_line', 'lead_note', 'questions_for_people', 'log_hours'] satisfies Lane[]);

/**
 * SOMEBODY SAYING THEY JUST PUT A DOCUMENT IN, in the past tense - "I added the Q4 targets sheet",
 * "I've uploaded it" - as opposed to `add_a_document`'s own patterns, which are about STARTING an
 * upload ("upload the handbook"). Narrow on purpose: a word for having just done it, not a request.
 */
const A_FILE_KEPT = 'I have kept it with the check-in, and I will use it from now on. Ask me anything about what is in it.';
const JUST_ADDED_A_DOCUMENT =
  /\bi(?:'ve| have)?\s+(?:just\s+)?(?:added|uploaded|attached|put\s+(?:up|in))\b/i;

/** The lanes that move the Context tab into Ask Groundwork. Hidden at release; the old context chat stays. */
const THE_CONTEXT_LANES = new Set<string>(['add_context', 'context_line', 'lead_note', 'questions_for_people']);


export function looksLikeAName(q: string): boolean {
  const t = (q ?? '').trim();
  if (!t || t.length > 60) return false;
  if (/[.,;:!?]/.test(t)) return false;
  const words = t.split(/\s+/);
  return words.length >= 1 && words.length <= 4;
}

/** Groundwork's own tags for what people told it (the chat, the panel, the seed), which no customer ever named. */
function aSourceIsGroundworks(sys: string): boolean {
  return /^(groundwork|gwc_|panel$|seed$)/i.test(sys);
}

/** Where the information came from, in words a person uses (B-028): never "groundwork-chat". A customer's own system keeps its own name. */
function aSourceInPlainWords(sys: string, _stale: boolean): string {
  return aSourceIsGroundworks(sys) ? 'What you have told Groundwork' : sys;
}

import { isAQuestion, answerFromTheDocuments, theReportInWords, NO_DOCUMENTS_TO_READ, NOT_IN_THE_DOCUMENTS, THE_REASON_IT_CANNOT_BE_DONE, WHO_CAN_BE_ASKED, type ADocumentToAnswerFrom } from './a-question-is-answered-from-the-documents';
import { theDirectReportsOf } from '../suites/who-may-decide';
import { openTheLeadsCheckIn } from '../grounds/check-in-yourself';
import { GOAL_CHANGE_KIND, putTheChangesOnTheGoals, theGoalChangeSheSaid, theChangeFrom, theChangeSaidBack, theChangeMade, theGoalsDayMoved, theReasonKept, THE_GOAL_LEFT_AS_IT_WAS, theTargetsAddedFrom, theTargetsSaidBack, theTargetsKept, type ACheckInSheRuns } from './a-goal-changed-in-ask';
import { theGoalAsItWas } from '../grounds/a-goal-changed-by-its-lead';
import { theLinesThisReaderMayRead, theirOwnLinesWhereverTheyAre, THE_LEAD } from '../conversation/who-may-read-a-line';
import { theItemsThatStand } from '../board/what-each-item-is';
/** "I want to do my own check-in", "check in myself", "my check-in now". */
const A_WISH_TO_CHECK_IN_MYSELF = /\b(?:(?:do|start|begin|answer)\s+my\s+(?:own\s+)?check[\s-]?in|check[\s-]?in\s+(?:myself|for\s+myself)|my\s+own\s+check[\s-]?in)\b/i;
/** A how-to answer's offer to do it, waiting for the yes (Batch S, S5). */
const DO_IT_FOR_YOU_KIND = 'do_it_for_you';
/** A request for a human coach, said back and sent on the yes to the coaching form's own store (D-12-07). */
interface ACoachRequest { name: string; orgName: string; email: string; words: string }
const COACH_REQUEST_KIND = 'coach_request';
/* Which waiting request an approver means, asked once, with the decision they already said (round 2, T1). */
const WHICH_DECISION_KIND = 'which_decision';
/* "Add our staff handbook for everyone." is done, not pointed at a page: what to do with the file, where they are (Batch S round 2, T3). */
/** How any suite is said in a sentence, whether it is set up by its rules or only switched on. */
const inWords = (k: SuiteKey) => SUITE_IN_WORDS[k as SetUpSuite] ?? thisSuiteSays(k as SwitchableSuite);
/** Said when they stop in the middle of several suites, so the ones not reached are never forgotten. */
const theRestIsNotSwitched = (then: SuiteKey[] | undefined) => (then?.length ? ` I have not switched on ${saidAsAList(then.map(inWords))} either. Ask me when you want to go on with ${then.length > 1 ? 'them' : 'it'}.` : '');
const A_DOCUMENT_FOR_EVERYONE_SENT_HERE = 'Send me the file here, with a line saying it is for everyone. I will read it and tell you what it holds, and it goes on the Desk for everyone only when you say yes.';

/** Said on WhatsApp when an answer has taken more than a few seconds, before the answer itself. */
export { LOOKING_THROUGH_THE_RECORD };


/** One thing Today holds for somebody, as a sentence: its title, then what it says. */
function aNeedSaid(n: { title: string; detail: string | null }): string {
  return `${n.title.trim().replace(/[.\s]+$/, '')}.${n.detail ? ` ${n.detail.trim()}` : ''}`;
}

/** Everything Today holds for somebody, said as a short list. */
function whatIsWaitingSaid(needs: { title: string; detail: string | null }[]): string {
  return [`${needs.length === 1 ? 'One thing is waiting' : `${needs.length} things are waiting`} for you.`, ...needs.map((n) => `- ${aNeedSaid(n)}`)].join('\n');
}

/** A question about hours just given, waiting with what was said (D-15-R1-01). */
const HOURS_QUESTION_KIND = 'hours_question';

/* The role interview said back for an admin's yes (D-16-03), and what anybody else is told. */
const ROLE_INTERVIEW_SEND_KIND = 'role_interview_send';
const ROLE_INTERVIEW_ONLY_AN_ADMIN = 'Only an admin sends the role interview. Ask an admin in your organisation, and they can ask me. Nothing has been sent.';

/* Who must agree to the company direction (D-07-05): the question waiting for her answer, and her answer said back for her yes. */
const DIRECTION_WHO_AGREES_ASK_KIND = 'direction_who_agrees_ask';
const DIRECTION_WHO_AGREES_KIND = 'direction_who_agrees';
const DIRECTION_AGREE_KIND = 'direction_agree';
const DIRECTION_SET_KIND = 'direction_set';
/* What the model read as about the direction is the direction's, before any reader of a check-in's targets or of news (B8.2). */
const ABOUT_THE_DIRECTION: ReadonlySet<string> = new Set(['set_the_direction', 'who_agrees_to_the_direction', 'agree_to_the_direction']);

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    private readonly prisma: PrismaService,
    /*
     * Named for a provider it no longer uses - it speaks to Gemini - and left alone, because a
     * rename here would touch the check-in engine, which is not what this change is about.
     */
    private readonly engine: AnthropicService,
    private readonly knowledge: KnowledgeService,
    private readonly board: BoardService,
    private readonly onboarding: OnboardingService,
    /*
     * The detectors already produced these and already knew how to take an answer. Injecting the
     * service rather than reading `scenarioCandidate` here is what keeps the "only the person it
     * was put to may answer it" check in one place - `decide` owns that, and a query written here
     * would be a second, weaker copy of it.
     */
    private readonly scenarios: ScenariosService,
    /*
     * The drafting flow already existed — it opens a draft, pulls people in,
     * refuses to seed while anybody still disagrees, and writes the objective.
     * It was reachable by nothing. Injecting it rather than writing a second
     * objective-setting path here is what keeps that refusal in one place.
     */
    private readonly drafts: DraftsService,
    /*
     * WHAT IS TRUE FOR THIS PERSON, ASSEMBLED ONCE. Lanes ask it rather than
     * querying, so what the assistant knows stops depending on which question
     * was asked. See `what-is-true-for-this-person.ts`.
     */
    private readonly truth: WhatIsTrueService,
    private readonly reader: ReadItIfWeCanService,
    private readonly email: EmailService,
    private readonly grounds: GroundsService,
    /*
     * THE REPORT AS IT IS SERVED TO ONE READER (week 17). Asked only as the person asking, for "what
     * did Femi say", so a colleague's words reach this assistant only as far as that read serves
     * them. Optional so the many tests that build the assistant without it still do; with it
     * missing, that question is answered "I cannot show you that".
     */
    @Optional() private readonly reports?: ReportsService,
    /* The stored prompt for "think it through", so the version that ran is the one recorded (week 19). Optional like the above. */
    @Optional() private readonly prompts?: PromptsService,
    /* The leave suite, for leave dates said in chat (week 20). Without it, leave is answered as not switched on. */
    @Optional() private readonly leave?: LeaveBoardService,
    /* The time sheets and spending suites, for hours and spending said in chat (weeks 21 and 22). Without them, each is answered as not switched on. */
    @Optional() private readonly timeSheets?: TimeSheetsService,
    @Optional() private readonly spending?: SpendingService,
    /* The suites' own rules, for an admin setting a suite up by talking (decision 85). Written only through its methods, the same ones the Suites page uses. */
    @Optional() private readonly suites?: SuitesService,
    /* The role map, read to an admin by asking (chat is king, section 8). Read only, as on its page. */
    @Optional() private readonly roleMap?: RoleMapService,
    /* The memory librarian: what the organisation's memory says about a question, for the answer from documents (memory system, step 3). Without it, answers are as they were. */
    @Optional() private readonly librarian?: Librarian,
    /* What the principal says about her year-end draft: change it, approve it, update it, send the list (year-end/year-end.service.ts). Without it, those words are not heard here. */
    @Optional() private readonly yearEnd?: YearEndService,
    /* A senior person's "slow down", her go-ahead for her team, and the names she gives (executive-onboarding). Without it, those words are not heard here. */
    @Optional() private readonly executive?: ExecutiveOnboardingService,
    /* A report asked for in the chat, guided step by step (reports-on-request, S8). Without it, a request for a report is answered as before. */
    @Optional() private readonly reportsOnRequest?: ReportsOnRequestService,
    /* What needs you, the one source Today reads, for "what next" and "what is stuck" (Batch S round 2, T3). Without it, they answer from the record as before. */
    @Optional() private readonly whatNeedsYou?: WhatNeedsYouService,
    /* The conversation's set-up readers, so a check-in set up here is read from her words as one set up on /start is (22 November 2026). */
    @Optional() private readonly conversation?: ConversationService,
    @Optional() private readonly events?: EventEmitter2,
    /* The board's own nudge, for "follow up with the people who haven't responded" (follow-up-with-whoever-has-not-answered.ts). */
    @Optional() private readonly whatsapp?: WhatsAppService,
    /* People waiting to be let in, approved here as on People (Hafsah, 26 November 2026). Without it, Ask does not list them. */
    @Optional() private readonly door?: WhoIsWaitingAtTheDoorService,
    /* The services the People page and a check-in's report call, found when a change asked for here is written (the-people-page-by-asking.ts). */
    @Optional() private readonly moduleRef?: ModuleRef,
    /* The office stock list, a suite of its own, kept by telling Groundwork (suites/the-stock-said.ts). Without it, stock is answered from the record as before. */
    @Optional() private readonly stock?: StockService,
  ) {}

  /**
   * `groundId` IS THE CHECK-IN CHOSEN UNDER "ABOUT" (see ask.service.ts). Only the `add_context`
   * lane reads it - every other lane answers from the person's whole record, unchanged. Optional and
   * backward compatible: every other caller of `respond` still calls it with three arguments.
   *
   * `openedFromSetup` (decision 65) is Ask Groundwork opened from inside a check-in's own Context
   * and resources page or setup. `ask.service.ts` has already checked, before calling this, that the
   * sender may confirm setup on `groundId` (decision 63's rule, `GroundsService.mayOpenSetupChatFor`)
   * - this only skips the word "context" the ordinary door still needs, it does not itself decide
   * who may reach the setup conversation, so nothing else should set it true without that same check.
   * With it true, the message is routed straight to `addContext` for `groundId`, whatever it says,
   * empty included - `addContext` already opens on what is missing when there is nothing to answer.
   */
  /**
   * ASK GROUNDWORK, ASKED ON WHATSAPP (decision 82, item 7). The same answer as in the app, except that
   * nothing is read from a check-in the lead keeps in the app: every read below asks `keptInTheApp`,
   * which is empty in the app. See a-check-in-kept-in-the-app-is-not-read-on-whatsapp.ts.
   */
  /**
   * THE YES OR NO BUTTON ANSWERS THE PROPOSAL IT IS ON (Batch S round 2, T2; W14: "There is nothing waiting for your yes"). It used to
   * answer only the newest waiting proposal, so a yes on one said back a moment earlier found nothing. The proposal the button names is
   * resolved, when it is this person's and still waiting, through the same reading a typed yes goes through. Null when it is not.
   */
  async answerAProposal(organizationId: string, personId: string, proposalId: string, answer: 'yes' | 'no'): Promise<Reply | null> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true, linkedUserId: true, email: true } }).catch(() => null);
    if (!me?.externalId) return null;
    const parked = await this.prisma.assistantProposal.findFirst({ where: { id: proposalId, organizationId, personExternalId: me.externalId, state: 'PARKED' } }).catch(() => null);
    if (!parked) return null;
    const userId = await theirSignIn(this.prisma, organizationId, me).catch(() => me.linkedUserId ?? null);
    const reply = await this.whyNotSaidToThem(organizationId, personId, answer, await this.resolveParked(organizationId, personId, me.externalId, parked, answer, { userId, pressed: true }));
    await this.remember(organizationId, me.externalId, answer, reply).catch(() => undefined);
    return withoutComparisonsAnywhere(reply);
  }

  /**
   * WHAT A MESSAGE THAT CAME IN IS (who-a-message-is-for.ts), on WhatsApp and by email. The caller gives what it knows about the channel (the
   * check-ins open, what was just said); what Ask is waiting on for this person is added here, because Ask owns it: something it said back for a
   * yes, a question somebody asked them about their own request, and requests waiting for their decision. Never throws.
   */
  async whatTheMessageIs(organizationId: string, personId: string | null, input: WhatTheReadingIsGiven): Promise<TheReading> {
    /* Read on the door it came by: a step waiting there is seen only there, so a reply on WhatsApp was read as though no set-up waited (the Busara run, B3.4). */
    if (input.channel === 'whatsapp' && !askedOnWhatsApp()) return onWhatsApp(() => this.whatTheMessageIs(organizationId, personId, input));
    const read = await this.readTheMessage(organizationId, personId, input);
    const reading = personId && !input.writtenBy ? await this.aReplyToWhatWaits(organizationId, personId, input, read).catch(() => read) : read;
    /*
     * A SET-UP LETS GO WHEN THE MESSAGE IS SOMETHING ELSE (Halden round 3, group 6). A draft opened on 31 August stayed open all quarter and took
     * the action tracker, "Did that actually work?" and "Why does this keep happening?". It is given to the reading as something waiting; a
     * message read as anything but a request (which is where a reply to it is read) lets it go, here, once, on every door.
     */
    if (personId && !input.writtenBy && reading.is !== 'request' && reading.is !== 'unclear' && reading.is !== 'unread') await this.theSetUpLetsGo(organizationId, personId).catch(() => undefined);
    /* A reply to a set-up set aside takes it up again, where it was; a request about something else leaves it aside (aSetUpSetAside). */
    if (personId && !input.writtenBy && reading.is === 'request' && !reading.stops && !notForTheSetUp(reading)) await this.aSetUpIsTakenUp(organizationId, personId, input.message).catch(() => undefined);
    return reading;
  }

  /**
   * A REPLY TO WHAT WAITS FOR THEIR ANSWER IS NEVER PUT IN A CHECK-IN (20-day run day 01, D-132). Wanjiru, setting up leave on WhatsApp, was
   * asked what happens when the head of the team does not respond, wrote "It comes to me after two days.", and the reading took it for a note
   * for the record: it was offered to one of the check-ins she runs ("Which check-in do you mean?") and the set-up was lost. The same words on
   * the web, and on a second try, went into the set-up. Whatever the one reader of waiting work says waits for their answer (whatWaitsForTheirAnswer)
   * is read beside a message the reading would put in a check-in, by the model that reads a reply to a step; a reply to it is their reply to
   * something said back, which is a request, and goes to Ask, where the set-up hears it. When that read cannot be had it counts as a reply, so
   * a flaky read never drops what waits. So is a message read as finishing: "Yes" to "Shall I log 7 hours ... ?" was read as being done, and
   * closed the check-in open beside it while the hours were never sent (the Brightwater demo).
   */
  private async aReplyToWhatWaits(organizationId: string, personId: string, input: WhatTheReadingIsGiven, reading: TheReading): Promise<TheReading> {
    /* A plain yes is whoever asked last's, from the record, before any check-in is considered (who-asked-last.ts). */
    if (reading.is !== 'unclear' && reading.is !== 'unread' && reading.means?.kind === 'agreement' && !reading.means.asks) {
      const person = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true, linkedUserId: true, email: true } }).catch(() => null);
      const last = person?.externalId ? await whoAskedLast(this.prisma, organizationId, { externalId: person.externalId, userId: await theirSignIn(this.prisma, organizationId, person).catch(() => person.linkedUserId ?? null) },
        input.channel === 'web' ? { open: [] } : { open: input.open.map((c) => c.id), sent: input.sentAbout }) : null;
      if (last?.by === 'check_in') return { ...reading, is: 'answer', checkInId: last.checkInId, stops: false } as TheReading;
      if (last) return itIsForACheckIn(reading) ? ({ ...reading, is: last.is, checkInId: null, stops: false } as TheReading) : reading;
    }
    if (!itIsForACheckIn(reading) && !('means' in reading && reading.means?.kind === 'finished')) return reading;
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } }).catch(() => null);
    const waiting = me?.externalId ? await whatWaitsForTheirAnswer(this.prisma, organizationId, me.externalId, true).catch(() => null) : null;
    if (!waiting || waiting.aside || !(await this.itAnswersTheQuestion(input.message, waiting.said ?? waiting.line))) return reading;
    return { is: 'request', checkInId: null, stops: false, ...(reading.language ? { language: reading.language } : {}) };
  }

  /** A reminder they asked for, or a change to one, done and said back (a-reminder-they-asked-for.ts). From a check-in it is said to them and kept with Ask's own turns, never in the check-in, whose lead reads it. */
  async aReminderAskedFor(organizationId: string, who: { personId?: string | null; userId?: string | null }, message: string, inACheckIn = false): Promise<string | null> {
    const me: any = await this.prisma.person.findFirst({ where: { organizationId, ...(who.personId ? { id: who.personId } : { linkedUserId: who.userId }) }, select: { id: true, externalId: true, email: true, timezone: true, linkedUserId: true } });
    if (!me?.externalId) return null;
    const email = me.email || (me.linkedUserId ? (await this.prisma.user.findUnique({ where: { id: me.linkedUserId }, select: { email: true } }).catch(() => null))?.email : null);
    const before = await whatWasSaidJustBefore(this.prisma, organizationId, { personId: me.id });
    const said = await whatTheyAskedOfTheirReminders({ prisma: this.prisma, engine: this.engine as any }, { organizationId, person: { ...me, email }, message, before, channel: theChannel(), now: theQuietHoursNow() });
    if (inACheckIn) await this.keepWhatAnotherDoorSaid(organizationId, me.id, message, said, 'add_a_to_do');
    return said;
  }

  /** What a message means at the door, read by the model before any rule, on every channel (what-a-message-means-at-the-door.ts). Null when the model gives no reading. */
  async whatItMeans(message: string, where: WhereTheyStand): Promise<WhatTheyMeanAtTheDoor | null> {
    return whatTheMessageMeans(this.engine as any, this.prompts as any, message, where).catch(() => null);
  }

  /** The model calls started before a door knows it needs them (a-reading-started-ahead.ts). Made on first use: several specs build this service without its fields. */
  private _startedAhead?: ReadingsStartedAhead;
  private get startedAhead(): ReadingsStartedAhead {
    return (this._startedAhead ??= new ReadingsStartedAhead());
  }

  /** WHAT A MESSAGE IS, STARTED AHEAD: the model call of whatTheMessageIs and nothing after it, so nothing is written, let go, taken up or said. */
  async readAhead(organizationId: string, personId: string | null, input: WhatTheReadingIsGiven): Promise<void> {
    if (input.channel === 'whatsapp' && !askedOnWhatsApp()) return onWhatsApp(() => this.readAhead(organizationId, personId, input));
    const given = await this.whatTheReadingReads(organizationId, personId, input).catch(() => null);
    if (given) await whatTheMessageIs(this.startedAhead.toStart(this.engine as any) as any, this.prompts as any, given).catch(() => undefined);
  }

  /** The reading alone, touching nothing: what a set-up waiting does with it is whatTheMessageIs's, or eachAskAnswered's for one of several asks. */
  private async readTheMessage(organizationId: string, personId: string | null, input: WhatTheReadingIsGiven): Promise<TheReading> {
    let reading: TheReading = { is: 'unclear' };
    try {
      const given = await this.whatTheReadingReads(organizationId, personId, input);
      reading = await whatTheMessageIs(this.startedAhead.toRead(this.engine as any) as any, this.prompts as any, given);
    } catch {
      /* Groundwork's own failure, never the person's: the message goes on unread, and is never bounced back to them (R7-2). */
      reading = { is: 'unread' };
    }
    /* Answered in the language they write in: this message's where it shows one, otherwise the one kept on them (R11-12). */
    const language = await theLanguageToAnswerIn(this.prisma, organizationId, input.writtenBy ? null : personId, reading.language).catch(() => reading.language);
    reading = { ...reading, language } as TheReading;
    if (!language) delete (reading as any).language;
    /* One line for every message that comes in: what it was read as, and where that sends it (R87). */
    const means = reading.is !== 'unclear' && reading.means ? `, meaning ${reading.means.kind}${reading.means.guide ? ` (${reading.means.guide})` : ''}` : '';
    this.logger.log(`A message on ${input.channel} was read as ${reading.is}${means}, so it goes ${whereItGoes(reading)}.`);
    return reading;
  }

  /** Everything the one reading is given beside the message. Reads only. */
  private async whatTheReadingReads(organizationId: string, personId: string | null, input: WhatTheReadingIsGiven): Promise<WhatTheReadingIsGiven> {
    const waiting: SomethingWaiting[] = [...(input.waiting ?? []), ...(personId ? await this.whatAskIsWaitingOn(organizationId, personId) : [])];
    /* A message said back for passing on, waiting for their yes (a-message-is-carried.ts), on every door. */
    const carry = personId ? await this.theirSignInFor(organizationId, personId).then((u) => aCarryWaitingForTheReading(this.prisma, organizationId, u)).catch(() => null) : null;
    if (carry) waiting.push(carry);
    /* What Groundwork can do for this reader, so a question or a request says which thing it is, in the same reading (M11). */
    const guide = personId && !input.writtenBy ? await this.theGuideForTheReading(organizationId, personId).catch(() => null) : null;
    /* Decision 35, at every door: a bank or card number is hidden before the model reads the message. */
    /* What was said in Ask just before, so a yes is read against the last thing Groundwork said, on every door (D-046). */
    const justBefore = personId && !input.writtenBy ? await this.whatWasSaidJustBefore(organizationId, personId) : [];
    const recent = [...justBefore, ...(input.recent ?? [])];
    const me = personId && !input.writtenBy ? await Promise.resolve(this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } })).catch(() => null) : null;
    const reminders = me?.externalId ? await theirRemindersSaid(this.prisma, organizationId, me.externalId, theQuietHoursNow()) : [];
    return { ...input, message: withoutBankDetails(input.message), waiting, guide, ...(reminders.length ? { reminders } : {}), ...(recent.length ? { recent } : {}) };
  }

  /** Their last few turns in Ask from the last six hours, oldest first, for the one reading (a-persons-own-ask-turns.ts). Never throws. */
  private async whatWasSaidJustBefore(organizationId: string, personId: string): Promise<{ from: 'them' | 'groundwork'; said: string }[]> {
    return whatWasSaidJustBefore(this.prisma, organizationId, { personId });
  }

  /**
   * SEVERAL ASKS IN ONE MESSAGE, EACH ANSWERED (channels month, run 6, R6-29). Amani wrote "Three things. Move the Monday check-in to Tuesday
   * from next week. Faith's waiver is settled so no need to keep asking about it. And who hasn't answered this week?", and the one reading
   * took it for one thing, the schedule change, so the other two were answered from the record in the same breath and nothing was done about
   * either. The reading now gives each ask in its own words (means.asks), and each is read and answered here by the same road as a message of
   * its own: the change said back for a yes, the correction checked like any claim, the question answered from the record. One reply holds
   * them all, in their order, with whatever waits for a yes last, so the message ends on the question.
   *
   * WHAT EACH ASK DOES TO A SET-UP WAITING IS DONE IN ANSWERING ORDER, NOT IN READING ORDER (channels month, run 9, R9-27). All were read at
   * once, and each reading let go of a set-up or took it up as it finished: the waiver and the question let go of his Monday set-up while the
   * move was being read, so the move found nothing and was told "You do not have a Monday check-in set up yet". Now the asks are read without
   * touching it, and each request in turn, once all are read, takes up the set-up it answers, after it is set aside where another ask would
   * set it aside. So nothing a request starts is let go by another ask. An update with nobody to pass it to is answered, never left out.
   *
   * AT THE SAME TIME, NOT ONE AFTER ANOTHER (channels month, run 9, R9-29: the three took 129 seconds). The asks that ask for nothing to be done
   * are answered as soon as each is read, alongside the requests, and look at nothing waiting, so only the requests touch the set-up, in order.
   */
  private async eachAskAnswered(organizationId: string, personId: string, message: string, asks: string[], groundId: string | undefined, openedFromSetup: boolean, asksTheRecord: string[] = []): Promise<Reply> {
    const channel = theChannel();
    const takenUp = new Date();
    /* A part the whole message showed to be a question of the record keeps that reading. Read again alone, "remind me of everything I have asked people to do" became a to-do. */
    const readings = asks.map((ask) => asksTheRecord.includes(ask) ? Promise.resolve<TheReading>({ is: 'question', checkInId: null, stops: false }) : this.readTheMessage(organizationId, personId, { message: ask, channel, open: [], partOf: message }));
    /* QUESTIONS ALONE ARE ONE THING (fix round 27, AD: D-18-R27-01). Kito's "can you move us onto the bigger plan? and who here is allowed to
       do that anyway" was split in two, each part read as a question, and each answered in full: the refusal and the price list, twice. Where
       every part reads as a question, the message is answered once, whole, as the reading's own rule says. */
    if (!asksTheRecord.length && (await Promise.all(readings)).every((r) => r.is === 'question')) return this.respondInner(organizationId, personId, message, groundId, openedFromSetup, takenUp);
    /*
     * SEVERAL SUITES ASKED FOR IN ONE MESSAGE ARE ONE ASK (the Busara brief, B1.2 and B1.5). "Please switch on leave, time sheets, spending and
     * reviews" was split in four, and each part began a set-up of its own, over suites already on, and left the others waiting unfinished.
     */
    const read = await Promise.all(readings);
    const forASuite = read.map((r) => ['set_up_a_suite', 'switch_a_suite'].includes(r.means?.guide ?? ''));
    if (forASuite.filter(Boolean).length > 1) {
      const together = await this.theSuitesAskedForTogether(organizationId, personId, message);
      if (together) {
        const others = asks.filter((a, i) => !forASuite[i] && !together.covers(a, read[i]));
        if (!others.length) return together.reply;
        const rest = await this.eachAskAnswered(organizationId, personId, message, others, groundId, openedFromSetup);
        return { ...together.reply, blocks: [...rest.blocks, ...together.reply.blocks] };
      }
    }
    const answerIt = async (i: number) => withTheReadingOf(asks[i], await readings[i], () => this.respondInner(organizationId, personId, asks[i], groundId, openedFromSetup, takenUp));
    /* What asks for nothing to be done is answered as soon as it is read, and looks at nothing waiting (answer, answersNothingWaiting). */
    const others = asks.map(async (_, i) => ((await readings[i]).is === 'request' ? null : answerIt(i)));
    /* The requests, in turn, once every ask is read: the set-up set aside first where another ask would set it aside, then taken up by each. */
    const requests = (async () => {
      const read = await Promise.all(readings);
      if (read.some((r) => r.is !== 'request' && r.is !== 'unclear' && r.is !== 'unread')) await this.theSetUpLetsGo(organizationId, personId).catch(() => undefined);
      const out: (Reply | null)[] = asks.map(() => null);
      for (let i = 0; i < asks.length; i++) {
        const r = read[i];
        if (r.is !== 'request') continue;
        if (!r.stops && !notForTheSetUp(r)) await this.aSetUpIsTakenUp(organizationId, personId, asks[i]).catch(() => undefined);
        out[i] = await answerIt(i);
      }
      return out;
    })();
    const [answeredOthers, answeredRequests] = await Promise.all([Promise.all(others), requests]);
    const replies: Reply[] = asks.map((_, i) => (answeredOthers[i] ?? answeredRequests[i])!);
    /* A message to pass on, said back for a yes, waits as a proposal does, so the reply ends on what waits and never says in the next line that it was not sent. */
    const userId = await this.theirSignInFor(organizationId, personId).catch(() => null);
    const saidBack = userId ? (await theCarriesWaiting(this.prisma, organizationId, userId).catch(() => [] as any[])).map((j) => String(j.details?.question ?? '')) : [];
    const waitsForAYes = (r: Reply) => r.blocks.some((b) => b.type === 'proposal' || (b.type === 'text' && saidBack.includes(b.body)));
    /* What is news for who they report to is passed on once, as the whole message, and said first (R9-16): Juma's locked gate and his
       request about it are one message to Amani, never two. */
    const toPassOn = replies.some(isToBePassedOn);
    const passed = toPassOn ? await this.offeredToWhoTheyReportTo(organizationId, personId, message).catch(() => null) : null;
    const answered = replies.filter((r) => !isToBePassedOn(r));
    const inOrder = [...answered.filter((r) => !waitsForAYes(r)), ...answered.filter(waitsForAYes), ...(passed ? [passed] : [])];
    if (!inOrder.length) return rules('passed_on', text(AN_UPDATE_SAID_IN_ASK));
    await this.theseWereOfferedTogether(inOrder.flatMap((r) => r.blocks.flatMap((b) => (b.type === 'proposal' ? [b.proposalId] : []))));
    const last = inOrder[inOrder.length - 1];
    const forTheCheckIn = replies.map((r) => r.forTheCheckIn).filter(Boolean).join(' ');
    return { ...last, composedBy: inOrder.some((r) => r.composedBy === 'model') ? 'model' : 'rules', blocks: inOrder.flatMap((r) => r.blocks), ...(forTheCheckIn ? { forTheCheckIn } : {}) };
  }

  /** The suites one message asks for, answered as one, with which of its other parts that answer covers. Null when it cannot be read, so each part is answered as before. */
  private async theSuitesAskedForTogether(organizationId: string, personId: string, message: string): Promise<{ reply: Reply; covers: (ask: string, read: TheReading) => boolean } | null> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true, linkedUserId: true, email: true } });
    const who = me?.externalId && !isAGuestsKey(me.externalId) ? me.externalId : null;
    const userId = await theirSignIn(this.prisma, organizationId, me).catch(() => me?.linkedUserId ?? null);
    if (!who || !userId || !this.suites) return null;
    const pasted = await this.thePoliciesPastedRead(organizationId, who, userId, [], message);
    /* A line of the policies is not an ask of its own, because every one of them is in what is said back. A question, or something else to be done, still is. */
    if (pasted) return { reply: pasted, covers: (_, read) => read.is !== 'question' && !read.means?.guide };
    const wants = await theSuitesTheyWant(this.extractOrNothing(), SUITES.map((s) => s.key), message);
    if (!wants?.suites.length && !wants?.off) return null;
    return { reply: await this.theSuitesAskedFor(organizationId, who, userId, message, wants), covers: (ask, read) => wants.invoices && read.is !== 'question' && /\binvoic/i.test(ask) };
  }

  /** Several things asked in one message typed in a check-in in the app, one of them for somebody to be told: split and answered as in Ask, as the text they read there. */
  async severalThingsAskedInACheckIn(organizationId: string, userId: string, message: string, reading: TheReading): Promise<string | null> {
    const me: any = await Promise.resolve(this.prisma.person.findFirst({ where: { organizationId, linkedUserId: userId, active: true }, select: { id: true } })).catch(() => null);
    return me?.id ? asATextMessage(await this.respond(organizationId, me.id, message, undefined, false, reading)) || null : null;
  }

  /**
   * WHAT ONE MESSAGE HAD OFFERED WAITS TOGETHER (VM-01, 29 December 2026). Kevin's long message was answered with a target for Faith, his plan for the
   * board and a call to his sister, each to be kept on his yes; each let the one before it go, and his "Yes" kept none of them. They are marked as
   * offered together, and his one reply is read beside all of them and the messages to pass on (whatTheyDoWithTheSayBack).
   */
  private async theseWereOfferedTogether(ids: string[]): Promise<void> {
    if (!ids.length) return;
    const rows: any[] = (await Promise.resolve(this.prisma.assistantProposal.findMany?.({ where: { id: { in: ids }, state: 'PARKED' } })).catch(() => [])) ?? [];
    for (const r of rows) await Promise.resolve(this.prisma.assistantProposal.update({ where: { id: r.id }, data: { payload: { ...(r.payload ?? {}), offeredWith: ids[0], offeredOn: theChannel() } as never } })).catch(() => undefined);
  }

  /**
   * THEIR ONE REPLY TO SEVERAL THINGS OFFERED TOGETHER, on every door. A yes or a no settles all of them, or the ones they name; a change goes to the
   * one it is about. Money and leave are never settled by a yes to several things: each is asked again on its own, as is whatever they did not
   * answer. Null where only one thing waits, or where they wrote about something else, so it is read as any message is.
   */
  async theReplyToWhatWasOfferedTogether(organizationId: string, userId: string, message: string): Promise<Reply | null> {
    const me: any = await Promise.resolve(this.prisma.person.findFirst({ where: { organizationId, linkedUserId: userId, active: true }, select: { id: true, externalId: true } })).catch(() => null);
    if (!me?.externalId || !this.executive) return null;
    const parked: any[] = (await Promise.resolve(this.prisma.assistantProposal.findMany({ where: { organizationId, personExternalId: me.externalId, state: 'PARKED', ...waitingHere() }, orderBy: { createdAt: 'desc' }, take: 40 })).catch(() => [])) ?? [];
    /* Offered on this door only, so a yes to a check-in's question on WhatsApp never settles what was offered in the app. */
    const together = parked[0]?.payload?.offeredWith && parked[0].payload.offeredOn === theChannel() ? parked.filter((p) => p.payload?.offeredWith === parked[0].payload.offeredWith) : [];
    if (!together.length) return null;
    /* Not one from an earlier turn, which waits on its own through a side question. */
    const carries = (await theCarriesWaiting(this.prisma, organizationId, userId).catch(() => [])).filter((c) => !c.since);
    const all = [...carries.map((c) => ({ id: String(c.id), asked: String(c.details?.question ?? ''), carry: c, parked: null as any })), ...together.reverse().map((p) => ({ id: String(p.id), asked: String(p.summary ?? ''), carry: null as any, parked: p }))];
    if (all.length < 2) return null;
    const read = await whatTheyDoWithTheSayBack(this.engine as any, this.prompts as any, { message, sayBack: whatWaitsBesideTheMailTheyRepliedTo(all.map((x, i) => `${i + 1}. ${x.asked}`).join('\n')) });
    if (!read || read.does === 'asks' || read.does === 'something_else') return null;
    const named = all.filter((_, i) => read.which?.includes(i + 1));
    const blocks: Reply['blocks'] = [];
    let settled: typeof all;
    if (read.does === 'changes') {
      const about = named[0] ?? all.find((x) => x.carry?.details?.asksWho) ?? all[all.length - 1];
      settled = [about];
      if (about.parked) blocks.push(...(await this.resolveParked(organizationId, me.id, me.externalId, about.parked, message, { userId, read: true })).blocks);
      else blocks.push(text((await this.executive.aCarry({ organizationId, userId, message, about: { ids: [about.id], does: 'changes', andYes: read.andYes } }).catch(() => null)) ?? about.asked));
    } else {
      const { does } = read;
      const onItsOwn = (x: (typeof all)[number]) => !!x.carry?.details?.asksWho || (!!x.parked && ['request_decision', 'leave_request', 'spend_request', LEAVING_KIND].includes(x.parked.kind));
      settled = named.length === 1 ? named : (named.length ? named : all).filter((x) => does === 'no' || !onItsOwn(x));
      const ids = settled.filter((x) => x.carry).map((x) => x.id);
      const sent = ids.length ? await this.executive.aCarry({ organizationId, userId, message, about: { ids, does } }).catch(() => null) : null;
      if (sent) blocks.push(text(sent));
      for (const x of settled) if (x.parked) blocks.push(...(await this.resolveParked(organizationId, me.id, me.externalId, x.parked, itMovesMoney(x.parked) ? message : does, { userId, pressed: true })).blocks);
    }
    for (const x of all) if (!settled.includes(x)) blocks.push(text(x.asked), ...(x.parked ? [{ type: 'proposal' as const, proposalId: x.id, summary: x.asked }] : []));
    const reply = rules('a_message_carried', ...blocks);
    return read.besides ? this.withWhatElseTheySaid(organizationId, me.id, read.besides, reply, undefined, message) : reply;
  }

  /**
   * THE OTHER THING SAID BESIDE AN ANSWER TO WHAT WAITED (D-145), read and answered by the same road as one of several asks (eachAskAnswered), after
   * what waited is settled: words for the record go back to the door as forTheCheckIn, news for who they report to is passed on, and anything
   * else is answered. Said after the answer to what waited.
   */
  private async withWhatElseTheySaid(organizationId: string, personId: string, besides: string, answered: Reply, groundId?: string, saidIn?: string): Promise<Reply> {
    /* Read beside the whole message it was part of, so a part such as "What proof?" is read for what it asks, not as a message to pass on to
       somebody nobody named (D-243: Mercy read "Who should I pass this to - Kevin, Faith, Aisha, or Wanjiru?" after her yes). */
    const whole = String(saidIn ?? theWordsTheyWrote(besides)).trim();
    const reading = await this.readTheMessage(organizationId, personId, { message: besides, channel: theChannel(), open: [], ...(whole && whole !== besides.trim() ? { partOf: whole } : {}) });
    let other = await withTheReadingOf(besides, reading, () => this.respondInner(organizationId, personId, besides, groundId, false, new Date()));
    if (isToBePassedOn(other)) {
      other = (await this.offeredToWhoTheyReportTo(organizationId, personId, besides).catch(() => null)) ?? rules('passed_on', text(AN_UPDATE_SAID_IN_ASK));
    }
    const forTheCheckIn = [answered.forTheCheckIn, other.forTheCheckIn].filter(Boolean).join(' ');
    return { ...other, composedBy: [answered, other].some((r) => r.composedBy === 'model') ? 'model' : 'rules', blocks: [...answered.blocks, ...other.blocks], ...(forTheCheckIn ? { forTheCheckIn } : {}) };
  }

  /**
   * THE LATEST SET-UP SET ASIDE, never opened and never stopped (DROPPED is set aside; ACCEPTED and DECLINED are ended), and only when nothing
   * was opened since. It waits until they say yes or stop it, however many days later, and no longer runs out after 14 days. A turn that
   * gathered nothing is not a set-up, so it never hides the one before it (channels month, run 9, R9-5: Amani's Monday check-in for four heads
   * was said back on 12 January; "Stop asking finance about the December close" on 16 January made a second, empty draft, and that empty
   * draft was the one found on 18 January, so his two addresses started a new check-in and he was asked again what it was for).
   * Given a message, it is taken up again only when that message answers what it last asked, read as every
   * other waiting step is read (itAnswersTheQuestion). Channels month, run 6: Amani's draft for Joseph, Faith and Zawadi, set aside by a
   * question, was taken up by "Stop asking finance about the December close" two days later, which was answered "We are still setting up the
   * check-in with Joseph, Faith and Zawadi". Anything about something else leaves it aside and is answered on its own.
   */
  private async aSetUpSetAside(organizationId: string, who: string, takeUpFor: string | null = null): Promise<any | null> {
    const rows: any[] = (await Promise.resolve(this.prisma.assistantProposal.findMany({ where: { organizationId, personExternalId: who, ...setUpsHere() }, orderBy: { createdAt: 'desc' }, take: 10 })).catch(() => [])) ?? [];
    const latest = theSetUpSetAsideIn(rows);
    if (!latest) return null;
    if (takeUpFor === null) return latest;
    if (!(await this.itAnswersTheQuestion(takeUpFor, latest.summary ?? null))) return null;
    await Promise.resolve(this.prisma.assistantProposal.update({ where: { id: latest.id }, data: { state: 'PARKED', resolvedAt: null } })).catch(() => undefined);
    return latest;
  }

  /** A set-up set aside is waiting again, when nothing else is being set up and the message answers it. */
  private async aSetUpIsTakenUp(organizationId: string, personId: string, message: string): Promise<void> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } });
    if (!me?.externalId) return;
    const now = await this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: me.externalId, state: 'PARKED', ...setUpsHere() }, select: { id: true } });
    if (!now) await this.aSetUpSetAside(organizationId, me.externalId, message);
  }

  /** The set-up being talked through is let go, with what was gathered kept on the row; nothing was opened or changed. */
  private async theSetUpLetsGo(organizationId: string, personId: string): Promise<void> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } });
    if (!me?.externalId) return;
    await this.prisma.assistantProposal.updateMany({ where: { organizationId, personExternalId: me.externalId, state: 'PARKED', ...setUpsHere() }, data: { state: 'DROPPED', resolvedAt: new Date() } });
  }

  /** Their sign-in, from their roster entry: linked, or matched by address. */
  private async theirSignInFor(organizationId: string, personId: string): Promise<string | null> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { linkedUserId: true, email: true } }).catch(() => null);
    return theirSignIn(this.prisma, organizationId, me).catch(() => me?.linkedUserId ?? null);
  }

  /** The guide fitted to this reader (theDescriptionFor), for the one reading. Null without a model, where nothing would read it. */
  private async theGuideForTheReading(organizationId: string, personId: string): Promise<TheGuideForTheReading | null> {
    if (typeof (this.engine as any)?.extract !== 'function') return null;
    /* Somebody on the list with no sign-in is read with the guide too, so what they ask for is placed, and they are told why it waits (R10-2). */
    const userId = await this.theirSignInFor(organizationId, personId);
    return theDescriptionFor(await this.theReader(organizationId, personId, userId));
  }

  /**
   * THE READING OF THE MESSAGE BEING ANSWERED, ONCE (M11). A door that read it hands it in; the web reads it here, with nothing open to answer in,
   * since Ask in the app is not a check-in. A say-back that steps aside and answers the message again reads the same reading, never a second.
   */
  private async theReadingOf(organizationId: string, personId: string, message: string): Promise<TheReading> {
    return theReadingOfThisMessage(message, () => this.whatTheMessageIs(organizationId, personId, { message, channel: theChannel(), open: [] }));
  }

  /**
   * A NOTE FOR THE RECORD FROM SOMEBODY WITH NO CHECK-IN TO ADD IT TO, such as the lead who runs one (who-a-message-is-for.ts, "note"). It goes
   * where a line typed in Ask goes today: on the check-in she runs, said back first, and kept only on her yes (addContextLineByChat).
   */
  async aNoteForTheRecord(organizationId: string, personId: string, words: string, groundId?: string): Promise<Reply> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true, linkedUserId: true, email: true } });
    const who = me?.externalId && !isAGuestsKey(me.externalId) ? me.externalId : null;
    const userId = await theirSignIn(this.prisma, organizationId, me).catch(() => me?.linkedUserId ?? null);
    const reply = (await this.addContextLineByChat(organizationId, who, userId, groundId, `context note: ${String(words ?? '').trim()}`)) ?? rules('add_context', text('There was nothing in that note to keep, so I have kept nothing.'));
    if (who) await this.remember(organizationId, who, words, reply).catch(() => undefined);
    return reply;
  }

  /** What Ask is waiting on this person to answer, in words, for the one reading. Never throws. */
  private async whatAskIsWaitingOn(organizationId: string, personId: string): Promise<SomethingWaiting[]> {
    const out: SomethingWaiting[] = [];
    try {
      const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } });
      if (me?.externalId) {
        /* A set-up being talked through waits however long ago it was asked, until the reading lets it go (Halden round 3, group 6). */
        const parked: any[] = (await this.prisma.assistantProposal.findMany({
          where: { organizationId, personExternalId: me.externalId, state: 'PARKED', ...setUpsHere() }, select: { summary: true }, orderBy: { createdAt: 'desc' }, take: 3,
        }).catch(() => [])) ?? [];
        /* A set-up set aside is still waiting, so his next message can take it up (channels month, run 1: Amani sent the two
           addresses his Monday check-in waited on and was told they could not be saved). */
        const aside = parked.length ? null : await this.aSetUpSetAside(organizationId, me.externalId);
        if (aside) out.push({ for: 'ask', what: `They began setting up a check-in with Groundwork and set it aside, and it still waits for their answer: ${String(aside.summary ?? '').slice(0, 400)}` });
        for (const p of parked) out.push({ for: 'ask', what: `They are setting up or changing their check-ins with Groundwork, and it waits for their answer: ${String(p.summary ?? '')}` });
        /* The suites offered at the start wait for their answer (the-suites-offered-at-the-start.ts). */
        const offer: any = await Promise.resolve().then(() => this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: me.externalId, state: 'PARKED', kind: SUITES_OFFER_KIND }, select: { summary: true } })).catch(() => null);
        if (offer?.summary) out.push({ for: 'ask', what: `Groundwork offered to switch on the organisation's tools, and waits for their answer: ${offer.summary}` });
        /* Anything else said back, by the one reader of what waits for their yes (aSayBackWaitingFor), not by the last quarter of an hour. */
        const said = (await aSayBackWaitingFor(this.prisma, organizationId, me.externalId, true).catch(() => null))?.said;
        if (said) out.push({ for: 'ask', what: `Groundwork said this back and is waiting for their answer: ${said}` });
      }
      const mine = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { linkedUserId: true, email: true } }).catch(() => null);
      const userId = await theirSignIn(this.prisma, organizationId, mine).catch(() => mine?.linkedUserId ?? null);
      /* A check-in somebody set up for them to run waits until they confirm it, named with its client, as they would name it. */
      const toConfirm: any[] = userId ? ((await Promise.resolve().then(() => this.prisma.ground.findMany({ where: { organizationId, initiatorId: userId, status: 'AWAITING_LEAD' as any }, select: { id: true, label: true } })).catch(() => [])) ?? []) : [];
      const clients = await theClientsOf(this.prisma, toConfirm.map((g) => g.id));
      for (const g of toConfirm) out.push({ for: 'ask', what: `The check-in "${g.label}"${clients.has(g.id) ? `, for the client ${clients.get(g.id)},` : ''} was set up for them to run, and waits for them to confirm it. Nobody in it is invited until they do.` });
      const report = userId && this.reportsOnRequest ? await this.reportsOnRequest.openRequestOf(organizationId, userId).catch(() => null) : null;
      if (report) out.push({ for: 'document', what: whatTheReportWaitsOn(report) });
      /* The year-end offer or the welcome back (engagement/the-new-year.ts): "year-end report" asks for that report, and priorities or a plan set up check-ins. */
      const newYear = await theNewYearMessageWaitingFor(this.prisma, userId, theQuietHoursNow()).catch(() => null);
      if (newYear) out.push({ for: 'ask', what: `Groundwork wrote to them on ${newYear.at.toDateString()}. ${newYear.asked}` });
      const draft = me?.externalId ? await Promise.resolve().then(() => this.prisma.objectiveDraft?.findFirst?.({ where: { organizationId, initiatorExternalId: me.externalId, state: { in: ['DRAFTING', 'CONTESTED'] } }, orderBy: { updatedAt: 'desc' }, select: { workingTitle: true } })).catch(() => null) : null;
      if (draft) out.push({ for: 'ask', what: `A goal they are setting up, "${draft.workingTitle}", waits for their next answer.` });
      /* The direction waiting for them to agree to what it means for their team, so what they say it means is read as that, never as news or a target (B8.2). */
      for (const t of userId ? await this.theDirectionWaitingFor(organizationId, userId) : []) out.push({ for: 'ask', what: `The company has a new direction, and it waits for them to agree to what it means for ${t.for === 'person' ? 'them' : t.title}. When they agree to it, or say what it means for ${t.for === 'person' ? 'them' : t.title} and what will be done under it, that is one request, agree_to_the_direction, and never news about the work or a target for a check-in.` });
      const question = await this.aQuestionWaitsForYourAnswer(organizationId, personId);
      if (question) out.push({ for: 'ask', what: `${question.askedBy} asked them a question about ${question.about}, and is waiting for their answer.` });
      if (await this.somethingWaitsForYouToDecide(organizationId, personId).catch(() => false)) out.push({ for: 'ask', what: 'A request from somebody on their team is waiting for them to approve or decline it.' });
    } catch {
      /* Nothing known to be waiting is said as nothing waiting. */
    }
    return out;
  }

  /**
   * THEY SAY THEY ARE FINISHED, TO ASK (31 December 2026). "Okay session done" was answered "still open, so nothing was ended. Go back into it to
   * finish it". The one they have started is finished here as every door finishes one, with what was understood said back to them. With nothing
   * open there is nothing to end, and they are told when the next one comes (fix plan, pattern 3; quarter test).
   */
  private async theyAreFinished(organizationId: string, personId: string, who: string | null, userId: string | null, groundId?: string, openedFromSetup = false): Promise<Reply> {
    const open = await this.theirOpenCheckIns(organizationId, userId);
    const started = open.filter((c) => c.status === 'IN_PROGRESS');
    if (started.length > 1) return rules('a_check_in_still_open', text(`You have started more than one check-in. They are ${saidAsAList(started.map((c) => `“${c.ground?.label ?? 'your team'}”`))}. Which one are you finished with?`));
    if (started.length && this.conversation) {
      const said = await this.conversation.whatWasUnderstood(started[0].id, theChannel()).catch(() => '');
      const refused = await this.conversation.complete(started[0].id, userId!, { waitForTheCard: false, theyAskedToFinish: true }).then(() => null, (e: any) => String(e?.response?.message ?? 'I could not finish your check-in just now. Please tell me again in a moment.'));
      return rules('a_check_in_finished', text(refused ?? [said, theCheckInIsCompleteSaying(started[0].ground?.simplerWords)].filter(Boolean).join('\n\n')));
    }
    if (open.length) return rules('a_check_in_still_open', text(`You have not started your check-in for “${open[0].ground?.label ?? 'your team'}” yet, so there is nothing to finish.`));
    const next = await this.answer(organizationId, personId, who, 'When is my next check-in?', false, groundId, userId, openedFromSetup);
    const first = (next as any)?.blocks?.[0];
    const after = first?.type === 'text' && first.body && !/^I cannot answer that one yet/.test(first.body) ? ` ${first.body}` : '';
    return rules('when_is_my_next_check_in', text(`${NOTHING_TO_END}${after}`));
  }

  /** The check-ins open to them now, newest first: each session of a check-in still running that they have not finished. */
  private async theirOpenCheckIns(organizationId: string, userId: string | null): Promise<{ id: string; status: string; ground?: { label?: string | null; simplerWords?: boolean | null } | null }[]> {
    if (!userId) return [];
    return Promise.resolve((this.prisma as any).checkIn?.findMany?.({
      where: { participant: { userId, ground: { ...await this.theCheckInsReadHere(organizationId), status: { notIn: ['RESOLVED', 'CLOSED', 'STALLED', 'PAUSED'] } } }, status: { in: ['NOT_STARTED', 'IN_PROGRESS'] }, isSetup: false, OR: [{ availableFrom: null }, { availableFrom: { lte: new Date() } }] },
      select: { id: true, status: true, ground: { select: { label: true, simplerWords: true } } }, orderBy: { createdAt: 'desc' },
    })).then((rows: any) => rows ?? [], () => []);
  }

  /**
   * A YES ANSWERS THE LAST THING OFFERED (20-day run, D-046). Achieng's report ended "I can set up check-ins to ask the people who can close these
   * gaps ... say yes", and that offer kept waiting while she asked for a one-paragraph update and was answered. Her "Yes, write it." then went to the
   * offer from two replies before, and she was shown check-ins to open. Once Groundwork answers a question, the answer is the last thing it
   * said, so every say-back still waiting for a yes is let go, as a set-up already is when the message is something else (theSetUpLetsGo). A question
   * somebody asked them about their own request, and the app's own set-up conversation, are not say-backs and keep waiting, as they always did.
   */
  private async whatWaitedIsNoLongerTheLastThingOffered(organizationId: string, who: string, keep: string | null = null): Promise<void> {
    /* A decision she asked to make waits through one side question, as a set-up does (aDecisionWaitsThroughOneSideQuestion, D-13-06). */
    await Promise.resolve().then(() => this.prisma.assistantProposal.updateMany({
      where: { organizationId, personExternalId: who, state: 'PARKED', kind: { notIn: [...notASayBack(), ...waitsWhileParked()] }, ...waitingHere(), ...(keep ? { NOT: { id: keep } } : {}) },
      data: { state: 'DROPPED', resolvedAt: new Date() },
    })).catch(() => undefined);
  }

  /**
   * A DECISION WAITS THROUGH A SIDE QUESTION (20-day run, day 13, D-13-06). Clare was asked "You are approving Daniel's leave ... Is that right?",
   * asked who else was off that week, and her "OK, yes that's right, go ahead and approve it." found nothing waiting: the answer had let the
   * decision go. The decision she asked to make is hers, not an offer, so it waits through one side question and is said again last, so her
   * yes is read against it. A second message about something else lets it go, so a decision never waits on for days (D-14-05).
   * `parked` is the decision when it is already in hand; otherwise the newest thing waiting is read. Returns the id kept and what to say last.
   */
  private async aDecisionWaitsThroughOneSideQuestion(organizationId: string, who: string, parked: any = null): Promise<{ kept: string; say: string } | null> {
    const newest: any = parked ?? await Promise.resolve().then(() => this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED', ...waitingHere() }, orderBy: { createdAt: 'desc' } })).catch(() => null);
    if (newest?.kind !== 'request_decision' || !newest.summary || newest.payload?.waitedOnce) return null;
    const kept = await Promise.resolve().then(() => this.prisma.assistantProposal.update({ where: { id: newest.id }, data: { state: 'PARKED', resolvedAt: null, payload: { ...(newest.payload ?? {}), waitedOnce: true } as never } })).then(() => true).catch(() => false);
    return kept ? { kept: newest.id, say: `I have not done it yet. ${newest.summary}` } : null;
  }

  /** The answer to a side question, with the decision it set aside said again last, once (D-13-06). Only when nothing newer was offered in the answer. */
  private async withADecisionStillWaiting(organizationId: string, who: string, parked: any, reply: Reply): Promise<Reply> {
    if (parked?.kind !== 'request_decision' || reply.blocks.some((b: any) => b.type === 'proposal')) return reply;
    const newer = await Promise.resolve().then(() => this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED', ...waitingHere() }, orderBy: { createdAt: 'desc' }, select: { id: true } })).catch(() => null);
    if (newer && newer.id !== parked.id) return reply;
    const still = await this.aDecisionWaitsThroughOneSideQuestion(organizationId, who, parked);
    return still ? { ...reply, blocks: [...reply.blocks, text(still.say)] } : reply;
  }

  /** Whether the newest step waiting on this person (any say-back) is what the message answers, read beside what it last said. */
  private async itAnswersWhatWaits(organizationId: string, who: string, message: string): Promise<boolean> {
    const parked: any = await Promise.resolve().then(() => this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED', ...waitingHere() }, orderBy: { createdAt: 'desc' }, select: { summary: true } })).catch(() => null);
    return !!parked?.summary && this.itAnswersTheQuestion(message, parked.summary);
  }

  /** Whether a suite's set-up is waiting on this person and the message is about it, read beside what it last said. */
  private async itAnswersTheSuiteSetUp(organizationId: string, who: string, message: string): Promise<boolean> {
    const parked: any = await this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED', kind: { in: [SUITE_SETUP_KIND, SUITE_SETUP_CONFIRM_KIND] } }, orderBy: { createdAt: 'desc' }, select: { summary: true } }).catch(() => null);
    return !!parked && this.itAnswersTheQuestion(message, parked.summary ?? null);
  }

  /** Whether a message answers the question Ask is waiting on, read by the model beside that question (who-a-message-is-for.ts). With no model, it does. */
  private async itAnswersTheQuestion(message: string, question: string | null): Promise<boolean> {
    return (await whatTheyDoWithTheStep(this.engine as any, this.prompts as any, { message, waiting: question }).catch(() => 'answers' as const)) !== 'something_else';
  }

  /** Whether a message answers the question a check-in just asked, by the same reading. With no model it is not known to, and goes where it was read. */
  async itAnswersWhatACheckInAsked(message: string, question: string): Promise<boolean> {
    return (await whatTheyDoWithTheStep(this.engine as any, this.prompts as any, { message, waiting: question }, 'something_else').catch(() => 'something_else' as const)) !== 'something_else';
  }

  /**
   * ASK ON WHATSAPP AND BY EMAIL TAKE ONE ROAD (Halden quarter test, round 2, change B). Both run the same `respond`, inside the door that
   * says which channel it is (the answer from the record is written for it), and a shrug is never sent to a screen (round 1, I-01). The
   * line said while a slow answer is on its way is the WhatsApp door's, for every answer it sends (the-holding-line.ts).
   */
  async respondOnWhatsApp(organizationId: string, personId: string, message: string, reading?: TheReading | null): Promise<Reply> {
    return forSomeoneWithNoScreen(this.engine as any, this.prompts as any, await onWhatsApp(() => this.respond(organizationId, personId, message, undefined, false, reading)), message, await askNameOf(this.prisma as any, organizationId), () => onWhatsApp(() => this.whatWasSaidJustBefore(organizationId, personId)));
  }

  /** Ask by email: the same road, with the mail they replied to as what the question is about. */
  async respondByEmail(organizationId: string, personId: string, message: string, thread?: string | null, reading?: TheReading | null, answers?: string | null): Promise<Reply> {
    return forSomeoneWithNoScreen(this.engine as any, this.prompts as any, await byEmail(() => this.respond(organizationId, personId, message, undefined, false, reading), thread, answers), message, await askNameOf(this.prisma as any, organizationId), () => byEmail(() => this.whatWasSaidJustBefore(organizationId, personId)));
  }

  /**
   * EVERY ASK TURN IS KEPT, ON EVERY CHANNEL, WITH THE TIME IT WAS ASKED (Halden round 3, group 5). Q1 kept no turn and email Ask kept none: each
   * early answer in respondInner returned before the one line that kept it. It is kept here, once, around every answer, except the setup
   * conversation's own turns, which decision 50 keeps out of this person's private history.
   */
  /* `keptSince`: when a kept question was first asked, so it keeps its place in their conversation when the sweep answers it. */
  async respond(organizationId: string, personId: string, message: string, groundId?: string, openedFromSetup = false, reading?: TheReading | null, keptSince?: Date): Promise<Reply> {
    /* Answered on its own door: in the app's Ask, what it says back waits there and nothing waiting on WhatsApp or by email is read (B3). In the
       organisation's own day on every door, so a WhatsApp or an emailed question, which no signed-in request carries, dates the record as the
       board does (D-12-R4-01). */
    return inTheOrganisationsOwnDay(this.prisma as any, organizationId, () => askedInTheApp(() => this.respondOnItsDoor(organizationId, personId, message, groundId, openedFromSetup, reading, keptSince)));
  }

  private async respondOnItsDoor(organizationId: string, personId: string, message: string, groundId?: string, openedFromSetup = false, reading?: TheReading | null, keptSince?: Date): Promise<Reply> {
    const askedAt = keptSince ?? new Date();
    /* Decision 35: a bank or card number typed here is hidden before it is kept or read by a model. See documents/bank-details-are-never-kept. */
    message = withoutBankDetails(message);
    /* No sentence that ranks a person against others is said in an answer (reports/no-comparison-between-people.ts). */
    /* A failure on our side says nothing now: the question is kept, and answered by the sweep (NotReachedNow, channels month, run 8). */
    let reply = withoutComparisonsAnywhere(await withTheReadingOf(message, reading ?? null, () => this.respondInner(organizationId, personId, message, groundId, openedFromSetup))
      .catch((err) => { if (err instanceof NotReachedNow) { this.logger.warn(`Ask kept a question to answer later: ${err.message}.`); return notReachedNow(A_QUESTION_LEFT_WITHOUT_A_REPLY(theChannel())); } throw err; }));
    reply = withoutComparisonsAnywhere(await this.whyNotSaidToThem(organizationId, personId, message, reply));
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } }).catch(() => null);
    const who = me?.externalId && !isAGuestsKey(me.externalId) ? me.externalId : null;
    reply = await this.withASayBackStillWaiting(organizationId, who, reply).catch(() => reply);
    if (reply.lane === 'what_can_you_do') reply = await this.withTheSuitesOffered(organizationId, await this.theirSignInFor(organizationId, personId), who, reply).catch(() => reply);
    if (!SETUP_LANES.has(reply.lane)) {
      if (who) await this.remember(organizationId, who, message, reply, askedAt, !!keptSince).catch(() => undefined);
    }
    return reply;
  }

  /**
   * NEWS FROM SOMEBODY IN NO RUNNING CHECK-IN, WITH NOBODY TO PASS IT TO (channels month, run 12, R12-5). A set-up waiting on them is read through
   * the one reader (aSayBackWaitingFor): what they said is kept with it, and the model writes what they read. That the set-up still waits for
   * their yes is said after it by withASayBackStillWaiting, as in any reply.
   */
  private async newsWithNoCheckInRunning(organizationId: string, who: string | null, message: string): Promise<string> {
    const waiting = who ? await aSayBackWaitingFor(this.prisma, organizationId, who).catch(() => null) : null;
    if (waiting?.setUp) await keptWithTheSetUp(this.prisma, waiting.id, message);
    return whatTheyAreToldOfNewsWithNoCheckInRunning(this.engine, message, waiting?.setUp ?? null);
  }

  /**
   * A SET-UP OR A MESSAGE SAID BACK AND STILL WAITING FOR THEIR YES IS SAID AGAIN, ONCE, IN THEIR NEXT REPLY ABOUT SOMETHING ELSE (channels month,
   * run 9, R9-15; the message since run 11, R11-5, through aSayBackWaitingFor).
   * Nafula's say-back waited ten days and nothing said so until she asked. Read from the one draft (aSetUpSetAside); not said again once it
   * has been said, nor in a reply that is the set-up itself (a check-in's or a suite's, which waits while it is parked, D-131),
   * nor in the role interview's own replies, which always say what it asks now (D-16-R6-02). An answer from the record was given the same line (theRecordFor,
   * "WHAT WAITS FOR YOUR ANSWER") and says it in its own words, so it is said once: Mercy's answer asked "Shall I open it now?" and the line
   * then asked again (20-day run, D-089).
   */
  private async withASayBackStillWaiting(organizationId: string, who: string | null, reply: Reply): Promise<Reply> {
    if (!who || reply.notReached || ['start_a_check_in', 'set_up_a_suite', 'role_interview', 'a_message_carried', 'answer_from_documents', REPORT_ON_REQUEST_KIND].includes(reply.lane) || reply.blocks.some((b) => b.type === 'proposal')) return reply;
    const waiting = await aSayBackWaitingFor(this.prisma, organizationId, who);
    if (!waiting) return reply;
    /* A reply that already says what waits never says it twice (D-13-R2-01: a confirmation was repeated). */
    if (waiting.said && reply.blocks.some((b: any) => String(b?.body ?? '').includes(waiting.said!))) return reply;
    const line = waiting.line;
    /* Once, ever: it was "not among their last ten replies", so Janet's outline came back on an unrelated answer a day later (D-16-R30-01). */
    const said: any[] = (await Promise.resolve(ownAskTurns(this.prisma as any, organizationId, who, { select: { id: true }, take: 1, role: 'assistant', saying: line })).catch(() => [])) ?? [];
    if (said.length) return reply;
    return { ...reply, blocks: [...reply.blocks, text(line)] };
  }

  /**
   * THE SUITES, OFFERED ONCE AT THE START (Hafsah, 19 December 2026; the-suites-offered-at-the-start.ts). An admin of an organisation whose
   * suites nobody has touched is told once which are off and what each would do, and offered to have them switched on. Only where they asked what
   * it can do, or have just finished a step of setting up (withTheNextStep): it rode on whatever they said first, so "one name. no essay" was
   * answered with a list of eleven tools (31 December 2026). Never beside something else that waits for their answer, so a yes is never read
   * against the wrong offer.
   */
  private async withTheSuitesOffered(organizationId: string, userId: string | null, who: string | null, reply: Reply): Promise<Reply> {
    if (!who || reply.notReached || reply.blocks.some((b) => b.type === 'proposal')) return reply;
    const waiting = await Promise.resolve().then(() => this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED' }, select: { id: true } })).catch(() => ({ id: 'unknown' }));
    if (waiting || !userId) return reply;
    /* What they typed as they set up their first check-in here, kept with the offer, so a policy pasted there is read when a suite is set up. */
    const setUp: any = await Promise.resolve().then(() => (this.prisma as any).leadSetupWords?.findFirst?.({ where: { authorUserId: userId, ground: { organizationId } }, orderBy: { createdAt: 'asc' }, select: { text: true } })).catch(() => null);
    const says = await theSuitesOfferedAtTheStart(this.prisma as any, this.extractOrNothing(), { organizationId, userId, who, words: withoutBankDetails(String(setUp?.text ?? '')) });
    return says ? { ...reply, blocks: [...reply.blocks, text(says)] } : reply;
  }

  /**
   * THE REPLY THAT CONFIRMS A FINISHED SET-UP STEP, WITH THE NEXT STEP AS ITS LAST SENTENCE (the-next-step-offered.ts decides which). Not beside
   * something that waits for their answer. Where the suites have not been offered yet, that offer is their next step.
   */
  private async withTheNextStep(organizationId: string, who: string, userId: string, reply: Reply): Promise<Reply> {
    if (reply.blocks.some((b) => b.type === 'proposal')) return reply;
    try {
      const reader = { userId, organizationId };
      if (await this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED' }, select: { id: true } })) return reply;
      if (!['set_up_a_suite', 'switch_a_suite', 'start_a_check_in'].includes(reply.lane) && (await theyAreOfferedTheSuites(this.prisma as any, { organizationId, userId, who }))) return this.withTheSuitesOffered(organizationId, userId, who, reply);
      const [isAdmin, people, duties, rows, may, runs] = await Promise.all([
        this.isAnAdminHere(organizationId, userId),
        this.prisma.organizationMembership.count({ where: { organizationId, role: { not: 'GUEST' }, user: { isActive: true, deletedAt: null } } }),
        this.suites?.duties(reader).catch(() => null) ?? null,
        this.prisma.organizationSuite.findMany({ where: { organizationId, isOn: true }, select: { suite: true } }),
        this.grounds.mayOpenHere(organizationId, userId),
        this.prisma.ground.findFirst({ where: { organizationId, initiatorId: userId, status: { notIn: [...A_GROUND_IS_OVER] } }, select: { id: true } }),
      ]);
      const offered = ((await ownAskTurns(this.prisma as any, organizationId, who, { select: { content: true, createdAt: true }, take: 12, role: 'assistant', saying: NEXT_YOU_CAN })) as any[])
        .filter((t) => new Date(t.createdAt).getTime() >= Date.now() - ONE_CONVERSATION_MS).map((t) => String(t.content));
      const theirs = await Promise.all(SET_UP_SUITES.filter((k) => !rows.some((x) => x.suite === k)).map(async (k) => ((await this.maySetUpHere(organizationId, userId, k)) ? k : null)));
      const headsWhoCannotOpenOne: string[] = [];
      for (const t of isAdmin ? duties?.teams ?? [] : []) {
        if (t.head && !headsWhoCannotOpenOne.includes(t.head.name) && !(await this.grounds.mayOpenHere(organizationId, t.head.id)).may) headsWhoCannotOpenOne.push(t.head.name);
      }
      const says = theNextStep({ isAdmin, people, duties, headsWhoCannotOpenOne, suitesOff: theirs.filter((k): k is SetUpSuite => !!k), mayOpenACheckIn: may.may, runsACheckIn: !!runs }, offered);
      return says ? { ...reply, blocks: [...reply.blocks, text(says)] } : reply;
    } catch (err: any) {
      this.logger.warn(`The next step could not be read, so the reply says none: ${err?.message ?? err}`);
      return reply;
    }
  }

  /** The model's extract, or nothing when this engine has none. */
  private extractOrNothing() {
    return typeof (this.engine as any)?.extract === 'function' ? (...a: any[]) => (this.engine as any).extract(...a) : undefined;
  }

  private async respondInner(organizationId: string, personId: string, message: string, groundId?: string, openedFromSetup = false, /** When the message this is one part of was taken up; null for a message of its own. */ oneOfSeveral: Date | null = null): Promise<Reply> {
    const me = await this.prisma.person.findFirst({
      where: { id: personId, organizationId },
      select: { externalId: true, linkedUserId: true, email: true },
    });
    /* A guest's key is nobody's history, whichever entry carries it. See a-guests-questions-are-kept-apart. */
    const who = me?.externalId && !isAGuestsKey(me.externalId) ? me.externalId : null;
    /* The signed-in USER, not the Person row - `contextChat`/`applyContextProposal` check this
       against `ground.initiatorId` and against org-admin membership, neither of which a Person id
       can answer. Ask Groundwork always links the two (see ask.service.ts whoIsAsking). */
    /* Linked, or matched to their sign-in by address (decision 82, item 6): a roster entry that was
       never linked is still this person for leave, hours and spending. */
    const userId = await theirSignIn(this.prisma, organizationId, me).catch(() => me?.linkedUserId ?? null);

    /* A correction is checked against what they wrote, never shrugged at (a-correction-said-in-ask.ts, 26 October). */
    const theirTurns = async () => ((await Promise.resolve((this.prisma as any).conversationTurn?.findMany?.({
      /* This organisation's only: one sign-in in two organisations read Zawadi's Tumaini update against her Kijani check-in (R9-23). And on
         WhatsApp never a check-in its lead keeps in the app, by the rule every other read asks (decision 82, item 7). */
      where: { role: 'PERSON', checkIn: { participant: { userId, ground: await this.theCheckInsReadHere(organizationId) } } },
      orderBy: { createdAt: 'desc' }, take: 200,
      select: { content: true, createdAt: true, checkInId: true, checkIn: { select: { participantId: true, ground: { select: { label: true } } } } },
    })).catch(() => [])) ?? []).map((t: any) => ({ text: String(t.content ?? ''), at: new Date(t.createdAt), label: t.checkIn?.ground?.label ?? null, checkInId: t.checkInId, participantId: t.checkIn?.participantId }));
    /* THE ROLE INTERVIEW HEARS THEM FIRST (D-16-R6-01, D-16-R6-02): while it is open, what they say is for it before any lane reads it. */
    const [interview] = (who && !oneOfSeveral ? await Promise.resolve().then(() => this.prisma.assistantProposal.findMany({ where: { organizationId, personExternalId: who, state: 'PARKED', kind: ROLE_INTERVIEW_KIND }, orderBy: { createdAt: 'desc' }, take: 1 })).catch(() => []) : []) ?? [];
    const heard = interview?.kind === ROLE_INTERVIEW_KIND ? await this.theInterviewHears(organizationId, who!, interview, message) : null;
    if (heard) return heard;
    if (A_FINISH_WORD.test(message)) return this.theyAreFinished(organizationId, personId, who, userId ?? null, groundId, openedFromSetup);
    /* THE YEAR-END DRAFT: "Add March", "Shorten this", "This is wrong: ...", "This is ready". Asked before corrections, because a principal's "this is wrong" about her draft is a change to it; for everybody else, and where there is no draft, it says nothing and the message goes on as before. */
    if (userId && this.yearEnd && YearEndService.isAboutTheDraft(message)) {
      const said = await this.yearEnd.handle({ organizationId, userId, message, channel: 'chat' }).catch(() => null);
      if (said) return rules('year_end_draft', text(said));
    }
    /* HER SETUP, BY TALKING: "slow down", yes to writing to her team, and names with contacts. Only for a senior person an admin added, and the people she lets act for her; for everybody else it says nothing. */
    if (userId && this.executive && mightBeHerWords(message)) {
      const said = await this.executive.hearHer({ organizationId, userId, message }).catch(() => null);
      if (said) return rules('her_setup', text(said));
    }
    /*
     * THE ONE READING (who-a-message-is-for.ts): the door's, or made here for the web, never a second. A question goes straight to Ask's one road,
     * answered from the whole record on every channel (Halden round 3, group 5): no lane answers it from a narrow lookup first. A question about
     * one of the things Ask does itself (leave days left, who is away, a to-do list) names it in `means.guide` and is answered by that thing below.
     * Without a model the reading is unclear, and the rules below place the message as before.
     */
    /* Read for somebody with no sign-in too (channels week 1, run 5: Juma's update was read at the door as news, and Ask, given no reading, still
       asked "What would you like me to do with this?"). Every lane below that writes still needs their sign-in. */
    /*
     * THE PICK AFTER "WHICH CHECK-IN DO YOU MEAN?" IS THE ANSWER TO IT (D-172). Aisha picked "App release" for her more time, the reading took
     * the name as a question about that check-in, and her request was lost. When that question is the last thing waiting and what she says
     * names one of those offered, it answers it before anything reads it as something new. Read as a list, so the one row the parked
     * answers below read is not read twice.
     */
    const [askedWhich] = (who && !oneOfSeveral ? await Promise.resolve().then(() => this.prisma.assistantProposal.findMany({ where: { organizationId, personExternalId: who, state: 'PARKED', ...waitingHere() }, orderBy: { createdAt: 'desc' }, take: 1 })).catch(() => []) : []) ?? [];
    if ((askedWhich as any)?.kind === 'which_context_check_in' && (((askedWhich as any).payload as any)?.candidates ?? []).some((c: any) => c.groundId === message.trim() || message.toLowerCase().includes(String(c.label).toLowerCase()))) {
      return this.resolveParkedWhichCheckIn(organizationId, who!, askedWhich, message, personId, { groundId, userId });
    }
    /*
     * A YES TO A MESSAGE WAITING TO BE PASSED ON, WITH OR WITHOUT SOMETHING ELSE BESIDE IT (D-211, D-212, D-178). Read by the one reader of every say-back:
     * the yes sends it, and the rest is answered by its own road after, as anything said beside an answer is (withWhatElseTheySaid).
     */
    const toThemAll = userId && !oneOfSeveral ? await this.theReplyToWhatWasOfferedTogether(organizationId, userId, message).catch(() => null) : null;
    if (toThemAll) return toThemAll;
    const waitingToGo = userId && this.executive && !oneOfSeveral ? await theCarriesWaiting(this.prisma, organizationId, userId).catch(() => []) : [];
    const toTheCarry = waitingToGo.length ? await whatTheyDoWithTheSayBack(this.engine as any, this.prompts as any, { message, sayBack: whatWaitsBesideTheMailTheyRepliedTo(whatTheyWereAsked(waitingToGo)) }) : null;
    if (userId && toTheCarry?.does === 'yes' && this.executive) {
      const sent = await this.executive.aCarry({ organizationId, userId, message: toTheCarry.answer ?? message }).catch(() => null);
      const said = sent ? rules('a_message_carried', text(sent)) : null;
      if (said) return toTheCarry.besides ? this.withWhatElseTheySaid(organizationId, personId, toTheCarry.besides, said, groundId, message) : said;
    }
    const reading = !openedFromSetup ? await this.theReadingOf(organizationId, personId, message) : null;
    const understood = reading && reading.is !== 'unclear' ? reading.means ?? null : null;
    if (reading?.reminder && !understood?.asks) {
      const said = await this.aReminderAskedFor(organizationId, { personId }, message);
      if (said) return rules('add_a_to_do', text(said));
    }
    /* "STOP EMAILING ME" said while a check-in was being set up stopped the set-up and left the emails on (31 December 2026). */
    if (who && !understood?.asks && aboutTheirEmails(reading)) {
      const done = await this.doItForYou(organizationId, personId, who, userId, understood!.guide!, message);
      if (done) return done;
    }
    /* The whole message is read once for what it changes in the work, and only what it leaves goes on to be answered on its own road. */
    const closedToThem = !!understood?.guide && !!personId
      && (await this.theGuideForTheReading(organizationId, personId).catch(() => null))?.things.find((t) => t.key === understood.guide)?.theyMay === false;
    const lastSaid: any = who && reading && reading.is !== 'question' && !oneOfSeveral ? (await Promise.resolve().then(() => ownAskTurns(this.prisma as any, organizationId, who, { select: { lane: true, content: true }, take: 1, role: 'assistant' })).catch(() => []))?.[0] ?? null : null;
    const changed = userId && reading && !oneOfSeveral && this.executive && itMayChangeTheWork(reading, closedToThem || itAskedThemSomething(lastSaid)) ? await this.executive.whatItChanges({ organizationId, userId, message, parts: understood?.asks }) : null;
    if (changed && !changed.left.length) return rules('a_message_carried', text(changed.said));
    if (changed) {
      const rest = await besideWhatIsAlreadySaid(changed.said, () => this.eachAskAnswered(organizationId, personId, message, changed.left, groundId, openedFromSetup, changed.asksTheRecord));
      return changed.said ? { ...rest, lane: 'a_message_carried', blocks: [...rest.blocks, text(changed.said)] } : rest;
    }
    if (understood?.asks && !oneOfSeveral) return this.eachAskAnswered(organizationId, personId, message, understood.asks, groundId, openedFromSetup);
    if (userId && reading?.is === 'question' && !understood?.guide && understood?.kind !== 'help') {
      /* The answer is now the last thing Groundwork said, so a yes after it is never taken by an offer made before it (D-046). Not for one ask of several, which answers alongside a request (R9-27). */
      const decision = who && !oneOfSeveral ? await this.aDecisionWaitsThroughOneSideQuestion(organizationId, who) : null;
      if (who && !oneOfSeveral) await this.whatWaitedIsNoLongerTheLastThingOffered(organizationId, who, decision?.kept ?? null);
      const answered = await this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, groundId ?? null, message);
      /* A suite being set up waits through a question about it, and the answer ends with what it waits on, so that is still the last thing asked (D-127).
         A question about something else ("who can read the documents on the Desk?") is answered alone; the set-up still waits for when she comes back to it (D-06-R1-04). */
      const back = !who || oneOfSeveral ? ''
        : decision?.say ?? ((await this.itAnswersTheSuiteSetUp(organizationId, who, message)) ? (await this.backToTheSetUp(organizationId, who)).trim() : '');
      return back ? { ...answered, blocks: [...answered.blocks, text(back)] } : answered;
    }
    /* A report or a document asked for is a report on request on every channel: the one they have open hears it, or one starts. */
    if (userId && reading?.is === 'document' && this.reportsOnRequest) {
      const channel = askedOnWhatsApp() ? 'whatsapp' : 'chat';
      const step = await this.reportsOnRequest.start({ organizationId, userId, message, channel, about: understood?.about ?? null }).catch(() => null);
      if (step) return aReportStep(step);
    }
    /* A message for a named person, from anybody: said back with what the record holds, and carried the same day only on their yes (a-message-is-carried.ts; Halden round 3, group 12). */
    /* Not when the model placed it on something Ask does itself: "can I ask Kevin for more time on my check-in" is asked on the check-in (D-172). */
    if (userId && reading?.is === 'carry' && !understood?.guide && this.executive) {
      /*
       * WHAT IT SAYS ABOUT HOW THE WORK STANDS IS CHECKED FIRST, AND THEN IT CAN BE PASSED ON (retest 23, D-12-R23-02). Grace's "Lilian, sorry,
       * I need to pull back what I said ... drop the burnt board and the 11,200" opened with her lead's name, was read as a message to carry, and
       * was emailed to Lilian while the record and her promise stayed as they were. A take-back, a correction or news about the work goes
       * through the one check, whoever it is addressed to; the offer to pass it on follows the check's reply.
       */
      const checked = understood?.kind === 'correction' || understood?.kind === 'update' ? await this.aCorrectionChecked(organizationId, userId, message).catch(() => null) : null;
      const answered = checked && (checked.written.length || ['needs_proof', 'contradicted', 'already_held'].includes(checked.verdict)) ? checked.reply : null;
      const said = await this.executive.aCarry({ organizationId, userId, message, oneOfSeveral: !!oneOfSeveral }).catch(() => null);
      if (answered) return { ...rules('a_correction', text(answered)), blocks: [text(answered), ...(said ? [text(said)] : [])] };
      /* What else they asked beside a message that went at once is answered by its own road (D-243M). */
      const rest = said ? await theRestOfWhatWentAtOnce(this.prisma, organizationId, userId).catch(() => null) : null;
      if (said) return rest ? this.withWhatElseTheySaid(organizationId, personId, rest, rules('a_message_carried', text(said)), groundId, message) : rules('a_message_carried', text(said));
    }
    /* Thanks is answered as a colleague would, and is not a question: no menu, no "I cannot answer that one yet" (run 9). The model reads it, no word list. */
    if (userId && understood?.kind === 'thanks') return rules('thanks', text(YOURE_WELCOME));
    /* A hello from a senior person an admin set up is met by an assistant that knows her office (Batch D, D6); for anybody else it says nothing and the hello goes on as before.
       "What is this about?" from her is answered the same way, from her record: who added her and what she can really get (20-day run day 01, D-026). */
    if (userId && (understood?.kind === 'greeting' || understood?.kind === 'help') && this.executive) {
      const welcome = await this.executive.welcomeHer({ organizationId, userId }).catch(() => null);
      if (welcome) return rules('her_setup', text(welcome));
    }
    /* "That's right, finish." with nothing open is a finish like "finish": the model reads it, and it is answered the same plain way (run 10: six "I cannot answer that one yet"). */
    if (userId && understood?.kind === 'finished') return this.theyAreFinished(organizationId, personId, who, userId ?? null, groundId, openedFromSetup);
    /* "Follow up with the people who haven't responded": who still owes an answer is said back, and only her yes sends (follow-up-with-whoever-has-not-answered.ts). */
    if (userId && understood?.kind === 'follow_up') {
      const owing = await whoStillOwesAnAnswer(this.prisma, organizationId, userId);
      const said = theFollowUpSaidBack(owing);
      if (!owing.length || !who) return rules('follow_up_the_team', text(said));
      const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: FOLLOW_UP_KIND, summary: said, payload: { people: owing } as any } });
      return rules('follow_up_the_team', text(said), { type: 'proposal', proposalId: proposal.id, summary: said });
    }
    /* A correction, in any words, is checked like a claim against their own record (a-correction-is-checked-like-a-claim.ts). */
    /* "It's 18 days, not 21" said to a say-back is the reply to it, read there as a change, never checked as a claim about the record: a suite's
       set-up (D-127), and every other say-back waiting, such as hours ("No, it was 1 hour 15 minutes, not 1 hour.", D-15-R4-01). */
    const aCorrection = understood?.kind === 'correction' || understood?.guide === 'a_correction' || isACorrection(message);
    const toTheSetUp = aCorrection && !!who && await this.itAnswersWhatWaits(organizationId, who, message);
    /* A lead's correction about a goal she runs ("the Volta Cement files are the reason Nana Ama has more, keep it on her target") is the goal
       reader's, as it is in Ask's own lane below: never probed as a claim about the record (D-351M: Kwabena was asked twice for proof of
       the 18 he had set two minutes before). */
    /* Read first beside the targets she has just kept, as the doors do, so "keep it on her target" minutes after the yes is a reason for that
       target, said back and kept by putTheChangeOnTheGoal with onlyTheReason, never a claim she is asked to prove (D-351M, D-340M). */
    const aGoalChanged = userId && who && !toTheSetUp && aCorrection
      ? (await this.aboutTheTargetsJustKept(organizationId, personId, message, undefined, false).catch(() => null)) ?? await this.theGoalChangeSaidBackFirst(organizationId, who, userId, groundId ?? null, message)
      : null;
    if (aGoalChanged) return aGoalChanged;
    if (userId && !toTheSetUp && (understood?.kind === 'correction' || understood?.guide === 'a_correction' || (!understood && isACorrection(message)))) {
      /* Their own hours given twice are taken back on their word, since the record shows both, never checked as a claim (D-15-06). */
      const takenBack = await this.theSameHoursTakenBack(organizationId, userId, message).catch(() => null);
      /* Hours they gave, corrected ("one hour fifteen, not one forty-five"), are the time sheets' to change, said back first, never checked as a
         claim by the reader of check-ins, which holds no hours (retest 26, D-15-R25-01: Nia was told "I do not have any Ashanti time for today"). */
      const corrected = takenBack || !who ? null : await this.theHoursTheyCorrect(organizationId, who, userId, message).catch(() => null);
      if (corrected) return corrected;
      if (takenBack) return rules('log_hours', text(takenBack));
      const checked = await this.aCorrectionChecked(organizationId, userId, message);
      /* The reply is written from what was written, and says nothing changed where nothing was (the-reply-to-a-correction.ts). */
      if (checked) return rules('a_correction', text(checked.reply));
      /* Not checked is our failure, never "tell me what is true now" to somebody who has just said it (R14-12): it is kept and answered later. */
      throw new NotReachedNow('The check of a correction');
    }
    if (userId && !toTheSetUp && isACorrection(message)) {
      const theirs = await theirTurns();
      const found = whatTheyMean(message, theirs);
      const quoted = /["“]([^"”]{6,})["”]/.exec(message)?.[1]?.trim() ?? null;
      if (!found && quoted) {
        /* Words of theirs Groundwork quoted that nothing they wrote holds: off the record, so it is never said again. */
        const where = { participant: { userId, ground: { organizationId } }, text: { contains: quoted.slice(0, 120), mode: 'insensitive' }, disputedAt: null };
        const off: any[] = (await Promise.resolve((this.prisma as any).recordEntry.findMany?.({ where, select: { participant: { select: { groundId: true } } } })).catch(() => [])) ?? [];
        await (this.prisma as any).recordEntry.updateMany({ where, data: { disputedAt: new Date() } }).catch(() => undefined);
        /* Taken off the record, which every writer that read it hears (fix round 30, DA). */
        for (const g of new Set(off.map((l) => l?.participant?.groundId).filter(Boolean))) void theRecordChanged(String(g));
      }
      return rules('a_correction', text(theCorrectionAnswered(found, !found && !!quoted)));
    }
    /*
     * NEWS FROM SOMEBODY IN NO CHECK-IN THAT IS RUNNING GOES TO WHO THEY REPORT TO, whatever else could take it (channels month, run 9, R9-13).
     * Halima's billing update ended "I'll send you the aged debtors list by Wednesday", and a lane that offers to write a promise down took the
     * whole message: the update reached nobody. It was passed on only when no lane answered. Now the model's reading of it as news decides, once:
     * it is passed on, with any promise in it written down as said. One of several asks is marked, and passed on with the rest (eachAskAnswered).
     */
    /* Marked only where there is somebody to pass it to: Amani, the only admin, has nobody above him, and his "Faith's waiver is settled" was
       marked, never passed, and left out of his reply (channels month, run 9, R9-27). It is answered as a message of its own would be. */
    /*
     * A CHECK-IN THEY RUN IS A RUNNING CHECK-IN (channels month, run 11, R11-25). Amani's "Faith's waiver is settled so no need to keep asking
     * about it" was read as an update from somebody in no check-in, because only the sessions he answers were read, and he answers none: he
     * runs the Monday check-in. He read "You have no check-in running yet, so nobody is being asked about this", which was untrue. Somebody
     * who runs one is not passed on; a lane below that takes it (a goal change, a set-up) does. What it settles in the check-in he runs is
     * closed at once on its item (aCorrectionChecked); other news no lane takes is answered by the model from the record (D-08-06).
     */
    const update = understood?.kind === 'update' && !(userId && ((await this.theirRunningCheckIns(organizationId, userId)) ?? []).length);
    /* Read for every update, not only from somebody in no running check-in: Jabari runs check-ins and answers Amani's, and his "every person in
       my team would give you a different answer about what matters most" was told "I have not added that to your check-in yet" (D-09-01, retest 2). */
    const theyRun = understood?.kind === 'update' && userId ? await this.theCheckInsTheyRun(organizationId, userId) : [];
    const inNoCheckIn = update && !theyRun.length;
    if (inNoCheckIn) {
      if (oneOfSeveral && (await whoAnUpdateGoesTo(this.prisma, organizationId, personId).catch(() => [])).length) return TO_BE_PASSED_ON;
      const passed = await this.offeredToWhoTheyReportTo(organizationId, personId, message).catch(() => null);
      if (passed) return passed;
    }
    /*
     * HOW THE WORK STANDS, IN ANY WORDS, GOES THROUGH THE ONE CHECK BEFORE ANY LANE (retest 22, D-02-R22-01, D-03-R22-02, D-02-R22-02). It was
     * checked only when every lane had shrugged, so each lane's words took it first: Achieng's "Naivas got the re-picked order" went to to-do
     * ticking and to the answer from the record, her reach stacker booking to spending, and Moses's "only two of the nine are done, I won't make
     * the end of the week, I'll bring the job cards" to the lane that keeps a promise said in passing, which kept the job cards and dropped the
     * rest. The model's reading says it is how the work stands; the check reads it against the record (promises and waits end through their
     * owners, and the line it is about says what is true now), whether or not the check-in is open. Its reply is said where it wrote something
     * or has something to say about the record; a promise said beside it is kept as said, as before. Anything else goes on to the lanes.
     */
    const checkedUpdate = understood?.kind === 'update' && userId && !inNoCheckIn ? await this.aCorrectionChecked(organizationId, userId, message) : null;
    if (checkedUpdate && (checkedUpdate.written.length || checkedUpdate.verdict === 'needs_proof' || checkedUpdate.verdict === 'contradicted' || checkedUpdate.verdict === 'already_held')) {
      /* A promise the check read as moved to another day is that promise, never one more beside it (retest 39, D-03-R39-01: the brackets kept twice). */
      const moved = checkedUpdate.promises.some((p) => p.nowIs === 'OPEN' && p.due);
      const promised = who && !moved ? await this.maybePropose(organizationId, who, message, groundId ?? null).catch(() => null) : null;
      return { ...rules('a_correction', text(checkedUpdate.reply)), blocks: [text(checkedUpdate.reply), ...(promised?.blocks ?? [])] };
    }
    /*
     * THE ORGANISATION'S ARRANGEMENT IS NEVER A CHECK-IN (20-day run day 01, D-021). "Make two teams: Studio and Sales. Put Zawadi and Imani in
     * Studio." went to the check-in set-up, which knows only check-ins, so Studio became one, and her correction and her next request were
     * taken by that draft. What the reading says is the arrangement (teams, reporting lines, the time zone, a senior person who does not sign
     * in) is answered here, before any lane: a check-in being set up is set aside, kept as it was, and nothing else waiting is touched.
     */
    if (who && userId && understood?.kind === 'arrangement') {
      const waiting: any = await Promise.resolve(this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED', ...waitingHere(), ...waitingBefore(oneOfSeveral) }, orderBy: { createdAt: 'desc' } })).catch(() => null);
      if (!waiting || waiting.kind === CHECK_IN_SETUP_KIND) {
        if (waiting) await this.prisma.assistantProposal.update({ where: { id: waiting.id }, data: { state: 'DROPPED', resolvedAt: new Date() } }).catch(() => undefined);
        const arranged = await this.theRoleMapSaid(organizationId, who, userId, message);
        if (arranged) return arranged;
      }
    }
    let reply = await this.answer(organizationId, personId, who, message, false, groundId, userId, openedFromSetup, understood, !!oneOfSeveral && reading?.is !== 'request', oneOfSeveral);
    /* Not a question, about something they wrote: their update, kept beside it, never "I cannot answer that one yet" (a-correction-said-in-ask.ts). */
    const shrugged = (reply as any)?.blocks?.[0]?.type === 'text' && /^I cannot answer that one yet\./.test((reply as any).blocks[0].body ?? '');
    /* A yes or "nothing is wrong" with nothing waiting for it is agreement, not words to file (round 2, C19, C27): it is met as a colleague would meet it. */
    if (shrugged && understood?.kind === 'agreement') reply = await this.anAgreementAnswered(organizationId, personId, who, userId ?? null, message);
    /* An update on WhatsApp is said where it goes below, with the one rule for every channel (channels week 1, run 5). */
    /* A question no lane could answer is read against the record and the files, never met with a menu (Ebele, 25 January 2027: "Who is responsible for the unresolved issues?" was taken as a person to look up, found nobody, and said it could not answer). */
    else if (shrugged && userId && isAQuestion(message)) reply = await this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, groundId ?? null, message);
    /* An update was checked against the record before any lane (checkedUpdate, above). */
    const waitingNamed = shrugged && userId ? aWaitingRequestNamed(message, await this.waitingForYouToDecide(organizationId, userId).catch(() => [])) : null;
    if (waitingNamed) reply = rules('decide_a_request', text(stillWaitingSaid(waitingNamed)));
    /* An update with nothing of theirs to set it beside is still not shrugged at: where it goes is said, on every channel (two-week check, Kevin;
       release test, Ask #27). Somebody in no check-in that is running had theirs passed on above, or, with nobody to pass it to, is told so,
       never sent to a check-in they do not have (Amani, the only admin, R9-27). */
    if (shrugged && understood?.kind === 'update' && reply.lane === 'unplaced') {
      /*
       * NEWS FROM A LEAD IS READ FOR WHAT SHE MEANS, NEVER FILED AS A NOTE BY RULE (B3; D-08-06, D-09-01, D-12-04). "Our new manager starts
       * Monday.", "Everyone has a different idea of our priorities." and "I am waiting on finance again" were each offered as a note everybody
       * in a check-in would read, or a picker of check-ins, because any news from somebody who runs one was turned into a note here. The model
       * answers it from the record instead, where it can offer the set-up or the help she needs; a note is kept when she asks for one.
       */
      reply = theyRun.length && userId
        ? await this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, groundId ?? null, message)
        : inNoCheckIn ? rules('an_update', text(await this.newsWithNoCheckInRunning(organizationId, who, message))) : anUpdateSaidInAsk(message, reading);
    }

    /*
     * NOTHING FROM THE CONTEXT LANE IS REMEMBERED HERE. The setup conversation has never kept its
     * own history server-side - the old context chat is stateless and the client held it - and
     * decision 50 keeps that: "the context lane's history is stored where the context chat stores
     * it today", which is nowhere, and never in this person's own private Ask Groundwork history.
     * `addContext` and its parked-proposal handling carry what little continuity they need in the
     * proposal's own payload instead. See docs/context-chat-inventory.md, item 2.
     */
    return reply;
  }

  /**
   * THE SIX STAGES, IN THE ORDER THE CONFIRMATION HAS TO HAPPEN.
   *
   * A parked proposal is resolved BEFORE anything else is considered, because the person is
   * answering a question we asked. Routing their "yes" as if it were a fresh question would lose it
   * and leave the proposal parked, which is the state that must never persist.
   */
  private async answer(
    organizationId: string,
    personId: string,
    who: string | null,
    message: string,
    /*
     * RE-ENTRY IS BOUNDED BY A FLAG, NOT BY A DATABASE WRITE HAVING SUCCEEDED.
     *
     * The drop path answers the person's actual message by calling this again, and the only thing
     * stopping that from looping was the proposal no longer being PARKED - true only if the update
     * landed. A failed write would have meant an infinite loop inside a request. Found by a test
     * whose fake returned the same parked row every time, which is what a database under a failed
     * write would do.
     */
    afterDrop = false,
    /** The check-in chosen under "About". Read only by `addContext`. See `respond`. */
    groundId?: string,
    /** The signed-in user behind `who`. Read only by `addContext`. See `respond`. */
    userId?: string | null,
    /**
     * DECISION 65. True only when `respond` was called with `openedFromSetup`, itself only set by
     * `ask.service.ts` once it has confirmed the sender may confirm setup on `groundId`. Skips the
     * keyword router entirely and goes straight to `addContext` - not just prioritised above the
     * other lanes below, replacing the routing decision outright, because the screen has already
     * said what this message is for and a message like "twelve weeks" or "" must not be read as
     * `unplaced` or anything else just because it does not happen to contain the word "context".
     */
    forceAddContext = false,
    /** What the model read the message as, where the rules placed nothing (ask-understands-with-the-model.ts). Only ever a lane that reads. */
    understood: TheMessageUnderstood | null = null,
    /**
     * One of several asks that its own reading says answers nothing waiting (not a request, which is where a reply is read). Nothing waiting is
     * looked at, so it can be answered while a request in the same message works on a set-up (eachAskAnswered, R9-29).
     */
    answersNothingWaiting = false,
    /** When the message this is one part of was taken up (waitingBefore). */
    oneOfSeveral: Date | null = null,
  ): Promise<Reply> {
    /*
     * A MESSAGE ONE WAITING STEP LETS GO IS OFFERED TO THE NEXT (channels month, runs 3 and 4). Every let-go answered the message "as itself",
     * skipping every other step waiting, so Wairimu's "Yes, please open it", let go by her open report, never reached her check-in set-up and
     * read "Good. Then nothing needs changing." Now each let-go offers it to the next step still waiting; a step that let it go is no longer
     * waiting, and a bound of a few passes per message keeps a write that failed from looping.
     */
    const passKey = `${organizationId}|${who}|${message}`;
    const passes = afterDrop ? (PASSES_OVER_A_MESSAGE.get(passKey) ?? 0) + 1 : 0;
    if (afterDrop) PASSES_OVER_A_MESSAGE.set(passKey, passes); else PASSES_OVER_A_MESSAGE.delete(passKey);
    if (PASSES_OVER_A_MESSAGE.size > 500) PASSES_OVER_A_MESSAGE.clear();
    if (who && passes <= 3 && !answersNothingWaiting) {
      let parked = await this.prisma.assistantProposal.findFirst({
        where: { organizationId, personExternalId: who, state: 'PARKED', NOT: { kind: ROLE_INTERVIEW_KIND }, ...waitingHere(), ...waitingBefore(oneOfSeveral) },
        orderBy: { createdAt: 'desc' },
      });
      /*
       * A SETUP CONVERSATION LEFT OPEN ON ONE CHECK-IN DOES NOT TAKE WHAT IS SAID ON ANOTHER (4 October 2026).
       * Found running the dumps: a lead left the setup chat open on one check-in, then pasted a whole
       * update from another check-in's page, and the paste was read as the answer to the first one and
       * written there. When the screen names a check-in and the waiting setup turn is about a
       * different one, the waiting turn is let go, and what was said is answered for the check-in named.
       * A long paste is never a yes, so a waiting yes on a different check-in is let go for one as well.
       */
      const pg = (parked?.payload as any)?.groundId as string | undefined;
      if (parked && groundId && pg && pg !== groundId
        && (parked.kind === 'context_turn' || (parked.kind === 'context' && looksLikeADump(message)))) {
        await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } }).catch(() => undefined);
        parked = null;
      }
      /*
       * THE APP'S SETUP CONVERSATION DOES NOT WAIT ON THE PHONE (pilots, 13 October 2026, problem 6). Njeri and Grace each used Add context in
       * the app; two days later their "Hi" on WhatsApp was read as the No to a line waiting there. A step said back in the app's Ask now carries
       * the app's door, which WhatsApp does not read (a-waiting-step-stays-on-its-door.ts). One with no door of its own (made on the app's page,
       * or before doors were kept) and left waiting more than an hour is let go here, and the message is answered as itself.
       */
      if (parked && askedOnWhatsApp() && !(parked.payload as any)?.door && THE_APPS_OWN_SETUP_KINDS.has(parked.kind) && Date.now() - new Date(parked.createdAt ?? 0).getTime() > 60 * 60 * 1000) {
        await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } }).catch(() => undefined);
        parked = null;
      }
      /* A mail that answers one check-in is never the answer to a step waiting on another; that step keeps waiting (D-346M: Kwabena's start
         of D2X2 Payroll filings, a reply on its own thread, was taken as his yes to keeping a reason on D2Z Onboarding files). */
      if (parked && theMailAnswersAnotherCheckIn(parked)) parked = null;
      if (parked) return this.resolveParked(organizationId, personId, who, parked, message, { groundId, userId, forceAddContext });
    }
    /*
     * AN OPEN DRAFT IS A WAITING STEP TOO, ASKED BEFORE ANY LANE (release test of 22 November 2026, #20). It was asked only of a message no lane
     * claimed, so Wairimu's "cancel" during her goal draft went to the model's pick, stopping somebody acting for her, and she read "Nobody acts for
     * you at the moment". The model says whether the message answers the draft, stops it, or is something else; something else goes on as before.
     */
    /*
     * A goal its lead changes, or targets she adds to a check-in she runs, by saying so in Ask, on any channel, is said back for her yes, as in
     * her check-in, never filed as words kept in Ask (a-goal-changed-in-ask.ts). Read before an open goal draft, because a target on a named
     * check-in is a newer request than any draft: the draft is let go and never offered again (D-226: Kwabena's target on WhatsApp was
     * taken as the answer to a draft from the week before, and that draft was offered to him twice).
     */
    /* Asked in any form, too: "can you change the D2R Tax hours targets. 120 billable hours by 15 February ..." was read as a question, so the
       goal reader never saw it, and Kwabena read "I cannot change those targets for you here" for what one message later was said back and set
       (D-287M). The goal reader says itself whether a message changes a goal; only a message that holds nothing to do is kept from it. */
    /* What is said about the direction is the direction's (ABOUT_THE_DIRECTION), also after a say-back was dropped, when only the kept reading knows it. */
    const theGuideMeant = (understood ?? (await Promise.resolve(theReadingAlreadyMade(message)).catch(() => null))?.means)?.guide ?? '';
    if (userId && who && !forceAddContext && !ABOUT_THE_DIRECTION.has(theGuideMeant) && !(understood && ['greeting', 'thanks', 'agreement', 'finished', 'help', 'how_to'].includes(understood.kind))) {
      const proposed = await this.theGoalChangeSaidBackFirst(organizationId, who, userId, groundId ?? null, message, theGuideMeant === 'move_a_deadline');
      if (proposed) return proposed;
    }
    if (who && !answersNothingWaiting) {
      const continued = await this.continueTheDraft(organizationId, who, message, async () => (await this.placed(organizationId, message)).lane !== 'unplaced');
      if (continued) return continued;
    }

    /*
     * WHAT CAN YOU HELP ME WITH, AND HOW DO I, IN ANY WORDS (Batch S, S5). The model has read the message (respondInner); these two only
     * ever answer from the guide and write nothing. Anything done for the person is done by its own lane, after their yes.
     */
    /*
     * THE SIGNED-IN PERSON, ALSO AFTER A SAY-BACK WAS LEFT UNANSWERED (found live, 1 October 2026,
     * item 6). When somebody leaves a say-back waiting and writes something else, it is dropped and
     * their message is answered again through here without `userId`, so leave, hours and spending
     * (which need it) were skipped: "I want leave on 20 October", sent after an unanswered leave
     * say-back, was answered "I cannot answer that one yet". It is read from their own entry.
     */
    if (userId === undefined && who) {
      const mine = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { linkedUserId: true, email: true } }).catch(() => null);
      userId = await theirSignIn(this.prisma, organizationId, mine).catch(() => mine?.linkedUserId ?? null);
    }
    /*
     * AND READ BY THE MODEL, AS IT IS THE FIRST TIME (Hafsah, 20 November 2026). After a say-back or a set-up steps aside, the message is
     * answered again here, without the reading respondInner made, so it fell to the word lists: "i want to apply for leaqve", after the
     * leave set-up stepped aside, was answered "I cannot answer that one yet". Where the rules place nothing, the model reads it here too.
     */
    if (afterDrop && !understood && userId && who) {
      const r = await this.theReadingOf(organizationId, personId, message);
      if (r.is === 'question' && !r.means?.guide && r.means?.kind !== 'help') return this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, groundId ?? null, message);
      understood = r.is !== 'unclear' ? r.means ?? null : null;
    }
    if (understood?.kind === 'help') return this.whatYouCanAsk(organizationId, personId, userId ?? null, message);
    if (understood?.kind === 'how_to' && understood.guide) return this.howToDoIt(organizationId, personId, who, userId ?? null, understood.guide, message);
    /* A report asked for by meaning is guided step by step (reports-on-request, S8), the quarter and year wording included when the model reads it as a report to draft (T8). */
    if (userId && understood?.kind === 'report' && this.reportsOnRequest) {
      /* A report already open hears it: "show me the outline and add a section" carries that report on, never a second one (retest, 20 November 2026). */
      const channel = askedOnWhatsApp() ? 'whatsapp' : 'chat';
      const started = await this.reportsOnRequest.start({ organizationId, userId, message, channel, about: understood.about }).catch(() => null);
      if (started) return aReportStep(started);
    }


    /* Asking one person something is not an answer to the question the setup conversation has open,
       even inside it (request 92, point 11): it is said back as the exact question and confirmed. */
    /* The context and setup lanes are hidden at release (docs/deploy.md, "Hidden at release"). The old
       context chat on the check-in page does all of this, exactly as before. */
    const contextIsHere = await contextIsInAskGroundwork(this.prisma);
    if (!contextIsHere) forceAddContext = false;
    if (forceAddContext && parseAskAPerson(message)) return this.questionsForPeopleByChat(organizationId, who, userId ?? null, groundId, message);
    if (forceAddContext) return this.addContext(organizationId, who, userId ?? null, groundId, message);

    /*
     * DECISION 85: AN ADMIN SETS A SUITE UP BY SAYING SO ("Set up our employee leave process"). Before
     * the leave, hours and spending lanes, because the words hold "leave", "hours" or "spending". Asked
     * one question at a time, said back, and written only on a yes. See a-suite-set-up-by-talking.ts.
     */
    /* What they told us about their own job, or a correction of it (decision 129): theirs alone, said back, and written only on a yes. */
    if (who && userId) {
      const theirs = await this.aboutTheirJob(organizationId, who, userId, message);
      if (theirs) return theirs;
    }

    /* "Spending over KES 20,000 should be approved by Mercy in finance first, and then by me." Set, and said back (26 October 2026). */
    if (who && userId && setsSpendingSteps(message)) {
      const set = await this.setSpendingStepsSaid(organizationId, userId, message);
      if (set) return set;
    }

    if (who) {
      const suite = asksToSetUpASuite(message);
      if (suite) return this.setUpASuite(organizationId, who, userId ?? null, suite, message);
    }

    /*
     * AN APPROVER DECIDING BY SAYING SO (decision 82, item 1), on WhatsApp or here: "approve",
     * "decline Omar's spending". What they are deciding is said back and decided only on a yes,
     * through the same code the boards use, which checks again that they are the one who approves.
     */
    if (who && userId && aDecisionIn(message)) {
      const proposed = await this.proposeADecision(organizationId, who, userId, message);
      if (proposed) return proposed;
    }

    /*
     * AN APPROVER ASKS A QUESTION ABOUT A REQUEST BY SAYING SO ("question for Amina about her leave: who
     * will cover?"), on WhatsApp or here. Said back word for word and sent only on a yes, through the
     * same `askAQuestion` the app's box uses. Only two exact shapes, and only for a request that waits
     * for this reader, so a question to somebody in a check-in is never read as this.
     */
    if (who && userId) {
      const asked = aQuestionAskedAboutARequest(message);
      if (asked) {
        const proposed = await this.proposeAQuestionAboutARequest(organizationId, who, userId, asked);
        if (proposed) return proposed;
      }
    }

    /*
     * WHAT THE MODEL READ THEM ASKING FOR COMES FIRST (20-day run, D-136). Brian's "Can you open a one-off check-in for Faith on the password
     * reset bug? I want her update before Friday." was taken by the leave rules ("off", "I want", "Friday") and said back as annual leave, and
     * his "No, that's not leave ... I want a check-in with Faith" got the same say-back again. When the model's reading names something else
     * Groundwork can do, the leave, hours and spending rules below step aside and that thing is done (doItForYou). The rules still read the
     * days, the hours and the amount when it is one of those, or when nothing was read.
     */
    /* And when it read a correction, news or a question rather than a want (D-12-R29-02): Grace's "the fundi's quote for the controller is off
       ... Does Lilian see that too?" was read by the leave rules ("off" and a day) and answered "Leave requests are not switched on". */
    const theModelReadSomethingElse = (key: string) => (understood?.guide ? understood.guide !== key : !!understood && !['wants', 'other'].includes(understood.kind));
    /*
     * LEAVE DATES GO TO THE LEAVE SUITE (week 20), said back and sent only on a yes. Read by rules,
     * before any lane, so a day is never guessed and nothing about it reaches a record.
     */
    if (who && userId && !theModelReadSomethingElse('ask_for_leave') && soundsLikeLeave(message)) {
      const dates = readLeaveDates(message);
      /* The type of leave, and whether only its first day was said, are read by the model (a-request-read-by-the-model.ts). */
      if (dates) return this.proposeLeave(organizationId, who, userId, dates, message, await this.theDraftOf(message, userId, organizationId, true));
      /* Plainly a request for time off whose days cannot be read without guessing: asked again, never shrugged at. */
      /* Days the rules cannot read are read by the model into the draft, and checked here; only when it has none either are they asked for (round 2, T1). */
      if (plainlyAsksForLeave(message)) return this.leaveFromADraft(organizationId, who, userId, message, LEAVE_WHICH_DAYS);
    }

    /*
     * HOURS (week 21) AND SPENDING (week 22), SAID BACK AND SENT ONLY ON A YES. Read by rules, before
     * any lane, so an amount, a project or a day is never guessed and nothing reaches a record.
     */
    if (who && userId && !theModelReadSomethingElse('give_your_hours') && soundsLikeHours(message)) {
      const proposed = await this.proposeHours(organizationId, who, userId, message);
      if (proposed) return proposed;
    }
    if (who && userId && !theModelReadSomethingElse('ask_to_spend') && soundsLikeSpending(message)) {
      const proposed = await this.spendingFromADraft(organizationId, who, userId, message);
      if (proposed) return proposed;
    }
    /*
     * THIS WEEK'S HOURS DRAFTED FROM THE RECORD (decision 85, build step 11): "draft my hours for this
     * week". Said back with what was found and parked; nothing is kept or sent without the person's yes.
     */
    if (who && userId && asksToDraftMyWeek(message)) return this.proposeAWeekDraft(organizationId, who, userId);
    /* Where their hours stand, and the time sheet rules, are answered on the one road from the time sheets' own reading (whatAskReads), by
       what the question asks: "Not my hours, I mean the rule. When does a week get locked?" matched a rule on "my hours" and read the hours
       total (D-15-R6-01). */


    /*
     * WANTED DONE, IN ANY WORDS (Batch S, S5; Hafsah's screenshot of 19 November: "I want to apply for leave", "can i get 3 days off?").
     * After the rules above, which read the days, amounts and hours; here the model has said which thing in the guide they want, and its
     * own action starts, which asks or says back before anything is written or sent.
     */
    /* A question the model places on something Ask answers ("whos off next week", "how many days left") is answered by that thing, never the documents (round 2, T3).
       For everybody, a senior person included: the model was told her year-end record is hers (theirRoleSaid), so "Which claims are weak?" is placed on no lane and
       reaches her record below (Batch F, F3). Skipping the model's choice for her sent "whos off next week" to the documents (release test 21 November, 69 and 104). */
    if (who && (understood?.kind === 'wants' || understood?.kind === 'question') && understood.guide) {
      const g = GUIDE_BY_KEY.get(understood.guide);
      /* A question only reads: something done by telling Ask is done only when they want it done. */
      const done = g && (understood.kind === 'wants' || !g.doneByTellingMe) && mayUse(g, await this.theReader(organizationId, personId, userId ?? null)) ? await this.doItForYou(organizationId, personId, who, userId ?? null, g.key, message, understood.about) : null;
      if (done) return done;
      if (understood.kind === 'wants') return this.howToDoIt(organizationId, personId, who, userId ?? null, understood.guide, message);
    }

    /* "Ask for leave, or to spend money." with nothing said yet: told how, for what is switched on here (request 180 item 1). */
    if (THE_REQUEST_STARTERS.test(message)) {
      const on = await this.prisma.organizationSuite?.findMany?.({ where: { organizationId, suite: { in: ['leave', 'spend'] }, isOn: true }, select: { suite: true } }).catch(() => null);
      /* A read that failed says nothing is switched on, never that both are: the sentence must be true or say less (privacy sweep, 7 October). */
      const suites = new Set<string>((on ?? []).map((r: any) => r.suite));
      return rules('how_to_ask_for_leave_or_spending', text(howToAskForLeaveOrSpending({ leave: suites.has('leave'), spend: suites.has('spend') })));
    }

    /* Where the rules place nothing, a question is answered from the record and the documents below, never sent to a lane's own
       lookup by the model (ask-understands-with-the-model.ts, 1 November 2026). */
    let routedByRules = await this.placed(organizationId, message);
    /* The company by its own name: the router cannot know it, so it is asked here (B-134). */
    if (routedByRules.lane === 'unplaced' && /\bworking\s+on\b/i.test(message)) {
      const org = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }).catch(() => null);
      if (asksWhatTheCompanyIsWorkingOn(message, org?.name)) routedByRules = { lane: 'company_priorities' };
    }
    const routed = !contextIsHere && THE_CONTEXT_LANES.has(routedByRules.lane) ? { ...routedByRules, lane: 'unplaced' as typeof routedByRules.lane } : routedByRules;

    /*
     * A DOCUMENT'S NUMBERS, SAID BACK BEFORE ANYTHING ELSE IS ROUTED (decision 50, task A).
     *
     * `DocumentsService.whatItHolds` keeps what a document found as `holds.waiting`, with the owner
     * resolved, and writes nothing - see a-document-is-read-not-agreed. The old context chat and the
     * check-in conversation each have their own moment to say it back and ask. Ask Groundwork had
     * neither: a lead who added a sheet through Ask Groundwork's own upload flow, or mentioned having
     * just added one, was never told what it held, so the numbers could never be confirmed and never
     * be written. This is that moment - checked here, before the ordinary lane switch, on either of
     * the two ways somebody says a document just arrived: naming the act in the past tense, or asking
     * to add one on a check-in where an earlier upload is still waiting on a yes.
     */
    if (who && (routed.lane === 'add_a_document' || JUST_ADDED_A_DOCUMENT.test(message))) {
      /* A receipt added in Ask just after asking to spend goes on that request, where the approver reads it (staging check S13). */
      const joined = userId && JUST_ADDED_A_DOCUMENT.test(message) ? await this.aFileGoesWithTheRequest(organizationId, userId).catch(() => null) : null;
      if (joined) return rules('ask_to_spend', text(aFileWentWithTheRequest(joined.name, null)));
      /*
       * A LINK IS NOT A FILE (B-027). Wairimu wrote "Here is a document https://docs.google.com/... for Sales team, Q4" and was
       * shown the numbers of a different file she had uploaded earlier, and asked whether to record them. A link to a document
       * is not read, so this says so, and never offers another file in its place.
       */
      if (/https?:\/\/\S+/i.test(message) && message.length < 600) return rules('add_a_document', whyNot(A_LINK_IS_NOT_READ));
      /*
       * A DOCUMENT THE LEAD ADDED TO A CHECK-IN THEY RUN IS READ THE WAY A PASTE IS (4 October 2026).
       * The numbers in it were said back, and nothing else in it was: not its dates, decisions,
       * rules, questions for people or what it expects of each person. Same reading, same say-back,
       * same yes as a paste, and the yes is the lead's. Anybody else's own document keeps its numbers.
       */
      if (userId && contextIsHere) {
        const whole = await this.aDocumentToReadWhole(organizationId, personId, userId, groundId);
        if (whole) return this.runContextChat(organizationId, who, userId, whole.groundId, whole.text, undefined, whole.documentId);
      }
      const waiting = await this.waitingDocumentFor(organizationId, personId, groundId);
      if (waiting) return this.proposeDocumentNumbers(organizationId, who, waiting);
      /*
       * NOTHING TO RECORD FROM IT (26 October 2026). Grace added a photo of an M-Pesa message in Ask; the panel said what was in it, then
       * her "I've uploaded it." was answered "I cannot answer that one yet". A file with no numbers to record is simply kept and can be asked about.
       */
      if (JUST_ADDED_A_DOCUMENT.test(message) && (await this.aFileJustAdded(organizationId, personId, groundId))) return rules('add_a_document', text(A_FILE_KEPT));
    }

    /* Every lane answers from one place (answerInTheLane), whether the rules placed the message or the model read it from the guide. */
    const inItsLane = await this.answerInTheLane(routed.lane, routed.subject, organizationId, personId, who, userId, groundId, message);
    if (inItsLane) return inItsLane;
    /*
     * NOTHING TO ANSWER, BUT MAYBE SOMETHING TO NOTICE.
     *
     * A commitment said in passing lands here, because "I'll send it Wednesday" is not a
     * question and no lane owns it. Offering to write it down is a better answer than a list of
     * things it cannot do.
     */
    /* A question nothing else answers is answered from the documents this person may open, privately (pilots, problem 1). */
    /* And a statement the model read as a question or an update reaches the documents too, not only a sentence ending in "?" (fix plan, pattern 2). */
    /* Somebody named as the one who acts for them, in words the rules did not place ("Zainab is my executive assistant, she can see what I see"): said back, and written only on their own yes (round 1, I-07). */
    if (userId && understood?.kind === 'delegate') return this.setUpADelegate(organizationId, who, userId, message, understood.who);
    /* Batch S: the model read it as the organisation's arrangement ("Amina reports to Joseph", "managers get 25 days, field agents 18"). The values are read exactly, said back with who each covers, and kept only on a yes. */
    if (who && userId && understood?.kind === 'arrangement') {
      const roleMap = await this.theRoleMapSaid(organizationId, who, userId, message);
      if (roleMap) return roleMap;
    }
    /* And what the model read but no lane takes ("Last time it did not work. My people got a message and then nothing happened.", channels week 1,
       run 3): the record knows why, so it answers, never "I cannot answer that one yet". */
    if (userId && (isAQuestion(message) || understood?.kind === 'question' || understood?.kind === 'other')) return this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, groundId ?? null, message);
    if (who) {
      const proposal = await this.maybePropose(organizationId, who, message, groundId ?? null);
      if (proposal) return proposal;
    }
    /*
     * NOT COMPOSED, DELIBERATELY. There is nothing here to say better: it is a fixed sentence
     * and a list of buttons, and a model rewording it would only make the one reply a person
     * sees most often vary for no reason.
     */
    /* Somebody on the list with no sign-in, telling Groundwork about their work (channels week 1, run 4: Juma's route update read "What would you like me to do with this?"). */
    if (!userId && understood && ['other', 'correction'].includes(understood.kind)) {
      const passed = await this.offeredToWhoTheyReportTo(organizationId, personId, message).catch(() => null);
      if (passed) return passed;
    }
    /* Somebody with no sign-in asking about their own work is answered by the model from what they told it here (channels week 1, run 4). */
    if (!userId && understood && understood.kind === 'question') return this.whatYouCanAsk(organizationId, personId, null, message);
    const noScreen = theChannel() !== 'web';
    const running = userId && noScreen ? await this.theirRunningCheckIns(organizationId, userId) : null;
    const shrug = whatICanDoWith(message, running);
    /*
     * A hello on WhatsApp or by email with nothing running is answered from where they stand, when their next check-in opens and what waits
     * for them as an admin (R12-17). It is an answer, not the shrug, so the door with no screen keeps it (the 21 December demo run, F4.D1:
     * Patience's "Hi" was answered from where she stood, then rewritten from her one word as "What would you like to send first?").
     */
    if (itIsAHello(understood, message) && userId && running && !running.length) {
      return rules('when_is_my_next_check_in', text(await saidWithNoCheckInRunning(this.engine, {
        happened: 'Nothing is waiting for an answer from them now. They can ask you something, or tell you about their work.',
        whereTheyStand: await whereTheyStandWithNothingRunning(this.prisma, organizationId, userId),
        saidToThemLast: personId ? (await this.whatWasSaidJustBefore(organizationId, personId)).filter((t) => t.from === 'groundwork').pop()?.said ?? null : null,
        theirWords: message,
        fallback: shrug.line,
      })));
    }
    return rules('unplaced', text(shrug.line), picker(shrug.options));
  }

  /**
   * EACH LANE'S OWN ANSWER, IN ONE PLACE (release test of 21 November 2026, Ask #17, #19, #37 and #39). The rules reach a lane from the
   * words; the model reaches the same lane from the guide (doItForYou), so "my list", "help me think thru the Q4 target", "make the Q4
   * one fortnightly" and "questions for Juma" are answered by the thing that does them, never with "Tell me in your own words". Every
   * lane that writes still says it back and waits for a yes. Null for a lane that has no answer of its own here.
   */
  private async answerInTheLane(
    lane: Lane, subject: string | undefined, organizationId: string, personId: string, who: string | null, userId: string | null | undefined, groundId: string | undefined, message: string,
  ): Promise<Reply | null> {
    const routed = { lane, subject };
    switch (routed.lane) {
      case 'add_a_to_do':
        return this.addAToDo(organizationId, who, routed.subject ?? '', message);
      case 'my_to_dos':
        return this.compose(await this.myToDos(organizationId, who));
      case 'tick_off_a_to_do':
        return this.tickOffAToDo(organizationId, who, routed.subject ?? message);
      case 'move_a_deadline':
        return this.moveADeadline(organizationId, who, userId ?? null, message);
      case 'add_a_commitment':
        return this.addACommitmentByChat(organizationId, who, userId ?? null, groundId, message);
      case 'think_it_through':
        return this.thinkItThrough(organizationId, personId, who, userId ?? null, message);
      case 'set_up_a_suite':
        /* Reached only by somebody with no entry of their own here, such as a guest: never an admin of this organisation. */
        return rules('set_up_a_suite', text(await this.whoSetsThisUp(organizationId, asksToSetUpASuite(message) ?? 'leave')));
      case 'connect_a_platform':
        return this.connectingAPlatform(organizationId, userId ?? null, message);
      case 'role_map':
        return this.theRoleMapAsked(organizationId, who, userId ?? null, message);
      case 'what_you_can_see':
        return this.compose(await this.whatICanSee(organizationId));
      case 'what_am_i_on':
        return this.compose(await this.whatAmIOn(organizationId, personId));
      case 'who_is': {
        const found = await this.whoIs(organizationId, routed.subject ?? '');
        return found ? this.compose(found) : null;
      }
      case 'what_did_i_commit_to':
        return this.myCommitments(organizationId, personId, message);
      case 'what_should_we_talk_about':
        return this.whatShouldWeTalkAbout(organizationId, who, userId ?? null, message);
      case 'set_an_objective':
        return this.setAnObjective(organizationId, who, message);
      case 'start_a_check_in':
        return this.startACheckIn(organizationId, personId, who, message);
      case 'send_me_that':
        return this.sendMeThat(organizationId, personId, who);
      case 'add_a_document':
        return this.addADocument(organizationId, personId, who ?? '', message, groundId, userId ?? null);
      case 'add_context':
        return this.addContext(organizationId, who, userId ?? null, groundId, message);
      case 'context_line':
        return this.addContextLineByChat(organizationId, who, userId ?? null, groundId, message);
      case 'lead_note':
        return this.addLeadNoteByChat(organizationId, who, userId ?? null, groundId, message);
      case 'questions_for_people':
        return this.questionsForPeopleByChat(organizationId, who, userId ?? null, groundId, message);
      case 'what_can_you_do':
        return this.whatYouCanAsk(organizationId, personId, userId ?? null, message);
      case 'your_requests':
        return this.aboutYourRequests(organizationId, userId ?? null, message);
      case 'who_approves':
        return this.whoApprovesYours(organizationId, userId ?? null, message);
      case 'what_is_due':
        return this.whatNeedsYouAnswered(organizationId, who, userId ?? null, message);
      case 'set_up_a_delegate':
        return this.setUpADelegate(organizationId, who, userId ?? null, message);
      case 'stop_a_delegate':
        return this.stopADelegate(organizationId, who, userId ?? null, message);
      case 'who_is_away':
        return this.whoIsAway(organizationId, userId ?? null, message);
      case 'when_is_my_next_check_in':
        return rules('when_is_my_next_check_in', text(await whenIsMyNextCheckIn(this.prisma, organizationId, userId ?? null, new Date(), message)));
      case 'what_my_check_in_is_for':
        return rules('what_my_check_in_is_for', text(await whatMyCheckInIsFor(this.prisma, organizationId, userId ?? null, this.theTeamsGoalsAsTheirBoardShowsThem(userId ?? null), { question: message, engine: this.engine as any })));
      case 'company_priorities':
        return this.withTheDirectionQuestionWaiting(organizationId, who ?? null, rules('company_priorities', text(await theCompanysPriorities(this.prisma, this.grounds, await this.readerOfTheCompany(organizationId, userId ?? null)))));
      case 'is_the_strategy_moving':
        return this.withTheDirectionQuestionWaiting(organizationId, who ?? null, rules('is_the_strategy_moving', text(await isTheStrategyMoving(this.prisma, this.grounds, await this.readerOfTheCompany(organizationId, userId ?? null)))));
      case 'how_we_work':
        /*
         * NOT COMPOSED, AND THIS WAS A REAL MISTAKE FOR ONE LIVE REPLY.
         *
         * The comment on `howWeWork` says a policy quoted is not a policy paraphrased, and then the
         * answer went through the composer, which paraphrased it: "Anything under 100 pounds you
         * can just claim" came back as "Claim anything under £100". Perfectly good English and
         * nobody's actual policy. What is written down goes out as written.
         */
        return this.howWeWork(organizationId, who, routed.subject ?? message, userId ?? null, message);
      default:
        return null;
    }
  }


  /** Their own record, as the correction check reads it: their promises, their lines, and the numbers shown them with how each was counted. */
  /** `askKey`: whose Ask turns are theirs, where the caller already knows it: a guest's own key, never an entry on the list looked up by their sign-in (decision 36). */
  private async whatTheRecordHoldsFor(organizationId: string, userId: string, askKey?: string): Promise<WhatTheRecordHolds> {
    const db = this.prisma as any;
    const places = ((await Promise.resolve(db.groundParticipant?.findMany?.({ where: { userId, ground: await this.theCheckInsReadHere(organizationId) }, select: { id: true, groundId: true, ground: { select: { id: true, label: true, organizationId: true, kindOfWork: true, workStages: true, initiatorId: true, initiator: { select: { firstName: true, lastName: true } } } } } })).catch(() => [])) ?? []) as any[];
    const label = new Map<string, string>(places.map((p) => [p.groundId, String(p.ground?.label ?? 'a check-in')]));
    const ids = places.map((p) => p.id);
    const day = (d: any) => (d ? aDaySaidInFull(new Date(d)) : '');
    const promises = await thePromisesOf(db, ids, (g) => label.get(g) ?? 'a check-in').catch(() => [] as any[]);
    const commitmentIds = new Set((await thePromisesNow(db, { id: { in: promises.map((p: any) => p.id) } }, { select: { id: true } })).map((c: any) => c.id));
    /*
     * AND, IN THE CHECK-INS THEY RUN, EVERY PROMISE STILL OPEN BY SOMEBODY ELSE (retest 21, D-02-R21-01). Achieng told Ask "the Naivas order
     * Wairimu re-picked was delivered, so that one's done", and was told "I have marked it as settled" while Wairimu's promise stayed open:
     * only her own promises were here to be settled. A lead corrects the record about her team as she corrects her own (the first principle),
     * so the promises she reads as a manager are here, each with whose it is, and a correction that holds settles them through the one writer.
     */
    const runsIds = places.filter((p) => p.ground?.initiatorId === userId).map((p) => p.groundId);
    /* Settled ones too, with how they stand, so "she did it on Monday afternoon" can put right the day of one already settled (D-02-R23-02). */
    /* And every promise called off, theirs or their team's: one called off wrongly is put back by a correction, and the list of what stands holds none
       (George's photo of the voucher, retest 32, D-17-R32-02). */
    const theTeams: any[] = await thePromisesNow(db, { status: { in: EVERY_STATE_A_PROMISE_IS_IN }, OR: [
      ...(runsIds.length ? [{ groundId: { in: runsIds }, participantId: { notIn: ids } }] : []),
      { participantId: { in: ids }, status: 'DROPPED' },
    ] }, {
      select: { id: true, text: true, whenSaid: true, groundId: true, participantId: true, createdAt: true, status: true, settledAt: true, participant: { select: { nameGiven: true, user: { select: { firstName: true, lastName: true } } } } },
      orderBy: { createdAt: 'desc' }, take: 40,
    }).catch(() => [] as any[]);
    const lines = ((await Promise.resolve(db.recordEntry?.findMany?.({
      where: { disputedAt: null, ...theirOwnLinesWhereverTheyAre(places.map((p) => ({ participantId: p.id, runsIt: p.ground?.initiatorId === userId }))) },
      select: { id: true, text: true, createdAt: true, ...WHAT_PROOF_READS, participant: { select: { groundId: true } } },
      orderBy: { createdAt: 'desc' }, take: 40,
    })).catch(() => [])) ?? []) as any[];
    const counted = thePromisesCounted(promises as any[]);
    const numbers: ANumberShownThem[] = [];
    if (counted.kept + counted.notDone) numbers.push({ name: 'Promises kept', says: `You kept ${counted.kept} of ${counted.kept + counted.notDone} promises.`, howItIsCounted: 'every promise you made in your check-ins that is settled, done or not done, with a to-do you wrote and the same promise said in a check-in counted once.' });
    /* Their check-ins, done and specific, as My work counts them (the two-week check: Peter's "4 out of 14" had nothing to be checked against). */
    for (const p of places) {
      const rows = ((await Promise.resolve(db.checkIn?.findMany?.({ where: { participantId: p.id, isSetup: false }, select: { status: true, completedAt: true, closedReason: true, turns: { where: { role: 'PERSON' }, take: 1, select: { id: true } }, specificityLevel: true, specificityDimensions: true, availableFrom: true } })).catch(() => [])) ?? []) as any[];
      const due = rows.filter((c) => !c.availableFrom || new Date(c.availableFrom) <= new Date());
      /* Done by the one rule for an account given (isAnAccountGiven), as the round and the board count it (D-12-R14-03). */
      const done = due.filter((c) => isAnAccountGiven(c));
      /* Specific by the one rule the board's rows and My work read (aCheckInWasSpecific), so Ask never says vague of a check-in the board says named the item (D-12-R3-02). */
      const specific = done.filter((c) => aCheckInWasSpecific(c));
      if (due.length) numbers.push({ name: `Check-ins in ${label.get(p.groundId)}`, says: `${done.length} of ${due.length} check-ins done, ${specific.length} of the ${done.length} done were specific.`, howItIsCounted: 'every session of this check-in that has opened for you, done where you finished it, and specific where you named the item, what changed and the day.' });
    }
    /*
     * AND, FOR A CHECK-IN THEY RUN, WHO HAS CHECKED IN, FROM THE ONE COUNT (round 6, 1 November 2026). The mobile cinema lead said "You
     * told me they have checked in" about Aisha and David, and this record held only his own check-ins, so he was answered about his own.
     * The count the board and the check-in's page say, by name, is part of what he was shown, so it is here to be checked against.
     */
    for (const p of places) {
      if (p.ground?.initiatorId !== userId) continue;
      const stood = await theOpenSessionOfACheckIn(db, p.groundId, userId).catch(() => null);
      if (stood?.says) numbers.push({ name: `Who has checked in to ${label.get(p.groundId)}`, says: stood.says, howItIsCounted: 'the session the board counts: everybody on the check-in who has joined, who has checked in, who has started and not finished, and who has not started.' });
    }
    for (const p of places) {
      for (const a of await theTargetsNow(db, { groundId: p.groundId, ownerParticipantId: p.id }, { select: { id: true, name: true, target: true, count: true, ownerParticipantId: true } })) {
        if (typeof a.target !== 'number') continue;
        numbers.push({ name: String(a.name), says: `${a.count ?? 0} of ${a.target}.`, howItIsCounted: a.fromTheDeals ? `the deals on the board in ${label.get(p.groundId)}: ${a.fromTheDeals.says}` : `what was said in ${label.get(p.groundId)}, read when the last session closed.` });
      }
    }
    const me = await Promise.resolve(db.user?.findUnique?.({ where: { id: userId }, select: { firstName: true } })).catch(() => null);
    /* The waits they are in AS THEY STAND, the ended ones with the day each ended, by the reading Today and the board make (aWaitIsStillWaitedFor):
       Otieno's ended wait was left out, so the check read only his line asking for the number and asked Achieng to prove it again (D-02-R23-01). */
    const waitRows = ((await Promise.resolve(db.groundDependency?.findMany?.({
      where: { OR: [{ fromParticipantId: { in: ids } }, { onParticipantId: { in: ids } }] },
      select: { id: true, what: true, status: true, clearedAt: true, updatedAt: true, fromParticipantId: true, onParticipantId: true, createdAt: true, waitingSince: true, groundId: true, workItem: { select: { stage: true } } },
      orderBy: { createdAt: 'desc' }, take: 40,
    })).catch(() => [])) ?? []) as any[];
    /*
     * Their items on the boards, with the stages each may be put at, so a correction that shows one done puts it there (Halden round 3, group 8).
     * AND, IN THE CHECK-INS THEY RUN, EVERY ITEM ON THE BOARD, WITH WHO KEEPS IT (retest 22, D-08-R22-01): Amani asked four times for the
     * stakeholder named "Thursday" to be called the Shela Dunes Guesthouse owner, and was told no such row existed, because only items of hers
     * with stages were here. The lead corrects an item's name or keeper on her board; in Ask she does it in words, through the same writer.
     */
    const items: AnItemOfTheirs[] = [];
    const people: APersonTheyLead[] = [];
    for (const p of places) {
      const kind = oneOfTheKinds(p.ground?.kindOfWork);
      if (!kind) continue;
      const ownStages = (await withTheOrganisationsStages(db, p.ground))?.workStages;
      const runsIt = p.ground?.initiatorId === userId;
      const checkIn = label.get(p.groundId) ?? 'a check-in';
      const rows = await theItemsThatStand(db, ((await Promise.resolve(db.workItem?.findMany?.({ where: { groundId: p.groundId, ...(runsIt ? {} : { ownerParticipantId: p.id }) }, select: { id: true, kind: true, name: true, stage: true, ownerParticipantId: true, sourceEntryId: true }, orderBy: { updatedAt: 'desc' }, take: runsIt ? 60 : 30 })).catch(() => [])) ?? []) as any[]);
      const theirPeople: any[] = runsIt ? ((await Promise.resolve(db.groundParticipant?.findMany?.({ where: { groundId: p.groundId, leftAt: null }, select: { id: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } })).catch(() => [])) ?? []) : [];
      const nameOf = (id: string | null | undefined) => {
        const x = theirPeople.find((y) => y.id === id);
        return x ? ([x.user?.firstName, x.user?.lastName].filter(Boolean).join(' ').trim() || String(x.nameGiven ?? '').trim() || null) : null;
      };
      for (const x of theirPeople) { const n = nameOf(x.id); if (n) people.push({ id: String(x.id), name: n, checkIn }); }
      for (const i of rows) {
        const section = RECORDS_FOR_EACH_KIND[kind].find((x) => x.itemKinds.includes(i.kind));
        const stages = section ? theStagesALineMayGive(section, ownStages) : [];
        if (!stages.length && !runsIt) continue;
        const keeper = i.ownerParticipantId === p.id ? 'you' : nameOf(i.ownerParticipantId);
        items.push({ id: i.id, name: String(i.name), stage: i.stage ?? null, stages, checkIn, kind: String(i.kind ?? ''), keeper, runsIt, groundId: p.groundId });
      }
    }
    const waits = waitRows.map((w) => ({
      id: w.id, onYou: ids.includes(w.onParticipantId), what: String(w.what ?? '').slice(0, 200), checkIn: label.get(w.groundId) ?? '',
      ...theDayOfAWait(w, day), endedOn: aWaitIsStillWaitedFor(w) ? null : day(whenAWaitEnded(w)?.on),
    }));
    /* What they told Ask before, their own words read only for them (a-persons-own-ask-turns.ts), so what Ask already settled with them is not asked again. */
    const who = askKey ?? (await Promise.resolve(db.person?.findFirst?.({ where: { organizationId, linkedUserId: userId }, select: { externalId: true } })).catch(() => null))?.externalId ?? null;
    const told: any[] = who ? (((await Promise.resolve().then(() => ownAskTurns(this.prisma as any, organizationId, who, { select: { content: true, createdAt: true }, take: 12, role: 'person' })).catch(() => [])) ?? []) as any[]) : [];
    /*
     * THE LINES THEY WERE SHOWN, FROM THE ASSESSMENTS, AS THEY MAY READ THEM (F4 item 3). A lead reads the lines of the check-ins she
     * runs, as a manager would, without anything that judges a person (Ask never discusses anybody's performance); anybody else reads
     * their own. So "That's not right" on a line about somebody else reaches the check only for the lead of that check-in.
     */
    const facts: { id: string; says: string; who: string; on: string; checkIn: string }[] = [];
    for (const p of places) {
      const reader = p.ground?.initiatorId === userId ? { kind: 'the lead' as const, judgements: false } : { kind: 'the person' as const, participantId: p.id };
      for (const f of await theFactsOnRecord(db, { groundId: p.groundId, reader }).catch(() => [] as any[])) {
        facts.push({ id: `${f.checkInId}#${f.itemId}`, says: String(f.words).slice(0, 300), who: f.participantId === p.id ? 'You' : String(f.who), on: f.on ? day(f.on) : 'an earlier check-in', checkIn: label.get(p.groundId) ?? 'a check-in' });
      }
    }
    /*
     * IN THE CHECK-INS THEY RUN, WHAT GROUNDWORK STILL MEANS TO ASK AND THE PROOF IT STILL WANTS (channels month, run 11, R11-25), so the
     * lead's "Faith's waiver is settled, no need to keep asking" closes it on its item, the one place the next check-in, the board, the
     * morning and Ask read it from. Only what the lead of that check-in may read.
     */
    const asks: AnAskStillOpen[] = [];
    const leadMayRead = (i: any) => i?.whoMaySee === 'the people in this check-in' || i?.whoMaySee === 'the lead only';
    for (const p of places) {
      if (p.ground?.initiatorId !== userId) continue;
      const rows = ((await Promise.resolve(db.checkIn?.findMany?.({ where: { groundId: p.groundId, isSetup: false }, select: { id: true, participantId: true, sessionNumber: true, sessionReport: true }, orderBy: { sessionNumber: 'desc' }, take: 60 })).catch(() => [])) ?? []) as any[];
      const newestOf = new Set<string>();
      for (const r of rows) {
        const a = theAssessmentIn(r.sessionReport);
        if (!a || a.about?.isTheLead) continue;
        const who = String(a.about?.who ?? 'Somebody');
        const open = !newestOf.has(r.participantId) ? (a.stillOpen ?? []) : [];
        newestOf.add(r.participantId);
        for (const q of open) if (leadMayRead(q) && !q.settledByTheLead && typeof q.question === 'string') asks.push({ id: `${r.id}#${q.id}`, who, says: `Groundwork means to ask "${q.question}"`, checkIn: label.get(p.groundId) ?? 'a check-in' });
        for (const c of a.claims ?? []) {
          if (!leadMayRead(c) || c.needsProof !== true || c.proof === 'proved' || c.theRecord === 'agrees' || c.settledByTheLead) continue;
          asks.push({ id: `${r.id}#${c.id}`, who, says: `Groundwork still wants proof that ${String(c.claim ?? c.words)}`, checkIn: label.get(p.groundId) ?? 'a check-in' });
        }
      }
    }
    /*
     * IN THE CHECK-INS THEY RUN, WHAT EACH PERSON SAID THEY DID THAT NOBODY HAS CONFIRMED (20-day run, D-04-R1-01). Harriet's "Daniel's yield sheet
     * did reach me on 12 January, I have it" was read as a correction of her own words, and Daniel's line stayed "said". She is who received it, so
     * her word confirms it, as the record's own confirmation does (confirmedAt, by who received it; never by the person themselves).
     */
    const runs = places.filter((p) => p.ground?.initiatorId === userId);
    const hers = new Map<string, string>(runs.map((p) => [String(p.groundId), String(p.id)]));
    const others = runs.length ? ((await Promise.resolve(db.recordEntry?.findMany?.({
      where: { participant: { groundId: { in: runs.map((p) => p.groundId) } }, participantId: { notIn: ids }, disputedAt: null, confirmedAt: null, ...theLinesThisReaderMayRead(THE_LEAD) },
      select: { id: true, text: true, createdAt: true, participant: { select: { groundId: true, user: { select: { firstName: true, lastName: true } } } } },
      orderBy: { createdAt: 'desc' }, take: 40,
    })).catch(() => [])) ?? []) as any[] : [];
    const received = others.map((l) => ({
      id: String(l.id), byParticipantId: hers.get(String(l.participant?.groundId)) ?? '',
      who: [l.participant?.user?.firstName, l.participant?.user?.lastName].filter(Boolean).join(' ') || 'Somebody',
      says: cleanText(String(l.text ?? '')).slice(0, 300), checkIn: label.get(l.participant?.groundId) ?? 'a check-in', on: day(l.createdAt),
    })).filter((l) => l.byParticipantId);
    return {
      waits,
      items,
      people,
      received,
      asks: asks.slice(0, 40),
      facts: facts.slice(-60),
      firstName: String(me?.firstName ?? 'They'),
      today: aDaySaidInFull(new Date()),
      toldAskBefore: told.map((t) => ({ on: day(t.createdAt), says: String(t.content ?? '').replace(/\s+/g, ' ').trim() })).filter((t) => t.says),
      promises: [
        ...(promises as any[]).slice(-40).map((p) => ({ id: p.id, table: commitmentIds.has(p.id) ? 'commitment' as const : 'todo' as const, text: String(p.raw ?? ''), status: p.status, checkIn: label.get(p.groundId) ?? 'a check-in', madeOn: day(p.createdAt), ...(p.whenSaid ? { due: String(p.whenSaid) } : {}) })),
        ...theTeams.map((c) => ({
          id: String(c.id), table: 'commitment' as const, text: String(c.text ?? ''), status: (['DONE', 'NOT_DONE', 'DROPPED'].includes(c.status) ? c.status : 'UNKNOWN') as APromiseTheyMade['status'], checkIn: label.get(c.groundId) ?? 'a check-in', madeOn: day(c.createdAt), ...(c.whenSaid ? { due: String(c.whenSaid) } : {}),
          ...(c.settledAt && c.status !== 'UNKNOWN' ? { settledOn: day(c.settledAt) } : {}),
          ...(ids.includes(c.participantId) ? {} : { who: [c.participant?.user?.firstName, c.participant?.user?.lastName].filter(Boolean).join(' ') || String(c.participant?.nameGiven ?? '').trim() || 'Somebody' }),
        })),
      ],
      lines: lines.map((l) => ({ id: l.id, text: cleanText(String(l.text ?? '')).slice(0, 300), checkIn: label.get(l.participant?.groundId) ?? 'a check-in', on: day(l.createdAt), proof: aLineIsProved(l) })),
      numbers,
      documents: await this.whatTheySentGroundwork(organizationId, userId, ids),
      repliedTo: theMailTheyRepliedTo(),
      runBy: places.filter((p) => p.ground?.initiatorId !== userId).map((p) => ({ name: [p.ground?.initiator?.firstName, p.ground?.initiator?.lastName].filter(Boolean).join(' '), checkIn: label.get(p.groundId)! })).filter((r) => r.name),
    };
  }

  /**
   * WHAT THEY SENT GROUNDWORK, FILES AND EMAILS, NEWEST FIRST, WITH THE DAY AND THE TIME (channels month, run 13, R13-10). Joseph's "I sent the
   * meter report on Monday evening" was checked against nothing, as this list was always empty. The files they added to their check-ins, and the
   * mail and messages they wrote to Groundwork, each with what came with it, as their organisation's clock says it.
   */
  private async whatTheySentGroundwork(organizationId: string, userId: string, participantIds: string[]): Promise<ADocumentTheySent[]> {
    const db = this.prisma as any;
    const zone = (await theOrganisationsZone(db, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const when = (d: any) => { const t = new Date(d); return `${aDaySaidInFull(t)} at ${t.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: zone }).replace(/\s+/g, ' ')}`; };
    const files: any[] = participantIds.length ? ((await Promise.resolve(db.groundDocument?.findMany?.({ where: { participantId: { in: participantIds }, isConversation: false }, select: { id: true, participantId: true, fileName: true, createdAt: true, content: true, holds: true }, orderBy: { createdAt: 'desc' }, take: 20 })).catch(() => [])) ?? []) : [];
    const mail: any[] = ((await Promise.resolve(db.inboundForward?.findMany?.({ where: { organizationId, userId }, select: { subject: true, toAddress: true, attachments: true, receivedAt: true }, orderBy: { receivedAt: 'desc' }, take: 20 })).catch(() => [])) ?? []) as any[];
    const named = (a: any) => (Array.isArray(a) ? a : []).map((x: any) => String(x?.fileName ?? x?.name ?? '').trim()).filter(Boolean);
    return [
      /* With what it holds, so "the sheet adds to 15.92" can be added up (R14-12). */
      /* By its id, so a correction of what Groundwork read from it is kept on it (the 19 December demo recording, F4.D5), with what was corrected before. */
      /* By the name every other reader gives it ("your photo of the ministry's letter, 4 January"), never the name it was stored under: the reply
         to a correction said "I checked photo sent on 4 January.jpeg" (the 21 December demo run, F1.10). */
      ...files.map((f) => ({ at: new Date(f.createdAt), id: f.id ? `file-${String(f.id)}` : undefined, name: aDocumentsName({ fileName: f.fileName, ...((f.holds ?? {}) as any), sentBy: ((f.holds ?? {}) as any).sentBy ?? { participantId: f.participantId }, sentOn: ((f.holds ?? {}) as any).sentOn ?? f.createdAt }, { participantId: f.participantId }, zone), says: typeof f.content === 'string' ? theWordsToRead(f) : undefined })),
      ...mail.map((m) => {
        const with_ = named(m.attachments);
        const how = String(m.toAddress ?? '') === 'whatsapp' ? 'a WhatsApp message' : `an email${m.subject ? ` with the subject "${String(m.subject).slice(0, 120)}"` : ''}`;
        return { at: new Date(m.receivedAt), name: `${how}${with_.length ? `, with ${with_.join(' and ')}` : ''}` };
      }),
    ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 30).map((x: { at: Date; id?: string; name: string; says?: string }) => ({ ...(x.id ? { id: x.id } : {}), name: x.name, on: when(x.at), says: x.says }));
  }

  /**
   * A correction, checked like a claim against their own record, what it settles written through each thing's owner, and the reply written
   * from what was written (the-reply-to-a-correction.ts; retest 22, D-02-R22-01, D-12-R22-01, D-12-R22-02).
   *
   * THE ORDER IS THE GUARANTEE. 1. The check decides what to write. 2. The writes run, and each returns the rows it changed, with what each said
   * before and says now. 3. The reply is written from the person's words, those changes, and what the check found that was not written and why.
   * Where nothing was written the reply is handed no change, so it has no change to claim.
   */
  /** A guest's question the guest router cannot place, answered by the model from the guest's own record only (fix round 27, AC). Null when it asks nothing. */
  async aGuestsQuestionAnswered(organizationId: string, userId: string, message: string, askKey: string): Promise<string | null> {
    const record = await this.whatTheRecordHoldsFor(organizationId, userId, askKey).catch(() => null);
    return record ? theGuestsQuestionAnswered(this.engine as any, this.prompts as any, message, record) : null;
  }

  /* Also how a guest tells Groundwork how her own promise stands (D-12-R24-07): the record it reads is the person's own, so a guest's holds only her own check-ins. */
  async aCorrectionChecked(organizationId: string, userId: string, message: string, askKey?: string, onlyToMoveADay = false): Promise<(TheCorrectionChecked & { written: AChangeWritten[]; reply: string }) | null> {
    const since = new Date();
    const record = await this.whatTheRecordHoldsFor(organizationId, userId, askKey).catch(() => null);
    if (!record) return null;
    const checked = await checkTheCorrection(this.engine as any, this.prompts as any, message, record).catch(() => null);
    if (!checked) return null;
    /* Asked to move a day, and no promise of theirs is the one meant: nothing is written, so nobody reads that a day was "put down" as moved while it stands (31 December 2026). */
    if (onlyToMoveADay && checked.verdict !== 'already_held' && !checked.promises.some((p) => p.nowIs === 'OPEN' && p.due)) return null;
    /*
     * HER WORDS GO THROUGH THE SAME OWNERS A CHECK-IN'S WORDS GO THROUGH (retest 21, D-02-R21-01). A wait ends, or is reworded, only by its one
     * reading (clearTheWaitsTheRecordEnds), with what she said read as one more line; a wait named wrongly is reworded there, never ended (D-12-R22-02).
     */
    const written: AChangeWritten[] = [
      ...await this.theWaitsACorrectionChanges(organizationId, userId, message).catch(() => [] as AChangeWritten[]),
      ...await this.putTheCorrectionOnRecord(record, checked, userId, message).catch(() => [] as AChangeWritten[]),
    ];
    /* AND THE ITEMS ARE READ AGAIN BEFORE THE REPLY (R13-10; fix round 25, D-02-R25-05; fix round 26, M: D-03-R26-01). A correction is a line
       about the thing it is about: in each check-in they are in, the items are read again from what was said on no check-in (the news), and
       what that read changed is a change written, so the reply never says nothing changed while the read is still moving the item. Only what is
       theirs is said: what the correction was about, or a detail resting on a line it wrote (fix round 27, AD: D-12-R27-01; retest 31, D-12-R31-02). */
    const places = (((await Promise.resolve((this.prisma as any).groundParticipant?.findMany?.({ where: { userId, leftAt: null, ground: await this.theCheckInsReadHere(organizationId) }, select: { id: true, groundId: true } })).catch(() => [])) ?? []) as any[]);
    const grounds = [...new Set(places.map((x) => String(x.groundId)))];
    const theItems = (): Promise<AnItemAsKept[]> => Promise.resolve((this.prisma as any).workItem?.findMany?.({ where: { groundId: { in: grounds } }, select: { id: true, name: true, stage: true, fields: true, ground: { select: { label: true } } } })).then((r: any) => r ?? [], () => []);
    const before = await theItems();
    const read: any[] = await Promise.all(grounds.map((g) => Promise.resolve(this.events?.emitAsync?.(GroundworkEvents.RECORD_WRITTEN, { groundId: g, checkInId: null })).catch(() => [])));
    written.push(...whatTheReadOfTheItemsChanged(before, await theItems(), { about: new Set([...checked.items.map((i) => i.id), ...checked.news.map((n) => n.about)]), since }));
    const notWritten = whatTheCheckFoundAndDidNotWrite(checked, written, record);
    const reply = await theReplyToACorrection(this.engine as any, this.prompts as any, { firstName: record.firstName, message, verdict: checked.verdict, found: checked.found, written, notWritten, runBy: record.runBy });
    /* Then every writer hears it, whatever the verdict: the story, the risks and the week whose facts moved are written again at once (D-20-R25-03). */
    const heard = { participantId: null, words: `${record.firstName} corrected something Groundwork said: "${String(message).slice(0, 600)}". Checked against the record, ${checked.verdict === 'backed' ? 'it holds' : 'it is not shown yet'}. ${String(checked.found ?? '').trim()}${written.length ? ` This was changed. ${written.map((c) => c.said).join(' ')}` : ''}`, on: new Date() };
    /* Once what follows from the items (the promises, the proof) is read, never before it, and never with the reply waiting on it (D-03-R30-02). */
    void Promise.all(read.flat().map((r) => r?.follows)).then(() => { for (const g of grounds) void theRecordChanged(g, heard); });
    return { ...checked, written, reply };
  }

  /**
   * The waits her words end, and those whose purpose they reword, by the one reading of waits, with what she said read as one more line: each
   * as a change written, with who waits on whom and what it was for before and is for now.
   */
  private async theWaitsACorrectionChanges(organizationId: string, userId: string, message: string): Promise<AChangeWritten[]> {
    const db = this.prisma as any;
    const place = await Promise.resolve(db.groundParticipant?.findFirst?.({ where: { userId, ground: await this.theCheckInsReadHere(organizationId) }, select: { groundId: true, user: { select: { firstName: true } } } })).catch(() => null);
    if (!place?.groundId) return [];
    const person = { select: { userId: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } } };
    const before: any[] = ((await Promise.resolve(db.groundDependency?.findMany?.({
      where: theOpenWaits({ ground: await this.theCheckInsReadHere(organizationId) }),
      select: { id: true, what: true, onLabel: true, fromParticipant: person, onParticipant: person },
    })).catch(() => [])) ?? []) as any[];
    const over = await clearTheWaitsTheRecordEnds(db, this.engine as any, this.prompts as any, place.groundId, [{
      id: 'correction', who: String(place.user?.firstName ?? 'They'), kind: 'correction', where: 'what they told Groundwork',
      on: new Date(), text: String(message).slice(0, 600), byUserId: userId,
    }]);
    const named = (p: any, you: string) => (p?.userId === userId ? you : [p?.user?.firstName, p?.user?.lastName].filter(Boolean).join(' ') || String(p?.nameGiven ?? '').trim() || 'somebody');
    const theWait = (id: string) => {
      const w = before.find((x) => x.id === id);
      if (!w) return null;
      const waiter = named(w.fromParticipant, 'you');
      const on = w.onParticipant ? named(w.onParticipant, 'you') : (String(w.onLabel ?? '').trim() || 'somebody outside the team');
      return { waiter, on, what: String(w.what ?? '') };
    };
    const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    const changes: AChangeWritten[] = [];
    for (const o of over ?? []) {
      const w = theWait(o.id);
      if (w) changes.push({ id: o.id, what: `${cap(w.waiter)} waiting on ${w.on} for ${w.what}`, before: null, now: null, said: `${cap(w.waiter)} ${w.waiter === 'you' ? 'are' : 'is'} no longer waiting on ${w.on} for ${w.what}.` });
    }
    for (const r of over?.reworded ?? []) {
      const w = theWait(r.id);
      if (w) changes.push({ id: r.id, what: `${cap(w.waiter)} waiting on ${w.on}, still open`, before: w.what, now: r.what, said: `${cap(w.waiter)} ${w.waiter === 'you' ? 'are' : 'is'} still waiting on ${w.on}, now for ${r.what}.` });
    }
    return changes;
  }

  /**
   * A correction changes the record itself, so every page reads the new thing. Only ids the check was handed, and only on "backed", except a
   * line kept as unproven. Each write returns the row it changed, with what it said before and says now; a write that changed nothing returns nothing.
   *
   * EVERYTHING IT SETTLES (Halden round 3, group 8; "once fixed stays fixed"): every line it is about (a disagreement it settles among
   * them), every promise, every line that is not true, and every item it shows at a new stage or by a new name.
   */
  private async putTheCorrectionOnRecord(record: WhatTheRecordHolds, checked: TheCorrectionChecked, userId: string | null = null, words: string | null = null): Promise<AChangeWritten[]> {
    const db = this.prisma as any;
    const now = new Date();
    const backed = checked.verdict === 'backed';
    const out: AChangeWritten[] = [];
    const whose = (who: string, checkIn: string, on: string) => `${who === 'You' ? 'Your line' : `${who}'s line`} in ${checkIn}${on ? ` on ${on}` : ''}`;
    /*
     * EACH CHANGE IS A ROW WRITTEN IN THIS TURN, WITH THE WORDS IT HAD AND HAS (retest 23, D-12-R23-03). Grace was told three lines of hers now said
     * they were withdrawn, from the lines the check judged, where one of them had been replaced two days before and nothing about it was written.
     * Backed, the change is each record line replaced, as it read and as it reads now; unproven, it is what was kept beside the line.
     */
    for (const line of checked.lines) {
      const [checkInId, itemId] = line.id.split('#');
      const f = (record.facts ?? []).find((x) => x.id === line.id);
      const kept = f ? await keepTheCorrectionOnItsItem(db, { checkInId, itemId, nowSays: line.nowSays, backed, by: userId ?? null, on: now, kind: line.kind }).catch(() => null) : null;
      if (!f || !kept) continue;
      const it = whose(f.who, f.checkIn ?? 'a check-in', f.on);
      if (!backed) out.push({ id: line.id, what: `${it}, kept beside it as not yet proven`, before: f.says, now: line.nowSays, said: `Beside ${it.charAt(0).toLowerCase()}${it.slice(1)}, I have kept that you say "${line.nowSays}", as not yet proven.` });
      for (const r of kept.replaced) out.push({ id: line.id, what: it, before: r.before, now: r.now, said: `${it} now says "${r.now}".` });
    }
    if (!backed) return out;
    /* What the lead says is settled in a check-in he runs: kept on its item, settled by him on this day, and that person's record read again. */
    const readAgain = new Map<string, { groundId: string; participantId: string }>();
    for (const id of checked.settled) {
      const [checkInId, itemId] = id.split('#');
      const a = (record.asks ?? []).find((x) => x.id === id);
      const settledFor = await keepItSettledByTheLead(db, { checkInId, itemId, who: record.firstName, by: userId, on: now }).catch(() => null);
      if (!settledFor || !a) continue;
      readAgain.set(settledFor.participantId, settledFor);
      out.push({ id, what: `${a.who}'s open point in ${a.checkIn}`, before: a.says, now: null, said: `${a.who}'s open point in ${a.checkIn} is settled, and nobody will be asked about it again.` });
    }
    for (const w of readAgain.values()) await theirRecordAcrossTimeReadAgain(db, w.groundId, w.participantId).catch(() => undefined);
    /* A line she received is confirmed by her through the confirmation's one owner, which also sets how the line stands (D-04-R3-01). */
    for (const id of checked.received) {
      const line = (record.received ?? []).find((l) => l.id === id);
      if (line && await confirmTheLine(db, { lineId: id, byParticipantId: line.byParticipantId, on: now }).then(() => true, () => false)) {
        out.push({ id, what: `${line.who}'s line "${line.says}" in ${line.checkIn}`, before: null, now: null, said: `${line.who}'s line "${line.says}" in ${line.checkIn} now shows you confirmed it.` });
      }
    }
    for (const settled of checked.promises) {
      const p = record.promises.find((x) => x.id === settled.id);
      /* A copy of another promise of theirs is folded into it: kept once, never counted, never called off (retest 42, D-03-R42-01). */
      const keptOnce = settled.sameAs ? record.promises.find((x) => x.id === settled.sameAs) : null;
      if (p && keptOnce && p.table === 'commitment' && keptOnce.table === 'commitment') {
        if (!await foldACopyIntoItsPromise(this.prisma, p.id, keptOnce.id).catch(() => false)) continue;
        out.push({ id: p.id, what: `Your promise "${p.text}" in ${p.checkIn}`, before: null, now: null, said: `"${p.text}" was the same promise as "${keptOnce.text}", so it is now kept once.` });
        continue;
      }
      const open = settled.nowIs === 'OPEN';
      const settledOn = open ? now : settled.on ?? now;
      if (!p || !await settleAPromiseByACorrection(this.prisma, { id: p.id, table: p.table, nowIs: settled.nowIs, words, byUserId: userId, dueOn: open ? settled.due ?? null : null, says: open ? settled.says ?? null : null }, settledOn).catch(() => 0)) continue;
      const it = `${p.who ? `${p.who}'s promise` : 'Your promise'} "${p.text}" in ${p.checkIn}`;
      if (open && settled.due) { out.push({ id: p.id, what: it, before: null, now: null, said: `${it} is now due by ${theDay(settled.due, now)}.` }); continue; }
      const is = settled.nowIs === 'DONE' ? 'done' : settled.nowIs === 'DROPPED' ? 'called off' : open ? 'open again, still to do' : 'not done';
      const onTheDay = settled.on && !open ? ` on ${aDaySaidInFull(settled.on)}` : '';
      out.push({ id: p.id, what: it, before: null, now: null, said: `${it} is now marked ${is}${onTheDay}.` });
    }
    /* How their work stands now is a new line about it, beside what they said before, never in its place (D-03-R23-01). */
    for (const n of checked.news) {
      const line = await aLineOfNewsWritten(db, { about: n.about, says: n.says, kind: n.kind, userId, on: now }).catch(() => null);
      if (!line) continue;
      out.push({ id: `news:${n.about}`, what: `A new line on your record in ${line.checkIn}, beside what you said before`, before: null, now: n.says, said: `I have added a new line to your record in ${line.checkIn}. It says "${n.says}"` });
    }
    /* Only a line that still stands is taken off, and only that is said: Ruth was told her photo line was taken off the record, a line this
       same correction had just replaced, which nobody read any more (fix round 27, AD: D-12-R27-01). */
    for (const id of checked.linesOff) {
      const l = record.lines.find((x) => x.id === id);
      if (!l || !(await db.recordEntry.updateMany({ where: { id, disputedAt: null, replacedAt: null }, data: { disputedAt: now } }).catch(() => null))?.count) continue;
      out.push({ id, what: `Your line in ${l.checkIn} on ${l.on}`, before: l.text, now: null, said: `Your line "${l.text}" in ${l.checkIn} is taken out.` });
    }
    /* A promise whose line they took back or replaced goes with it, by the one owner of that (retest 22, D-12-R22-04): Grace's promise to
       forward the 11,200 quote she withdrew stayed open on the pump board. */
    if (userId) {
      const theirs: any[] = ((await Promise.resolve(db.groundParticipant?.findMany?.({ where: { userId }, select: { groundId: true } })).catch(() => [])) ?? []) as any[];
      for (const g of new Set(theirs.map((p) => String(p.groundId)))) {
        for (const p of await thePromisesOfReplacedLinesGo(db, { groundId: g }).catch(() => [] as { id: string; text: string }[])) {
          out.push({ id: p.id, what: `The promise "${p.text}"`, before: null, now: null, said: `The promise "${p.text}" is closed, because the line it rested on was taken back.` });
        }
      }
    }
    /*
     * What Groundwork read wrong from a file they sent is put right on the file, which every reader of it reads first (the 19 December demo
     * recording, F4.D5). And it is one of the changes written, so the reply says it (recording 18, F4.D5): written but never handed to the
     * reply, Tunde's letter was put right to 14 October 2026 while he read "I have not changed anything".
     */
    for (const d of checked.documents ?? []) {
      if (!(await keepACorrectionOnTheDocument(db, { documentId: d.id.replace(/^file-/, ''), says: d.nowSays, by: userId, on: now }).catch(() => false))) continue;
      const file = record.documents.find((x) => x.id === d.id)?.name ?? 'the file you sent';
      out.push({ id: d.id, what: `What I read from "${file}"`, before: null, now: d.nowSays, said: `I have put right what I read from "${file}". ${d.nowSays}` });
    }
    /* A wait ends only through the one reading of waits, with the correction read as one more line (theWaitsACorrectionChanges), never by the check naming it (U2). */
    /* An item it shows at a new stage is put there, with the day, as a check-in would put it (a-deals-stages-are-kept). */
    for (const it of checked.items) {
      const mine = (record.items ?? []).find((x) => x.id === it.id);
      if (!mine) continue;
      /* An item the lead takes off goes through the board's one item writer, as her own take-off on the board does (D-08-R23-02). */
      if (it.off) {
        if (!mine.groundId || !userId) continue;
        const done = await this.board.deleteWorkItem(mine.groundId, it.id, userId).then(() => true, () => false);
        if (done) out.push({ id: it.id, what: `${mine.kind ? `The ${mine.kind}` : 'The item'} "${mine.name}" in ${mine.checkIn}`, before: null, now: null, said: `${mine.kind ? `The ${mine.kind}` : 'The item'} "${mine.name}" is taken off the board of ${mine.checkIn}.` });
        continue;
      }
      if (it.stage) {
        const row = await Promise.resolve(db.workItem?.findUnique?.({ where: { id: it.id }, select: { fields: true, stage: true } })).catch(() => null);
        const fields = withTheStageKept(row?.fields ?? null, it.stage, now, 'check-in', { stage: row?.stage ?? null, since: null });
        const stands = whereItStands(fields) ?? it.stage;
        const done = await Promise.resolve(db.workItem.update({ where: { id: it.id }, data: { stage: stands, fields } })).then(() => true, () => false);
        if (done && stands === it.stage) out.push({ id: it.id, what: `"${mine.name}" in ${mine.checkIn}`, before: null, now: null, said: `"${mine.name}" in ${mine.checkIn} is now at ${it.stage}.` });
      }
      /* A name or keeper the lead corrects goes through the board's one item writer, as her own change on the board does, so no later reading
         takes it back (what-the-lead-set-stays-set) and the risks are read again (D-08-R22-01). It counts only where it was written. */
      if ((it.name || it.keeper) && mine.groundId && userId) {
        const done = await this.board.updateWorkItem(mine.groundId, it.id, userId, { ...(it.name ? { name: it.name } : {}), ...(it.keeper ? { ownerParticipantId: it.keeper } : {}) }).then(() => true, () => false);
        const keeper = it.keeper ? (record.people ?? []).find((p) => p.id === it.keeper)?.name ?? null : null;
        const kind = mine.kind ? `The ${mine.kind}` : 'The item';
        if (done && it.name) out.push({ id: it.id, what: `${kind} in ${mine.checkIn}`, before: mine.name, now: it.name, said: `${kind} "${mine.name}" in ${mine.checkIn} is now called "${it.name}".` });
        if (done && keeper) out.push({ id: it.id, what: `Who keeps "${it.name ?? mine.name}" in ${mine.checkIn}`, before: mine.keeper ?? 'nobody', now: keeper, said: `"${it.name ?? mine.name}" in ${mine.checkIn} is now kept by ${keeper}.` });
      }
    }
    return out;
  }

  /**
   * "HELP ME THINK IT THROUGH" (week 19; D-09-R5-03 and D-08-R5-01). See think-it-through.ts. Writes nothing. The model is given only
   * what this reader may already read, for every reader: the running check-ins they run or are in, each with its name, what it is for
   * as they are told it, and what its latest round serves to them; their own targets and commitments; and the Desk. Every figure and
   * name in what it returns is checked against that before anything is shown.
   */
  private async thinkItThrough(organizationId: string, personId: string, who: string | null, userId: string | null, message: string): Promise<Reply> {
    const lane = 'think_it_through';
    const question = whatToThinkAbout(message);
    if (!question) return rules(lane, text(WHAT_TO_THINK_ABOUT));

    const record: string[] = [];
    const truth: any = await this.truth.forPerson(organizationId, personId).catch(() => null);
    for (const o of truth?.objectives?.value ?? []) {
      const bits = [`Your target "${o.title}"`];
      if (o.target) bits.push(`is ${o.target}`);
      if (o.dueDate) bits.push(`and is due ${whenItWas(new Date(o.dueDate), 'dayAndMonthLong')}`);
      record.push(bits.join(' ') + (o.justification ? `. The reason written down is that ${String(o.justification).trim().replace(/[.]+$/, '')}.` : '.'));
    }
    for (const c of truth?.commitments?.value ?? []) {
      if (c.state && c.state !== 'OPEN') continue;
      record.push(`You have committed to "${c.text}"${c.dueSaid ? `, which you said is due ${c.dueSaid}` : ''}.`);
    }

    if (userId) for (const d of await this.whatTheyAskedForAndSaid(organizationId, who, userId)) record.push(`${d.fileName}\n${d.content}`);

    /* The running check-ins they run or are in, through the walls every other read uses: which they may read (checkInsTheyMayRead), what it is for as they are told it, and what the latest round serves to them. */
    const checkIns: string[] = [];
    let runsOne = false;
    if (userId) {
      try {
        const membership = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null);
        const db = await this.theCheckInsItMayRead(organizationId);
        const theirs = (await checkInsTheyMayRead(db, { userId, organizationId, role: membership?.role ?? 'MEMBER' }))
          .filter((g: any) => g.initiatorId === userId || (g.participants ?? []).some((p: any) => p.userId === userId));
        const ids = new Set(theirs.map((g: any) => g.id));
        const running: any[] = ids.size
          ? ((await db.ground.findMany({
            where: { id: { in: [...ids] }, organizationId, status: { notIn: A_GROUND_IS_OVER } },
            select: { id: true, label: true, initiatorId: true, brief: true, toldToParticipants: true, scenario: true },
            orderBy: { createdAt: 'desc' },
          })) ?? []).filter((g: any) => ids.has(g.id))
          : [];
        const me: any = (await (this.prisma as any).user?.findUnique?.({ where: { id: userId }, select: { firstName: true, lastName: true } })?.catch?.(() => null)) ?? null;
        runsOne = membership?.role === 'ADMIN' || running.some((g) => g.initiatorId === userId);
        /* Every one of them, with what its latest round serves to them: only the seven newest were read, so what a team said when an earlier manager started never reached the model (D-08-R6-01). */
        const eachOne = await Promise.all(running.map(async (g: any) => {
          const lines: string[] = [];
          const runsIt = g.initiatorId === userId;
          const forWhat = ((runsIt ? theBriefAsTheLeadReadsIt(g.brief) : theirOwnFirstNameAsYour(whatSomeoneWhoDoesNotRunItReads(g, me), me?.firstName ?? null)) ?? '').trim();
          lines.push(`${runsIt ? 'You run' : 'You are in'} the check-in "${g.label}".${forWhat ? ` What it is for, as you are told it. ${forWhat.replace(/[.!?]*$/, '.')}` : ''}`);
          if (!this.reports) return lines;
          const [round] = await latestRounds(this.prisma as any, g.id).catch(() => [] as any[]);
          if (!round) { lines.push(`Nobody has answered "${g.label}" yet.`); return lines; }
          let served: any;
          try { served = await this.reports.sessionReport(g.id, round.sessionNumber, userId, organizationId); } catch { return lines; }
          for (const row of (Array.isArray(served?.whatEachPersonSaid) ? served.whatEachPersonSaid : []).slice(0, 6)) {
            if (typeof row?.who !== 'string') continue;
            const said = (Array.isArray(row?.lines) ? row.lines : []).filter((l: unknown) => typeof l === 'string' && l.trim()).slice(0, 3);
            const inOurWords = typeof row?.saying === 'string' && row.saying !== WHAT_THEY_SAID_OPENS_WHEN_SHARED ? row.saying.trim() : '';
            if (said.length) lines.push(`In the latest round of "${g.label}", ${row.isYou ? 'you' : row.who} said ${said.map((l: string) => `"${l.trim()}"`).join(' and ')}.`);
            else if (inOurWords) lines.push(`In the latest round of "${g.label}", this is what ${row.who} said, in Groundwork's own words. ${inOurWords}`);
          }
          return lines;
        }));
        checkIns.push(...eachOne.flat());
      } catch (err: any) {
        this.logger.warn(`Think it through could not read the check-ins: ${err?.message}`);
      }
    }

    /* The Desk, by the same read that answers a question from the documents. */
    const desk: string[] = [];
    if (who) {
      const { cards } = await this.knowledge.retrieve(organizationId, who, question).catch(() => ({ cards: [] as any[] }));
      for (const c of (cards as any[]).slice(0, 4)) desk.push(`The Desk document "${aReadableTitle(String(c.title).split(' - ')[0])}" says this. ${String(c.body).slice(0, 800)}`);
    }

    const version = await this.prompts?.getActive(THINK_IT_THROUGH_PROMPT_KEY).catch(() => null);
    let result: any = null;
    try {
      result = await this.engine.extract(version?.content ?? THINK_IT_THROUGH_PROMPT, [{ role: 'user', content: thePromptFor(question, { checkIns, record, desk }) }], THINK_IT_THROUGH_SCHEMA as any, { anAnswer: true });
    } catch (err: any) {
      this.logger.warn(`Think it through unavailable: ${err?.message}`);
    }
    if (!result) throw new NotReachedNow('The model');

    const advice = theAdviceThatStays(result, [message, ...checkIns, ...record, ...desk].join('\n'));
    if (!advice) return rules(lane, text(NOT_ENOUGH_TO_GO_ON));
    const said = theAdviceSaid(advice, { aCheckInWouldHelp: result.aCheckInWouldHelp === true && runsOne });
    return { blocks: [text(said)], composedBy: 'model', lane, promptVersionId: version?.id ?? null };
  }

  /**
   * THE ANSWER IS ALREADY CORRECT BEFORE THIS RUNS. This only changes how it sounds.
   *
   * One model call, and a failure of any kind - off, unreachable, slow, or a reply that fails the
   * checks - ships the draft. The person gets the true answer either way; only the wording and the
   * `composedBy` stamp differ, and the stamp is why that is honest rather than hidden.
   */
  private async compose(reply: Reply, mustKeep: string[] = []): Promise<Reply> {
    /*
     * NEVER THE "I CANNOT ANSWER THAT" SENTENCE (release check, 7 October 2026). Lanes such as "who is" fall back to it, and the
     * composer turned 'I cannot answer that one yet. Here is what I can do with "behind on Sales team, Q4".' into "You are behind on
     * the Sales team's Q4 work." for the lead, a member, somebody held for a seat and a lead the board refuses: a verdict about the
     * reader that nothing on record says. It passed every check, because every word was in the draft. The default lane already leaves
     * this sentence alone for the same reason.
     */
    if (reply.lane === 'unplaced') return reply;
    const first = reply.blocks[0];
    if (!first || first.type !== 'text') return reply;
    const draft = first.body;

    try {
      const composed = await this.engine.respond(STYLE, [{ role: 'user', content: composePrompt(draft) }]);
      if (!safeToUse(draft, composed, mustKeep)) {
        this.logger.warn(`Composition refused for lane ${reply.lane}; shipping the draft.`);
        return reply;
      }
      return {
        ...reply,
        blocks: [text(composed.trim()), ...reply.blocks.slice(1)],
        composedBy: 'model',
        styleVersion: STYLE_VERSION,
      };
    } catch (err: any) {
      /* An outage must not cost somebody their answer. */
      this.logger.warn(`Composition unavailable for lane ${reply.lane}: ${err?.message}`);
      return reply;
    }
  }



  /**
   * WHO IS WAITING ON WHOM, FROM THE RECORD, AS SENTENCES. Null when nothing waits either way, so "what is stuck" and "where am I needed" can say
   * it beside what Today holds rather than in place of it: Amani's "whats stuck" read only "Your own report for Sales team, Q4", and nothing about
   * her wait on Baraka, once her own report was ready (release test of 22 November 2026, #44 and #13).
   */
  private async theWaitsSaid(organizationId: string, who: string | null, userId: string | null = null): Promise<string | null> {
    const readerIsAdmin = !!userId && await this.isAnAdminHere(organizationId, userId);
    const { waiting, waitedOn } = await this.board.waitingAcrossTheOrg(organizationId, undefined, await this.theBoardLeavesOut(organizationId));

    const person = who
      ? await this.prisma.person.findFirst({
          where: { organizationId, externalId: who },
          select: { email: true },
        })
      : null;
    const key = person?.email?.toLowerCase() ?? null;

    const mine = key ? waiting.filter((w) => w.fromPersonKey === key) : [];
    const onMe = key ? (waitedOn.find((p) => p.personKey === key)?.waiting ?? []) : [];
    /*
     * `escalatedAt` and `triedSaid` ride on each wait now (3 October 2026) and are left out of this answer
     * on purpose: it says who waits on whom and for what. Whether a wait was taken further is said only to
     * whoever runs that check-in, in "where am I needed" (whoNeedsYouThisWeek).
     */

    if (!mine.length && !onMe.length) return null;

    /*
     * The day it began is stated rather than turned into a word. "Long overdue" is a judgement the
     * record cannot support - it does not know what a reasonable wait is for any of these - and "since
     * 10 September" is a fact the reader can weigh for themselves. It is the day, not a count of days,
     * so the answer reads the same at any hour (request 117, part 9).
     */
    /*
     * THE DRAFT NAMES THE STATUS, BECAUSE A GAP IS WHAT THE MODEL FILLS.
     *
     * The first version left severity out and the composer supplied it - a WAITING handoff came back
     * as "has been blocked for 2 days". That distinction is load-bearing here: the quick read counts
     * only BLOCKING, and the decisions list promotes only BLOCKING, labelled as something nobody can
     * move past. Instructing the composer not to embellish would not have helped, and cutting it off
     * from the model would have traded a better sentence for a bug left in place. Stating the status
     * leaves nothing to invent.
     *
     * EACH ONE A FULL SENTENCE, WITH A NAME (3 October 2026). This opened "Waiting on you:" and each
     * line was "- the price list (Sales team, Q3) - waiting, 22 days", with nobody in it. The person
     * waiting is named only where this reader may read their name, else "somebody in <the check-in>",
     * and never by their address (the-person-waiting-by-name.ts).
     */
    const clock = theRecordsClock(waiting.map((w) => w.createdAt as any), new Date());
    const day = (w: (typeof waiting)[number], who: string) => theDayInItsSentence(theDayOfAWait(w as any, (d) => theDayItBegan(d, clock)), who);
    const where = (w: (typeof waiting)[number]) => (w.groundLabel?.trim() ? `, in the check-in ${w.groundLabel.trim()}` : '');
    const onYou = (w: (typeof waiting)[number]) => {
      const named = thePersonWaitingAsTheyRead(w, key, { readerIsAdmin });
      const who = atTheStartOfASentence(named);
      /* "Somebody in Sales team, Q3" already says where; it is not said twice. */
      const inIt = named === somebodyIn(w.groundLabel) ? '' : where(w);
      const { since, told } = day(w, who);
      return w.status === DependencyStatus.BLOCKING
        ? `${who} says they cannot go on without ${w.what}, and has been waiting on you for it${since}${inIt}.${told}`
        : `${who} has been waiting on you for ${w.what}${since}${inIt}.${told}`;
    };
    /* Whom they said they wait on, in their own words ("Baraka"): theirs to read, as they said it. */
    const fromWhom = (w: (typeof waiting)[number]) => (String((w as any).onLabel ?? '').trim() ? ` from ${String((w as any).onLabel).trim()}` : '');
    const yours = (w: (typeof waiting)[number]) => {
      const { since, told } = day(w, 'You');
      return w.status === DependencyStatus.BLOCKING
        ? `You said you cannot go on without ${w.what}${fromWhom(w)}, and you have been waiting for it${since}${where(w)}.${told}`
        : `You have been waiting for ${w.what}${fromWhom(w)}${since}${where(w)}.${told}`;
    };
    const aList = (lines: string[]) => (lines.length === 1 ? lines[0] : lines.map((l) => `- ${l}`).join('\n'));

    const parts: string[] = [];
    if (onMe.length) {
      parts.push(
        `${onMe.length > 1 ? 'Other people have said they are waiting on you for these things.\n' : ''}${aList(onMe.map(onYou))}\n\n`
        + 'That is from what other people said about their own work, not from anyone assigning it to you.',
      );
    }
    if (mine.length) {
      parts.push(`${mine.length > 1 ? 'You have said you are waiting for these things.\n' : ''}${aList(mine.map(yours))}`);
    }
    return parts.join('\n\n');
  }


  /** The team's goals on a check-in as this person's own board serves them (BoardService.get, as them): the one source for what the team is aiming for. */
  private theTeamsGoalsAsTheirBoardShowsThem(userId: string | null): (groundId: string) => Promise<string[]> {
    return async (groundId) => {
      if (!userId) return [];
      const board: any = await this.board.get(groundId, userId).catch(() => null);
      if (!board || board.renders === false) return [];
      return ((board.objectives ?? []) as any[]).filter((o) => !o.ownerParticipantId && String(o.name ?? '').trim()).map((o) => String(o.name));
    };
  }




  /**
   * ONE THING FIRST, AND WHY (week 17). Read as the person asking and nobody else: their own
   * commitments and to-dos, and what is waiting on them. See what-to-do-next.ts.
   */
  /** Who is asking about the company, with their standing in this organisation, as the Company page asks it. */
  private async readerOfTheCompany(organizationId: string, userId: string | null) {
    const m = userId ? await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null) : null;
    const u = userId ? await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } }).catch(() => null) : null;
    return { userId, email: u?.email ?? '', organizationId, role: m?.role ?? 'MEMBER' };
  }


  /**
   * THE CHECK-INS ASK GROUNDWORK MAY READ FOR THIS QUESTION (decision 82, item 7). In the app, all of
   * them, as before. On WhatsApp, never one kept in the app: the query never selects it.
   */
  private async theCheckInsItMayRead(organizationId: string): Promise<any> {
    const kept = await keptInTheApp(this.prisma as any, organizationId);
    if (!kept.size) return this.prisma as any;
    const prisma = this.prisma as any;
    return {
      ground: {
        findMany: (args: any) => prisma.ground.findMany({ ...args, where: { ...(args?.where ?? {}), AND: [...(args?.where?.AND ?? []), notAKeptCheckIn(kept)] } }),
        /* One check-in, for the one count of its round: never one kept in the app. */
        findUnique: (args: any) => (mayBeRead(kept, args?.where?.id) ? prisma.ground.findUnique(args) : Promise.resolve(null)),
      },
      checkIn: { findMany: (args: any) => prisma.checkIn.findMany({ ...args, where: { ...(args?.where ?? {}), AND: [...(args?.where?.AND ?? []), { ground: notAKeptCheckIn(kept) }] } }) },
      person: { findMany: (args: any) => prisma.person.findMany(args) },
      /* Who holds the chief executive and finance duties, for whoever reads by theirs (readsTheOrganisationByDuty). */
      organizationSuite: prisma.organizationSuite,
      organizationMembership: prisma.organizationMembership,
    };
  }

  /** The check-ins of this organisation a question may read here: on WhatsApp, never one its lead keeps in the app (decision 82, item 7). */
  private async theCheckInsReadHere(organizationId: string) {
    return { organizationId, ...notAKeptCheckIn(await keptInTheApp(this.prisma as any, organizationId)) };
  }

  /** A participant's `groundId` that is not a check-in kept in the app. Nothing in the app. */
  private notInAKeptCheckIn(kept: Set<string>): { groundId?: { notIn: string[] } | { in: string[] } } {
    const id = notAKeptCheckIn(kept).id;
    return id ? { groundId: id } : {};
  }

  /** The served report, refused for a check-in kept in the app when the question came in on WhatsApp. */
  private async theReportsItMayRead(organizationId: string): Promise<any> {
    const kept = await keptInTheApp(this.prisma as any, organizationId);
    if (!this.reports || !kept.size) return this.reports as any;
    const reports = this.reports;
    return {
      sessionReport: (groundId: string, sessionNumber: number, userId: string, orgId?: string) => (mayBeRead(kept, groundId)
        ? reports.sessionReport(groundId, sessionNumber, userId, orgId)
        : Promise.reject(new Error('This check-in is kept in the Groundwork app.'))),
    };
  }

  /**
   * THE CHECK-INS THE BOARD'S READS LEAVE OUT for this question (decision 82, item 7): none in the
   * app; on WhatsApp, every check-in kept in the app. The board leaves them out in its own query,
   * before it merges alike waits across check-ins, so a kept wait never lends its words to one that
   * is said. Nothing is read and then hidden.
   */
  private async theBoardLeavesOut(organizationId: string): Promise<{ leaveOut: Set<string> }> {
    return { leaveOut: await keptInTheApp(this.prisma as any, organizationId) };
  }


  /** The answer, then where it came from as a block the panel can link. No sentence about the source under the answer (R14-6). */
  private withItsSource(reply: Reply, source: SourceBlock): Reply {
    return reply.blocks[0]?.type === 'text' ? { ...reply, blocks: [...reply.blocks, source] } : reply;
  }



  /**
   * "HOW WE WORK HERE", ANSWERED FROM WHAT THE ORGANISATION HAS ACTUALLY DECIDED.
   *
   * Not a hand-written FAQ that drifts, and not the model's general knowledge about how companies
   * usually do expenses. Their own cards or nothing - and nothing is a real answer here, because
   * the alternative is an assistant confidently describing a policy this company does not have.
   *
   * The card body is quoted rather than summarised. A policy paraphrased is a policy changed, and
   * somebody acting on the paraphrase has been told something nobody wrote.
   */
  private async howWeWork(organizationId: string, who: string | null, topic: string, userId: string | null = null, question = topic): Promise<Reply> {
    if (!who) return rules('how_we_work', text('I cannot look that up without knowing who you are.'));

    /* The topic, not the sentence: "how do I swap" scores against nothing and drags the rest down. */
    const { cards, truncated } = await this.knowledge.retrieve(organizationId, who, topic);
    /*
     * WHAT A LEAD CONFIRMED IS TRUE OF THE WHOLE COMPANY (week 20), for the people who may read it: an
     * admin, a lead, and anybody who runs a check-in. It is said as what the organisation has kept,
     * never as anybody's account and never with who said it.
     */
    const kept = await this.keptThatMatches(organizationId, who, topic);
    if (!cards.length && !kept.length) {
      /* Nothing on the Desk: the question is answered from everything this reader may read (D-150), which holds the rules saved in Groundwork as
         each suite serves them to this reader, such as the time sheet rules and who can reopen a locked week. The gate was the set-up read of the
         rules, which only an admin or the duty holder may make, so every other reader was told nothing was written down (D-15-R5-01). */
      if (userId) return this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, question);
      return rules('how_we_work', text('Your organisation has not written anything down about that here. If it should have, whoever set Groundwork up can add it.'));
    }

    /* Answered from the Desk in a sentence that names the document (round 2, T4), not the passages pasted under their keys. */
    const answered = cards.length ? await answerFromTheDesk({ prisma: this.prisma, engine: this.engine as any, knowledge: this.knowledge }, { organizationId, who, question: topic }).catch(() => null) : null;
    const parts = answered ? [answered] : cards.map((c) => `${aReadableTitle(c.title.split(' - ')[0])}\n${c.body}`);
    if (kept.length) {
      parts.push(`${kept.length === 1 ? 'Your organisation has kept this' : 'Your organisation has kept these'} from a setup conversation.\n${kept.map((k) => `"${k.text.replace(/[.!?]+$/, '')}".`).join('\n')}`);
    }
    if (truncated && !answered) {
      /* Said rather than hidden: somebody acting on a partial policy should know it was partial. */
      parts.push('There is more written down about this than I have shown here.');
    }
    return rules('how_we_work', text(parts.join('\n\n')));
  }

  /** What the organisation has kept that touches a question, for the people who may read it. */
  private async keptThatMatches(organizationId: string, who: string, topic: string) {
    const me = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } }).catch(() => null);
    if (!me?.linkedUserId) return [];
    const m = await this.prisma.organizationMembership.findUnique({
      where: { userId_organizationId: { userId: me.linkedUserId, organizationId } },
      select: { role: true },
    }).catch(() => null);
    if (!(await mayReadWhatIsKept(this.prisma, { userId: me.linkedUserId, organizationId, role: m?.role }).catch(() => false))) return [];
    return keptThatTouches(await keptForTheOrganisation(this.prisma, organizationId).catch(() => []), topic);
  }

  /**
   * PROPOSE. Never on the first turn, and never while another proposal is parked.
   *
   * The first-turn rule is not politeness. Offering to write something down within a second of a
   * stranger opening a panel, before it has answered a single question, is the behaviour that makes
   * somebody decide this thing is going to be a problem.
   */
  /** Something they said they will do, in passing: written down as they said it, and said back as written (aPromiseKeptAsSaid, R9-17). */
  private async maybePropose(organizationId: string, who: string, message: string, groundId: string | null = null): Promise<Reply | null> {
    const said = await this.aPromiseKeptAsSaid(organizationId, who, message, null, groundId);
    return said ? rules('confirm_commitment', text(said)) : null;
  }

  /**
   * STARTING A CHECK-IN BY SAYING SO.
   *
   * The last thing about a check-in that was a button and not a sentence.
   *
   * IT DOES NOT START ANYTHING ITSELF. It works out which of four situations somebody is in and
   * offers the one act that moves them, as a `next_step` the panel performs — same reason the accept
   * line stopped carrying a path: this code cannot know which application it is being read inside,
   * and a customer whose own system has a place for this should be able to use it.
   *
   * Matched by the ADDRESS the invitation went to as well as by the account, because a participant
   * is linked to an account only when somebody accepts. Without that, a person with a session
   * sitting in front of them is told there is nothing.
   */
  /**
   * A DOCUMENT OF THEIRS THAT STILL HAS NUMBERS WAITING ON A YES.
   *
   * Only ever what THIS PERSON'S OWN participant record put on the document: `DocumentsService.
   * whatItHolds` already resolved who may hold which number at read time (their own, and the
   * group's; anybody's only when the uploader is the lead), so nothing about who may set whose
   * number is decided again here - it only reads what is already on `holds.waiting`. Scoped to the
   * chosen check-in when one was chosen (see ask.service.ts `checkTheCheckIn`), and to every check-in
   * this person is on otherwise, most recently read first.
   */
  /** Whether this person added a file of their own in the last fifteen minutes. */
  /**
   * A FILE AND A SPENDING REQUEST, ADDED IN ASK WITHIN FIFTEEN MINUTES OF EACH OTHER, ARE ONE (staging check S13, 4 November 2026). Rita
   * asked to spend in chat and added the receipt there. It was kept with her check-in, the request said nothing of it, and Stella, who
   * approves, could not read it. The newest file she added goes on her newest waiting request that has nothing attached yet, through
   * the same write the payment request form uses (keepWhatWasAttached), so the approver and finance read it with the request. Null when
   * there is no such pair.
   */
  private async aFileGoesWithTheRequest(organizationId: string, userId: string): Promise<{ name: string } | null> {
    const since = new Date(Date.now() - 15 * 60_000);
    const request = await theirNewestWaitingRequest(this.prisma, { organizationId, userId, since });
    if (!request?.id) return null;
    const theirs = await this.prisma.groundParticipant.findMany({ where: { userId, ground: await this.theCheckInsReadHere(organizationId) }, select: { id: true } });
    const [doc] = theirs.length ? await this.prisma.groundDocument.findMany({
      where: { participantId: { in: theirs.map((p) => p.id) }, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 1,
      select: { fileName: true, content: true, createdAt: true },
    }) : [];
    /* Or a file sent on WhatsApp whose caption asked for this request before it existed (what-a-file-is-for.ts): the newer of the two. */
    const held = await this.aFileKeptForARequest(organizationId, userId, since).catch(() => null);
    const file = held && (!doc || !(new Date(doc.createdAt ?? 0).getTime() > new Date(held.at).getTime())) ? { fileName: held.fileName, content: held.words } : doc;
    if (!file) return null;
    await keepWhatWasAttached(this.prisma, { userId, organizationId }, request.id, 'receipt', file.fileName, async () => withoutBankDetails(file.content ?? '').slice(0, 20_000) || null);
    if (held && file.fileName === held.fileName) await this.prisma.assistantProposal.update({ where: { id: held.id }, data: { payload: { ...held.payload, usedFor: request.id } as never } }).catch(() => undefined);
    return { name: file.fileName };
  }

  /** The newest file kept on WhatsApp for a spending request still to come, not yet attached to one. */
  private async aFileKeptForARequest(organizationId: string, userId: string, since: Date): Promise<{ id: string; fileName: string; words: string | null; at: Date; payload: any } | null> {
    const me: any = await Promise.resolve((this.prisma as any).person?.findFirst?.({ where: { organizationId, linkedUserId: userId }, select: { externalId: true } })).catch(() => null);
    if (!me?.externalId) return null;
    const rows: any[] = await Promise.resolve((this.prisma as any).assistantProposal?.findMany?.({
      where: { organizationId, personExternalId: me.externalId, kind: A_FILE_SENT_KIND, state: 'ACCEPTED', createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    })).catch(() => []);
    const row = (Array.isArray(rows) ? rows : []).find((r) => r?.kind === A_FILE_SENT_KIND && (r.payload as any)?.purpose === 'spending' && !(r.payload as any)?.usedFor);
    return row ? { id: row.id, fileName: String(row.payload.fileName), words: row.payload.words ?? null, at: row.createdAt, payload: row.payload } : null;
  }

  private async aFileJustAdded(organizationId: string, personId: string, groundId?: string): Promise<boolean> {
    const person = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { linkedUserId: true } });
    if (!person?.linkedUserId) return false;
    const participants = await this.prisma.groundParticipant.findMany({
      where: { userId: person.linkedUserId, ground: await this.theCheckInsReadHere(organizationId), ...(groundId ? { groundId } : {}) },
      select: { id: true },
    });
    if (!participants.length) return false;
    const [newest] = await this.prisma.groundDocument.findMany({
      where: { participantId: { in: participants.map((p) => p.id) } },
      orderBy: { createdAt: 'desc' },
      take: 1,
      select: { createdAt: true },
    });
    const at = newest?.createdAt ? new Date(newest.createdAt).getTime() : NaN;
    return Number.isFinite(at) && Date.now() - at < 15 * 60_000;
  }

  private async waitingDocumentFor(
    organizationId: string,
    personId: string,
    groundId?: string,
  ): Promise<{ documentId: string; groundId: string; fileName: string; holds: WhatLanded; visibility: string | null; participantId: string | null } | null> {
    const person = await this.prisma.person.findFirst({
      where: { id: personId, organizationId },
      select: { linkedUserId: true },
    });
    if (!person?.linkedUserId) return null;
    const participants = await this.prisma.groundParticipant.findMany({
      where: { userId: person.linkedUserId, ground: await this.theCheckInsReadHere(organizationId), ...(groundId ? { groundId } : {}) },
      select: { id: true, groundId: true },
    });
    if (!participants.length) return null;

    /*
     * ONLY THE DOCUMENT JUST ADDED (26 October 2026). Grace added a photo of an M-Pesa message in Ask and was asked to record the numbers of
     * a PDF she had added earlier: the newest documents with numbers waiting were walked, and the photo, still being read, was skipped.
     * What was just added is the one Ask talks about, or none.
     */
    const docs = await this.prisma.groundDocument.findMany({
      where: { participantId: { in: participants.map((p) => p.id) } },
      orderBy: { createdAt: 'desc' },
      take: 1,
      select: { id: true, fileName: true, holds: true, groundId: true, visibility: true, participantId: true },
    });
    for (const d of docs) {
      const holds = (d.holds ?? {}) as any;
      const waiting: { name: string; target: number; ownerParticipantId: string | null }[] = Array.isArray(holds.waiting) ? holds.waiting : [];
      if (holds.takenAt || !waiting.length) continue;
      return { documentId: d.id, groundId: d.groundId, fileName: d.fileName, holds, visibility: (d as any).visibility ?? null, participantId: (d as any).participantId ?? null };
    }
    return null;
  }

  /**
   * THE LEAD'S LATEST DOCUMENT ON A CHECK-IN THEY RUN, NOT YET TAKEN, WITH ENOUGH IN IT TO BE A DUMP.
   * Only a document the lead put there themselves, and only on a check-in they may set up
   * (`mayOpenSetupChatFor`, the same rule as the setup conversation). The words are cleaned of bank
   * details before anything reads them, as a paste is.
   */
  private async aDocumentToReadWhole(
    organizationId: string,
    personId: string,
    userId: string,
    groundId?: string,
  ): Promise<{ documentId: string; groundId: string; text: string } | null> {
    const mine = await this.prisma.groundParticipant.findMany({
      where: { userId, ground: await this.theCheckInsReadHere(organizationId), ...(groundId ? { groundId } : {}) },
      select: { id: true, groundId: true },
    });
    if (!mine.length) return null;
    const docs = await this.prisma.groundDocument.findMany({
      where: { participantId: { in: mine.map((m) => m.id) } },
      orderBy: { createdAt: 'desc' },
      /* Only the one just added, never an older one in its place (see waitingDocumentFor). */
      take: 1,
      select: { id: true, groundId: true, content: true, holds: true },
    });
    for (const d of docs) {
      const holds = (d.holds ?? {}) as any;
      if (holds.takenAt || holds.wholeAt) continue;
      const text = (withoutBankDetails(d.content ?? '') as string).trim();
      if (!looksLikeADump(text) || text.length > 40_000) continue;
      if (!(await this.grounds.mayOpenSetupChatFor(d.groundId, userId, organizationId).catch(() => false))) continue;
      return { documentId: d.id, groundId: d.groundId, text };
    }
    return null;
  }

  /** The numbers on a document were taken as part of a whole read, so they are not offered again. */
  private async markADocumentTaken(documentId: string): Promise<void> {
    const doc = await this.prisma.groundDocument.findUnique({ where: { id: documentId }, select: { holds: true } }).catch(() => null);
    if (!doc) return;
    const stamp = new Date().toISOString();
    await this.prisma.groundDocument.update({ where: { id: documentId }, data: { holds: { ...((doc.holds ?? {}) as any), takenAt: stamp, wholeAt: stamp } as any } }).catch(() => undefined);
  }

  /**
   * SAYING BACK WHAT A DOCUMENT HOLDS, THE SAME WORDS THE CONTEXT PAGE USES, AND ASKING.
   *
   * `theContextWeHave` is the one place these sentences are written (see what-a-document-holds.ts):
   * every number already says whose it is, by name, or that it is for everybody. Nothing is written
   * until a yes reaches `resolveParkedDocumentNumbers`.
   */
  private async proposeDocumentNumbers(
    organizationId: string,
    who: string,
    waiting: { documentId: string; groundId: string; fileName: string; holds: WhatLanded; visibility?: string | null; participantId?: string | null },
  ): Promise<Reply> {
    /* The yes writes a note everyone reads (writeADocumentsNumbers, addNote), so it is said here first. */
    /* The reader is "you": a number of their own reads "Your target for ...", never their own name. */
    const me = await this.prisma.person.findFirst({ where: { externalId: who, organizationId }, select: { displayName: true } }).catch(() => null);
    const said = theContextWeHave(waiting.holds, {
      willNoteIt: { visibility: waiting.visibility },
      reader: { participantId: waiting.participantId ?? null, name: me?.displayName ?? null },
    });
    /* Cannot happen in practice - `waitingDocumentFor` only returns a document whose `waiting` array
       is non-empty, and that is exactly what makes `theContextWeHave` return something. Guarded
       anyway rather than trusting that link never breaks. */
    if (!said) return rules('add_a_document', text('I could not find anything to say about that document.'));
    const summary = `${said}\n\nShall I record these numbers on this check-in?`;

    const proposal = await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'document_numbers',
        state: 'PARKED',
        summary,
        payload: { documentId: waiting.documentId, groundId: waiting.groundId, fileName: waiting.fileName } as never,
      },
    });
    return {
      lane: 'add_a_document',
      composedBy: 'rules',
      blocks: [text(summary), { type: 'proposal', proposalId: proposal.id, summary }],
    };
  }

  /** The organisation's own name, for the sentences about its handbook. */
  private async organisationNameOf(organizationId: string): Promise<string | null> {
    return (await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }).catch(() => null))?.name ?? null;
  }

  /** The file picker, for a document for the whole organisation. Only ever offered to an admin of it. */
  private async offerADocumentForTheOrganisation(organizationId: string): Promise<Reply> {
    return rules(
      'add_a_document',
      text(OFFER_FOR_THE_ORGANISATION(await this.organisationNameOf(organizationId))),
      {
        type: 'next_step',
        label: 'Choose a file',
        href: '/company',
        kind: 'upload_a_document',
        id: FOR_THE_ORGANISATION,
        context: { forTheOrganisation: 'yes' },
      },
    );
  }

  /**
   * THE EQUIPMENT LIST, BY TELLING GROUNDWORK, as the stock list is kept (the Brightwater demo). The model reads every thing the message puts on
   * the list or changes on it (the-equipment-said.ts); whoever looks after equipment, or an admin, has it written at once by the suite's own
   * writer, which checks them again, and each thing is said back from what was written.
   */
  private async theEquipmentList(organizationId: string, who: string | null, userId: string | null, message: string): Promise<Reply> {
    const lane = 'keep_the_equipment';
    const equipment = this.moduleRef?.get(EquipmentService, { strict: false });
    if (!equipment || !(await equipment.isOn(organizationId))) return rules(lane, whyNot('The equipment list is not switched on for your organisation. An admin can switch it on in Suites.'));
    if (!userId || !(await equipment.mayKeep(organizationId, userId))) return rules(lane, text(ONLY_WHO_LOOKS_AFTER_IT(await equipment.keeperNamed(organizationId))));
    const reader = { organizationId, userId };
    const board = await equipment.board(reader);
    const me = who ? board.people.find((p) => p.id === who)?.name ?? null : null;
    const changes = await readWhatTheEquipmentSays((this.engine as any)?.extract?.bind(this.engine), board.items, message, me);
    if (!changes.length) return rules(lane, text(NOT_READ_FOR_THE_EQUIPMENT));
    return rules(lane, text(whatWasDoneToTheEquipmentSaid(await equipment.applyEquipment(reader, changes, board))));
  }

  /**
   * THE OFFICE STOCK LIST, BY TELLING GROUNDWORK (the 19 December demo recording, issue 10). On WhatsApp, by email or here, and for a stock sheet or a
   * photo of a list (the file's words). The model reads what it means for the list (the-stock-said.ts); the keeper's or an admin's change is
   * written at once by the suite's one writer, with who and when, and the list as it now stands is said back from what was written, so a
   * line read wrongly is corrected in the next message. A question about the stock is answered from the record, which holds the list.
   *
   * A SHEET IS BEING READ UNTIL ITS LIST IS WRITTEN (the 21 December demo run, F5.I5). Hajiya Fatima asked how much printer paper there was
   * while Comfort's spreadsheet was being read, was told nothing about paper had come to her, and a minute later the list held 17 boxes. While
   * a sheet or a photo is read into the list, the one reader of the list (StockService.theStockListSaid) waits for it, and says it is being
   * read if it is still not done.
   */
  async theStockList(organizationId: string, who: string | null, userId: string | null, message: string, file: { name: string; words: string } | null = null): Promise<Reply> {
    const sheetRead = file && this.stock ? this.stock.aSheetIsBeingRead(organizationId, userId) : () => undefined;
    try {
      const reading = () => this.theStockListRead(organizationId, who, userId, message, file, sheetRead);
      /* Whatever its keeper sends is read beside the list the reading before it wrote (StockService.inTurn, the 21 December demo run, F3.3). */
      return await (this.stock && (await this.stock.mayKeep(organizationId, userId)) ? this.stock.inTurn(organizationId, reading) : reading());
    } finally {
      sheetRead();
    }
  }

  private async theStockListRead(organizationId: string, who: string | null, userId: string | null, message: string, file: { name: string; words: string } | null, sheetRead: () => void): Promise<Reply> {
    const lane = 'keep_the_stock';
    if (!this.stock) return rules(lane, whyNot('The stock list is not switched on for your organisation. An admin can switch it on in Suites.'));
    const on = await this.stock.isOn(organizationId);
    const list = on ? await this.stock.theStock(organizationId) : [];
    const records = await this.stock.whatEachItemRecords(organizationId);
    const own = records.filter((r) => !['count', 'unit', 'place', 'lowAt'].includes(r));
    /* The newest moves too, so a correction of one ("2 we use, not 4") is read as that move put right (recording 21, F3.6A). */
    const moves = on ? await Promise.resolve().then(() => this.stock!.theNewestMoves(organizationId, 10)).catch(() => []) : [];
    const read = await readWhatTheStockSays((this.engine as any)?.extract?.bind(this.engine), list, { words: message, file }, own, moves);
    /*
     * WHO KEEPS IT, SAID BY AN ADMIN ("Comfort Adaji keeps our stock list now"): the stock list is switched on, or kept on, with that keeper,
     * by the road "Switch on the stock list" takes, said back first and written on their yes (the 19 December demo run, issue 12).
     */
    if (read?.kind === 'keeper' && read.keeper && who && userId && this.suites && (await this.suites.maySetUp({ userId, organizationId }, 'stock').catch(() => false))) {
      const people = await this.suites.duties({ userId, organizationId }).then((d) => d.people).catch(() => [] as { id: string; name: string }[]);
      const named = thePersonNamed(read.keeper, people);
      if (!named) return rules(lane, text('I could not find that person among the people in your organisation. Tell me their name as it is on the People page.'));
      if ('several' in named) return rules(lane, text(`I found more than one person that could be. They are ${saidAsAList(named.several)}. Tell me which one, with their full name.`));
      return this.saySwitchBack(organizationId, who, userId, 'stock', true, { keeper: named.id });
    }
    if (!on) return rules(lane, whyNot('The stock list is not switched on for your organisation. An admin can switch it on in Suites.'));
    /* A question is answered from the list, so whatever came with it is no longer being read into it. */
    if (read?.kind === 'question' && userId) { sheetRead(); return this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message); }
    const mayKeep = await this.stock.mayKeep(organizationId, userId);
    if (!mayKeep) {
      sheetRead();
      if (read?.kind === 'question' || read?.kind === 'other') return userId ? this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message) : rules(lane, text(NOT_READ_FOR_THE_STOCK));
      return rules(lane, text(ONLY_THE_KEEPER((await this.stock.keeperOf(organizationId))?.name ?? null)));
    }
    /* What each item records, the keeper's to choose: asked until she says, and kept when she does (the 19 December demo run, F3.2, F4.I1). */
    if (read?.kind === 'setup') {
      if (read.records?.length && userId) {
        const kept = await this.stock.keepWhatEachItemRecords(organizationId, userId, read.records).catch(() => null);
        if (kept) return rules(lane, text(WHAT_THE_STOCK_LIST_KEEPS(list.length, kept, true)));
      }
      return rules(lane, text(await this.stock.whatTheKeeperIsAsked(organizationId)));
    }
    if (read?.kind !== 'change' || !userId) return rules(lane, text(NOT_READ_FOR_THE_STOCK));
    const { done, list: now } = await this.stock.applyStock(organizationId, userId, read.changes);
    return rules(lane, ...(done.length ? whatWasDoneSaidInBlocks(done, now) : [text(NOT_READ_FOR_THE_STOCK)]));
  }

  /**
   * A FILE SENT ON WHATSAPP OR CHOSEN IN ASK, AND WHAT IT IS FOR (what-a-file-is-for.ts). One decision on every door, from what waits for this person and what they wrote
   * with it; each path is the one that exists, and nothing is attached, added or kept for the Desk before a yes. With no reply it is the
   * caller's to do with the file it holds: put it on the check-in, or ask which. Everything else is said here.
   */
  async aFileArrived(
    organizationId: string,
    personId: string,
    userId: string,
    f: AFileThatArrived & { mimeType: string; buffer: Buffer | null },
    where: { checkIn: { label: string; about?: string | null } | null; asksWhich?: boolean },
  ): Promise<{ for: AFileIsFor; reply: Reply | null; into?: AnotherCheckIn }> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } }).catch(() => null);
    const who = me?.externalId && !isAGuestsKey(me.externalId) ? me.externalId : null;
    if (!who) return { for: 'unclear', reply: rules('add_a_document', text('I cannot see you in your organisation records, so I do not know where to put it.')) };
    const could = await this.whereAFileCouldGo(organizationId, userId, where.checkIn, personId);
    const goes = await whereAFileGoes((this.engine as any)?.extract?.bind(this.engine), could, f);
    /* On the check-in open here, or on the one of theirs it is about (`into`), which the caller puts it on. */
    if (goes.for === 'check-in') return { for: 'check-in', reply: null, ...(goes.checkIn ? { into: goes.checkIn } : {}) };
    /* Not clear, with several check-ins open: the caller asks which, and keeps the file for the answer. */
    if (goes.for === 'unclear' && where.asksWhich) return { for: 'unclear', reply: null };
    const reply = await this.putTheFileWhereItIsFor(organizationId, personId, who, userId, f, goes.for, could, goes.checkIn);
    /*
     * WHAT WAS SAID TO THEM ABOUT THE FILE IS KEPT WITH WHAT ASK SAID (the 21 December demo run, F4.D5). The file's question went out on the
     * phone and mail doors and was never kept, so Ngozi's "Yes." was met against the message before it ("nothing is waiting for an answer
     * from you") and answered "Sounds good. Have a good day." Every door's reply about a file is kept here, by the one place files arrive.
     */
    /* What went to Ask is kept already, by the one place every Ask turn is kept (respond). */
    if (goes.for !== 'ask') await this.remember(organizationId, who, String(f.caption ?? '').trim() || `I sent ${theFile(f)}.`, reply).catch(() => undefined);
    return { for: goes.for, reply };
  }

  /** Where a file could go for this person now: read from their own requests, their role and the suites, never from the screen. */
  /** `personId`: given on WhatsApp, where a file from somebody in no running check-in can go where their messages go (passOn). */
  private async whereAFileCouldGo(organizationId: string, userId: string, checkIn: { label: string; about?: string | null } | null, personId: string | null = null): Promise<WhereAFileCouldGo> {
    const p: any = this.prisma;
    const waiting = await theirNewestWaitingRequest(p, { organizationId, userId });
    const currency = waiting && this.spending ? ((await this.spending.checkForChat(organizationId, userId, 1).catch(() => null)) as any)?.currency ?? null : null;
    const report = this.reportsOnRequest ? await this.reportsOnRequest.openRequestOf(organizationId, userId).catch(() => null) : null;
    const desk = mayAddToTheDesk(await this.roleHere(organizationId, userId).catch(() => null));
    const spendOn = await Promise.resolve(p.organizationSuite?.findUnique?.({ where: { organizationId_suite: { organizationId, suite: 'spend' } }, select: { isOn: true } })).catch(() => null);
    /* With none open here, every check-in they are in or run is a place, by its work, so a letter goes on the one it is about (F5.D4). */
    const theirCheckIns = checkIn ? [] : ((await Promise.resolve(p.groundParticipant?.findMany?.({
      where: { userId, leftAt: null, ground: { ...await this.theCheckInsReadHere(organizationId), status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } } },
      select: { ground: { select: { id: true, label: true, brief: true } } },
    })).catch(() => [])) ?? []) as any[];
    const theirs = [...new Map(theirCheckIns.filter((r) => r?.ground?.id).map((r) => [String(r.ground.id), { groundId: String(r.ground.id), label: String(r.ground.label ?? 'your check-in'), about: r.ground.brief ?? null }])).values()];
    /* In no check-in that is running, by the one rule their messages go by (whoAnUpdateGoesTo), named as every road names it (whoHasItSaid). */
    const to = personId && !checkIn && !theirs.length ? await whoAnUpdateGoesTo(this.prisma, organizationId, personId).catch(() => []) : [];
    /* The set-up being talked through on this door, so a file is read beside what they were just asked (only one still open, never one set aside). */
    const me: any = await Promise.resolve(p.person?.findFirst?.({ where: { organizationId, linkedUserId: userId, active: true }, select: { externalId: true } })).catch(() => null);
    const setUp: any = me?.externalId ? await theSetUpWaitingOn(p, organizationId, me.externalId).catch(() => null) : null;
    return {
      checkIn,
      settingUp: setUp?.state === 'PARKED' && setUp.summary ? String(setUp.summary) : null,
      theirCheckIns: theirs,
      passOn: to.length ? { to: whoHasItSaid(to, await this.organisationNameOf(organizationId)) } : null,
      receipt: waiting?.id ? { id: waiting.id, said: `${money(currency, Number(waiting.amount))} on ${waiting.what}` } : null,
      /* While it waits for documents, and once the outline has been sent (reports-on-request add() takes material at both steps). */
      report: !!report,
      desk: desk ? { organisation: theOrganisation(await this.organisationNameOf(organizationId)) } : null,
      spending: !!spendOn?.isOn,
      history: { organisation: theOrganisation(await this.organisationNameOf(organizationId)) },
      setUp: await this.maySetUpCheckIns(organizationId, userId),
      stock: !!this.stock && (await this.stock.isOn(organizationId)) && (await this.stock.mayKeep(organizationId, userId)),
    };
  }

  /** Whether they may set up check-ins: an admin here, or somebody who runs one that is still going. */
  private async maySetUpCheckIns(organizationId: string, userId: string): Promise<boolean> {
    if ((await this.roleHere(organizationId, userId).catch(() => null)) === 'ADMIN') return true;
    return leadsACheckInHere(this.prisma, organizationId, userId);
  }

  /**
   * A PLAN SENT AS A FILE IS SET UP AS THE SAME PLAN PASTED (Hafsah's year-end plan, 11 December 2026). The file's words, read by the one reader
   * every upload uses (DocumentsService.textOutOf), go into the one set-up by talking with what they wrote beside it, so nothing is opened
   * before their yes, and a set-up begun as a reply to the year-end offer keeps the start day it offered.
   */
  private async setUpFromAFile(organizationId: string, personId: string, who: string, f: { fileName: string; caption?: string | null; words?: string | null }): Promise<Reply> {
    return this.offerToOpenOne(organizationId, personId, who, theirWordsAndTheFile(String(f.caption ?? ''), { fileName: f.fileName, words: withoutBankDetails(String(f.words ?? '')) }));
  }

  /** A file whose words ask for something: Ask answers the words, and what it does reads the file (withTheFileTheySent), on every door. */
  private async askedWithAFile(organizationId: string, personId: string, f: { fileName: string; caption?: string | null; words?: string | null }): Promise<Reply> {
    return withTheFileTheySent({ fileName: f.fileName, words: withoutBankDetails(String(f.words ?? '')) }, () => this.respond(organizationId, personId, String(f.caption ?? '').trim()));
  }

  /** Each purpose through its own existing path, said back, and done only on a yes (the report takes it because it asked for it). */
  private async putTheFileWhereItIsFor(organizationId: string, personId: string, who: string, userId: string, f: AFileThatArrived & { mimeType?: string; buffer?: Buffer | null }, purpose: AFileIsFor, could: WhereAFileCouldGo, checkIn?: AnotherCheckIn): Promise<Reply> {
    const file = { fileName: f.fileName, named: !!f.named, what: f.what ?? 'file', caption: f.caption ?? '', words: (f.words ?? '').slice(0, 20_000) };
    const park = async (state: 'PARKED' | 'ACCEPTED', summary: string, payload: Record<string, unknown>) =>
      this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: A_FILE_SENT_KIND, state, summary, payload: { ...file, ...payload } as never }, select: { id: true } });
    if (purpose === 'report' && this.reportsOnRequest) {
      const bytes = f.buffer ?? (file.words ? Buffer.from(file.words, 'utf8') : null);
      const added = await this.reportsOnRequest.add({ organizationId, userId, via: askedOnWhatsApp() ? 'whatsapp' : 'ask', files: [{ name: file.fileName, mimeType: f.buffer ? (f.mimeType ?? 'application/octet-stream') : 'text/plain', bytes }], channel: askedOnWhatsApp() ? 'whatsapp' : 'chat' }).catch(() => null);
      if (added?.said) return rules('add_a_document', text(added.said));
    }
    if (purpose === 'check-in' && checkIn) return this.putOnTheirCheckIn(organizationId, userId, f, checkIn);
    if (purpose === 'desk') return this.sayBackADocumentForTheOrganisation(organizationId, personId, file.fileName, aTitleFor(file.fileName), file.words);
    if (purpose === 'set-up') return this.setUpFromAFile(organizationId, personId, who, file);
    if (purpose === 'ask') return this.askedWithAFile(organizationId, personId, file);
    if (purpose === 'stock') return this.theStockList(organizationId, who, userId, file.caption || 'Our current stock list.', { name: file.fileName, words: file.words });
    if (purpose === 'history') {
      const kept = await this.keepAsHistory(organizationId, userId, [{ fileName: file.fileName, name: file.named ? aTitleFor(file.fileName) : aTitleFor(file.fileName).replace(/^./, (c) => c.toLowerCase()), words: file.words }], file.caption);
      return this.saidOfWhatWasKept(organizationId, who, userId, kept.kept, kept.notKept.length ? `Something went wrong while I was keeping ${theFile(file)}, so it is not kept yet. Please try once more in a few minutes.` : '');
    }
    /* In no check-in that is running: it goes where their messages go, with its words, and they are told who has it by name. */
    if (purpose === 'pass-on') {
      const passed = await this.offeredToWhoTheyReportTo(organizationId, personId, file.caption.trim(), [{ name: file.fileName, words: file.words }]).catch(() => null);
      if (passed) return passed;
    }
    if (purpose === 'receipt' && could.receipt) {
      const ask = SHALL_I_ATTACH(file, could.receipt.said);
      const row = await park('PARKED', ask, { purpose: 'receipt', requestId: could.receipt.id });
      return rules('ask_to_spend', text(ask), { type: 'proposal', proposalId: row.id, summary: ask });
    }
    if (purpose === 'spending') {
      /* Kept for the request their caption starts; the request's own yes attaches it (aFileGoesWithTheRequest). */
      await park('ACCEPTED', KEPT_FOR_THE_REQUEST(file), { purpose: 'spending' });
      const answered = file.caption ? await this.respond(organizationId, personId, file.caption).catch(() => null) : null;
      return { ...(answered ?? rules('ask_to_spend', text(''))), blocks: [text(KEPT_FOR_THE_REQUEST(file)), ...((answered?.blocks ?? []) as any[])] } as Reply;
    }
    /* Nothing it can go with: the model says so from where they stand, and asks what it is for (R12-17). */
    const ask = nothingItCanGoWith(could)
      ? await saidWithNoCheckInRunning(this.engine, {
        happened: `They sent ${theFile(file)}. None of their check-ins is running and nothing of theirs is waiting for a file, so it has not gone anywhere yet. Ask them what it is for, so you can tell them where it can go.`,
        whereTheyStand: await whereTheyStandWithNothingRunning(this.prisma, organizationId, userId),
        theirWords: file.caption ?? null,
        fallback: whatIsItFor(file, could),
      })
      : whatIsItFor(file, could);
    /* The file itself is kept while they say what it is for, so wherever they send it, it goes as it came. */
    const row = await park('PARKED', ask, { purpose: null, mimeType: f.mimeType, keptFileId: await keepTheFile(this.prisma, organizationId, f.buffer, f.mimeType, file.words) });
    return rules('add_a_document', text(ask), { type: 'proposal', proposalId: row.id, summary: ask });
  }

  /** On the check-in they said it is for, through the one writer of a check-in's documents: private to them from the app, shared there from the phone, as each door always keeps it. */
  private async putOnTheirCheckIn(organizationId: string, userId: string, f: AFileThatArrived & { mimeType?: string; buffer?: Buffer | null; keptFileId?: string | null }, checkIn: AnotherCheckIn): Promise<Reply> {
    const lane = 'add_a_document';
    try {
      const kept = f.buffer ?? (await theFileAsItCame(this.prisma, f.keptFileId));
      /* Its words alone where the file itself could not be kept (a bank detail in it, or a photo already read). */
      const buffer = kept ?? Buffer.from(f.words ?? '', 'utf8');
      const { DocumentsService } = await import('../documents/documents.service');
      await this.moduleRef!.get(DocumentsService, { strict: false }).upload(checkIn.groundId, userId, { originalname: f.fileName, mimetype: kept ? f.mimeType : 'text/plain', buffer, size: buffer.length } as any, false, undefined, askedOnWhatsApp() ? { sharedWithTheCheckIn: true } : {});
      return rules(lane, text(ON_THEIR_CHECK_IN(f, checkIn.label, !askedOnWhatsApp())));
    } catch (err: any) {
      return rules(lane, text(`I could not put ${theFile(f)} on your check-in "${checkIn.label}". ${err?.response?.message ?? 'Please send it again.'}`));
    }
  }

  /** Their answer about a file sent on WhatsApp: the yes to attaching it, or what it is for, read the same way the caption is. */
  private async resolveParkedFileSent(organizationId: string, personId: string, who: string, parked: any, message: string, where?: { groundId?: string; userId?: string | null; forceAddContext?: boolean }): Promise<Reply> {
    const p = (parked.payload ?? {}) as AFileThatArrived & { purpose?: AFileIsFor | null; requestId?: string };
    const letGo = (state: 'DECLINED' | 'DROPPED' | 'ACCEPTED') => this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state, resolvedAt: new Date() } });
    const userId = where?.userId ?? (await this.signedInAs(organizationId, who));
    const answeredAsItself = async () => { await letGo('DROPPED'); return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext); };
    if (!userId) return answeredAsItself();
    if (p.purpose === 'receipt' && p.requestId) {
      const decision = await this.theirAnswerToWhatWasAsked(parked, message);
      if (decision === 'not read') return this.theirAnswerWasNotRead();
      if (decision === 'drop') return answeredAsItself();
      if (decision === 'decline') { await letGo('DECLINED'); return rules('ask_to_spend', text(NOT_ATTACHED(p))); }
      try {
        await keepWhatWasAttached(this.prisma, { userId, organizationId }, p.requestId, 'receipt', p.fileName, async () => withoutBankDetails(p.words ?? '').slice(0, 20_000) || null);
        await letGo('ACCEPTED');
        const approver = this.spending ? ((await this.spending.checkForChat(organizationId, userId, 1).catch(() => null)) as any)?.approverFirstName ?? null : null;
        return rules('ask_to_spend', text(whatWasDone({ kind: 'written', wrote: p.requestId, says: ATTACHED(p, approver) })));
      } catch (err: any) {
        await letGo('DROPPED');
        return rules('ask_to_spend', text(whatWasDone({ kind: 'not written', why: `I could not attach it. ${err?.message ?? ''}`.trim() })));
      }
    }
    if (resolveConfirmation(message) === 'decline') { await letGo('DECLINED'); return rules('add_a_document', text(NOT_ATTACHED(p))); }
    const could = await this.whereAFileCouldGo(organizationId, userId, null, personId);
    /* Their words are read with the question waiting that they answer, in the one reader of what a file is for (F4.D5). */
    const goes = await whereAFileGoes((this.engine as any)?.extract?.bind(this.engine), could, { ...p, caption: message, asked: String(parked.summary ?? '') });
    if (goes.for === 'unclear' || (goes.for === 'check-in' && !goes.checkIn)) return answeredAsItself();
    await letGo('ACCEPTED');
    return this.putTheFileWhereItIsFor(organizationId, personId, who, userId, { ...p, caption: message }, goes.for, could, goes.checkIn);
  }

  /**
   * MATERIAL ABOUT THE PAST, KEPT AT ONCE (memory/the-organisations-history.ts; Halden round 3, group 9). Each file is read once by the model
   * for the period it describes and the history in it, and kept as a Desk document that only who sent it, the leads and the admins read. The
   * memory writer is told, so Ask reads it from the next question. Nothing here waits for a yes.
   */
  async keepAsHistory(organizationId: string, userId: string | null, files: { fileName: string; name: string; words: string }[], caption?: string | null): Promise<{ kept: WhatWasKept[]; notKept: string[] }> {
    const kept: WhatWasKept[] = [];
    const notKept: string[] = [];
    const extract = (this.engine as any)?.extract?.bind(this.engine);
    for (const f of files) {
      const k = await keepAsHistory(this.prisma, extract, { organizationId, userId, fileName: f.fileName, name: f.name, words: f.words, caption }).catch((err: any) => { this.logger.warn(`A history document could not be kept: ${err?.message ?? err}`); return null; });
      if (k) kept.push(k); else notKept.push(f.name);
    }
    if (kept.length) this.events?.emit(GroundworkEvents.HISTORY_KEPT, { organizationId });
    return { kept, notKept };
  }

  /**
   * What the sender reads when material about the past was kept: what was kept and the period it describes, who reads it, and, for somebody who
   * may add to the Desk, the one question that waits: shall it also go on the Desk for everyone. Their yes is `resolveParkedOrganisationDocument`.
   */
  async saidOfWhatWasKept(organizationId: string, who: string, userId: string | null, kept: WhatWasKept[], also = ''): Promise<Reply> {
    if (!kept.length) return rules('add_a_document', text(also || 'Something went wrong while I was keeping what you sent, so it is not kept yet. Please try once more in a few minutes.'));
    const organisation = theOrganisation(await this.organisationNameOf(organizationId));
    const offer = !!userId && mayAddToTheDesk(await this.roleHere(organizationId, userId).catch(() => null));
    const said = [KEPT_AS_HISTORY(kept, organisation, offer), also].filter(Boolean).join(' ');
    if (!offer) return rules('add_a_document', text(said));
    /* Only one Desk question waits at a time: an older one is let go. */
    await this.prisma.assistantProposal.updateMany({ where: { organizationId, personExternalId: who, kind: ORGANISATION_DOCUMENT_KIND, state: 'PARKED' }, data: { state: 'DROPPED', resolvedAt: new Date() } });
    const summary = `Put ${kept.length === 1 ? kept[0].name : `the ${kept.length} documents`} on the Desk for everyone?`;
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: ORGANISATION_DOCUMENT_KIND, state: 'PARKED', summary, payload: { history: kept.map((k) => ({ key: k.key, name: k.name })) } as never } });
    return rules('add_a_document', text(said), { type: 'proposal', proposalId: proposal.id, summary });
  }

  /**
   * MATERIAL ABOUT THE PAST, SENT BY EMAIL BY SOMEBODY IN NO CHECK-IN THAT IS RUNNING (Halden h-01 to h-03, x-w01-off-08). Each file is decided
   * by the one decision a WhatsApp file takes (whatAFileIsFor), with the history as the place it can go. What it says is about the past is kept
   * at once; anything else is left to the caller, which keeps it as before. Null when nothing was about the past.
   */
  /**
   * WHAT EACH EMAILED FILE IS FOR, decided once by the one decision a WhatsApp file takes (whatAFileIsFor), with their words beside it: the
   * history, setting up check-ins from it, or the check-in open to them where one is (its work said, so the model can tell a plan from material).
   */
  async whatEachFileIsFor(organizationId: string, userId: string, files: { fileName: string; words: string }[], theirWords: string, checkIn: { label: string; about?: string | null } | null = null): Promise<WhereAFileGoes[]> {
    /* The same places the WhatsApp door offers, from the one reader of them, so email and WhatsApp offer the same (C2, round 2). */
    const could = await this.whereAFileCouldGo(organizationId, userId, checkIn);
    const extract = (this.engine as any)?.extract?.bind(this.engine);
    const out: WhereAFileGoes[] = [];
    for (const f of files) out.push(await whereAFileGoes(extract, could, { fileName: f.fileName, named: true, what: 'document', caption: theirWords, words: f.words }));
    return out;
  }

  /** A plan sent by email, set up as the same plan pasted (setUpFromAFile). Null for somebody not on the roster. */
  async setUpFromAnEmailedFile(organizationId: string, personId: string, f: { fileName: string; words: string }, theirWords: string): Promise<Reply | null> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } }).catch(() => null);
    const who = me?.externalId && !isAGuestsKey(me.externalId) ? me.externalId : null;
    return who ? this.setUpFromAFile(organizationId, personId, who, { fileName: f.fileName, caption: theirWords, words: f.words }) : null;
  }

  async filesAboutThePast(organizationId: string, personId: string, userId: string, files: { fileName: string; mimeType: string; words: string }[], theirWords: string, decided?: AFileIsFor[]): Promise<{ reply: Reply; left: string[]; setUp?: true; placed?: true } | null> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } }).catch(() => null);
    const who = me?.externalId && !isAGuestsKey(me.externalId) ? me.externalId : null;
    if (!who || !files.length) return null;
    const purposes = decided ?? (await this.whatEachFileIsFor(organizationId, userId, files, theirWords)).map((d) => d.for);
    const past: { fileName: string; name: string; words: string }[] = [];
    const left: string[] = [];
    for (const [i, f] of files.entries()) {
      /* A plan to set check-ins up from, by email as on WhatsApp: the same set-up by talking, and the other files are said as before. */
      if (purposes[i] === 'set-up') return { reply: await this.setUpFromAFile(organizationId, personId, who, { fileName: f.fileName, caption: theirWords, words: f.words }), left: [], setUp: true };
      if (purposes[i] === 'ask') return { reply: await this.askedWithAFile(organizationId, personId, { fileName: f.fileName, caption: theirWords, words: f.words }), left: [], placed: true };
      /* A stock sheet goes into the office stock list, and is said back as the list it made (the 19 December demo recording, issue 10). */
      if (purposes[i] === 'stock') return { reply: await this.theStockList(organizationId, who, userId, theirWords || 'Our current stock list.', { name: f.fileName, words: f.words }), left: [], placed: true };
      if (purposes[i] === 'history') past.push({ fileName: f.fileName, name: aTitleFor(f.fileName), words: f.words }); else left.push(aTitleFor(f.fileName));
    }
    if (!past.length) return null;
    const { kept, notKept } = await this.keepAsHistory(organizationId, userId, past, theirWords);
    if (!kept.length) return null;
    return { reply: await this.saidOfWhatWasKept(organizationId, who, userId, kept, notKept.length ? `Something went wrong while I was keeping ${notKept.join(' and ')}, so ${notKept.length === 1 ? 'it is' : 'they are'} not kept yet. Please try once more in a few minutes.` : ''), left: [...left, ...notKept] };
  }

  /**
   * THE FILE AN ADMIN CHOSE FOR THE WHOLE ORGANISATION, READ AND SAID BACK (fix list, item 3). Nothing is added here:
   * the words wait on a yes, on the asker's own waiting row, and are kept in the handbook only by that yes. The caller
   * (ask.service.ts) has already checked the asker is an admin of the organisation; the yes checks again.
   */
  async sayBackADocumentForTheOrganisation(organizationId: string, personId: string, fileName: string, title: string, words: string): Promise<Reply> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } });
    const who = me?.externalId && !isAGuestsKey(me.externalId) ? me.externalId : null;
    const name = await this.organisationNameOf(organizationId);
    const said = `Here is ${fileName}.`;
    const clean = (withoutBankDetails(words ?? '') as string).trim();
    let reply: Reply;
    if (!who) {
      reply = rules('add_a_document', text('I cannot see you in your organisation records, so I cannot add it.'));
    } else if (!clean) {
      reply = rules('add_a_document', text(NO_WORDS_IN_IT(title)));
    } else {
      /* Only one waits at a time: an older one still waiting is let go, with its words. */
      await this.prisma.assistantProposal.updateMany({
        where: { organizationId, personExternalId: who, kind: ORGANISATION_DOCUMENT_KIND, state: 'PARKED' },
        data: { state: 'DROPPED', resolvedAt: new Date(), payload: {} as never },
      });
      const inIt = await Promise.resolve().then(() => this.engine.respond(WHAT_IS_IN_IT_PROMPT, [{ role: 'user', content: clean.slice(0, 6000) }])).then((r) => forHumans(r)).catch(() => '');
      const { body, summary } = whatTheDocumentSays(title, clean, name, inIt);
      const proposal = await this.prisma.assistantProposal.create({
        /* What the model said is in it waits with the words, so the yes keeps the same summary the person read (S7). */
        data: { organizationId, personExternalId: who, kind: ORGANISATION_DOCUMENT_KIND, state: 'PARKED', summary, payload: { title, fileName, words: clean, inIt: inIt || null } as never },
      });
      reply = rules('add_a_document', text(body), { type: 'proposal', proposalId: proposal.id, summary });
    }
    if (who) await this.remember(organizationId, who, said, reply).catch(() => undefined);
    return reply;
  }

  /** The yes puts it on the Desk, if they are still an admin or a lead there (S7). The no, or anything else, keeps nothing. */
  private async resolveParkedOrganisationDocument(organizationId: string, personId: string, who: string, parked: any, message: string, where?: { groundId?: string; userId?: string | null; forceAddContext?: boolean }): Promise<Reply> {
    const p = (parked.payload ?? {}) as { title?: string; fileName?: string; words?: string; inIt?: string | null; history?: { key: string; name: string }[] };
    if (Array.isArray(p.history)) return this.resolveParkedHistoryForTheDesk(organizationId, personId, who, parked, p.history, message, where);
    const title = p.title ?? 'The document';
    const decision = await this.theirAnswerToWhatWasAsked(parked, message);
    if (decision === 'not read') return this.theirAnswerWasNotRead();
    const letGo = (state: 'DECLINED' | 'DROPPED' | 'ACCEPTED') =>
      this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state, resolvedAt: new Date(), payload: { title, fileName: p.fileName ?? null } as never } });
    if (decision === 'drop') {
      await letGo('DROPPED');
      return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext);
    }
    if (decision === 'decline') {
      await letGo('DECLINED');
      return rules('add_a_document', text(NOT_ADDED(title)));
    }
    const name = await this.organisationNameOf(organizationId);
    const me = await this.prisma.person.findFirst({ where: { organizationId, externalId: who, active: true }, select: { linkedUserId: true, email: true } });
    const userId = me ? await theirSignIn(this.prisma, organizationId, me).catch(() => me.linkedUserId ?? null) : null;
    if (!userId || !mayAddToTheDesk(await this.roleHere(organizationId, userId))) {
      await letGo('DROPPED');
      return rules('add_a_document', whyNot(`${NOT_YOURS_TO_ADD(name)} ${NOT_ADDED(title)}`));
    }
    const words = String(p.words ?? '');
    /* The Desk's own key, so the same title added on the Desk or here is one document, and its newer version replaces the older. It is said
       added only from what the Desk's writer hands back: the document's key and the parts it kept (what-was-done.ts). */
    const write: AWrite = await this.knowledge.ingestDocument(organizationId, { key: aDeskKeyFor(title), title, text: words, kind: 'handbook', sourceRef: p.fileName ?? null, sourceSystem: 'ask', summary: p.inIt ?? null, addedByUserId: userId })
      .then((kept: any): AWrite => ({ kind: 'written', wrote: kept?.chunks ? String(kept.chunks) : null, says: ADDED_TO_THE_DESK(title, itsParts(title, words).count, name) }))
      .catch((err) => notWritten(err, `I could not add "${title}" to the Desk.`));
    await letGo(write.kind === 'written' ? 'ACCEPTED' : 'DROPPED');
    return rules('add_a_document', text(whatWasDone(write)));
  }

  /**
   * THE DESK QUESTION ABOUT MATERIAL KEPT AS HISTORY. It was kept already, so a no loses nothing. A yes puts each document on the Desk through the
   * one way a document goes there (ingestDocument), under its own key, so it becomes everyone's and stays in the history; checked again that
   * they may still add to the Desk.
   */
  private async resolveParkedHistoryForTheDesk(organizationId: string, personId: string, who: string, parked: any, docs: { key: string; name: string }[], message: string, where?: { groundId?: string; userId?: string | null; forceAddContext?: boolean }): Promise<Reply> {
    const letGo = (state: 'DECLINED' | 'DROPPED' | 'ACCEPTED') => this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state, resolvedAt: new Date() } });
    const decision = await this.theirAnswerToWhatWasAsked(parked, message);
    if (decision === 'not read') return this.theirAnswerWasNotRead();
    if (decision === 'drop') { await letGo('DROPPED'); return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext); }
    if (decision === 'decline') { await letGo('DECLINED'); return rules('add_a_document', text(KEPT_OFF_THE_DESK(docs.length))); }
    const name = await this.organisationNameOf(organizationId);
    const me = await this.prisma.person.findFirst({ where: { organizationId, externalId: who, active: true }, select: { linkedUserId: true, email: true } });
    const userId = me ? await theirSignIn(this.prisma, organizationId, me).catch(() => me.linkedUserId ?? null) : null;
    if (!userId || !mayAddToTheDesk(await this.roleHere(organizationId, userId))) {
      await letGo('DROPPED');
      return rules('add_a_document', whyNot(`${NOT_YOURS_TO_ADD(name)} ${KEPT_OFF_THE_DESK(docs.length)}`));
    }
    const put: string[] = [];
    for (const d of docs) {
      const row: any = await Promise.resolve((this.prisma as any).deskDocument?.findUnique?.({ where: { organizationId_key: { organizationId, key: d.key } }, select: { title: true, text: true, summary: true, sourceRef: true } })).catch(() => null);
      if (!row?.text) continue;
      await this.knowledge.ingestDocument(organizationId, { key: d.key, title: row.title ?? d.name, text: row.text, kind: 'handbook', sourceRef: row.sourceRef ?? null, sourceSystem: 'ask', summary: row.summary ?? null, addedByUserId: userId });
      put.push(row.title ?? d.name);
    }
    await letGo('ACCEPTED');
    if (put.length) this.events?.emit(GroundworkEvents.HISTORY_KEPT, { organizationId });
    return rules('add_a_document', text(put.length ? PUT_ON_THE_DESK(put, theOrganisation(name)) : 'I could not find the words of what you sent, so nothing was put on the Desk. It stays with the history.'));
  }

  /**
   * PUTTING A DOCUMENT IN.
   *
   * A chat cannot carry a file, which is why this was on the not-offered list. What it can do is
   * start it and own the question that matters — who the document is for — and the panel it lives in
   * has the file picker.
   *
   * IT OFFERS, IT DOES NOT UPLOAD. Same shape as everything else that acts: this returns a
   * `next_step` the panel performs, so a customer whose own application has a place for files can
   * point at that instead. And the file arrives PRIVATE whatever happens next: the question of who
   * it is for is asked afterwards, when somebody is actually looking at it, and a conversation
   * abandoned halfway leaves it seen by nobody but its owner.
   */
  private async addADocument(
    organizationId: string,
    personId: string,
    who: string,
    message: string,
    groundId?: string,
    userId: string | null = null,
  ): Promise<Reply> {
    const truth = await this.truth.forPerson(organizationId, personId);
    if (!truth) {
      return rules('add_a_document', text('I cannot see you in your organisation records, so I do not know where to put it.'));
    }

    /* A DOCUMENT FOR THE WHOLE ORGANISATION, FROM AN ADMIN OR A LEAD (fix list, item 3; S7, leads too): when they say it is for everybody. */
    const mayAddOne = !!userId && mayAddToTheDesk(await this.roleHere(organizationId, userId).catch(() => null));
    if (mayAddOne && !groundId && SAYS_IT_IS_FOR_THE_ORGANISATION.test(message)) return this.offerADocumentForTheOrganisation(organizationId);

    const open = truth.sessions.value.filter((s) => s.standing === 'open to you');

    /*
     * THE CHECK-IN CHOSEN UNDER "ABOUT" COUNTS, AND SO DOES RUNNING IT.
     *
     * A document goes with a check-in, and the person who runs one may put a document on it whether
     * or not they have a session of their own that is open today (a session opened early, with a
     * later first day, is not "open to you" yet, and a lead who only runs the check-in has none).
     * The same `runsIt` rule the setup conversation uses decides; a person who does not run it falls
     * back to the check-ins they have open, as before.
     */
    let chosen: { groundId: string; label: string } | null = null;
    if (groundId && userId) {
      const ground = await this.prisma.ground.findFirst({
        where: { id: groundId, organizationId, status: { notIn: A_GROUND_IS_OVER } },
        select: { id: true, label: true, initiatorId: true, organizationId: true, scenario: true, createdByUserId: true, participants: { select: { userId: true } } },
      });
      const viewer = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, organizationId: true } });
      if (ground && runsIt(userId, viewer, ground)) chosen = { groundId: ground.id, label: ground.label };
    }
    if (!chosen && groundId) {
      const mine = open.find((s) => s.groundId === groundId);
      if (mine) chosen = { groundId: mine.groundId, label: mine.label };
    }
    /*
     * AND RUNNING ONE COUNTS EVEN WHEN NO CHECK-IN WAS NAMED (screens request 154, item 2).
     *
     * The rule above was only applied when the screen sent a `groundId`. Ask now covers the whole
     * organisation by default and is usually opened with no check-in chosen, so a lead fell
     * straight through to "You have none open, so there is nowhere to put one yet." - read live by
     * somebody running ten open check-ins. A document belongs to a check-in, not to a session, and
     * she runs ten of them.
     */
    if (!chosen && !open.length && userId) {
      const viewer = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, organizationId: true } });
      const hers = await this.prisma.ground.findMany({
        where: { organizationId, status: { notIn: A_GROUND_IS_OVER } },
        select: { id: true, label: true, initiatorId: true, organizationId: true, createdByUserId: true, participants: { select: { userId: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      const runs = hers.find((g) => runsIt(userId, viewer, g as any));
      if (runs) chosen = { groundId: runs.id, label: runs.label };
    }
    if (!chosen && mayAddOne && !open.length) return this.offerADocumentForTheOrganisation(organizationId);
    if (!chosen) {
      const nowhere = whyThereIsNowhereToPutIt(open.length);
      if (nowhere) return rules('add_a_document', text(nowhere));
      chosen = { groundId: open[0].groundId, label: open[0].label };
    }
    const first = chosen;
    const rest = open.filter((s) => s.groundId !== first.groundId);

    /*
     * THEY PASTED A LINK, so there is nothing to pick and nothing to upload.
     *
     * Almost nothing a company works from lives in here — the job description is
     * in Drive, the contract is in Dropbox — and asking somebody to download and
     * re-upload is asking them to keep two copies in step. They do it once.
     *
     * It is recorded, never read: see `where-a-document-lives.ts` for why these
     * are a different table rather than a document with no text in it.
     */
    const where = whereItLives(message);
    if (where) {
      const me = await this.prisma.person.findFirst({
        where: { id: personId, organizationId },
        select: { linkedUserId: true },
      });
      const participant = await this.prisma.groundParticipant.findFirst({
        where: { groundId: first.groundId, userId: me?.linkedUserId ?? undefined },
        select: { id: true },
      });
      const title = whatToCallIt(where, message);

      /*
       * SOMETIMES WE CAN JUST READ IT.
       *
       * A published page, a Doc set to "anyone with the link" — refusing to read
       * those is not caution. What must never happen is the middle: a document we
       * half-read, or a claim to have read one we did not. So it is one thing or
       * the other, and the person is told which.
       *
       * READ means a real document with text in it, in the documents table.
       * NOT READ means a link in its own table, which nothing that assembles
       * document text can reach.
       */
      const attempt = await this.reader.read(where.url);
      if (attempt.read) {
        const held = await this.prisma.groundDocument.create({
          data: {
            groundId: first.groundId,
            participantId: participant?.id ?? null,
            fileName: title,
            mimeType: 'text/plain',
            content: attempt.text,
            uploaderNote: `Read from ${attempt.from}: ${where.url}`,
          },
        });

        await this.prisma.assistantProposal.create({
          data: {
            organizationId,
            personExternalId: who,
            kind: 'document',
            state: 'PARKED',
            summary: `Who "${title}" is for`,
            payload: { documentId: held.id, elsewhere: false, groundId: first.groundId, fileName: title },
          },
        });

        return rules(
          'add_a_document',
          text(
            `"${title}" was readable, so I have read it and kept the text - ${attempt.text.length.toLocaleString()} characters from ${attempt.from}. `
            + `I will use it the way I use anything else on this check-in.\n\n${askWhoItIsFor(title)}`,
          ),
        );
      }

      const recorded = await this.prisma.documentElsewhere.create({
        data: {
          groundId: first.groundId,
          participantId: participant?.id ?? null,
          url: where.url,
          livesIn: where.livesIn,
          title,
          note: null,
        },
      });

      await this.prisma.assistantProposal.create({
        data: {
          organizationId,
          personExternalId: who,
          kind: 'document',
          state: 'PARKED',
          summary: `Who "${title}" is for`,
          payload: { documentId: recorded.id, elsewhere: true, groundId: first.groundId, fileName: title },
        },
      });

      /* WHY it could not be read, said out loud. "I cannot read it" invites the
         person to try again the same way; "not readable without signing in" tells
         them what would change it. */
      return rules(
        'add_a_document',
        text(`${whatWeCanAndCannotDo(where, title)} (I tried: ${attempt.because}.)\n\n${askWhoItIsFor(title)}`),
      );
    }

    const also = rest.length
      ? ` You have ${rest.length === 1 ? 'one other check-in' : `${rest.length} other check-ins`} open - say which if it belongs somewhere else.`
      : '';

    return rules(
      'add_a_document',
      text(
        `It will go on "${first.label}", and only you will be able to see it until you say otherwise.${also}`,
      ),
      {
        type: 'next_step',
        label: 'Choose a file',
        href: '/grounds',
        kind: 'upload_a_document',
        /* The check-in's own id, the ground. Not a session's. */
        id: first.groundId,
        context: { groundId: first.groundId, label: first.label },
      },
    );
  }


  /**
   * EMAIL ME THAT.
   *
   * The first capability that could not have been a lane in the old sense: it does not answer a
   * question about the records, it acts on what was already said. Which is also why it is the proof
   * the registry was worth building — it declares that it writes and how that is agreed, and the
   * guard holds it to that without anybody remembering to.
   *
   * IT PROPOSES. Mail leaves the building and cannot be recalled, so it is never sent on a sentence
   * that merely sounded like a request — "can you send me that" is a question in some rooms.
   */
  private async sendMeThat(organizationId: string, personId: string, who: string | null): Promise<Reply> {
    const me = await this.prisma.person.findFirst({
      where: { id: personId, organizationId },
      select: { externalId: true, displayName: true, email: true },
    });
    if (!me || !who) {
      return rules('send_me_that', text('I cannot see you in your organisation records, so I do not know where to send it.'));
    }

    /*
     * WHAT WAS ACTUALLY SAID, from their own turns and nobody else's. The last thing the assistant
     * said, and the question it answered — sending a summary would mean the mail and the
     * conversation disagree, and only one of them is in front of them.
     */
    const recent = await ownAskTurns(this.prisma, organizationId, who, { take: 10, select: { role: true, content: true, lane: true, createdAt: true } });
    const lastReply = recent.find((t) => t.role === 'assistant' && t.lane !== 'send_me_that');
    /* What they asked for it with: their own words at or before that reply, never a bare yes or no to something said back ("You asked: yes", release test of 21 November 2026, Ask #18). */
    const theQuestion = lastReply
      ? recent.find((t) => t.role === 'person' && new Date(t.createdAt as any) <= new Date(lastReply.createdAt as any) && resolveConfirmation(String(t.content ?? '')) === 'drop')
      : null;

    const latest = lastReply
      ? { body: lastReply.content, about: theQuestion?.content ?? null, lane: lastReply.lane ?? 'unplaced' }
      : null;

    const cannot = whyThisCannotBeSent(latest, me);
    if (cannot) return rules('send_me_that', text(cannot));

    const proposal = await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'delivery',
        summary: askBeforeSending(latest!, me),
        payload: latest as never,
      },
    });

    return {
      lane: 'send_me_that',
      composedBy: 'rules',
      blocks: [
        text(proposal.summary),
        { type: 'proposal', proposalId: proposal.id, summary: proposal.summary },
      ],
    };
  }
  private async startACheckIn(organizationId: string, personId: string, _who: string | null, message: string): Promise<Reply> {
    /* THE ONE READ. This lane used to query the grounds and the check-ins
       itself, which is how the same logic came to exist three times and drift.
       See `what-is-true.service.ts`. */
    const truth = await this.truth.forPerson(organizationId, personId);
    if (!truth) {
      return rules('start_a_check_in', text('I cannot see you in your organisation records, so I cannot tell what is waiting for you.'));
    }

    const sessions = truth.sessions.value;
    const said = whatItTakesToStart({
      toStart: sessions
        .filter((x) => x.standing === 'waiting on you to start')
        .map((x) => ({ groundId: x.groundId, label: x.label })),
      open: sessions
        .filter((x) => x.standing === 'open to you')
        .map((x) => ({ checkInId: x.checkInId as string, label: x.label, aboutOnePerson: x.aboutOnePerson })),
      notAccepted: sessions
        .filter((x) => x.standing === 'invitation not accepted')
        .map((x) => ({ label: x.label })),
    });

    /*
     * NOTHING WAITING, OR A NEW ONE ASKED FOR, SO OFFER TO OPEN ONE. Asked first: "Get updates from my team on deals, payments
     * and visits" from a lead whose own check-in was open was answered with that check-in (release test of 21 November 2026, Ask #30).
     *
     * The same lane rather than a second one, and the registry is why: "set up a check-in" belongs
     * to this capability, and a lane that also claimed it would be the fifth collision of the week.
     * It is better for the person too — nobody should have to know whether the thing they want
     * already exists.
     */
    if (truth.sessions.value.length === 0 || ASKS_FOR_A_NEW_ONE_BY_SAYING_SO.test(message) || ASKS_TO_SET_ONE_UP.test(message)) {
      return this.offerToOpenOne(organizationId, personId, truth.person.externalId, message);
    }

    if (said.act) {
      return rules(
        'start_a_check_in',
        text(said.line),
        { type: 'next_step', label: said.act.label, href: '/grounds', kind: said.act.kind, id: said.act.id },
      );
    }
    return rules('start_a_check_in', text(said.line));
  }

  /**
   * ONE SET-UP CONVERSATION OVER THE LIVE CHECK-INS (a-check-in-set-up-by-talking.ts; Hafsah, 24 November 2026; Halden round 3, group 6).
   *
   * The model leads the conversation: on each turn it reads the whole of it, the organisation's people, the check-ins she runs and what is
   * gathered, and writes the next reply. A set-up already being talked through is carried on, never started again: "Can I setup a checkin from
   * here" asked in the middle of one used to throw away everything she had said. There is one draft, updated in place.
   */
  private async offerToOpenOne(organizationId: string, _personId: string, who: string, message: string, wanted: string | null = null): Promise<Reply> {
    /* A set-up set aside, never opened and never stopped, has already been taken up again by the one reading when this message answers it
       (whatTheMessageIs, aSetUpIsTakenUp; channels week 1, run 5), so it is the one waiting here. It is not asked a second time: the same
       message beside the same question was read twice, one model call more on every set-up message that was about something else
       (channels month, run 9, R9-7). A set-up said back and waiting for their yes, the one the morning and Ask say waits (aSayBackWaitingFor),
       is the one a request to set up or change check-ins is about, even when it does not answer its question (channels month, run 10, R10-3:
       Amani's Monday check-in waited for his yes, and "Stop asking finance about the December close" was told he had no check-ins and was
       offered a new one). It is taken up with no second model call. A draft still being gathered stays aside (channels month, run 6). */
    const parked: any = await Promise.resolve(this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED', ...setUpsHere() }, orderBy: { createdAt: 'desc' } })).catch(() => null);
    const sayBack = parked ? null : await aSayBackWaitingFor(this.prisma, organizationId, who).catch(() => null);
    const found: any = parked ?? (sayBack?.setUp ? await Promise.resolve(this.prisma.assistantProposal.update({ where: { id: sayBack.id }, data: { state: 'PARKED', resolvedAt: null } })).catch(() => null) : null);
    /* A draft about other check-ins keeps waiting on its own thread; this mail is a set-up turn of its own (D-360M). */
    const waiting: any = found && theMailAnswersAnotherCheckIn(found) ? null : found;
    const turn = await this.theNextSetUpTurn(organizationId, who, waiting, message, false, wanted);
    if (turn !== 'stops') return turn as Reply;
    if (waiting) await this.prisma.assistantProposal.update({ where: { id: waiting.id }, data: { state: 'DECLINED', resolvedAt: new Date() } }).catch(() => undefined);
    return rules('start_a_check_in', text(SETUP_STOPPED));
  }

  /**
   * THE SITUATION AND THE KIND OF WORK, FROM HER OWN WORDS, BY THE ONE READING AND THE ONE RULE /start USES (readTheSituationAndTheKind,
   * whatTheReadingSets; 22 November 2026). A check-in set up here was opened as "a regular read" with no kind, so a sales team's board
   * had nothing on it. Everything she said is read, with the check-in it is for named, so four check-ins asked for at once are each read
   * as their own work. Where the reading gives nothing, the situation is read from what they want updates on, as before.
   */
  private async theSituationAndKindSheMeans(organizationId: string, said: TheSetupSoFar['said'], n: ANewCheckIn): Promise<Pick<ANewCheckIn, 'scenario' | 'kindOfWork' | 'itsType'>> {
    /* A signed contract is a project, whatever else her words are about. */
    if (n.contract) return { scenario: 'WORKPLAN_BUDGET', kindOfWork: THE_PROJECT_KIND, itsType: undefined };
    const words = [...(said ?? []).map((s) => s.words), `The check-in this is for: ${theNameFor(n)}. ${n.updatesOn ? `Updates on ${n.updatesOn}.` : ''} ${n.brief ?? ''}`].map((w) => String(w ?? '').trim()).filter(Boolean).join('\n');
    const read = words ? await readTheSituationAndTheKind(this.engine as any, words).catch(() => null) : null;
    const set = whatTheReadingSets(read);
    const scenario = set?.scenario ?? theSituationFor(n.updatesOn ?? '').scenario;
    return { scenario, kindOfWork: set?.kind ?? undefined, itsType: scenario === 'COLLECTIONS' ? await this.whatIsOwedHere(organizationId, words, set?.kind) : undefined };
  }

  /** What is owed to them, for a check-in that collects it: the type its People page would offer, from her words and then the organisation's record, or invoices where neither says. */
  private async whatIsOwedHere(organizationId: string, brief: string, kindOfWork?: string): Promise<NonNullable<ANewCheckIn['itsType']>> {
    const org: any = await Promise.resolve(this.prisma.organization.findUnique({ where: { id: organizationId }, select: { billWord: true } })).catch(() => null);
    const type = (await theTypeOfferedFor(this.prisma, { organizationId, scenario: 'COLLECTIONS', kindOfWork, brief }, org?.billWord ?? null)).type ?? 'invoices or fee notes';
    return { type, boardFor: type === 'loans' ? type : theBillsPlural(theWordForTheBill(org)) };
  }

  /**
   * WHAT SHE RUNS, FOR THE SET-UP: the check-ins she runs now, with who is in each and whether they have joined (never an address), and whether
   * her own WhatsApp number is needed: WhatsApp is on for the organisation and no number of hers is on record (R45, R63).
   */
  private async whatSheRuns(organizationId: string, who: string): Promise<WhatSheRuns & { userId: string | null }> {
    const me: any = await Promise.resolve(this.prisma.person.findFirst({ where: { organizationId, externalId: who, active: true }, select: { linkedUserId: true, email: true, phone: true } })).catch(() => null);
    const userId = me?.linkedUserId ?? null;
    if (!userId) return { live: [], herNumberIsMissing: false, userId };
    /*
     * AN ADMIN CHANGES ANY CHECK-IN HERE, AS THE WRITERS ALREADY LET HER (the 19 December demo run, issue 5). Patience, the office's admin, asked "Send the
     * Federal liaison question at 9am" and read "You do not have a Federal liaison check-in set up yet", because the set-up read only the
     * check-ins she started. The writers it calls (updateTimeline, takeSomebodyOff, resendParticipantInvite, addParticipant) let an admin of the
     * organisation act on any of its check-ins, so the set-up reads the same ones.
     */
    const anAdmin = (await this.roleHere(organizationId, userId).catch(() => null)) === 'ADMIN';
    const grounds: any[] = (await Promise.resolve((this.prisma as any).ground?.findMany?.({
      /* On hold too, so she can start it again by asking (channels week 1, run 5). */
      where: { organizationId, ...(anAdmin ? {} : { initiatorId: userId }), status: { notIn: [...A_GROUND_IS_OVER, ...A_GROUND_HAS_STOPPED] } },
      orderBy: { createdAt: 'asc' }, take: 40,
      select: { id: true, label: true, brief: true, cadence: true, cadenceAnchorDay: true, ...THE_TIME_IT_OPENS, groundAuditLog: true, status: true, initiatorId: true, createdByUserId: true, checkIns: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true, availableFrom: true } }, participants: { where: { leftAt: null }, select: { id: true, userId: true, email: true, nameGiven: true, inviteHeldAt: true, user: { select: { firstName: true, lastName: true } }, ...WHAT_SAYS_SOMEBODY_JOINED } } },
    })).catch(() => [])) ?? [];
    /* Who has joined, by the one joined rule every page and email reads (D-19-R5-01): a sign-in made at set-up is not joining. */
    const notJoined = await whoHasNotJoinedYet(this.prisma, grounds.flatMap((g) => g.participants ?? [])).catch(() => new Set<string>());
    /* Its latest check-in, read by when it opens: one that opens later says when it next asks (run 13, R13-9: Nafula, who had started hers again, read that it "has gone quiet"). */
    const now = theQuietHoursNow();
    const opens = (g: any): Date | null => { const c = g.checkIns?.[0]; return c ? new Date(c.availableFrom ?? c.createdAt) : null; };
    /*
     * THE DAY IT OPENS, WHEN NO DAY WAS SET, IS THE DAY ITS CHECK-INS OPEN (D-240M, day 02 retest 4). A weekly check-in with no day of its own
     * opens a round after the last one (the-check-ins-own-schedule.ts), so it keeps the weekday its check-ins open on. Read as unknown, Lilian's
     * "Remind them on Friday and again on Tuesday" on D2 Breakdowns weekly, which opens on Wednesdays, could not be counted from it: the days
     * were dropped, the model said "I will set the reminders ... on Friday and Tuesday", and the days stayed {2}.
     */
    const zone = (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const theDayItOpens = (g: any): number | null => {
      const at = opens(g);
      if (!at || !['WEEKLY', 'FORTNIGHTLY'].includes(String(g.cadence))) return null;
      const d = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(at.toLocaleDateString('en-GB', { weekday: 'long', timeZone: zone }));
      return d >= 0 ? d : null;
    };
    const answering = grounds.some((g) => g.id === theCheckInTheMailAnswers() && g.status === 'AWAITING_LEAD') ? theCheckInTheMailAnswers() : null;
    /* The questions it asks word for word, as its People and setup page lists them (theQuestionsForPeople), each sentence once, so one can be
       left out by asking (the 20 December demo run, F2.9). */
    const itsQuestions = async (groundId: string): Promise<NonNullable<ALiveCheckIn['questions']>> => {
      const cards: any[] = (await Promise.resolve().then(() => this.grounds?.theQuestionsForPeople?.(groundId)).catch(() => [])) ?? [];
      const out: NonNullable<ALiveCheckIn['questions']> = [];
      for (const q of cards) {
        const text = String(q?.exactQuestion ?? '').trim();
        if (!text || !q?.id) continue;
        const same = out.find((x) => x.text === text);
        if (same) same.itemIds.push(q.id); else out.push({ itemIds: [q.id], text });
      }
      return out;
    };
    const clients = await theClientsOf(this.prisma, grounds.map((g) => g.id));
    const questions = new Map(await Promise.all(grounds.map(async (g) => [g.id, await itsQuestions(g.id)] as const)));
    /* Whoever set each up for somebody else to run, by name, so a hand-over says who it reports to (the 21 December demo run, F1.4). */
    const setters = [...new Set(grounds.map((g) => g.createdByUserId).filter((id: any) => id && id !== userId))];
    const setUp: any[] = setters.length ? ((await Promise.resolve(this.prisma.user.findMany({ where: { id: { in: setters } }, select: { id: true, firstName: true, lastName: true } })).catch(() => [])) ?? []) : [];
    const setUpBy = (g: any): string | null => !g.createdByUserId || g.createdByUserId === g.initiatorId ? null : g.createdByUserId === userId ? 'you'
      : [setUp.find((u) => u.id === g.createdByUserId)?.firstName, setUp.find((u) => u.id === g.createdByUserId)?.lastName].filter(Boolean).join(' ').trim() || null;
    const closing = await this.whatClosingEachProjectNeeds(organizationId, userId);
    const live: ALiveCheckIn[] = grounds.map((g) => ({
      ...(closing.get(g.id)?.closing ? { closing: closing.get(g.id)!.closing } : {}),
      id: g.id, label: String(g.label ?? ''), brief: g.brief ?? null, cadence: g.cadence ?? null, day: g.cadenceAnchorDay ?? theDayItOpens(g), opensAt: g.opensAt ?? null,
      questions: questions.get(g.id) ?? [], changedBefore: theChangesSoFar(g.groundAuditLog, zone), setUpBy: setUpBy(g), client: clients.get(g.id) ?? null,
      ...(opens(g) && opens(g)! > now ? { nextAsksAt: opens(g) } : { lastAskedAt: opens(g) }),
      onHold: A_GROUND_IS_HELD.includes(g.status),
      /* A reply to the mail about one check-in waiting for her answers that one: the others are not offered beside it (D-342M: a lone reply
         to "Efua asked you to lead a check-in: D2Z Audit requests" got "You have two check-ins waiting to start"). */
      waitsForHer: g.status === 'AWAITING_LEAD' && g.initiatorId === userId && (!answering || g.id === answering), waitsForAnAdmin: g.status === 'AWAITING_APPROVAL',
      people: (g.participants ?? []).map((p: any) => ({
        participantId: p.id, email: p.email ?? null, joined: !notJoined.has(p.id), isHer: p.userId === userId, held: !!p.inviteHeldAt, runsIt: !!p.userId && p.userId === g.initiatorId,
        name: [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ').trim() || String(p.nameGiven ?? '').trim() || String(p.email ?? '').split('@')[0] || 'Somebody',
      })),
    }));
    /* A project whose run is over asks nobody anything, and still waits for her to close it. */
    for (const [id, p] of closing) if (p.runIsOver) live.push({ id, label: p.label, brief: null, cadence: null, people: [], client: p.client, runIsOver: true, closing: p.closing });
    const whatsAppIsOn = !!this.whatsapp && (await this.whatsapp.isEnabled().catch(() => false));
    const signIn: any = me?.phone ? null : await Promise.resolve(this.prisma.user.findUnique({ where: { id: userId }, select: { phoneNumber: true } })).catch(() => null);
    /* The lists switched on here that somebody keeps, with who keeps each now, so somebody invited for that work is given it (F4.D3, F5.D3). */
    const suites: any[] = (await Promise.resolve((this.prisma as any).organizationSuite?.findMany?.({ where: { organizationId, isOn: true }, select: { suite: true, answers: true } })).catch(() => [])) ?? [];
    const kept = suites.filter((r) => suiteOf(String(r.suite))?.questions.some((q) => q.id === 'keeper'));
    const keepers: any[] = kept.length ? ((await Promise.resolve(this.prisma.user.findMany({ where: { id: { in: kept.map((r) => String(r.answers?.keeper ?? '')).filter(Boolean) } }, select: { id: true, firstName: true, lastName: true } })).catch(() => [])) ?? []) : [];
    const lists = kept.map((r) => {
      const k = keepers.find((u) => u.id === r.answers?.keeper);
      return { key: String(r.suite), name: `the ${suiteOf(String(r.suite))!.name.toLowerCase()}`, keptBy: k ? [k.firstName, k.lastName].filter(Boolean).join(' ').trim() || null : null };
    });
    return { live, herNumberIsMissing: whatsAppIsOn && !me?.phone && !signIn?.phoneNumber, userId, lists };
  }

  /**
   * EACH PROJECT SHE RUNS THAT SHE CAN CLOSE, with the endings its own page offers and its milestones still open (the 27 December Busara recording).
   * Only whoever runs it may close it, as on the page (ResolutionService.propose), so an admin is offered nobody else's. "Not settled yet" is no
   * ending. One whose run is over is read here too: Rafiki asked to close his after its last day, and it was on no list Ask read.
   */
  private async whatClosingEachProjectNeeds(organizationId: string, userId: string): Promise<Map<string, { label: string; client: string | null; runIsOver: boolean; closing: NonNullable<ALiveCheckIn['closing']> }>> {
    const projects: any[] = (await Promise.resolve((this.prisma as any).ground?.findMany?.({
      where: { organizationId, initiatorId: userId, kindOfWork: { in: [...THE_PROJECT_KINDS] }, status: { notIn: [...A_GROUND_IS_OVER, ...NOT_SHARED_YET] }, participants: { some: { userId } } },
      orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, label: true, status: true, scenario: true, kindOfWork: true },
    })).catch(() => [])) ?? [];
    const ids = projects.map((g) => g.id);
    const [targets, milestones, clients] = await Promise.all([
      /* Which of them count towards a target, because that decides how each can end (theEndingsAreOf). */
      ids.length ? theTargetsNow<{ groundId: string }>(this.prisma, { groundId: { in: ids } }, { select: { groundId: true } }) : ([] as { groundId: string }[]),
      ids.length ? Promise.resolve((this.prisma as any).workItem?.findMany?.({ where: { groundId: { in: ids }, kind: 'milestone', mergedIntoId: null }, orderBy: { dueAt: 'asc' }, select: { id: true, groundId: true, name: true, stage: true } })).catch(() => []) : [],
      theClientsOf(this.prisma, ids),
    ]);
    return new Map(projects.map((g) => [g.id, {
      label: String(g.label ?? ''), client: clients.get(g.id) ?? null, runIsOver: A_GROUND_HAS_STOPPED.includes(g.status),
      closing: {
        endings: endStatesFor(theEndingsAreOf({ ...g, objectives: targets.filter((t) => t.groundId === g.id) })).filter((e) => e.value !== 'NOT_YET').map((e) => ({ value: e.value, label: e.label })),
        open: ((milestones ?? []) as any[]).filter((m) => m.groundId === g.id && !THE_FINISHED_STAGES.has(String(m.stage ?? ''))).map((m) => ({ id: m.id, name: String(m.name ?? '') })),
      },
    }]));
  }

  /** Her yes to closing a project: the milestones she said are finished through the board's one writer, then the page's own way to close it. */
  private async closeTheProject(userId: string, c: AChange & { closing: NonNullable<AChange['closing']> }): Promise<AWrite> {
    const marked: string[] = [];
    try {
      for (const m of c.closing.finished) {
        await this.board.updateWorkItem(c.checkInId, m.id, userId, { stage: m.accepted ? 'Accepted' : 'Delivered' });
        marked.push(m.name);
      }
      const resolution = this.moduleRef?.get(ResolutionService, { strict: false });
      if (!resolution) throw new Error('No way to close it here');
      await resolution.propose(c.checkInId, userId, c.closing.ending.value, c.closing.why);
      return { kind: 'project closed', groundId: c.checkInId, label: c.label, ending: c.closing.ending.label, finished: marked };
    } catch (err: any) {
      /* What was marked before it failed stays marked, so it is said. */
      const why = `It was not closed. ${whatAPersonMayReadOf(err, 'Something went wrong on our side.')}${marked.length ? ` ${saidAsAList(marked).replace(/^./, (x) => x.toUpperCase())} ${marked.length === 1 ? 'is' : 'are'} still marked as finished.` : ''}`;
      return { kind: 'not changed', label: c.label, why };
    }
  }

  /**
   * ONE TURN OF THE SET-UP. The model reads the whole conversation and the check-ins she runs, and writes the reply; its people are checked
   * against the roster and her own words, and its changes against what she runs (theModelsTurn). Once nothing is missing, the whole of it is
   * said back in the product's words and waits for her yes. The draft is one row, updated in place while it talks, and each say-back its own row (R93: each turn made a fresh row, so a
   * draft opened on 31 August was never let go). 'stops' when she asked to stop, 'something_else' when the message is about something else
   * (only where that may be so).
   */
  private async theNextSetUpTurn(organizationId: string, who: string, draft: any | null, message: string, mayBeSomethingElse: boolean, wanted: string | null = null): Promise<Reply | 'stops' | 'something_else'> {
    const kept: TheSetupSoFar = { ...NOTHING_YET, ...(draft?.payload ?? {}) };
    const so: TheSetupSoFar = { ...kept, newOnes: kept.newOnes ?? [], changes: kept.changes ?? [], said: kept.said ?? [] };
    /* A set-up that starts as a reply to the year-end offer starts from what Groundwork wrote, the day its check-ins start included (engagement/the-new-year.ts). */
    const asked: string | null = draft?.summary ?? (await this.whatGroundworkWroteThem(organizationId, who));
    /* Everybody in the organisation, by the name the lead uses, with what is kept for them (theRosterASetUpReads, D-08-05). */
    const roster: OnTheRosterForSetUp[] = await theRosterASetUpReads(this.prisma, organizationId);
    const runs = await this.whatSheRuns(organizationId, who);
    const version = await this.prompts?.getActive(CHECK_IN_SETUP_PROMPT_KEY).catch(() => null);
    /* The main model, thinking a little: the fast one put the whole team in when she named one person (real run, 24 November), and who is in it is who gets invited. */
    /*
     * A SET-UP STARTED AFRESH READS WHAT WAS JUST SAID IN ASK (the 19 December demo run, issue 8). Patience moved a check-in to 10am, which was
     * done at once and closed that set-up; her next words, "Put it back to how it was", began a new one with no conversation, and were answered
     * "Which check-in do you mean". Her last turns in Ask, from the one reader of them, are the conversation so far, so the model works out which
     * check-in and what "how it was" means. Read for the model only; nothing of them is kept on the set-up.
     */
    const earlier = so.said.length ? [] : await whatWasSaidJustBefore(this.prisma, organizationId, { externalId: who });
    const saidBefore = earlier.flatMap((t, i) => (t.from === 'them' ? [{ words: t.said, asked: earlier[i - 1]?.from === 'groundwork' ? earlier[i - 1].said : null }] : []));
    const asItWasHeard: TheSetupSoFar = saidBefore.length ? { ...so, said: saidBefore } : so;
    const raw = await Promise.resolve((this.engine as any).extract?.(version?.content ?? CHECK_IN_SETUP_PROMPT, [{ role: 'user', content: [theTurnForTheModel(asItWasHeard, roster, who, message, runs, theQuietHoursNow().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Nairobi' }), asked, wanted), await whatTheSetUpMayNotOffer(this.prisma, organizationId, who)].filter(Boolean).join('\n\n') }], CHECK_IN_SETUP_SCHEMA, { thinkingBudget: 1024, anAnswer: true })).catch(() => null);
    const read = theModelsTurn(raw, asItWasHeard, roster, who, message, runs.live, runs.lists ?? []);
    /* What it suggested, and her "not now", kept by the one store of suggestions (D-168). */
    await keepWhatTheSetUpSuggested(this.prisma, organizationId, who, read).catch(() => undefined);
    if (read?.stops) return 'stops';
    if (read?.somethingElse && mayBeSomethingElse) return 'something_else';
    const said = message.trim() ? [...so.said, { words: message, asked }] : so.said;
    /* Nobody she names is written anywhere before her yes: the yes places each person through the one owner of how a person comes in
       (theirPlaceHereOnceAdded), which makes their roster row then, as a guest when they are from another company (D-01-R7-01). */
    let next: TheSetupSoFar = { ...(read?.so ? withoutTheLeadAsSomebodyToInvite(read.so, roster, who) : so), said, asked: 'talking' };
    /* Every day in what she reads is said by the one date writer, never as the stored YYYY-MM-DD the model was given (D-336A: "ending on 2027-01-15"). */
    let says = (read?.reply ? read.reply.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => aDateSaid(d)) : '') || whatToSayWithNoModel(next);
    /* What is in it, to tell a change from a doubt: "not sure" at the say-back changes nothing, and was answered with the whole say-back again. */
    /* Each field named, never the rows as they are: a draft read back from the database has its keys in another order (jsonb), so the same
       restart said back fifteen days earlier never compared equal, and Nafula's question was answered with the say-back again (channels month, run 6, R6-19). */
    const aPerson = (p: APerson) => [p.name, p.email ?? '', p.phone ?? ''];
    const whatItHolds = (x: TheSetupSoFar) => JSON.stringify([
      x.newOnes.map((n) => [n.name ?? '', (n.questions ?? []).join(), n.updatesOn ?? '', n.cadence ?? '', n.day ?? '', n.startsOn ?? '', (n.workingDays ?? []).join(), n.endsOnByDefault ? '' : n.endsOn ?? '', n.lead ? aPerson(n.lead) : '', n.people.map(aPerson), (n.targets ?? []).map((t) => [t.name, t.target ?? '', t.unit ?? '', t.whose, t.dueOn ?? '', !!t.limit]), JSON.stringify(n.chasing ?? null), n.timeAsked ?? '', n.opensAt ?? '', n.contract ? theContractSoFar(n.contract) : '']),
      x.changes.map((c) => [c.checkInId, c.brief ?? '', c.cadence ?? '', c.day?.to ?? '', c.opensAt?.to ?? '', c.name ?? '', (c.workingDays?.days ?? []).join(), c.startsOn ?? '', (c.add ?? []).map(aPerson), c.handTo ? [c.handTo.participantId ?? '', c.handTo.email ?? ''] : '', !!c.resume, !!c.confirm, !!c.close, JSON.stringify(c.closing ?? null), JSON.stringify(c.chasing ?? null), (c.remove ?? []).map((p) => p.participantId), (c.sendAgain ?? []).map((p) => p.participantId), (c.leaveOut ?? []).map((q) => q.itemId)]),
      x.myPhone ?? '',
      (x.invite ?? []).map(aPerson),
    ]);
    const unchangedAtTheSayBack = kept.asked === 'confirm' && !!read?.reply && whatItHolds(kept) === whatItHolds(next);
    /* The one rule on who may open a check-in, read as soon as a new one is talked about, before anything is said yes to (D-090; retest 25,
       D-19-R25-01: Omari, who may not open one, read "Yes, right here" and was refused only once he had named the people). */
    /* Asked for something the set-up kept nothing of, with nothing asked back: the model's words would be a promise nobody keeps ("I will handle
       that", 25 December 2026), so what is said is that it was not done. */
    if (read?.asksForSomething && !read.reply.includes('?') && [so, next].every((x) => whatItHolds(x) === whatItHolds(NOTHING_YET))) says = next.cannotDo ?? next.alreadySo ?? NOT_KEPT_HERE;
    const mayOpen = next.newOnes.length && runs.userId ? await this.grounds.mayOpenHere(organizationId, runs.userId) : null;
    if (mayOpen && !mayOpen.may) {
      says = mayOpen.because;
      next = { ...next, newOnes: [], asked: 'talking' };
    } else if (unchangedAtTheSayBack) {
      /* Nothing changed: her doubt or question is answered in the model's words (what she can change, and that nothing is done until her yes), and the yes still does it. */
      next = { ...kept, said, asked: 'confirm' };
    } else if (readyToSayBack(theReadyPart(next).ready) && read?.plainlyAsked && itIsHersAlone(theReadyPart(next).ready)) {
      /* Her own words plainly asked for exactly this, and it reaches nobody else: done, and said as done (itIsHersAlone, R9-15). */
      if (draft) await this.prisma.assistantProposal.update({ where: { id: draft.id }, data: { summary: says, payload: stampedHere(next) as never, state: 'ACCEPTED' as never, resolvedAt: new Date() } });
      else await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: CHECK_IN_SETUP_KIND, summary: says, payload: stampedHere(next) as never, state: 'ACCEPTED' as never, resolvedAt: new Date() } });
      return this.writeTheCheckInSetUp(organizationId, who, next);
    } else if (readyToSayBack(theReadyPart(next).ready)) {
      /* The say-back is the product's own words, before anything is opened, changed or sent. Each new check-in's situation and kind of work are read from her words, so what is said back is what is opened.
         Only what has all it needs is said back, and her yes opens that; a check-in still missing something waits, and is asked about after (theReadyPart, R10-6). */
      const { ready, later } = theReadyPart(next);
      /* The organisation's time zone, so a time she asked for is answered with the hour it opens in it (D-233). */
      const zone = (await Promise.resolve().then(() => theOrganisationsZone(this.prisma as any, organizationId)).catch(() => null)) ?? undefined;
      const newOnes = await Promise.all(ready.newOnes.map(async (n) => itsEndSaidBack({ ...n, ...(zone && n.timeAsked ? { zone } : {}), ...(await this.theSituationAndKindSheMeans(organizationId, said, n)), ...(n.contract && runs.userId ? { contract: { ...n.contract, paymentDays: n.contract.paymentDays ?? (await theUsualDaysToPay(this.prisma, organizationId)), settles: await whatTheContractSettles(this.prisma, organizationId, runs.userId, n.contract) } } : {}) })));
      const told = await this.howEachIsInvited(organizationId, { ...ready, newOnes }, !!mayOpen?.waits);
      says = saidBack(told, runs);
      next = { ...next, newOnes: [...told.newOnes, ...later], changes: told.changes, asked: 'confirm' };
    }
    /*
     * EACH SAY-BACK IS ITS OWN ITEM (B3; D-20-06, D-08-08). The draft was one row, updated in place, so a say-back shown in one window was
     * overwritten by the next turn in another, and a yes accepted a say-back it was never shown. A new say-back is stored as a new row before it
     * is shown, and the row it replaces is closed; a turn that only talks keeps updating the draft it is on.
     */
    const aNewSayBack = next.asked === 'confirm' && !unchangedAtTheSayBack;
    if (draft && aNewSayBack) await this.prisma.assistantProposal.update({ where: { id: draft.id }, data: { state: 'DROPPED' as never, resolvedAt: new Date() } }).catch(() => undefined);
    const proposal = draft && !aNewSayBack
      ? await this.prisma.assistantProposal.update({ where: { id: draft.id }, data: { summary: says, payload: stampedHere(next) as never } })
      : await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: CHECK_IN_SETUP_KIND, summary: says, payload: stampedHere(next) as never } });
    const reply: Reply = next.asked === 'confirm'
      ? rules('start_a_check_in', text(says), { type: 'proposal', proposalId: proposal?.id ?? draft?.id, summary: says })
      : rules('start_a_check_in', text(says));
    return read ? { ...reply, composedBy: 'model', promptVersionId: version?.id ?? null } : reply;
  }

  /**
   * HOW EACH INVITATION WILL GO, AS THE SENDER DECIDES IT (howTheInvitationGoes; 20-day run, D-094), read for the say-back so it says what the
   * sender will do: the number on record for them, else the one she just gave, and whether the check-in is kept in the app.
   */
  private async howEachIsInvited(organizationId: string, s: TheSetupSoFar, waitsForAnAdmin = false): Promise<TheSetupSoFar> {
    const how = (email: string | null | undefined, phone: string | null | undefined, overWhatsApp?: boolean | null) => howTheInvitationGoes(this.prisma, this.whatsapp, { organizationId, email, phone, overWhatsApp });
    const onRecord = async (email: string | null | undefined) => (email ? await theNumberOnRecord(this.prisma as any, organizationId, { email }).catch(() => null) : null);
    /* Why WhatsApp will not carry a number she gave, in the add-on's own words, the one owner of the limit (D-03-R1-03). */
    const whyNot = async (phone: string): Promise<string | undefined> => {
      const [{ WhatsAppAddOnService }, { PricingService }] = await Promise.all([import('../billing/whatsapp-add-on.service'), import('../billing/pricing.service')]);
      const may = await new WhatsAppAddOnService(this.prisma as any, new PricingService(this.prisma as any, undefined as any)).mayWeSend(organizationId).catch(() => null);
      return may && !may.send ? may.saying : undefined;
    };
    const person = async (p: APerson, overWhatsApp?: boolean | null): Promise<APerson> => {
      const phone = (await onRecord(p.email)) ?? p.phone;
      const invited = await how(p.email, phone, overWhatsApp);
      const because = phone && !invited.onWhatsApp && overWhatsApp !== false ? await whyNot(phone).catch(() => undefined) : undefined;
      return { ...p, invited: { ...invited, ...(because ? { notOnWhatsAppBecause: because } : {}) } };
    };
    const newOnes = await Promise.all(s.newOnes.map(async (n) => ({ ...n, waitsForAnAdmin, people: await Promise.all(n.people.map((p) => person(p))) })));
    const changes = await Promise.all(s.changes.map(async (c) => {
      if (!c.add.length && !c.sendAgain?.length) return c;
      const ground: any = await Promise.resolve(this.prisma.ground.findFirst({ where: { id: c.checkInId, organizationId }, select: { overWhatsApp: true } })).catch(() => null);
      const sendAgain = await Promise.all((c.sendAgain ?? []).map(async (p) => {
        const row: any = await Promise.resolve(this.prisma.groundParticipant.findFirst({ where: { id: p.participantId }, select: { email: true } })).catch(() => null);
        return { ...p, invited: await how(row?.email, await onRecord(row?.email), ground?.overWhatsApp) };
      }));
      return { ...c, add: await Promise.all(c.add.map((p) => person(p, ground?.overWhatsApp))), ...(c.sendAgain ? { sendAgain } : {}) };
    }));
    const invite = s.invite?.length ? await Promise.all(s.invite.map((p) => person(p))) : s.invite;
    return { ...s, newOnes, changes, ...(invite ? { invite } : {}) };
  }

  /** The year-end offer or the welcome back, when their reply may answer it: what Groundwork wrote them. Null otherwise. */
  private async whatGroundworkWroteThem(organizationId: string, who: string): Promise<string | null> {
    const me: any = await Promise.resolve(this.prisma.person.findFirst({ where: { organizationId, externalId: who, active: true }, select: { linkedUserId: true } })).catch(() => null);
    /* By email, what Groundwork wrote them is the mail they are replying to (D-244M: "Fine by me, start it." answers the lead mail). */
    return theMailTheyRepliedTo() ?? (await theNewYearMessageWaitingFor(this.prisma, me?.linkedUserId ?? null, theQuietHoursNow()).catch(() => null))?.said ?? null;
  }

  /**
   * HER NEXT MESSAGE IN THE SET-UP. At the say-back, her yes writes it and her no stops it, read against the say-back itself: something is
   * opened, changed and sent, so those two are never the set-up model's to answer. Everything else is the model's to read: a change, a question, a correction. A message about something else lets
   * the draft go, and is answered as itself (the one reading lets it go first, whatTheMessageIs, when it reads the message as something else).
   */
  private async resolveParkedCheckInSetup(organizationId: string, personId: string, who: string, parked: any, message: string, where?: { groundId?: string; userId?: string | null }): Promise<Reply> {
    const so = { ...NOTHING_YET, ...(parked.payload as TheSetupSoFar) };
    const close = (state: 'ACCEPTED' | 'DECLINED' | 'DROPPED') => this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: state as never, resolvedAt: new Date() } });
    /* At the say-back, her yes in any words is read against the very say-back (theirAnswerToWhatWasAsked), so a yes is always the write and
       never the model's words: "Great, go ahead" was answered by the model with "I have updated the finance check-in" and nothing was written
       (Halden round 3, group 7). A yes with a change in it is not a yes, and goes to the model as a change. */
    /* One read beside the say-back decides, as for every say-back (whatTheyDoWithTheSayBack, D-137): only a yes opens it, a no stops it, and a
       correction or a change in any words ("No, Brian leads it", "Good. Call it D2 finance Fridays") is a change, said back again (D-164,
       D-165). The yes-or-no reading decides only when it cannot be read. */
    const read = so.asked === 'confirm' ? await whatTheyDoWithTheSayBack(this.engine as any, this.prompts as any, { message, sayBack: whatWaitsBesideTheMailTheyRepliedTo(parked.summary) }) : null;
    const plain = so.asked !== 'confirm' ? 'changes' : read?.does ?? ({ accept: 'yes', decline: 'no', 'not read': 'not read' } as Record<string, string>)[await this.theirAnswerToWhatWasAsked(parked, message)] ?? 'changes';
    if (plain === 'not read') return this.theirAnswerWasNotRead();
    if (plain === 'yes') {
      await close('ACCEPTED');
      const written = await this.writeTheCheckInSetUp(organizationId, who, so);
      /* Something else said beside the yes is answered after it, never lost (D-211). */
      return read?.besides ? this.withWhatElseTheySaid(organizationId, personId, read.besides, written, where?.groundId) : written;
    }
    /*
     * A TARGET'S DATE IS CHANGED ON THE TARGET, NEVER WRITTEN INTO WHAT THE CHECK-IN IS FOR (D-378M). Zainab's email moving her truck targets to
     * 19 March reached a set-up waiting on that door, which could not change a target, so it wrote the date into what the people read, and
     * her yes rewrote the purpose and left the targets due 12 March. While a draft only changes check-ins that run, a change to a goal on
     * one of them goes to the goal reader, said back for her yes there, and the draft is let go.
     */
    if (plain !== 'no' && !(so.newOnes ?? []).length) {
      const userId = await this.signedInAs(organizationId, who).catch(() => null);
      const goal = userId ? await this.theGoalChangeSaidBackFirst(organizationId, who, userId, where?.groundId ?? null, message).catch(() => null) : null;
      if (goal) {
        await close('DROPPED').catch(() => undefined);
        return goal;
      }
    }
    const turn = plain === 'no' ? 'stops' : await this.theNextSetUpTurn(organizationId, who, parked, message, true);
    if (turn === 'stops') {
      await close('DECLINED');
      return rules('start_a_check_in', text(SETUP_STOPPED));
    }
    if (turn === 'something_else') {
      /* Answered as itself first: when that answer is the set-up again ("Set up a check-in" said in the middle of one), it carries this draft on
         in place, so what she said is kept. Otherwise the draft is set aside, so it never takes every message all quarter; it is picked up again
         when she comes back to it (offerToOpenOne), and Ask reads it meanwhile. */
      const asked = String(parked.summary ?? '');
      const reply = await this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId);
      await Promise.resolve().then(() => this.prisma.assistantProposal.updateMany({ where: { id: parked.id, state: 'PARKED', summary: asked }, data: { state: 'DROPPED', resolvedAt: new Date() } })).catch(() => undefined);
      return reply;
    }
    return turn;
  }

  /**
   * SETTING AN OBJECTIVE, WHICH IS THE ONE LANE THAT STARTS SOMETHING.
   *
   * Every other lane answers a question about records that already exist. This one opens a draft
   * and then asks for the four things a draft needs, one at a time, refusing an answer that is a
   * way of getting past the question rather than answering it.
   *
   * IT DOES NOT WRITE THE OBJECTIVE. The draft has to be agreed by the people on it, and seeding is
   * a separate act with its own refusals — one of which is that nobody has said why the number is
   * the one that matters. An assistant that could turn a two-minute conversation into an official
   * target would be the fastest way to fill this system with objectives nobody agreed.
   *
   * THE QUESTIONS ARE THE DRAFT'S, NOT THIS LANE'S. `askNext` comes back from the drafting service,
   * so the screen and the conversation ask the same thing in the same words — and adding a fifth
   * question later does not mean remembering to add it here too.
   */
  private async setAnObjective(organizationId: string, who: string | null, message: string): Promise<Reply> {
    if (!who) {
      return rules(
        'set_an_objective',
        text('I cannot see you in your organisation records, so I cannot open a draft in your name.'),
      );
    }

    /*
     * AN OPEN DRAFT IS CONTINUED, NEVER DUPLICATED. Somebody saying "let's set an objective" twice
     * in one conversation means they are still on the first one — and a second draft would split
     * the answers across two records, each looking half-finished.
     */
    const open = await this.prisma.objectiveDraft.findFirst({
      where: { organizationId, initiatorExternalId: who, state: { in: ['DRAFTING', 'CONTESTED'] } },
      orderBy: { updatedAt: 'desc' },
    });

    /* An open draft is taken up only where its question was the last thing said to them, the one rule continueTheDraft keeps: a draft left
       days earlier took Wanjiru's target for her Friday finance check-in and answered "R5 app adoption h has your answers" (D-173, D-209). */
    const lastSaid = open ? ((await Promise.resolve().then(() => ownAskTurns(this.prisma as any, organizationId, who, { select: { lane: true }, take: 1, role: 'assistant' })).catch(() => [])) ?? [])[0] as any : null;
    if (open && lastSaid?.lane === 'set_an_objective') {
      const next = whatToAskForNext(open);
      if (!next) return this.offerToSeed(organizationId, who, open);
      return rules('set_an_objective', text(`I am still working on "${open.workingTitle}" with you. ${next.asks}`));
    }

    /*
     * The working title is the person's own words, minus the asking. Not the model's paraphrase:
     * this becomes the objective's title if the draft survives, and a title nobody typed is one
     * nobody recognises in the list a fortnight later.
     */
    const workingTitle = whatTheyWantToCallIt(message);
    if (!workingTitle) {
      return rules(
        'set_an_objective',
        text('What is it about? A few words is enough to start - the title can change.'),
      );
    }

    const draft = await this.drafts.start(organizationId, who, { workingTitle });
    const next = whatToAskForNext(draft);

    return rules(
      'set_an_objective',
      text(`I have started a draft called "${draft.workingTitle}". ${next ? next.asks : ''}`.trim()),
    );
  }

  /**
   * THE ROLE INTERVIEW, ONE QUESTION AT A TIME (request 25; D-16-R6-01, D-16-R6-02, D-16-R7-01, D-16-R7-02).
   *
   * An admin sent it; it waits as the one parked request of its kind from the invitation to the yes, and its summary is what it asks now.
   * The model reads each message beside that and the facts about it (theirTurnInTheInterview). Before they begin, a message about something
   * else is answered as itself (null here), and the one reader of what waits says the invitation once. Once begun, an answer is kept for the
   * question waiting, a question is answered and the question waiting asked again, a change to an earlier answer is made, and a message about
   * something else entirely is answered as itself while the interview keeps waiting. With all four in they are said back, a change is said
   * back again, and only a yes (typed or pressed) writes the row (decision 12). Nothing they said is dropped while it is open.
   */
  private async theInterviewHears(organizationId: string, who: string, parked: any, message: string, buttonSays?: 'yes' | 'no'): Promise<Reply | null> {
    const p = parked.payload as InterviewPayload;
    const facts = buttonSays ? '' : theFactsAboutTheInterview(await whoReadsTheRoleMap(this.prisma, organizationId), await this.whoSentTheInterview(p));
    const turn = buttonSays ? pressed(buttonSays === 'yes') : await theirTurnInTheInterview(this.engine as any, this.prompts as any, p, message, facts);
    const keep = (next: InterviewPayload) => this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { summary: whatTheInterviewAsks(next), payload: next as never } });
    const said = (next: InterviewPayload, ...first: string[]): Reply => {
      const asks = whatTheInterviewAsks(next);
      const reply = rules('role_interview', ...[...first.filter(Boolean), asks].map((t) => text(t)));
      return atTheSayBack(next) ? { ...reply, blocks: [...reply.blocks, { type: 'proposal', proposalId: parked.id, summary: asks }] } : reply;
    };
    const changed = Object.keys(turn.changes) as TheFourKeys[];

    if (turn.stops && !changed.length) {
      /* At the say-back a no saves nothing, and the four questions can be gone through again; before it, they stop. */
      if (atTheSayBack(p)) { await keep({ ...p, started: false, answered: 0, answers: {}, corrections: [] }); return rules('role_interview', text(LEFT)); }
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('role_interview', text(NOT_NOW_SAID));
    }
    if (!p.started) {
      if (turn.begins) { const next = { ...p, started: true, answered: 0, answers: {} }; await keep(next); return said(next); }
      return turn.reply ? said(p, turn.reply) : null;
    }
    if (atTheSayBack(p) && turn.agrees && !changed.length) return this.theInterviewIsSaved(organizationId, who, parked, p);
    if (turn.elsewhere && !turn.answer && !changed.length && !turn.reply) return null;

    if ([turn.answer, ...Object.values(turn.changes)].some((t) => (t ?? '').length > LONGEST_ANSWER)) return said(p, TOO_LONG);
    const answers = { ...p.answers, ...turn.changes };
    const answered = turn.answer && !atTheSayBack(p) ? p.answered + 1 : p.answered;
    if (answered > p.answered) answers[THE_FOUR[p.answered].key] = turn.answer;
    if (answered === p.answered && !changed.length) return said(p, turn.reply || EMPTY);
    /* What they said when they changed an answer is kept with the answers, and saved with them (D-16-R8-02). */
    const corrections = changed.length ? [...(p.corrections ?? []), aCorrection(p, changed, message, new Date())] : p.corrections;
    const next = { ...p, answers, answered, corrections, promptVersionId: turn.promptVersionId ?? p.promptVersionId ?? null };
    await keep(next);
    return said(next, turn.reply, changed.length ? CHANGED(changed) : '');
  }

  /** Who sent the interview, by name, for the facts a question about it is answered from. */
  private async whoSentTheInterview(p: InterviewPayload): Promise<string | null> {
    if (!p.sentByUserId) return null;
    const u: any = await Promise.resolve(this.prisma.user?.findUnique?.({ where: { id: p.sentByUserId }, select: { firstName: true, lastName: true } })).catch(() => null);
    return [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim() || null;
  }

  /** The yes to the say-back writes one row, and the interview is done. */
  private async theInterviewIsSaved(organizationId: string, who: string, parked: any, p: InterviewPayload): Promise<Reply> {
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who, active: true }, select: { id: true } });
    if (!person) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('role_interview', text('I could not save that, because I can no longer see you in your organisation records.'));
    }
    const a = p.answers as TheFourAnswers;
    /* One record: the four answers, and every change they made with their words and when (D-16-R8-02). The role map and Ask read it. */
    await this.prisma.roleInterviewAnswer.create({
      data: {
        organizationId, personExternalId: who, roleName: p.roleName,
        owns: a.owns, decides: a.decides, dependsOn: a.dependsOn, dependedOnBy: a.dependedOnBy,
        ...(p.corrections?.length ? { corrections: p.corrections as unknown as Prisma.InputJsonValue } : {}),
        promptVersionId: p.promptVersionId ?? null,
      },
    });
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    return rules('role_interview', text(SAVED(p.roleName)));
  }

  // ------------------------------------ a suite set up by talking ------------------------------------

  /**
   * DECISION 85: "Set up our employee leave process". An admin may set up every suite; whoever holds the
   * HR duty may set up leave and reviews, and whoever holds the finance duty spending and time sheets
   * ("The company/admin/HR/finance lead sets up the rules once"). The server says so again on the yes,
   * because every write goes through SuitesService, which refuses anybody else. Anybody else is told
   * plainly who sets it up, and nothing is parked or changed.
   */
  private async setUpASuite(organizationId: string, who: string, userId: string | null, suite: SetUpSuite, message: string, first = '', then: SuiteKey[] = [], justThese = false): Promise<Reply> {
    const pasted = userId && this.suites ? await this.thePoliciesPastedRead(organizationId, who, userId, [suite, ...then], message, { justThese }) : null;
    if (pasted) return pasted;
    if (!userId || !(await this.maySetUpHere(organizationId, userId, suite))) {
      const refused = rules('set_up_a_suite', text(await this.whoSetsThisUp(organizationId, suite)));
      return userId && then.length ? this.thenTheRestOrTheNextStep(organizationId, who, userId, refused, then, message) : refused;
    }
    if (!this.suites) return rules('set_up_a_suite', whyNot(`I cannot set up ${SUITE_IN_WORDS[suite]} from here yet. You can set them up on the Suites page.`));
    const known = await this.whatIsKnownToSetUp({ userId, organizationId }, suite);
    /*
     * THE SETUP CHECK FIRST (Batch S, S3): when approvals depend on reporting lines and some are missing, I say so before the
     * first question, from the same check the Suites page shows, and offer to set them. The admin can also carry on.
     */
    const read = await readForTheCheck(this.prisma, organizationId).catch(() => null);
    const check = read ? theSetupCheck(suite, { ...read, ask: 'me' }, userId) : null;
    const lead = check && !check.ready
      ? `Before we start, here is what is missing. ${check.said.join(' ')} You can tell me now, or carry on and I will set up the rest.`
      : undefined;
    /* A written policy on the Desk is read first, and only what it does not say is asked; with none, the admin is offered to give one (Hafsah, 20 November 2026). */
    let plan: ASetUpPlan = { ...startPlan(suite, message, known), ...(then.length ? { then: { suites: then, words: message } } : {}) };
    /* The first message is read as every later answer is, so what it already says is never asked (20-day run, D-057: "21 days" and "their manager approves" were asked again);
       and as a change, so what she says now wins over what is stored (D-091: "18 days of holiday" was said back as the 21 stored). */
    plan = (await readIntoTheSetUp(this.engine as any, this.prompts as any, plan, message, known, true).catch(() => ({ plan, used: 0 }))).plan;
    let fromThePolicy = '';
    const policy = await thePolicyOnTheDesk(this.engine as any, suite, await readTheDesk(this.prisma, organizationId).catch(() => [])).catch(() => null);
    const itsWords = policy ? await readOneDocument(this.prisma, organizationId, policy.key).catch(() => null) : null;
    if (policy && itsWords) {
      const read = await readIntoTheSetUp(this.engine as any, this.prompts as any, plan, itsWords.text, known).catch(() => ({ plan, used: 0 }));
      if (read.used) { plan = read.plan; fromThePolicy = READ_FROM_THE_DESK(policy.title); }
    }
    /* Each part its own paragraph, not one block (Hafsah's screenshots, 20 November 2026). */
    const opening = `${[first, lead, fromThePolicy || SEND_ME_THE_POLICY(suite)].map((x) => (x ?? '').trim()).filter(Boolean).join('\n\n')}\n\n`;
    return this.askOrSayBack(organizationId, who, plan, known, { lead: opening });
  }

  /**
   * THE POLICIES IN THE SAME MESSAGE (the-policies-pasted.ts): every suite they cover is read from them, and said back for one yes. A suite that
   * cannot work without something they do not say is asked about after that yes, or now when it is the only one. Null when the message holds no
   * policy. `justThese`: the suites left from policies already said back. `several`: only policies for more than one suite, while one is being set up.
   */
  private async thePoliciesPastedRead(organizationId: string, who: string, userId: string, named: SuiteKey[], message: string, how: { justThese?: boolean; several?: boolean } = {}): Promise<Reply | null> {
    const reader = { userId, organizationId };
    const readIn = async (words: string) => {
      const people = await Promise.resolve().then(() => this.suites!.duties(reader)).then((d) => d.people).catch(() => [] as { name: string }[]);
      return thePoliciesPasted(this.extractOrNothing(), words, people);
    };
    let read = await thePoliciesInThisMessage(message, () => readIn(message));
    /* None in this message, and the suites they name are still to be set up: what they pasted as they set the organisation up is kept with the
       suites offered then, whatever became of that offer, so it is read and never asked for again. */
    if (!read && named.length && !how.several) {
      const kept = await this.wordsKeptFromTheStart(organizationId, who, named);
      const from = kept && !message.includes(kept) ? await readIn(kept) : null;
      const suites = from?.suites.filter((s) => named.includes(s)) ?? [];
      if (from && suites.length) { read = { ...from, suites }; message = `${kept}\n\n${message}`; }
    }
    if (!read || (how.several && read.suites.length < 2)) return null;
    const theirs: SetUpSuite[] = [];
    for (const s of read.suites) if ((!how.justThese || named.includes(s)) && (await this.maySetUpHere(organizationId, userId, s))) theirs.push(s);
    if (!theirs.length) return null;
    const plans = await Promise.all(theirs.map(async (s) => {
      const known = await this.whatIsKnownToSetUp(reader, s);
      const begun = startPlan(s, message, known);
      /* Annual leave alone unless the policy names other types, so the notice all leave needs is among the questions it is read for. */
      const start: ASetUpPlan = { ...begun, fromAPolicy: true, ...(s === 'leave' ? { policy: { ...(begun.policy ?? {}), kinds: begun.policy?.kinds ?? [] } } : {}) };
      const said = (await readIntoTheSetUp(this.engine as any, this.prompts as any, start, message, known, true).catch(() => ({ plan: start, used: 0 }))).plan;
      const plan = withTheUsualForTheRest(said, known, read);
      return { plan, known, ready: !nextQuestion(plan, known) };
    }));
    const ready = plans.filter((p) => p.ready);
    const then = [...plans.filter((p) => !p.ready).map((p) => p.plan.suite as SuiteKey), ...named.filter((s) => !(theirs as SuiteKey[]).includes(s))];
    if (!ready.length) return this.askOrSayBack(organizationId, who, { ...plans[0].plan, ...(then.length > 1 ? { then: { suites: then.slice(1), words: message } } : {}) }, plans[0].known);
    const set: ThePoliciesToSet = { plans: ready.map((p) => p.plan), then, words: message, pasted: true, notHere: read.notHere, paymentDays: read.paymentDays, cannotKeep: [] };
    set.cannotKeep = await theRulesNotHeld(this.extractOrNothing(), message, thePoliciesSaid(set, (s) => plans.find((p) => p.plan.suite === s)!.known));
    return this.sayThePoliciesBack(organizationId, who, userId, set);
  }

  /** What this admin typed as they set the organisation up, kept with the suites offered then; null once any suite they now name is on, because its rules are its own. */
  private async wordsKeptFromTheStart(organizationId: string, who: string, named: SuiteKey[]): Promise<string | null> {
    const on = await Promise.resolve().then(() => this.prisma.organizationSuite.findMany({ where: { organizationId, isOn: true, suite: { in: named } }, select: { suite: true, isOn: true } })).catch(() => null);
    if (!on || on.some((r) => r.isOn && named.includes(r.suite as SuiteKey))) return null;
    const offer: any = await Promise.resolve().then(() => this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, kind: SUITES_OFFER_KIND }, orderBy: { createdAt: 'desc' }, select: { payload: true } })).catch(() => null);
    return typeof offer?.payload?.words === 'string' && offer.payload.words.trim() ? offer.payload.words.trim() : null;
  }

  private async sayThePoliciesBack(organizationId: string, who: string, userId: string, set: ThePoliciesToSet, lead = ''): Promise<Reply> {
    const known = new Map(await Promise.all(set.plans.map(async (p) => [p.suite, await this.whatIsKnownToSetUp({ userId, organizationId }, p.suite)] as const)));
    const say = `${lead}${thePoliciesSaid(set, (s) => known.get(s)!)}`;
    await this.unfinishedSetUpsEnd(organizationId, who, set.plans.map((p) => p.suite));
    const proposal = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: SUITE_SETUP_CONFIRM_KIND, summary: say, payload: { ...set.plans[0], policies: set } as never },
    });
    return rules('set_up_a_suite', text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  /** A set-up of one of these suites left unfinished is over once all of it is said back or set together, so it never waits, or takes a message, after. */
  private async unfinishedSetUpsEnd(organizationId: string, who: string, suites: SetUpSuite[]): Promise<void> {
    const waiting: any[] = (await Promise.resolve().then(() => this.prisma.assistantProposal.findMany({ where: { organizationId, personExternalId: who, state: 'PARKED', kind: { in: [SUITE_SETUP_KIND, SUITE_SETUP_CONFIRM_KIND] } }, select: { id: true, payload: true } })).catch(() => [])) ?? [];
    for (const w of waiting) if (suites.includes((w.payload as ASetUpPlan | null)?.suite as SetUpSuite)) await this.prisma.assistantProposal.update({ where: { id: w.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
  }

  /** The one yes: each suite written by the writer every set-up uses, then the days to pay, and the reply says only what was really set. */
  private async writeThePolicies(organizationId: string, userId: string, parked: any, set: ThePoliciesToSet): Promise<Reply> {
    const reader = { userId, organizationId };
    const done: SetUpSuite[] = [];
    const not: string[] = [];
    for (const plan of set.plans) {
      const why = await this.whyItCannotBeSetUp(reader, plan, await this.whatIsKnownToSetUp(reader, plan.suite), false);
      if (why === null) done.push(plan.suite);
      else not.push(why === 403 ? await this.whoSetsThisUp(organizationId, plan.suite) : SET_UP_REFUSED(plan.suite, why));
    }
    const paymentDays = set.paymentDays && (await this.isAnAdminHere(organizationId, userId)) ? set.paymentDays : null;
    if (paymentDays) await keepTheUsualDaysToPay(this.prisma, organizationId, userId, paymentDays);
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    await this.unfinishedSetUpsEnd(organizationId, parked.personExternalId, done);
    const reply = rules('set_up_a_suite', text([thePoliciesSet(done, { notHere: set.notHere, paymentDays }), ...not].filter(Boolean).join('\n\n')));
    return this.thenTheRestOrTheNextStep(organizationId, parked.personExternalId, userId, reply, set.then, set.words);
  }

  /** Somebody the spending policy named before they were here is put in once they are, and it is said. Steps set since by anybody are left as they are. */
  private async theApproverThePolicyNamed(organizationId: string, userId: string, invited: { name: string; email: string }[]): Promise<string> {
    const kept: any[] = await this.prisma.assistantProposal.findMany({ where: { organizationId, kind: SUITE_SETUP_CONFIRM_KIND, state: 'ACCEPTED' }, orderBy: { resolvedAt: 'desc' }, take: 20, select: { payload: true } }).catch(() => []);
    const waiting = (kept ?? []).map((k) => (k.payload as ASetUpPlan | null)?.policies).find((p) => !!p)?.notHere;
    const them = waiting ? invited.find((p) => p.name.trim().toLowerCase() === waiting.name.toLowerCase()) : undefined;
    if (!waiting || !them || !this.suites) return '';
    const member = await this.prisma.organizationMembership.findFirst({ where: { organizationId, user: { email: them.email, deletedAt: null } }, select: { userId: true } }).catch(() => null);
    const reader = { userId, organizationId };
    const now = member ? withThemPutIn((await this.suites.spendRules(reader).catch(() => null))?.rules?.thresholds ?? [], waiting, member.userId) : null;
    if (!now) return '';
    try { await this.suites.setSpendRules(reader, { thresholds: now }); } catch { return ''; }
    return `${waiting.name} now approves spending above ${waiting.above.toLocaleString('en-GB')} after the manager, as your spending policy says.`;
  }

  // ------------------------------------ the role map and numbers for some people (Batch S) ------------------------------------

  /**
   * A REPORTING LINE OR NUMBERS FOR SOME PEOPLE, SAID IN ASK (the-role-map-said-in-chat.ts). Read against the organisation's own
   * people, teams and job titles; anything that names nobody here is not this, and null is returned so the message is answered
   * as before. Only an admin sets reporting lines (the People page's rule); whoever may set a suite up sets its numbers. Said
   * back with who each covers today, and kept only on a yes.
   */
  private async theRoleMapSaid(organizationId: string, who: string, userId: string, message: string, only?: 'lines'): Promise<Reply | null> {
    const t = tidy(message);
    const here = await thePeopleHere(this.prisma, organizationId).catch(() => [] as APersonHere[]);
    if (!here.length) return null;
    const lines = reportingLinesIn(t, here, userId);
    let say: string;
    let payload: Record<string, unknown>;
    if (lines) {
      if (!(await this.isAnAdminHere(organizationId, userId))) return rules('set_up_a_suite', whyNot(ONLY_AN_ADMIN_SETS_LINES));
      say = theLinesSaidBack(lines, here);
      payload = { lines };
    } else {
      if (only === 'lines') return null;
      const numbers = this.suites ? numbersForSomePeopleIn(t, here, null, await this.theTitlesMeant(t, here)) : null;
      /* Teams, the time zone, or a senior person who does not sign in (an-arrangement-said-in-ask.ts, D-019 to D-021). */
      if (!numbers) return this.theArrangementSaidHere(organizationId, who, userId, message, here);
      for (const s of [...new Set(numbers.map((n) => SUITE_OF[n.setting]))]) {
        if (!(await this.suites!.maySetUp({ userId, organizationId }, s).catch(() => false))) return rules('set_up_a_suite', text(await this.whoSetsThisUp(organizationId, s)));
      }
      say = await this.theNumbersSaidHere(organizationId, userId, numbers, here, false);
      payload = { numbers };
    }
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: ROLE_MAP_CONFIRM_KIND, summary: say, payload: payload as never } });
    return rules('set_up_a_suite', text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  /**
   * TEAMS, THE TIME ZONE AND A SENIOR PERSON, SAID IN ASK (an-arrangement-said-in-ask.ts; 20-day run day 01, D-019 to D-021). Read by the
   * model, checked against the record, said back, and done only on an admin's yes, by the writer each already has. Null when the message
   * names none of them, so it is answered as before.
   */
  private async theArrangementSaidHere(organizationId: string, who: string, userId: string, message: string, here: APersonHere[]): Promise<Reply | null> {
    const arranged = await theArrangementSaid(this.engine as any, this.prompts as any, message, here, userId).catch(() => null);
    if (!arranged) return null;
    /* Somebody senior named without an address is given work only as the principal her setup says she is, at the address it holds (D-17-R30-01). */
    const named = arranged.seniorPerson?.userId;
    const setup: any = named ? await Promise.resolve(this.prisma.principalSetup.findFirst({ where: { organizationId, principalUserId: named }, select: { email: true, whatsappNumber: true } })).catch(() => null) : null;
    if (named) arranged.seniorPerson = setup ? { ...arranged.seniorPerson!, email: setup.email, whatsapp: setup.whatsappNumber ?? null } : null;
    /* Anybody may name somebody to approve in their own place (Hafsah, 14 December 2026); everything else is an admin's to set. */
    if (!onlyTheirOwnStandIn(arranged) && !(await this.isAnAdminHere(organizationId, userId))) return rules('set_up_a_suite', whyNot(arranged.standIn && !somethingToSave({ ...arranged, standIn: null }) ? STAND_IN_REFUSED.notTheirs : ONLY_AN_ADMIN_ARRANGES));
    /* A budget is said in the organisation's own currency, the one its spending is asked in. */
    if (arranged.budgets?.length) {
      const suite: any = await (this.prisma as any).organizationSuite?.findUnique?.({ where: { organizationId_suite: { organizationId, suite: 'spend' } }, select: { answers: true } }).catch(() => null);
      const currency = typeof suite?.answers?.currency === 'string' ? suite.answers.currency : null;
      for (const b of arranged.budgets) b.currency = currency;
    }
    const say = theArrangementSaidBack(arranged, here);
    if (!say) return null;
    if (!somethingToSave(arranged)) return rules('set_up_a_suite', text(say));
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: ROLE_MAP_CONFIRM_KIND, summary: say, payload: { arrangement: arranged } as never } });
    return rules('set_up_a_suite', text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  /** The users service, found when it is needed (the assistant is built before it in some modules and in tests). */
  private async theUsers(): Promise<any | null> {
    if (!this.moduleRef) return null;
    const { UsersService } = await import('../users/users.service');
    try { return this.moduleRef.get(UsersService, { strict: false }); } catch { return null; }
  }

  /** The arrangement, done on the admin's yes, each part by the one writer it has. Says what was done, and what could not be. */
  private async anArrangementDone(organizationId: string, userId: string, a: TheArrangementSaid, here: APersonHere[]): Promise<string> {
    const said: string[] = [];
    const users = await this.theUsers();
    const nameOf = (id: string) => here.find((p) => p.userId === id)?.name ?? 'one person';
    const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
    for (const t of a.teams.filter((x) => x.userIds.length)) {
      const done: string[] = [];
      for (const id of t.userIds) {
        try { if (!users) throw new Error('not here'); await users.setWhereTheySit(organizationId, id, { team: t.team }); done.push(nameOf(id)); }
        catch { said.push(`I could not put ${nameOf(id)} on the ${t.team} team, so that has not changed.`); }
      }
      if (done.length) said.push(`${listed(done)} ${done.length === 1 ? 'is' : 'are'} now on the ${t.team} team.`);
    }
    if (a.timeZone) {
      try { if (!users) throw new Error('not here'); said.push((await users.setTheTimeZone(organizationId, a.timeZone)).says); }
      catch (e: any) { said.push(`${e?.response?.message ?? 'I could not change the time zone.'} It has not changed.`); }
    }
    /* Who holds a duty, by the one writer the Suites page's "Who looks after finance?" uses, which checks again that this is an admin (D-030). */
    for (const d of a.duties ?? []) {
      try {
        if (!this.suites) throw new Error('not here');
        await this.suites.setDuties({ userId, organizationId }, theDutyAsWritten(d));
        said.push(`${nameOf(d.userId)} ${DUTY_NAMES[d.duty].now(d.team)}.`);
      } catch (e: any) { said.push(`I could not record that ${nameOf(d.userId)} ${DUTY_NAMES[d.duty].will(d.team)}, so that has not changed.${e?.response?.message ? ` ${e.response.message}` : ''}`); }
    }
    /* Somebody approves in another person's place, on some days, by the one writer (SuitesService.setStandIn), which checks again who may. */
    if (a.standIn?.from && a.standIn.until) {
      const st = a.standIn;
      try {
        if (!this.suites) throw new Error('not here');
        await this.suites.setStandIn({ userId, organizationId }, { forUserId: st.awayUserId ?? userId, standInUserId: st.standInUserId, from: st.from, until: st.until, suites: st.suites });
        said.push(aStandInDone({ standIn: nameOf(st.standInUserId), away: st.awayUserId ? nameOf(st.awayUserId) : null, from: st.from!, until: st.until!, suites: st.suites }));
      } catch (e: any) { said.push(`I could not name ${nameOf(st.standInUserId)} to approve in ${st.awayUserId ? `${nameOf(st.awayUserId)}’s` : 'your'} place, so that has not changed.${e?.response?.message ? ` ${e.response.message}` : ''}`); }
    }
    /* A team's budget for a month, by the one writer the Spending page uses (SpendingService.setBudget), which checks again that this is an admin (D-14-02). */
    for (const b of a.budgets ?? []) {
      try {
        if (!this.spending) throw new Error('not here');
        await this.spending.setBudget({ userId, organizationId }, { team: b.team, amount: b.amount }, b.month ? new Date(`${b.month}-01T12:00:00Z`) : new Date());
        said.push(aBudgetSaid(b, true));
      } catch (e: any) { said.push(`I could not set the ${b.team} team’s budget, so it has not changed.${e?.response?.message ? ` ${e.response.message}` : ''}`); }
    }
    if (a.stages?.length) {
      try { said.push(theStagesSaid(await keepTheStageNames(this.prisma, organizationId, userId, a.stages), true)); }
      catch { said.push('I could not keep the names of your stages, so they have not changed.'); }
    }
    if (a.seniorPerson) {
      const s = a.seniorPerson;
      /* The one path a senior person is added by (POST /executives): her sign-in record, her roster entry with her number, and both introductions. Approving the introductions is the admin's yes; nothing else is approved here. */
      const r: any = this.executive
        ? await this.executive.add({ organizationId, byUserId: userId, firstName: s.firstName, lastName: s.lastName, email: s.email, whatsappNumber: s.whatsapp, role: s.role ?? null, brief: s.brief ?? null, ...(s.yearEndWork ? { yearEndWork: true, yearEndFor: s.yearEndFor ?? null } : {}), permissions: { messaging: true } }).catch(() => null)
        : null;
      said.push(r?.said ?? `I could not add ${s.firstName} from here, so nothing has been sent.`);
      /* Her assistant, by the one writer of a delegate (a-delegate-acts-for-a-principal.ts), only once she is added (D-17-02). */
      if (s.delegate && r?.ok && r.principalUserId) {
        const d = s.delegate;
        const theirs: any = await Promise.resolve().then(() => this.prisma.user.findFirst({ where: { email: d.email }, select: { id: true } })).catch(() => null);
        const done = await grantADelegate(this.prisma, { organizationId, principalUserId: r.principalUserId, delegateEmail: d.email, delegateName: d.name, delegateUserId: theirs?.id ?? null, via: 'admin' }).then(() => true).catch(() => false);
        said.push(done ? `${d.name} now acts for ${s.firstName} as ${s.firstName}’s assistant, and can prepare but never approve or sign.` : `I could not make ${d.name} ${s.firstName}’s assistant, so that has not changed.`);
      }
    }
    return said.join(' ') || 'Nothing has changed.';
  }

  /** Which job titles here each group in the words means, read by the model; the rules check every title it names is one of them. */
  private async theTitlesMeant(words: string, here: Pick<APersonHere, 'title'>[]): Promise<Record<string, string[]>> {
    const titles = [...new Set(here.map((p) => p.title).filter((t): t is string => !!t))];
    return theTitlesTheyMean(this.engine as any, this.prompts as any, theGroupsNamedIn(words), titles).catch(() => ({}));
  }

  /** The numbers said for some people, with who each covers and what everybody else keeps, read through SuitesService from what is stored now. */
  private async theNumbersSaidHere(organizationId: string, userId: string, numbers: ANumberSaid[], here: APersonHere[], done: boolean): Promise<string> {
    const now = await this.suites!.forWhom({ userId, organizationId });
    const kept: ForWhom = Object.fromEntries(now.settings.map((x) => [x.setting, x.exceptions]));
    return theNumbersSaid(numbers, done ? {} : kept, here, now.everyone, now.currency, done);
  }

  /** The yes or no to a reporting line or numbers for some people. Anything else lets it go and is answered as itself. */
  private async resolveParkedRoleMap(organizationId: string, personId: string, who: string, parked: any, message: string): Promise<Reply> {
    const decision = await this.theirAnswerToWhatWasAsked(parked, message);
    if (decision === 'not read') return this.theirAnswerWasNotRead();
    const close = (state: 'ACCEPTED' | 'DECLINED' | 'DROPPED') => this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state, resolvedAt: new Date() } });
    if (decision === 'decline') { await close('DECLINED'); return rules('set_up_a_suite', text(`I have not changed anything.${await this.backToTheSetUp(organizationId, who)}`)); }
    if (decision !== 'accept') { await close('DROPPED'); return this.answer(organizationId, personId, who, message, true); }
    const userId = await this.signedInAs(organizationId, who);
    const p = (parked.payload ?? {}) as { lines?: ALine[]; numbers?: ANumberSaid[]; arrangement?: TheArrangementSaid };
    if (!userId || (!this.suites && !p.arrangement)) { await close('DROPPED'); return rules('set_up_a_suite', text('I could not save that from here. Nothing has changed.')); }
    const here = await thePeopleHere(this.prisma, organizationId).catch(() => [] as APersonHere[]);
    if (p.arrangement) {
      if (!onlyTheirOwnStandIn(p.arrangement) && !(await this.isAnAdminHere(organizationId, userId))) { await close('DROPPED'); return rules('set_up_a_suite', whyNot(ONLY_AN_ADMIN_ARRANGES)); }
      /* One message can say several of these, each said back in the same reply ("set our time zone to Nairobi", "put Zawadi in Studio"): one yes does them all. */
      const together: any[] = (await Promise.resolve(this.prisma.assistantProposal.findMany({ where: { organizationId, personExternalId: who, state: 'PARKED', kind: ROLE_MAP_CONFIRM_KIND, id: { not: parked.id }, createdAt: { gte: new Date(new Date(parked.createdAt ?? Date.now()).getTime() - 2 * 60 * 1000) } }, orderBy: { createdAt: 'asc' } })).catch(() => [])) ?? [];
      const alongside = together.filter((x) => (x.payload as any)?.arrangement);
      const said: string[] = [];
      for (const x of [...alongside, parked]) {
        said.push(await this.anArrangementDone(organizationId, userId, (x.payload as any).arrangement, here));
        await this.prisma.assistantProposal.update({ where: { id: x.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } }).catch(() => undefined);
      }
      const done = rules('set_up_a_suite', text(`${said.join(' ')}${await this.backToTheSetUp(organizationId, who)}`));
      /* Somebody standing in for a few days is no step of setting up. */
      return onlyTheirOwnStandIn(p.arrangement) ? done : this.withTheNextStep(organizationId, who, userId, done);
    }
    if (p.lines?.length) {
      if (!(await this.isAnAdminHere(organizationId, userId))) { await close('DROPPED'); return rules('set_up_a_suite', whyNot(ONLY_AN_ADMIN_SETS_LINES)); }
      const done: ALine[] = [];
      const refused: string[] = [];
      for (const l of p.lines) {
        try { await setWhoTheyReportTo(this.prisma, organizationId, l.userId, l.toUserId); done.push(l); }
        catch (e: any) { refused.push(`I could not set ${here.find((x) => x.userId === l.userId)?.name ?? 'one person'}, because ${String(e?.response?.message ?? e?.message ?? 'it was refused').replace(/^./, (c) => c.toLowerCase())}`); }
      }
      await close('ACCEPTED');
      const said = done.length ? `I have saved it. ${theLinesSaid(done, here, true)} Their leave requests, hours and requests to spend now go to that manager first.` : 'Nothing has changed.';
      return this.withTheNextStep(organizationId, who, userId, rules('set_up_a_suite', text(`${said}${refused.length ? ` ${refused.join(' ')}` : ''}${await this.backToTheSetUp(organizationId, who)}`)));
    }
    const numbers = p.numbers ?? [];
    try {
      for (const n of numbers) await this.suites!.setForWhom({ userId, organizationId }, n);
    } catch (e: any) {
      await close('DROPPED');
      return rules('set_up_a_suite', text(`${e?.response?.message ?? e?.message ?? 'That could not be set.'} Nothing more has changed.`));
    }
    await close('ACCEPTED');
    return rules('set_up_a_suite', text(`${await this.theNumbersSaidHere(organizationId, userId, numbers, here, true)}${await this.backToTheSetUp(organizationId, who)}`));
  }

  /**
   * The reporting lines said during a set-up, set on its yes by the one writer the People page and "X reports to Y" use (D-13-R2-03). Only an
   * admin sets reporting lines; anybody else setting a suite up is told so, and the suite is set up without them.
   */
  private async theLinesSetOnTheYes(organizationId: string, userId: string, lines: ALine[]): Promise<string> {
    if (!(await this.isAnAdminHere(organizationId, userId))) return ONLY_AN_ADMIN_SETS_LINES;
    const here = await thePeopleHere(this.prisma, organizationId).catch(() => [] as APersonHere[]);
    const done: ALine[] = [];
    const refused: string[] = [];
    for (const l of lines) {
      try { await setWhoTheyReportTo(this.prisma, organizationId, l.userId, l.toUserId); done.push(l); }
      catch (e: any) { refused.push(`I could not set who ${here.find((x) => x.userId === l.userId)?.name ?? 'one person'} reports to, because ${String(e?.response?.message ?? e?.message ?? 'it was refused').replace(/^./, (c) => c.toLowerCase())}`); }
    }
    return [done.length ? theLinesSaid(done, here, true) : '', ...refused].filter(Boolean).join(' ');
  }

  /** When a suite was being set up when the role map was changed, its question again, so the admin carries on where they were. */
  private async backToTheSetUp(organizationId: string, who: string): Promise<string> {
    const parked: any = await this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED', kind: { in: [SUITE_SETUP_KIND, SUITE_SETUP_CONFIRM_KIND] } }, orderBy: { createdAt: 'desc' } }).catch(() => null);
    const plan = parked?.payload as ASetUpPlan | undefined;
    if (!plan?.suite || !this.suites) return '';
    if (parked.kind === SUITE_SETUP_CONFIRM_KIND) return ` ${SET_UP_STILL_WAITS(plan.policies ? 'your policies' : plan.suite)}`;
    const userId = await this.signedInAs(organizationId, who);
    if (!userId) return '';
    const q = nextQuestion(plan, await this.whatIsKnownToSetUp({ userId, organizationId }, plan.suite));
    return q ? ` Now, back to setting up ${SUITE_IN_WORDS[plan.suite]}. ${q.ask}` : '';
  }

  /** The next question, parked so the reply is read as its answer; or, with nothing missing, the whole of it said back and parked for a yes. */
  private async askOrSayBack(
    organizationId: string, who: string, plan: ASetUpPlan, known: WhatIsKnownToSetUp,
    /* `was`: the say-back this one replaces, so what changed is said from the row kept for her yes. */
    how: { parkedId?: string; lead?: string; was?: ASetUpPlan } = {},
  ): Promise<Reply> {
    /* What was heard earlier answers its question when it comes (a-policy-read-into-the-set-up.ts). */
    plan = whatWasHeard(plan, known).plan;
    const q = nextQuestion(plan, known);
    if (q) {
      /* A change that needs one more answer is said as changed, and its question asked. */
      const say = `${how.was ? 'I have changed that. ' : how.lead ?? ''}${q.ask}`;
      const payload = { ...plan, asking: q.key } as never;
      if (how.parkedId) await this.prisma.assistantProposal.update({ where: { id: how.parkedId }, data: { payload, summary: say } });
      else await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: SUITE_SETUP_KIND, summary: say, payload } });
      return rules('set_up_a_suite', text(say));
    }
    if (how.parkedId) await this.prisma.assistantProposal.update({ where: { id: how.parkedId }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    plan = await this.withTheHolidaysDrafted(plan);
    const kept = { ...plan, asking: null };
    const was = how.was ? theSetUpSaid(how.was, known) : null;
    const now = was ? theSetUpSaid(kept, known).filter((l) => !was.includes(l)) : [];
    const lead = now.length ? `${SET_UP_CHANGED(now)}\n\n` : how.lead ?? '';
    /* Checked by the code that will save it, before it is offered, so a yes cannot fail on something said back (D-142). */
    const cannot = this.suites ? await this.whyItCannotBeSetUp({ userId: known.me, organizationId }, kept, known, true) : null;
    const say = `${lead}${theSayBack(kept, known, typeof cannot === 'string' ? cannot : null)}`;
    const proposal = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: SUITE_SETUP_CONFIRM_KIND, summary: say, payload: kept as never },
    });
    return rules('set_up_a_suite', text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  /** An answer to the question asked. Read by rules; anything they cannot read is asked again. Nothing is stored. */
  private async resolveParkedSuiteSetUp(organizationId: string, personId: string, who: string, parked: any, message: string): Promise<Reply> {
    const plan = parked.payload as ASetUpPlan;
    const typed = tidy(message);
    if (STOP_SETTING_UP.test(typed)) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('set_up_a_suite', text(`${SET_UP_STOPPED(plan.suite)}${theRestIsNotSwitched(plan.then?.suites)}`));
    }
    const userId = await this.signedInAs(organizationId, who);
    if (!userId || !this.suites || !(await this.maySetUpHere(organizationId, userId, plan.suite))) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('set_up_a_suite', text(await this.whoSetsThisUp(organizationId, plan.suite)));
    }
    /*
     * ONLY AN ANSWER IS TAKEN AS THE ANSWER, HERE TOO (release test of 21 November 2026, Ask #58): in Ruth's leave set-up, "i want to generate
     * performance evaluation for 2 people on my team" was read into the set-up. The model reads the message beside the question first. A
     * reporting line said in passing ("Amina reports to Joseph") is said back on its own and the set-up waits; anything else lets it go.
     */
    const step = await whatTheyDoWithTheStep(this.engine as any, this.prompts as any, { message: typed, waiting: whatWaitsBesideTheMailTheyRepliedTo(parked.summary) });
    if (step === 'stops') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('set_up_a_suite', text(`${SET_UP_STOPPED(plan.suite)}${theRestIsNotSwitched(plan.then?.suites)}`));
    }
    /*
     * SOMETHING ELSE IS ANSWERED, AND THE SET-UP STILL WAITS (20-day retest 2, D-06-R2-01). Thandiwe asked whether junior clerks could open what
     * is on the Desk, and read "I have stopped setting up leave requests. Nothing has changed.": her set-up was dropped by a question about
     * something else. Only "stop" stops it. The question is answered alone, as a question beside the say-back is (D-06-R1-04), and the set-up
     * keeps its question for when she comes back to it. A reporting line said in passing is said back on its own, and the set-up waits.
     */
    if (step === 'something_else') return this.answeredWhileItWaits(organizationId, personId, who, message, { userId });
    const known = await this.whatIsKnownToSetUp({ userId, organizationId }, plan.suite);
    /* Numbers for some people: the model reads which job titles each group means (Batch S, round 2, T1). */
    if (plan.asking === 'forSome') known.titlesMeant = await this.theTitlesMeant(typed, known.here ?? []);
    /* The model reads the answer, several answers, or a pasted policy, into the set-up's own words; the set-up's rules then read those (a-policy-read-into-the-set-up.ts). */
    const understood: { plan: ASetUpPlan; used: number; said?: string } = await readIntoTheSetUp(this.engine as any, this.prompts as any, plan, typed, known, false, parked.summary ?? null).catch(() => ({ plan, used: 0 }));
    if (understood.used) return this.askOrSayBack(organizationId, who, understood.plan, known, { parkedId: parked.id });
    /* What they said answers later questions but not this one: it is kept, and only this one is asked again (Grace, 20 November 2026: a pasted policy with no approver was answered "I did not catch who that is", and the rest was lost). */
    if (Object.keys(understood.plan.heard ?? {}).length > Object.keys(plan.heard ?? {}).length) {
      return this.askOrSayBack(organizationId, who, understood.plan, known, { parkedId: parked.id, lead: 'I have kept the rest of what you said, so I will not ask it again.\n\n' });
    }
    const read = takeAnswer(plan, plan.asking ?? '', typed, known);
    if (!('again' in read)) return this.askOrSayBack(organizationId, who, read.plan, known, { parkedId: parked.id });
    /* An answer the set-up cannot take is met by the model's reply to what they said, kept as the last thing said, so the next reply is written
       beside it: "No." to "Which of these are you approving it as?" got the same question back twelve times (20-day run, D-099). */
    if (await this.isAnotherInstruction(organizationId, personId, message)) return this.answeredWhileItWaits(organizationId, personId, who, message, { userId });
    const say = understood.said ?? read.again;
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { summary: say } }).catch(() => undefined);
    return rules('set_up_a_suite', text(say));
  }

  /** A message that is not for the set-up waiting, answered as itself by its own reading, while the set-up stays as it is. */
  private async answeredWhileItWaits(organizationId: string, personId: string, who: string, message: string, where?: { groundId?: string; userId?: string | null; forceAddContext?: boolean }): Promise<Reply> {
    const means = (await this.theReadingOf(organizationId, personId, message).catch(() => null))?.means ?? null;
    const arranged = where?.userId && means?.kind === 'arrangement' ? await this.theRoleMapSaid(organizationId, who, where.userId, message) : null;
    return arranged ?? this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext, means, true);
  }

  /** Whether words a waiting set-up found nothing in are an instruction of their own ("Jabali heads FARM"), from the one reading of the message. */
  private async isAnotherInstruction(organizationId: string, personId: string, message: string): Promise<boolean> {
    const means = (await this.theReadingOf(organizationId, personId, message).catch(() => null))?.means;
    return !!means && (['arrangement', 'delegate', 'report', 'follow_up'].includes(means.kind) || (!!means.guide && means.guide !== 'set_up_a_suite'));
  }

  /**
   * After the said-back: a yes writes it, a no writes nothing, a change is said back again before anything is written, and a question is
   * answered from the say-back, which still waits. One read decides which (whatTheyDoWithTheSayBack, D-137); the fixed words decide only a
   * pressed button, or when the model cannot be read.
   */
  private async resolveParkedSuiteSetUpConfirm(organizationId: string, personId: string, who: string, parked: any, message: string, where?: { groundId?: string; userId?: string | null; forceAddContext?: boolean; pressed?: boolean }): Promise<Reply> {
    const plan = parked.payload as ASetUpPlan;
    const plain = resolveConfirmation(message);
    const read = where?.pressed ? null : await whatTheyDoWithTheSayBack(this.engine as any, this.prompts as any, { message, sayBack: whatWaitsBesideTheMailTheyRepliedTo(parked.summary) });
    /* Unread, the fixed words decide a yes or a no; anything else is tried as a change and, when it changes nothing, answered as a question. */
    const does = read?.does ?? (plain === 'accept' ? 'yes' : plain === 'decline' ? 'no' : 'changes');
    if (does === 'no') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      const left = rules('set_up_a_suite', text(SET_UP_NOT_DONE(plan.policies ? 'your policies' : plan.suite)));
      /* A no is to this one: the others they asked for are still gone through. */
      const then = plan.policies ? { suites: plan.policies.then, words: plan.policies.words } : plan.then;
      const me = then?.suites?.length ? await this.signedInAs(organizationId, who) : null;
      return me ? this.thenTheRestOrTheNextStep(organizationId, who, me, left, then!.suites, then!.words) : left;
    }
    const stillWaits = (reply: Reply): Reply => ({ ...reply, blocks: [...reply.blocks, text(SET_UP_STILL_WAITS(plan.policies ? 'your policies' : plan.suite))] });
    /* Something else said beside the say-back is answered as itself, and the say-back still waits, said last (D-127). */
    if (does === 'something_else') return stillWaits(await this.answeredWhileItWaits(organizationId, personId, who, message, where));
    const userId = await this.signedInAs(organizationId, who);
    if (!userId || !this.suites || !(await this.maySetUpHere(organizationId, userId, plan.suite))) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('set_up_a_suite', text(await this.whoSetsThisUp(organizationId, plan.suite)));
    }
    if (does === 'yes') {
      const written = plan.policies ? await this.writeThePolicies(organizationId, userId, parked, plan.policies) : await this.writeTheSetUp(organizationId, userId, parked, plan);
      /* Something else said beside the yes is answered after it, never lost (D-211). */
      return read?.besides ? this.withWhatElseTheySaid(organizationId, personId, read.besides, written, where?.groundId) : written;
    }
    /*
     * A QUESTION IS ANSWERED, FROM THE SAY-BACK, AND CHANGES NOTHING (D-131, D-137). It is answered from the record, which holds the say-back as
     * what waits for her answer (aSayBackWaitingFor), and the say-back still waits.
     */
    if (does === 'asks') return stillWaits(await this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message));
    /* A change to policies said back together is read against each of them, and all of it is said back again. */
    if (plan.policies) {
      const set = plan.policies;
      let anyChange = false;
      const plans = await Promise.all(set.plans.map(async (p) => {
        const known = await this.whatIsKnownToSetUp({ userId, organizationId }, p.suite);
        const r = await readIntoTheSetUp(this.engine as any, this.prompts as any, p, tidy(message), known, true, parked.summary ?? null).catch(() => null);
        if (!r?.used || nextQuestion(r.plan, known) || JSON.stringify(theSetUpSaid(r.plan, known)) === JSON.stringify(theSetUpSaid(p, known))) return p;
        anyChange = true;
        return { ...r.plan, heard: {}, filled: {} };
      }));
      if (!anyChange && (await this.isAnotherInstruction(organizationId, personId, message))) return stillWaits(await this.answeredWhileItWaits(organizationId, personId, who, message, { ...where, userId }));
      if (!anyChange) return stillWaits(rules('set_up_a_suite', text('I did not understand what to change. Could you say it another way? Nothing has changed yet.')));
      if ((read as { andYes?: boolean } | null)?.andYes === true) return this.writeThePolicies(organizationId, userId, parked, { ...set, plans });
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return this.sayThePoliciesBack(organizationId, who, userId, { ...set, plans }, 'I have changed that.\n\n');
    }
    /*
     * A CHANGE, READ WHOLE (D-137, D-144). The model reads every change in the message into the set-up's own answers, over what was said back,
     * and the set-up's rules read those; the fixed reading of one change is used only when the model cannot be read. "Make it 20 days and
     * carry over 3" changes both. A change is said only when what would be kept reads differently (D-091).
     */
    const known = await this.whatIsKnownToSetUp({ userId, organizationId }, plan.suite);
    const byTheModel = typeof (this.engine as any)?.extract === 'function';
    const taken = byTheModel ? await readIntoTheSetUp(this.engine as any, this.prompts as any, plan, tidy(message), known, true, parked.summary ?? null).catch(() => null) : null;
    const changed = byTheModel ? (taken?.used ? taken.plan : null) : takeAChange(plan, message, known);
    const said = (p: ASetUpPlan) => JSON.stringify([theSetUpSaid(p, known), nextQuestion(p, known)?.key ?? null]);
    /*
     * A change with a yes in the same message ("No head of team in between, it comes straight to me after the manager. Yes, set it up.") is
     * applied and set up in one reply, when nothing is left to ask; a clarification that changes nothing is set up as it was said back
     * (20-day run day 02, D-234: the yes was dropped and the change said back again).
     */
    const andYes = (read as { andYes?: boolean } | null)?.andYes === true;
    if (changed && said({ ...changed, asking: null }) !== said(plan)) {
      if (andYes && !nextQuestion({ ...changed, asking: null }, known)) return this.writeTheSetUp(organizationId, userId, parked, { ...changed, asking: null }, true);
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return this.askOrSayBack(organizationId, who, { ...changed, asking: null }, known, { was: plan });
    }
    if (andYes && taken?.used) return this.writeTheSetUp(organizationId, userId, parked, plan);
    if (!read) return stillWaits(await this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message));
    /* A change it could not read is said plainly, and the say-back still waits; it never says it cannot change the draft. */
    if (await this.isAnotherInstruction(organizationId, personId, message)) return stillWaits(await this.answeredWhileItWaits(organizationId, personId, who, message, { ...where, userId }));
    const say = taken?.said ?? `I did not understand what to change. Could you say it another way? Nothing has changed yet.`;
    return stillWaits(rules('set_up_a_suite', text(say)));
  }

  /**
   * THE YES. Written through the same SuitesService methods the Suites page and its routes use, as the
   * admin, so each write checks again that they are an admin and the rules history keeps it as their
   * change. Then read back through the same service, and said from what is stored.
   */
  private async writeTheSetUp(organizationId: string, userId: string, parked: any, plan: ASetUpPlan, changed = false): Promise<Reply> {
    const reader = { userId, organizationId };
    const known = await this.whatIsKnownToSetUp(reader, plan.suite);
    const refused = await this.whyItCannotBeSetUp(reader, plan, known, false);
    if (refused === null) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      const lines = plan.lines?.length ? await this.theLinesSetOnTheYes(organizationId, userId, plan.lines) : '';
      const done = rules('set_up_a_suite', text(`${SET_UP_DONE(plan.suite, await this.theSetUpAsStored(reader, plan.suite), changed)}${lines ? `\n\n${lines}` : ''}`));
      return this.thenTheRestOrTheNextStep(organizationId, parked.personExternalId, userId, done, plan.then?.suites, plan.then?.words);
    }
    if (refused === 403) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('set_up_a_suite', text(await this.whoSetsThisUp(organizationId, plan.suite)));
    }
    /* Nothing was written (one transaction), so the say-back still waits for a change, and she is told plainly what stopped it (D-142). */
    const say = SET_UP_REFUSED(plan.suite, refused);
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { summary: say } }).catch(() => undefined);
    return rules('set_up_a_suite', text(say));
  }

  /**
   * THE ONE CHECK OF A SET-UP, BY THE CODE THAT SAVES IT (D-142). Every part is written through the same SuitesService methods the Suites page
   * uses, as the admin, in one transaction: all of it or none. With `tryOnly` the writes are undone, so a say-back is checked before it is
   * offered. Returns null when it is (or would be) set up, 403 when this person may not set it up, or the plain reason it cannot be.
   */
  private async whyItCannotBeSetUp(reader: { userId: string; organizationId: string }, plan: ASetUpPlan, known: WhatIsKnownToSetUp, tryOnly: boolean): Promise<string | 403 | null> {
    const w = whatToWrite(plan, known);
    if (!w) return 'something in it is no longer true in your organisation, for example somebody named in it has left.';
    try {
      await this.suites!.setUpInOneGo(async (suites) => {
        await suites.switch(reader, plan.suite, { on: true, answers: w.answers }, { theStepsAreSet: !!w.spendRules });
        if (w.spendRules) await suites.setSpendRules(reader, w.spendRules);
        if (w.duties) await suites.setDuties(reader, w.duties);
        if (w.workflows) await suites.setWorkflows(reader, w.workflows);
        if (w.leaveRules) await suites.setLeaveRules(reader, w.leaveRules);
        if (w.leavePlaces) await suites.setLeavePlaces(reader, w.leavePlaces);
        if (w.timeRules) await suites.setTimeRules(reader, w.timeRules);
        for (const n of w.forWhom) await suites.setForWhom(reader, n);
      }, { tryOnly });
      return null;
    } catch (e: any) {
      if (e?.status === 403) return 403;
      this.logger.warn(`A suite set up by talking was refused, and nothing was written: ${e?.message ?? e}`);
      return typeof e?.status === 'number' && e.status < 500 && e?.message ? String(e.message) : 'something went wrong while saving it.';
    }
  }

  /** What is stored now, read back through SuitesService and said by the same function as the said-back. */
  async theSetUpAsStored(reader: { userId: string; organizationId: string }, suite: SetUpSuite): Promise<string[]> {
    const known = await this.whatIsKnownToSetUp(reader, suite);
    return theSetUpSaid(known.stored!, known);
  }

  /** What is stored for the suite, read back through SuitesService as a plan: the one reading of it, for the reply after the yes and for where a set-up starts. */
  private async theSetUpStored(reader: { userId: string; organizationId: string }, suite: SetUpSuite, answers: Record<string, unknown>, forWhom: ForWhom): Promise<ASetUpPlan> {
    const suites = this.suites!;
    const read = <T>(f: () => Promise<T>) => Promise.resolve().then(f).catch(() => null);
    const wf = suite === 'reviews' ? null : (await read(() => suites.workflows(reader)))?.suites.find((s) => s.key === suite) ?? null;
    const leave = suite === 'leave' ? await read(() => suites.leaveRules(reader)) : null;
    const spend = suite === 'spend' ? await read(() => suites.spendRules(reader)) : null;
    const time = suite === 'time' ? await read(() => suites.timeRules(reader)) : null;
    return planFromStored(suite, {
      answers,
      steps: wf?.steps ?? null, escalateAfter: wf?.escalateAfter ?? null,
      tellHr: leave?.rules.tellHr ?? null,
      thresholds: (spend ? spend.rules.thresholds : leave?.rules.thresholds) ?? null,
      evidence: spend?.rules.evidence ?? null,
      hoursAWeek: time?.rules.hoursAWeek ?? null,
      cutOff: time?.rules.cutOff && typeof time.rules.cutOff.day === 'string' ? { day: time.rules.cutOff.day as Weekday, time: time.rules.cutOff.time } : null,
      forWhom,
      leavePolicy: suite === 'leave' ? (await this.theLeavePolicyStored(reader)) ?? null : null,
    });
  }

  /** The organisation as the person setting a suite up may read it, through SuitesService. */
  private async whatIsKnownToSetUp(reader: { userId: string; organizationId: string }, suite: SetUpSuite): Promise<WhatIsKnownToSetUp> {
    const suites = this.suites!;
    const [duties, page, directory] = await Promise.all([
      suites.duties(reader),
      suites.forReader(reader),
      this.prisma.person.findMany({ where: { organizationId: reader.organizationId, active: true }, select: { linkedUserId: true, department: true } }).catch(() => [] as { linkedUserId: string | null; department: string | null }[]),
    ]);
    const teamOf = new Map(directory.filter((p) => p.linkedUserId).map((p) => [p.linkedUserId as string, p.department?.trim() || null]));
    const d: Duties = {};
    for (const o of duties.organisation) if (o.holder) d[o.key as 'finance' | 'hr' | 'chiefExecutive'] = o.holder.id;
    for (const t of duties.teams) {
      if (t.budgetOwner) d.budgetOwners = { ...(d.budgetOwners ?? {}), [t.team]: t.budgetOwner.id };
      if (t.head) d.departmentHeads = { ...(d.departmentHeads ?? {}), [t.team]: t.head.id };
    }
    /* An admin reads every suite; whoever holds the HR or finance duty reads the suites that duty sets up. */
    const row = 'groups' in page
      ? (page.groups ?? []).flatMap((g) => g.suites).find((x) => x.key === suite)
      : (page.youSetUp ?? []).find((x) => x.key === suite);
    const [here, forWhom] = await Promise.all([
      thePeopleHere(this.prisma, reader.organizationId).catch(() => [] as APersonHere[]),
      readForWhom(this.prisma, reader.organizationId).catch(() => ({})),
    ]);
    const answers = (row?.answers ?? {}) as Record<string, unknown>;
    return {
      here, forWhom,
      people: duties.people.map((p) => ({ ...p, team: teamOf.get(p.id) ?? null })),
      teams: duties.teams.map((t) => t.team),
      duties: d,
      me: reader.userId,
      answers,
      on: !!row?.on,
      /* Only an admin names who holds a job. */
      mayNameJobs: page.reader === 'admin',
      /* The organisation's own time zone, so the set-up reads the country from it rather than asking (D-057). */
      zone: await theOrganisationsZone(this.prisma as any, reader.organizationId).catch(() => null),
      /* What is stored, so a set-up started again asks nothing already set, and the reply after the yes says what was kept. */
      stored: await this.theSetUpStored(reader, suite, answers, forWhom),
    };
  }

  /** The leave policy as stored (the leave rules, offices and public holidays), read through SuitesService as the person setting it up. */
  private async theLeavePolicyStored(reader: { userId: string; organizationId: string }): Promise<LeavePolicyPlan | undefined> {
    const suites = this.suites as any;
    if (typeof suites?.leaveRules !== 'function') return undefined;
    const rules = await suites.leaveRules(reader).catch(() => null);
    if (!rules) return undefined;
    const places = typeof suites.leavePlaces === 'function' ? await suites.leavePlaces(reader).catch(() => null) : null;
    return policyFromStored(rules.rules, places ? {
      offices: places.offices.map((o: any) => ({ name: o.name, country: o.country, people: o.people.map((x: any) => x.id) })),
      holidays: places.holidays.map((h: any) => ({ office: h.office, on: h.on, name: h.name })),
    } : null);
  }

  /**
   * THE USUAL PUBLIC HOLIDAYS, DRAFTED FOR THE ADMIN TO CHECK (the leave policy, 21 November 2026). When they said they give their
   * country's usual holidays, the model drafts the list for the organisation's country and each office's, for the year to come, so the
   * say-back lists every date. Nothing is kept until the yes, and nothing goes to any service but the model.
   */
  private async withTheHolidaysDrafted(plan: ASetUpPlan): Promise<ASetUpPlan> {
    const p = plan.policy;
    if (plan.suite !== 'leave' || !p || (!p.usualHolidays && !p.holidays?.length)) return plan;
    /*
     * THE HOLIDAYS FOLLOW THE PLACES (D-142). Each place in the plan, the organisation's own country and each office, has the holidays held
     * for it, or its country's, drafted once for each country. They were drafted once and kept when the offices changed, so a say-back offered
     * holidays for an office the plan no longer had, and the yes was refused halfway. A place with a list the admin gave herself is not drafted.
     */
    const draft = !!p.usualHolidays && p.holidaysDrafted !== false;
    let drafted = !!p.holidaysDrafted;
    const year = theYearToDraft(new Date());
    const places: { office: string | null; country: string }[] = [
      ...(p.country ? [{ office: null, country: p.country }] : []),
      ...(p.offices ?? []).map((o) => ({ office: o.name, country: o.country })),
    ];
    const byCountry = new Map<string, { on: string; name: string }[]>();
    const holidays: NonNullable<LeavePolicyPlan['holidays']> = [];
    for (const place of places) {
      const held = (p.holidays ?? []).filter((h) => h.office === place.office);
      if (held.length) { holidays.push(...held); continue; }
      if (!draft) continue;
      drafted = true;
      const key = place.country.toLowerCase();
      if (!byCountry.has(key)) byCountry.set(key, await draftThePublicHolidays(this.engine as any, this.prompts as any, place.country, year).catch(() => []));
      holidays.push(...byCountry.get(key)!.map((h) => ({ office: place.office, on: h.on, name: h.name })));
    }
    return { ...plan, policy: { ...p, holidays: holidays.length ? holidays : undefined, holidaysDrafted: holidays.length ? drafted : undefined } };
  }

  /** Whether this person may set up this suite: an admin, or whoever holds the duty that sets it up (SuitesService decides). */
  private async maySetUpHere(organizationId: string, userId: string, suite: SetUpSuite): Promise<boolean> {
    if (!this.suites) return this.isAnAdminHere(organizationId, userId);
    return this.suites.maySetUp({ userId, organizationId }, suite).catch(() => false);
  }

  /** "Only an admin or Joy, who looks after HR, can set up how leave requests work ...", with who to ask. */
  private async whoSetsThisUp(organizationId: string, suite: SetUpSuite): Promise<string> {
    const holderId = (await readDuties(this.prisma, organizationId).catch((): Duties => ({})))[THE_DUTY_FOR[suite]];
    const holder = holderId
      ? ((await (this.prisma as any).user?.findMany?.({ where: { id: { in: [holderId] } }, select: { firstName: true } }).catch(() => [])) ?? [])[0]?.firstName?.trim() || null
      : null;
    return onlyAnAdminSetsThisUp(suite, await this.adminsByFirstName(organizationId), holder);
  }

  /**
   * APPROVAL STEPS FOR SPENDING, SAID IN ONE SENTENCE (spending-steps-said-in-ask.ts). Written through SuitesService.setSpendRules, the
   * same call the spending page makes, which refuses anybody but an admin or whoever looks after finance. What was set is said back.
   */
  private async setSpendingStepsSaid(organizationId: string, userId: string, message: string): Promise<Reply | null> {
    if (!this.suites) return null;
    const reader = { userId, organizationId };
    if (!(await this.suites.maySetUp(reader, 'spend').catch(() => false))) {
      return rules('set_up_a_suite', text(await this.whoSetsThisUp(organizationId, 'spend')));
    }
    const members: any[] = await this.prisma.organizationMembership
      .findMany({ where: { organizationId }, select: { userId: true, role: true, user: { select: { firstName: true, lastName: true } } } })
      .catch(() => []);
    const people = (members ?? []).map((m) => ({ userId: m.userId, first: String(m.user?.firstName ?? '').trim(), full: `${m.user?.firstName ?? ''} ${m.user?.lastName ?? ''}`.trim() }));
    const me = people.find((p) => p.userId === userId) ?? { userId, first: '', full: '' };
    const isAdmin = (members ?? []).some((m) => m.userId === userId && m.role === 'ADMIN');
    const duties = await readDuties(this.prisma, organizationId).catch(() => ({}));
    const read = theStepsSaid(message, me, isAdmin, people.filter((p) => p.userId !== userId), duties);
    if ('notRead' in read) return rules('set_up_a_suite', text(`${read.notRead} Nothing has changed.`));
    const now = await this.suites.spendRules(reader).catch(() => null);
    const thresholds = [...(now?.rules?.thresholds ?? []).filter((t: any) => t.above !== read.above), { above: read.above, steps: read.steps.map((r) => [r]) }]
      .sort((a: any, b: any) => a.above - b.above);
    try {
      await this.suites.setSpendRules(reader, { thresholds });
    } catch (e: any) {
      return rules('set_up_a_suite', text(`${e?.response?.message ?? e?.message ?? 'That could not be set.'} Nothing has changed.`));
    }
    const suite: any = await (this.prisma as any).organizationSuite?.findUnique?.({ where: { organizationId_suite: { organizationId, suite: 'spend' } }, select: { answers: true } }).catch(() => null);
    const currency = typeof suite?.answers?.currency === 'string' ? suite.answers.currency : null;
    return rules('set_up_a_suite', text(theStepsSetSaid(currency, read, me.first)));
  }

  private async isAnAdminHere(organizationId: string, userId: string): Promise<boolean> {
    return (await this.roleHere(organizationId, userId)) === 'ADMIN';
  }

  /** Their role in this organisation, from their membership. */
  private async roleHere(organizationId: string, userId: string): Promise<string | null> {
    const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null);
    return m?.role ?? null;
  }

  /**
   * WHATSAPP AS ASK READS IT (D-03-R5-01). Patrick was told "WhatsApp is not switched on for your organisation" while the WhatsApp door told
   * Brian the free month's 20 places were all taken: Ask guessed from the plan and its price. WhatsApp is part of
   * every plan now, so whether the month's limit holds it is read from WhatsAppAddOnService, and whether each person in the check-ins this reader runs is reached on
   * WhatsApp from WhatsAppService.reaches, the one rule the door and the invitation read.
   */
  private async whatsAppAsAskReadsIt(organizationId: string, userId: string): Promise<string | null> {
    const [{ WhatsAppAddOnService, whatThePersonReads }, { PricingService }] = await Promise.all([import('../billing/whatsapp-add-on.service'), import('../billing/pricing.service')]);
    const addOn = new WhatsAppAddOnService(this.prisma as any, new PricingService(this.prisma as any, undefined as any));
    const s = await addOn.standing(organizationId);
    const lines: string[] = [];
    if (!this.whatsapp || !(await this.whatsapp.isEnabled().catch(() => false))) lines.push('WhatsApp is not working on Groundwork at the moment, so check-ins stay in the app and go by email.');
    else lines.push(s.sending ? 'WhatsApp is included in every plan and in the free month, for everybody in your organisation.' : whatThePersonReads(new Date()));
    const grounds: any[] = (await Promise.resolve((this.prisma as any).ground?.findMany?.({
      where: { organizationId, initiatorId: userId, status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } },
      take: 10, select: { label: true, participants: { where: { partyType: { not: 'INITIATOR' } }, select: { userId: true, email: true } } },
    })).catch(() => [])) ?? [];
    for (const g of grounds) {
      for (const p of (g.participants ?? []).slice(0, 20)) {
        const person: any = await Promise.resolve(this.prisma.person.findFirst({ where: { organizationId, email: { equals: p.email, mode: 'insensitive' } }, select: { displayName: true } })).catch(() => null);
        const name = person?.displayName?.trim() || p.email;
        const phone = await theNumberOnRecord(this.prisma as any, organizationId, { userId: p.userId, email: p.email }).catch(() => null);
        const reached = !!phone && !!this.whatsapp && (await this.whatsapp.reaches(organizationId, phone).catch(() => false));
        lines.push(`In "${String(g.label ?? '').trim()}", ${name} ${reached ? 'is reached on WhatsApp' : phone ? 'is not reached on WhatsApp, so is reached by email and in the app' : 'has no WhatsApp number on record, so is reached by email and in the app'}.`);
      }
    }
    return lines.join('\n');
  }

  /** The admins here, by first name, for "you could ask Grace". */
  private async adminsByFirstName(organizationId: string): Promise<string[]> {
    const ms = await this.prisma.organizationMembership
      .findMany({ where: { organizationId, role: 'ADMIN' }, select: { user: { select: { firstName: true } } } })
      .catch(() => [] as { user: { firstName: string | null } | null }[]);
    return [...new Set((ms ?? []).map((m: any) => m.user?.firstName?.trim()).filter((n: unknown): n is string => !!n))];
  }

  /** The sign-in behind a person's key, linked or matched by address. */
  private async signedInAs(organizationId: string, who: string): Promise<string | null> {
    const me = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true, email: true } }).catch(() => null);
    return theirSignIn(this.prisma, organizationId, me).catch(() => me?.linkedUserId ?? null);
  }

  /**
   * WHAT THEY TOLD US ABOUT THEIR JOB, AND CORRECTING IT (decision 129). Private to the person. A correction is said back with their
   * words quoted, and written only on a yes, through the same writer the route uses. A person who has told us nothing yet is not
   * hijacked by a sentence that merely starts "I own": only "my job is" and "change my job to" are read without a row.
   */
  private async aboutTheirJob(organizationId: string, who: string, userId: string, message: string): Promise<Reply | null> {
    const wants = parseAJobCorrection(message);
    const asks = !wants && asksWhatWeKnowOfTheirJob(message);
    if (!wants && !asks) return null;
    const mine = await theirJobForThem(this.prisma, { userId, organizationId }).catch(() => null);
    if (!mine) return null;
    if (asks) return rules('role_interview', text(whatTheyToldUs(mine)));
    if (wants!.part !== 'roleName' && !mine.roleName) return null;
    const old = wants!.part === 'roleName' ? mine.roleName : (mine as any)[wants!.part] ?? null;
    if (old && old.trim().toLowerCase() === wants!.value.trim().toLowerCase()) {
      return rules('role_interview', text('That is already what I have, so nothing needs to change.'));
    }
    const say = theCorrectionSaidBack(wants!.part, wants!.value, old);
    const proposal = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: JOB_CORRECTION_KIND, summary: say, payload: { part: wants!.part, value: wants!.value } as never },
    });
    return rules('role_interview', text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  /** The yes writes one new row through the route's own writer. The no writes nothing. */
  private async resolveParkedJobCorrection(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('role_interview', text('I have left it as it was. Nothing was changed.'));
    }
    const userId = await this.signedInAs(organizationId, who);
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    if (!userId) return rules('role_interview', text('I could not change that, because I can no longer see you in your organisation records.'));
    try {
      const done = await correctTheirJob(this.prisma, { userId, organizationId }, { [parked.payload.part]: parked.payload.value });
      return rules('role_interview', text(`I have changed it. I have your job as "${done.roleName}". The role map only shows what you own if you have agreed to that.`));
    } catch (err) {
      return rules('role_interview', text(err instanceof RangeError ? err.message : 'I could not change that just now. Please try again in a moment.'));
    }
  }

  /**
   * AFTER THEIR FIRST CHECK-IN: MAY THE ROLE MAP SHOW WHAT THEY OWN. Waits for the person. A message that is not a yes or a no is
   * answered as usual and the request stays, with the question put once more; only a yes shows it, and only what they own.
   */
  private async resolveParkedRoleShare(organizationId: string, personId: string, who: string, parked: any, message: string, where?: { groundId?: string; userId?: string | null; forceAddContext?: boolean }): Promise<Reply> {
    const decision = await this.theirAnswerToWhatWasAsked(parked, message);
    if (decision === 'not read') return this.theirAnswerWasNotRead();
    if (decision === 'drop') {
      const reply = await this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext);
      /* Not on top of a say-back of its own, and only once: a second question under an answer is one too many. */
      if ((parked.payload as any)?.reminded || reply.blocks.some((b: any) => b.type === 'proposal')) return reply;
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { payload: { ...(parked.payload as any), reminded: true } as never } });
      return { ...reply, blocks: [...reply.blocks, text(parked.summary), { type: 'proposal', proposalId: parked.id, summary: parked.summary }] };
    }
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
    if (decision === 'decline') return rules('role_interview', text('That is fine. The role map will not show anything.'));
    const rowId = (parked.payload as any)?.rowId as string | undefined;
    const row = rowId ? await this.prisma.roleInterviewAnswer.findUnique({ where: { id: rowId }, select: { roleName: true, organizationId: true } }) : null;
    if (!row || row.organizationId !== organizationId) return rules('role_interview', text('I could not find what you told me, so nothing was shown.'));
    await this.prisma.roleInterviewAnswer.update({ where: { id: rowId! }, data: { sharedAt: new Date() } });
    /* The role map lists the jobs people hold by their roster title, so a person made by Ask after their check-in gets the title they gave (only when they have none). */
    const mePerson = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { id: true, title: true } }).catch(() => null);
    if (mePerson && !mePerson.title?.trim() && row.roleName) await this.prisma.person.update({ where: { id: mePerson.id }, data: { title: row.roleName } }).catch(() => undefined);
    /* If they corrected something since, the newest row is the one the map reads, and it carries the agreement too. */
    const newest = await this.prisma.roleInterviewAnswer.findFirst({ where: { organizationId, personExternalId: (parked.payload as any)?.personExternalId ?? who }, orderBy: { createdAt: 'desc' }, select: { id: true, sharedAt: true } }).catch(() => null);
    if (newest && newest.id !== rowId && !newest.sharedAt) await this.prisma.roleInterviewAnswer.update({ where: { id: newest.id }, data: { sharedAt: new Date() } });
    return rules('role_interview', text(`I have let the role map show what the ${row.roleName} job owns. It is about the job and not about you.`));
  }

  /**
   * CONFIRM, RE-VERIFY, DELEGATE, AUDIT, READ BACK.
   *
   * The re-verification matters more than it looks: between the offer and the yes, the person may
   * have been deprovisioned, or their organisation disconnected. A parked action carries the
   * authorisation it had when it was offered, and that is exactly what must not be trusted.
   */
  /**
   * THEIR YES OR NO TO WHAT WAS SAID BACK (round 1, issue I-02). "Yes please." and "Yes, go ahead." are both a yes. The plain words are taken
   * at once; anything else is read by the model for what it means, against the very question that was asked (the proposal's say-back). However
   * long: Wairimu's "Good morning, Apologies, I missed your last email. Yes, please open it. Fridays are fine ..." was 22 words with her greeting
   * and name, so it was never read, and she got the say-back again (channels month, run 6, R6-12). A yes with a change in it is still not a yes.
   * The same for leave, hours, a decision on leave or hours, and a question to a colleague (20-day run, day 01, D-031), so "Yes, send it."
   * sends a message. Where money is approved, sent or paid, the yes is the fixed list in a-yes-that-moves-money.ts and never the model
   * (Hafsah, 14 December 2026); a no there is read like any no, since it moves nothing (D-097: "No, not yet." was asked again). The suite's
   * own code checks who may send or decide before anything is written. Where the model is off or unsure the answer is "drop", exactly as
   * before, so nothing is ever done on a guess.
   */
  private async theirAnswerToWhatWasAsked(parked: any, message: string, aModelYesToMoneyAsItIs = false): Promise<Resolution> {
    /* Money moves only on the fixed words, with no model asked (Hafsah, 14 December 2026); any other reading of a money question can only be a no. */
    const money = itMovesMoney(parked);
    if (money && theFixedYes(message)) return 'accept';
    const plain = resolveConfirmation(message);
    /* Only a model that could not be reached makes it 'not read'; an answer the model gave that is neither yes nor no is still a drop (D-363M). */
    let unreachable = false;
    const engine = typeof (this.engine as any)?.extract === 'function' ? { extract: (...a: any[]) => Promise.resolve().then(() => (this.engine as any).extract(...a)).catch((err: any) => { unreachable = true; throw err; }) } : this.engine;
    const read = plain !== 'drop' || !message.trim() ? plain
      : await askTheModelForAnAnswer(engine as any, this.prompts as any, { question: String(parked.summary ?? ''), text: message }).then((r) => (r === 'yes' ? 'accept' : r === 'no' ? 'decline' : unreachable ? 'not read' : 'drop') as Resolution).catch(() => (unreachable ? 'not read' : 'drop') as Resolution);
    return money && read === 'accept' && !aModelYesToMoneyAsItIs ? 'drop' : read;
  }

  /**
   * THEIR ANSWER COULD NOT BE READ (D-363M, decided 17 December 2026). Kwabena's "Yes, keep it." came while the model could not be reached; it
   * was taken as neither yes nor no, both waiting proposals were dropped, and he heard nothing. A reply nobody could read is never a drop: what
   * waits stays waiting, and they are told plainly to send it again.
   */
  private theirAnswerWasNotRead(): Reply {
    return rules('add_context', text(THEIR_ANSWER_WAS_NOT_READ));
  }

  private async resolveParked(
    organizationId: string,
    personId: string,
    who: string,
    parked: any,
    message: string,
    /** Where the person is and what the screen said this message is for, so a dropped yes/no does not lose it. */
    where?: { groundId?: string; userId?: string | null; forceAddContext?: boolean; pressed?: boolean; read?: boolean },
  ): Promise<Reply> {
    /*
     * ONLY AN ANSWER IS TAKEN AS THE ANSWER (Hafsah, 20 November 2026). Whatever was waiting took the next message by its own rules:
     * a leave set-up took "i want to apply for leaqve" and asked its question again, and an open report took "set up leave requests" as
     * something to add and sent an outline with 0 sections. The model reads the message beside what is waiting, once, for every kind
     * (who-a-message-is-for.ts). Something else lets the waiting step go, and the message is answered as itself.
     */
    /*
     * A CHECK-IN BEING SET UP BY TALKING (Batch S, S6; Halden round 3, group 6). It is one draft, given to the one reading as something waiting:
     * a message the reading takes for something else has already let it go (whatTheMessageIs), so what reaches it here is hers to carry on,
     * read by the set-up's own model, which can still say it is about something else. It is never read a second time by another step reading.
     */
    if (parked.kind === CHECK_IN_SETUP_KIND) {
      return this.resolveParkedCheckInSetup(organizationId, personId, who, parked, message, where);
    }
    /* The role interview's say-back is the interview itself, so its Yes or No button answers it (D-16-R7-02). */
    if (parked.kind === ROLE_INTERVIEW_KIND) {
      return (await this.theInterviewHears(organizationId, who, parked, message, where?.pressed ? (message === 'yes' ? 'yes' : 'no') : undefined))
        ?? this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext);
    }
    /* Their email address, asked so their sign-in can be made (a-sign-in-made-by-chat.ts). Anything else lets it go, and is answered as itself. */
    if (parked.kind === A_SIGN_IN_WAITS_FOR_AN_ADDRESS_KIND) {
      const typed = theAddressIn(message);
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: typed ? 'ACCEPTED' : 'DROPPED', resolvedAt: new Date() } }).catch(() => undefined);
      if (typed) return this.aSignInFirst(organizationId, personId, who, String(parked.payload?.key ?? ''), String(parked.payload?.message ?? message), typed);
      return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId);
    }
    /*
     * A YES THAT MOVES MONEY IS A FIXED RULE (Hafsah, 14 December 2026): approving, declining or paying a request to spend. Only the
     * fixed words act (a-yes-that-moves-money.ts), never the model; a no is read like any no. Anything else gets the question once more in
     * plainer words, and nothing is done; a second answer that is still neither lets it go, and the message is answered as itself.
     */
    if (itMovesMoney(parked)) {
      const read = await this.theirAnswerToWhatWasAsked(parked, message, true);
      if (read === 'not read') return this.theirAnswerWasNotRead();
      /*
       * A STALE OFFER NEVER TAKES SOMETHING ELSE (B3; D-14-05). Every answer that was not the fixed yes got the money question again, so
       * Felix's "Raise an invoice ..." got the offer to approve Gloria's request once more, and a later yes approved it. Only a yes in other
       * words is asked once more in plainer words; a message about something else lets the offer go and is answered as itself.
       */
      /* A yes in longer words acts when it opens with the fixed yes and the model read the whole of it as a yes (D-14-R2-01). */
      const said = read === 'accept' && !theFixedYes(message) && !opensWithTheFixedYes(message) ? 'again' : read;
      if (said === 'drop') {
        await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
        return this.withADecisionStillWaiting(organizationId, who, parked, await besideTheDecision(parked, () => this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext)));
      }
      if (said === 'again' && !(parked.payload as any)?.askedAgain) {
        const again = theMoneyQuestionAgain(parked);
        await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { summary: again, payload: { ...(parked.payload ?? {}), askedAgain: true } as never } });
        return { lane: 'decide_a_request', composedBy: 'rules', blocks: [text(again), { type: 'proposal', proposalId: parked.id, summary: again }] };
      }
      if (said === 'again') {
        await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
        return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext);
      }
      return this.resolveParkedDecision(organizationId, who, parked, said);
    }
    /*
     * HOURS CHANGED IN THE REPLY TO THEIR SAY-BACK (D-15-R4-01). Nia's "No, it was 1 hour 15 minutes, not 1 hour." went to the correction check,
     * which asked her for outside proof of her own hours. Time given in the reply to one line of hours is that line's time: said back again
     * for her yes, and nothing is kept before it.
     */
    if (parked.kind === 'hours_entry' && !where?.pressed && this.timeSheets && (parked.payload as HoursSaid)?.entries?.length === 1) {
      const said = parked.payload as HoursSaid;
      const userId = where?.userId ?? (await this.theSignInOf(organizationId, who)).linkedUserId;
      const told = userId ? (await this.theDraftOf(message, userId, organizationId, true)).hours : undefined;
      const facts = told && Math.abs(told - said.entries[0].hours) > 1 / 120 ? await this.timeSheets.forChat(organizationId, userId!).catch(() => null) : null;
      if (facts) {
        await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
        return this.offerTheHours(organizationId, who, userId!, { ...said, entries: [{ ...said.entries[0], hours: told! }] }, message, facts);
      }
    }
    /* A Yes or No button is pressed on the thing it answers, so it is never read by the model (spec pass, 20 November). */
    /* A suite's set-up asks this in its own reading (resolveParkedSuiteSetUp), where a reporting line said in passing keeps it waiting. */
    /* A suite's say-back is read by its own one reader (resolveParkedSuiteSetUpConfirm), which also hears something else said beside it (D-137). */
    const step = where?.pressed || where?.read || parked.kind === SUITE_SETUP_KIND || parked.kind === SUITE_SETUP_CONFIRM_KIND ? null
      : await theirReplyToTheStep(this.engine as any, this.prompts as any, { message, waiting: whatWaitsBesideTheMailTheyRepliedTo(parked.summary) }).catch((): TheirReplyToTheStep => ({ does: 'answers' }));
    /*
     * A YES WITH SOMETHING ELSE BESIDE IT (20-day retest 7, D-145). Mercy's "Yes please send it. By the way Tomas still hasn't paid my December
     * commission" sent the request and the commission had no word and reached no check-in. The answer goes to what waits, and the other thing is
     * answered by the same road as a message of its own: into her check-in when it is for the record, answered otherwise.
     */
    if (step?.besides && step.answer) {
      const answered = await this.resolveParked(organizationId, personId, who, parked, step.answer, { ...where, read: true });
      return this.withWhatElseTheySaid(organizationId, personId, step.besides, answered, where?.groundId);
    }
    if (step?.does === 'something_else') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } }).catch(() => undefined);
      /* The next step still waiting gets it (see answer()), before it is answered as itself (channels month, run 3: Wairimu's open report let go of "Yes,
         please open it", and her check-in set-up, also waiting, never heard it). Each turn lets one step go, so it ends. */
      const reply = await besideTheDecision(parked, () => this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext));
      /* By email, a reply to another mail never answered this one, so it waits again once this reply is made, and is said again as still
         waiting (withASayBackStillWaiting); it is never lost (D-244M: Kwabena's targets, said back in one mail, were dropped by his reply to another). */
      if (theMailTheyRepliedTo()) await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'PARKED', resolvedAt: null } }).catch(() => undefined);
      /* A set-up left unfinished is said, so the admin knows nothing was set (spec pass, 20 November). */
      const suite = (parked.payload as any)?.suite;
      const left = parked.kind === SUITE_SETUP_KIND && suite ? SET_UP_STOPPED(suite) : parked.kind === SUITE_SWITCH_ASK_KIND && suite ? `${SWITCH_STOPPED(suite)}${theRestIsNotSwitched((parked.payload as any)?.then)}` : null;
      return left ? { ...reply, blocks: [text(left), ...reply.blocks] } : this.withADecisionStillWaiting(organizationId, who, parked, reply);
    }
    /*
     * DAYS CHANGED IN THE REPLY TO A LEAVE SAY-BACK KEEP WHAT THE REPLY DOES NOT MENTION (fix round 25, I: D-13-R25-01). Daniel moved his
     * leave to the 14th to the 17th before his yes; the say-back was let go and his new message read on its own, so Brian, named to cover him,
     * was dropped. Once the reply is read as about the say-back (above), new days are said back with the type and the cover he gave,
     * unless the reply names others.
     */
    if (parked.kind === 'leave_request' && !where?.pressed) {
      const was = parked.payload as { startsOn: string; endsOn: string; kind?: string; standIn?: { name: string } };
      const userId = where?.userId ?? (await this.theSignInOf(organizationId, who)).linkedUserId;
      const draft = userId ? await this.theDraftOf(message, userId, organizationId) : {};
      /* The model's reading of the reply, never a day word matched in it ("answers by Friday" is not leave). */
      const dates = draft.startsOn && draft.endsOn ? { startsOn: draft.startsOn, endsOn: draft.endsOn } : null;
      if (userId && dates && (dates.startsOn !== was.startsOn || dates.endsOn !== was.endsOn)) {
        await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
        return this.proposeLeave(organizationId, who, userId, dates, message, { ...draft, kind: draft.kind ?? was.kind, standIn: draft.standIn ?? was.standIn?.name });
      }
    }
    /*
     * A DOCUMENT IS ANSWERED BEFORE THE YES/NO READING, because its question is not a yes/no one.
     * "Everyone" is not a confirmation and "just me" is not a refusal, and running them through
     * that reading first would take "no one" as a decline and drop the whole thing — leaving a file
     * uploaded, private, and nobody told what happened to it.
     */
    if (parked.kind === 'document') {
      return this.resolveParkedDocument(organizationId, who, parked, message);
    }
    /* A file sent on WhatsApp: what it is for, or the yes to attaching it (what-a-file-is-for.ts). */
    if (parked.kind === A_FILE_SENT_KIND) {
      return this.resolveParkedFileSent(organizationId, personId, who, parked, message, where);
    }
    /* A document for the whole organisation: a yes adds it, anything else keeps nothing (fix list, item 3). */
    if (parked.kind === ORGANISATION_DOCUMENT_KIND) {
      return this.resolveParkedOrganisationDocument(organizationId, personId, who, parked, message, where);
    }

    /*
     * WHICH CHECK-IN THEY MEANT is answered by naming one, not by yes or no - same reason a
     * document's question is handled above, before the yes/no reading would misread it.
     */
    if (parked.kind === 'which_context_check_in') {
      return this.resolveParkedWhichCheckIn(organizationId, who, parked, message, personId, where);
    }
    /* A report on request: its steps are read by meaning there; words about something else let the step go and are answered as themselves (S8). */
    if (parked.kind === REPORT_ON_REQUEST_KIND && this.reportsOnRequest) {
      const userId = where?.userId ?? (await this.signedInAs(organizationId, who));
      const heard = userId ? await this.reportsOnRequest.hear({ organizationId, userId, message, channel: askedOnWhatsApp() ? 'whatsapp' : 'chat' }).catch((err) => { this.logger.error(`A report's step failed, so the words were answered as a question: ${err?.message}`); return null; }) : null;
      if (heard) return aReportStep(heard);
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } }).catch(() => undefined);
      return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId);
    }

    /*
     * AN OPEN SETUP CONVERSATION (item 2) IS ANSWERED BEFORE THE YES/NO READING, for the same reason
     * a document and "which check-in" are: its question is not a yes/no one, and reading a bare
     * answer like "twelve weeks" through `resolveConfirmation` would call it neither and drop it as a
     * "no" reads nothing said - leaving the setup conversation exactly where it started.
     */
    if (parked.kind === 'context_turn') {
      return this.resolveParkedContextTurn(organizationId, who, parked, message);
    }

    /*
     * A QUESTION ABOUT THE PERSON'S OWN LEAVE (decision 85, build step 7): what they type next is their
     * answer, said back before it goes, so it is read before the yes/no reading.
     */
    if (parked.kind === LEAVE_QUESTION_KIND) {
      return this.resolveParkedLeaveQuestion(organizationId, personId, who, parked, message);
    }

    /*
     * THE ONE THING A REQUEST TO SPEND IS MISSING (build step 9): the reply is read as the category
     * Groundwork asked for, so it is read before the yes/no reading.
     */
    if (parked.kind === SPEND_MISSING_KIND) {
      return this.resolveParkedSpendMissing(organizationId, personId, who, parked, message);
    }
    /* WHAT AN AMOUNT IS FOR, asked because the words did not say: what they type next is the reason. */
    if (parked.kind === SPEND_PURPOSE_KIND) {
      return this.resolveParkedSpendPurpose(organizationId, personId, who, parked, message);
    }

    /*
     * A WEEK OF HOURS DRAFTED FROM THE RECORD (build step 11): the reply can change a line ("6 hours on
     * Naivas on Monday", "remove Naivas on Monday") before the yes, so it is read before the yes/no reading.
     */
    if (parked.kind === HOURS_WEEK_DRAFT_KIND) {
      return this.resolveParkedWeekDraft(organizationId, personId, who, parked, message);
    }
    /*
     * The answer to a question about hours just given ("which client?"): read again with the hours first said, so none is lost (D-15-R1-01).
     * A reply that gives a time of its own is a request of its own, read alone (fix round 28, BF: D-15-R28-01): a question left from the day
     * before took Nia's "Add an hour and forty minutes on Ashanti Cocoa Exporters for today" as its answer, read with the old words, and she
     * was offered the day before's "1 hour 15, not 1 hour 45" again, as a change of an entry she never had.
     */
    if (parked.kind === HOURS_QUESTION_KIND) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } }).catch(() => undefined);
      const me = await this.theSignInOf(organizationId, who);
      const own = me?.linkedUserId ? await this.theDraftOf(message, me.linkedUserId, organizationId, true) : {};
      const again = me?.linkedUserId ? await this.proposeHours(organizationId, who, me.linkedUserId, own.hours ? message : `${String(parked.payload?.message ?? '')}\n${message}`, own.hours ? own : undefined).catch(() => null) : null;
      return again ?? this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext);
    }

    /*
     * A SUITE BEING SET UP BY TALKING (decision 85): what is typed answers the question asked, and
     * after the said-back it may be a change as well as a yes or a no, so both are read here first.
     */
    if (parked.kind === SUITE_SETUP_KIND || parked.kind === SUITE_SETUP_CONFIRM_KIND) {
      /* Policies for several suites pasted while one is being set up are all of them, never the answer to its one question. */
      const userId = this.suites ? where?.userId ?? (await this.signedInAs(organizationId, who)) : null;
      const pasted = userId ? await this.thePoliciesPastedRead(organizationId, who, userId, [], message, { several: true }) : null;
      if (pasted) {
        await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
        return pasted;
      }
    }
    if (parked.kind === SUITE_SETUP_KIND) {
      return this.resolveParkedSuiteSetUp(organizationId, personId, who, parked, message);
    }
    if (parked.kind === ROLE_MAP_CONFIRM_KIND) {
      return this.resolveParkedRoleMap(organizationId, personId, who, parked, message);
    }
    if (parked.kind === SUITE_SETUP_CONFIRM_KIND) {
      return this.resolveParkedSuiteSetUpConfirm(organizationId, personId, who, parked, message, where);
    }
    if (parked.kind === SUITE_SWITCH_ASK_KIND) {
      return this.resolveParkedSwitchAsk(organizationId, personId, who, parked, message);
    }
    /* Her answer to "Who needs to agree to your new direction?" is read by meaning, then said back for her yes (D-07-05). */
    if (parked.kind === DIRECTION_WHO_AGREES_ASK_KIND) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } }).catch(() => undefined);
      return this.whoMustAgreeSaid(organizationId, who, where?.userId ?? (await this.signedInAs(organizationId, who)), message);
    }
    if (parked.kind === SUITES_OFFER_KIND) {
      return this.resolveParkedSuitesOffer(organizationId, personId, who, parked, message, where);
    }

    /* WHICH REQUEST AN APPROVER MEANT, asked after "approve it": the answer names it, and is read as the decision already said (round 2, T1). */
    if (parked.kind === WHICH_DECISION_KIND) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      if (resolveConfirmation(message) === 'decline') return rules('decide_a_request', text('All right. I have not decided anything.'));
      const userId = where?.userId ?? (await this.theSignInOf(organizationId, who)).linkedUserId;
      const decided = userId ? await this.proposeADecision(organizationId, who, userId, message, (parked.payload as any)?.outcome, true).catch(() => null) : null;
      return decided ?? this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId);
    }

    /* After a first check-in: may the role map show what they own (decision 129). Not dropped by another message. */
    if (parked.kind === SHARE_WITH_THE_ROLE_MAP_KIND) {
      return this.resolveParkedRoleShare(organizationId, personId, who, parked, message, where);
    }

    /* TARGETS SAID BACK: a yes with a note beside it ("Yes, that is right. Her name is Nana Ama, though.") is a yes, and the note is heard after
       it; it was read as neither and the targets were lost (D-227). The same reading every say-back with a yes beside something uses. */
    if (parked.kind === GOAL_CHANGE_KIND && !where?.pressed) {
      const heard = await this.theirAnswerToTheTargets(organizationId, who, parked, message);
      if (heard) return heard.besides ? this.withWhatElseTheySaid(organizationId, personId, heard.besides, heard.reply, where?.groundId) : heard.reply;
    }
    const answered = await this.theirAnswerToWhatWasAsked(parked, message);
    if (answered === 'not read') return this.theirAnswerWasNotRead();
    /*
     * A NO THAT ASKS FOR SOMETHING ELSE IN ITS PLACE (20-day run, D-136): "No, that's not leave. I'm not taking any day off. I want a check-in with
     * Faith about the password reset bug." The one reading of the message (no second call) says they want another thing done, so the say-back
     * is let go, as below, and that thing is what they get. A plain no still declines.
     */
    const theyWantSomethingElse = answered === 'decline' && await Promise.resolve(theReadingAlreadyMade(message)).then((r) => r?.means?.kind === 'wants' && !!r.means.guide).catch(() => false);
    const decision: Resolution = theyWantSomethingElse ? 'drop' : answered;

    /* WHO MUST AGREE, SAID AGAIN IN PLACE OF THE NO (20-day run, retest 10, D-07-R10-02). "No, that's not right, every team has a head. Sipho
       runs payables, ... Those five must agree." answers the question this say-back put to her, so it is read as that answer first, as the
       question asked before it is (L4). Only where the read finds nobody in it does the message go on as anything else. */
    if ((parked.kind === DIRECTION_WHO_AGREES_KIND || parked.kind === DIRECTION_SET_KIND) && decision === 'drop') {
      const theirs = where?.userId ?? (await this.signedInAs(organizationId, who));
      const again = parked.kind === DIRECTION_SET_KIND
        ? await this.settingTheDirection(organizationId, who, theirs, message, String(parked.summary ?? ''))
        : await this.whoMustAgreeSaid(organizationId, who, theirs, message, { orNothing: true });
      if (again) {
        await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } }).catch(() => undefined);
        return again;
      }
    }

    if (decision === 'drop') {
      /*
       * THE DROP. Anything that is not a clear yes or no ends it, so a "yes" later in the
       * conversation - meant for something else - can never fire this.
       */
      await this.prisma.assistantProposal.update({
        where: { id: parked.id },
        data: { state: 'DROPPED', resolvedAt: new Date() },
      });
      /*
       * And their message is still answered, because they were talking about something. The real
       * personId is carried through: the lanes look somebody up by it, and an empty one would have
       * every lane answer "I cannot find you" immediately after a dropped proposal - which reads as
       * the product breaking at the exact moment somebody changed the subject.
       */
      /* The check-in they are on and the set-up door they came through stay with the message (found live, 10 October 2026: a fact typed on one check-in, after a say-back was left waiting on another, was answered "I cannot answer that one yet"). */
      /* A question beside a decision waiting on them is about that request's days, and the decision waits through it (D-13-R3-03): "which of those
         two days is Daniel out?" was read as neither yes nor no, answered for the next two weeks, and the decision was lost. */
      return this.withADecisionStillWaiting(organizationId, who, parked, await besideTheDecision(parked, () => this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext)));
    }

    /*
     * AFTER A REPORT, THE CHECK-INS THAT CLOSE ITS GAPS (the documents test, 24 November 2026). A no ends it. A yes starts the set-up by
     * talking with each gap and who can close it already said, so it asks only for what is missing, and opens nothing before her yes.
     * Anything else is the drop above, as for every other say-back: it was read here as a yes, and set up check-ins nobody agreed to (D-065).
     */
    if (parked.kind === REPORT_GAPS_KIND && this.reportsOnRequest) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
      if (decision !== 'accept') return rules('report_on_request', text('All right. I have not set up any check-ins for it.'));
      const forWhat = await this.reportsOnRequest.whatTheCheckInsAreFor(String((parked.payload as any)?.requestId ?? ''));
      if (!forWhat) return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext);
      return this.offerToOpenOne(organizationId, personId, who, forWhat);
    }

    /*
     * WHICH QUESTION IS BEING ANSWERED, decided before anything is written. Below this line the
     * code assumes the payload is a commitment - it reads `payload.text` and creates one - so a
     * scenario answered here without the branch would have written a commitment whose text was
     * undefined. Both kinds share the reading of yes/no/drop above and nothing after it.
     */
    if (parked.kind === 'scenario') {
      return this.resolveParkedScenario(organizationId, who, parked, decision);
    }

    if (parked.kind === 'delivery') {
      return this.resolveParkedDelivery(organizationId, who, parked, decision);
    }

    /* "Shall I do it for you?" after a how-to (Batch S, S5): a yes goes into that thing's own lane, which asks or says back before anything is written. */
    if (parked.kind === FOLLOW_UP_KIND) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
      if (decision !== 'accept') return rules('follow_up_the_team', text('All right. I have not sent anybody a reminder.'));
      const userId = where?.userId ?? (await this.signedInAs(organizationId, who));
      const nudge = new TheLeadsOwnNudgeService(this.prisma as any, this.email, this.whatsapp);
      const results: { name: string; says: string; nudged: boolean; channel?: string | null }[] = [];
      for (const p of (((parked.payload as any)?.people ?? []) as SomebodyToFollowUp[])) {
        const r = userId ? await nudge.nudge(p.groundId, p.participantId, userId).catch((err: any) => ({ nudged: false, at: null, channel: null, says: `The reminder to ${p.name} could not be sent (${String(err?.message ?? 'an error')}).` })) : { nudged: false, at: null, channel: null, says: `The reminder to ${p.name} could not be sent.` };
        results.push({ name: p.name, says: r.says, nudged: !!r.nudged && !/^Nudged at/.test(r.says ?? '') ? true : !!r.nudged, channel: (r as any).channel ?? null });
      }
      return rules('follow_up_the_team', text(whatBecameOfTheReminders(results)));
    }
    if (parked.kind === PEOPLE_BY_ASKING_KIND) {
      return this.resolveParkedPeopleChange(organizationId, who, parked, decision);
    }
    if (parked.kind === COACH_REQUEST_KIND) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
      return rules('ask_for_a_coach', text(decision === 'accept' ? await this.aCoachRequestSent(parked.payload as ACoachRequest) : 'All right. I have not sent anything.'));
    }
    if (parked.kind === DO_IT_FOR_YOU_KIND) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
      const p = (parked.payload ?? {}) as { key?: string; suite?: string };
      const done = decision === 'accept' ? await this.doItForYou(organizationId, personId, who, where?.userId ?? (await this.signedInAs(organizationId, who)), String(p.key ?? ''), '', p.suite ?? null) : null;
      return done ?? rules('how_do_i', text('All right. I have not done anything.'));
    }
    if (parked.kind === SUITE_SWITCH_KIND) {
      return this.resolveParkedSwitch(organizationId, who, parked, decision);
    }
    if (parked.kind === ROLE_INTERVIEW_SEND_KIND) {
      return this.resolveParkedRoleInterview(organizationId, who, parked, decision);
    }
    if (parked.kind === DIRECTION_SET_KIND) {
      return this.resolveParkedDirection(organizationId, who, parked, decision);
    }
    if (parked.kind === DIRECTION_WHO_AGREES_KIND) {
      return this.resolveParkedWhoMustAgree(organizationId, who, parked, decision);
    }
    if (parked.kind === DIRECTION_AGREE_KIND) {
      return this.resolveParkedAgreeToTheDirection(organizationId, who, parked, decision);
    }
    if (parked.kind === 'pass_on') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
      const said = decision === 'accept' ? await this.passedToWhoTheyReportTo(organizationId, personId, String(parked.payload?.message ?? ''), parked.payload?.files ?? []) : null;
      return rules('passed_on', text(said ?? 'I have not sent it to anybody.'));
    }
    if (parked.kind === 'todo') {
      return this.resolveParkedToDo(organizationId, who, parked, decision);
    }
    if (parked.kind === LEAVING_KIND) {
      return this.resolveParkedLeaving(organizationId, who, parked, decision);
    }
    if (parked.kind === DELEGATE_GRANT_KIND || parked.kind === DELEGATE_REVOKE_KIND) {
      return this.resolveParkedDelegate(organizationId, who, parked, decision);
    }
    if (parked.kind === 'seed_objective') {
      return this.resolveParkedSeed(organizationId, who, parked, decision);
    }
    if (parked.kind === 'context') {
      return this.resolveParkedContext(organizationId, who, parked, decision);
    }
    if (parked.kind === 'leave_request') {
      return this.resolveParkedLeave(organizationId, who, parked, decision);
    }
    if (parked.kind === 'hours_entry') {
      return this.resolveParkedHours(organizationId, who, parked, decision);
    }
    if (parked.kind === 'spend_request') {
      return this.resolveParkedSpending(organizationId, who, parked, decision);
    }
    if (parked.kind === 'request_decision') {
      return this.resolveParkedDecision(organizationId, who, parked, decision);
    }
    if (parked.kind === WITHDRAWAL_KIND) {
      return this.resolveParkedWithdrawal(organizationId, who, parked, decision);
    }
    if (parked.kind === 'request_question') {
      return this.resolveParkedRequestQuestion(organizationId, who, parked, decision);
    }
    if (parked.kind === LEAVE_ANSWER_KIND) {
      return this.resolveParkedLeaveAnswer(organizationId, who, parked, decision);
    }
    if (parked.kind === 'document_numbers') {
      return this.resolveParkedDocumentNumbers(organizationId, who, parked, decision);
    }
    if (parked.kind === 'context_line') {
      return this.resolveParkedContextLine(organizationId, who, parked, decision);
    }
    if (parked.kind === 'lead_note') {
      return this.resolveParkedLeadNote(organizationId, who, parked, decision);
    }
    if (parked.kind === 'share_lead_note') {
      return this.resolveParkedShareLeadNote(organizationId, who, parked, decision);
    }
    if (parked.kind === 'change_context_line') {
      return this.resolveParkedChangeContextLine(organizationId, who, parked, decision);
    }
    if (parked.kind === 'move_deadline' || parked.kind === 'add_commitment' || parked.kind === 'tick_off') {
      return this.resolveParkedChange(organizationId, who, parked, decision);
    }
    if (parked.kind === 'question_for_person') {
      return this.resolveParkedQuestionForPerson(organizationId, who, parked, decision);
    }
    if (parked.kind === JOB_CORRECTION_KIND) {
      return this.resolveParkedJobCorrection(organizationId, who, parked, decision);
    }
    if (parked.kind === GOAL_CHANGE_KIND) {
      return this.resolveParkedGoalChange(organizationId, who, parked, decision);
    }

    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({
        where: { id: parked.id },
        data: { state: 'DECLINED', resolvedAt: new Date() },
      });
      return rules('confirm_commitment', text('I have left it as it was. Nothing was recorded.'));
    }

    /* RE-VERIFY at execution: still a person here, still active. */
    const person = await this.prisma.person.findFirst({
      where: { organizationId, externalId: who, active: true },
      select: { id: true },
    });
    if (!person) {
      await this.prisma.assistantProposal.update({
        where: { id: parked.id },
        data: { state: 'DROPPED', resolvedAt: new Date() },
      });
      return rules('confirm_commitment', text('I could not write that down, because I can no longer see you in your organisation records.'));
    }

    const payload = parked.payload as { text: string; dueSaid: string | null };
    const created = await this.prisma.commitment.create({
      data: {
        organizationId,
        personExternalId: who,
        text: payload.text,
        dueSaid: payload.dueSaid,
        /* Never inferred. They said words, not a date. */
        dueAt: null,
        source: 'assistant',
      },
    });

    await this.prisma.assistantProposal.update({
      where: { id: parked.id },
      data: { state: 'ACCEPTED', resolvedAt: new Date(), createdCommitmentId: created.id },
    });

    /* READ BACK. Success is reported on what the database confirms, never on intent. */
    const confirmed = await this.prisma.commitment.findUnique({ where: { id: created.id } });
    if (!confirmed) return rules('confirm_commitment', text('I tried to note that and cannot see it saved, so treat it as not written down.'));

    return rules('confirm_commitment', text(`I have written down "${confirmed.text}". It will come back to you in your next check-in.`));
  }

  /**
   * WHAT THE RECORD IS ASKING YOU TO DECIDE.
   *
   * NOT COMPOSED, and that is the same call as `how_we_work`. `says` is the detector's sentence
   * about a named colleague, carrying the evidence that produced it - a model asked to make it read
   * better would reword the one part that has to survive intact. The wording rules exist to smooth
   * the product's own voice, not to restate a finding about a person.
   *
   * ONE AT A TIME. `pendingFor` returns them ranked, and the list is shown so nothing is hidden,
   * but only the top one is put as a question. Parking two would mean a "yes" that could not be
   * matched to what it answered - and the parked-proposal machinery is deliberately built around
   * exactly one open question, because that is the only way a bare "yes" is unambiguous.
   */
  private async whatShouldWeTalkAbout(organizationId: string, who: string | null, userId: string | null = null, message = ''): Promise<Reply> {
    if (!who) return rules('what_should_we_talk_about', text('I cannot find you in what your organisation has sent me.'));

    /* Mapped, not cast. `says` lives inside the evidence blob - see `fromRow`. */
    const kept = await keptInTheApp(this.prisma as any, organizationId);
    const pending = (await this.scenarios.pendingFor(organizationId, who)).filter((r: any) => mayBeRead(kept, r?.groundId)).map(fromRow);
    /* No suggestion waiting is not "nothing": the record is read for what needs them (channels week 1, run 4: Amani read "Nothing is waiting
       on you" while his Monday check-in waited for two addresses and Halima's billing mail had just reached him). */
    if (!pending.length) return userId && message ? this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message) : rules('what_should_we_talk_about', text(NOTHING_PENDING));

    const now = new Date();
    const top = pending[0];

    /*
     * The rest are listed, not asked about. Somebody with four pending suggestions being asked
     * about one of them and told nothing of the others would reasonably think there was one.
     */
    const others = pending.slice(1).map((s) => `- ${suggestionLine(s, now)}`);
    const body = [
      suggestionLine(top, now),
      askAbout(top),
      ...(others.length ? ['', `${others.length} more waiting on you:`, ...others] : []),
    ].join('\n');

    /*
     * PARKED BEFORE THE REPLY GOES OUT, so a "yes" typed immediately has something to land on. The
     * candidate id is all the payload carries: re-reading the candidate at the moment of the answer
     * is what makes an expired or already-decided one fail honestly rather than firing on a stale
     * copy of itself.
     */
    await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'scenario',
        summary: suggestionLine(top, now),
        payload: { candidateId: top.id, scenario: top.scenario },
      },
    });

    return rules('what_should_we_talk_about', text(body));
  }

  /**
   * THE ANSWER TO A SUGGESTION, which is a different thing from the answer to a noted commitment.
   *
   * Both arrive through the same parked question and the same yes/no/drop reading of the reply -
   * that part should never be duplicated, since it is the piece that decides whether an ambiguous
   * message fires a write. What differs is only what a yes means, so this branches on `kind` and
   * nowhere else.
   */
  /**
   * OPENING THE CHECK-IN, OR NOT.
   *
   * RE-READ AT EXECUTION, and here it matters more than anywhere else in this file. Between the
   * offer and the yes somebody may have left, been deactivated, or had their address removed — and
   * this is the one act that puts a message in another person's inbox. A parked action carries the
   * roster it was offered under, which is exactly what must not be trusted.
   *
   * Anybody who has gone is DROPPED AND NAMED rather than silently skipped: a check-in that quietly
   * opened without one of the people somebody agreed to is a check-in they will read the report of
   * and not understand.
   */
  /**
   * WRITTEN ON THE YES, THROUGH THE SAME WRITERS AS THE SCREEN (GroundsService.create, updateTimeline, addParticipant, addTheirWhatsAppNumber and
   * handTheCheckInTo), so what is set up or changed by chat is the same record as on screen. Each writer returns what it wrote, and what she
   * reads is made from those results alone (whatWasDone, what-was-done.ts): nothing is said done that was not written.
   */
  private async writeTheCheckInSetUp(organizationId: string, who: string, so: TheSetupSoFar): Promise<Reply> {
    const me = await this.prisma.person.findFirst({ where: { organizationId, externalId: who, active: true }, select: { linkedUserId: true } });
    if (!me?.linkedUserId) {
      return rules('start_a_check_in', text(whatWasDone({ kind: 'not written', why: 'I could not do it in your name, because your sign-in is not linked to a person here yet, and a check-in has to belong to somebody. Nobody was sent anything.' })));
    }
    const userId = me.linkedUserId;
    const role = (await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null))?.role;
    /* What was said back is written; a check-in still missing something is kept aside, and asked about once, after (theReadyPart, R10-6). */
    const { ready, later } = theReadyPart({ ...NOTHING_YET, ...so, newOnes: so.newOnes ?? [], changes: so.changes ?? [] });
    const writes: AWrite[] = [];
    for (const n of ready.newOnes) writes.push(await this.openANewCheckIn(organizationId, userId, so.said ?? [], n));
    for (const c of ready.changes) writes.push(...(await this.changeALiveCheckIn(organizationId, userId, role ?? '', c)));
    /* Each new lead is welcomed once, after every hand-over asked at once, so one welcome names all they run (the 20 December demo run, F4.D2). */
    for (const lead of new Set(writes.flatMap((w) => (w.kind === 'handed over' && w.toUserId ? [w.toUserId] : [])))) {
      await this.grounds.welcomeTheNewLead(organizationId, lead, userId).catch((err: any) => this.logger.warn(`A new lead could not be welcomed: ${err?.message}`));
    }
    if (so.myPhone) writes.push(await this.keepHerOwnNumber(organizationId, userId, role ?? '', so.myPhone, writes));
    if (ready.invite?.length) writes.push(...[await this.inviteThemHere(organizationId, userId, ready.invite)].flat());
    const after = stillToAskAbout(later);
    if (after) await Promise.resolve(this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: CHECK_IN_SETUP_KIND, summary: after, payload: stampedHere({ ...NOTHING_YET, newOnes: later, said: so.said ?? [] }) as never, state: 'DROPPED' as never, resolvedAt: new Date() } })).catch(() => undefined);
    /* What they asked that the set-up cannot do is said after what was done, so a "Done" never hides it (the 20 December demo run, F2.9). */
    const done = rules('start_a_check_in', text([whatWasDone(writes), so.cannotDo, after].filter(Boolean).join(' ')));
    return !after && writes.some((w) => w.kind === 'opened' || w.kind === 'invited here') ? this.withTheNextStep(organizationId, who, userId, done) : done;
  }

  /**
   * PEOPLE INVITED TO THE ORGANISATION BY MESSAGE, IN NO CHECK-IN (the 19 December demo run, F4.D1): through the invitation People sends
   * (UsersService.inviteMany), signed by whoever asked, each welcomed by email and, with a number, on WhatsApp. Each person is said by name from its own row.
   */
  private async inviteThemHere(organizationId: string, userId: string, people: APerson[]): Promise<AWrite | AWrite[]> {
    try {
      const u: any = this.moduleRef?.get(require('../users/users.service').UsersService, { strict: false });
      if (!u) throw new Error('I cannot send invitations from here yet.');
      const lines = people.map((p) => [p.name, p.email, p.phone].filter(Boolean).join(', ')).join('\n');
      const role = await u.theRoleTheyMayGive(organizationId, userId, 'MEMBER');
      const result = await u.inviteMany(organizationId, await u.organisationName(organizationId), lines, false, role, null, await this.isAnAdminHere(organizationId, userId), {
        who: (emails: string[]) => this.grounds.theyHaveAHeldInvitation(organizationId, emails),
        send: (emails: string[]) => this.grounds.sendTheHeldInvitationsOf(organizationId, emails, userId),
      }, { userId, welcomedByTheirLists: people.filter((p) => p.keeps?.length && p.email).map((p) => String(p.email)) });
      /* Each person as the writer's own row says it went: invited, and how their welcome went; anybody else, with the row's reason. */
      const rows: any[] = Array.isArray(result?.rows) ? result.rows : [];
      const theRowOf = (p: APerson) => rows.find((r) => String(r.email ?? '').toLowerCase() === String(p.email ?? '').toLowerCase());
      const why: Record<string, string> = { 'already here': 'is already here, so no invitation went', 'no seat': 'has no seat on your plan, so the invitation is kept and will go out when there is room', repeated: 'was named twice, so one invitation went', 'not an email': 'could not be invited, because there is no address or number to send it to' };
      const notInvited = people.filter((p) => theRowOf(p) && theRowOf(p).result !== 'invited').map((p) => `${p.name} ${why[theRowOf(p).result] ?? 'was not invited'}.${theRowOf(p).numberSaid ? ` ${theRowOf(p).numberSaid}` : ''}`);
      /* A list they keep is theirs from their invitation, through the one writer of a keeper, which tells them (F4.D3, F5.D3). */
      const keeps: AWrite[] = [];
      for (const p of people.filter((x) => x.keeps?.length && theRowOf(x)?.result === 'invited')) {
        const them: any = await this.prisma.user.findFirst({ where: { email: String(p.email ?? '').toLowerCase(), deletedAt: null }, select: { id: true } }).catch(() => null);
        for (const list of p.keeps!) keeps.push(await this.giveThemTheList(organizationId, userId, them?.id ?? null, p.name, list));
      }
      /* Somebody given a list is welcomed on WhatsApp by the list's welcome, so whether it went is read from the record, after it (F4.D3). */
      const welcomedOnWhatsApp = async (p: APerson) => theRowOf(p)?.welcomedOnWhatsApp === true || (!!p.keeps?.length && !!p.phone
        && !!(await Promise.resolve((this.prisma as any).whatsAppSend?.findFirst?.({ where: { organizationId, kind: { startsWith: WELCOME_KIND }, phone: { in: formsOfTheSameNumber(p.phone) } }, select: { id: true } })).catch(() => null)));
      const invited = await Promise.all(people.filter((p) => theRowOf(p)?.result === 'invited').map(async (p) => ({ name: p.name, byEmail: !!p.email && !p.email.endsWith(AN_UNCLAIMED_ADDRESS), onWhatsApp: await welcomedOnWhatsApp(p) })));
      return [{ kind: 'invited here', invited, notInvited } as AWrite, ...keeps];
    } catch (err: any) {
      return { kind: 'not written', why: `I could not send the invitations. ${whatAPersonMayReadOf(err, 'Something went wrong on our side.')}` } as AWrite;
    }
  }

  /** A list kept here given to somebody just invited, as an admin gives it on Suites (SuitesService.switch), which tells them; said from the write. */
  private async giveThemTheList(organizationId: string, userId: string, keeper: string | null, name: string, list: { key: string; name: string }): Promise<AWrite> {
    try {
      if (!keeper || !this.suites) throw new Error('not here');
      const row: any = await (this.prisma as any).organizationSuite.findUnique({ where: { organizationId_suite: { organizationId, suite: list.key } }, select: { answers: true } });
      await this.suites.switch({ userId, organizationId }, list.key, { on: true, answers: { ...(row?.answers ?? {}), keeper } });
      return { kind: 'written', wrote: keeper, says: `${name} now keeps ${list.name} and has been told so.` };
    } catch {
      return { kind: 'not written', why: `${name} could not be given ${list.name}, so whoever kept it still does. You can change who keeps it on Suites.` };
    }
  }

  /**
   * ONE NEW CHECK-IN, OPENED. The roster is read again, never taken from what was kept: somebody who has left since the say-back is named and
   * not invited. Each person is invited by the address said back; anybody who could not be is named with the reason the writer gave.
   */
  private async openANewCheckIn(organizationId: string, userId: string, said: TheSetupSoFar['said'], n: ANewCheckIn): Promise<ASetUpWrite> {
    const label = theNameFor(n);
    const left = new Set(((await Promise.resolve().then(() => this.prisma.person.findMany({ where: { organizationId, active: false, email: { in: n.people.map((p) => p.email as string) } }, select: { email: true } })).catch(() => [])) as any[]).map((r) => String(r.email).toLowerCase()));
    const gone = n.people.filter((p) => left.has(String(p.email))).map((p) => p.name);
    if (gone.length && gone.length >= n.people.length) return { kind: 'not opened', label, why: 'None of those people can be reached now, so nothing was sent.' };
    let ground: { id: string; status?: string };
    try {
      const what = {
        label,
        scenario: (n.scenario ?? theSituationFor(n.updatesOn ?? '').scenario) as never,
        moment: 'STARTING' as never,
        cadence: n.cadence as never,
        ...(n.day !== undefined ? { cadenceAnchorDay: n.day } : {}),
        ...(n.startsOn ? { startsAt: n.startsOn } : {}),
        ...(n.workingDays?.length ? { workingDays: n.workingDays } : {}),
        /* The day she gave for answers is the check-in's own close date, the one every invitation and page reads (D-146). */
        ...(n.endsOn ? { endsAt: n.endsOn } : {}),
        brief: theBriefOf(n),
        /* Her own words, so the save reads whether she asked for it to be private before any invitation goes (D-10-01). */
        leadsOwnWords: (said ?? []).map((s) => String(s.words ?? '').trim()).filter(Boolean),
      };
      /* Somebody else runs it: set up for them by the one path for that, which waits for them to read it and confirm it, and holds every
         invitation until they do (createForLead, confirmLead; D-163). */
      /* The kind of work is known at the save, never after it (D-359M: D2W2 Engagement fees, set up by email, had no kind after the yes, so its board
         was the generic one until a later read). Read with the say-back; read again here where that read gave none. Both save paths keep it. */
      const kindOfWork = n.kindOfWork ?? (n.itsType ? undefined : (await this.theSituationAndKindSheMeans(organizationId, said, n).catch(() => null))?.kindOfWork);
      const withTheKind = { ...what, ...(kindOfWork ? { kindOfWork } : {}) };
      /* The kind said back with the board ("It gets the board for distribution operations") is the one she said yes to, so it is kept as her
         choice and no later read takes it away (D-03-R4-01: Patrick's was read again after the save and left empty). */
      const agreed = { theKindWasAgreed: !!n.kindOfWork, ...(n.itsType ? { theTypeAgreed: n.itsType.type } : {}) };
      ground = n.lead
        ? await this.grounds.createForLead(organizationId, userId, { ...withTheKind, leadEmail: n.lead.email as string, leadName: n.lead.name, participants: [] } as never, { theLeadConfirmsFirst: true, ...agreed })
        /* She takes part herself where the model read her among its people (withoutTheLeadAsSomebodyToInvite): her own side is asked (D-08-04). */
        : await this.grounds.create(organizationId, userId, { ...withTheKind, ...((n as any).takesPart ? { managingOnly: false } : {}) } as never, agreed);
      /* The people in it read what it is for in the words she was shown before her yes, never a rewrite of them (D-146; the rule a paste follows). */
      await Promise.resolve().then(() => this.prisma.ground.update({ where: { id: ground.id }, data: { toldToParticipants: withoutAPromiseOfWhoSees(theBriefOf(n)) } as any })).catch(() => undefined);
      /* The part she said she handles herself is kept on her own place in it, the one the check-in reads to leave it to her when it talks with
         the others (conversation.service, whoRunsIt; 20-day run, D-08-R1-02). */
      if (n.theirOwnPart) await Promise.resolve().then(() => this.prisma.groundParticipant.updateMany({ where: { groundId: ground.id, userId, partyType: 'INITIATOR' as never }, data: { department: n.theirOwnPart!.slice(0, 120) } })).catch(() => undefined);
      /* The time she asked for, kept on the check-in by its one writer (the 19 December demo recording, F1.2). */
      if (n.opensAt) await keepTheTimeACheckInAsks(this.prisma, ground.id, n.opensAt).catch((err: any) => this.logger.warn(`The time asked for ${ground.id} was not kept: ${err?.message ?? err}`));
    } catch (err: any) {
      return { kind: 'not opened', label, why: `${whatAPersonMayReadOf(err, 'Something went wrong on our side.')} Nothing was sent.` };
    }
    const invited = await this.inviteToIt(organizationId, userId, ground.id, n.people.filter((q) => !left.has(String(q.email))));
    /* The questions she typed and read back before her yes, kept as /start keeps them. */
    if (n.questions?.length) await this.grounds.keepTheQuestionsSetUpAsked(ground.id, userId, n.questions.map((question) => ({ who: 'everyone', question, sheSaidYes: true })))
      .catch((err: any) => this.logger.warn(`The questions for ${ground.id} could not be kept: ${err?.message ?? err}`));
    if (gone.length) invited.notInvited.unshift(`${saidAsAList(gone)} ${gone.length === 1 ? 'is' : 'are'} no longer on the roster, so they were left out.`);
    /*
     * AND WHAT SHE SAID IS READ, AS ON /start (22 November 2026). Her words are kept by the one writer, then read by the same readers a
     * save on /start runs, once the people are on it: the team's aims and each person's targets, which count as her yes. Nothing here
     * holds the reply. Without it, "each agent sells 8 freezers and activates 4 points a week" reached no target and the board was empty.
     */
    const herWords = (said ?? []).map((s) => String(s.words ?? '').trim()).filter(Boolean);
    await keepWhatTheLeadTyped(this.prisma, ground.id, userId, herWords.join('\n\n'), this.logger);
    const contract = n.contract ? await theContractIsOpened(this.prisma, { organizationId, userId, groundId: ground.id, label }, n.contract) : null;
    /* A contract's milestones are on the board already, so its words are not read again for targets. */
    if (this.conversation && !contract) void readTheTargetsSheGaveAtSetUp({ prisma: this.prisma, conversation: this.conversation as any, grounds: this.grounds as any, events: this.events, logger: this.logger }, ground.id, {
      words: herWords,
      asked: (said ?? []).filter((s) => String(s.words ?? '').trim()).map((s) => s.asked),
      given: [
        ...n.people.filter((p) => !left.has(String(p.email))).map((p) => [p.name, p.email, p.phone].filter(Boolean).join(', ')),
        ...(n.cadence ? [`How often: ${n.cadence}`] : []),
        `The brief: ${theBriefOf(n)}`,
      ],
    }).catch((err: any) => this.logger.warn(`What the lead said setting up ${ground.id} could not be read: ${err?.message ?? err}`));
    /* How it reminds people, as she said it, through its own reminder writer. One set up for somebody else to run is theirs to set (setChasing is theirs). */
    const reminders = n.chasing && !n.lead ? await this.itsReminders(ground.id, userId, null, n.chasing) : null;
    return { kind: 'opened', groundId: ground.id, label, ...invited, ...(ground.status === 'AWAITING_APPROVAL' ? { waits: true } : {}), ...(n.lead ? { forTheLead: n.lead.name } : {}), ...(await this.keepTheTargetsSheGave(ground.id, userId, n)), ...(reminders ? { reminders } : {}), ...(contract ? { contract } : {}) };
  }

  /** How a check-in reminds people, written through setChasing, and said from what it returned (D-180, D-204). */
  private async itsReminders(groundId: string, userId: string, label: string | null, c: TheChasing): Promise<AWrite> {
    try {
      const kept = await this.grounds.setChasing(groundId, userId, { ...(c.days?.length ? { days: c.days } : {}), ...(c.tellTheLead !== undefined ? { tellTheLead: c.tellTheLead } : {}) });
      return { kind: 'written', wrote: groundId, says: theChasingSaid({ ...c, ...(c.days?.length ? { days: kept.days } : {}), ...(c.tellTheLead !== undefined ? { tellTheLead: kept.tellTheLead } : {}) }, label ?? undefined) };
    } catch (err: any) {
      return { kind: 'not changed', label: label ?? 'the check-in', why: `Its reminders were not changed. ${whatAPersonMayReadOf(err, '')}`.trim() };
    }
  }

  /**
   * THE TARGETS SHE GAVE AT SET-UP, ON THE BOARD, THROUGH ITS ONE WRITER (BoardService.createObjective, as the target route does; D-162).
   * A target said back with its day is kept with that day, and its number stays a number to reach (D-221, D-230). A target
   * for each person is one target of their own for every person in it (GroundObjective.ownerParticipantId, D-156); a person's is theirs.
   */
  private async keepTheTargetsSheGave(groundId: string, userId: string, n: ANewCheckIn): Promise<{ targetsKept: number; targetsNotKept: number }> {
    if (!n.targets?.length) return { targetsKept: 0, targetsNotKept: 0 };
    const rows = ((await Promise.resolve(this.prisma.groundParticipant.findMany({ where: { groundId }, select: { id: true, email: true, userId: true, partyType: true } })).catch(() => [])) ?? []) as { id: string; email: string | null; userId?: string | null; partyType?: string | null }[];
    const people = n.people.map((p) => ({ name: p.name, participantId: rows.find((r) => p.email && String(r.email ?? '').toLowerCase() === p.email.toLowerCase())?.id ?? '' })).filter((p) => p.participantId);
    /* Her own place in it, which holds the part she handles herself (D-08-R8-01). */
    const hers = rows.find((r) => r.userId === userId && r.partyType === 'INITIATOR')?.id ?? null;
    /* One set up for somebody else to run: its targets are written as theirs, who reads and confirms it, because only whoever runs a check-in sets
       what it aims for. The contract's own limit on field costs was refused, and said not to be on the board (the Busara run, B2.6). */
    const runsIt = rows.find((r) => r.partyType === 'INITIATOR')?.userId ?? userId;
    return keepTheTargetsGiven(this.board, groundId, runsIt, n.targets, people, (m) => this.logger.warn(m), hers);
  }

  /** Each person invited through the screen's own writers, with their number kept by the one writer for a number. One reason is said once, with everybody it stopped. */
  private async inviteToIt(organizationId: string, userId: string, groundId: string, people: APerson[]): Promise<{ invited: AnInvitation[]; notInvited: string[]; numbersNotKept: string[]; waitingForAnAdmin: string[] }> {
    const invited: AnInvitation[] = [];
    const numbersNotKept: string[] = [];
    const refused = new Map<string, string[]>();
    /* Each person held for their own reason is said on their own: a reason names them, so grouping by it merged three Babatundes into one (D-170). */
    const held: string[] = [];
    const waitingForAnAdmin: string[] = [];
    for (const p of people) {
      try {
        /* The company a guest answers for, through the same field the web set-up writes, so Ask and the web give a check-in its two sides one way (D-01-R5-02). */
        /* Their number goes with them, kept before the invitation, so its WhatsApp half reaches somebody known only by their number (the 19 December demo run, issue 5). */
        const added: any = await this.grounds.addParticipant(groundId, organizationId, userId, { email: p.email as string, displayName: p.name, ...(p.department ? { department: p.department } : {}), ...(p.organisation ? { organisationGiven: p.organisation } : {}), ...(p.phone ? { phone: p.phone } : {}) });
        /* Added but held (their own address not yet confirmed, or waiting for approval): said as it is, never "has been invited". */
        const why = added?.notInvitedBecause && typeof added?.saying === 'string' && added.saying.trim() ? added.saying.trim() : null;
        if (added?.notInvitedBecause === 'waiting_for_approval' && why) waitingForAnAdmin.push(p.name);
        else if (why) held.push(`${p.name} has not been invited yet. ${why}`);
        /* How it went, from what the one sender returned: the mail the row says went, and WhatsApp from the invitation (D-094). */
        if (added?.phoneNotKept) numbersNotKept.push(p.name);
        /*
         * At night, what goes on WhatsApp is read from the one record of it, the message held for the morning (D-372M, retest 10): Adwoa was
         * told she would be invited "on WhatsApp at 7 in the morning" while nothing was held for her, because her check-in's first session is
         * on Friday. By day, from what the senders returned, as before (D-094, D-138).
         */
        const night = !!(await heldUntilTheMorning(this.prisma, organizationId).catch(() => null));
        const heldForThem = night && p.phone ? !!(await Promise.resolve((this.prisma as any).scheduledWhatsApp?.findFirst?.({ where: { organizationId, phone: p.phone, sentAt: null, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } }, select: { id: true } })).catch(() => null)) : false;
        const onWhatsApp = night ? heldForThem : !!added?.onWhatsApp;
        if (!why) invited.push({ name: p.name, byEmail: !!added?.invitedAt, onWhatsApp, whatsAppWaits: night && heldForThem });
      } catch (err: any) {
        const why = whatAPersonMayReadOf(err, 'The invitation did not send.');
        refused.set(why, [...(refused.get(why) ?? []), p.name]);
      }
    }
    const notInvited = [
      ...[...refused].map(([why, names]) => (names.length === 1 ? `${names[0]} was not invited. ${why}` : `${saidAsAList(names)} were not invited. ${why}`)),
      ...held,
    ];
    return { invited, notInvited, numbersNotKept, waitingForAnAdmin };
  }

  /**
   * WHETHER ANY INVITATION OF A CHECK-IN JUST CONFIRMED WAITS FOR THE MORNING, read from how each of its people is invited (howTheInvitationGoes,
   * the one owner). Kwabena's confirm at night was told "any on WhatsApp go at 7 in the morning" when nobody in it was on WhatsApp: the night
   * alone was read, not how the invitations go.
   */
  private async anyWhatsAppInvitationWaits(organizationId: string, groundId: string): Promise<boolean> {
    const ground: any = await Promise.resolve((this.prisma as any).ground.findFirst?.({ where: { id: groundId, organizationId }, select: { overWhatsApp: true, participants: { select: { email: true } } } })).catch(() => null);
    for (const p of ground?.participants ?? []) {
      if (!p.email) continue;
      const how = await howThisPersonIsInvited(this.prisma, this.whatsapp, { organizationId, email: p.email, overWhatsApp: ground.overWhatsApp }).catch(() => null);
      if (how?.whatsAppWaits) return true;
    }
    return false;
  }

  /**
   * AN ADMIN MOVED A CHECK-IN SOMEBODY ELSE RUNS, SO THEY ARE TOLD (the 19 December demo run, issue 5; an exception to decision 63 for the day and the time
   * only). One line, on WhatsApp where they are reached there, else by email, so a lead is never overridden without knowing.
   */
  /** When a check-in just changed next opens, by the one owner (whenTheTeamsNextCheckInOpens), in the organisation's zone; null when the change was not to its schedule. */
  private async whenItNextOpens(organizationId: string, c: AChange): Promise<{ at: Date; zone: string } | null> {
    if (!(c.cadence || c.day || c.opensAt || c.workingDays || c.startsOn)) return null;
    const at = await whenTheTeamsNextCheckInOpens(this.prisma, c.checkInId, theQuietHoursNow()).catch(() => null);
    return at ? { at, zone: (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE } : null;
  }

  private async theLeadIsToldOfAnAdminsChange(organizationId: string, userId: string, c: AChange): Promise<void> {
    const g: any = await this.prisma.ground.findUnique({ where: { id: c.checkInId }, select: { initiatorId: true, initiator: { select: { firstName: true, email: true, phoneNumber: true } }, organization: { select: { name: true, slug: true } } } as any }).catch(() => null);
    if (!g?.initiatorId || g.initiatorId === userId) return;
    const by: any = await this.prisma.user.findUnique({ where: { id: userId }, select: { firstName: true } }).catch(() => null);
    const what = [c.day ? theDayMoved(c.label, c.day, c.cadence) : '', c.opensAt ? theTimeMoved(c.label, c.opensAt) : ''].filter(Boolean).join(' ');
    const line = `${g.initiator?.firstName ? `Hi ${g.initiator.firstName}. ` : ''}${by?.firstName?.trim() || 'An admin'} changed when "${c.label}" asks. ${what}`;
    const phone = g.initiator?.phoneNumber ? g.initiator.phoneNumber : null;
    /* One subject for its email, whichever way it goes: by WhatsApp's email instead, it was the first sentence, "Hi Fatima" (the 21 December demo run, F1.5). */
    const mail = theCheckInAsksAtAnotherTime(c, by?.firstName?.trim() || 'An admin', `${(process.env.FRONTEND_URL || '').replace(/\/$/, '')}/grounds/${c.checkInId}`);
    if (phone && this.whatsapp) {
      const went: any = await this.whatsapp.sendFor(organizationId, phone, line, { kind: 'carried', subject: mail.subject, mail } as any).catch(() => null);
      if (went?.sent || (went?.byEmail && went.byEmail !== 'not sent')) return;
    }
    if (g.initiator?.email) await this.email.sendTheAssistantsReply(g.initiator.email, mail.subject, mail, theAssistantsAddress(g.organization)).catch(() => undefined);
  }

  /** A change to a check-in she runs: what it is for and how often through the setup's own writer, people through the invitation's, the lead through the one hand-over writer. */
  private async changeALiveCheckIn(organizationId: string, userId: string, role: string, c: AChange): Promise<AWrite[]> {
    const out: AWrite[] = [];
    const why = (err: any) => whatAPersonMayReadOf(err, 'Something went wrong on our side.');
    /* Confirmed by the person it was set up for, through the one writer the check-in's own Confirm button uses, which sends its invitations (D-202). */
    /* Closed before anybody in it was invited, through the one writer that ends a check-in that waits (D-177); nothing else is done to it. */
    if (c.close) {
      try {
        await this.grounds.closeBeforeAnybodyIsInvited(c.checkInId, organizationId, userId);
        return [{ kind: 'closed', groundId: c.checkInId, label: c.label }];
      } catch (err: any) {
        return [{ kind: 'not changed', label: c.label, why: why(err) }];
      }
    }
    if (c.closing) return [await this.closeTheProject(userId, { ...c, closing: c.closing })];
    /* How it reminds people, through the one writer its own reminder setting uses (D-180). */
    if (c.chasing) out.push(await this.itsReminders(c.checkInId, userId, c.label, c.chasing));
    if (c.confirm) {
      try {
        await this.grounds.confirmLead(c.checkInId, userId);
        out.push({ kind: 'confirmed', groundId: c.checkInId, label: c.label, ...(c.nobodyInItYet ? { nobodyInItYet: true } : { whatsAppWaits: await this.anyWhatsAppInvitationWaits(organizationId, c.checkInId) }) });
      } catch (err: any) {
        out.push({ kind: 'not changed', label: c.label, why: why(err) });
      }
    }
    if (c.resume) {
      try {
        await this.grounds.resumeGround(c.checkInId, userId, 'Started again by asking Groundwork');
        out.push({ kind: 'started again', groundId: c.checkInId, label: c.label });
      } catch (err: any) {
        out.push({ kind: 'not changed', label: c.label, why: why(err) });
      }
    }
    if (c.brief || c.cadence || c.day || c.opensAt || c.name || c.workingDays || c.startsOn) {
      try {
        await this.grounds.updateTimeline(c.checkInId, userId, { ...(c.brief ? { brief: c.brief } : {}), ...(c.cadence ? { cadence: c.cadence } : {}), ...(c.day ? { cadenceAnchorDay: c.day.to } : {}), ...(c.opensAt ? { opensAt: c.opensAt.to } : {}), ...(c.name ? { label: c.name } : {}), ...(c.workingDays ? { workingDays: c.workingDays.days } : {}), ...(c.startsOn ? { startsAt: c.startsOn } : {}) });
        if (c.day || c.opensAt) await this.theLeadIsToldOfAnAdminsChange(organizationId, userId, c).catch((err: any) => this.logger.warn(`The lead of ${c.checkInId} could not be told of a change: ${err?.message}`));
        out.push({ kind: 'changed', groundId: c.checkInId, label: c.label, brief: !!c.brief, cadence: c.cadence ?? null, ...(c.day ? { day: c.day } : {}), ...(c.opensAt ? { opensAt: c.opensAt } : {}), ...(c.name ? { renamed: c.name } : {}), ...(c.workingDays ? { workingDays: c.workingDays } : {}), ...(c.startsOn ? { startsOn: c.startsOn } : {}),
          /* When it next asks, by the one rule Ask's record reads (whenTheTeamsNextCheckInOpens), once the schedule is written (the 21 December demo run, F2.9). */
          nextOpens: await this.whenItNextOpens(organizationId, c) });
      } catch (err: any) {
        out.push({ kind: 'not changed', label: c.label, why: why(err) });
      }
    }
    if (c.add?.length) out.push({ kind: 'added', groundId: c.checkInId, label: c.label, ...(await this.inviteToIt(organizationId, userId, c.checkInId, c.add)) });
    /* Taken off through the one writer for it, and invitations sent again through the invitation's own sender, the one the check-in's button uses. */
    for (const p of c.remove ?? []) {
      try {
        const off = await this.grounds.takeSomebodyOff({ groundId: c.checkInId, organizationId, userId, role, participantId: p.participantId });
        out.push({ kind: 'written', wrote: off.participantId, says: `I have taken ${off.name} off "${c.label}". They will not be asked anything more in it, and what they said before stays on the record.` });
      } catch (err: any) {
        out.push({ kind: 'not changed', label: c.label, why: why(err) });
      }
    }
    /* Questions left out through the one writer the page's Leave it out button uses, said from what it wrote. */
    if (c.leaveOut?.length) {
      try {
        let wrote: string | null = null;
        for (const q of c.leaveOut) wrote = (await this.grounds.declineQuestionForPerson(c.checkInId, userId, q.itemId))?.id ?? wrote;
        out.push({ kind: 'written', wrote, says: theQuestionsLeftOut(c, true) });
      } catch (err: any) {
        out.push({ kind: 'not changed', label: c.label, why: why(err) });
      }
    }
    for (const p of c.sendAgain ?? []) {
      try {
        const sent = await this.grounds.resendParticipantInvite(c.checkInId, p.participantId, organizationId, userId, role);
        const how = sent.sent && sent.onWhatsApp ? 'by email and on WhatsApp' : sent.sent ? 'by email' : sent.onWhatsApp ? 'on WhatsApp' : null;
        out.push(how
          ? { kind: 'written', wrote: p.participantId, says: `I have sent ${p.name} the invitation to "${c.label}"${p.before === false ? '' : ' again'}, ${how}.` }
          : { kind: 'not changed', label: c.label, why: `The invitation to ${p.name} already went today, so it was not sent a second time.` });
      } catch (err: any) {
        out.push({ kind: 'not changed', label: c.label, why: why(err) });
      }
    }
    if (c.handTo) {
      try {
        const { from, reportsTo, ...to } = c.handTo;
        const handed = await this.grounds.handTheCheckInTo({ groundId: c.checkInId, organizationId, userId, to });
        out.push({ kind: 'handed over', groundId: handed.groundId, label: handed.label, to: handed.to, toUserId: handed.toUserId, from, reportsTo });
      } catch (err: any) {
        out.push({ kind: 'not changed', label: c.label, why: why(err) });
      }
    }
    return out;
  }

  /** Her own WhatsApp number, through the one writer for a lead's number, on her own place in a check-in she runs (the first one written). */
  private async keepHerOwnNumber(organizationId: string, userId: string, role: string, phone: string, writes: AWrite[]): Promise<ASetUpWrite> {
    const groundIds = writes.flatMap((w) => ('groundId' in w && w.kind !== 'handed over' ? [w.groundId] : []));
    const hers: any = await Promise.resolve(this.prisma.groundParticipant.findFirst({
      where: { userId, leftAt: null, ground: { organizationId, initiatorId: userId, ...(groundIds.length ? { id: { in: groundIds } } : {}) } },
      select: { id: true, groundId: true },
    } as any)).catch(() => null);
    if (!hers) return { kind: 'your number', kept: false, why: 'You run no check-in to keep it on yet. You can add it in Settings, under You.' };
    try {
      await this.grounds.addTheirWhatsAppNumber({ groundId: hers.groundId, participantId: hers.id, organizationId, userId, role, phone });
      return { kind: 'your number', kept: true };
    } catch (err: any) {
      return { kind: 'your number', kept: false, why: whatAPersonMayReadOf(err, 'Something went wrong on our side.') };
    }
  }

  /**
   * WHO THE DOCUMENT IS FOR.
   *
   * The file is already in and already private. This only ever OPENS it, and only on an answer clear
   * enough to act on — anything ambiguous asks again rather than guessing, because guessing in the
   * permissive direction publishes somebody's document to their team and there is no undo for that.
   *
   * The proposal stays parked while the answer is unclear, so somebody can say it properly rather
   * than starting again.
   */
  private async resolveParkedDocument(organizationId: string, who: string, parked: any, message: string): Promise<Reply> {
    const payload = parked.payload as { documentId: string; groundId: string; fileName: string; elsewhere?: boolean };
    const meant = whoTheyMeant(message);

    if (meant === null) return rules('add_a_document', text(askAgain()));

    await this.prisma.assistantProposal.update({
      where: { id: parked.id },
      data: { state: 'ACCEPTED', resolvedAt: new Date() },
    });

    /* OWN is where it already is. Saying so is not a write — and a write that changes nothing is
       still a write somebody has to be able to account for. */
    /* Said set only from the row the write hands back (what-was-done.ts). */
    let write: AWrite = { kind: 'written', wrote: payload.documentId, says: whoCanReadIt(payload.fileName, meant) };
    if (meant !== 'OWN') {
      /* Two tables, one question. A document that lives elsewhere is recorded in
         its own table precisely so nothing that assembles document TEXT can reach
         it — which means this has to know which of the two it is holding. */
      const table: any = payload.elsewhere ? this.prisma.documentElsewhere : this.prisma.groundDocument;
      write = await Promise.resolve(table.update({ where: { id: payload.documentId }, data: { visibility: meant } }))
        .then((row: any): AWrite => ({ kind: 'written', wrote: row?.id ?? payload.documentId, says: whoCanReadIt(payload.fileName, meant) }))
        .catch((err) => notWritten(err, `I could not change who can read "${payload.fileName}". It is still private to you.`));
    }

    return rules('add_a_document', text(whatWasDone(write)));
  }


  /**
   * SENDING IT, OR NOT.
   *
   * RE-READ AT EXECUTION, like every other confirmed act here: between the offer and the yes their
   * address may have changed or been removed, and a parked action carries the address it was offered
   * under. Mail to a stale address is the one mistake that cannot be taken back.
   */
  private async resolveParkedDelivery(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    await this.prisma.assistantProposal.update({
      where: { id: parked.id },
      data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() },
    });

    if (decision === 'decline') return rules('send_me_that', text('I have left it here. Nothing was sent to your email.'));

    const me = await this.prisma.person.findFirst({
      where: { organizationId, externalId: who, active: true },
      select: { displayName: true, email: true },
    });
    if (!me?.email) {
      return rules('send_me_that', text('I could not send it: there is no longer an email address for you in your organisation records.'));
    }

    const latest = parked.payload as { body: string; about: string; lane: string };
    const mail = theMail(latest);

    let became: 'sent' | 'held' | 'suppressed';
    try {
      became = (await this.email.sendMeThat(me.email, mail, organizationId)) ?? 'sent';
    } catch (error) {
      /* Said plainly rather than swallowed. Somebody who asked for an email and got a cheerful
         "sent" that never arrived stops trusting everything else this says. */
      this.logger.warn(`Could not send to ${who}: ${(error as Error).message}`);
      return rules('send_me_that', text('I could not send it just now, so treat it as not sent. It is still here.'));
    }
    /* What is said is what became of the mail, from the mail's own state: "I have sent it" was said of a mail held until seven (Ask #18). */
    return rules('send_me_that', text(whatBecameOfIt(became, me.email)));
  }
  private async resolveParkedScenario(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const payload = parked.payload as { candidateId: string; scenario: string };

    await this.prisma.assistantProposal.update({
      where: { id: parked.id },
      data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() },
    });

    try {
      /*
       * `decide` re-checks that this suggestion was put to this person and is still open. It throws
       * on an expired or already-answered one, and that is caught rather than allowed out: the
       * person did nothing wrong by answering a question the product asked them, and a 404 in a
       * chat window is the product blaming them for its own timing.
       */
      const decided = fromRow(await this.scenarios.decide(organizationId, payload.candidateId, who, decision === 'accept'));

      if (decision !== 'accept') {
        return rules('what_should_we_talk_about', text(declinedLine(COOLING_DAYS)));
      }

      /* The words say what happened; the block says where setting it up lives. Kept apart so the
         panel can route it into the customer's own application instead of sending somebody out of
         their own system - see `acceptedNextStep`. */
      return rules(
        'what_should_we_talk_about',
        text(acceptedLine(decided)),
        { type: 'next_step', ...acceptedNextStep(decided) },
      );
    } catch {
      return rules('what_should_we_talk_about', text('That suggestion is no longer open, so there was nothing for me to record. Ask me what is waiting on you and I will tell you what still stands.'));
    }
  }



  /**
   * A YES OR AN "OK" WITH NOTHING WAITING, MET AS A COLLEAGUE WOULD, AFTER WHAT WAS LAST SAID (channels month, run 4). Juma's "Ok." after "I have
   * passed this to Amani" got "Good. Then nothing needs changing.", an answer to a question nobody asked. The model reads the last thing said to
   * them and answers in a few words; the old sentence stays only for when the model gives nothing.
   */
  /*
   * A YES TO A CHECK-IN THAT WAITS FOR THEM TO START IT IS HEARD BY THE SET-UP, WHICH STARTS IT (D-244M, day 02 retest 4). Kwabena replied
   * "Had a look. Fine by me, start it. K" to the mail asking him to lead D2U Client billing; it was met as an agreement with nothing waiting,
   * and the model wrote "Great, it is already in place for the next check-in." while it stayed waiting for him. The set-up reads the check-ins
   * he runs, the one waiting for him among them, says the start back, and on his yes starts it through confirmLead, as on WhatsApp.
   */
  private async anAgreementAnswered(organizationId: string, personId: string, who: string | null, userId: string | null, message: string): Promise<Reply> {
    const aCheckInWaitsForThem = who && userId ? (await this.whatSheRuns(organizationId, who).catch(() => null))?.live.some((c) => c.waitsForHer) ?? false : false;
    if (aCheckInWaitsForThem) return this.offerToOpenOne(organizationId, personId, who!, message);
    /* The direction waiting for their agreement is what their agreement is to (D-07-R11-02): Riaan was thanked and nothing was kept. */
    if (who && userId && (await this.theDirectionWaitingFor(organizationId, userId)).length) return this.agreeingToTheDirection(organizationId, who, userId, message);
    const met = await this.anAgreementMet(organizationId, who, message, userId);
    /* A yes to an offer to ask, remind or follow up with somebody is that instruction, on the one road for work asked for, which shows the words before
       anything goes: Groundwork offered to follow up with Patience on the ministry's answer, and "Yes" got "Got it." with nobody written to. */
    if ('asks' in met && met.toBeDone && userId) {
      const changed = await this.executive?.whatItChanges({ organizationId, userId, message: met.asks });
      if (changed?.said) return rules('a_message_carried', text(changed.said));
      /* Anything else it offered to do is done as if they had asked for it in full, by the road that does it: "Yes" to moving the start of fieldwork
         was answered from the record alone, which said it could not move a day (31 December 2026). */
      const reading = await this.readTheMessage(organizationId, personId, { message: met.asks, channel: theChannel(), open: [] });
      if (reading.is !== 'question' && reading.means?.kind !== 'agreement') return withTheReadingOf(met.asks, reading, () => this.respondInner(organizationId, personId, met.asks, undefined, false, new Date()));
    }
    /* A yes to what the last answer offered to go through is that question, asked on Ask's one road (the 21 December demo run, F5.E5). */
    if ('asks' in met && userId) return this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, met.asks);
    return rules('an_agreement', text('said' in met ? met.said : NOTHING_NEEDS_CHANGING));
  }

  /*
   * A YES TO AN OFFER IS READ AGAINST THE OFFER (the 21 December demo run, F5.E5). Hajiya Fatima's answer on her number 2 ended "Would you
   * like me to go through the sugar refinery spare parts application next?", she replied "Yes, please.", and read "Understood, thank you.":
   * the model was told nothing waited for her answer and to offer nothing, so the offer it had just made was dropped. It now reads her reply
   * beside what it last said, and where that took up an offer to tell, show or go through something, it says the question she now asks,
   * which is answered from the record like any other.
   */
  private async anAgreementMet(organizationId: string, who: string | null, message: string, userId: string | null = null): Promise<{ said: string } | { asks: string; toBeDone: boolean }> {
    const last: any = who ? (await Promise.resolve().then(() => ownAskTurns(this.prisma as any, organizationId, who, { select: { content: true }, take: 1, role: 'assistant' })).catch(() => []))?.[0] ?? null : null;
    /*
     * NOTHING SAID TO THEM HERE YET (the 19 December demo run, F4.D2): Comfort, just invited, answered "YES" and read "Good. Then nothing needs
     * changing.", an answer to a question nobody asked. Her yes is met like her first hello, from where she stands.
     */
    if (!last?.content) {
      return { said: await saidWithNoCheckInRunning(this.engine, {
        happened: 'They wrote a short yes or okay, most likely to the welcome they were sent when they were invited. Nothing is waiting for an answer from them.',
        whereTheyStand: await whereTheyStandWithNothingRunning(this.prisma, organizationId, userId),
        theirWords: message,
        fallback: NOTHING_WAITS_FOR_YOU,
      }) };
    }
    const out: any = await Promise.resolve((this.engine as any).extract?.(
      `You are Groundwork, a work assistant, replying on ${askedOnWhatsApp() ? 'WhatsApp' : 'email or in the app'}. Somebody answered your last message with a short agreement or acknowledgement. Read it beside what you last said. When what you last said offered to tell, show or go through something for them, and their reply takes up that offer, write in asks what they now ask for, as one question in plain words with the names it needs ("Go through the sugar refinery spare parts application with me."), and leave reply empty. When it offered to ask, remind, tell or follow up with somebody, to arrange something, or to change something, such as moving a day, and they take that up, write it in asks as their instruction, with every name and matter it covers ("Ask Musa whether the ministry has confirmed, and whether the car is booked."), and set to_be_done. Otherwise reply as a capable colleague would, in a few plain words, in the language they wrote in, following on from what you last said. Ask nothing, offer nothing new, and promise nothing: nothing has been done on this reply, so never say that something happened or that you will do something.`,
      [{ role: 'user', content: `What you last said to them:\n${String(last.content).slice(-1500)}\n\nWhat they replied:\n${message}` }],
      { name: 'reply', description: 'Your reply, or what they now ask for when they took up what you offered.', input_schema: { type: 'object', properties: { reply: { type: 'string' }, asks: { type: 'string', description: 'Only when their reply takes up an offer you made: what they now ask for, in one sentence. Otherwise empty.' }, to_be_done: { type: 'boolean', description: 'True only when what you offered was to ask, remind, tell or follow up with somebody, to arrange something, or to change something.' } } } },
      { anAnswer: true },
    )).catch(() => null);
    const asks = String(out?.asks ?? '').trim();
    return asks ? { asks, toBeDone: out?.to_be_done === true } : { said: String(out?.reply ?? '').trim() || NOTHING_NEEDS_CHANGING };
  }

  /**
   * QUESTIONS LEFT WITHOUT A REPLY, ANSWERED (channels month, run 8), by the job that answers words left without a reply in check-ins
   * (GroundsCron.answerTheTurnsLeftWithoutAReply), in its window. Every question Ask kept because of our failure is a reply owed, whatever
   * they asked since (fix round 25, F: Amani asked again and hers was never answered, D-10-R25-01). It is taken off and comes in again through
   * the door it came by, as if they had just asked it: on WhatsApp and by email the door answers it the way it always does; in the app the
   * answer is kept, and the app shows it. A second failure keeps it again.
   */
  async answerTheAskTurnsLeftWithoutAReply(leftFor: Date, tooLongAgo: Date): Promise<{ answered: string[]; stillWaiting: string[] }> {
    const answered: string[] = [];
    const stillWaiting: string[] = [];
    const kept = await keptQuestionsWaiting(this.prisma, A_QUESTION_LEFT_WITHOUT_A_REPLY(''), leftFor, tooLongAgo);
    for (const k of kept) {
      const t: any = await oneOwnAskTurn(this.prisma, k.organizationId, k.personExternalId, k.id, { id: true, organizationId: true, personExternalId: true, content: true, lane: true, createdAt: true });
      if (!t) continue;
      const person: any = await this.prisma.person.findFirst({ where: { organizationId: t.organizationId, externalId: t.personExternalId }, select: { id: true, phone: true, email: true } });
      if (!person) continue;
      const door = String(t.lane).slice(A_QUESTION_LEFT_WITHOUT_A_REPLY('').length);
      await this.prisma.assistantTurn.delete({ where: { id: t.id } });
      try {
        if (door === 'whatsapp' && person.phone) {
          const { WhatsAppForAnOrganisationService } = await import('../public-api/whatsapp-for-an-organisation.service');
          const whatsapp = this.moduleRef?.get(WhatsAppForAnOrganisationService, { strict: false });
          if (!whatsapp) throw new Error('the WhatsApp door is not here');
          await whatsapp.handle(t.organizationId, { entry: [{ changes: [{ value: { messages: [{ from: String(person.phone).replace(/\D/g, ''), type: 'text', text: { body: t.content } }] } }] }] }, 'ours');
        } else if (door === 'email' && person.email && this.events) {
          const org = await this.prisma.organization.findUnique({ where: { id: t.organizationId }, select: { slug: true } });
          this.events.emit(GroundworkEvents.MAIL_FOR_AN_ASSISTANT, { event: { type: 'email.received', created_at: new Date().toISOString(), data: { from: person.email, to: [theAssistantsAddress({ slug: org?.slug ?? '' })], subject: '', text: t.content } } });
        } else {
          /* Kept and answered where she asked it, never moved below what came after (recording 14, F2.8: Fatima's snapshot question left the
             screen while the report she asked for before it was written, and came back under it). */
          await this.respond(t.organizationId, person.id, t.content, undefined, false, undefined, t.createdAt ? new Date(t.createdAt) : undefined);
        }
        answered.push(t.id);
      } catch (err: any) {
        stillWaiting.push(t.id);
        this.logger.warn(`A question to Ask left without a reply could not be answered at this sweep, and is tried at the next. ${err?.message ?? err}`);
      }
    }
    return { answered, stillWaiting };
  }

  /** The running history, scoped to one person and never anybody else's turns. */
  /**
   * WHAT ANOTHER DOOR SAID TO THEM, KEPT WITH WHAT ASK SAID (D-300A, day 01 retest 12). Mercy's commission message to Wanjiru was said back and
   * sent by the WhatsApp door's own road, which kept no turn, so her next "Thanks. Did she get it?" was read beside her spending request two
   * messages before and answered with her list of requests. What they wrote and what they read is kept as Ask keeps its own, so the next
   * message is read with it.
   */
  async keepWhatAnotherDoorSaid(organizationId: string, personId: string, message: string, said: string, lane: string): Promise<void> {
    const me: any = await Promise.resolve(this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } })).catch(() => null);
    if (me?.externalId && !isAGuestsKey(me.externalId)) await this.remember(organizationId, me.externalId, message, rules(lane, text(said))).catch(() => undefined);
  }

  /* `inPlace`: a kept question's answer is kept right under it, where she asked it, not after what was said since. */
  private async remember(organizationId: string, who: string, message: string, reply: Reply, askedAt: Date = new Date(), inPlace = false) {
    /* Not answered because of our failure: only their question is kept, marked with the door it came by, for the sweep to answer. The sweep
       is asked to run as soon as the question is old enough for it, as every other door that keeps words the model was late on asks: run on
       the scheduler's minute alone, a copy whose scheduler is held never answered Rashid's question at all (retest 26, D-10-R25-01). */
    if (reply.notReached) {
      await this.prisma.assistantTurn.create({ data: { organizationId, personExternalId: who, role: 'person', content: message, lane: reply.lane, createdAt: askedAt } });
      this.events?.emit?.(AN_ANSWER_IS_LATE, { organizationId });
      return;
    }
    await this.prisma.assistantTurn.createMany({
      data: [
        { organizationId, personExternalId: who, role: 'person', content: message, createdAt: askedAt },
        {
          /* A reply said again when it is ready is kept under the id it gave, so what is said then answers it (reports on request). */
          ...(reply.comesLater ? { id: reply.comesLater } : {}),
          organizationId, personExternalId: who, role: 'assistant',
          content: whatWasSaid(reply), lane: reply.lane, composedBy: reply.composedBy, createdAt: new Date(inPlace ? askedAt.getTime() + 1 : Math.max(Date.now(), askedAt.getTime() + 1)),
        },
      ],
    });
    /* A report that finished while Ask's question waited for them is said now, under their answer (recording 21, F2.9). */
    await this.reportsOnRequest?.sayWhatWaitedForTheirAnswer(organizationId, who).catch(() => undefined);
  }

  /**
   * WHAT THEY SAID THEY WOULD DO, AND WHICH OF IT IS LATE.
   *
   * Late is only ever said about a commitment that carried a real date. One with words and no date
   * is listed as what it is - something they said - and never as something they have missed.
   */
  /**
   * THE DRAFT'S NEXT QUESTION IS ANSWERED HERE.
   *
   * Only when a draft of theirs is still asking, before any lane, and only what the model reads as its answer or a stop. The draft's own
   * refusal ("that is not a measure") is returned as the reply, so the screen and the chat say the
   * same thing about the same answer. When the last piece lands, the offer to set it follows.
   */
  private async continueTheDraft(organizationId: string, who: string, message: string, placedOnALane: () => Promise<boolean> = async () => false): Promise<Reply | null> {
    /* A draft that cannot be read is no draft: this must never be the reason a plain message gets no answer. */
    const open = await (async () => this.prisma.objectiveDraft?.findFirst?.({
      where: { organizationId, initiatorExternalId: who, state: { in: ['DRAFTING', 'CONTESTED'] } },
      orderBy: { updatedAt: 'desc' },
    }) ?? null)().catch(() => null);
    if (!open) return null;
    /* A draft waits only in the conversation that asked its question: when its question is not the last thing said to them, the message is not its answer (D-173: a goal draft left weeks earlier took Wanjiru's target for her Friday finance check-in). */
    const last = ((await Promise.resolve().then(() => ownAskTurns(this.prisma as any, organizationId, who, { select: { lane: true }, take: 1, role: 'assistant' })).catch(() => [])) ?? [])[0] as any;
    if (last?.lane !== 'set_an_objective') return null;
    const next = whatToAskForNext(open);
    if (!next) return null;
    /* Only an answer is taken as the answer: anything else is answered as itself, and a person can always leave the draft. */
    /* With no reading from the model, a message the rules place on a lane is that lane's, as it was before the draft was asked first. */
    /* The question as it was asked, with the draft it is about: "What will you count?" on its own read "Go ahead and start it", a reply about
       another check-in, as its answer (D-346M). */
    const step = await whatTheyDoWithTheStep(this.engine as any, this.prompts as any, { message, waiting: `About the draft goal called "${open.workingTitle}". ${next.asks}` }, (await placedOnALane()) ? 'something_else' : 'answers');
    if (step === 'something_else') return null;
    if (step === 'stops') {
      await Promise.resolve().then(() => this.prisma.objectiveDraft.update({ where: { id: open.id }, data: { state: 'ABANDONED' } })).catch(() => undefined);
      return rules('set_an_objective', text(`I have stopped the draft of "${open.workingTitle}". Nothing was set.`));
    }
    try {
      const r = await this.drafts.answer(organizationId, open.id, who, next.piece, message);
      if (r.askNext) return rules('set_an_objective', text(`I have noted that. ${r.askNext.asks}`));
      const fresh = await this.prisma.objectiveDraft.findUnique({ where: { id: open.id } });
      return this.offerToSeed(organizationId, who, fresh ?? open);
    } catch (err: any) {
      const why = err?.message ?? 'That did not read as an answer.';
      return rules('set_an_objective', text(`${why} ${next.asks}`));
    }
  }

  /**
   * SET IT, AFTER A PLAIN YES. The draft becomes an objective on the organisation's own board -
   * the same subjects the API lists - owned by the person who drafted it. Never on a maybe, and
   * never by the assistant deciding the draft is good enough: the drafting service's own readiness
   * rule is asked first, and its reason is the reply when it says no.
   */
  private async offerToSeed(organizationId: string, who: string, draft: { id: string; workingTitle: string }): Promise<Reply> {
    const status = await this.drafts.status(organizationId, draft.id, who);
    if (!status.ready) return rules('set_an_objective', text(`"${draft.workingTitle}" has your answers. It cannot be set yet: ${status.because}`));
    const proposal = await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'seed_objective',
        summary: `Set "${draft.workingTitle}" as an objective on your organisation's board, owned by you? Yes to set it, no to leave it as a draft.`,
        payload: { draftId: draft.id, title: draft.workingTitle } as any,
      },
    });
    return {
      lane: 'set_an_objective',
      composedBy: 'rules',
      blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }],
    };
  }

  private async resolveParkedSeed(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    await this.prisma.assistantProposal.update({
      where: { id: parked.id },
      data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() },
    });
    const payload = parked.payload as { draftId: string; title: string };
    if (decision === 'decline') return rules('set_an_objective', text(`I have left it as a draft. "${payload.title}" is still here when you want it.`));
    try {
      const r = await this.drafts.seed(organizationId, payload.draftId, `chat-${payload.draftId}`, 'groundwork-chat', who);
      return rules(
        'set_an_objective',
        text(`I have set it. "${payload.title}" is on your organisation's board as an objective you own (subject ${r.subjectExternalId}). Check-ins against it read your evidence from here on.`),
      );
    } catch (err: any) {
      return rules('set_an_objective', text(`I could not set it: ${err?.message ?? 'something refused it'}. The draft is still here.`));
    }
  }

  /*
   * --- ADDING CONTEXT TO A CHECK-IN (decision 50, step (b), piece 1) ---
   *
   * THE ONE CHAT, CALLING THE OLD CHAT'S OWN CODE. Nothing here re-implements what a check-in still
   * needs, how a document is read, how a target is matched to a person, or the confirm-before-saving
   * rule - `GroundsService.contextChat` and `GroundsService.applyContextProposal` do all of that,
   * unchanged, exactly as `POST :id/context-chat` and `.../confirm` still call them. This is why the
   * rules are the same BY CONSTRUCTION rather than by two copies agreeing: there is only one copy.
   *
   * See docs/context-chat-inventory.md for the full list of what those two methods already do and
   * keep doing here for free - reading documents, hiding bank details, matching names, recognising a
   * paste, hearing a change, requiring a yes before anything is written.
   */

  /**
   * WHO MAY ADD CONTEXT TO WHICH CHECK-IN, and which one this message is about.
   *
   * THE SAME PERMISSION RULE THE CONTEXT CHAT USES, not a copy of it: `runsIt` is the shared function
   * behind `contextChat`'s own guard (`ground.initiatorId !== requestingUserId && !isOrgAdmin`) - the
   * lead who started the check-in, or an admin of this organisation covering for them. A participant
   * or a guest never has a check-in in this list, so they fall straight through to the ordinary
   * unplaced reply below, never into the setup conversation (item 3 in the inventory).
   */
  private async addContext(
    organizationId: string,
    who: string | null,
    userId: string | null,
    groundId: string | undefined,
    message: string,
  ): Promise<Reply> {
    if (!who || !userId) {
      const { line, options } = whatICanDoWith(message);
      return rules('unplaced', text(line), picker(options));
    }

    const grounds = await this.prisma.ground.findMany({
      where: { organizationId, status: { notIn: A_GROUND_IS_OVER } },
      select: { id: true, label: true, status: true, createdAt: true, initiator: { select: { firstName: true } }, initiatorId: true, organizationId: true, scenario: true, createdByUserId: true, participants: { where: { leftAt: null }, select: { userId: true, email: true } } },
    });
    const viewer = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, organizationId: true, email: true } });
    /*
     * AND ONLY THE CHECK-INS THIS PERSON MAY SET UP (decisions 63 and 72): their own, or one whose lead
     * has left the organisation, for an admin of it. An admin is no longer offered the setup
     * conversation on a check-in its lead is still running; `contextChat` refuses it too.
     */
    const candidates = [] as typeof grounds;
    for (const g of grounds.filter((x) => runsIt(userId, viewer, x))) {
      if (g.initiatorId === userId || (await this.grounds.mayOpenSetupChatFor(g.id, userId, organizationId).catch(() => false))) candidates.push(g);
    }

    /*
     * NOBODY TO SET UP. Not the lead or an admin of anything here, so this is answered exactly as an
     * unplaced message would be - never the setup conversation, and never a reason given that would
     * tell a participant "you are not senior enough", which is not this product's business to say.
     */
    if (!candidates.length) {
      const { line, options } = whatICanDoWith(message);
      return rules('unplaced', text(line), picker(options));
    }

    let target = groundId ? candidates.find((g) => g.id === groundId) : undefined;
    if (!target && !groundId) {
      if (candidates.length === 1) {
        target = candidates[0];
      } else {
        /* NAMED, NOT GUESSED. Two check-ins mentioned by the same word would match both and neither
           is chosen - the same refusal-to-guess the document and paste readers keep (inventory item 21). */
        const named = message.toLowerCase();
        const byName = candidates.filter((g) => named.includes(g.label.toLowerCase()));
        if (byName.length === 1) target = byName[0];
      }
    }

    if (!target) {
      const proposal = await this.prisma.assistantProposal.create({
        data: {
          organizationId,
          personExternalId: who,
          kind: 'which_context_check_in',
          summary: `Which check-in do you mean? ${toldApart(candidates).map((g) => g.label).join(', ')}.`,
          payload: { candidates: toldApart(candidates).map((g) => ({ groundId: g.id, label: g.label })), said: message, purpose: 'setup' } as never,
        },
      });
      return {
        lane: 'add_context',
        composedBy: 'rules',
        blocks: [text(proposal.summary), picker(candidates.map((g) => ({ key: g.id, label: g.label })))],
      };
    }

    return this.setUpTurn(organizationId, who, userId, target.id, message);
  }

  /**
   * Somebody answered "which check-in", by name or by picking one. Never a yes or a no.
   *
   * `purpose` says which of the four setup doors asked the question in the first place - missing on
   * an older parked row (or in a test that predates this), which reads as `'setup'`, the only purpose
   * that existed before items 8, 9 and 17 were added, so nothing already parked breaks.
   */
  private async resolveParkedWhichCheckIn(organizationId: string, who: string, parked: any, message: string, personId = '', where?: { groundId?: string; userId?: string | null }): Promise<Reply> {
    const payload = parked.payload as {
      candidates: { groundId: string; label: string }[];
      said: string;
      purpose?: 'setup' | 'context_line' | 'lead_note' | 'questions_for_people' | 'more_time';
    };
    const said = message.trim();
    const byKey = payload.candidates.find((c) => c.groundId === said);
    const byName = payload.candidates.filter((c) => said.toLowerCase().includes(c.label.toLowerCase()));
    const found = byKey ?? (byName.length === 1 ? byName[0] : undefined);

    /*
     * NOT ONE OF THEM (Hafsah's own chat, 23 November 2026: "cancel" was taken as another try, and the question came back for ever). A no
     * stops it. Anything else is not an answer to which check-in, so the question is let go and the message is answered as itself.
     */
    if (!found) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: resolveConfirmation(said) === 'decline' ? 'DECLINED' : 'DROPPED', resolvedAt: new Date() } });
      if (resolveConfirmation(said) === 'decline') return rules('add_context', text('All right. I have not added anything.'));
      return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId);
    }

    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });

    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
    if (!person?.linkedUserId) {
      return rules('add_context', text('I could not open that check-in, because I can no longer see you in your organisation records.'));
    }

    switch (payload.purpose) {
      case 'context_line': {
        const parsed = parseContextLine(payload.said);
        if (!parsed) return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId);
        return this.proposeContextLine(organizationId, who, found.groundId, parsed);
      }
      case 'lead_note': {
        const parsed = parseLeadNote(payload.said);
        if (!parsed) return rules('add_context', text('Say the note after "private note:" and I will keep it, just for you.'));
        return this.proposeLeadNote(organizationId, who, found.groundId, parsed);
      }
      case 'questions_for_people':
        return this.questionsForPeopleByChat(organizationId, who, person.linkedUserId, found.groundId, payload.said);
      case 'more_time':
        return this.askForMoreTime(organizationId, who, person.linkedUserId, found.groundId, payload.said);
      case 'setup':
      default:
        return this.setUpTurn(organizationId, who, person.linkedUserId, found.groundId, payload.said);
    }
  }

  /**
   * ONE TURN OF THE SET-UP CONVERSATION IN ASK: WHAT KIND OF THING WAS SAID, AND WHICH DOOR IT GOES THROUGH
   * (B-083, B-084).
   *
   * The set-up conversation used to take every message as the answer to whichever question was open,
   * so a fact was offered back as what doing well looks like, "I want to add a document" became a
   * measure, and a sentence that was neither was dropped. Here the lead's words are first sent to the
   * door that fits them, and only an answer, a goal or a measure reaches the set-up conversation:
   *
   *   a document to add, or one just added   -> the document door (a file control, then what it holds)
   *   a line typed with its kind              -> the typed-in line door
   *   a private note                          -> the lead's note door (for the lead alone)
   *   a question for one person               -> the questions-for-people door (decision 34)
   *   a fact, a rule, a decision, a strategy, or something not settled -> a line everybody in the check-in reads
   *   anything else                           -> the set-up conversation, as before
   *
   * Every door says it back and writes only on a yes, through the writer the old chat and the Context
   * page already use, so the same words write the same rows. The kind is read by the model; which door
   * it goes through, and that the words kept are the lead's own, is code.
   */
  private async setUpTurn(
    organizationId: string,
    who: string,
    userId: string,
    groundId: string,
    message: string,
    priorHistory?: { role: 'user' | 'assistant'; content: string }[],
  ): Promise<Reply> {
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { id: true } });
    const document = asksToAddADocument(message);
    if (document && person) {
      /*
       * "FOR THE WHOLE ORGANISATION" IS WHERE IT GOES, EVEN WITH A CHECK-IN'S SETUP CONVERSATION OPEN (local test of staging,
       * 15 October). Hafsah, an admin who runs "Sales check-in", pressed Ask's "+" while its setup conversation was waiting;
       * she sent "I want to add a document for the whole organisation." and read "It will go on "Sales check-in"". An admin
       * who says so is offered the organisation's own document, exactly as with no conversation open.
       */
      if (document === 'wants' && SAYS_IT_IS_FOR_THE_WHOLE_ORGANISATION.test(message) && (await this.isAnAdminHere(organizationId, userId).catch(() => false))) {
        return this.offerADocumentForTheOrganisation(organizationId);
      }
      if (document === 'wants') return this.addADocument(organizationId, person.id, who, message, groundId, userId);
      return this.whatTheDocumentHolds(organizationId, person.id, who, userId, groundId, message);
    }
    const aLine = parseChangeContextLine(message) || parseContextLine(message) ? await this.addContextLineByChat(organizationId, who, userId, groundId, message) : null;
    if (aLine) return aLine;
    if (parseLeadNote(message) || /\bshare\s+(?:the|my|this)\s+note\b/i.test(message)) return this.addLeadNoteByChat(organizationId, who, userId, groundId, message);
    if (parseAskAPerson(message)) return this.questionsForPeopleByChat(organizationId, who, userId, groundId, message);
    /*
     * "I WANT TO DO MY OWN CHECK-IN", SAID IN THE SETUP CONVERSATION (pilots, 13 October 2026, problem 6). It was read as
     * an answer to the setup question and asked about the rhythm. It opens her own check-in on this one, through the
     * same door as Check in yourself, and says where it is.
     */
    if (A_WISH_TO_CHECK_IN_MYSELF.test(message)) {
      const opened = await openTheLeadsCheckIn(this.prisma, groundId, organizationId, userId).catch(() => null);
      if (opened) return rules('start_a_check_in', text(theChannel() === 'web' ? 'Your own check-in is open. Open it to answer.' : 'Your own check-in is open.'), { type: 'next_step', label: 'Open my check-in', href: `/checkin/${opened.checkInId}`, kind: 'open_a_check_in', id: opened.checkInId });
    }
    /* A question is answered, from the documents, to the asker alone; it is never offered as a line (pilots, problem 1). */
    if (isAQuestion(message) && !looksLikeADump(message)) return this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, groundId, message, priorHistory);
    if (looksLikeADump(message)) return this.runContextChat(organizationId, who, userId, groundId, message, priorHistory);

    /* What is open, so the model can tell an answer to it from something else, and so it is asked again afterwards. */
    const lastAsked = [...(priorHistory ?? [])].reverse().find((h) => h.role === 'assistant')?.content ?? null;
    const heard = await whatKindOfThingWasSaid(this.engine as any, message, lastAsked);
    const carried = priorHistory?.length ? { history: priorHistory, openQuestion: lastAsked } : undefined;
    if (heard.kind in LINE_KINDS) {
      return this.proposeContextLine(organizationId, who, groundId, { kind: LINE_KINDS[heard.kind as keyof typeof LINE_KINDS], text: (heard as any).text }, carried);
    }
    if (heard.kind === 'private_note') return this.proposeLeadNote(organizationId, who, groundId, { about: heard.about, text: heard.text }, carried);
    if (heard.kind === 'question_for_person') return this.proposeAQuestionForAPerson(organizationId, who, userId, groundId, aQuestionSaid(heard));
    return this.runContextChat(organizationId, who, userId, groundId, message, priorHistory);
  }

  /**
   * A DOCUMENT THE LEAD SAYS THEY HAVE JUST ADDED: WHAT WAS READ IN IT, SAID BACK, AND NOTHING KEPT ON ITS OWN.
   * The numbers, the whole-document read and the plain description are the old chat's own. When the file
   * has no numbers and is not a plan, the lead is still told what it was read as, and that it stays
   * private to them until they share it. A file still being read, or none at all, is said honestly.
   */
  private async whatTheDocumentHolds(organizationId: string, personId: string, who: string, userId: string, groundId: string, message: string): Promise<Reply> {
    if (/https?:\/\/\S+/i.test(message) && message.length < 600) return rules('add_a_document', whyNot(A_LINK_IS_NOT_READ));
    const whole = await this.aDocumentToReadWhole(organizationId, personId, userId, groundId);
    if (whole) return this.runContextChat(organizationId, who, userId, whole.groundId, whole.text, undefined, whole.documentId);
    const waiting = await this.waitingDocumentFor(organizationId, personId, groundId);
    if (waiting) return this.proposeDocumentNumbers(organizationId, who, waiting);
    const mine = await this.prisma.groundParticipant.findFirst({ where: { groundId, userId }, select: { id: true } });
    const latest = mine
      ? await this.prisma.groundDocument.findFirst({ where: { groundId, participantId: mine.id }, orderBy: { createdAt: 'desc' }, select: { fileName: true, content: true, holds: true, visibility: true, createdAt: true } })
      : null;
    if (!latest) {
      return this.addADocument(organizationId, personId, who, 'add a document', groundId, userId);
    }
    /* By its readable name, never its stored file name (a-documents-name; Halden round 3, group 8, R20, R93). */
    const itsName = aDocumentsName({ fileName: latest.fileName, ...((latest.holds ?? {}) as any), sentBy: ((latest.holds ?? {}) as any).sentBy ?? { participantId: mine!.id }, sentOn: ((latest.holds ?? {}) as any).sentOn ?? latest.createdAt }, { participantId: mine!.id });
    if (!(latest.content ?? '').trim() && !latest.holds) {
      return rules('add_a_document', text(`I am still reading ${itsName}. Tell me again that you have added it in a moment, and I will say what I found.`));
    }
    const what = String(((latest.holds ?? {}) as any).whatItIs ?? '').trim().replace(/[.]+$/, '');
    const who2 = latest.visibility === 'OPEN' ? 'Everybody in this check-in can read it.' : 'Only you can read it until you share it.';
    return rules('add_a_document', text(
      `I have read ${itsName}.${what ? ` It looks like ${/^(a|an|the)\b/i.test(what) ? what : `${what}`}.` : ''} `
      + `It does not hold a number for anybody, so there is nothing in it for me to record as a target. ${who2} `
      + 'If there is a fact, a rule or a decision in it that you want everybody to know, tell me in a sentence and I will say it back to you first.',
    ));
  }

  /**
   * THE ACTUAL CALL, TO THE SAME SERVICE METHOD THE OLD ROUTE CALLS.
   *
   * `history` carries only this one message: Ask Groundwork does not keep the setup conversation's
   * own turns (see `respond`, and inventory item 2), so each turn is sent as though it opened the
   * conversation, the same way the old chat's first message would. `contextChat` computes what is
   * missing from the ground's own record, not from the history, so this loses nothing there; what a
   * longer history would add is pronoun resolution across several turns in one sitting, which is why
   * a proposal still waiting for a yes carries its own `said`/`history` forward in its payload rather
   * than depending on Ask Groundwork's turn log.
   */
  /**
   * `priorHistory` is what item 2 adds: the turns this setup conversation has already had, for THIS
   * check-in and THIS lead, so a bare answer with nothing else in it ("twelve weeks") has something
   * to land on instead of being read as a fresh, contextless message. Omitted, this behaves exactly
   * as it always has - a single-message history, as though the conversation just opened.
   */
  private async runContextChat(
    organizationId: string,
    who: string,
    userId: string,
    groundId: string,
    said: string,
    priorHistory?: { role: 'user' | 'assistant'; content: string }[],
    /** The document these words are, when a document is being read as a paste. A yes marks it taken. */
    documentId?: string,
  ): Promise<Reply> {
    /*
     * AN EMPTY OPENER IS AN EMPTY HISTORY, NOT AN EMPTY TURN.
     *
     * Decision 65's opener sends `said: ''` to mean "start" - the same thing the old route's client
     * sends as `history: []` on the very first call. This used to build `[{ role: 'user', content: '' }]`
     * and hand THAT to `GroundsService.contextChat`, which maps it straight into a message sent to the
     * model - Gemini refuses an empty user turn with a 400, surfaced to the person as a 503. The old
     * route never does this: `dto.history ?? []` is empty, and `contextChat` itself substitutes
     * `{ role: 'user', content: 'Start.' }` only when `history.length` is zero. So an empty `said` with
     * nothing carried forward must produce the same empty array, never a turn with nothing in it - and
     * the same is true mid-conversation, in case a blank message ever reaches this with prior turns.
     */
    const history: { role: 'user' | 'assistant'; content: string }[] = said.trim()
      ? (priorHistory ? [...priorHistory, { role: 'user', content: said }] : [{ role: 'user', content: said }])
      : (priorHistory ?? []);
    const result = await this.grounds.contextChat(groundId, userId, history, { yesOrNo: true });

    if (result.proposal) {
      const proposal = await this.prisma.assistantProposal.create({
        data: {
          organizationId,
          personExternalId: who,
          kind: 'context',
          summary: result.proposal.say,
          /*
           * THE SAY-BACK IS PART OF THE HISTORY THE YES IS GIVEN, as it is on the old route, where the
           * client holds the conversation. A yes to a paste's list writes what participants are told only
           * when that sentence was in the list the lead read, and it can only tell from the list itself.
           */
          payload: {
            groundId, said, history: [...history, { role: 'assistant' as const, content: result.proposal.say }], openQuestion: (result as any).openQuestion ?? null,
            ...(documentId ? { documentId } : {}),
            /* What the yes is for when it is not a change to this check-in: a sentence to keep for the organisation, or leave (week 20). */
            ...((result.proposal as any).offerId ? { offerId: (result.proposal as any).offerId } : {}),
            /* A company rule said while a setup question was waiting: offered straight after this yes or no (decision 75, item 29). */
            ...((result.proposal as any).thenOffer ? { thenOffer: (result.proposal as any).thenOffer } : {}),
            ...(result.proposal.gap === 'leave_request' ? { leave: true } : {}),
          } as never,
        },
      });
      /*
       * NEVER AN EMPTY BUBBLE (found live, 1 October 2026, item 6). Where the lead answers with a yes
       * or a no the setup conversation says nothing beside the say-back, so `reply` is empty, and the
       * panel drew that empty text block as an empty bubble above the question. The say-back is then
       * the text as well, which the panel shows once, and it is also what is kept as the turn.
       */
      return {
        lane: 'add_context',
        composedBy: 'rules',
        blocks: [text(result.reply?.trim() ? result.reply : proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }],
      };
    }

    /*
     * ITEM 2: STILL GATHERING, NOTHING CONCRETE YET. `contextChat` is stateless - the ground's own
     * gaps decide what it asks next time, not this history - but PRONOUN RESOLUTION AND A BARE
     * ANSWER both need the turns said so far, which the old, client-held conversation always had and
     * a single Ask Groundwork message never does on its own. Parked as its own kind, `context_turn`,
     * rather than folded into the `context` kind above: a `context` proposal is a concrete value
     * waiting for a yes/no, and this is not one - the next message, whatever it is, is read as an
     * answer to keep gathering with, not as a decision.
     *
     * THIS USED TO READ `!result.done`, AND `done` IS `gaps.length === 0` - A FACT ABOUT THE GROUND'S
     * OWN STRUCTURAL SETUP, NOT ABOUT WHETHER THIS CONVERSATION IS FINISHED. Driven live: a lead told
     * a fully set-up check-in "Ben is struggling and honestly he is difficult to work with", was asked
     * what they had seen, answered on the next message - and that second message reached `contextChat`
     * with NO history at all, because `gaps.length === 0` on this ground made `done` true on the first
     * turn, so nothing had parked to carry the conversation forward. The coaching conversation in rule
     * 2 of `contextChatPrompt`, and an expectation of a named person, both carry on turn to turn
     * whether or not the ground still has a structural gap open - so what decides whether to keep
     * gathering is whether anything CONCRETE came back to confirm, not whether the ground's own setup
     * gaps happen to be empty.
     */
    if (!result.proposal) {
      const withReply = [...history, { role: 'assistant' as const, content: result.reply }];
      await this.prisma.assistantProposal.create({
        data: {
          organizationId,
          personExternalId: who,
          kind: 'context_turn',
          summary: result.reply,
          payload: { groundId, history: withReply } as never,
        },
      });
    }

    return rules('add_context', text(result.reply));
  }

  /**
   * THE NEXT TURN OF AN OPEN SETUP CONVERSATION (item 2). Not a yes/no: whatever the lead just said
   * is read as the answer to the gap `contextChat` just asked about, carrying the turns so far
   * forward. Re-verified the same way every other continuation here is - still linked to a user.
   */
  private async resolveParkedContextTurn(organizationId: string, who: string, parked: any, message: string): Promise<Reply> {
    const payload = parked.payload as { groundId: string; history: { role: 'user' | 'assistant'; content: string }[] };
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
    if (!person?.linkedUserId) {
      return rules('add_context', text('I could not continue that, because I can no longer see you in your organisation records.'));
    }
    if (parseAskAPerson(message)) return this.questionsForPeopleByChat(organizationId, who, person.linkedUserId, payload.groundId, message);
    return this.setUpTurn(organizationId, who, person.linkedUserId, payload.groundId, message, payload.history);
  }

  /**
   * THE YES OR THE NO, RUN THROUGH `applyContextProposal` - EXACTLY THE ROUTE THE OLD CONFIRM ENDPOINT
   * CALLS. `said` is the lead's own words that produced the proposal, not the word "yes": the value is
   * re-derived from what they typed, the same guarantee the old confirm route keeps (item 5).
   *
   * DECISION 63, 30 September 2026: `applyContextProposal` is the lead's, or - only once the lead has
   * left the organisation - an admin's, in their place; `mayConfirmSetupOn` decides which, in one
   * place, so this door and the old confirm route can never disagree. Before this it was the lead's
   * alone with no way through at all, the asymmetry inventory items 5 and 14 both flagged: an admin
   * covering for an absent lead could have the whole conversation and still be refused here, honestly
   * (not silently), by the catch below. That still happens - while the lead is still in the
   * organisation, this is unchanged.
   */
  private async resolveParkedContext(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      /*
       * A NO DOES NOT END THE CONVERSATION (request 92, point 10). Nothing was written, so whatever
       * was still open is still open: it is asked again, in the product's own words, and the next
       * message is read as its answer. The say-back that was just declined is not kept in what the
       * conversation carries forward, because nobody agreed to it.
       */
      const declined = parked.payload as { groundId?: string; history?: { role: 'user' | 'assistant'; content: string }[]; openQuestion?: string | null; offerId?: string; leave?: boolean; thenOffer?: { say: string; offerId: string } };
      /* A no to keeping something for the organisation deletes the offer: it is kept nowhere. */
      if (declined?.offerId && declined.groundId) {
        const asker = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
        if (asker?.linkedUserId) await this.grounds.declineContextOffer(declined.groundId, asker.linkedUserId, declined.offerId).catch(() => undefined);
      }
      /* After a no to the answer itself, the rule was never kept on this check-in either, so "It stays only on this check-in" would be untrue (reviewer, 14 October). */
      const left = declined?.offerId ? ((declined as any).answerDeclined ? NOT_KEPT_ANYWHERE : NOT_KEPT) : declined?.leave ? LEAVE_NOT_SENT : 'I have left it as it was. Nothing was changed.';
      /*
       * The company rule said with the answer is still offered, once, after the no (decision 75, item 29) - but
       * never when the rule IS the answer just refused (reviewer, 14 October): Grace said no to recording "Every
       * rep closes at least one deal a week with proof" and was asked at once whether to keep those same words
       * for the whole organisation. A no to the words is a no to the rule too, so the offer is put away.
       */
      if (declined?.thenOffer?.offerId && declined.groundId) {
        if (theRuleIsTheAnswerRefused(declined.thenOffer.say, (declined as any).said ?? parked.summary ?? '')) {
          const asker = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
          if (asker?.linkedUserId) await this.grounds.declineContextOffer(declined.groundId, asker.linkedUserId, declined.thenOffer.offerId).catch(() => undefined);
        } else {
          const before = [...(declined.history ?? [])];
          if (before.length && before[before.length - 1].role === 'assistant') before.pop();
          return this.offerTheRuleNext(organizationId, who, declined.groundId, left, declined.thenOffer, before, declined.openQuestion ?? null, true);
        }
      }
      /*
       * AFTER A NO, STOP (reviewer, 14 October; the same rule as `carryOn`). The no is said, and nothing else: the
       * open question is not asked again underneath it. Grace's second no brought the doing-well question back
       * word for word. The conversation keeps that question as what is still open, so her next message answers it.
       */
      const still = (declined?.openQuestion ?? '').trim();
      if (declined?.groundId) {
        const before = [...(declined.history ?? [])];
        if (before.length && before[before.length - 1].role === 'assistant') before.pop();
        await this.prisma.assistantProposal.create({
          data: {
            organizationId,
            personExternalId: who,
            kind: 'context_turn',
            summary: still || left,
            /* What the conversation carries still holds the question, so the model reads the next message as its answer; only the screen leaves it out. */
            payload: { groundId: declined.groundId, history: [...before, { role: 'assistant' as const, content: still ? `${left}\n\n${still}` : left }] } as never,
          },
        });
      }
      return rules('add_context', text(left));
    }

    const payload = parked.payload as {
      groundId: string;
      said: string;
      history: { role: 'user' | 'assistant'; content: string }[];
      offerId?: string;
      leave?: boolean;
      thenOffer?: { say: string; offerId: string };
      openQuestion?: string | null;
      documentId?: string;
    };

    /* RE-VERIFY at execution, same as every other write here: still linked to a user at all. */
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
    if (!person?.linkedUserId) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text('I could not save that, because I can no longer see you in your organisation records.'));
    }

    try {
      const applied = await this.grounds.applyContextProposal(payload.groundId, person.linkedUserId, {
        said: payload.said,
        history: payload.history,
        ...(payload.offerId ? { offerId: payload.offerId } : {}),
        ...(payload.leave ? { leave: true } : {}),
      });
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      /* A document read as a paste is taken: its numbers are not offered a second time. */
      if (payload.documentId) await this.markADocumentTaken(payload.documentId);
      /* The company rule said with the answer is offered now, once (decision 75, item 29). */
      if (payload.thenOffer?.offerId) {
        return this.offerTheRuleNext(organizationId, who, payload.groundId, applied.say, payload.thenOffer, [...payload.history, { role: 'assistant' as const, content: applied.say }], null);
      }
      /*
       * FOUND LIVE, 30 September 2026, on the four live checks: after a lead confirmed what doing
       * well looks like, the very next reply opened with "This check-in runs for 12 weeks and people
       * check in once a week." again - the product's own opening line, which `contextChat` only ever
       * adds on the FIRST reply of a conversation (`isOpeningTurn`, in grounds.service.ts). This was
       * the first reply of a conversation, as far as `contextChat` could tell: nothing here carried
       * the fact that an assistant turn had already happened forward to the next message, the way
       * `runContextChat`'s "still gathering" branch below already does. Parked the same way, as a
       * `context_turn`, so the next message reaches `contextChat` with this confirmation in its own
       * history and `isOpeningTurn` reads false, exactly as it would on the old route's client-held
       * history.
       */
      await this.prisma.assistantProposal.create({
        data: {
          organizationId,
          personExternalId: who,
          kind: 'context_turn',
          summary: applied.say,
          payload: {
            groundId: payload.groundId,
            history: [...payload.history, { role: 'assistant' as const, content: applied.say }],
          } as never,
        },
      });
      return rules('add_context', text(applied.say));
    } catch (err: any) {
      /*
       * ANY REFUSAL IS SURFACED RATHER THAN SWALLOWED. An admin covering for an absent lead who is
       * still in the organisation can have had this whole conversation and still be refused here
       * (decision 63), and the honest answer says so instead of pretending it saved.
       */
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text(err?.message ?? 'That could not be saved.'));
    }
  }

  /**
   * A COMPANY RULE THE LEAD SAID WHILE A SETUP QUESTION WAS WAITING, OFFERED STRAIGHT AFTER THE ANSWER
   * (decision 75, item 29). Parked as its own proposal, the same as any offer to keep something for
   * the organisation: only a yes keeps it, and a no keeps nothing. What was still open is asked after it.
   */
  private async offerTheRuleNext(
    organizationId: string,
    who: string,
    groundId: string,
    first: string,
    offer: { say: string; offerId: string },
    history: { role: 'user' | 'assistant'; content: string }[],
    openQuestion: string | null,
    answerDeclined = false,
  ): Promise<Reply> {
    const row = await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'context',
        summary: offer.say,
        payload: { groundId, said: '', history: [...history, { role: 'assistant' as const, content: offer.say }], openQuestion, offerId: offer.offerId, ...(answerDeclined ? { answerDeclined: true } : {}) } as never,
      },
      select: { id: true },
    });
    return { lane: 'add_context', composedBy: 'rules', blocks: [text(first), { type: 'proposal', proposalId: row.id, summary: offer.say }] };
  }

  /** The sign-in behind a roster entry, linked or matched by address (decision 82, item 6), for leave, hours and spending. */
  private async theSignInOf(organizationId: string, who: string): Promise<{ linkedUserId: string | null }> {
    const row = await this.prisma.person.findFirst({ where: { organizationId, externalId: who, active: true }, select: { linkedUserId: true, email: true } });
    return { linkedUserId: await theirSignIn(this.prisma, organizationId, row).catch(() => row?.linkedUserId ?? null) };
  }

  /**
   * LEAVE SAID TO ASK GROUNDWORK (week 20): said back with the days, the days left and who else is
   * off, parked, and sent through the leave suite only on a yes. While the suite is off it says so
   * and parks nothing, so nothing is kept. The days are not kept as context, a record line or a
   * to-do, and no reason is asked for.
   */
  private async proposeLeave(organizationId: string, who: string, userId: string, datesSaid: { startsOn: string; endsOn: string }, message?: string, draft: TheDraft = {}): Promise<Reply> {
    /* The type of leave is the model's reading (draft.kind), or else the type named in the message, when the admin has set types (build step 8). */
    /* Who covers their work, named in the same message, is one of the people here or is said as nobody here (D-13-12). */
    /* Found the way a person would find them (D-13-R4-02): of two called Brian, the one in their own team; still two, they are asked which. */
    const here = draft.standIn ? await thePeopleHere(this.prisma, organizationId).catch(() => [] as APersonHere[]) : [];
    const me = here.find((p) => p.userId === userId);
    const named = draft.standIn ? thePeopleNamed(draft.standIn, here).filter((p) => p.userId !== userId) : [];
    const near = named.filter((p) => !!me && ((!!me.team && p.team === me.team) || (!!me.managerUserId && p.managerUserId === me.managerUserId) || p.managerUserId === userId || p.userId === me.managerUserId));
    const one = named.length === 1 ? named[0] : near.length === 1 ? near[0] : null;
    const standIn = one ? { userId: one.userId, name: one.name } : null;
    const which = !one && named.length > 1 ? (near.length > 1 ? near : named).map((p) => p.name) : [];
    const said = await sayBackLeave(this.prisma, this.leave, { userId, organizationId }, datesSaid, new Date(), message, { kind: draft.kind ?? null, onlyTheStart: !!draft.onlyTheStart, standIn, standInSaid: draft.standIn && !one ? { as: draft.standIn, which } : null });
    if (!said.ok) {
      /* THE MOMENT LEAVE COMES UP WITH NO POLICY (chat is king, step 4): whoever may set it up is told how, in the same words that start it. Nobody else is. */
      const mayMakeIt = /not switched on/i.test(said.say) && !!this.suites && await this.suites.maySetUp({ userId, organizationId }, 'leave').catch(() => false);
      return rules('ask_for_leave', text(mayMakeIt ? `${said.say} Since you can set it up, say “Set up our employee leave process” and I will ask only what is missing, say it back, and set it up once you say yes.` : said.say));
    }
    const row = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: 'leave_request', summary: said.say, payload: { ...(said.dates ?? datesSaid), ...(said.kind ? { kind: said.kind } : {}), ...(standIn ? { standIn } : {}) } as never },
      select: { id: true },
    });
    return {
      lane: 'ask_for_leave',
      composedBy: 'rules',
      blocks: [text(said.say), { type: 'proposal', proposalId: row.id, summary: said.say }],
    };
  }

  private async resolveParkedLeave(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('ask_for_leave', text(LEAVE_NOT_SENT));
    }
    const dates = parked.payload as { startsOn: string; endsOn: string; kind?: string; standIn?: { userId: string; name: string } };
    const person = await this.theSignInOf(organizationId, who);
    if (!person?.linkedUserId || !dates?.startsOn || !dates?.endsOn) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('ask_for_leave', text(whatWasDone({ kind: 'not written', why: LEAVE_NOTHING_WAITING })));
    }
    const write = await sendLeave(this.leave, this.prisma, { userId: person.linkedUserId, organizationId }, dates, { proposalId: parked.id });
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    return rules('ask_for_leave', text(whatWasDone(write)));
  }

  /**
   * A QUESTION ABOUT THE PERSON'S OWN LEAVE, WAITING FOR THEIR ANSWER (decision 85, build step 7). Whoever
   * decides the request asked it. What the person types next is said back as their answer and sent only
   * on a yes. A message that is plainly something else (a decision, or a new request for leave, hours or
   * spending) is answered as it would be, and the question keeps waiting. When the question is no
   * longer waiting (answered in the app, or the request decided), it is let go and the message is
   * answered as usual.
   */
  private async resolveParkedLeaveQuestion(organizationId: string, personId: string, who: string, parked: any, message: string): Promise<Reply> {
    const requestId = (parked.payload as { requestId?: string } | null)?.requestId;
    /* A question about a request to spend is held the same way (build step 9), marked with its suite. */
    const suite: QuestionSuite = (parked.payload as { suite?: string } | null)?.suite === 'spend' ? 'spend' : 'leave';
    const lane = suite === 'spend' ? 'ask_to_spend' : 'ask_for_leave';
    const me = await this.theSignInOf(organizationId, who);
    const asking = suite === 'spend' ? this.spending : this.leave;
    const waiting = me.linkedUserId && requestId && asking
      ? await Promise.resolve(asking.questionWaitingFor?.({ userId: me.linkedUserId, organizationId }, requestId)).catch(() => null)
      : null;
    if (!waiting) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return this.answer(organizationId, personId, who, message, true);
    }
    const typed = (message ?? '').trim();
    if (!typed || aDecisionIn(typed) || soundsLikeLeave(typed) || soundsLikeHours(typed) || soundsLikeSpending(typed)) {
      return this.answer(organizationId, personId, who, message, true);
    }
    if (typed.length > LONGEST) return rules(lane, text(QUESTION_REFUSED.tooLong));
    const say = anAnswerSaidBack(waiting.askedBy, waiting.leave, waiting.question, typed);
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    const row = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: LEAVE_ANSWER_KIND, summary: say, payload: { requestId, answer: typed, askedBy: waiting.askedBy, ...(suite === 'spend' ? { suite } : {}) } as never },
      select: { id: true },
    });
    return { lane, composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
  }

  /** The person's yes sends their answer through the leave suite; a no keeps the question waiting for them. */
  private async resolveParkedLeaveAnswer(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const p = (parked.payload ?? {}) as { requestId?: string; answer?: string; askedBy?: string; suite?: string };
    const suite: QuestionSuite = p.suite === 'spend' ? 'spend' : 'leave';
    const lane = suite === 'spend' ? 'ask_to_spend' : 'ask_for_leave';
    const asker = p.askedBy || 'the person who decides it';
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      if (p.requestId) {
        await this.prisma.assistantProposal.create({
          data: { organizationId, personExternalId: who, kind: LEAVE_QUESTION_KIND, summary: parked.summary, payload: { requestId: p.requestId, ...(suite === 'spend' ? { suite } : {}) } as never },
        }).catch(() => undefined);
      }
      return rules(lane, text(anAnswerNotSent(asker, suite)));
    }
    const me = await this.theSignInOf(organizationId, who);
    const none = noQuestionWaiting(suite);
    let reply: string;
    try {
      const answering = suite === 'spend' ? this.spending : this.leave;
      if (!answering || !me.linkedUserId || !p.requestId || !p.answer) throw new Error(none);
      await answering.answerAQuestion({ userId: me.linkedUserId, organizationId }, p.requestId, p.answer);
      reply = anAnswerSent(asker, suite);
    } catch (err: any) {
      const why = whatAPersonMayReadOf(err, none);
      reply = why === none || why === QUESTION_REFUSED.nothingToAnswer ? none : `I could not send it. ${why}`;
    }
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    return rules(lane, text(reply));
  }

  /**
   * HOURS SAID TO ASK GROUNDWORK (week 21, request 22): for billing only (decision 10). Said back with
   * the real date and the project, parked, and written through the time sheets suite only on a yes,
   * then waiting for the person's approver. Nothing is read back from the time sheets here, and
   * nothing about the hours is said beyond what the person gave. With the suite off it says so and
   * parks nothing. Returns null when the words only looked like hours, so the other lanes can answer.
   */
  /** Hours they gave twice, read from their correction by the hours reader, taken back by the time sheets' own writer. Null when it is not that. */
  private async theSameHoursTakenBack(organizationId: string, userId: string, message: string): Promise<string | null> {
    if (!this.timeSheets || typeof (this.timeSheets as any).takeBackTheSameHoursAgain !== 'function') return null;
    const facts = await this.timeSheets.forChat(organizationId, userId).catch(() => null);
    if (!facts) return null;
    const read = readHours(message, facts.clients);
    if (read.kind !== 'ok' || (read as any).said?.entries?.length !== 1) return null;
    const one = (read as any).said;
    return (this.timeSheets as any).takeBackTheSameHoursAgain({ userId, organizationId }, { client: one.entries[0].client, onDay: one.onDay, hours: one.entries[0].hours });
  }

  /** A correction of hours they gave, as the model reads it (the time it replaces), said back by the hours lane. Null when it is not that. */
  private async theHoursTheyCorrect(organizationId: string, who: string, userId: string, message: string): Promise<Reply | null> {
    const facts = this.timeSheets ? await this.timeSheets.forChat(organizationId, userId).catch(() => null) : null;
    if (!facts) return null;
    const draft = await this.theDraftOf(message, userId, organizationId, true);
    return draft.replacesHours ? this.proposeHours(organizationId, who, userId, message, draft) : null;
  }

  private async proposeHours(organizationId: string, who: string, userId: string, message: string, readAlready?: TheDraft): Promise<Reply | null> {
    if (!this.timeSheets) return rules('log_hours', text(HOURS_SUITE_OFF));
    let facts: { clients: string[]; approverFirstName: string | null; rules?: TimeRules };
    try { facts = await this.timeSheets.forChat(organizationId, userId); } catch { return rules('log_hours', text(HOURS_SUITE_OFF)); }
    /* The time as the model read it, so "an hour and a quarter" is 1 hour 15 minutes, not 1 hour (D-15-R4-01). */
    const draft = readAlready ?? await this.theDraftOf(message, userId, organizationId, true);
    const corrects = draft.replacesHours ? await Promise.resolve(this.timeSheets.theEntryItCorrects?.(organizationId, userId, draft.replacesHours)).catch(() => null) : null;
    const read = readHours(message, facts.clients, new Date(), draft.hours, draft.replacesHours, corrects);
    if (read.kind === 'none') return null;
    if (read.kind === 'ask') {
      /* The question waits with what was said, so "which client?" answered keeps the hours given before it (D-15-R1-01). */
      await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: HOURS_QUESTION_KIND, summary: read.say, payload: { message } as never }, select: { id: true } }).catch(() => undefined);
      return rules('log_hours', text(read.say));
    }
    /* A correction of hours they gave changes that one entry (fix round 25, I: D-15-R25-01): the model's reading says which time it replaces. */
    return this.offerTheHours(organizationId, who, userId, { ...read.said, ...(draft.replacesHours && read.said.entries.length === 1 ? { replacesHours: draft.replacesHours } : {}) }, message, facts);
  }

  /** The hours said back and parked for the yes, the one say-back for hours read from a message and for hours changed in a reply to it. */
  private async offerTheHours(organizationId: string, who: string, userId: string, read: HoursSaid, message: string, facts: { approverFirstName: string | null; rules?: TimeRules }): Promise<Reply> {
    /* Billable or not (build step 11): read from the words only when the rules say what is billable; said back before the yes. */
    const billable = facts.rules?.billable ? billableSaidIn(message) ?? read.billable ?? null : null;
    const said: HoursSaid = { onDay: read.onDay, entries: read.entries, ...(billable !== null ? { billable } : {}), ...(read.replacesHours ? { replacesHours: read.replacesHours } : {}) };
    const before: string[] = (await Promise.resolve(this.timeSheets?.saidBeforeTheYes?.(organizationId, userId, said)).catch(() => undefined)) ?? [];
    const say = hoursSaidBack(said, facts.approverFirstName, [...(facts.rules ? billableSaidBack(facts.rules, said.entries, billable) : []), ...before]);
    const row = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: 'hours_entry', summary: say, payload: { ...said } as never },
      select: { id: true },
    });
    return { lane: 'log_hours', composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
  }

  /**
   * THIS WEEK'S HOURS, DRAFTED FROM THE PERSON'S OWN RECORD (decision 85, build step 11). What was found
   * and the draft are said back, and the draft is parked for the person's yes. With nothing to draft,
   * it says what was found and asks for the hours instead, and nothing is parked. Hours are for billing
   * only (decision 10): nothing here is kept anywhere but the parked proposal until the yes.
   */
  private async proposeAWeekDraft(organizationId: string, who: string, userId: string, atTheEndOfTheWeek = false): Promise<Reply> {
    if (!this.timeSheets?.draftAWeek) return rules('log_hours', text(HOURS_SUITE_OFF));
    let facts: Awaited<ReturnType<TimeSheetsService['forChat']>>;
    let theySaid: HoursTheySaid[] | null;
    let drafted: Awaited<ReturnType<TimeSheetsService['draftAWeek']>>;
    try {
      facts = await this.timeSheets.forChat(organizationId, userId);
      /* The hours they said in this week's check-ins, used as they said them; what could not be read is never taken for hours they did not say. */
      theySaid = await theHoursTheySaidThisWeek(this.prisma, this.engine as any, this.prompts as any, { organizationId, userId, clients: facts.clients, partners: facts.partners });
      drafted = await this.timeSheets.draftAWeek({ userId, organizationId }, new Date(), theySaid ?? []);
    } catch { return rules('log_hours', text(HOURS_SUITE_OFF)); }
    const atTheEnd = atTheEndOfTheWeek && theySaid ? theHoursAtTheEndOfTheWeek(drafted, facts.approverFirstName) : null;
    const { say, canSend } = atTheEndOfTheWeek ? { say: atTheEnd ?? '', canSend: !!atTheEnd } : theDraftSaidBack(drafted, facts.approverFirstName);
    if (!canSend) return rules('log_hours', text(say));
    const row = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: HOURS_WEEK_DRAFT_KIND, summary: say, payload: { weekOf: drafted.weekOf, entries: drafted.entries } as never },
      select: { id: true },
    });
    return { lane: 'log_hours', composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
  }

  /**
   * THE WEEK'S HOURS AT THE END OF ITS LAST CHECK-IN (Hafsah, the Busara brief, B3.5: "At the end of the week, each person's hours are drafted from
   * what they said. Each replies "yes"."). The closing reply of that conversation ends with this, on every door, so no message of its own is sent.
   * It is the same draft Ask gives, parked for the same yes, and kept with what Ask said to them so their next words are read as the answer to it.
   * Once a week: a draft already offered this week is not offered again. Null with time sheets off, nothing to draft, or what they said not read.
   */
  async theWeeksHoursOffered(organizationId: string, userId: string): Promise<string | null> {
    const me = await theirRosterEntry(this.prisma, organizationId, userId, { externalId: true }).catch(() => null);
    const who = me?.externalId as string | undefined;
    if (!who || isAGuestsKey(who) || !(await Promise.resolve(this.timeSheets?.forChat(organizationId, userId)).catch(() => null))) return null;
    const weekOf = lagosMonday(new Date());
    const before = await this.prisma.assistantProposal.findMany({ where: { organizationId, personExternalId: who, kind: HOURS_WEEK_DRAFT_KIND }, orderBy: { createdAt: 'desc' }, take: 5, select: { payload: true } });
    if (before.some((p) => (p.payload as any)?.weekOf === weekOf)) return null;
    const reply = await this.proposeAWeekDraft(organizationId, who, userId, true);
    if (!reply.blocks.some((b: any) => b.type === 'proposal')) return null;
    await this.prisma.assistantTurn.create({ data: { organizationId, personExternalId: who, role: 'assistant', content: whatWasSaid(reply), lane: reply.lane, composedBy: reply.composedBy } });
    return whatWasSaid(reply);
  }

  /**
   * THEIR ANSWER TO THE WEEK'S HOURS, TYPED WHERE THEY READ THEM. On WhatsApp and by email the one reading already sends a reply to what waits to
   * Ask; the page of a check-in had no such reading, so "yes" would have gone into the check-in as something they said. Null when the
   * hours are not the last thing waiting for them, were offered before `offeredSince` (the check-in's last words), or these words are about something else.
   */
  async theirAnswerToTheWeeksHours(organizationId: string, userId: string, message: string, offeredSince: Date): Promise<string | null> {
    const me = await theirRosterEntry(this.prisma, organizationId, userId, { id: true, externalId: true }).catch(() => null);
    const waiting = me?.externalId ? await aSayBackWaitingFor(this.prisma, organizationId, me.externalId as string).catch(() => null) : null;
    if (!waiting?.said) return null;
    const theirs = await this.prisma.assistantProposal.findFirst({ where: { id: waiting.id, organizationId, personExternalId: me!.externalId as string, state: 'PARKED', kind: HOURS_WEEK_DRAFT_KIND, createdAt: { gte: offeredSince } }, select: { id: true } });
    if (!theirs || !(await this.itAnswersTheQuestion(message, waiting.said))) return null;
    return whatWasSaid(await this.respond(organizationId, me!.id as string, message)) || null;
  }

  private async resolveParkedWeekDraft(organizationId: string, personId: string, who: string, parked: any, message: string): Promise<Reply> {
    const entries: ADraftEntry[] = Array.isArray(parked.payload?.entries) ? parked.payload.entries : [];
    const me = await this.theSignInOf(organizationId, who);
    const close = (state: 'ACCEPTED' | 'DECLINED' | 'DROPPED') => this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state, resolvedAt: new Date() } });
    if (!this.timeSheets || !me?.linkedUserId || !entries.length) {
      await close('DROPPED');
      return rules('log_hours', text(whatWasDone({ kind: 'not written', why: HOURS_NOTHING_WAITING })));
    }
    let facts: { clients: string[]; approverFirstName: string | null };
    try { facts = await this.timeSheets.forChat(organizationId, me.linkedUserId); } catch { await close('DROPPED'); return rules('log_hours', text(whatWasDone({ kind: 'not written', why: HOURS_SUITE_OFF }))); }
    const typed = (message ?? '').trim();
    const decision = await this.theirAnswerToWhatWasAsked(parked, typed);
    if (decision === 'not read') return this.theirAnswerWasNotRead();
    if (decision === 'decline') {
      await close('DECLINED');
      return rules('log_hours', text(DRAFT_NOT_SENT));
    }
    if (decision === 'accept') {
      /* Said sent only from the count of entries the time sheets hand back (what-was-done.ts). */
      let write: AWrite;
      try {
        const kept = await this.timeSheets.record(organizationId, me.linkedUserId, entries.map((e) => ({ client: e.client, onDay: e.onDay, hours: e.hours })), { proposalId: parked.id });
        write = { kind: 'written', wrote: kept?.recorded ? String(kept.recorded) : null, says: [theDraftSent(entries, facts.approverFirstName), ...((kept as any)?.needsApproval ?? [])].join(' ') };
      } catch (err: any) {
        write = { kind: 'not written', why: whatAPersonMayReadOf(err, '') && whatAPersonMayReadOf(err, '') !== HOURS_SUITE_OFF ? `I could not send it. ${whatAPersonMayReadOf(err, '')}` : HOURS_SUITE_OFF };
      }
      await close('ACCEPTED');
      return rules('log_hours', text(whatWasDone(write)));
    }
    /* A change to one line, said back with the whole draft before the yes. */
    let next: ADraftEntry[] | null = null;
    /* From the draft's first day, which is before its Monday where hours with no day were put on the days since their last time sheet. */
    const weekOf = typeof parked.payload?.weekOf === 'string' ? parked.payload.weekOf : entries[0].onDay;
    const inTheDraftsWeek = (day: string) => (day >= weekOf || day >= entries[0].onDay) && new Date(`${day}T00:00:00.000Z`).getTime() < new Date(`${weekOf}T00:00:00.000Z`).getTime() + 7 * 86_400_000;
    const removed = aLineRemoved(typed, entries);
    if (removed) next = entries.filter((e) => !(e.client === removed.client && e.onDay === removed.onDay));
    else {
      const read = readHours(typed, facts.clients);
      if (read.kind === 'ask' && theClientNamedIn([typed], facts.clients)) return rules('log_hours', text(read.say));
      if (read.kind === 'ok' && inTheDraftsWeek(read.said.onDay)) {
        next = entries.filter((e) => !(e.onDay === read.said.onDay && read.said.entries.some((x) => x.client === e.client)));
        for (const x of read.said.entries) next.push({ client: x.client, onDay: read.said.onDay, hours: x.hours });
        next.sort((a, b) => a.onDay.localeCompare(b.onDay) || a.client.localeCompare(b.client));
      }
    }
    if (next) {
      if (!next.length) { await close('DECLINED'); return rules('log_hours', text(theDraftChanged(next, facts.approverFirstName))); }
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { payload: { ...(parked.payload ?? {}), entries: next } as never, summary: theDraftChanged(next, facts.approverFirstName) } });
      return rules('log_hours', text(theDraftChanged(next, facts.approverFirstName)));
    }
    /* Something about the draft that could not be read is asked again; anything else leaves the draft unsent and is answered. */
    if (theClientNamedIn([typed], [...new Set(entries.map((e) => e.client))]) || /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(typed)) {
      return rules('log_hours', text(DRAFT_CHANGE_NOT_READ));
    }
    await close('DROPPED');
    return this.answer(organizationId, personId, who, message, true);
  }

  private async resolveParkedHours(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('log_hours', text(HOURS_NOT_SENT));
    }
    const said = parked.payload as HoursSaid;
    const person = await this.theSignInOf(organizationId, who);
    if (!person?.linkedUserId || !said?.onDay || !Array.isArray(said.entries) || !said.entries.length) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('log_hours', text(whatWasDone({ kind: 'not written', why: HOURS_NOTHING_WAITING })));
    }
    /* Said sent only from the count of entries the time sheets hand back (what-was-done.ts). */
    let write: AWrite;
    try {
      if (!this.timeSheets) throw new Error(HOURS_SUITE_OFF);
      const facts = await this.timeSheets.forChat(organizationId, person.linkedUserId);
      const kept = await this.timeSheets.record(organizationId, person.linkedUserId, said.entries.map((e) => ({ client: e.client, onDay: e.onDay ?? said.onDay, hours: e.hours, ...(typeof said.billable === 'boolean' ? { billable: said.billable } : {}), ...(said.replacesHours ? { replacesHours: said.replacesHours } : {}) })), { proposalId: parked.id });
      write = { kind: 'written', wrote: kept?.recorded ? String(kept.recorded) : null, says: [hoursSent(said, facts.approverFirstName), ...((kept as any)?.needsApproval ?? [])].join(' ') };
    } catch (err: any) {
      write = { kind: 'not written', why: whatAPersonMayReadOf(err, '') && whatAPersonMayReadOf(err, '') !== HOURS_SUITE_OFF ? `I could not send it. ${whatAPersonMayReadOf(err, '')}` : HOURS_SUITE_OFF };
    }
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    return rules('log_hours', text(whatWasDone(write)));
  }

  /**
   * A REQUEST TO SPEND SAID TO ASK GROUNDWORK (week 22, request 26): checked against the person's own
   * team budget and the spending rule, said back with anything over either before the yes, parked,
   * and written through the spending suite only on a yes. With the suite off it says so and parks
   * nothing. It tells the person nothing about anybody else's spending.
   */
  private async proposeSpending(organizationId: string, who: string, userId: string, message: string): Promise<Reply | null> {
    if (!this.spending) return rules('ask_to_spend', text(SPEND_SUITE_OFF));
    const today = new Date();
    let first: Awaited<ReturnType<SpendingService['checkForChat']>>;
    try { first = await this.spending.checkForChat(organizationId, userId, 1, today); } catch { return rules('ask_to_spend', text(SPEND_SUITE_OFF)); }
    const read = readSpending(message, first.currency);
    if (read.kind === 'none') return null;
    if (read.kind === 'ask' && read.purpose) {
      /* Only the reason is missing, so the amount is kept and the next reply is taken as the reason. */
      await this.prisma.assistantProposal.create({
        data: { organizationId, personExternalId: who, kind: SPEND_PURPOSE_KIND, summary: read.say, payload: { ...read.purpose } as never },
        select: { id: true },
      });
      return rules('ask_to_spend', text(read.say));
    }
    if (read.kind === 'ask') return rules('ask_to_spend', text(read.say));
    return this.carryOnWithSpending(organizationId, who, userId, message, read.said, first);
  }

  /** What a person typed after "What is it for?" is the reason; anything that is plainly something else is answered as it would be. */
  private async resolveParkedSpendPurpose(organizationId: string, personId: string, who: string, parked: any, message: string): Promise<Reply> {
    const typed = (message ?? '').trim();
    const kept = parked.payload as { amount?: number; currency?: string | null };
    const drop = (state: 'DROPPED' | 'DECLINED' | 'ACCEPTED') => this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state, resolvedAt: new Date() } });
    if (resolveConfirmation(typed) === 'decline') { await drop('DECLINED'); return rules('ask_to_spend', text(SPEND_NOT_SENT)); }
    const me = await this.theSignInOf(organizationId, who);
    /* A reason is not a yes, a greeting, thanks, a question, or an answer to something asked half an hour ago. */
    const stale = parked.createdAt && Date.now() - new Date(parked.createdAt).getTime() > 30 * 60 * 1000;
    if (stale || resolveConfirmation(typed) === 'accept' || /^(hi|hello|hey|thanks?|thank you|ok(ay)?|good (morning|afternoon|evening))\b/i.test(typed) || /^(who|what|when|how|why|can|is|do)\b/i.test(typed)
      || !typed || !(kept?.amount && kept.amount > 0) || !this.spending || !me.linkedUserId
      || aDecisionIn(typed) || soundsLikeLeave(typed) || soundsLikeHours(typed) || soundsLikeSpending(typed) || /\?\s*$/.test(typed)) {
      await drop('DROPPED');
      return this.answer(organizationId, personId, who, message, true);
    }
    let first: Awaited<ReturnType<SpendingService['checkForChat']>>;
    try { first = await this.spending.checkForChat(organizationId, me.linkedUserId, 1, new Date()); } catch { await drop('DROPPED'); return rules('ask_to_spend', text(SPEND_SUITE_OFF)); }
    await drop('ACCEPTED');
    const names = await this.theNamesTheOrganisationKnows(organizationId, me.linkedUserId);
    const what = aReasonInASentence(typed.replace(/^\s*(?:it(?:'s| is)\s+|that(?:'s| is)\s+|for\s+|on\s+)/i, '').replace(/[.!]+$/, '').replace(/\s+/g, ' ').trim().slice(0, 300), names);
    return this.carryOnWithSpending(organizationId, who, me.linkedUserId, typed, { amount: kept.amount!, what, currency: kept.currency ?? first.currency }, first);
  }

  /**
   * THE NAMES THE ORGANISATION KNOWS, so a person's own capital letter is kept: people (first, last and display names), customers and
   * other counterparties, departments (the teams), and the clients on the time sheet. Read-only, best effort, and only ever used to
   * decide whether a word keeps its capital.
   */
  private async theNamesTheOrganisationKnows(organizationId: string, userId: string): Promise<string[]> {
    const p: any = this.prisma;
    const names: string[] = [];
    const take = async (f: () => Promise<any[] | undefined>, pick: (r: any) => any[]) => {
      try { for (const r of (await f()) ?? []) for (const v of pick(r)) if (typeof v === 'string' && v.trim()) names.push(v.trim()); } catch { /* a name we cannot read is one we do not keep */ }
    };
    await take(() => p.person?.findMany?.({ where: { organizationId }, select: { givenName: true, familyName: true, displayName: true, department: true }, take: 2000 }), (r) => [r.givenName, r.familyName, r.displayName, r.department]);
    await take(() => p.subject?.findMany?.({ where: { organizationId, type: 'COUNTERPARTY' }, select: { title: true }, take: 2000 }), (r) => [r.title]);
    try { names.push(...(((await this.timeSheets?.forChat(organizationId, userId)) as any)?.clients ?? [])); } catch { /* as above */ }
    return names;
  }

  /** The spending category their words mean, read by the model from the organisation's own list (fix round 27, AE), or null when none plainly fits. */
  private async theCategoryMeant(message: string, theRules: SpendRules) {
    const names = (theRules.categories ?? []).map((c) => c.name);
    const draft = await readTheRequest(this.engine as any, this.prompts as any, message, new Date(), [], [], names).catch(() => ({} as TheDraft));
    return theCategoryCalled(draft.category, theRules);
  }

  /** A request to spend that is read in full goes on to the rules, and then to the say-back. */
  private async carryOnWithSpending(organizationId: string, who: string, userId: string, message: string, said: SpendSaid, first: Awaited<ReturnType<SpendingService['checkForChat']>>, askedToApproveIt = false): Promise<Reply> {
    const read = { said };
    const today = new Date();
    /*
     * THE SPENDING RULES (build step 9). When the admin named categories and the words name none of
     * them, that one thing is asked for ("Which project is this for?"), and nothing else.
     */
    const theRules: SpendRules = (first as any).rules ?? {};
    if (theRules.categories?.length) {
      const category = await this.theCategoryMeant(message, theRules);
      if (!category) {
        const ask = whichCategory(theRules);
        const row = await this.prisma.assistantProposal.create({
          data: { organizationId, personExternalId: who, kind: SPEND_MISSING_KIND, summary: ask, payload: { ...read.said } as never },
          select: { id: true },
        });
        return { lane: 'ask_to_spend', composedBy: 'rules', blocks: [text(ask), { type: 'proposal', proposalId: row.id, summary: ask }] };
      }
      return this.saySpendingBack(organizationId, who, userId, read.said, category.name, today, askedToApproveIt);
    }
    return this.saySpendingBack(organizationId, who, userId, read.said, null, today, askedToApproveIt);
  }

  /**
   * THE SAME REQUEST ASKED FOR AGAIN (20-day retest 2, D-14-R2-03). Gloria asked for the same UGX 800,000 for printing the day after it was
   * approved and paid, and it was said back and stored as a new request with no word about the first. Her own requests of the last 30 days
   * for the same amount, waiting, approved or paid, are said first, from the suite's own read of them (SpendingService.mine), so she says yes
   * only if she needs it again. Money is matched by the amount, a fixed rule (CLAUDE.md, rule 4).
   */
  private async theSameRequestAlready(organizationId: string, userId: string, amount: number, today: Date): Promise<string | null> {
    const mine: any = await Promise.resolve().then(() => this.spending?.mine({ userId, organizationId })).catch(() => null);
    const since = new Date(today.getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
    const same = ((mine?.requests ?? []) as any[]).find((r) => Number(r.amount) === Number(amount) && r.status !== 'declined' && String(r.askedOn ?? '') >= since);
    if (!same) return null;
    const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '');
    const now = same.paidOn ? `it was approved and paid on ${day(same.paidOn)}` : same.status === 'approved' ? 'it was approved' : 'it is still waiting to be decided';
    return `You already asked for the same amount on ${day(same.askedOn)}, for ${String(same.what ?? '').trim().replace(/[.!\s]+$/, '') || 'the same thing'}, and ${now}. Only say yes if you need it again.`;
  }

  /** The say-back of a request to spend, parked for the yes. The category, when there is one, goes with it. */
  /** `askedToApproveIt`: they asked Groundwork to approve their own request, which nobody may, so it is said plainly (D-14-R27-02). */
  private async saySpendingBack(organizationId: string, who: string, userId: string, said: SpendSaid, category: string | null, today = new Date(), askedToApproveIt = false): Promise<Reply> {
    const held = await this.aFileKeptForARequest(organizationId, userId, new Date(Date.now() - 15 * 60_000)).catch(() => null);
    const checked = await this.spending!.checkForChat(organizationId, userId, said.amount, today, category, !!held);
    const facts = { ...checked, theirOwnApprover: checked.theirOwnApprover || askedToApproveIt };
    const month = whenItWas(today, 'month', 'UTC');
    const theRules: SpendRules = (facts as any).rules ?? {};
    const again = await this.theSameRequestAlready(organizationId, userId, said.amount, today);
    const say = `${again ? `${again} ` : ''}${spendingSaidBack(said, { ...facts, approver: facts.approver, category: category ? { name: category, called: theRules.categoryCalled ?? 'category' } : null }, month)}`;
    const row = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: 'spend_request', summary: say, payload: { ...said, ...(category ? { category } : {}) } as never },
      select: { id: true },
    });
    return { lane: 'ask_to_spend', composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
  }

  /**
   * THE CATEGORY GROUNDWORK ASKED FOR (build step 9). A reply that names one goes on to the say-back;
   * a no sends nothing; a message that is plainly something else is answered as it would be; anything
   * else is asked again.
   */
  private async resolveParkedSpendMissing(organizationId: string, personId: string, who: string, parked: any, message: string): Promise<Reply> {
    const said = parked.payload as SpendSaid;
    const me = await this.theSignInOf(organizationId, who);
    if (!this.spending || !me.linkedUserId || !(said?.amount > 0) || !said?.what) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return this.answer(organizationId, personId, who, message, true);
    }
    const typed = (message ?? '').trim();
    if (resolveConfirmation(typed) === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('ask_to_spend', text(SPEND_NOT_SENT));
    }
    let spendRules: SpendRules = {};
    try { spendRules = ((await this.spending.checkForChat(organizationId, me.linkedUserId, said.amount)) as any).rules ?? {}; } catch {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('ask_to_spend', text(SPEND_SUITE_OFF));
    }
    const category = theCategoryCalled(typed.replace(/[.!]+$/, ''), spendRules) ?? await this.theCategoryMeant(typed, spendRules);
    if (category) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      return this.saySpendingBack(organizationId, who, me.linkedUserId, said, category.name);
    }
    if (!typed || aDecisionIn(typed) || soundsLikeLeave(typed) || soundsLikeHours(typed) || soundsLikeSpending(typed)) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return this.answer(organizationId, personId, who, message, true);
    }
    return rules('ask_to_spend', text(whichCategoryAgain(spendRules)));
  }

  private async resolveParkedSpending(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('ask_to_spend', text(SPEND_NOT_SENT));
    }
    const said = parked.payload as SpendSaid;
    const person = await this.theSignInOf(organizationId, who);
    if (!person?.linkedUserId || !(said?.amount > 0) || !said?.what) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('ask_to_spend', text(whatWasDone({ kind: 'not written', why: SPEND_NOTHING_WAITING })));
    }
    /* Said sent only from the request the spending suite hands back, and a receipt said attached only from its own write (what-was-done.ts). */
    const writes: AWrite[] = [];
    try {
      if (!this.spending) throw new Error(SPEND_SUITE_OFF);
      const facts = await this.spending.checkForChat(organizationId, person.linkedUserId, said.amount);
      const category = (parked.payload as { category?: string } | null)?.category ?? null;
      const request: any = await this.spending.ask(organizationId, person.linkedUserId, { amount: said.amount, what: said.what, proposalId: parked.id, ...(category ? { category } : {}) });
      writes.push({ kind: 'written', wrote: request?.id ?? null, says: (request as any)?.already ?? spendingSent(said, facts.currency, facts.approverFirstName) });
      /* A receipt added in Ask just before goes on the request through the form's own write (staging check S13). */
      const joined = request?.id ? await this.aFileGoesWithTheRequest(organizationId, person.linkedUserId).catch(() => null) : null;
      if (joined) writes.push({ kind: 'written', wrote: joined.name, says: aFileWentWithTheRequest(joined.name, facts.approverFirstName) });
    } catch (err: any) {
      writes.push({ kind: 'not written', why: whatAPersonMayReadOf(err, '') && whatAPersonMayReadOf(err, '') !== SPEND_SUITE_OFF ? `I could not send it. ${whatAPersonMayReadOf(err, '')}` : SPEND_SUITE_OFF });
    }
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    return rules('ask_to_spend', text(whatWasDone(writes)));
  }

  /**
   * WHAT IS WAITING FOR THIS PERSON TO DECIDE (decision 82, item 1), read from the boards themselves,
   * which already say row by row whether this reader is the one who approves (who-approves.ts). A
   * board this reader may not open, or a suite that is off, gives nothing.
   */
  /** Public so that the daily briefing of a senior person (principal-work/) reads what waits for her the way Ask does. */
  async waitingForYouToDecide(organizationId: string, userId: string): Promise<AWaitingDecision[]> {
    const anAdmin = async () => (await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }))?.role === 'ADMIN';
    /* People a lead added, waiting for an admin to let them in: an admin's to decide here as on People (Hafsah, 26 November 2026). */
    const door = this.door ? {
      waitingFor: async (reader: { userId: string; organizationId: string }) => {
        if (!(await anAdmin())) return { organisationName: '', waiting: [] };
        const org = await this.prisma.organization.findUnique({ where: { id: reader.organizationId }, select: { name: true } });
        return { organisationName: org?.name ?? 'the organisation', waiting: (await this.door!.waiting(reader.organizationId)).filter((w: any) => w.kind === 'MEMBERSHIP') };
      },
    } : undefined;
    /* Check-ins a lead set up, waiting for an admin to accept them: the same list the admin's Today reads (D-169). */
    const checkIns = {
      waitingFor: async () => !(await anAdmin()) ? [] : (await this.grounds.listAwaitingApproval(organizationId, userId)).map((g: any) => ({
        id: g.id, label: String(g.label ?? 'a check-in'), leadName: String(g.createdBy), leadConfirmsNext: !!g.leadConfirmsNext,
      })),
    };
    return whatWaitsForYouToDecide({ userId, organizationId }, { leave: this.leave, timeSheets: this.timeSheets, spending: this.spending as any, door, checkIns });
  }

  /**
   * YOUR OWN LEAVE DAYS LEFT, WHERE YOUR OWN REQUESTS STAND, AND WHAT WAITS FOR YOU TO DECIDE. Each is
   * read from what the suites already serve this reader (`mine`, and the boards' own waiting lists), so
   * nothing here decides who may know what, and nothing about anybody else is read. Said in plain
   * sentences, to this reader only. Nothing is written.
   */
  /**
   * WHO IS READING, FROM THEIR OWN STANDING (Batch S, S5): the check-ins they are in or run, whether they are an admin, a guest or the
   * person who looks after HR, the suites switched on for them and what waits for them to approve. Reads only this reader's own. Every
   * list the guide gives them, and every "How do I...?" answer, is cut from this one read.
   */
  private async theReader(organizationId: string, personId: string, userId: string | null): Promise<TheReader> {
    /* Every read is its own, and one that fails reads as the less the reader may do, never as more. */
    const read = <T>(f: () => Promise<T> | T, otherwise: T): Promise<T> => Promise.resolve().then(f).catch(() => otherwise);
    const me = await read(() => this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { email: true } }), null as any);
    const email = me?.email?.toLowerCase() ?? null;
    const links: any[] = (userId || email)
      ? (await read(() => (this.prisma as any).groundParticipant.findMany({
          /* She runs one from the moment it is set up, waiting for an admin or its first session included (D-173: Kwabena read "You do not run a check-in here yet" two minutes after his opened); she answers in one only once it is running. */
          where: {
            OR: [...(userId ? [{ userId }] : []), ...(email ? [{ email: { equals: email, mode: 'insensitive' } }] : [])],
            AND: [{ OR: [{ partyType: 'INITIATOR', ground: { organizationId, status: { notIn: A_GROUND_IS_OVER } } }, { ground: { organizationId, status: { in: A_RUNNING_CHECK_IN } } }] }],
          },
          select: { groundId: true, partyType: true, ground: { select: { label: true } } },
        }), [] as any[])) ?? []
      : [];
    /* Which of them has a session open for this person right now, read as the WhatsApp door reads "open" (openCheckInsFor). */
    const openNow: any[] = userId && links.length
      ? (await read(() => this.prisma.checkIn.findMany({
          where: {
            participant: { userId, ground: { organizationId, id: { in: links.map((l) => l.groundId) } } },
            status: { in: ['NOT_STARTED', 'IN_PROGRESS'] as any },
            OR: [{ availableFrom: null }, { availableFrom: { lte: new Date() } }],
          },
          select: { participant: { select: { groundId: true } } },
        }), [] as any[])) ?? []
      : [];
    const role = userId ? (await read(() => this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }), null as any))?.role : null;
    const on = (probe: (() => Promise<unknown>) | null) => (probe && userId ? read(() => probe().then(() => true), false) : Promise.resolve(false));
    const [leaveIsOn, spendingIsOn, hoursAreOn, waiting, duties, contextIsHere] = await Promise.all([
      on(this.leave ? () => this.leave!.mine({ userId: userId!, organizationId }) : null),
      on(this.spending ? () => this.spending!.mine({ userId: userId!, organizationId }) : null),
      on(this.timeSheets ? () => (this.timeSheets as any).forChat(organizationId, userId!) : null),
      userId ? read(() => this.waitingForYouToDecide(organizationId, userId), [] as any[]) : Promise.resolve([] as any[]),
      read(() => readDuties(this.prisma, organizationId), {} as Duties),
      read(() => contextIsInAskGroundwork(this.prisma), false),
    ]);
    const isAGuest = role === 'GUEST';
    /* Whose year-end record they read is who they are, and the model is told it (theirRoleSaid): it is context for reading their words, never a way round them. */
    const yearEnd = isAGuest ? { own: false, forSomebody: false } : await read(() => theYearEndWorkTheyRead(this.prisma, organizationId, userId), { own: false, forSomebody: false });
    const howPeopleJoin = howPeopleJoinHere(await read(() => this.prisma.organization.findUnique({ where: { id: organizationId }, select: { guestsMayJoin: true, whoMayAddPeople: true } }), null as any));
    return {
      isAGuest,
      mayAddPeople: theRolesTheyMayGive(role ?? null, howPeopleJoin).length > 0,
      mayOpen: await read(() => this.grounds.mayOpenHere(organizationId, userId), undefined),
      admins: await theAdminsToAsk(this.prisma, organizationId),
      mayAddToTheDesk: mayAddToTheDesk(role ?? null),
      managesSomebody: !isAGuest && !!userId && (await read(() => theDirectReportsOf(this.prisma, { organizationId, userId }), { userIds: [] as string[], unsigned: [] as string[] })).userIds.length > 0,
      isAnAdmin: role === 'ADMIN',
      looksAfterHr: !isAGuest && !!userId && duties.hr === userId,
      isTheChiefExecutive: !isAGuest && !!userId && duties.chiefExecutive === userId,
      isAPrincipal: yearEnd.own,
      actsForSomebody: yearEnd.forSomebody,
      runsOne: links.some((l) => l.partyType === 'INITIATOR'),
      takesPartInOne: links.some((l) => l.partyType !== 'INITIATOR'),
      hasOneToUse: links.length > 0,
      leaveIsOn, spendingIsOn, hoursAreOn, contextIsHere,
      waitingForYou: (waiting ?? []).length,
      ...(userId ? {} : { noSignIn: true }),
      theirCheckIns: [...new Map(links.filter((l) => l.ground?.label).map((l) => [l.groundId, l])).values()].map((l) => ({
        label: String(l.ground.label),
        runs: links.some((x) => x.groundId === l.groundId && x.partyType === 'INITIATOR'),
        openNow: openNow.some((c) => c.participant?.groundId === l.groundId),
      })),
    };
  }


  /** "WHAT CAN YOU HELP ME WITH?", in any words: a short list for this reader, each with an example, read from the guide. */
  /**
   * NOTHING SAID TO ASK GOES TO ANYBODY UNLESS THEY ASK FOR IT (31 December 2026). Halima's news about one organisation, written with another
   * open, was passed at once to the other one's lead, who read all of it. News with no check-in to hold it is now offered to whoever it would go
   * to, by name, and goes only on their yes (passedToWhoTheyReportTo). A promise in it is their own, so it is written down either way.
   */
  async offeredToWhoTheyReportTo(organizationId: string, personId: string, message: string, files: { name: string; words: string }[] = []): Promise<Reply | null> {
    const to = await whoAnUpdateGoesTo(this.prisma, organizationId, personId);
    const me: any = to.length ? await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } }) : null;
    if (!me?.externalId) return null;
    const org: any = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } });
    const who = whoHasItSaid(to, org?.name ?? null);
    const promise = await this.aPromiseKeptAsSaid(organizationId, me.externalId, message, to.length === 1 ? to[0].first || to[0].name : who).catch(() => null);
    const ask = await inTheirLanguage((this.engine as any)?.respond?.bind(this.engine), `${NOT_IN_A_RUNNING_CHECK_IN}, so nobody has been told this. Shall I send it to ${who}?`, askedOnWhatsApp() ? undefined : (await theReadingAlreadyMade(message)?.catch(() => null))?.language);
    const row = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: me.externalId, kind: 'pass_on', summary: ask, payload: { message, files } as never } });
    return rules('passed_on', text([promise, ask].filter(Boolean).join(' ')), { type: 'proposal', proposalId: row.id, summary: ask });
  }

  /**
   * WHAT SOMEBODY IN NO CHECK-IN TELLS GROUNDWORK GOES TO WHO THEY REPORT TO (channels week 1, run 4). The same road mail nothing holds takes:
   * their manager on the list, or else the organisation's admins (whoAnUpdateGoesTo), read their words; they are told who it went to, in the one
   * line every road says (whatWeSayWhenItIsPassedOn, R9-18), and a promise in their words is written down as they said it (R9-13). The same
   * words again on the same day are not passed on twice (R9-14). Null when nobody can be told.
   */
  /**
   * `files`: what they sent with it (a file sent with no check-in running, whereAFileGoes). Each is named, and its words go with their own, to
   * whoever it is passed to and on the row; only their own words are read for a promise.
   */
  private async passedToWhoTheyReportTo(organizationId: string, personId: string, message: string, files: { name: string; words: string }[] = []): Promise<string | null> {
    const db = this.prisma as any;
    const me: any = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { displayName: true, email: true, phone: true, externalId: true } });
    if (!me) return null;
    const to = await whoAnUpdateGoesTo(this.prisma, organizationId, personId);
    if (!to.length) return null;
    const org: any = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { slug: true, name: true } });
    const name = String(me.displayName ?? '').trim() || 'Somebody on your list';
    const from = me.phone ?? me.email ?? name;
    const onWhatsApp = askedOnWhatsApp();
    const now = theQuietHoursNow();
    /* In the language they wrote in, by the door on WhatsApp, and here by the one translator elsewhere (channels month, run 3: Rehema wrote in Swahili by email). */
    const inTheirWords = async (t: string) => (onWhatsApp ? t : inTheirLanguage((this.engine as any)?.respond?.bind(this.engine), t, (await theReadingAlreadyMade(message)?.catch(() => null))?.language));
    /* The same words on the same day are the same message: a short line, and nobody told twice. "All good" next week is a new one, so the day is part of what is compared. */
    const zone = (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const body = [message, ...files.map((f) => (f.words.trim() ? `${f.name}:\n${f.words.trim()}` : ''))].filter((x) => x.trim()).join('\n\n');
    const contentHash = theHashOfAForward({ fromAddress: from, subject: now.toLocaleDateString('en-GB', { timeZone: zone }), body, fileHashes: [] });
    const before: any = await Promise.resolve(db.inboundForward?.findFirst?.({ where: { organizationId, personId, contentHash }, select: { receivedAt: true } })).catch(() => null);
    if (before) return inTheirWords(whatWeSayWhenItCameBefore(whenItCameSaid(new Date(before.receivedAt), now, zone)));
    const who = whoHasItSaid(to, org?.name ?? null);
    /* What they sent before that no check-in held, the one read of it (whatYouSentThatNoCheckInHeld), read before this message is kept, so
       whoever it goes to is told when it is the same thing again (run 11, R11-22: Juma's third locked gate reached Amani as a single note). */
    const sentBefore = await whatYouSentThatNoCheckInHeld(this.prisma, organizationId, personId).catch(() => null);
    /* What it means, in one plain English sentence, as mail nothing holds is told (channels week 1, run 6: Rehema's Swahili and English voice note
       reached Amani as her words alone). It is for the mail alone, which goes after the reply, so nobody waits on it (channels month, run 5: 110
       seconds; run 9, R9-3). */
    void (async () => {
      const read: any = await Promise.resolve((this.engine as any).extract?.(
        'A team member who is in no check-in has sent Groundwork a message about their work. In one or two short, plain English sentences, say what it tells the person they report to, as "they", translating any other language. Where it is the same thing as something they sent before, say so plainly, with how many times and when, and what each time cost as they said it, from what they sent before. Add nothing that is not in what they sent, and say nothing about what is not in it.',
        [{ role: 'user', content: `From ${name}:\n${body}${sentBefore ? `\n\nWhat ${name} sent before that no check-in held, newest first, as it was said to them:\n${sentBefore}` : ''}` }],
        { name: 'what_it_says', description: 'What the message says.', input_schema: { type: 'object', properties: { says: { type: 'string' } }, required: ['says'] } },
      )).catch(() => null);
      const means = String(read?.says ?? '').replace(/\s+/g, ' ').trim() || null;
      for (const t of to) {
        const theFirstTheyHear = await theFirstTheyHearOfIt(this.prisma as any, organizationId, t.email).catch(() => false);
        await this.email.sendTheAssistantsReply(t.email, `A message from ${name}`, whatTheLeadIsToldAboutMailFromOutside({ writtenBy: name, address: me.phone ?? me.email ?? '', means, files: files.map((f) => f.name), checkIn: null, words: body, onTheRoster: true, onWhatsApp, theFirstTheyHear }), theAssistantsAddress(org));
      }
    })().catch((err) => this.logger.warn(`Passing a message on by email failed: ${err?.message}`));
    /* Kept where the admins' Ask reads mail nothing holds, so a week's summary has it (channels week 1, run 6), and where their own Ask reads what they sent (R9-16). */
    await Promise.resolve(db.inboundForward?.create?.({ data: { organizationId, personId, contentHash, fromAddress: from, toAddress: onWhatsApp ? 'whatsapp' : theChannel() === 'email' ? 'email' : 'ask', status: 'NO_CHECK_IN', subject: `A message from ${name}`, body, ...(files.length ? { attachments: files.map((f) => ({ fileName: f.name })) } : {}), receivedAt: now } })).catch(() => undefined);
    return inTheirWords(whatWeSayWhenItIsPassedOn(who));
  }

  /**
   * A PROMISE IN THEIR OWN WORDS IS ON THE RECORD AS THEY SAID IT (channels month, run 9, R9-13 and R9-17). Halima wrote "I'll send you the aged
   * debtors list by Wednesday" and was asked "Shall I write down ...?"; she never said yes, so three days later "what did I say I would do this
   * week?" was answered "You have not said you will do anything". What somebody says they will do is what they said, so it is written at once,
   * in their words, and said back as written. A "you" in it meant who they were writing to (`toWhom`), and is said as that person (R6-22).
   * Still found by the rules (something-said-in-passing.ts): a missed promise is one they can still say. Null when there is none.
   * Kept in the check-in it belongs to, by the one keeper of a promise said outside one, and the check-in is named (D-03-R34-01).
   */
  private async aPromiseKeptAsSaid(organizationId: string, who: string | null, message: string, toWhom: string | null, groundId: string | null = null): Promise<string | null> {
    const caught = who ? catchCommitment(message) : null;
    if (!who || !caught) return null;
    const userId: string | null = (await Promise.resolve(this.prisma.person.findFirst({ where: { organizationId, externalId: who, active: true }, select: { linkedUserId: true } })).catch(() => null) as any)?.linkedUserId ?? null;
    /* What the promise is and its day are the model's one reading, as a promise added in Ask is read (addACommitmentByChat): "I will take the new
       float valves" was kept word for word, and "on Tuesday" with no date, so My work and Today said "I will take ..." and "Tuesday" while the
       reply said Tuesday 26 January (retest 37, D-03-R37-04). The rules' words stay only for when the model reads nothing. */
    const { draft, checkIn } = await this.theCheckInAPromiseBelongsTo(organizationId, userId, groundId, message);
    const on = draft.dueOn ? new Date(`${draft.dueOn}T00:00:00Z`) : null;
    const text = draft.promise?.trim() || whatTheyWouldDo(caught.text, toWhom);
    const dueSaid = on ? `by ${theDay(on)}` : caught.dueSaid;
    await keepAPromise(this.prisma, { organizationId, personExternalId: who, userId, groundId: checkIn?.groundId ?? null, text, dueSaid, dueAt: on, source: 'said_in_a_message' });
    return `${aPromiseAsASentence(text, dueSaid).replace(/\.$/, '')}, and I have written that down${checkIn ? ` in "${checkIn.label}"` : ''}.`;
  }

  private async whatYouCanAsk(organizationId: string, personId: string, userId: string | null, message = ''): Promise<Reply> {
    const reader = await this.theReader(organizationId, personId, userId);
    /* What they already have: the check-ins they are in or run, by name. */
    const me = await Promise.resolve().then(() => this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { email: true } })).catch(() => null);
    const here = await this.theCheckInsReadHere(organizationId);
    const theirs: string[] = (userId || me?.email)
      ? ((await Promise.resolve().then(() => (this.prisma as any).groundParticipant.findMany({
          where: { OR: [...(userId ? [{ userId }] : []), ...(me?.email ? [{ email: { equals: me.email, mode: 'insensitive' } }] : [])], ground: { ...here, status: { notIn: A_GROUND_IS_OVER } } },
          /* Who is in each one they run, so what is offered builds on it and never offers again a check-in they already have (retest 25,
             D-19-R25-02: Zuri was offered "a short weekly check-in with Neema and Omari", which S20 Audit fieldwork already is). */
          select: { partyType: true, ground: { select: { label: true, status: true, participants: { where: { leftAt: null, partyType: { not: 'INITIATOR' } }, select: { partyType: true, nameGiven: true, organisationGiven: true, user: { select: { firstName: true, lastName: true } } } } } } }, take: 10,
        })).catch(() => [])) as any[]).map((p) => {
          const people = p.partyType === 'INITIATOR' ? (p.ground?.participants ?? []).map((x: any) => aNameFor(x)).filter(Boolean) : [];
          return `the check-in "${p.ground?.label ?? ''}", ${p.partyType === 'INITIATOR' ? `which they run${people.length ? `, with ${saidAsAList(people)} in it` : ''}` : 'which they answer'}${howACheckInStands(p.ground?.status)}`;
        })
      : [];
    /* What they told Groundwork here before, with its day (channels week 1, run 4: Juma asked "Remind me what I committed to doing" two days
       after telling it about the two Bamburi routes waiting on keys, and read "I do not have a record"). Their own words, to them only. */
    const who = (await Promise.resolve().then(() => this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } })).catch(() => null))?.externalId ?? null;
    /* Read through the one reader of Ask turns (a-persons-own-ask-turns.ts), for this person only, and kept to the last 30 days. */
    const since = theQuietHoursNow().getTime() - 30 * 86_400_000;
    const before: any[] = who ? (((await Promise.resolve().then(() => ownAskTurns(this.prisma as any, organizationId, who, { select: { content: true, createdAt: true }, take: 12, role: 'person' })).catch(() => [])) ?? []) as any[]).filter((t) => new Date(t.createdAt).getTime() >= since) : [];
    const toldBefore = before.filter((t) => String(t.content).trim() !== message.trim()).reverse()
      .map((t) => `On ${new Date(t.createdAt).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Nairobi' })}: ${String(t.content).replace(/\s+/g, ' ').slice(0, 400)}`);
    /* What they sent while in no check-in, and who has it, from the one record of it (R9-16). */
    const sent = await whatYouSentThatNoCheckInHeld(this.prisma, organizationId, personId).catch(() => null);
    /* What their organisation uses: the check-ins running there, whoever is in them (R6-3). */
    const running = Number(await Promise.resolve().then(() => (this.prisma as any).ground.count({ where: { organizationId, status: { in: A_RUNNING_CHECK_IN as any } } })).catch(() => 0)) || 0;
    const out: any = await Promise.resolve((this.engine as any).extract?.(WHAT_YOU_CAN_DO_AS_A_COLLEAGUE, [{ role: 'user', content: whatYouCanDoForTheModel(reader, theirs, message, toldBefore, sent, running) }], WHAT_YOU_CAN_DO_TOOL)).catch(() => null);
    /* Somebody with no sign-in asking the organisation for something Ask does not hold for them is passed on, never told what they have (R10-4:
       Peter, the outside auditor, asked Kijani for the grants list and the salary sheet, and read "You have nothing in Groundwork yet"). */
    if (reader.noSignIn && out?.passOn === true) {
      const passed = await this.offeredToWhoTheyReportTo(organizationId, personId, message).catch(() => null);
      if (passed) return passed;
    }
    const said = String(out?.reply ?? '').trim();
    if (said) return { ...rules('what_can_you_do', text(said)), composedBy: 'model' } as Reply;
    return rules('what_can_you_do', text(whatYouCanAskSaid(reader)));
  }

  /**
   * "HOW DO I ...?" (Batch S, S5). The model chose the thing from the guide; the answer is that thing's steps on screen, in the guide's own
   * words, and, where Ask can do it and this reader may, an offer to do it. The yes goes to that thing's own lane, which says it back
   * before anything is written, so nothing here writes. Somebody who may not do it is told who does.
   */
  /**
   * A SIGN-IN FIRST, THEN THE THING THEY ASKED FOR (channels month, run 10, R10-2; docs/chat-is-king.md). Faith, on Tumaini's list with no
   * sign-in, asked to use Groundwork for her own team and was sent to People. Her sign-in is made here with the address on the list, or the
   * one she gives when asked; an admin is told in the one pass-on line and can let her in by chat; and the set-up she asked for goes on.
   */
  private async aSignInFirst(organizationId: string, personId: string, who: string, key: string, message: string, typed: string | null): Promise<Reply> {
    const g = GUIDE_BY_KEY.get(key);
    const me: any = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { id: true, displayName: true, email: true, phone: true } }).catch(() => null);
    if (!g || !me) return rules('how_do_i', text(HOW_DO_I_CAN_BE_ASKED));
    const email = typed ?? (me.email ? String(me.email).toLowerCase() : null);
    if (!email) {
      const asks = whatIsYourAddress(g.does);
      await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: A_SIGN_IN_WAITS_FOR_AN_ADDRESS_KIND, summary: asks, payload: { key, message } as never } });
      return rules('a_sign_in', text(asks));
    }
    const made = await aSignInMadeByChat(this.prisma, this.email as any, organizationId, me, email).catch((err) => { this.logger.warn(`A sign-in made by chat failed: ${err?.message}`); return null; });
    /* Not made: what they asked for still reaches the people who run Groundwork here, never "ask again". */
    if (!made) return (await this.offeredToWhoTheyReportTo(organizationId, personId, message).catch(() => null)) ?? rules('passed_on', text(AN_UPDATE_SAID_IN_ASK));
    /* The admins are asked to let them in, in a line of its own: this is a request for a sign-in, not an update, so the pass-on line is not
       said to them (R10-2, Faith read "You are not in a check-in that is running, so I have passed this to Amani Otieno"). */
    const org: any = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true, slug: true } }).catch(() => null);
    const organisation = org?.name ?? 'your organisation';
    const admins: any[] = made.letIn ? ((await Promise.resolve(this.prisma.user.findMany({ where: { organizationId, role: 'ADMIN', deletedAt: null }, select: { firstName: true, lastName: true, email: true } })).catch(() => [])) ?? []).filter((a: any) => a.email) : [];
    const name = String(me.displayName ?? '').trim() || email;
    for (const a of admins) {
      void this.email.sendTheAssistantsReply(a.email, `${name.split(' ')[0]} is waiting for you to let them in`, aSignInToLetInSaid({ name, does: g.does }), theAssistantsAddress(org), undefined, false, true).catch(() => undefined);
    }
    const admin = admins.length === 1 ? [admins[0].firstName, admins[0].lastName].filter(Boolean).join(' ') : null;
    const said = aSignInMadeSaid({ email, letIn: made.letIn, admin, organisation });
    const next = (await this.doItForYou(organizationId, personId, who, made.userId, key, message).catch(() => null)) ?? (await this.howToDoIt(organizationId, personId, who, made.userId, key, message));
    return { ...next, blocks: [text(said), ...next.blocks] };
  }

  /** A message an answer offers to send for them: said back by the one carry and kept waiting for its yes. Null when it names nobody they may write to, or more than one. */
  private aMessageAnAnswerOffers(organizationId: string, userId: string, asked: string) {
    return async (name: string, words: string): Promise<string | null> => {
      const { people } = await whoTheyCanCarryTo(this.prisma, organizationId, userId);
      const plain = (x: string) => x.trim().toLowerCase();
      const whole = people.filter((p) => plain(p.name) === plain(name));
      const [to, another] = whole.length ? whole : people.filter((p) => plain(p.first) === plain(name));
      if (!to || another) return null;
      const me = await this.prisma.user.findUnique({ where: { id: userId }, select: { firstName: true } });
      return `${await theMessageOffered({ prisma: this.prisma }, { organizationId, userId, from: String(me?.firstName ?? '').trim(), to, words, title: asked, now: theQuietHoursNow(), channel: theChannel(), asks: [], works: [] })} Shall I send it?`;
    };
  }

  /**
   * WHY NOT, SAID BY THE WRITER (31 December 2026: Maryam asked to be added to a check-in and read "You do not run a check-in here, and that is
   * done in a check-in you run."). The code decides that they may not and why; the answer Ask gives to everything else says it to them, from what
   * they may read, with who can and an offer to ask that person. Every reply leaves Ask through here, so a refusal has one road to a person,
   * whichever part of Ask decided it. Somebody with no sign-in is given the reason itself, because nothing of the organisation is read for them, and so is everybody when the writer gives no answer.
   */
  private async whyNotSaidToThem(organizationId: string, personId: string, message: string, reply: Reply): Promise<Reply> {
    const isWhy = (b: Block) => b.type === 'text' && !!b.whyNot;
    if (!reply.blocks.some(isWhy)) return reply;
    const words = (of: (b: Block) => boolean) => reply.blocks.filter(of).map((b) => (b.type === 'text' ? b.body : '')).filter(Boolean).join('\n\n');
    const why = words(isWhy);
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true } }).catch(() => null);
    const userId = await this.theirSignInFor(organizationId, personId).catch(() => null);
    const said = !userId ? why : await withTheReadingOf(message, null, () => besideWhatIsAlreadySaid(words((b) => !isWhy(b)), async () => {
      const also = [{ fileName: THE_REASON_IT_CANNOT_BE_DONE, content: why, mayBeQuoted: [] }, ...(await this.whatElseAskReads(organizationId, me?.externalId ?? null, userId, message))];
      return answerFromTheDocuments({ prisma: this.prisma, engine: this.engine as any, memory: this.librarian ?? null, logger: this.logger, offerToSend: this.aMessageAnAnswerOffers(organizationId, userId, message) }, { organizationId, userId, question: message, also });
    })).catch((err) => { this.logger.warn(`Ask could not have a reason said: ${err?.message ?? err}`); return why; });
    const first = reply.blocks.findIndex(isWhy);
    return { ...reply, blocks: reply.blocks.flatMap((b, i) => (i === first ? [text(said === NOT_IN_THE_DOCUMENTS ? why : said)] : isWhy(b) ? [] : [b])) };
  }

  private async howToDoIt(organizationId: string, personId: string, who: string | null, userId: string | null, key: string, message = '', wanted: string | null = null): Promise<Reply> {
    const lane = 'how_do_i';
    const g = GUIDE_BY_KEY.get(key);
    if (!g) return rules(lane, text(HOW_DO_I_CAN_BE_ASKED));
    const reader = await this.theReader(organizationId, personId, userId);
    /* Somebody on the list with no sign-in, asking for something they could do with one: it is made here, then it is done (R10-2). */
    if (reader.noSignIn && who && mayUse(g, { ...reader, noSignIn: false })) return this.aSignInFirst(organizationId, personId, who, g.key, message, null);
    if (!mayUse(g, reader)) {
      /* "Move the billing update to Wednesday" from Halima, who runs none, read "Only the lead who runs the check-in can change a check-in you run". */
      const instead = g.otherwiseItIs ? GUIDE_BY_KEY.get(g.otherwiseItIs) : null;
      if (instead && mayUse(instead, reader)) return this.howToDoIt(organizationId, personId, who, userId, instead.key, message, g.does);
      return rules(lane, whyNot(whyTheyMayNot(g, reader)));
    }
    /* Something Ask does with no page of its own is done, never pointed at ("You do not need a page for it", round 2, T3); and leave, asked how, is started.
       Something done by telling Ask, asked how, is answered with an example of what to tell it: "how do I tick something off" is not a to-do to tick off. */
    if ((g.askingHowStartsIt || (!g.onScreen && !g.doneByTellingMe)) && who) {
      const started = await this.doItForYou(organizationId, personId, who, userId, g.key, message, null, wanted);
      if (started) return started;
    }
    if (!isSwitchedOn(g, reader)) return rules(lane, whyNot(`You cannot ${g.does} here yet, because it is not switched on for your organisation. An admin can switch it on in Suites.`));
    /* WhatsApp is told the steps are in Groundwork on the web, never handed web buttons as if they were here (round 2, T11). */
    const onScreen = g.onScreen && askedOnWhatsApp() ? `This is done in Groundwork on the web. ${g.onScreen}` : g.onScreen;
    const steps = onScreen ?? `Tell me in your own words, for example ${quotedThenEnding(g.example)}`;
    if (!g.askCanDoIt || !who) return rules(lane, text(steps));
    const asks = `${steps} Shall I do it for you?`;
    const proposal = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: DO_IT_FOR_YOU_KIND, summary: asks, payload: { key: g.key } as never },
    });
    return { lane, composedBy: 'rules', blocks: [text(asks), { type: 'proposal', proposalId: proposal.id, summary: asks }] };
  }

  /**
   * DONE FOR YOU, ON A YES (Batch S, S5). Each thing the guide says Ask can do starts its own action here, by its key, and never by running
   * a sentence back through the router. Every one of them asks or says back before anything is written or sent, so the yes to "Shall I do
   * it for you?" only ever starts the conversation that does it.
   */
  /** The check-ins this person runs that are still going. */
  private async theCheckInsTheyRun(organizationId: string, userId: string): Promise<{ id: string }[]> {
    return ((await Promise.resolve((this.prisma as any).ground?.findMany?.({ where: { organizationId, initiatorId: userId, status: { notIn: A_GROUND_NO_MESSAGE_IS_ABOUT } }, select: { id: true, initiatorId: true } })).catch(() => [])) ?? []).filter((g: any) => g.initiatorId === userId);
  }

  private async doItForYou(organizationId: string, personId: string, who: string, userId: string | null, key: string, message = '', about: string | null = null, wanted: string | null = null): Promise<Reply | null> {
    message = withTheWordsOfItsFile(message);
    switch (key) {
      /* One set-up conversation over the check-ins she runs (Halden round 3, group 6): a new one, people added, a change, or handing one over. */
      case 'set_up_a_check_in':
      case 'add_people_to_a_check_in':
      case 'send_an_invitation_again':
      case 'change_a_check_in': return this.offerToOpenOne(organizationId, personId, who, message, wanted ?? GUIDE_BY_KEY.get(key)?.does ?? null);
      /* The days, the amount and the purpose are read by the model into one draft (a-request-read-by-the-model.ts); the rules check it and say it back. */
      case 'ask_for_leave': return this.leaveFromADraft(organizationId, who, userId, message);
      case 'ask_to_spend': return this.withWhatIsInStock(organizationId, userId, message, (await this.spendingFromADraft(organizationId, who, userId, message)) ?? rules('ask_to_spend', text(howToAskForLeaveOrSpending({ leave: false, spend: true }))));
      /* Hours they give are said back as they gave them; only a message that gives none is drafted from the week's record (D-15-03). */
      case 'give_your_hours': return userId ? (await this.proposeHours(organizationId, who, userId, message)) ?? this.proposeAWeekDraft(organizationId, who, userId) : null;
      case 'approve_a_request': {
        if (!userId) return null;
        /* A decision said in any words ("ok approve peters fuel") goes to the decision rules with the model's reading of which and how; they say it back. */
        const draft = message ? await this.theDraftOf(message, userId, organizationId) : {};
        if (draft.decision === 'paid') return this.proposeAPayment(organizationId, who, userId, draft);
        if (draft.decision) return this.proposeADecision(organizationId, who, userId, message, draft.decision === 'approve' ? 'approved' : 'declined', false, draft);
        return rules('your_requests', text(whatWaitsForYouSaid((await this.waitingForYouToDecide(organizationId, userId).catch(() => [])).map((w) => w.thing))));
      }
      /* A question put to somebody word for word, or one waiting confirmed or dropped: the check-in's own store of questions, said back first (D-167). */
      case 'questions_for_people': {
        if (!userId || !who) return null;
        /* On a check-in whose set-up they may not change, the set-up says why, in the writer's own words. */
        const said = await this.questionsForPeopleByChat(organizationId, who, userId, undefined, message);
        return said.lane === 'unplaced' ? this.offerToOpenOne(organizationId, personId, who, message, GUIDE_BY_KEY.get('change_a_check_in')!.does) : said;
      }
      /* More time belongs to a check-in: asked on the one it is about, which is asked for once when several are open (D-172). */
      case 'ask_for_more_time': return userId ? this.askForMoreTime(organizationId, who, userId, undefined, message) : null;
      case 'ask_for_a_coach': return this.aCoachAskedFor(organizationId, who, userId, message);
      case 'how_many_days_left': return this.yourDaysOfLeaveLeft(organizationId, userId, message);
      case 'withdraw_a_request': return userId ? this.proposeAWithdrawal(organizationId, who, userId, message) : null;
      case 'your_requests': return this.aboutYourRequests(organizationId, userId, message);
      case 'who_is_away': return this.whoIsAway(organizationId, userId, message);
      case 'a_question_about_a_request': return userId ? this.aQuestionAboutARequestWanted(organizationId, who, userId, message) : null;
      /* Their own words are already kept in their own Ask (respond keeps every turn but the four setup lanes), so keeping it is saying so.
         When they say something they sent into a check-in was meant for them only, it is taken out of it first, and said (D-088). */
      case 'a_private_note': {
        const takenBack = userId ? await this.conversation?.takeBackWhatWasMeantForThem(userId, message).catch(() => ({ notFound: true as const })) : null;
        return rules('a_private_note', text(!takenBack ? A_PRIVATE_NOTE_KEPT : 'taken' in takenBack ? takenBackSaid(takenBack.taken) : NOT_FOUND_TO_TAKE_BACK));
      }
      /* "end Chidi's right" in words the rules do not place: the same say-back as "Chidi no longer acts for me", which ends nothing without a yes (release test 21 November, 80). */
      case 'stop_a_delegate': return this.stopADelegate(organizationId, who, userId, message);
      case 'what_is_due': return this.whatNeedsYouAnswered(organizationId, who, userId, message);
      /* Stopping and turning back on the emails Groundwork decides to send, asked for in words: the same stop as the link in each of them (the-ways-to-stop-mail.ts), for the address they are known by. */
      case 'stop_my_emails':
      case 'turn_my_emails_back_on': {
        const address = await this.theirEmailAddress(organizationId, personId, userId);
        if (!address) return rules(key, text(NO_ADDRESS_TO_STOP));
        const stops = new TheWaysToStopMail(this.prisma);
        if (key === 'stop_my_emails') return rules(key, text(whatTheySeeWhenTheyAskToStop((await stops.stopFor(address)).alreadyStopped)));
        return rules(key, text(whatTheySeeWhenTheyAskForThemBack((await stops.turnBackOnFor(address)).wereStopped, address)));
      }
      /* Leaving, asked in words: what it means, and whether they are sure (Hafsah, 11 December 2026). Asked with the emails stopped too, each is its own ask (eachAskAnswered). */
      case 'stop_using_groundwork': return this.askIfTheyAreSureToLeave(organizationId, who, userId);
      case 'what_i_said_i_would_do': return this.myCommitments(organizationId, personId, message);
      case 'next_check_in': return rules('when_is_my_next_check_in', text(await whenIsMyNextCheckIn(this.prisma, organizationId, userId, new Date(), message)));
      case 'my_check_in_for': return rules('what_my_check_in_is_for', text(await whatMyCheckInIsFor(this.prisma, organizationId, userId, this.theTeamsGoalsAsTheirBoardShowsThem(userId), { question: message, engine: this.engine as any })));
      case 'company_priorities': return this.withTheDirectionQuestionWaiting(organizationId, who, rules('company_priorities', text(await theCompanysPriorities(this.prisma, this.grounds, await this.readerOfTheCompany(organizationId, userId)))));
      case 'set_the_direction': return this.settingTheDirection(organizationId, who, userId, message);
      case 'who_agrees_to_the_direction': return this.whoMustAgreeSaid(organizationId, who, userId, message);
      case 'agree_to_the_direction': return this.agreeingToTheDirection(organizationId, who, userId, message);
      /* The team's goal, from the record every reader's question is answered from: the goal rows, as this reader may read them (theGoalsOnRecord). */
      case 'the_team_goal': return userId ? this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message) : null;
      /* In the app, the file picker itself; on WhatsApp and by email, the file is sent here. */
      case 'a_document_for_everyone': return theChannel() === 'web' ? this.offerADocumentForTheOrganisation(organizationId) : rules('add_a_document', text(A_DOCUMENT_FOR_EVERYONE_SENT_HERE));
      /* A quarter's or a year's report is a report on request, the one place a report is written (reports-on-request). */
      case 'quarterly_report': {
        const started = userId && this.reportsOnRequest ? await this.reportsOnRequest.start({ organizationId, userId, message: message || 'a quarterly report', channel: askedOnWhatsApp() ? 'whatsapp' : 'chat' }).catch(() => null) : null;
        return started ? aReportStep(started) : null;
      }
      /* The Suites' own guide, the role map first (a-suite-set-up-by-talking.ts), built and owned there. */
      case 'change_your_phone_number':
      case 'invite_someone':
      case 'change_someones_role':
      case 'who_can_join':
      case 'share_a_report':
      case 'start_a_review': return this.aPeopleChangeAsked(organizationId, personId, who, userId, key, message);
      /* With what they said, so what it already answers is never asked (D-057). */
      case 'set_up_a_suite':
      case 'switch_a_suite': {
        /* Every suite they named, whichever of the two the reading took it for: "the stock list, the equipment list, leave requests and time sheets" is four. */
        const wants = who && userId && this.suites ? await theSuitesTheyWant(this.extractOrNothing(), SUITES.map((s) => s.key), message) : null;
        /* One suite alone is gone through again when it is asked for, from what is stored or a policy on the Desk, as before. */
        if (who && userId && wants && (wants.off || wants.suites.length > 1 || (wants.suites.length && wants.invoices))) return this.theSuitesAskedFor(organizationId, who, userId, message, wants);
        if (key === 'switch_a_suite') return this.switchASuiteByTalking(organizationId, who, userId, message, about);
        /* Which suite is the model's reading (about), or the opening's own words; never leave by default when reviews were meant (D-16-01). */
        const named = (SET_UP_SUITES as string[]).find((s) => s === about?.trim().toLowerCase()) as SetUpSuite | undefined;
        return this.setUpASuite(organizationId, who, userId, named ?? asksToSetUpASuite(message) ?? 'leave', message);
      }
      case 'send_the_role_interview': return this.offerTheRoleInterview(organizationId, who, userId, message, about);
      case 'connect_a_platform': return this.connectingAPlatform(organizationId, userId, message);
      case 'keep_the_equipment': return this.theEquipmentList(organizationId, who, userId, message);
      case 'keep_the_stock': return this.theStockList(organizationId, who, userId, message);
      case 'role_map': return this.theRoleMapAsked(organizationId, who, userId, message);
      /* An update told to Ask ("sold 12 today") is told where it belongs, never answered as a question about the record (release test, Ask #27). */
      case 'an_update': return anUpdateSaidInAsk(message, await (theReadingAlreadyMade(message) ?? Promise.resolve(null)));
      /*
       * Everything else in the guide is done by its own lane, the one the rules reach too (answerInTheLane). What is answered from the record has no
       * lane of its own any more (Halden round 3, group 5): where am I needed, what is stuck or next, how the team or one person is doing, who has
       * not checked in, what somebody said, what is outstanding or needs a decision. Those are answered on Ask's one road.
       */
      default: {
        const lane = (GUIDE_BY_KEY.get(key)?.lane ?? key) as Lane;
        /* Something done on a screen has steps to tell (howToDoIt), so it is null here. Anything else with no lane of its own is answered from the record. */
        const inItsLane = await this.answerInTheLane(lane, route(message).subject ?? about ?? undefined, organizationId, personId, who, userId, undefined, message);
        return inItsLane ?? (userId && !GUIDE_BY_KEY.get(key)?.onScreen ? this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message) : null);
      }
    }
  }
  /**
   * THE PEOPLE PAGE AND A CHECK-IN'S REPORT, BY ASKING (the-people-page-by-asking.ts). The model reads what was asked into one draft; the rules
   * check it against the people here and the check-ins this person runs; it is said back, and only a yes writes it (resolveParkedPeopleChange).
   */
  private async aPeopleChangeAsked(organizationId: string, personId: string, who: string, userId: string | null, key: string, message: string): Promise<Reply> {
    const lane = 'how_do_i';
    if (!userId) return rules(lane, text('I cannot do that in your name, because your sign-in is not linked to a person here yet.'));
    const k = key as PeopleByAskingKey;
    const roster: any[] = (await Promise.resolve().then(() => this.prisma.person.findMany({ where: { organizationId, active: true }, select: { externalId: true, displayName: true, linkedUserId: true }, take: 300 })).catch(() => [])) ?? [];
    const people = roster.filter((p) => p.displayName).map((p) => ({ externalId: p.externalId, userId: p.linkedUserId ?? null, name: String(p.displayName), isMe: p.externalId === who }));
    const runs: any[] = k === 'share_a_report'
      ? ((await Promise.resolve().then(() => (this.prisma as any).ground?.findMany?.({ where: { organizationId, initiatorId: userId, status: { notIn: [...A_GROUND_IS_OVER] } }, select: { id: true, label: true }, take: 40 })).catch(() => [])) ?? [])
      : [];
    const theirs = runs.map((g) => ({ id: g.id, label: String(g.label ?? '') }));
    const raw = await Promise.resolve((this.engine as any).extract?.(PEOPLE_BY_ASKING_PROMPT, [{ role: 'user', content: theTurnForThePeopleChange(k, message, people, theirs) }], PEOPLE_BY_ASKING_SCHEMA)).catch(() => null);
    /* Nobody named yet ("I would like to set up our team", "Please invite our team"): asked who, in the one question, on every door (the 20
       December demo run, F5.D1: by email the setting up of a team read the plan and its prices, and on WhatsApp it was asked who). */
    if (k === 'invite_someone' && nobodyIsNamedIn(message)) return rules(lane, text(WHO_SHOULD_I_INVITE));
    /* People for check-ins, by number or address, are invited by the one conversation that adds people to check-ins (theyAreInvitedToCheckIns). */
    if (k === 'invite_someone' && theyAreInvitedToCheckIns(raw, message)) return this.offerToOpenOne(organizationId, personId, who, message, INVITING_TO_CHECK_INS);
    const change = theChangeChecked(k, raw, message, people, theirs);
    if (typeof change === 'string') return rules(lane, change === ONLY_AN_ADMIN_SETS_TITLES ? whyNot(change) : text(change));
    const org: any = await Promise.resolve().then(() => this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } })).catch(() => null);
    const says = thePeopleChangeSaidBack(change, org?.name ?? 'your organisation');
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: PEOPLE_BY_ASKING_KIND, summary: says, payload: change as never } });
    return { lane, composedBy: 'rules', blocks: [text(says), { type: 'proposal', proposalId: proposal.id, summary: says }] };
  }

  /**
   * THE REST OF A PASTED TEAM LIST: each person's title, team and manager, once everybody on it is invited, so a manager lower down the list is
   * found. The team and the manager by the People page's own writer; a title only where the person has none, because it is theirs to change
   * (correct-their-job.ts). Only an admin arranges the organisation. Says what was kept and, by name, what was not.
   */
  private async theInvitedPutWhereTheySit(organizationId: string, userId: string, people: APersonOnTheList[]): Promise<string> {
    const more = people.filter((p) => p.title || p.team || p.managerEmail || p.managerUserId);
    if (!more.length) return '';
    if (!(await this.isAnAdminHere(organizationId, userId))) return ONLY_AN_ADMIN_SETS_TITLES;
    const users = await this.theUsers();
    const here = await this.prisma.organizationMembership.findMany({ where: { organizationId, user: { email: { in: people.flatMap((p) => [p.email, p.managerEmail ?? p.email]) }, deletedAt: null } }, select: { userId: true, user: { select: { email: true } } } });
    const idOf = (email?: string | null) => here.find((m) => m.user.email.toLowerCase() === email)?.userId ?? null;
    const done: APersonOnTheList[] = [];
    const not: string[] = [];
    for (const p of more) {
      const id = idOf(p.email);
      /* Nobody here yet, such as an invitation kept for a seat: the invitation's own line says so. */
      if (!id) { not.push(p.name); continue; }
      const manager = p.managerUserId ?? idOf(p.managerEmail);
      try {
        if (p.title) await this.prisma.user.updateMany({ where: { id, OR: [{ jobTitle: null }, { jobTitle: '' }] }, data: { jobTitle: p.title } });
        if (p.team || manager) await users.setWhereTheySit(organizationId, id, { ...(p.team ? { team: p.team } : {}), ...(manager ? { reportsToUserId: manager } : {}) });
        if ((p.managerEmail || p.managerUserId) && !manager) not.push(p.name); else done.push(p);
      } catch { not.push(p.name); }
    }
    return [
      done.length ? 'I have also kept the titles, teams and managers you gave.' : '',
      not.length ? `I could not keep them for ${saidAsAList(not)}, so please set those on the People page.` : '',
    ].filter(Boolean).join(' ');
  }

  /** The yes: written through the service the web page calls, which checks again who may do it. A no changes nothing. */
  private async resolveParkedPeopleChange(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const lane = 'how_do_i';
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
    if (decision !== 'accept') return rules(lane, text('All right. I have not changed anything.'));
    const c = parked.payload as APeopleChange;
    const userId = await this.signedInAs(organizationId, who);
    if (!userId) return rules(lane, text('I cannot do that in your name, because your sign-in is not linked to a person here yet.'));
    /* Loaded when used, so this file never waits on theirs at start. */
    const service = (path: string, name: string): any => {
      let found: any = null;
      try { found = this.moduleRef?.get(require(path)[name], { strict: false }) ?? null; } catch { found = null; }
      if (!found) throw new Error('I cannot do that from here yet.');
      return found;
    };
    const users = () => service('../users/users.service', 'UsersService');
    const adminOnly = async () => { if (!(await this.isAnAdminHere(organizationId, userId))) throw new Error('Only an admin can do that here, so ask one of your admins.'); };
    try {
      let result: any = null;
      let sat = '';
      if (c.key === 'change_your_phone_number' && !c.person) result = await service('../auth/auth.service', 'AuthService').updateProfile(userId, { phoneNumber: c.phone });
      else if (c.key === 'change_your_phone_number' && c.person?.userId) { await adminOnly(); result = await users().update(c.person.userId, organizationId, { phoneNumber: c.phone }, userId); }
      else if (c.key === 'invite_someone') {
        const u = users();
        const role = await u.theRoleTheyMayGive(organizationId, userId, c.role);
        /* As People invites them: signed by whoever asked, and a held check-in invitation goes rather than reading "already here". */
        result = await u.inviteMany(organizationId, await u.organisationName(organizationId), linesToInvite(c), false, role, null, await this.isAnAdminHere(organizationId, userId), {
          who: (emails: string[]) => this.grounds.theyHaveAHeldInvitation(organizationId, emails),
          send: (emails: string[]) => this.grounds.sendTheHeldInvitationsOf(organizationId, emails, userId),
        }, { userId });
        if (c.people?.length) sat = [await this.theInvitedPutWhereTheySit(organizationId, userId, c.people), await this.theApproverThePolicyNamed(organizationId, userId, c.people)].filter(Boolean).join(' ');
      } else if (c.key === 'change_someones_role') {
        await adminOnly();
        /* One at a time, so somebody who cannot be changed stops nobody else and is named. */
        const not: string[] = [];
        const changed: typeof c.people = [];
        for (const p of c.people) {
          try { await users().update(p.userId!, organizationId, { role: c.role }, userId); changed.push(p); } catch (err: any) {
            if (c.people.length === 1) throw err;
            not.push(`I could not change ${p.name}. ${whatAPersonMayReadOf(err, 'Something went wrong on our side.')}`);
          }
        }
        if (!changed.length) return rules(lane, text(not.join(' ')));
        c.people = changed;
        sat = not.join(' ');
      }
      else if (c.key === 'who_can_join') { await adminOnly(); result = await users().setHowPeopleAreAdded(organizationId, userId, { guestsMayJoin: c.guestsMayJoin, whoMayAddPeople: c.whoMayAddPeople }); }
      else if (c.key === 'share_a_report') { if (!this.reports) throw new Error('I cannot send reports from here yet.'); result = await this.reports.askToShare(c.checkIn.id, userId, organizationId, { as: c.withoutNames ? 'ANONYMOUS' : 'NAMED' }); }
      else if (c.key === 'start_a_review') result = await service('../suites/the-reviews.service', 'ReviewsService').startNow({ userId, organizationId }, c.person.externalId);
      else throw new Error('I could not tell who that is.');
      const done = rules(lane, text([thePeopleChangeDone(c, result), sat].filter(Boolean).join(' ')));
      return c.key === 'invite_someone' || c.key === 'change_someones_role' ? this.withTheNextStep(organizationId, who, userId, done) : done;
    } catch (err: any) {
      const why = whatAPersonMayReadOf(err, 'Something went wrong on our side.');
      return rules(lane, text(`I could not do that. ${why}`));
    }
  }

  /**
   * LEAVING BY ASKING (Hafsah, 11 December 2026). Said back first: what leaving means, the only admin told what that means for the organisation,
   * then "Are you sure?". Nothing changes until a clear yes (resolveParkedLeaving), which runs the Leave button's own action.
   */
  private async askIfTheyAreSureToLeave(organizationId: string, who: string, userId: string | null): Promise<Reply> {
    const lane = 'stop_using_groundwork';
    const id = userId ?? (await this.signedInAs(organizationId, who));
    if (!id) return rules(lane, text(NOTHING_TO_LEAVE));
    const means = await whatLeavingMeans(this.prisma, organizationId, id);
    const organisation = means.organisation;
    /* Somebody who may not leave yet is told why and what to do, and nothing waits for a yes. */
    if (!means.mayLeave) return rules(lane, text(means.whyNot === 'theOnlyAdmin' ? `${means.says} ${WHO_SHOULD_TAKE_OVER}` : means.says));
    const summary = `${means.says} ${ARE_YOU_SURE(organisation)}`;
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: LEAVING_KIND, summary, payload: { userId: id, organisation } as never } });
    return { lane, composedBy: 'rules', blocks: [text(summary), { type: 'proposal', proposalId: proposal.id, summary }] };
  }

  /** Only a clear yes leaves; a no keeps them, and anything else has already let the question go (resolveParked's drop), so they stay. */
  private async resolveParkedLeaving(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const lane = 'stop_using_groundwork';
    const p = parked.payload as { userId: string; organisation: string };
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
    if (decision !== 'accept') return rules(lane, text(youHaveNotLeft(p.organisation)));
    /* Left from the organisation the question was asked in; anything that changed since (they became the only admin) is said, not done. */
    const left = await leaveGroundwork(this.prisma, p.userId, organizationId).catch((err: any) => ({ refused: String(err?.response?.message ?? err?.message ?? '') }));
    if ('refused' in left) return rules(lane, text(left.refused));
    return rules(lane, text(youHaveLeft(left.organisation, left.keptIn)));
  }

  /** The address they are known by here: their sign-in's, else their roster entry's. */
  private async theirEmailAddress(organizationId: string, personId: string, userId: string | null): Promise<string | null> {
    const signedIn = userId ? await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } }).catch(() => null) : null;
    const roster = signedIn?.email ? null : await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { email: true } }).catch(() => null);
    const address = (signedIn?.email ?? roster?.email ?? '').trim().toLowerCase();
    return address || null;
  }
  /** The model's draft of a request, read against today and what waits for this reader (a-request-read-by-the-model.ts). Empty without a model. */
  private async theDraftOf(message: string, userId: string | null, organizationId: string, onlyTheType = false): Promise<TheDraft> {
    /* The types of leave the organisation has, so the model can say which one is meant. With none set there is nothing to read for the type. */
    const kinds = ((await readLeaveRules(this.prisma, organizationId).catch(() => ({} as { kinds?: { key: string; name: string }[] }))).kinds ?? []).map((k) => ({ key: k.key, name: k.name }));
    const waiting: { id: string; firstName: string | null; kind: string; thing: string }[] = userId && !onlyTheType ? (await this.waitingForYouToDecide(organizationId, userId).catch(() => [])).map((w) => ({ id: w.ref, firstName: w.firstName, kind: w.kind, thing: w.thing })) : [];
    /* What waits for them to pay, when they look after finance, so "please mark it paid" names one of them (D-032). */
    if (userId && !onlyTheType) for (const p of await this.waitingForYouToPay(organizationId, userId)) waiting.push({ id: p.ref, firstName: p.firstName, kind: 'paid', thing: `${p.thing}, approved and waiting to be paid` });
    return readTheRequest(this.engine as any, this.prompts as any, message, new Date(), waiting, kinds).catch(() => ({}));
  }

  /** Leave wanted: the days the rules read, else the days in the model's draft; said back by the leave rules. With no days, they are asked for. */
  private async leaveFromADraft(organizationId: string, who: string, userId: string | null, message: string, otherwise?: string): Promise<Reply> {
    if (!userId) return rules('ask_for_leave', text(await whenNoDaysAreSaid(this.prisma, organizationId)));
    const draft = message ? await this.theDraftOf(message, userId, organizationId) : {};
    const dates = (message ? readLeaveDates(message) : null) ?? (draft.startsOn && draft.endsOn ? { startsOn: draft.startsOn, endsOn: draft.endsOn } : null);
    if (dates) return this.proposeLeave(organizationId, who, userId, dates, message, draft);
    /* Whoever may switch Leave requests on is taken straight into setting them up, the role map first (Hafsah, 20 November 2026). Any other message lets it go. */
    const said0 = otherwise ?? await whenNoDaysAreSaid(this.prisma, organizationId);
    /* "Can I take compassionate leave, my uncle passed": the type is said plainly from the policy before the days are asked for. */
    const kind = draft.kind && said0 !== LEAVE_IS_NOT_ON ? (await readLeaveRules(this.prisma, organizationId).catch(() => ({} as { kinds?: any[] }))).kinds?.find((k: any) => k.key === draft.kind) : null;
    const said = kind ? `You can take ${kind.name.charAt(0).toLowerCase()}${kind.name.slice(1)}. ${aKindSaid(kind).join(' ')} ${said0}` : said0;
    if (said === LEAVE_IS_NOT_ON && this.suites && (await this.suites.maySetUp({ userId, organizationId }, 'leave').catch(() => false))) {
      return this.setUpASuite(organizationId, who, userId, 'leave', '', `${LEAVE_IS_NOT_ON_YET_FOR_YOU} `);
    }
    return rules('ask_for_leave', text(said));
  }

  /** What the office already has of what they want to buy, said before the answer about buying it (what-is-in-stock-before-buying.ts). */
  private async withWhatIsInStock(organizationId: string, userId: string | null, message: string, reply: Reply): Promise<Reply> {
    const has = userId ? await whatIsInStockBeforeBuying(this.stock, this.engine, { organizationId, userId, message, day: (d) => whenItWas(d, 'dayAndMonthLong') }).catch(() => null) : null;
    return has ? { ...reply, blocks: [text(has), ...reply.blocks] } : reply;
  }

  /** Spending wanted: the amount and the purpose the rules read, else the model's draft; then the spending rules, as when they read it all. */
  private async spendingFromADraft(organizationId: string, who: string, userId: string | null, message: string): Promise<Reply | null> {
    if (!userId || !this.spending) return this.spending ? null : rules('ask_to_spend', text(SPEND_SUITE_OFF));
    if (!message) return null;
    let first: Awaited<ReturnType<SpendingService['checkForChat']>>;
    try { first = await this.spending.checkForChat(organizationId, userId, 1, new Date()); } catch { return rules('ask_to_spend', text(SPEND_SUITE_OFF)); }
    const draft = await this.theDraftOf(message, userId, organizationId);
    const read = readSpending(message, first.currency);
    const amount = read.kind === 'ok' ? read.said.amount : draft.amount ?? (read.kind === 'ask' ? read.purpose?.amount : undefined);
    const purpose = draft.purpose ?? (read.kind === 'ok' ? read.said.what : undefined);
    if (amount && purpose) {
      const names = await this.theNamesTheOrganisationKnows(organizationId, userId);
      return this.carryOnWithSpending(organizationId, who, userId, message, { amount, what: aReasonInASentence(purpose, names), currency: draft.currency ?? (read.kind === 'ok' ? read.said.currency : null) ?? first.currency }, first, draft.decision === 'approve');
    }
    /* What is missing is asked for, by the rules, as before. */
    return this.proposeSpending(organizationId, who, userId, message);
  }


  /** The names of the check-ins whose session for this period is theirs to answer now, as every door reads it (theirSessionsNow). Null when it cannot be read. */
  private async theirRunningCheckIns(organizationId: string, userId: string): Promise<string[] | null> {
    try {
      const ids = await theirSessionsNow(this.prisma, organizationId, userId, (w) => this.logger.warn(w));
      const kept = await keptInTheApp(this.prisma as any, organizationId);
      const rows: any[] = ids.length ? await this.prisma.checkIn.findMany({ where: { id: { in: ids } }, select: { ground: { select: { id: true, label: true } } } }) : [];
      return [...new Set(rows.filter((r) => mayBeRead(kept, r.ground?.id)).map((r) => String(r.ground?.label ?? 'your check-in')))];
    } catch {
      return null;
    }
  }

  /**
   * What Today shows this reader as needing them, the one list (WhatNeedsYouService.today): open check-ins, approvals waiting, reports to read,
   * and for a lead what the morning summary says under "Needs you today". Not the narrower list before the summary is added (R9-25).
   */
  private async whatTodayHoldsForYou(organizationId: string, userId: string | null): Promise<{ title: string; detail: string | null }[]> {
    if (!userId || !this.whatNeedsYou) return [];
    const me = await Promise.resolve().then(() => this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } })).catch(() => null);
    const role = (await Promise.resolve().then(() => this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } })).catch(() => null))?.role;
    const today = await this.whatNeedsYou.today(userId, me?.email ?? '', organizationId, role ?? 'MEMBER').catch(() => null);
    /* Nothing from a check-in kept in the app is read on WhatsApp, as everywhere else in Ask. */
    const kept = await keptInTheApp(this.prisma as any, organizationId);
    return (today?.needs ?? []).filter((n) => (n.organizationId === organizationId || !n.organizationId) && mayBeRead(kept, n.groundId));
  }




  /** Your own leave days left, from the leave suite's own reading of you. The one answer, however it was asked. */
  private async yourDaysOfLeaveLeft(organizationId: string, userId: string | null, message = ''): Promise<Reply> {
    const lane = 'your_requests';
    if (!userId) return rules(lane, text(NO_SIGN_IN_FOR_YOUR_QUESTION));
    let refused: string | null = null;
    const mine = this.leave ? await this.leave.mine({ userId, organizationId }).catch((err) => { refused = theSuiteRefusal(err); return null; }) : null;
    /* "How many sick days do I have left": the type asked about is read by the model, and that one is said. Whose days they are is read in
       the same reading, so a question about Brian is about Brian however many Brians there are (D-13-R3-02). */
    const draft = mine && message ? await this.theDraftOf(message, userId, organizationId, true) : {};
    const asked = mine && mine.kinds.length > 1 ? draft.kind ?? null : null;
    /* Somebody else's days are asked about: theirs are theirs to see, and the reader's own are said, as theirs (D-13-08: Daniel asked how
       many days Brian has left and read "You have 25 days of leave left this year", as if they were Brian's). */
    const other = draft.whose?.split(/\s+/)[0] ?? (message ? await this.theOneColleagueNamed(organizationId, userId, message) : null);
    const whose = other ? `How many days ${other} has left is for ${other} to see. ` : '';
    return rules(lane, mine ? text(`${whose}${daysOfLeaveLeftSaid(mine, 'I', asked)}`) : whyNot(refused ?? LEAVE_IS_OFF_FOR_YOUR_QUESTION));
  }

  /** The first name of the one colleague a message names, read from the organisation's members; null when none or several are named. */
  private async theOneColleagueNamed(organizationId: string, readerId: string, message: string): Promise<string | null> {
    const people: any[] = (await Promise.resolve().then(() => this.prisma.organizationMembership.findMany({ where: { organizationId }, select: { userId: true, user: { select: { firstName: true, lastName: true } } } })).catch(() => [])) ?? [];
    const isIn = (n: unknown) => typeof n === 'string' && n.trim().length > 1 && new RegExp(String.raw`\b${n.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\b`, 'i').test(message);
    const named = people.filter((p) => p.userId !== readerId && (isIn(p.user?.firstName) || isIn(p.user?.lastName)));
    return named.length === 1 ? String(named[0].user?.firstName ?? '').trim() || null : null;
  }

  private async aboutYourRequests(organizationId: string, userId: string | null, message: string): Promise<Reply> {
    const lane = 'your_requests';
    if (!userId) return rules(lane, text(NO_SIGN_IN_FOR_YOUR_QUESTION));
    const reader = { userId, organizationId };
    const which = whichOfYourRequests(message);
    if (which === 'waiting_for_you') {
      const waiting = await this.waitingForYouToDecide(organizationId, userId);
      return rules(lane, text(whatWaitsForYouSaid(waiting.map((w) => w.thing))));
    }
    const suite = whichSuite(message);
    let refused: string | null = null;
    const [leave, spend] = await Promise.all([
      suite === 'spend' || !this.leave ? null : this.leave.mine(reader).catch((err) => { refused = theSuiteRefusal(err); return null; }),
      suite === 'leave' || !this.spending ? null : this.spending.mine(reader).catch((err) => { refused = theSuiteRefusal(err); return null; }),
    ]);
    if (!leave && !spend) return rules(lane, whyNot(refused ?? (suite === 'leave' ? LEAVE_IS_OFF_FOR_YOUR_QUESTION : suite === 'spend' ? SPENDING_IS_OFF_FOR_YOUR_QUESTION : NEITHER_SUITE_IS_ON)));
    const all = [...(leave?.requests ?? []), ...(spend?.requests ?? [])].filter((r) => r.where);
    /* What still waits first, then what was decided, each group in the order the suite served it (newest first). */
    const inOrder = [...all.filter((r) => r.status === 'waiting'), ...all.filter((r) => r.status !== 'waiting')];
    /* The request they named comes first, as the model reads which one they mean ("my Lira hall request", D-14-R4-02); it was left out
       of the four newest. */
    const named = all.length > 1 ? (await readTheRequest(this.engine as any, this.prompts as any, message, new Date(), all.map((r) => ({ id: r.id, firstName: null, kind: 'yours', thing: r.where }))).catch(() => ({} as TheDraft))).which : undefined;
    /* How many days are left, asked about no request, is the days alone. Asked with one ("why did Clare say no to 16 April, and how many days
       are left?"), both come from the leave owner in one answer: the documents lane answered the days and dropped the reason (D-13-07). */
    if (which === 'days_left' && !named) return this.yourDaysOfLeaveLeft(organizationId, userId, message);
    const ordered = named ? [...inOrder.filter((r) => r.id === named), ...inOrder.filter((r) => r.id !== named)] : inOrder;
    /* Each with the reason it was turned down, as the request page and whatAskReads give it: Daniel asked why and read only that it was (D-13-07). */
    const daysLeft = which === 'days_left' && leave ? daysOfLeaveLeftSaid(leave, 'I') : null;
    return rules(lane, text([whereYourRequestsAre(ordered.map((r) => [r.where, r.declinedBecause].filter(Boolean).join(' '))), daysLeft].filter(Boolean).join('\n')));
  }

  /**
   * WHO APPROVES LEAVE, HOURS OR SPENDING, in plain words, from the same approval rule that routes the request (who-may-decide.ts): the
   * first step, and for spending the people above the limit. It is said for the person the question is about: somebody here named in it,
   * else the reader. "If Kojo asks for leave, who approves it now?" was answered about Efua's own leave (20-day run day 02, D-234). Only who
   * approves is read; nobody's requests are.
   */
  private async whoApprovesYours(organizationId: string, readerId: string | null, message: string): Promise<Reply> {
    const lane = 'who_approves';
    if (!readerId) return rules(lane, text(NO_SIGN_IN_FOR_YOUR_QUESTION));
    const people: any[] = (await Promise.resolve().then(() => this.prisma.organizationMembership.findMany({ where: { organizationId }, select: { userId: true, user: { select: { firstName: true, lastName: true } } } })).catch(() => [])) ?? [];
    const isIn = (n: unknown) => typeof n === 'string' && n.trim().length > 1 && new RegExp(String.raw`\b${n.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\b`, 'i').test(message);
    const named = people.filter((p) => p.userId !== readerId && (isIn(p.user?.firstName) || isIn(p.user?.lastName)));
    /* One person named is who it is about; none, or more than one, and it is the reader's own. */
    const about = named.length === 1 ? named[0] : null;
    const userId: string = about?.userId ?? readerId;
    const whose: string | null = about ? about.user?.firstName?.trim() || null : null;
    const asked = whichSuite(message);
    const suites = asked ? [asked] : (['leave', 'spend', 'time'] as const);
    const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId: readerId, organizationId } }, select: { role: true } }).catch(() => null);
    const readerIsAdmin = m?.role === 'ADMIN';
    const said: string[] = [];
    const off: string[] = [];
    for (const suite of suites) {
      if (suite === 'leave') {
        const on = this.leave ? await this.leave.mine({ userId, organizationId }).then(() => true).catch(() => false) : false;
        if (!on) { off.push(LEAVE_IS_OFF_FOR_YOUR_QUESTION); continue; }
        const a = await whoApprovesFor(this.prisma, { organizationId, personUserId: userId, suite: 'leave' });
        said.push(whoApprovesSaid({ suite, firstName: a.kind === 'admin' ? null : a.firstName, readerIsAdmin, whose }));
      } else if (suite === 'time') {
        const facts: any = this.timeSheets ? await this.timeSheets.forChat(organizationId, userId).catch(() => null) : null;
        if (!facts) { off.push(HOURS_ARE_OFF_FOR_YOUR_QUESTION); continue; }
        said.push(whoApprovesSaid({ suite, firstName: facts.approverFirstName ?? null, readerIsAdmin, whose }));
      } else {
        const first: any = this.spending ? await this.spending.checkForChat(organizationId, userId, 1).catch(() => null) : null;
        if (!first) { off.push(SPENDING_IS_OFF_FOR_YOUR_QUESTION); continue; }
        const bar = first.limit ?? null;
        const above: any = bar != null ? await this.spending!.checkForChat(organizationId, userId, bar + 1).catch(() => null) : null;
        said.push(whoApprovesSaid({
          suite, firstName: first.approverFirstName ?? null, over: bar, currency: first.currency ?? null,
          aboveFirstName: above?.approverFirstName ?? null, thenTo: above?.thenTo ?? [], readerIsAdmin, whose,
        }));
      }
    }
    /* A suite read as off whose rules were approved and saved is answered from those rules, the approved chain and its amounts, never as off
       (D-06-10: Zanele, after Spending was approved, read "Spending requests are not switched on"). */
    if (off.length && (asked || !said.length) && (await this.theRulesAsSaved(organizationId, readerId)).length) return this.aQuestionAnsweredFromTheDocuments(organizationId, null, readerId, null, message);
    /* A suite that is off is mentioned only when it was the one asked about, or when nothing else could be said. */
    const body = said.length ? said : off.slice(0, 1);
    if (asked && off.length && said.length === 0) return rules(lane, text(off[0]));
    return rules(lane, text(body.join('\n')));
  }


  /* ---------------------------------------------------------------- acting for a senior person (Ebele, increment 3) */

  /**
   * "MY EA IS AMINA, AMINA CAN DO THINGS FOR ME." Said back first, and written only on a yes. Only somebody
   * with a standing of their own (a lead, an administrator, or somebody who runs a check-in) can give it.
   */
  private async setUpADelegate(organizationId: string, who: string | null, userId: string | null, message: string, named?: { name: string | null; email: string | null }): Promise<Reply> {
    const lane = 'set_up_a_delegate';
    if (!who || !userId) return rules(lane, whyNot(NOT_YOURS_TO_GIVE));
    if (!(await hasAStandingOfTheirOwn(this.prisma, organizationId, userId))) return rules(lane, whyNot(NOT_YOURS_TO_GIVE));
    /* Who was named: as the model read it where it did, else by the plain reading. The People list and her own yes still decide. */
    const said = named && (named.name || named.email) ? named : readWhoItIsAbout(message);
    if (!said.name && !said.email) return rules(lane, text(NO_ONE_TO_ACT_IS_NAMED));
    const found = await whoOnThePeopleListIs(this.prisma, organizationId, said);
    if (!found.length) return rules(lane, text(noOneOnYourListIsCalled(said.name ?? '')));
    if (found.length > 1) return rules(lane, text(whichOneDoYouMean(found.map((f) => f.name))));
    const person = found[0];
    if (!person.email) return rules(lane, text(`I have ${person.name} on your People list without an email address. Say it again with their email address and I will set it up.`));
    const me: any = await this.prisma.user.findUnique({ where: { id: userId }, select: { firstName: true } }).catch(() => null);
    const summary = aDelegateSaidBack(person.name, me?.firstName ?? 'you');
    const proposal = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: DELEGATE_GRANT_KIND, summary, payload: { principalUserId: userId, delegateEmail: person.email, delegateName: person.name, delegateUserId: person.userId } as any },
    });
    return { lane, composedBy: 'rules', blocks: [text(summary), { type: 'proposal', proposalId: proposal.id, summary }] };
  }

  private async stopADelegate(organizationId: string, who: string | null, userId: string | null, message: string): Promise<Reply> {
    const lane = 'stop_a_delegate';
    if (!who || !userId) return rules(lane, text(noOneActsForYouCalled()));
    const mine = await myDelegates(this.prisma, organizationId, userId);
    if (!mine.length) return rules(lane, text(noOneActsForYouCalled()));
    const said = readWhoItIsAbout(message);
    const words = (said.name ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const hits = mine.filter((g) => (said.email && g.delegateEmail === said.email) || (words.length > 0 && words.every((w) => g.delegateName.toLowerCase().split(/\s+/).includes(w))));
    const picked = hits.length ? hits : mine.length === 1 && !said.name && !said.email ? mine : [];
    if (!picked.length) return rules(lane, text(said.name ? `Nobody called ${said.name} acts for you.` : whichOneDoYouMean(mine.map((g) => g.delegateName))));
    if (picked.length > 1) return rules(lane, text(whichOneDoYouMean(picked.map((g) => g.delegateName))));
    const g = picked[0];
    const summary = aRevokeSaidBack(g.delegateName);
    const proposal = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: DELEGATE_REVOKE_KIND, summary, payload: { principalUserId: userId, delegateEmail: g.delegateEmail, delegateName: g.delegateName } as any },
    });
    return { lane, composedBy: 'rules', blocks: [text(summary), { type: 'proposal', proposalId: proposal.id, summary }] };
  }

  /** A yes writes it, after checking again that the person giving or ending the right still has the standing to. */
  private async resolveParkedDelegate(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const granting = parked.kind === DELEGATE_GRANT_KIND;
    const lane = granting ? 'set_up_a_delegate' : 'stop_a_delegate';
    const p = parked.payload as { principalUserId: string; delegateEmail: string; delegateName: string; delegateUserId?: string | null };
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
    if (decision === 'decline') return rules(lane, text(granting ? aDelegateLeftAlone() : aRevokeLeftAlone(p.delegateName)));
    if (granting) {
      if (!(await hasAStandingOfTheirOwn(this.prisma, organizationId, p.principalUserId))) return rules(lane, whyNot(NOT_YOURS_TO_GIVE));
      /* Letting somebody act for you is that and nothing more: it never makes you a senior person with a year-end report. Only an admin adding
         a senior person does (executive-onboarding/onboard-an-executive.ts), so both read that one record (release test of 21 November 2026, Ask #71). */
      await grantADelegate(this.prisma, { organizationId, principalUserId: p.principalUserId, delegateEmail: p.delegateEmail, delegateName: p.delegateName, delegateUserId: p.delegateUserId ?? null, via: 'chat' });
      return rules(lane, text(aDelegateGranted(p.delegateName)));
    }
    await revokeADelegate(this.prisma, { organizationId, principalUserId: p.principalUserId, delegateEmail: p.delegateEmail, via: 'chat' });
    return rules(lane, text(aDelegateRevoked(p.delegateName)));
  }


  /**
   * WHAT NEEDS YOU, WHAT IS WAITING FOR YOU, WHAT IS DUE (R9-25). Amani asked on WhatsApp "What do I need to deal with this week?" and read
   * "Nothing is due. You have no open commitments or to-dos with a date, and nothing is waiting for you to decide.", while his Monday
   * check-in waited for his yes and an unapproved courier expense, an 84,000 payment with no approval route and Juma's locked gate had all
   * been passed to him. The lane answered from his commitments, to-dos and requests alone. It is now answered by the model from everything
   * that could need him: his Today page, which holds what his morning summary says under "Needs you today" (WhatNeedsYouService.today),
   * the set-up waiting on him, the messages passed on to him, and what is due (whereYouStand). Never "nothing" from a narrower list.
   */
  private async whatNeedsYouAnswered(organizationId: string, who: string | null, userId: string | null, message: string): Promise<Reply> {
    if (!who || !userId) return this.whatIsDue(organizationId, who, userId);
    return this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message);
  }

  /** What is due on this person's own commitments and to-dos, soonest first, and how many requests wait for them: one block of what Ask reads. */
  private async whatIsDue(organizationId: string, who: string | null, userId: string | null): Promise<Reply> {
    const lane = 'what_is_due';
    if (!who) return rules(lane, text('I cannot see you in your organisation records, so I have nothing to say is due.'));
    /* Nobody waiting to be let in is told what came out of check-ins they cannot yet take part in (row 5, kept by decision 93). */
    if (userId) {
      if (await waitingForAnAdminsYesIn(this.prisma, organizationId, userId)) return rules(lane, text(WAITING_FOR_AN_ADMINS_YES));
    }
    const kept = await keptInTheApp(this.prisma as any, organizationId);
    const [toDos, waiting, inCheckIns] = await Promise.all([
      this.prisma.todo.findMany({ where: { organizationId, personExternalId: who, state: 'OPEN' }, orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }] }),
      userId ? this.waitingForYouToDecide(organizationId, userId).catch(() => []) : Promise.resolve([]),
      /* What they said they would do, from the one owner My work and the board read (release test of 22 November 2026, #10; retest 35, D-03-R34-01). */
      this.theOpenPromisesInTheirCheckIns(organizationId, userId, kept, who),
    ]);
    const saidInCheckIns = inCheckIns.map((c) => ({ text: c.text, whenSaid: c.whenSaid, checkIn: c.ground?.label ?? null, toWhom: c.toWhom }));
    return rules(lane, text(whatIsDueSaid({ toDos: toDos as any, saidInCheckIns, waitingToDecide: waiting.length, now: new Date() })));
  }

  /**
   * WHO IS OFF, from approved leave, as far as this reader may know. An admin reads everyone's, a lead
   * their own team's (both exactly as the leave board serves them), a member their own and their teammates'
   * (decision 93, row 25), and a guest only their own: a guest is never told a colleague's leave
   * (decision 75, item 28). Dates only, never a reason or a kind of leave.
   */
  /**
   * THE OTHER SIX SUITES, SWITCHED BY TALKING (chat is king, step 5). Whoever may set the suite up is asked the one or two questions it needs,
   * by name; it is said back; and a yes writes it through `SuitesService.switch`, the Suites page's own call, which checks again.
   */
  private async switchASuiteByTalking(organizationId: string, who: string | null, userId: string | null, message: string, about: string | null): Promise<Reply> {
    const lane = 'switch_a_suite';
    const read = readTheSwitch(about);
    if (!read) return rules(lane, text('I did not catch which one you want switched on or off. Tell me which, for example onboarding, equipment, or the process for when someone leaves.'));
    if (!who || !userId) return rules(lane, text('I cannot do that without knowing who you are.'));
    return this.startTheSwitch(organizationId, who, userId, read.suite, read.on, message);
  }

  /**
   * One suite switched by talking, begun: its first question, or with none, the say-back. `then` is the suites still to go through after
   * this one, carried with their words to the yes and begun there (the-suites-offered-at-the-start.ts). Whoever they named for a job in
   * those words is kept, so it is never asked again (D-16-02).
   */
  private async startTheSwitch(organizationId: string, who: string, userId: string, suiteKey: SwitchableSuite, on: boolean, message: string, then: SuiteKey[] = []): Promise<Reply> {
    if (!this.suites || !(await this.suites.maySetUp({ userId, organizationId }, suiteKey).catch(() => false))) {
      const refused = rules('switch_a_suite', whyNot(ONLY_WHO_MAY_SWITCH(suiteKey)));
      return then.length ? this.thenTheRestOrTheNextStep(organizationId, who, userId, refused, then, message) : refused;
    }
    const people = on ? await this.suites.duties({ userId, organizationId }).then((d) => d.people).catch(() => [] as { id: string; name: string }[]) : [];
    const answers = on ? await thePeopleTheyNamed(this.engine as any, message, suiteOf(suiteKey)!, people, userId) : {};
    const first = on ? theNextQuestion(suiteOf(suiteKey)!, answers) : null;
    if (first) {
      const say = first.ask;
      await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: SUITE_SWITCH_ASK_KIND, summary: say, payload: { suite: suiteKey, on: true, answers, asking: first.id, then, words: message } as never } });
      return rules('switch_a_suite', text(`To switch on ${thisSuiteSays(suiteKey)}, I need to know one thing. ${say}`));
    }
    return this.saySwitchBack(organizationId, who, userId, suiteKey, on, answers, then, message);
  }

  /** The suites they named, begun one at a time: the first now, the rest carried with it. Those with rules come first, because their words may hold the rules of each. */
  private async startTheSuitesNamed(organizationId: string, who: string, userId: string, named: SuiteKey[], message: string, justThese = false): Promise<Reply> {
    const hasRules = (k: SuiteKey) => (SET_UP_SUITES as string[]).includes(k);
    const [key, ...then] = [...named.filter(hasRules), ...named.filter((k) => !hasRules(k))];
    if (hasRules(key)) return this.setUpASuite(organizationId, who, userId, key as SetUpSuite, message, '', then, justThese);
    return this.startTheSwitch(organizationId, who, userId, key as SwitchableSuite, true, message, then);
  }

  /** Their answer to the suites offered at the start: the ones they name are begun, a no leaves every one off, and anything else is answered as itself. Read by the model. */
  private async resolveParkedSuitesOffer(organizationId: string, personId: string, who: string, parked: any, message: string, where?: { groundId?: string; userId?: string | null; forceAddContext?: boolean }): Promise<Reply> {
    const offered = ((parked.payload as any)?.offered ?? []) as SuiteKey[];
    const named = await theSuitesTheyWant(this.extractOrNothing(), offered, message);
    if (named === null) return this.theirAnswerWasNotRead();
    /* Neither a tool named nor a no: it was never the answer to this offer, so the offer goes and the message is answered as itself. */
    if (named.aboutThem === false) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return this.answer(organizationId, personId, who, message, true, where?.groundId, where?.userId, where?.forceAddContext);
    }
    const userId = await this.signedInAs(organizationId, who);
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: named.suites.length || named.invoices ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
    if (!named.suites.length && !named.invoices) return rules('switch_a_suite', text(SUITES_LEFT_OFF));
    if (!userId || !this.suites) return rules('switch_a_suite', whyNot(named.suites.length ? ONLY_WHO_MAY_SWITCH(named.suites[0] as SwitchableSuite) : SUITES_LEFT_OFF));
    return this.theSuitesAskedFor(organizationId, who, userId, [(parked.payload as any)?.words, message].filter(Boolean).join('\n\n'), named);
  }

  /**
   * THE SUITES THEY NAMED, HOWEVER THEY STAND (the Busara brief, B1.5). One already on keeps its rules: only what the message says differently is
   * said back for a yes, and nothing is asked again. One that is off is begun. Invoices are a check-in, not a suite, and that is said.
   */
  private async theSuitesAskedFor(organizationId: string, who: string, userId: string, message: string, wants: TheSuitesWanted): Promise<Reply> {
    const lane = 'set_up_a_suite';
    if (wants.off) return this.sayTheseAreSwitchedOff(organizationId, who, userId, wants.off, wants.suites, message);
    const pasted = await this.thePoliciesPastedRead(organizationId, who, userId, wants.suites, message);
    if (pasted) return pasted;
    const reader = { userId, organizationId };
    const rows: { suite: string; isOn: boolean }[] = (await Promise.resolve().then(() => this.prisma.organizationSuite.findMany({ where: { organizationId }, select: { suite: true, isOn: true } })).catch(() => [])) ?? [];
    const read = await Promise.all(SET_UP_SUITES.filter((s) => wants.suites.includes(s) && rows.some((r) => r.suite === s && r.isOn)).map(async (s) => {
      if (!(await this.maySetUpHere(organizationId, userId, s))) return null;
      const known = await this.whatIsKnownToSetUp(reader, s);
      if (!known.stored) return null;
      const now: ASetUpPlan = { ...known.stored, fromAPolicy: true };
      const said = (await readIntoTheSetUp(this.engine as any, this.prompts as any, now, message, known, true).catch(() => ({ plan: now }))).plan;
      const plan = withTheUsualForTheRest(said, known, { notHere: null, evidence: null });
      return { suite: s, plan, changes: !nextQuestion(plan, known) && JSON.stringify(theSetUpSaid(plan, known)) !== JSON.stringify(theSetUpSaid(now, known)) };
    }));
    const standing = read.filter((r): r is NonNullable<typeof r> => !!r);
    const same = standing.filter((r) => !r.changes).map((r) => SUITE_IN_WORDS[r.suite]);
    const says = [
      same.length ? `${same[0].charAt(0).toUpperCase()}${saidAsAList(same).slice(1)} are already switched on with their rules set, so I have not changed anything in them. If you want a rule to be different, tell me which one and what it should be.` : '',
      wants.invoices ? await this.whereInvoicesAreFollowed(organizationId, reader) : '',
    ].filter(Boolean).map((s) => text(s));
    const rest = wants.suites.filter((k) => !standing.some((r) => r.suite === k));
    const plans = standing.filter((r) => r.changes).map((r) => r.plan);
    /* Every one still to be gone through is named now, so nobody thinks only the first was heard. */
    if (rest.length > 1 || (plans.length && rest.length)) says.push(text(`I will go through ${saidAsAList(rest.map(inWords))} with you${plans.length ? ' after this' : ''}${rest.length > 1 ? ', one at a time' : ''}.`));
    const next = plans.length ? await this.sayThePoliciesBack(organizationId, who, userId, { plans, then: rest, words: message, pasted: false, notHere: null, paymentDays: null, cannotKeep: [] })
      : rest.length ? await this.startTheSuitesNamed(organizationId, who, userId, rest, message) : null;
    return next ? { ...next, blocks: [...says, ...next.blocks] } : this.withTheNextStep(organizationId, who, userId, { ...rules(lane, text('')), blocks: says });
  }

  /** Every suite they want switched off, said back together for one yes. The ones they want on are begun after it, as `then`. */
  private async sayTheseAreSwitchedOff(organizationId: string, who: string, userId: string, off: SuiteKey[], then: SuiteKey[], words: string): Promise<Reply> {
    const reader = { userId, organizationId };
    const rows: { suite: string; isOn: boolean }[] = (await Promise.resolve().then(() => this.prisma.organizationSuite.findMany({ where: { organizationId }, select: { suite: true, isOn: true } })).catch(() => [])) ?? [];
    const may = await Promise.all(off.map((k) => this.suites!.maySetUp(reader, k).catch(() => false)));
    const theirs = off.filter((_, i) => may[i]);
    const isOn = (k: SuiteKey) => rows.some((r) => r.suite === k && r.isOn);
    const on = theirs.filter(isOn);
    const are = (ks: SuiteKey[]) => (ks.length > 1 ? 'are' : 'is');
    const says = [
      ...([[off.filter((_, i) => !may[i]), 'for an admin to switch off, so I have not changed that'], [theirs.filter((k) => !isOn(k)), 'already switched off']] as [SuiteKey[], string][])
        .filter(([ks]) => ks.length).map(([ks, is]) => { const s = `${saidAsAList(ks.map(inWords))} ${are(ks)} ${is}.`; return s.charAt(0).toUpperCase() + s.slice(1); }),
      on.length ? `I will switch off ${saidAsAList(on.map(inWords))}. What was set for ${on.length > 1 ? 'them' : 'it'} stays, so switching ${on.length > 1 ? 'them' : 'it'} on again brings it back. Shall I go ahead?` : '',
    ].filter(Boolean).join(' ');
    if (!on.length) return this.thenTheRestOrTheNextStep(organizationId, who, userId, rules('switch_a_suite', text(says)), then, words);
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: SUITE_SWITCH_KIND, summary: says, payload: { suite: on[0], off: on, on: false, answers: {}, then, words } as never } });
    return rules('switch_a_suite', text(says), { type: 'proposal', proposalId: proposal.id, summary: says });
  }

  /** Where invoices are followed, or, with nowhere yet, the words that open the check-in for whoever looks after finance. */
  private async whereInvoicesAreFollowed(organizationId: string, reader: { userId: string; organizationId: string }): Promise<string> {
    const there = await whereInvoicesWait(this.prisma, organizationId);
    if (there) return `Invoices are followed in “${there.label}”, so there is nothing more to switch on for them.`;
    const finance = (await this.suites!.duties(reader).catch(() => null))?.organisation.find((d) => d.key === 'finance')?.holder ?? null;
    const forWhom = finance && finance.id !== reader.userId ? `, run by ${finance.name}` : '';
    return `Invoices are not one of the suites. They are followed in a “${COLLECT_WHATS_OWED}” check-in, and there is none yet. You can say “Open a weekly check-in to collect what we are owed${forWhom}”, and I will set it up with you.`;
  }

  private async saySwitchBack(organizationId: string, who: string, userId: string, suiteKey: SwitchableSuite, on: boolean, answers: Record<string, unknown>, then: SuiteKey[] = [], words = ''): Promise<Reply> {
    const people = await this.suites!.duties({ userId, organizationId }).then((d) => d.people).catch(() => [] as { id: string; name: string }[]);
    const stored: any = await Promise.resolve((this.prisma as any).organizationSuite?.findUnique?.({ where: { organizationId_suite: { organizationId, suite: suiteKey } }, select: { isOn: true, answers: true } })).catch(() => null);
    const { says: say, changes } = theSwitchSaidBack(suiteKey, on, answers, (id) => people.find((p) => p.id === id)?.name ?? 'Somebody', stored ? { isOn: !!stored.isOn, answers: (stored.answers ?? {}) as Record<string, unknown> } : null);
    /* Nothing would change: said, and nothing is offered for a yes. The next of the suites they named is begun in the same reply. */
    if (!changes) {
      const next = then.length ? await this.startTheSuitesNamed(organizationId, who, userId, then, words, true).catch(() => null) : null;
      return next ? { ...next, blocks: [text(say), ...next.blocks] } : rules('switch_a_suite', text(say));
    }
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: SUITE_SWITCH_KIND, summary: say, payload: { suite: suiteKey, on, answers, then, words } as never } });
    return rules('switch_a_suite', text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  /** What is typed answers the question asked. A name is read against the organisation's own people; anything else is asked again, or lets the question go. */
  private async resolveParkedSwitchAsk(organizationId: string, personId: string, who: string, parked: any, message: string): Promise<Reply> {
    const p = parked.payload as { suite: SwitchableSuite; answers: Record<string, unknown>; asking: string; then?: SuiteKey[]; words?: string };
    const typed = message.trim();
    if (STOP_SETTING_UP.test(typed)) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('switch_a_suite', text(`${SWITCH_STOPPED(p.suite)}${theRestIsNotSwitched(p.then)}`));
    }
    const userId = await this.signedInAs(organizationId, who);
    if (!userId || !this.suites || !(await this.suites.maySetUp({ userId, organizationId }, p.suite).catch(() => false))) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('switch_a_suite', whyNot(ONLY_WHO_MAY_SWITCH(p.suite)));
    }
    const people = await this.suites.duties({ userId, organizationId }).then((d) => d.people).catch(() => [] as { id: string; name: string }[]);
    const named = thePersonNamed(typed, people);
    if (!named) {
      return rules('switch_a_suite', text('I could not find that person among the people in your organisation. Tell me their name as it is on the People page.'));
    }
    if ('several' in named) return rules('switch_a_suite', text(`I found more than one person that could be. They are ${saidAsAList(named.several)}. Tell me which one, with their full name.`));
    const answers = { ...p.answers, [p.asking]: named.id };
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    const next = theNextQuestion(suiteOf(p.suite)!, answers);
    if (next) {
      await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: SUITE_SWITCH_ASK_KIND, summary: next.ask, payload: { suite: p.suite, on: true, answers, asking: next.id, then: p.then ?? [], words: p.words } as never } });
      return rules('switch_a_suite', text(next.ask));
    }
    return this.saySwitchBack(organizationId, who, userId, p.suite, true, answers, p.then ?? [], p.words);
  }

  /** The yes writes it, as the person, through the Suites service; a no writes nothing. The reply is said from what is then stored. */
  private async resolveParkedSwitch(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const p = parked.payload as { suite: SwitchableSuite; off?: SwitchableSuite[]; on: boolean; answers: Record<string, unknown>; then?: SuiteKey[]; words?: string };
    const off = p.off?.length ? { names: saidAsAList(p.off.map(inWords)), are: p.off.length > 1 ? 'are' : 'is', them: p.off.length > 1 ? 'them' : 'it' } : null;
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      const left = rules('switch_a_suite', text(off ? `I have left ${off.names} as ${off.them === 'it' ? 'it was' : 'they were'}. Nothing was changed.` : SWITCH_NOT_DONE(p.suite)));
      const me = p.then?.length ? await this.signedInAs(organizationId, who) : null;
      return me ? this.thenTheRestOrTheNextStep(organizationId, who, me, left, p.then, p.words) : left;
    }
    const userId = await this.signedInAs(organizationId, who);
    if (!userId || !this.suites) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('switch_a_suite', whyNot(ONLY_WHO_MAY_SWITCH(p.suite)));
    }
    const reader = { userId, organizationId };
    try {
      for (const k of p.off ?? [p.suite]) await this.suites.switch(reader, k, { on: p.on, answers: p.answers });
    } catch (e: any) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      if (e?.status === 403) return rules('switch_a_suite', whyNot(ONLY_WHO_MAY_SWITCH(p.suite)));
      if (e?.status === 400) return rules('switch_a_suite', text(SWITCH_COULD_NOT(p.suite)));
      this.logger.warn(`A suite switched by talking stopped: ${e?.message ?? e}`);
      return rules('switch_a_suite', text(`I could not switch ${thisSuiteSays(p.suite)} just now. Please look at the Suites page to see how it stands.`));
    }
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    const people = p.on ? await this.suites.duties(reader).then((d) => d.people).catch(() => [] as { id: string; name: string }[]) : [];
    const kept = p.on ? suiteOf(p.suite)!.questions.map((q) => (q.kind === 'person' && typeof p.answers[q.id] === 'string' ? whoDoesIt(q, people.find((x) => x.id === p.answers[q.id])?.name ?? 'Somebody') : '')).filter(Boolean) : [];
    const done = rules('switch_a_suite', text(off ? `I have switched off ${off.names}. What was set for ${off.them} is kept. Ask me to switch ${off.them} on, and it comes back.` : SWITCH_DONE(p.suite, p.on, kept)));
    return this.thenTheRestOrTheNextStep(organizationId, who, userId, done, p.then, p.words);
  }

  /** After one suite is done: the next of the suites they named is begun in the same reply, read from the words they gave for all of them; with none left, the next step. */
  private async thenTheRestOrTheNextStep(organizationId: string, who: string, userId: string, done: Reply, rest: SuiteKey[] = [], words = ''): Promise<Reply> {
    const next = rest.length ? await this.startTheSuitesNamed(organizationId, who, userId, rest, words, true).catch(() => null) : null;
    return next ? { ...next, blocks: [...done.blocks, ...next.blocks] } : this.withTheNextStep(organizationId, who, userId, done);
  }



  /**
   * SENDING THE ROLE INTERVIEW, BY TALKING (D-16-03, D-16-R4-01). Janet's "Send the role interview to Collins Kipkemboi." was told nothing about a
   * role interview had come to her, and "Could Groundwork interview him about what he actually does now?" was offered the role map, which was
   * already on. The person named is said back, and on a yes RoleInterviewService.send, the one sender, sends it. Only an admin sends it, decided
   * there; it is said here first so nothing is offered that the yes would refuse.
   */
  private async offerTheRoleInterview(organizationId: string, who: string | null, userId: string | null, message: string, about: string | null): Promise<Reply> {
    const lane = 'send_the_role_interview';
    if (!who || !userId) return rules(lane, text('I cannot do that without knowing who you are.'));
    if (!(await this.isAnAdminHere(organizationId, userId))) return rules(lane, whyNot(ROLE_INTERVIEW_ONLY_AN_ADMIN));
    const people: any[] = (await Promise.resolve(this.prisma.person.findMany({ where: { organizationId, active: true }, select: { externalId: true, displayName: true } })).catch(() => [])) ?? [];
    const named = thePersonNamed(about ?? message, people.filter((p) => p.displayName?.trim()).map((p) => ({ id: p.externalId as string, name: String(p.displayName).trim() })));
    if (!named) return rules(lane, text('Who should I send the role interview to? Tell me their name as it is on the People page.'));
    if ('several' in named) return rules(lane, text(`I found more than one person that could be. They are ${saidAsAList(named.several)}. Tell me which one, with their full name.`));
    const firstName = named.name.split(/\s+/)[0];
    const say = `I will send the role interview to ${named.name}. Groundwork will ask ${firstName} in Ask about what ${firstName} actually does now, and you will read the answers on the role map. Shall I send it?`;
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: ROLE_INTERVIEW_SEND_KIND, summary: say, payload: { personId: named.id, name: named.name } as never } });
    return rules(lane, text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  private async resolveParkedRoleInterview(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const lane = 'send_the_role_interview';
    const p = parked.payload as { personId: string; name: string };
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules(lane, text(`All right. I have not sent the role interview to ${p.name}.`));
    }
    const userId = await this.signedInAs(organizationId, who);
    try {
      if (!userId) throw Object.assign(new Error(ROLE_INTERVIEW_ONLY_AN_ADMIN), { status: 403 });
      const sent = await new RoleInterviewService(this.prisma).send({ userId, organizationId }, { personId: p.personId });
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      const lines = [
        ...sent.sent.map((x) => `I have sent the role interview to ${x.name}, about the role ${x.roleName}. It waits for ${x.name.split(/\s+/)[0]} in Ask, and nothing is sent by email. You will read the answers on the role map.`),
        ...sent.notSent.map((x) => x.why),
      ];
      return rules(lane, text(lines.join('\n\n') || `I could not send the role interview to ${p.name}.`));
    } catch (e: any) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      if (e?.status === 403) return rules(lane, whyNot(ROLE_INTERVIEW_ONLY_AN_ADMIN));
      if (typeof e?.status === 'number' && e.status < 500 && e?.message) return rules(lane, text(`I have not sent it. ${e.message}`));
      this.logger.warn(`The role interview sent by talking stopped: ${e?.message ?? e}`);
      return rules(lane, text(`I could not send the role interview to ${p.name} just now. Nothing was sent.`));
    }
  }

  /**
   * WHO MUST AGREE TO THE COMPANY DIRECTION, SAID IN HER OWN WORDS (D-07-05; Hafsah, 19 December: "whatever Thandiwe decides, ask her").
   * The model reads her words against the teams with their heads, the check-ins with their leads and the people here; it is said back, and
   * only her yes keeps it, through the Direction page's own writer (DirectionService.setWhoMustAgree). Changing it later is the same road.
   */
  private async whoMustAgreeSaid(organizationId: string, who: string | null, userId: string | null, message: string, opts: { orNothing: true }): Promise<Reply | null>;
  private async whoMustAgreeSaid(organizationId: string, who: string | null, userId: string | null, message: string): Promise<Reply>;
  private async whoMustAgreeSaid(organizationId: string, who: string | null, userId: string | null, message: string, opts?: { orNothing: true }): Promise<Reply | null> {
    const lane = 'who_agrees_to_the_direction';
    if (!who || !userId) return rules(lane, text('I cannot do that without knowing who you are.'));
    const page = await this.theDirectionPage(organizationId, userId);
    if (!page?.on) return rules(lane, text('That could not be found.'));
    if (!page.mayChange) return rules(lane, whyNot(WHO_SETS_THE_DIRECTION));
    if (!page.direction) return rules(lane, text('There is no company direction yet, so there is nobody to agree to it. Tell me the direction first, or send me the document it is in.'));
    const d = await theCurrentDirection(this.prisma, organizationId);
    const choices = await theChoices(this.prisma, organizationId, d?.setBy ?? null);
    /* Her words may change the list said back to her, or the list kept (D-07-R11-01), or leave it as it was (D-07-R11-03). */
    const waiting: any = await Promise.resolve(this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, kind: DIRECTION_WHO_AGREES_KIND, state: 'PARKED' }, orderBy: { createdAt: 'desc' } })).catch(() => null);
    const heard = await readWhoMustAgree(this.engine as any, message, choices, { kept: d?.whoMustAgreeSetAt ? d.teams : undefined, waiting: (waiting?.payload as AChoice) ?? null });
    if (heard && 'asItWas' in heard) {
      if (waiting) await this.prisma.assistantProposal.update({ where: { id: waiting.id }, data: { state: 'DECLINED', resolvedAt: new Date() } }).catch(() => undefined);
      return rules(lane, text(theListLeftAsItWas(d?.teams ?? [])));
    }
    const chosen = heard?.chosen;
    if (!chosen) {
      if (opts?.orNothing) return null;
      await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: DIRECTION_WHO_AGREES_ASK_KIND, summary: WHO_MUST_AGREE_QUESTION, payload: {} as never } });
      return rules(lane, text(`I could not tell who you mean. ${WHO_MUST_AGREE_QUESTION}`));
    }
    const { list, nobodyHeads, dropped, added } = theListFrom(choices, chosen, d?.teams ?? []);
    const say = theListSaidBack(list, nobodyHeads, dropped, added);
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: DIRECTION_WHO_AGREES_KIND, summary: say, payload: chosen as never } });
    return rules(lane, text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  private async resolveParkedWhoMustAgree(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const lane = 'who_agrees_to_the_direction';
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules(lane, text(theListLeftAsItWas((await theCurrentDirection(this.prisma, organizationId))?.teams ?? [])));
    }
    const userId = await this.signedInAs(organizationId, who);
    try {
      if (!userId) throw Object.assign(new Error(WHO_SETS_THE_DIRECTION), { status: 403 });
      const page: any = await new DirectionService(this.prisma as any).setWhoMustAgree(await this.theDirectionsReader(organizationId, userId), parked.payload as AChoice);
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      const d = await theCurrentDirection(this.prisma, organizationId);
      return rules(lane, text(page?.direction ? theListKept(d?.teams ?? []) : 'I could not keep it just now. Nothing has changed.'));
    } catch (e: any) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      if (e?.status === 403) return rules(lane, whyNot(WHO_SETS_THE_DIRECTION));
      this.logger.warn(`Who must agree to the direction, said by talking, stopped: ${e?.message ?? e}`);
      return rules(lane, text('I could not keep it just now. Nothing has changed.'));
    }
  }

  /** The entries on the direction's list that wait for this reader's agreement, as the Direction page serves them to the reader. */
  private async theDirectionWaitingFor(organizationId: string, userId: string): Promise<any[]> {
    return ((await this.theDirectionPage(organizationId, userId))?.direction?.teams ?? []).filter((t: any) => t.youLeadIt && !t.approved);
  }
  private async theDirectionsReader(organizationId: string, userId: string) {
    return { userId, organizationId, role: (await this.isAnAdminHere(organizationId, userId)) ? 'ADMIN' : 'MEMBER' };
  }
  private async theDirectionPage(organizationId: string, userId: string): Promise<any> {
    return new DirectionService(this.prisma as any).read(await this.theDirectionsReader(organizationId, userId)).catch(() => null);
  }

  /**
   * THE COMPANY'S DIRECTION, SET BY SAYING SO OR FROM THE DOCUMENT IT IS IN (Busara demo, B8.1). For an admin or whoever holds the chief executive
   * duty, by the one rule the Direction page follows (maySetTheDirection). The model reads it, every part is said back with the heads of the teams
   * who will be asked to agree, and only the yes sets it, through the page's own writer (DirectionService.setNew). `readBack` is a say-back still
   * waiting, which their words may change; null then when the words are about something else.
   */
  private async settingTheDirection(organizationId: string, who: string | null, userId: string | null, message: string, readBack: string | null = null): Promise<Reply | null> {
    const lane = 'set_the_direction';
    if (!who || !userId) return rules(lane, text('I cannot do that without knowing who you are.'));
    const page = await this.theDirectionPage(organizationId, userId);
    if (!page?.on) return rules(lane, text('That could not be found.'));
    if (!page.mayChange) return rules(lane, whyNot(WHO_SETS_THE_DIRECTION));
    const read = await readTheDirection((this.engine as any).extract.bind(this.engine), message, readBack);
    if (!read && readBack) return null;
    if (!read) return rules(lane, text('I could not find a direction in what you sent. Tell me what the company is trying to achieve, in a sentence or two, or send me the document. I will read it back to you before anything is set.'));
    const choices = await theChoices(this.prisma, organizationId, userId);
    const { list, nobodyHeads } = theListFrom(choices, { teams: choices.teams.map((t) => t.team) });
    const say = theDirectionSaidBack(read, list, nobodyHeads);
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: DIRECTION_SET_KIND, summary: say, payload: { ...read, whoMustAgree: { teams: list.map((t) => t.team) } } as never } });
    return rules(lane, text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  private async resolveParkedDirection(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const lane = 'set_the_direction';
    const letGo = (state: 'ACCEPTED' | 'DECLINED' | 'DROPPED') => this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state, resolvedAt: new Date() } });
    if (decision === 'decline') { await letGo('DECLINED'); return rules(lane, text('All right. I have not set it, and nothing has changed. You can tell me what to change, and I will read it back to you again.')); }
    const userId = await this.signedInAs(organizationId, who);
    try {
      if (!userId) throw Object.assign(new Error(WHO_SETS_THE_DIRECTION), { status: 403 });
      await new DirectionService(this.prisma as any).setNew(await this.theDirectionsReader(organizationId, userId), parked.payload);
      await letGo('ACCEPTED');
      const asked = ((await theCurrentDirection(this.prisma, organizationId))?.teams ?? []).map((t) => t.leadName).filter(Boolean) as string[];
      const names = asked.length > 1 ? `${asked.slice(0, -1).join(', ')} and ${asked[asked.length - 1]}` : asked[0];
      return this.withTheDirectionQuestionWaiting(organizationId, who, rules(lane, text(`The direction is set, and everybody here can read it on the Direction page. ${names ? `${names} ${asked.length > 1 ? 'are' : 'is'} asked to agree to what it means for ${asked.length > 1 ? 'their teams' : 'the team'}.` : WHO_MUST_AGREE_QUESTION}`)));
    } catch (e: any) {
      await letGo('DROPPED');
      if (typeof e?.status === 'number' && e.status < 500 && e?.message) return rules(lane, text(e.message));
      this.logger.warn(`The company direction, said by talking, stopped: ${e?.message ?? e}`);
      return rules(lane, text('I could not set the direction just now. Nothing has changed.'));
    }
  }

  /**
   * AN AGREEMENT TO THE DIRECTION, SAID IN ASK (20-day run, retest 11, D-07-R11-02). Riaan wrote "On Thandiwe's direction, I'm happy to sign.
   * For GL it means ... Please record that as my agreement." and was thanked while nothing was kept. The model reads which of the entries
   * waiting for him he means and what it means in his own words; it is said back, and only his yes keeps it, through the Direction page's own
   * writer (DirectionService.approve), so the page, Today and every count read it.
   */
  private async agreeingToTheDirection(organizationId: string, who: string | null, userId: string | null, message: string): Promise<Reply> {
    const lane = 'agree_to_the_direction';
    if (!who || !userId) return rules(lane, text('I cannot do that without knowing who you are.'));
    const page = await this.theDirectionPage(organizationId, userId);
    if (!page?.direction) return rules(lane, text('There is no company direction here yet, so there is nothing to agree to.'));
    const yours: any[] = (page.direction.teams ?? []).filter((t: any) => t.youLeadIt);
    const waiting = yours.filter((t) => !t.approved);
    const forWhat = (t: any) => (t.for === 'person' ? 'you' : t.title);
    if (!waiting.length) {
      return rules(lane, text(yours.length ? `You have already agreed to what the direction means for ${yours.map(forWhat).join(' and ')}. Nothing else on it waits for you.` : 'You are not one of the people asked to agree to the company direction, so nothing on it waits for your agreement.'));
    }
    const out: any = await Promise.resolve((this.engine as any).extract?.(
      'Somebody is agreeing to what their company\'s new direction means for them. Say which of the entries below they agree to, and what they said it means, in their own words as they wrote them, without a greeting or a request to record it. Leave the meaning empty when they did not say what it means. Then give each thing they said their team will do, stop or carry on with as a line of the team\'s brief, every number and date as they wrote it. Give no line for anything they did not say.',
      [{ role: 'user', content: `Entries waiting for their agreement:\n${waiting.map((t, i) => `${i + 1}. What it means for ${t.for === 'person' ? 'their own work' : t.title}${t.written ? `, written as "${t.says}"` : ', not written yet'}`).join('\n')}\n\nWhat they said: ${String(message).slice(0, 1500)}` }],
      { name: 'their_agreement', description: 'Which entry they agree to, and what it means in their words.', input_schema: { type: 'object', properties: { entry: { type: 'integer' }, means: { type: 'string' }, brief: { type: 'array', items: { type: 'object', properties: { verb: { type: 'string', enum: ['Start', 'Continue', 'Stop'] }, what: { type: 'string', description: 'What it is, worded to follow the verb, such as "signing 200,000 dollars of new work by June".' } }, required: ['verb', 'what'] } } }, required: ['entry', 'means', 'brief'] } },
      { fast: true, temperature: 0 },
    )).catch(() => null);
    const t = waiting[(Number.isInteger(out?.entry) && out.entry >= 1 && out.entry <= waiting.length ? out.entry : 1) - 1];
    const means = String(out?.means ?? '').trim().slice(0, 600);
    const said = means ? `in your words, “${means.replace(/[.]+$/, '')}”` : t.written ? `as it is written, “${String(t.says).replace(/[.]+$/, '')}”` : 'with nothing written yet about what it means';
    /* THEIR WORDS ARE THE TEAM'S BRIEF (Busara demo, B8.2: each director writes and approves the team's brief): each line said back as the team will
       read it, and written and approved by the same yes. A person asked by name has no team, so there is no brief. */
    const brief = t.for === 'person' ? [] : ((Array.isArray(out?.brief) ? out.brief : []) as any[])
      .map((i) => ({ verb: String(i?.verb ?? '') as ABriefVerb, what: String(i?.what ?? '').trim().slice(0, 200) })).filter((i) => ['Start', 'Continue', 'Stop'].includes(i.verb) && i.what);
    const say = `You agree to what the direction means for ${forWhat(t)}, ${said}.${brief.length ? ` The brief for ${t.title} will say this. ${theBriefInSentences(brief)} Shall I keep your agreement, and the brief as approved by you?` : ' Shall I keep this as your agreement?'}`;
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: DIRECTION_AGREE_KIND, summary: say, payload: { key: t.key, means: means || null, ...(brief.length ? { brief } : {}) } as never } });
    return rules(lane, text(say), { type: 'proposal', proposalId: proposal.id, summary: say });
  }

  private async resolveParkedAgreeToTheDirection(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const lane = 'agree_to_the_direction';
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules(lane, text('All right. I have not kept your agreement. It still waits for you on the Direction page.'));
    }
    const p = (parked.payload ?? {}) as { key?: string; means?: string | null; brief?: { verb: ABriefVerb; what: string }[] };
    const userId = await this.signedInAs(organizationId, who);
    try {
      if (!userId) throw Object.assign(new Error('I cannot do that without knowing who you are.'), { status: 403 });
      const direction = new DirectionService(this.prisma as any);
      const reader = await this.theDirectionsReader(organizationId, userId);
      if (p.brief?.length) await direction.setBrief(reader, String(p.key ?? ''), { items: p.brief });
      const page: any = await direction.approve(reader, String(p.key ?? ''), p.means ? { means: p.means } : {});
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      const t = (page?.direction?.teams ?? []).find((x: any) => x.key === p.key);
      return rules(lane, text(`I have kept it. You have agreed to what the direction means for ${t?.for === 'person' ? 'you' : t?.title ?? 'you'}, and ${p.brief?.length ? 'the brief is written and approved by you. The Direction page shows both.' : 'the Direction page shows it.'}`));
    } catch (e: any) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      if (typeof e?.status === 'number' && e.status < 500 && e?.message) return rules(lane, text(`I have not kept it. ${e.message}`));
      this.logger.warn(`An agreement to the direction, said by talking, stopped: ${e?.message ?? e}`);
      return rules(lane, text('I could not keep your agreement just now. Nothing has changed.'));
    }
  }

  /** Where an answer about the direction asked her who must agree, her next words are read as the answer (D-07-05). */
  private async withTheDirectionQuestionWaiting(organizationId: string, who: string | null, reply: Reply): Promise<Reply> {
    const asked = who && reply.blocks.some((b: any) => typeof b?.body === 'string' && b.body.includes(WHO_MUST_AGREE_QUESTION));
    if (asked) await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who!, kind: DIRECTION_WHO_AGREES_ASK_KIND, summary: WHO_MUST_AGREE_QUESTION, payload: {} as never } }).catch(() => undefined);
    return reply;
  }

  /** Being taken through connecting a platform. An admin only, as on the Integrations page; nothing is written and no address is ever asked for here. */
  private async connectingAPlatform(organizationId: string, userId: string | null, message: string): Promise<Reply> {
    const lane = 'connect_a_platform';
    if (!userId) return rules(lane, text(NO_SIGN_IN_FOR_A_HISTORY));
    const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null);
    /* WhatsApp for everyone is part of the plan: a member asking for it is answered with the plan and who may change it, never told about
       connecting Slack or Teams (D-18-08). */
    if (m?.role !== 'ADMIN' && whichPlatform(message) === 'whatsapp') return this.aQuestionAnsweredFromTheDocuments(organizationId, null, userId, null, message);
    if (m?.role !== 'ADMIN') return rules(lane, whyNot(ONLY_AN_ADMIN_CONNECTS));
    const rows: any[] = await Promise.resolve((this.prisma as any).workspaceNotifier?.findMany?.({ where: { organizationId }, select: { kind: true, enabled: true, lastError: true } })).catch(() => []) ?? [];
    return rules(lane, text(connectingSaid(rows, whichPlatform(message))));
  }

  /**
   * The role map, read to an admin by asking. The map's own service decides who may read it; nothing is changed here, as on the page. A
   * question about it is answered from it, as Ask answers any question (theRoleMapTheyMayRead): "has Peter answered the role questions, and
   * what did he say he owns?" is told about Peter, not read the whole map (D-16-R6-03).
   */
  private async theRoleMapAsked(organizationId: string, who: string | null, userId: string | null, message: string): Promise<Reply> {
    const lane = 'role_map';
    if (!userId) return rules(lane, text(NO_SIGN_IN_FOR_A_HISTORY));
    if (!this.roleMap) return rules(lane, whyNot('The role map is not switched on for your organisation.'));
    try {
      const map = await this.roleMap.board({ userId, organizationId });
      if (ASKS_TO_CHANGE_THE_MAP.test(message)) return rules(lane, whyNot(THE_MAP_IS_NOT_CHANGED_HERE), text(theRoleMapSaid(map)));
      return { ...(await this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message)), lane };
    } catch (err: any) {
      /* Switched off is not a failure to read (Hafsah's run, 20 November 2026: Grace was told "I could not read the role map just now"). Only an admin reaches the map, so she is offered to switch it on. */
      if ((err?.status === 404 || err?.name === 'NotFoundException') && /not switched on/i.test(String(err?.message ?? ''))) {
        return rules(lane, whyNot('The role map is not switched on yet. Tell me "switch on the role map" and I will switch it on once you say yes.'));
      }
      const refused = theSuiteRefusal(err);
      if (!refused) throw new NotReachedNow('The role map');
      return rules(lane, whyNot(refused));
    }
  }

  /** One sentence to add when something is asked of a person who is off in the next two weeks, for an admin or a lead who may already read the leave board. Empty otherwise. */
  private async anAwayNoteFor(organizationId: string, userId: string, name: string): Promise<string> {
    try {
      if (!this.leave) return '';
      const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null);
      if (m?.role !== 'ADMIN' && m?.role !== 'LEAD') return '';
      const board = await this.leave.board({ userId, organizationId }).catch(() => null);
      if (!board) return '';
      const from = new Date().toISOString().slice(0, 10);
      const to = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
      return anAwayNote(name, board.off.filter((o: any) => o.startsOn <= to && o.endsOn >= from));
    } catch { return ''; }
  }

  private async whoIsAway(organizationId: string, userId: string | null, subject: string): Promise<Reply> {
    const lane = 'who_is_away';
    if (!userId) return rules(lane, text(NO_SIGN_IN_FOR_YOUR_QUESTION));
    /* The period in her own words, a month included, read from the whole question (D-13-09). */
    const asked = thePeriodAskedAbout(subject, new Date());
    /* A question that names no days of its own, asked beside a leave decision, is about that request's days (D-13-R3-03). */
    const inFront = theDaysInFront();
    const window = inFront && asked.said === theDaysAskedAbout('', new Date()).said
      ? { from: new Date(`${inFront.startsOn}T00:00:00Z`), to: new Date(`${inFront.endsOn}T00:00:00Z`), said: inFront.startsOn === inFront.endsOn ? `on ${saidAsADay(inFront.startsOn)}` : `from ${saidAsADay(inFront.startsOn)} to ${saidAsADay(inFront.endsOn)}` }
      : asked;
    /* Who is off at the same time is said whenever two or more are off, however the question was put (D-13-R4-03). */
    const said = (rows: AwayRow[], scope: Parameters<typeof whoIsAwaySaid>[2]) => [whoIsAwaySaid(rows, window, scope), theClashesSaid(rows)].filter(Boolean).join(' ');
    const reader = { userId, organizationId };
    const touched = async (off: AwayRow[]) => [await whatTheirLeaveTouches(this.prisma, { organizationId, userId, off, day: (d) => whenItWas(d, 'dayAndMonthLong') }).catch(() => '')].filter(Boolean).map((t) => text(t));
    const overlaps = (r: { startsOn: string; endsOn: string }) => r.startsOn <= window.to.toISOString().slice(0, 10) && r.endsOn >= window.from.toISOString().slice(0, 10);
    if (!this.leave) return rules(lane, whyNot(LEAVE_IS_OFF_FOR_YOUR_QUESTION));
    const m = await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null);
    if (m?.role === 'ADMIN' || m?.role === 'LEAD') {
      /* The period she asked about is the one read, so a question about February reaches February (D-13-R2-02). */
      const board = await this.leave.board(reader, new Date(), { from: window.from, to: window.to }).catch(() => null);
      if (!board) return rules(lane, whyNot(LEAVE_IS_OFF_FOR_YOUR_QUESTION));
      const rows: AwayRow[] = board.off.filter(overlaps).map((o) => ({ name: o.name, startsOn: o.startsOn, endsOn: o.endsOn, standIn: o.standIn ?? null }));
      return rules(lane, text(said(rows, m.role === 'ADMIN' ? 'everyone' : 'your team')), ...(await touched(rows)));
    }
    const mine = await this.leave.mine(reader).catch(() => null);
    /* Leave switched off for a member is said as it is for a lead, not as "no team" (privacy sweep finding 6). */
    if (!mine && m?.role === 'MEMBER') return rules(lane, whyNot(LEAVE_IS_OFF_FOR_YOUR_QUESTION));
    const rows: AwayRow[] = (mine?.requests ?? []).filter((r) => r.status === 'approved' && overlaps(r)).map((r) => ({ name: 'You', startsOn: r.startsOn, endsOn: r.endsOn }));
    /*
     * A MEMBER ALSO READS THEIR TEAMMATES' APPROVED LEAVE, dates only (decision 93, row 25). The reader's team is the staff
     * directory's department; where they have none, or they are a guest, the answer is what it was: their own leave only.
     */
    const team = m?.role === 'MEMBER' ? await Promise.resolve().then(() => this.leave!.teammatesOff(reader)).catch(() => null) : null;
    if (team) {
      const theirs: AwayRow[] = team.filter(overlaps);
      return rules(lane, text(said([...rows, ...theirs].sort((a, b) => a.startsOn.localeCompare(b.startsOn)), 'your team')), ...(await touched(theirs)));
    }
    /* A member with no department has no team, and says so plainly; a guest is only ever told their own leave (decision 75, item 28). */
    return rules(lane, text(whoIsAwaySaid(rows, window, m?.role === 'MEMBER' ? 'no team' : 'you')));
  }

  /** Whether anything waits for this person to approve or decline. The WhatsApp router asks, so a decision is never taken into a check-in. */
  async somethingWaitsForYouToDecide(organizationId: string, personId: string): Promise<boolean> {
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { linkedUserId: true, email: true } }).catch(() => null);
    const userId = await theirSignIn(this.prisma, organizationId, me).catch(() => null);
    return !!userId && (await this.waitingForYouToDecide(organizationId, userId)).length > 0;
  }

  /**
   * THE QUESTION WAITING FOR THIS PERSON'S ANSWER (decision 85, build step 7), for the WhatsApp router:
   * the latest question whoever decides one of their own requests asked them, while that request
   * still waits and the question is not answered. Only their own; never anybody else's. Null when none
   * waits. Never throws.
   */
  async aQuestionWaitsForYourAnswer(organizationId: string, personId: string): Promise<AQuestionWaiting | null> {
    try {
      const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { linkedUserId: true, email: true } });
      const userId = await theirSignIn(this.prisma, organizationId, me).catch(() => null);
      const table = (this.prisma as any).suiteQuestion;
      if (!userId || !table?.findMany) return null;
      const open = await table.findMany({ where: { organizationId, toUserId: userId, answer: null }, orderBy: { askedAt: 'desc' }, take: 5 });
      for (const q of open ?? []) {
        const reader = { userId, organizationId };
        if (q.suite === 'leave' && this.leave) {
          const waiting = await Promise.resolve(this.leave.questionWaitingFor?.(reader, q.ref)).catch(() => null);
          if (waiting) return { id: q.id, suite: 'leave', ref: q.ref, askedBy: waiting.askedBy, about: 'your leave' };
        }
        if (q.suite === 'spend' && this.spending) {
          const waiting = await Promise.resolve(this.spending.questionWaitingFor?.(reader, q.ref)).catch(() => null);
          if (waiting) return { id: q.id, suite: 'spend', ref: q.ref, askedBy: waiting.askedBy, about: 'your request to spend' };
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * THE PERSON SAID YES, THIS IS MY ANSWER, ON WHATSAPP (decision 85, build step 7). Sent through the
   * suite's own code, which checks again that the question is theirs and still waiting, and tells
   * whoever asked. Returns what the person reads.
   */
  async answerAQuestionOnWhatsApp(organizationId: string, personId: string, questionId: string, answer: string): Promise<string> {
    const waiting = await this.aQuestionWaitsForYourAnswer(organizationId, personId);
    if (!waiting || waiting.id !== questionId) return NO_QUESTION_WAITING;
    const none = noQuestionWaiting(waiting.suite);
    const typed = (answer ?? '').trim();
    if (!typed) return none;
    if (typed.length > LONGEST) return QUESTION_REFUSED.tooLong;
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { linkedUserId: true, email: true } });
    const userId = await theirSignIn(this.prisma, organizationId, me).catch(() => null);
    try {
      const answering = waiting.suite === 'spend' ? this.spending : this.leave;
      if (!userId || !answering) throw new Error(none);
      await answering.answerAQuestion({ userId, organizationId }, waiting.ref, typed);
      return anAnswerSent(waiting.askedBy, waiting.suite);
    } catch (err: any) {
      const why = whatAPersonMayReadOf(err, none);
      return why === none || why === QUESTION_REFUSED.nothingToAnswer ? none : `I could not send it. ${why}`;
    }
  }

  /**
   * "APPROVE", "DECLINE OMAR'S SPENDING" (decision 82, item 1). Narrowed by the first name and the kind
   * said in the reply; with one left it is said back ("You are approving Amina's leave from ... Is that
   * right?") and parked; with more, the person is asked which. Null when nothing waits and the
   * message said more than the decision, so the other lanes answer it.
   */
  /** Finance's own service (the-spending-for-finance.service.ts), found when it is needed, as the users service is. */
  private async theFinanceDesk(): Promise<any | null> {
    if (!this.moduleRef) return null;
    const { SpendingForFinanceService } = await import('../suites/the-spending-for-finance.service');
    try { return this.moduleRef.get(SpendingForFinanceService, { strict: false }); } catch { return null; }
  }

  /**
   * A HUMAN COACH, ASKED FOR IN ASK (20-day run, D-12-07). Lilian's "I would like to talk to a human coach about leading this team." got "I have
   * no details of a human coach or a way to arrange one", while the coaching form's request (CoachService.request, POST /coach/request) already
   * stores a request and tells the Groundwork team who arrange coaching. Her words are said back with the address they will write to, and on
   * her yes they go to that same store. No coach is named or promised: the Groundwork team writes to her.
   */
  private async aCoachAskedFor(organizationId: string, who: string, userId: string | null, message: string): Promise<Reply> {
    const lane = 'ask_for_a_coach';
    const me: any = userId ? await Promise.resolve(this.prisma.user.findUnique({ where: { id: userId }, select: { firstName: true, lastName: true, email: true } })).catch(() => null) : null;
    const email = String(me?.email ?? '').trim();
    if (!email) return rules(lane, text('The Groundwork team arranges coaching with a human coach. I can pass your request on once you have signed in, so they know where to write to you.'));
    const org: any = await Promise.resolve(this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } })).catch(() => null);
    const words = tidy(message).slice(0, 600) || 'I would like to talk to a human coach.';
    const request: ACoachRequest = { name: `${me?.firstName ?? ''} ${me?.lastName ?? ''}`.trim() || email, orgName: String(org?.name ?? '').trim(), email, words };
    const say = `I can pass this to the Groundwork team, who arrange coaching with a human coach. I would send them what you wrote, "${words.replace(/[.!\s]+$/, '')}", and they will write to you at ${email} to agree a time. Shall I send it? Nothing is sent until you say yes.`;
    const row = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: COACH_REQUEST_KIND, summary: say, payload: request as never }, select: { id: true } });
    return { lane, composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
  }

  /** The yes: the request goes to the coaching form's own store, which tells the Groundwork team and emails the person that it arrived. */
  private async aCoachRequestSent(r: ACoachRequest): Promise<string> {
    try {
      if (!this.moduleRef) throw new Error('');
      const { CoachService } = await import('../coach/coach.service');
      const coach: any = this.moduleRef.get(CoachService, { strict: false });
      await coach.request({ name: r.name, orgName: r.orgName || 'their organisation', email: r.email, intention: `${r.name} asked in Groundwork's assistant for a human coach. In their words: ${r.words}` });
      return `I have sent your request to the Groundwork team, who arrange coaching. They will write to you at ${r.email} to agree a time, and an email saying your request has arrived is on its way to you now.`;
    } catch (err: any) {
      const why = String(err?.response?.message ?? err?.message ?? '').trim();
      return `I could not send your request${why ? `, because ${why.charAt(0).toLowerCase()}${why.slice(1).replace(/[.\s]+$/, '')}` : ''}. Nothing was sent. You can ask me again in a moment.`;
    }
  }

  /** The approved requests to spend waiting for this reader to pay, as finance's own read serves them: none for anybody it refuses. */
  private async waitingForYouToPay(organizationId: string, userId: string): Promise<{ ref: string; firstName: string; thing: string; checked: boolean; needs: string[]; given: string[] }[]> {
    const desk = await this.theFinanceDesk();
    const view: any = desk ? await desk.view({ userId, organizationId }).catch(() => null) : null;
    return ((view?.toPay ?? []) as any[]).map((r) => {
      const firstName = String(r.name ?? '').split(/\s+/)[0] || 'Somebody';
      return { ref: r.id, firstName, thing: `${whose(firstName)} request to spend ${spendInWords(Number(r.amount), view.currency ?? null, String(r.what ?? ''))}`, checked: !!r.checked, needs: r.evidenceNeeded ?? [], given: r.evidenceGiven ?? [] };
    });
  }

  /** The day a payment is recorded for: today, as finance's service counts days. */
  private paidToday(): { on: string; said: string } {
    const now = theQuietHoursNow();
    return { on: now.toISOString().slice(0, 10), said: now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '') };
  }

  /**
   * A REQUEST TO SPEND MARKED PAID, SAID IN ANY WORDS (20-day run, day 01, D-032). The model read which approved request was meant and whether a
   * receipt or quote was had (theDraftOf); it is said back, and on the yes finance's own service checks again that this reader may, and writes it.
   */
  private async proposeAPayment(organizationId: string, who: string, userId: string, draft: TheDraft): Promise<Reply> {
    const lane = 'decide_a_request';
    const toPay = await this.waitingForYouToPay(organizationId, userId);
    if (!toPay.length) return rules(lane, text(NOTHING_TO_PAY));
    const one = toPay.find((p) => p.ref === draft.which) ?? (toPay.length === 1 ? toPay[0] : null);
    if (!one) return rules(lane, text(whichToPay(toPay.map((p) => p.thing))));
    const evidence = draft.evidence && one.needs.includes(draft.evidence) && !one.given.includes(draft.evidence) ? draft.evidence : null;
    /* The receipt or payment number they gave is kept with the payment, whether or not the rules asked for a receipt (D-055). */
    const reference = draft.reference ?? null;
    /* The budget line they gave is kept too, so all they said reaches the payment (D-14-06). */
    const code = draft.code ?? null;
    const say = aPaymentSaidBack(one.thing, this.paidToday().said, { checked: one.checked, evidence, reference, code });
    const row = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: 'request_decision', summary: say, payload: { request: { kind: 'spend', ref: one.ref, personUserId: null, firstName: one.firstName, what: one.thing, thing: one.thing }, outcome: 'paid', evidence, reference, code } as never },
      select: { id: true },
    });
    return { lane, composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
  }

  /** The payment, on the yes: checked if it was not, the receipt or quote noted, then paid, each by finance's own service. Says only what was written. */
  private async aPaymentDone(organizationId: string, userId: string, request: AWaitingDecision, evidence: 'receipt' | 'quote' | null, reference: string | null = null, code: string | null = null): Promise<string> {
    const desk = await this.theFinanceDesk();
    const reader = { userId, organizationId };
    const day = this.paidToday();
    const done = { checked: false, evidence: null as 'receipt' | 'quote' | null, paid: false, reference: null as string | null, code: null as string | null };
    try {
      if (!desk) throw new Error(NOTHING_TO_PAY);
      const still = (await this.waitingForYouToPay(organizationId, userId)).find((p) => p.ref === request.ref);
      if (!still) throw new Error(NOTHING_TO_PAY);
      if (!still.checked) { await desk.verify(reader, request.ref, theQuietHoursNow()); done.checked = true; }
      if (evidence && !still.given.includes(evidence)) { await desk.evidenceGiven(reader, request.ref, evidence, theQuietHoursNow()); done.evidence = evidence; }
      if (code) { await desk.code(reader, request.ref, code); done.code = code; }
      await desk.paid(reader, request.ref, day.on, theQuietHoursNow(), reference);
      done.paid = true;
      done.reference = reference;
      return aPaymentRecorded(request.thing, day.said, done, null);
    } catch (err: any) {
      return aPaymentRecorded(request.thing, day.said, done, String(err?.response?.message ?? err?.message ?? '') || null);
    }
  }

  private async proposeADecision(organizationId: string, who: string, userId: string, message: string, outcomeAlreadySaid?: ReturnType<typeof aDecisionIn>, answeringWhich = false, meant?: TheDraft): Promise<Reply | null> {
    const outcome = (aDecisionIn(message) ?? outcomeAlreadySaid)!;
    const all = await this.waitingForYouToDecide(organizationId, userId);
    /*
     * A message that opens with "approve" or "decline" is a decision, never the sender's own request (polish round 1, 26 October
     * 2026): Grace's "Decline Peter's leave because Friday 23 October is the day the 60 units arrive" found nothing waiting for
     * her, fell through to the leave lane, and was read as Grace asking for Friday off herself.
     */
    if (!all.length) return this.nothingFiledToDecide(organizationId, who, userId, message, outcome);
    const said = message.toLowerCase();
    /* "peters leave" names Peter as well as "Peter's leave" does. */
    const byName = all.filter((r) => r.firstName && new RegExp(`\\b${r.firstName.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:['\u2019]?s)?\\b`).test(said));
    const named = byName.length ? byName : all;
    const kinds = { leave: /\b(leave|time off|days? off)\b/, hours: /\b(hours?|time ?sheets?)\b/, spend: /\b(spend|spending|money|budget|expense)\b/, seat: /\b(seats?|let (?:\w+ )?in|place|join(?:ing)?|them)\b/ };
    const byKind = named.filter((r) => r.kind !== 'check-in' && kinds[r.kind].test(said));
    /* The one the model already read from every kind of waiting item, check-ins waiting to be accepted included, when it read one (D-169). */
    const read = meant?.which ? all.filter((r) => r.ref === meant.which) : [];
    /* Several check-ins waiting to be accepted, named together ("Accept both check-ins"), are one decision with one yes. Check-ins only: money, leave, hours and seats are each decided on their own. */
    const together = (d?: TheDraft) => { const rs = all.filter((r) => d?.whichOnes?.includes(r.ref)); return rs.length > 1 && rs.every((r) => r.kind === 'check-in') ? rs : null; };
    let several = together(meant);
    let left = read.length === 1 ? read : byKind.length ? byKind : named;
    let draft: TheDraft | null = null;
    const theDraft = async () => (draft ??= await this.theDraftOf(message, userId, organizationId).catch(() => ({} as TheDraft)));
    /*
     * A DECISION NAMES A REQUEST THAT EXISTS (D-14-05, D-14-R2-02). Felix's "Please approve my own request for the Kampala donor meeting
     * travel, 1,200,000" named nobody on his list, so the list itself was taken, and with one on it he was offered Gloria's venue hire. Which
     * one is meant, where no name or reading picked it, is read by the model from the list, and must be in it (round 2, T1). Where the message
     * describes a request (an amount, what it is for, days) and the model finds none of the waiting ones in it, nothing is offered: it is said
     * plainly that no such request waits for this reader. Only a bare "approve it" still takes the one that waits.
     */
    if (!several && read.length !== 1 && (left.length > 1 || !byName.length)) {
      const d = await theDraft();
      several = together(d);
      const picked = d.which ? left.filter((r) => r.ref === d.which) : [];
      if (picked.length === 1) left = picked;
      else if (!several && !byName.length && (d.amount || d.purpose || d.startsOn)) return rules('decide_a_request', text(noSuchRequestWaits(outcome, all.map((r) => r.thing))));
    }
    if (several) {
      const say = severalCheckInsSaidBack(several, outcome);
      const row = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: 'request_decision', summary: say, payload: { requests: several, outcome } as never }, select: { id: true } });
      return { lane: 'decide_a_request', composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
    }
    if (left.length > 1 && answeringWhich) return null;
    if (left.length > 1) {
      /* Asked which, and the next message is read as the answer, so "approve it" then "peters leave" is one decision. */
      const asks = whichDecision(left);
      await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: WHICH_DECISION_KIND, summary: asks, payload: { outcome } as never }, select: { id: true } });
      return rules('decide_a_request', text(asks));
    }
    const r = left[0];
    if (r.kind === 'hours' && outcome === 'declined') return rules('decide_a_request', text(HOURS_ARE_NOT_DECLINED(r.firstName)));
    /* A reason given with a declined leave is said back, and told to the person (decision 85, build step 7). It is the model's reading of why,
       never the words after a comma: Clare's "Please decline it." was told to the person as part of her reason (retest 31, D-13-R31-01). */
    const reason = outcome === 'declined' && (r.kind === 'leave' || r.kind === 'spend') ? (await theDraft()).reason ?? null : null;
    const say = reason ? aDeclineWithAReasonSaidBack(r.thing, r.firstName, reason) : aDecisionSaidBack(r, outcome);
    const row = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: 'request_decision', summary: say, payload: { request: r, outcome, ...(reason ? { reason } : {}) } as never },
      select: { id: true },
    });
    return { lane: 'decide_a_request', composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
  }

  /**
   * AN APPROVAL ASKED FOR WITH NOTHING FILED (channels month, run 6, R6-18). Nothing is approved without a request: what was asked for is
   * named (the amount the model read, and whoever on the list was named), and the step that exists is said. Where spending requests are
   * off and this reader may switch them on, the set-up starts here, as leave's does (leaveFromADraft).
   */
  private async nothingFiledToDecide(organizationId: string, who: string, userId: string, message: string, outcome: 'approved' | 'declined'): Promise<Reply> {
    const lane = 'decide_a_request';
    const draft: TheDraft = await this.theDraftOf(message, userId, organizationId).catch(() => ({}));
    const words = new Set(message.toLowerCase().split(/[^\p{L}'’-]+/u));
    const others: any[] = (await Promise.resolve().then(() => this.prisma.person.findMany({ where: { organizationId, active: true, NOT: { externalId: who } }, select: { givenName: true, displayName: true }, take: 500 })).catch(() => [])) ?? [];
    const firstName = others.map((p) => String(p.givenName || String(p.displayName ?? '').split(/\s+/)[0] || '').trim()).find((n) => n && words.has(n.toLowerCase())) ?? null;
    const org: any = await Promise.resolve().then(() => this.prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } })).catch(() => null);
    const said = { amount: draft.amount ?? null, currency: draft.currency ?? null, firstName, organisation: org?.name ?? null };
    if (outcome === 'declined' || !said.amount) return rules(lane, text(nothingFiledToDecide(said, outcome, 'ready')));
    /*
     * HIS GO-AHEAD CAN STILL REACH THE PERSON HE NAMED (channels month, run 11, R11-8). Amani's "Approve the 84,000 for the pickup. Zawadi can pay
     * it today." found no request to approve, and Zawadi, who raised the invoice in her check-in, heard nothing. No approval is recorded, because
     * money is approved only on a request; his words to her are said back and wait for a yes, by the one road every message takes. One question in
     * a reply: where the message waits, the step for spending requests is said, and setting them up is not asked beside it.
     */
    const back = firstName && this.executive ? await this.executive.aCarry({ organizationId, userId, message, oneOfSeveral: true }).catch(() => null) : null;
    const reply = await this.whetherSpendingCanBeApproved(organizationId, who, userId, said, outcome, !!back);
    return back ? { ...reply, lane: 'a_message_carried', blocks: [...reply.blocks, text(back)] } : reply;
  }

  /** What is said about approving money where nothing was filed: the step that exists, and the offer to set spending requests up where it is theirs to. */
  private async whetherSpendingCanBeApproved(organizationId: string, who: string, userId: string, said: Parameters<typeof nothingFiledToDecide>[0], outcome: 'approved' | 'declined', somethingElseIsAsked: boolean): Promise<Reply> {
    const lane = 'decide_a_request';
    const spend: any = await Promise.resolve((this.prisma as any).organizationSuite?.findUnique?.({ where: { organizationId_suite: { organizationId, suite: 'spend' } }, select: { isOn: true } })).catch(() => null);
    if (spend?.isOn) return rules(lane, text(nothingFiledToDecide(said, outcome, 'ready')));
    if (somethingElseIsAsked || !(await this.maySetUpHere(organizationId, userId, 'spend'))) return rules(lane, text(nothingFiledToDecide(said, outcome, 'no approver yet')));
    /* Offered for a yes: the yes starts the spending set-up, which asks who approves (doItForYou, set_up_a_suite). */
    const asks = nothingFiledToDecide(said, outcome, 'no approver yet, and you may choose one');
    const proposal = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: DO_IT_FOR_YOU_KIND, summary: asks, payload: { key: 'set_up_a_suite', suite: 'spend' } as never } });
    return { lane, composedBy: 'rules', blocks: [text(asks), { type: 'proposal', proposalId: proposal.id, summary: asks }] };
  }

  /** The approver's question about a request, said back before it goes. Null when what was written is not about a request waiting for them. */
  private async proposeAQuestionAboutARequest(organizationId: string, who: string, userId: string, asked: { name: string | null; kind: 'leave' | 'spend' | 'hours' | null; question: string }): Promise<Reply | null> {
    const lane = 'decide_a_request';
    /* Questions go to a person who asked for something; somebody waiting to be let in asked for nothing. */
    const all = (await this.waitingForYouToDecide(organizationId, userId)).filter(aSuitesRequest);
    if (!all.length) return asked.name || asked.kind ? rules(lane, text(NOTHING_TO_ASK_ABOUT)) : null;
    const byName = asked.name ? all.filter((r) => r.firstName?.toLowerCase() === asked.name!.toLowerCase()) : all;
    if (asked.name && !byName.length) return null;
    const byKind = asked.kind ? byName.filter((r) => r.kind === asked.kind) : byName;
    const left = byKind.length ? byKind : byName;
    if (left.length > 1) return rules(lane, text(WHICH_REQUEST_TO_ASK_ABOUT(left)));
    const r = left[0];
    if (r.kind === 'hours') return rules(lane, text(HOURS_TAKE_NO_QUESTION(r.firstName)));
    if (asked.question.length > LONGEST_QUESTION) return rules(lane, text(QUESTION_REFUSED.tooLong));
    const say = aQuestionSaidBack(r, asked.question);
    const row = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: 'request_question', summary: say, payload: { request: r, question: asked.question } as never },
      select: { id: true },
    });
    return { lane, composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
  }

  /**
   * "I HAVE A QUESTION FOR AMANI ABOUT HER LEAVE REQUEST" (release test of 22 November 2026, #56). Wairimu read "there is no information about a
   * leave request for Amani Wekesa on record" while that request waited for her. A question already written is said back as before; with none
   * yet, the request is named, from what waits for this reader, and the question is asked for. Nothing is sent without her yes.
   */
  private async aQuestionAboutARequestWanted(organizationId: string, who: string, userId: string, message: string): Promise<Reply> {
    const asked = aQuestionAskedAboutARequest(message);
    const said = asked ? await this.proposeAQuestionAboutARequest(organizationId, who, userId, asked) : null;
    if (said) return said;
    const lane = 'decide_a_request';
    /* A question goes to the person who asked for something; somebody waiting to be let in asked for nothing, so is not asked about here. */
    const all = (await this.waitingForYouToDecide(organizationId, userId).catch(() => [] as AWaitingDecision[])).filter(aSuitesRequest);
    if (!all.length) return rules(lane, text(NOTHING_TO_ASK_ABOUT));
    /* Whose request, by the first names of the people whose requests wait for this reader, and which kind, where the message says. */
    const words = new Set(message.toLowerCase().split(/[^\p{L}'’-]+/u));
    const byName = all.filter((r) => r.firstName && words.has(r.firstName.toLowerCase()));
    const suite = whichSuite(message);
    const kind = suite === 'time' ? 'hours' : suite;
    const byKind = kind ? (byName.length ? byName : all).filter((r) => r.kind === kind) : [];
    const left = byKind.length ? byKind : byName.length ? byName : all;
    if (left.length > 1) return rules(lane, text(WHICH_REQUEST_TO_ASK_ABOUT(left)));
    return rules(lane, text(left[0].kind === 'hours' ? HOURS_TAKE_NO_QUESTION(left[0].firstName) : WHAT_IS_YOUR_QUESTION(left[0])));
  }

  /** The yes: the question goes through the boards' own `askAQuestion`, which checks again that this reader decides it, and tells the person. */
  private async resolveParkedRequestQuestion(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const { request, question } = (parked.payload ?? {}) as { request: AWaitingRequest; question: string };
    if (decision === 'decline' || !request?.ref) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('decide_a_request', text(request?.ref ? aQuestionNotSent(request) : NOTHING_TO_ASK_ABOUT));
    }
    const me = await this.theSignInOf(organizationId, who);
    let reply: string;
    try {
      const asking = request.kind === 'spend' ? this.spending : this.leave;
      if (!me.linkedUserId || !asking) throw new Error(NOTHING_TO_ASK_ABOUT);
      await asking.askAQuestion({ userId: me.linkedUserId, organizationId }, request.ref, question);
      reply = aQuestionSent(request);
    } catch (err: any) {
      const why = whatAPersonMayReadOf(err, NOTHING_TO_ASK_ABOUT);
      reply = why === NOTHING_TO_ASK_ABOUT ? why : `I could not send it. ${why}`;
    }
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    return rules('decide_a_request', text(reply));
  }

  /**
   * THE APPROVER'S YES, THROUGH THE BOARDS' OWN CODE (decision 82, item 1). `decide` and `approve`
   * check again that this reader is the one who approves and that it is still waiting, and tell the
   * person what was decided. A no changes nothing.
   */
  private async resolveParkedDecision(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (parked.payload?.requests?.length) return this.resolveSeveralCheckIns(organizationId, who, parked, decision);
    const { request, outcome, reason, evidence, reference, code } = (parked.payload ?? {}) as { request: AWaitingDecision; outcome: 'approved' | 'declined' | 'paid'; reason?: string; evidence?: 'receipt' | 'quote' | null; reference?: string | null; code?: string | null };
    if (decision === 'decline' || !request?.ref) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('decide_a_request', text(!request?.ref ? NOTHING_TO_DECIDE : outcome === 'paid' ? 'All right. I have not marked it paid.' : aDecisionNotMade(request)));
    }
    const me = await this.theSignInOf(organizationId, who);
    /* Finance's step (D-032): its own service checks who may, and what is said is what it wrote. */
    if (outcome === 'paid') {
      const said = me.linkedUserId ? await this.aPaymentDone(organizationId, me.linkedUserId, request, evidence ?? null, reference ?? null, code ?? null) : NOTHING_TO_PAY;
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      return rules('decide_a_request', text(said));
    }
    let reply: string;
    const decidedAt = new Date();
    try {
      if (!me.linkedUserId) throw new Error(NOTHING_TO_DECIDE);
      const reader = { userId: me.linkedUserId, organizationId };
      /* An approval at a step that is not the last sends it on (decision 85, build step 4): say to whom. */
      let nowWaitsFor: string | null = null;
      if (request.kind === 'check-in') {
        /* The same two calls as Today's "Accept" and "Decline", which check again that it is still waiting and that this admin may (D-169). */
        if (outcome === 'approved') await this.grounds.approve(request.ref, organizationId, me.linkedUserId);
        else await this.grounds.declineGround(request.ref, organizationId, me.linkedUserId, reason);
      } else if (request.kind === 'seat') {
        /* The same two calls as People's "Let them in" and "Don't let them in", which check again that it is still waiting here. */
        if (!this.door) throw new Error(NOTHING_TO_DECIDE);
        if (outcome === 'approved') await this.door.approve(organizationId, request.ref, me.linkedUserId);
        else await this.door.decline(organizationId, request.ref, me.linkedUserId, reason);
      } else if (request.kind === 'leave') {
        if (!this.leave) throw new Error(NOTHING_TO_DECIDE);
        await (reason ? this.leave.decide(reader, request.ref, outcome, reason) : this.leave.decide(reader, request.ref, outcome));
        nowWaitsFor = await Promise.resolve(this.leave.nowWaitingFor?.(organizationId, request.ref)).catch(() => null) ?? null;
      } else if (request.kind === 'spend') {
        if (!this.spending) throw new Error(NOTHING_TO_DECIDE);
        await (reason ? this.spending.decide(reader, request.ref, outcome, undefined, reason) : this.spending.decide(reader, request.ref, outcome));
        nowWaitsFor = await Promise.resolve(this.spending.nowWaitingFor?.(organizationId, request.ref)).catch(() => null) ?? null;
      } else {
        if (!this.timeSheets) throw new Error(NOTHING_TO_DECIDE);
        const [personId, weekOf] = request.ref.split('|');
        await this.timeSheets.approve(reader, personId, weekOf);
        nowWaitsFor = await Promise.resolve(this.timeSheets.nowWaitingFor?.(organizationId, personId, weekOf)).catch(() => null) ?? null;
      }
      /* What the message to them did, from its own record: nothing told yet in quiet hours is a message held for the morning (D-13-R30-01). */
      const told = !nowWaitsFor && request.kind in SUITE_OF_A_REQUEST
        ? await Promise.resolve((this.prisma as any).suiteEvent?.findFirst?.({ where: { organizationId, ref: request.ref, kind: 'told', at: { gte: decidedAt } }, select: { id: true } })).catch(() => null) : true;
      const goesAt = told ? null : await heldUntilTheMorning(this.prisma, organizationId).catch(() => null);
      reply = aDecisionDone(request, outcome, nowWaitsFor, goesAt ? `at ${whenItWas(goesAt, 'hourOfDay', theDayZone()).replace(/\s/g, '').toLowerCase()} in the morning` : null);
      if (reason && outcome === 'declined') reply = reply.replace(/ know\.$/, ' know. They can read your reason in Groundwork.');
    } catch (err: any) {
      const why = whatAPersonMayReadOf(err, NOTHING_TO_DECIDE);
      reply = why === NOTHING_TO_DECIDE ? why : `I could not do that. ${why}`;
    }
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
    return rules('decide_a_request', text(reply));
  }

  /** The one yes to several check-ins: each accepted or declined by the same two calls as one alone, so one that cannot be stops no other and is named. */
  private async resolveSeveralCheckIns(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const { requests, outcome } = parked.payload as { requests: AWaitingDecision[]; outcome: 'approved' | 'declined' };
    const userId = decision === 'accept' ? (await this.theSignInOf(organizationId, who)).linkedUserId : null;
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
    if (decision === 'decline') return rules('decide_a_request', text(severalCheckInsNotDecided(requests)));
    if (!userId) return rules('decide_a_request', text(NOTHING_TO_DECIDE));
    const done: AWaitingDecision[] = [];
    const not: string[] = [];
    for (const r of requests) {
      try {
        if (outcome === 'approved') await this.grounds.approve(r.ref, organizationId, userId);
        else await this.grounds.declineGround(r.ref, organizationId, userId);
        done.push(r);
      } catch (err: any) { not.push(`I could not ${outcome === 'approved' ? 'accept' : 'decline'} ${r.thing}. ${whatAPersonMayReadOf(err, 'Something went wrong on our side.')}`); }
    }
    return rules('decide_a_request', text([done.length > 1 ? severalCheckInsDone(done, outcome) : done.length ? aDecisionDone(done[0], outcome) : '', ...not].filter(Boolean).join(' ')));
  }

  /**
   * A DOCUMENT'S NUMBERS, WRITTEN ONLY ON A YES, THROUGH THE SAME CODE EVERY OTHER READER USES.
   *
   * `writeADocumentsNumbers` is the one place any of the three readers of a "yes" to a document
   * actually writes - see write-a-documents-numbers.ts. A no leaves the document exactly where it
   * was: still read, still waiting, nothing on the record.
   *
   * RE-READ AT EXECUTION, not trusted from the parked payload: between the offer and the yes,
   * somebody else may have already taken the same numbers - the setup chat, the check-in, or a
   * second yes through here - so this reads `holds` fresh and writes nothing a second time.
   */
  private async resolveParkedDocumentNumbers(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('add_a_document', text('I have left it as it was. Nothing was recorded.'));
    }

    const payload = parked.payload as { documentId: string; groundId: string; fileName: string };
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
    const participant = person?.linkedUserId
      ? await this.prisma.groundParticipant.findFirst({
        where: { groundId: payload.groundId, userId: person.linkedUserId },
        select: { id: true },
      })
      : null;

    if (!participant) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_a_document', text('I could not record that, because I can no longer see you on that check-in.'));
    }

    const doc = await this.prisma.groundDocument.findFirst({
      where: { id: payload.documentId, groundId: payload.groundId },
      select: { id: true, fileName: true, holds: true, visibility: true },
    });
    const holds = (doc?.holds ?? {}) as any;
    const waitingRows: { name: string; target: number; ownerParticipantId: string | null }[] = Array.isArray(holds.waiting) ? holds.waiting : [];

    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });

    if (!doc || holds.takenAt || !waitingRows.length) {
      /* Somebody else already said yes to this document - the setup chat, the check-in, or an
         earlier turn here. Answered honestly rather than written twice. */
      return rules('add_a_document', text('Those numbers are already recorded, so I have not written them a second time.'));
    }

    const said = await writeADocumentsNumbers(this.prisma, {
      groundId: payload.groundId,
      documentId: doc.id,
      fileName: doc.fileName,
      documentVisibility: doc.visibility,
      waiting: waitingRows,
      holds,
      setByParticipantId: participant.id,
      sortOrderBase: 400,
      addNote: true,
      authorUserId: person?.linkedUserId,
      reader: 'setup',
    });
    return rules('add_a_document', text(said));
  }

  /**
   * WHICH CHECK-IN THIS ONE OF THE OTHER THREE SETUP DOORS MEANS - the same candidate list and the
   * same refusal to guess as `addContext` (inventory item 14 and item 21), kept as its own copy
   * rather than a shared call so `addContext`'s own well-covered behaviour is never at risk of moving
   * under it. Returns the resolved ground, or an early `Reply` (asking which one, or the ordinary
   * unplaced answer for somebody with nothing to set up) when there is nothing more to decide yet.
   */
  private async resolveGroundFor(
    organizationId: string,
    who: string,
    userId: string,
    groundId: string | undefined,
    message: string,
    purpose: 'context_line' | 'lead_note' | 'questions_for_people' | 'more_time',
  ): Promise<{ id: string; label: string } | Reply> {
    const grounds = await this.prisma.ground.findMany({
      where: { ...await this.theCheckInsReadHere(organizationId), status: { notIn: A_GROUND_IS_OVER } },
      select: { id: true, label: true, status: true, createdAt: true, initiator: { select: { firstName: true } }, initiatorId: true, organizationId: true, scenario: true, createdByUserId: true, participants: { where: { leftAt: null }, select: { userId: true, email: true } } },
    });
    const viewer = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, organizationId: true, email: true } });
    /* Only the check-ins this person may set up, by the rule the writer behind each door asks (decisions 63 and 72, and the 19 December
       exception): a private note is the lead's own, so an admin only once the lead has left; a context line and a question for a person are
       an admin's to change as well as the lead's, as the page's Leave it out lets her (the 20 December demo run, F2.9). */
    const candidates = [] as typeof grounds;
    /* More time is asked on a check-in they take part in, never one they run (D-172). */
    /* Only one shared with them, never one still waiting for its lead or an admin (NOT_SHARED_YET), and one they were just invited to before
       they joined, read by their address (D-250M: Tolu was offered D2S Kano reconciliation, still waiting for Bashir, and not D2T Kano trucks
       and payments, where his first check-in was open). */
    const mine = (p: { userId: string | null; email: string | null }) => p.userId === userId || (!p.userId && !!viewer?.email && String(p.email ?? '').toLowerCase() === viewer.email.toLowerCase());
    if (purpose === 'more_time') candidates.push(...grounds.filter((g) => g.initiatorId !== userId && !NOT_SHARED_YET.includes(String(g.status)) && (g.participants ?? []).some(mine)));
    else for (const g of grounds.filter((x) => runsIt(userId, viewer, x))) {
      if (g.initiatorId === userId || (await this.grounds.mayOpenSetupChatFor(g.id, userId, organizationId, { theLeadsOwn: purpose === 'lead_note' }).catch(() => false))) candidates.push(g);
    }

    if (!candidates.length) {
      const { line, options } = whatICanDoWith(message);
      return rules('unplaced', text(line), picker(options));
    }

    let target = groundId ? candidates.find((g) => g.id === groundId) : undefined;
    if (!target && !groundId) {
      if (candidates.length === 1) {
        target = candidates[0];
      } else {
        const named = message.toLowerCase();
        const byName = candidates.filter((g) => named.includes(g.label.toLowerCase()));
        if (byName.length === 1) target = byName[0];
      }
    }

    if (target) return target;

    const proposal = await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'which_context_check_in',
        summary: `Which check-in do you mean? ${toldApart(candidates).map((g) => g.label).join(', ')}.`,
        payload: { candidates: toldApart(candidates).map((g) => ({ groundId: g.id, label: g.label })), said: message, purpose } as never,
      },
    });
    return {
      lane: 'add_context',
      composedBy: 'rules',
      blocks: [text(proposal.summary), picker(candidates.map((g) => ({ key: g.id, label: g.label })))],
    };
  }

  /*
   * --- ITEM 17: TYPING A CONTEXT LINE DIRECTLY, WITH NO CHAT ---
   *
   * Calls the same `GroundsService.addContextLine` the Context and resources page's own "type it in"
   * box calls - the kinds it accepts, the refusal of a line about a named person, and the sharing
   * rules on NOTE/STRATEGY/WAY_OF_WORKING/DECISION/UNSETTLED all come from there, unchanged.
   */
  private async addContextLineByChat(
    organizationId: string,
    who: string | null,
    userId: string | null,
    groundId: string | undefined,
    message: string,
  ): Promise<Reply | null> {
    if (!who || !userId) {
      const { line, options } = whatICanDoWith(message);
      return rules('unplaced', text(line), picker(options));
    }
    /*
     * CHANGING A LINE ALREADY ON THE RECORD (decision 50, piece 3, item 2: `changeContextLine`), read
     * before the "write a new line" parse below, so "reword the line ..." is never mistaken for a new
     * decision, strategy note, and so on.
     */
    const change = parseChangeContextLine(message);
    if (change) {
      const resolved = await this.resolveGroundFor(organizationId, who, userId, groundId, message, 'context_line');
      if ('lane' in resolved) return resolved;
      return this.manageContextLineByChat(organizationId, who, resolved.id, change);
    }
    /* Not a line in the words a line is typed in: the message is answered as itself, never told how to type one (D-340M: "note why Yaw has the
       bigger share, Volta Cement is his" read "Say the kind and the line - for example ..."). */
    const parsed = parseContextLine(message);
    if (!parsed) return null;
    const resolved = await this.resolveGroundFor(organizationId, who, userId, groundId, message, 'context_line');
    if ('lane' in resolved) return resolved;
    return this.proposeContextLine(organizationId, who, resolved.id, parsed);
  }

  /**
   * ONE LINE ALREADY ON THE RECORD, SAID BACK IN ITS NEW FORM BEFORE `GroundsService.changeContextLine`
   * EVER RUNS. Only lines this same door can create - `STRATEGY`, `WAY_OF_WORKING`, `DECISION`,
   * `UNSETTLED`, `NOTE` - are ever offered here; a line about a named person has no way in through this
   * lane, the same as when it is first typed (item 17), because `changeContextLine`'s own
   * `mayBeShared` refusal is the one rule this exists to keep, not a copy of it.
   */
  private async manageContextLineByChat(
    organizationId: string,
    who: string,
    groundId: string,
    change: { action: 'reword' | 'share' | 'private' | 'retire'; fragment: string | null; newText?: string },
  ): Promise<Reply> {
    const lines = await this.prisma.groundContextItem.findMany({
      where: { groundId, kind: { in: ['STRATEGY', 'WAY_OF_WORKING', 'DECISION', 'UNSETTLED', 'NOTE'] as any }, closedAt: null },
      select: { id: true, text: true, audience: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!lines.length) {
      return rules('add_context', text('There is no open line on this check-in to change.'));
    }
    const said1 = (x: string) => x.trim().replace(/[\s.!?]+$/, '').toLowerCase();
    /* The lead's own words, exactly, find their line first; only then is part of a line enough. */
    const exact = change.fragment ? lines.filter((l) => said1(l.text) === said1(change.fragment!)) : [];
    const matches = exact.length
      ? exact
      : change.fragment
        ? lines.filter((l) => l.text.toLowerCase().includes(change.fragment!.toLowerCase()))
        : lines.length === 1 ? lines : [];
    if (matches.length !== 1) {
      const said = lines.map((l) => `"${l.text}"`);
      return rules(
        'add_context',
        text(`I cannot tell which line you mean. What is open on this check-in is: ${said.join(', ')}. Say enough of its own words, in quotes, for me to tell them apart.`),
      );
    }
    const line = matches[0];
    let summary: string;
    switch (change.action) {
      case 'reword':
        if (!change.newText) return rules('add_context', text(`What should the line "${line.text}" say instead? Put your new wording in quotes.`));
        summary = `Shall I change the line "${line.text}" to say "${change.newText}" instead?`;
        break;
      case 'share':
        summary = `Shall I share the line "${line.text}" with everybody on this check-in?`;
        break;
      case 'private':
        summary = `Shall I make the line "${line.text}" visible only to you?`;
        break;
      case 'retire':
        summary = `Shall I retire the line ${quotedThenEnding(line.text, '?')} It stays on the record but no longer counts as open.`;
        break;
    }
    const proposal = await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'change_context_line',
        summary,
        payload: { groundId, itemId: line.id, action: change.action, newText: change.newText ?? null } as never,
      },
    });
    return {
      lane: 'add_context',
      composedBy: 'rules',
      blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }],
    };
  }

  private async resolveParkedChangeContextLine(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('add_context', text('I have left the line as it was. Nothing was changed.'));
    }
    const payload = parked.payload as { groundId: string; itemId: string; action: 'reword' | 'share' | 'private' | 'retire'; newText: string | null };
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
    if (!person?.linkedUserId) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text('I could not change that, because I can no longer see you in your organisation records.'));
    }
    const change =
      payload.action === 'reword'
        ? { text: payload.newText ?? '' }
        : payload.action === 'share'
          ? { audience: 'EVERYONE' as const }
          : payload.action === 'private'
            ? { audience: 'LEAD_ONLY' as const }
            : { closed: true };
    const said =
      payload.action === 'reword'
        ? 'I have changed the line.'
        : payload.action === 'share'
          ? 'I have shared the line. Everybody on this check-in can now read it.'
          : payload.action === 'private'
            ? 'I have made the line private. Only you can see it now.'
            : 'I have retired the line. It stays on the record but no longer counts as open.';
    try {
      await this.grounds.changeContextLine(payload.groundId, person.linkedUserId, payload.itemId, change);
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      return rules('add_context', text(said));
    } catch (err: any) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text(err?.message ?? 'That could not be changed.'));
    }
  }

  /**
   * A QUESTION, ANSWERED FROM THE DOCUMENTS THE ASKER MAY OPEN, AND TO THEM ALONE (pilots, problem 1). Where it was
   * asked in the middle of setting a check-in up, the setup conversation is kept waiting where it was, so the next
   * answer carries on with it, and its question is not asked again here.
   */
  private async aQuestionAnsweredFromTheDocuments(
    organizationId: string,
    who: string | null,
    userId: string,
    groundId: string | null,
    question: string,
    priorHistory?: { role: 'user' | 'assistant'; content: string }[],
    /** More for this reader to answer from, such as the register of what is outstanding. */
    more: ADocumentToAnswerFrom[] = [],
  ): Promise<Reply> {
    /*
     * THE DESK FIRST, FOR EVERYONE IN THE ORGANISATION (round 2, T4). Wairimu, a lead, asked "how many sick days do we
     * get" after adding the leave policy to the Desk, and Ask looked only in her check-ins; Grace was given the policy
     * pasted whole. A company question the Desk answers is answered from it, in a sentence naming the document. Only when
     * the Desk does not answer it are the check-ins' own documents read.
     */
    const fromTheDesk = who ? await answerFromTheDesk({ prisma: this.prisma, engine: this.engine as any, knowledge: this.knowledge }, { organizationId, who, question }).catch(() => null) : null;
    if (fromTheDesk) return rules('answer_from_documents', text(fromTheDesk));
    const also = [...more, ...(await this.whatElseAskReads(organizationId, who, userId, question))];
    /* A suite being set up says its own next step after the answer (SET_UP_STILL_WAITS, backToTheSetUp), so the answer offers none (D-131). */
    const theNextStepIsSaid = !!who && !!(await Promise.resolve().then(() => this.prisma.assistantProposal.findFirst({ where: { organizationId, personExternalId: who, state: 'PARKED', kind: { in: [SUITE_SETUP_KIND, SUITE_SETUP_CONFIRM_KIND] } }, select: { id: true } })).catch(() => null));
    const said = await answerFromTheDocuments({ prisma: this.prisma, engine: this.engine as any, memory: this.librarian ?? null, logger: this.logger, offerToSend: this.aMessageAnAnswerOffers(organizationId, userId, question) }, { organizationId, userId, groundId, question, also, theNextStepIsSaid });
    /* No check-in document to open and the model gave no sentence, but the Desk has passages: they are shown, by title (fix list, item 3). */
    if (said === NO_DOCUMENTS_TO_READ && who) {
      const { cards } = await this.knowledge.retrieve(organizationId, who, question).catch(() => ({ cards: [] as unknown[] }));
      if (cards.length) return this.howWeWork(organizationId, who, question);
    }
    if (who && groundId && priorHistory?.length) {
      await this.prisma.assistantProposal.create({
        data: { organizationId, personExternalId: who, kind: 'context_turn', summary: priorHistory[priorHistory.length - 1]?.content ?? '', payload: { groundId, history: priorHistory } as never },
      }).catch(() => undefined);
    }
    return rules('answer_from_documents', said === NO_DOCUMENTS_TO_READ ? whyNot(said) : text(said));
  }

  /**
   * WHERE YOU STAND, READ WITH EVERY QUESTION (Halden round 3, group 5). Fifteen lanes each answered one kind of question from one narrow lookup:
   * "What needs my decision?" counted one status of the register, "where am I needed" read one week of the board, and a correction Chinedu made
   * was repeated because the lane never read the record. Their facts are now blocks the model reads beside the record, for this reader only:
   * what Today holds for them, who waits on whom, where they are needed this week, the register of what is outstanding (theirs, or the one person
   * they act for), when their next check-in opens, their coaching step, and their role. Nothing here is anybody else's to read. Never throws.
   */
  private async whereYouStand(organizationId: string, who: string | null, userId: string, question = ''): Promise<ADocumentToAnswerFrom[]> {
    const out: ADocumentToAnswerFrom[] = [];
    const block = (fileName: string, content: string | null | undefined) => { if (content?.trim()) out.push({ fileName, content: content.trim(), mayBeQuoted: [] }); };
    const safely = async <T>(f: () => Promise<T>): Promise<T | null> => { try { return await f(); } catch (err: any) { this.logger.warn(`Ask could not read where somebody stands: ${err?.message ?? err}`); return null; } };
    /*
     * THE NUMBERED THINGS HER MORNING SENT HER (the 19 December demo recording, issue 8). "Tell me more about number 2" was read as the second thing on her
     * Today page, "your next check-in". The numbers she replies with are the ones her morning gave, so the model reads them first, as sent.
     */
    /*
     * EACH NUMBER AS ITS RECORD STANDS NOW (the 21 December demo run, F5.E5; one-source plan, step 4, part 3). The morning keeps each number with
     * the item or wait it is about, never its words, so Fatima's number 2 is read as the account holds it when she asks, in the one renderer's words.
     */
    block("THE NUMBERED LIST YOUR MORNING MESSAGE SENT YOU, EACH IN THE WORDS IT WAS SENT WITH, THEN AS THE RECORD HOLDS IT NOW. When you are asked about a number, or \"the second one\", it is the thing with that number here, not a place on your Today page: call it by the words it was sent with, so the person knows it is the one they read, then say what the record holds on it, with its days, its money and what would settle it", await safely(async () => {
      const zone = (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(theQuietHoursNow());
      const sent = await theNumberedThingsSheWasSent(this.prisma, userId, day);
      if (!sent) return null;
      return [`Sent on ${whenItWas(new Date(sent.sentAt ?? `${sent.day}T12:00:00Z`), 'dayAndMonthLong', zone)}${sent.sentAt ? ` at ${whenItWas(new Date(sent.sentAt), 'hourOfDay', zone)}` : ''}.`, ...(await theNumberedThingsAsTheyStandNow(this.prisma, sent, theQuietHoursNow()))].join('\n');
    }));
    const today = (await safely(() => this.whatTodayHoldsForYou(organizationId, userId))) ?? [];
    if (today.length) block('WHAT WAITS FOR YOU ON YOUR TODAY PAGE', whatIsWaitingSaid(today));
    block('WHO IS WAITING ON WHOM', await safely(() => this.theWaitsSaid(organizationId, who, userId)));
    /* Their hours, who may reopen a week and what is billable, as the time sheets read them (D-15-02, D-15-09, D-15-07). */
    block('YOUR HOURS, AND THE TIME SHEET RULES YOU WORK UNDER', await safely(async () => (await this.timeSheets?.whatAskReads?.({ userId, organizationId })) ?? null));
    block('YOUR LEAVE: THE DAYS YOU HAVE LEFT, EACH OF YOUR REQUESTS WITH WHO STANDS IN AND WHY ONE WAS TURNED DOWN, AND WHO IS OFF WHERE YOU READ THE LEAVE BOARD', await safely(async () => (await this.leave?.whatAskReads?.({ userId, organizationId })) ?? null));
    /* Who the admins are, from the memberships, for everyone: a member asking who can change the plan or who the admin is was told the record
       does not name them (D-18-R5-01). */
    block("WHO THE ADMINS OF YOUR ORGANISATION ARE IN GROUNDWORK", await safely(async () => {
      const ms: any[] = (await Promise.resolve().then(() => this.prisma.organizationMembership.findMany({ where: { organizationId, role: 'ADMIN' }, select: { userId: true, user: { select: { firstName: true, lastName: true } } } })).catch(() => [])) ?? [];
      const names = ms.map((m) => `${[m.user?.firstName, m.user?.lastName].filter(Boolean).join(' ').trim()}${m.userId === userId ? ' (you)' : ''}`).filter((n) => n && n !== ' (you)');
      return names.length ? `${names.length === 1 ? 'The admin is' : 'The admins are'} ${names.join(', ')}. An admin can change the plan and what Groundwork costs, and can switch parts of Groundwork on or off.` : null;
    }));
    block('WHATSAPP IN YOUR ORGANISATION, AND WHO IN THE CHECK-INS YOU RUN IT REACHES', await this.whatsAppAsAskReadsIt(organizationId, userId).catch(() => null));
    block('WHERE YOU ARE NEEDED THIS WEEK', await safely(() => this.whereYouAreNeededThisWeek(organizationId, who, userId)));
    block('WHAT IS OUTSTANDING AND WAITING FOR A DECISION', await safely(() => this.theRegisterTheyRead(organizationId, userId, question)));
    block('WHO HAS NOT ANSWERED, IN THE CHECK-INS YOU READ AS AN ADMIN', await safely(() => this.whoHasNotAnsweredForAnAdmin(organizationId, userId)));
    /* What they asked Groundwork to ask their team, from the record of who was written to (D-214). */
    block('WHAT YOU ASKED GROUNDWORK TO ASK YOUR TEAM, AND WHO HAS BEEN WRITTEN TO', await safely(() => theAsksSheGaveSaid(this.prisma, userId)));
    /*
     * MAIL NO CHECK-IN HOLDS, WHICH WAS PASSED TO YOU (channels week 1, run 3). Faith's update and Halima's billing spend were emailed to
     * Amani, and "Give me a short summary of my week" then said nothing was on record. You read what you were already sent, and only that
     * (D-033: Brian, an admin, was quoted what Tomas told his own assistant, which had gone to Wanjiru alone).
     */
    /* Who is on the list, as People shows an admin (channels week 1, run 4: Jabali, with five people on his list, was asked "who is on your team?"). */
    block("THE PEOPLE ON YOUR ORGANISATION'S LIST, AS PEOPLE SHOWS THEM TO YOU AS AN ADMIN", await safely(async () => {
      if (!(await this.isAnAdminHere(organizationId, userId))) return null;
      const rows: any[] = await this.prisma.person.findMany({ where: { organizationId, active: true }, orderBy: { displayName: 'asc' }, take: 40, select: { displayName: true, title: true } });
      return rows.length ? rows.map((r) => `${r.displayName}${r.title ? `, ${r.title}` : ''}`).join('\n') : null;
    }));
    /* The office stock list is read with the record, as one of the organisation's parts beside each check-in (theRecordTheyMayRead; the 21 December demo run, F3.7). */
    /* The one read a report on request makes too (R9-30). */
    block('EMAIL AND WHATSAPP MESSAGES THAT CAME IN WITH NO CHECK-IN TO HOLD THEM, PASSED TO YOU', await safely(async () => {
      const came = await whatWasPassedToYou(this.prisma, organizationId, userId, { from: new Date(theQuietHoursNow().getTime() - 31 * 86_400_000) });
      return came.length ? came.map((c) => c.said).join('\n') : null;
    }));
    /* What they sent while in no check-in that is running, and who has it, their own only (R9-16: "Did the meter report I sent on Monday reach you?"). */
    block('WHAT YOU SENT WHILE YOU WERE IN NO CHECK-IN THAT IS RUNNING, AND WHO HAS IT', await safely(async () => {
      const me: any = who ? await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { id: true } }) : null;
      return me?.id ? whatYouSentThatNoCheckInHeld(this.prisma, organizationId, me.id) : null;
    }));
    /*
     * WHAT THEY TOLD PEOPLE THROUGH GROUNDWORK, THEIR OWN ONLY (channels month, run 12, R12-12). Amani's "Approve the 84,000 for the pickup.
     * Zawadi can pay it today." went to Zawadi, and twelve days later "What do I need to deal with this week?" told him to record his decision
     * on the pickup repair "paid without approval": Ask read only his last eight turns. It reads his messages where the carry keeps them, the
     * one store the risk writer and the reader of waits read. A go-ahead there is his go-ahead; money is approved only on a spending request.
     */
    block('WHAT YOU TOLD PEOPLE THROUGH GROUNDWORK AND WHAT PEOPLE TOLD YOU THROUGH IT, AND WHAT HAPPENED TO EACH MESSAGE. Asked whether one arrived, say what happened to it from here, plainly. A go-ahead or a decision you gave here is given, and is never missing; it is your go-ahead, not a spending approval. Something somebody already told you here is not still to be asked for', await safely(async () => {
      const both = await theMessagesSentThroughGroundwork(this.prisma, { organizationId, withUserId: userId }, 40);
      if (!both.length) return null;
      const users: any[] = (await this.prisma.user.findMany({ where: { id: { in: [...new Set(both.flatMap((m) => [m.toUserId, m.byUserId]))] } }, select: { id: true, firstName: true, lastName: true } })) ?? [];
      const nameOf = (id: string) => { const u = users.find((x) => x.id === id); return u ? [u.firstName, u.lastName].filter(Boolean).join(' ') : 'somebody'; };
      /* What happened to each, from the carry's own row (D-311A): when it went and how, or held for the night and when it goes. Read before saying whether it arrived. */
      const zone = (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
      /* One count of what they sent, from this one list, said once before it (D-326A: Mercy's mail said "nine earlier ones" went, then listed eight). */
      const now = new Date();
      const sent = both.filter((m) => m.byUserId === userId);
      const held = sent.filter((m) => m.went === 'email-held' && !m.sentAt).length;
      const count = sent.length ? `You have sent ${sent.length} ${sent.length === 1 ? 'message' : 'messages'} through Groundwork. ${sent.length - held} of them went, and ${held} ${held === 1 ? 'is' : 'are'} still held. When you count them, use these numbers.` : null;
      /* One passed to them counts once it has reached them: a message still held for the night is not theirs to read yet. */
      const reached = (m: (typeof both)[number]) => !(m.went === 'email-held' && !m.sentAt);
      return [count, ...both.filter((m) => m.byUserId === userId || reached(m)).map((m) => m.byUserId === userId
        ? `On ${whenItWas(m.on, 'dayAndMonthLong', zone)} you told ${nameOf(m.toUserId)}: "${m.words}" ${whatHappenedToIt(m, nameOf(m.toUserId), zone, now)}`
        : `On ${whenItWas(m.sentAt ?? m.on, 'dayAndMonthLong', zone)} ${nameOf(m.byUserId)} told you through Groundwork: "${m.words}"`)].filter(Boolean).join('\n');
    }));
    /* What they said they would do and their to-dos, as "what is due" says them, so "what should I do next?" is answered from them (the what-next lane read the same rows). */
    if (who) block('WHAT YOU SAID YOU WOULD DO, AND WHAT IS DUE', await safely(async () => whatWasSaid(await this.whatIsDue(organizationId, who, userId))));
    if (who) block('YOUR TO-DOS', await safely(async () => whatWasSaid(await this.myToDos(organizationId, who))));
    /* Invitations to the check-ins they run that lapsed before anybody joined, as their morning says them: the reason "nothing happened". */
    block('INVITATIONS TO CHECK-INS YOU RUN THAT LAPSED BEFORE THEY JOINED, ONLY FOR A QUESTION ABOUT THE INVITATIONS, WHO HAS JOINED OR WHY NOTHING CAME IN. In any other answer say nothing of them, and never offer to send them again', await safely(async () => {
      if (!userId) return null;
      const runs: any[] = await this.prisma.ground.findMany({ where: { ...await this.theCheckInsReadHere(organizationId), initiatorId: userId }, select: { id: true, label: true }, take: 20 });
      const lines = (await Promise.all(runs.map(async (g) => { const l = await theInvitationsThatLapsed(this.prisma, g.id, theQuietHoursNow(), true); return l ? `In "${g.label}": ${l.text}` : null; }))).filter(Boolean);
      return lines.length ? lines.join('\n') : null;
    }));
    block('YOUR NEXT CHECK-IN', await safely(() => whenIsMyNextCheckIn(this.prisma, organizationId, userId)));
    /* What waits for their answer, the say-back or else a check-in they are still setting up, by the one reader (whatWaitsForTheirAnswer; channels
       week 1, run 3: "What should I ask about first today?" was answered "nothing on record" while his heads' check-in waited for two addresses). */
    if (who) block('WHAT WAITS FOR YOUR ANSWER', await safely(async () => {
      const waiting = await whatWaitsForTheirAnswer(this.prisma, organizationId, who);
      return waiting ? [waiting.line, waiting.setUp ? `It was said back like this: ${waiting.setUp}` : null].filter(Boolean).join(' ') : null;
    }));
    block('YOUR COACHING STEP', await safely(() => this.theirCoachingStep(organizationId, who)));
    if (who) {
      const status = await safely(() => this.onboarding.statusFor(organizationId, who));
      if (status?.roleName) block('YOUR ROLE', `You are down as ${status.roleName}.${status.says ? ` ${status.says}` : ''}`);
    }
    return out;
  }

  /**
   * An admin reads every board in the organisation, who has answered included (decision 5, B-134), except a performance plan, a promotion or a
   * renewal she was not given; the one rule says which (who-may-read-this-check-in). Counted the way the board counts it. Null for anybody else.
   */
  private async whoHasNotAnsweredForAnAdmin(organizationId: string, userId: string): Promise<string | null> {
    if (!(await this.isAnAdminHere(organizationId, userId))) return null;
    const kept = await keptInTheApp(this.prisma as any, organizationId);
    const theirs = (await this.prisma.ground.findMany({
      where: { AND: [groundsAViewerMayList(userId, { role: 'ADMIN', organizationId }, organizationId) as any, { status: { notIn: [...A_GROUND_NO_MESSAGE_IS_ABOUT] } }, { NOT: { initiatorId: userId } }] },
      select: { id: true, label: true },
      orderBy: { createdAt: 'desc' },
    })).filter((g) => mayBeRead(kept, g.id));
    const lines: string[] = [];
    for (const g of theirs) {
      const open = await theOpenSessionOfACheckIn(this.prisma, g.id, userId).catch(() => null);
      if (open) lines.push(whereOneStands({ ...open, label: g.label }));
    }
    return lines.join('\n') || null;
  }

  /** What other people said they wait on this reader for this week, as the board says it, a full sentence each. Null when nothing. */
  private async whereYouAreNeededThisWeek(organizationId: string, who: string | null, userId: string | null): Promise<string | null> {
    const person = who ? await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { email: true } }) : null;
    const key = person?.email?.toLowerCase() ?? null;
    if (!key) return null;
    const readerIsAdmin = !!userId && await this.isAnAdminHere(organizationId, userId);
    const week = await this.board.whoNeedsYouThisWeek(organizationId, key, { ...(await this.theBoardLeavesOut(organizationId)), readerIsAdmin });
    const aSentence = (n: any) => n.sentence ?? `${atTheStartOfASentence(n.who)} ${n.kind === 'WAITING_ON_YOU' ? 'is ' : ''}${n.says}.`;
    return week.buckets.map((b: any) => [b.asks, ...b.needs.map((n: any) => `- ${aSentence(n)}`)].join('\n')).join('\n\n') || null;
  }

  /**
   * The register of what is outstanding, for the person it belongs to, or for the one person this reader acts for (a-delegate-acts-for-a-principal),
   * and what the delegate read is written down for her as before. Null for anybody with no register.
   */
  private async theRegisterTheyRead(organizationId: string, userId: string, question: string): Promise<string | null> {
    const reader = await whoIsTheReader(this.prisma, organizationId, userId, null, question);
    if (reader.kind !== 'own' && reader.kind !== 'delegate') return null;
    const now = new Date();
    const waiting = await this.waitingForYouToDecide(organizationId, reader.principalUserId).catch(() => []);
    const register = await buildTheRegister(this.prisma, {
      organizationId, principalUserId: reader.principalUserId, now, forADelegate: reader.kind === 'delegate',
      waitingForThePrincipal: waiting.map((w) => ({ ref: w.ref, firstName: w.firstName, thing: w.thing })),
    });
    if (reader.kind === 'delegate') await recordWhatADelegateDid(this.prisma, reader, organizationId, 'ask', 'asked a question that read what is outstanding.');
    const all = theRegisterInFull(register, { forName: reader.kind === 'delegate' ? reader.principalFirstName : null, now });
    /* Whose matters these are, so a delegate is never answered as if they were her own. */
    return reader.kind === 'delegate' && all ? `These are ${reader.principalFirstName}'s matters, which you act for.\n${all}` : all;
  }

  /** Their own coaching step, from their latest check-in, where the organisation shows coaching about people. Null when there is none. */
  private async theirCoachingStep(organizationId: string, who: string | null): Promise<string | null> {
    if (!who || !(await thePersonJudgementsAreOn(this.prisma, organizationId))) return null;
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { email: true } });
    if (!person?.email) return null;
    const state = await this.prisma.coachingState.findFirst({
      where: { participant: { email: person.email, ground: { organizationId }, ...this.notInAKeptCheckIn(await keptInTheApp(this.prisma as any, organizationId)) } },
      orderBy: { updatedAt: 'desc' },
      select: { currentStep: true },
    });
    return state?.currentStep ? `The one step from your last check-in is this. ${state.currentStep}` : null;
  }

  /** The work asked for by them and of them, and what they told Groundwork to keep: one read, for an answer and for advice. */
  private async whatTheyAskedForAndSaid(organizationId: string, who: string | null, userId: string): Promise<ADocumentToAnswerFrom[]> {
    const out: ADocumentToAnswerFrom[] = [];
    const asked = who ? await theWorkAskedForInWords(this.prisma, { organizationId, who, now: theQuietHoursNow() }).catch(() => null) : null;
    if (asked) out.push({ fileName: 'THE WORK ASKED FOR THROUGH GROUNDWORK', content: asked, standing: asked, mayBeQuoted: [] });
    const told = await whatTheyToldMe(this.prisma, { organizationId, userId }).catch(() => null);
    if (told) out.push({ fileName: 'WHAT YOU TOLD GROUNDWORK ABOUT HOW YOU SEE THINGS', content: told, standing: told, mayBeQuoted: [] });
    return out;
  }

  /**
   * WHAT ASK READS BESIDE THE RECORD (Halden quarter test, round 2, change B): the latest released report of each check-in this reader may read,
   * as it was served to them (names put in by the report's own door, ReportsService.sessionReport, and nothing the reader may not read); their
   * own last turns of Ask on any channel, so a follow-up is read as meant; and, by email, the mail they replied to. Never throws.
   */
  /** The people a message of theirs may go to, with the job each gave, from the one list a carried message uses: who a request Groundwork cannot do itself can be offered to. */
  private async whoTheyCanAskThroughGroundwork(organizationId: string, userId: string): Promise<ADocumentToAnswerFrom | null> {
    const { people } = await whoTheyCanCarryTo(this.prisma, organizationId, userId);
    if (!people.length) return null;
    const jobs: any[] = (await this.prisma.user.findMany({ where: { id: { in: people.map((p) => p.userId).filter((x): x is string => !!x) } }, select: { id: true, jobTitle: true } })) ?? [];
    return { fileName: WHO_CAN_BE_ASKED, mayBeQuoted: [], content: people.slice(0, 40).map((p) => { const job = String(jobs.find((u) => u.id === p.userId)?.jobTitle ?? '').trim(); return `- ${p.name}${job ? `, ${job}` : ''}${p.how ? `, ${p.how}` : ''}`; }).join('\n') };
  }

  private async whatElseAskReads(organizationId: string, who: string | null, userId: string, question = ''): Promise<ADocumentToAnswerFrom[]> {
    const out: ADocumentToAnswerFrom[] = [...(await this.whereYouStand(organizationId, who, userId, question)), ...(await this.theRulesAsSaved(organizationId, userId))];
    /* A colleague asked about: the check-ins the reader shares with them, by name, so a peer is never told "no check-in asks Tomas anything"
       while both are in one (D-05-02). Only those shared: each person's load across check-ins is theirs. */
    const canWriteTo = await this.whoTheyCanAskThroughGroundwork(organizationId, userId).catch(() => null);
    if (canWriteTo) out.push(canWriteTo);
    const shared = await this.theCheckInsYouShareWith(organizationId, userId, question).catch(() => null);
    if (shared) out.push(shared);
    const projects = await (async () => {
      const role = await this.roleHere(organizationId, userId);
      return whoIsOnWhichProject(this.prisma, { userId, organizationId, role }, await checkInsTheyMayRead(await this.theCheckInsItMayRead(organizationId), { userId, organizationId, role }));
    })().catch((err: any) => { this.logger.warn(`Ask could not read who is on which project: ${err?.message ?? err}`); return null; });
    if (projects) out.push({ fileName: 'WHO IS ON WHICH PROJECT, AS FAR AS YOU MAY READ', content: projects, mayBeQuoted: [] });
    const thread = theMailTheyRepliedTo();
    if (thread) out.push({ fileName: 'THE EMAIL THEY ARE REPLYING TO', content: thread });
    out.push(...(await this.whatTheyAskedForAndSaid(organizationId, who, userId)));
    const turns = who ? (((await Promise.resolve().then(() => ownAskTurns(this.prisma, organizationId, who, { take: 8, select: { role: true, content: true, createdAt: true } })).catch(() => [])) ?? []) as any[]) : [];
    if (turns.length) {
      out.push({ fileName: 'WHAT YOU ASKED BEFORE, AND WHAT GROUNDWORK SAID', content: [...turns].reverse().map((t) => `${t.role === 'person' ? 'You asked' : 'Groundwork said'}, ${whenItWas(new Date(t.createdAt), 'dayAndMonthLong')}: ${String(t.content ?? '').replace(/\s+/g, ' ').trim().slice(0, 600)}`).join('\n'), mayBeQuoted: [] });
    }
    /* On WhatsApp and by email the chat they are in holds their check-in too, so "is this a summary of the work?" is read with what they said in it. */
    const chat = theChannel() === 'web' ? [] : await whatWasSaidJustBefore(this.prisma, organizationId, { externalId: who, userId });
    if (chat.length) out.push({ fileName: 'THIS CHAT SO FAR, YOUR CHECK-IN IN IT INCLUDED, OLDEST FIRST', content: chat.map((t) => `${t.from === 'them' ? 'You said' : 'Groundwork said'}: ${t.said.replace(/\s+/g, ' ').trim().slice(0, 1200)}`).join('\n'), mayBeQuoted: chat.filter((t) => t.from === 'them').map((t) => t.said) });
    if (!this.reports) return out;
    try {
      const role = (await this.prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true } }).catch(() => null))?.role ?? null;
      const reports = await this.theReportsItMayRead(organizationId);
      /* Only the check-ins they run or are in (fix round 25, D-02-R25-02). An admin outside one reads what the account's cut for them holds, its
         questions and who answered (theRecordTheyMayRead; Hafsah, 22 December), never its stored report: Rashid was read session 1's summary,
         people waiting on Achieng whose waits had ended two days before. The chief executive and finance read them by their duty (readsByTheirDuty),
         as anybody they are shared with does, in Groundwork's own words. */
      const isIn = (g: any) => g.initiatorId === userId || (g.participants ?? []).some((p: any) => p.userId === userId);
      const theirs = (await checkInsTheyMayRead(await this.theCheckInsItMayRead(organizationId), { userId, organizationId, role })).filter((g: any) => isIn(g) || g.byDuty);
      const kept = ((await Promise.resolve((this.prisma as any).ground?.findMany?.({ where: { id: { in: theirs.map((g: any) => g.id) } }, select: { id: true, report: { select: { releasedAt: true, releasedSessions: true } } } })).catch(() => [])) ?? []) as any[];
      const served = await Promise.all(theirs.map(async (g: any) => {
        const [held] = await latestRounds(this.prisma as any, g.id).catch(() => []);
        const session = held ? theLatestReleasedSession(kept.find((k) => k.id === g.id)?.report ?? null, held.sessionNumber) : null;
        if (!session) return null;
        const report = await reports.sessionReport(g.id, session, userId, organizationId).catch(() => null);
        const words = !report ? '' : isIn(g) ? theReportInWords(report, g.level) : theReportInWords(await inOurWordsOn(this.prisma, g.id, report), 'shared');
        return words ? { fileName: `THE LATEST REPORT OF ${g.label}, session ${session}`, content: words } : null;
      }));
      out.push(...served.filter((x): x is ADocumentToAnswerFrom => !!x));
      /* What the documents do not agree on (the cash book against the bank statement, a sheet's total, a bill's lines), from the Difference rows, as this reader may read them (group 10, round 3b). */
      for (const g of theirs.filter(isIn) as any[]) {
        const words = await theDifferencesThisReaderMayRead(this.prisma, g.id, { userId, level: g.level }).catch(() => '');
        if (words) out.push({ fileName: `WHAT THE DOCUMENTS IN ${g.label} DO NOT AGREE ON, worked out line by line with code`, content: words });
      }
    } catch (err: any) {
      this.logger.warn(`Ask could not read the reports: ${err?.message}`);
    }
    return out;
  }

  /**
   * THE RULES AS SAVED IN GROUNDWORK (D-150). Efua set up leave by talking, 24 days, and two minutes later Ask said there were no leave
   * rules: it read only the Desk. Each suite that is on is read back from its one owner, SuitesService, said by the same function as the
   * say-back, as this reader may read it there (an admin, or whoever holds the duty that sets it up).
   */
  private async theCheckInsYouShareWith(organizationId: string, userId: string, question: string): Promise<ADocumentToAnswerFrom | null> {
    if (!question) return null;
    const people: any[] = (await Promise.resolve().then(() => this.prisma.organizationMembership.findMany({ where: { organizationId }, select: { userId: true, user: { select: { firstName: true, lastName: true } } } })).catch(() => [])) ?? [];
    const isIn = (n: unknown) => typeof n === 'string' && n.trim().length > 1 && new RegExp(String.raw`\b${n.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\b`, 'i').test(question);
    const named = people.filter((p) => p.userId !== userId && (isIn(p.user?.firstName) || isIn(p.user?.lastName)));
    if (named.length !== 1) return null;
    const them = named[0];
    const name = [them.user?.firstName, them.user?.lastName].filter(Boolean).join(' ').trim();
    const here = await this.theCheckInsReadHere(organizationId);
    const grounds: any[] = (await Promise.resolve().then(() => (this.prisma as any).ground.findMany({
      where: { ...here, status: { notIn: ['RESOLVED', 'CLOSED'] }, AND: [{ participants: { some: { userId, leftAt: null } } }, { participants: { some: { userId: them.userId, leftAt: null } } }] },
      select: { label: true, participants: { where: { leftAt: null }, select: { userId: true } } },
    })).catch(() => [])) ?? [];
    /* Checked again on the rows: only a check-in both are in now is ever named. */
    const both = grounds.filter((g) => { const ids = new Set((g.participants ?? []).map((p: any) => p.userId)); return ids.has(userId) && ids.has(them.userId); });
    if (!both.length) return null;
    const lines = both.map((g) => `- "${String(g.label ?? '').trim()}"`);
    return { fileName: `THE CHECK-INS YOU AND ${name.toUpperCase()} ARE BOTH IN`, content: `${name} is in these check-ins with you, so these ask ${name} for updates:\n${lines.join('\n')}` };
  }

  private async theRulesAsSaved(organizationId: string, userId: string | null): Promise<ADocumentToAnswerFrom[]> {
    if (!this.suites || !userId) return [];
    const reader = { userId, organizationId };
    const on = ((await Promise.resolve().then(() => this.prisma.organizationSuite.findMany({ where: { organizationId, isOn: true }, select: { suite: true } })).catch(() => [])) ?? []).map((r: { suite: string }) => r.suite);
    const saved = await Promise.all(SET_UP_SUITES.filter((s) => on.includes(s)).map(async (suite) => {
      const lines = await this.theSetUpAsStored(reader, suite).catch(() => [] as string[]);
      return lines.length ? { fileName: `HOW ${SUITE_IN_WORDS[suite].toUpperCase()} WORK HERE, AS SAVED IN GROUNDWORK`, content: lines.map((l) => `- ${l}`).join('\n') } : null;
    }));
    return saved.filter((x): x is ADocumentToAnswerFrom => !!x);
  }

  private async proposeContextLine(
    organizationId: string,
    who: string,
    groundId: string,
    parsed: { kind: string; text: string; label?: string },
    /** The set-up conversation this line interrupted: asked again after the yes or the no, so the question that was open is not lost. */
    carried?: { history: { role: 'user' | 'assistant'; content: string }[]; openQuestion: string | null },
  ): Promise<Reply> {
    /* The check-in is named, so the lead knows which one it goes on (release test of 21 November 2026, Ask #36). */
    const named = (await Promise.resolve().then(() => this.prisma.ground.findFirst({ where: { id: groundId }, select: { label: true } })).catch(() => null))?.label;
    const label = named ? `“${named}”` : 'this check-in';
    const as = parsed.label ?? labelForContextKind(parsed.kind);
    const proposal = await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'context_line',
        summary: `Shall I add "${parsed.text}" to ${label} as ${as}? Everybody in that check-in will read it.`,
        payload: { groundId, kind: parsed.kind, text: parsed.text, label, as, ...(carried ? { carried } : {}) } as never,
      },
    });
    return {
      lane: 'add_context',
      composedBy: 'rules',
      blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }],
    };
  }

  /**
   * AFTER A LINE OR A NOTE THAT INTERRUPTED THE SET-UP CONVERSATION, THE QUESTION THAT WAS OPEN IS ASKED AGAIN,
   * and the next message is read as its answer. Without it a fact said in the middle of set-up left the
   * conversation with nothing to carry on from.
   */
  private async carryOn(
    organizationId: string,
    who: string,
    groundId: string,
    said: string,
    carried?: { history: { role: 'user' | 'assistant'; content: string }[]; openQuestion: string | null },
  ): Promise<Reply> {
    const still = (carried?.openQuestion ?? '').trim();
    if (!carried || !still) return rules('add_context', text(said));
    /*
     * THE OPEN QUESTION WAITS, AND IS NOT ASKED AGAIN HERE (pilots, 13 October 2026, problem 1 and E3). This said the
     * yes or the no and then the open question underneath it, and kept both as the last thing Groundwork said, so the
     * next No read "I have not added the line. Nothing was changed." followed by "I have added the line to this
     * check-in." and the doing-well question again. Now the person is told only what happened. The conversation stays
     * where it was, with its own question as the last thing asked, so their next message still answers it.
     */
    await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'context_turn',
        summary: still,
        payload: { groundId, history: carried.history } as never,
      },
    });
    return rules('add_context', text(said));
  }

  private async resolveParkedContextLine(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      const was = parked.payload as { groundId: string; carried?: any };
      return this.carryOn(organizationId, who, was.groundId, 'I have not added the line. Nothing was changed.', was.carried);
    }
    const payload = parked.payload as { groundId: string; kind: string; text: string; label?: string; as?: string; carried?: any };
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
    if (!person?.linkedUserId) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text('I could not add that, because I can no longer see you in your organisation records.'));
    }
    try {
      await this.grounds.addContextLine(payload.groundId, person.linkedUserId, { kind: payload.kind, text: payload.text });
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      return this.carryOn(organizationId, who, payload.groundId, `I have added "${payload.text}" to ${payload.label ?? 'this check-in'} as ${payload.as ?? labelForContextKind(payload.kind)}. Everybody in it can read it now.`, payload.carried);
    } catch (err: any) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text(err?.message ?? 'That could not be added.'));
    }
  }

  /*
   * --- ITEM 9: A NOTE ONLY THE LEAD SEES ---
   *
   * Calls `GroundsService.addLeadContext` - the same table, the same LEAD_ONLY default, and the same
   * refusal to let a note about one named person be shared, which `addLeadContext` itself enforces
   * (never here, so there is only one place that rule can be got wrong).
   */
  private async addLeadNoteByChat(
    organizationId: string,
    who: string | null,
    userId: string | null,
    groundId: string | undefined,
    message: string,
  ): Promise<Reply> {
    if (!who || !userId) {
      const { line, options } = whatICanDoWith(message);
      return rules('unplaced', text(line), picker(options));
    }
    /*
     * SHARING A NOTE WITH EVERYBODY (decision 50, piece 3, item 2: `shareLeadContext`), read before
     * the "write a new note" parse below, so "share the note about the launch" is never mistaken for
     * a new note to save.
     */
    if (/\bshare\s+(?:the|my|this)\s+note\b/i.test(message)) {
      const resolved = await this.resolveGroundFor(organizationId, who, userId, groundId, message, 'lead_note');
      if ('lane' in resolved) return resolved;
      return this.shareLeadNoteByChat(organizationId, who, resolved.id, message);
    }
    const parsed = parseLeadNote(message);
    if (!parsed) {
      return rules('add_context', text('Say "private note:" and then what you want to keep, just for you.'));
    }
    const resolved = await this.resolveGroundFor(organizationId, who, userId, groundId, message, 'lead_note');
    if ('lane' in resolved) return resolved;
    return this.proposeLeadNote(organizationId, who, resolved.id, parsed);
  }

  /**
   * ONE OF THE LEAD'S OWN NOTES ABOUT THE WHOLE CHECK-IN, SAID BACK BEFORE IT REACHES EVERYBODY.
   *
   * Only ever calls `GroundsService.shareLeadContext` - the same function the old Context and
   * resources page's own "share" button calls - so the one rule this exists to keep (a note about a
   * named person can never be shared, inventory item 9) is `shareLeadContext`'s own refusal, not a
   * copy of it here. Notes about a named person are left off this list entirely, not merely refused
   * if picked, so the chat never even offers to do the one thing it cannot do.
   */
  private async shareLeadNoteByChat(organizationId: string, who: string, groundId: string, message: string): Promise<Reply> {
    const notes = await this.prisma.leadContextNote.findMany({
      where: { groundId, participantId: null, audience: 'LEAD_ONLY' as any },
      select: { id: true, text: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!notes.length) {
      return rules('add_context', text('You have no private note about this check-in waiting to be shared.'));
    }
    const quoted = /["'“](.+?)["'”]/.exec(message);
    let matches = notes;
    if (quoted) {
      const needle = quoted[1].trim().toLowerCase();
      matches = notes.filter((n) => n.text.toLowerCase().includes(needle));
    } else if (notes.length > 1) {
      matches = [];
    }
    if (matches.length !== 1) {
      const lines = notes.map((n) => `"${n.text}"`);
      return rules(
        'add_context',
        text(`I cannot tell which note you mean. Your private notes about this check-in are: ${lines.join(', ')}. Say "share the note" and put enough of its own words in quotes for me to tell them apart.`),
      );
    }
    const proposal = await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'share_lead_note',
        summary: `Shall I share "${matches[0].text}" with everybody on this check-in?`,
        payload: { groundId, noteId: matches[0].id } as never,
      },
    });
    return {
      lane: 'add_context',
      composedBy: 'rules',
      blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }],
    };
  }

  private async resolveParkedShareLeadNote(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('add_context', text('I have left the note private. Nothing was changed.'));
    }
    const payload = parked.payload as { groundId: string; noteId: string };
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
    if (!person?.linkedUserId) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text('I could not share that, because I can no longer see you in your organisation records.'));
    }
    try {
      await this.grounds.shareLeadContext(payload.groundId, person.linkedUserId, payload.noteId);
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      return rules('add_context', text('I have shared the note. Everybody on this check-in can now read it.'));
    } catch (err: any) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text(err?.message ?? 'That could not be shared.'));
    }
  }

  private async proposeLeadNote(
    organizationId: string,
    who: string,
    groundId: string,
    parsed: { about: string | null; text: string },
    carried?: { history: { role: 'user' | 'assistant'; content: string }[]; openQuestion: string | null },
  ): Promise<Reply> {
    let participantId: string | null = null;
    let aboutClause = '';
    if (parsed.about) {
      const people = await this.prisma.groundParticipant.findMany({
        where: { groundId },
        select: { id: true, nameGiven: true, user: { select: { firstName: true, lastName: true } } },
      });
      const name = parsed.about.trim().toLowerCase();
      const matches = (people as any[]).filter((p) => {
        const given = (p.nameGiven ?? '').trim().toLowerCase();
        const first = (p.user?.firstName ?? '').trim().toLowerCase();
        const full = `${p.user?.firstName ?? ''} ${p.user?.lastName ?? ''}`.trim().toLowerCase();
        return (given && given === name) || (first && first === name) || (full && full === name);
      });
      /* NEVER GUESSED (inventory item 21): no match, or more than one, is said out loud rather than picked. */
      if (matches.length === 0) {
        return rules('add_context', text(`I cannot find anybody called "${parsed.about}" on this check-in, so I have not saved the note. Say their name as it is on the check-in.`));
      }
      if (matches.length > 1) {
        return rules('add_context', text(`More than one person on this check-in could be "${parsed.about}", so I have not guessed which. Say more of their name.`));
      }
      participantId = matches[0].id;
      aboutClause = ` about ${parsed.about}`;
    }
    const proposal = await this.prisma.assistantProposal.create({
      data: {
        organizationId,
        personExternalId: who,
        kind: 'lead_note',
        summary: `Shall I keep "${parsed.text}" as a private note${aboutClause} that only you can see?`,
        payload: { groundId, participantId, text: parsed.text, ...(carried ? { carried } : {}) } as never,
      },
    });
    return {
      lane: 'add_context',
      composedBy: 'rules',
      blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }],
    };
  }

  private async resolveParkedLeadNote(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      const was = parked.payload as { groundId: string; carried?: any };
      return this.carryOn(organizationId, who, was.groundId, 'I have left it as it was. Nothing was saved.', was.carried);
    }
    const payload = parked.payload as { groundId: string; participantId: string | null; text: string; carried?: any };
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
    if (!person?.linkedUserId) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text('I could not save that, because I can no longer see you in your organisation records.'));
    }
    try {
      await this.grounds.addLeadContext(payload.groundId, person.linkedUserId, {
        participantId: payload.participantId,
        text: payload.text,
        audience: 'LEAD_ONLY',
      });
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      return this.carryOn(organizationId, who, payload.groundId, 'I have saved the note, and only you can read it.', payload.carried);
    } catch (err: any) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text(err?.message ?? 'That could not be saved.'));
    }
  }

  /*
   * --- ITEM 8: THE LEAD'S EXACT QUESTIONS FOR PEOPLE (decision 34) ---
   *
   * Lists what `GroundsService.questionsForPeople` already has waiting, and turns "confirm the
   * question for X" or "leave out the question for X" into a proposal that says the exact sentence
   * back before `confirmQuestionForPerson`/`declineQuestionForPerson` - the routes the old Context and
   * resources page's own cards call, the lead's or (decision 63, once the lead has left) an admin's -
   * ever runs.
   */
  private async questionsForPeopleByChat(
    organizationId: string,
    who: string | null,
    userId: string | null,
    groundId: string | undefined,
    message: string,
  ): Promise<Reply> {
    if (!who || !userId) {
      const { line, options } = whatICanDoWith(message);
      return rules('unplaced', text(line), picker(options));
    }
    const resolved = await this.resolveGroundFor(organizationId, who, userId, groundId, message, 'questions_for_people');
    if ('lane' in resolved) return resolved;

    const askedOfOne = parseAskAPerson(message);
    if (askedOfOne) return this.proposeAQuestionForAPerson(organizationId, who, userId, resolved.id, askedOfOne);

    let cards: { id: string; who: string; exactQuestion: string; status: 'waiting' | 'confirmed' }[];
    try {
      cards = (await this.grounds.questionsForPeople(resolved.id, userId)) as any;
    } catch (err: any) {
      return rules('add_context', text(err?.message ?? 'I could not read the questions for people on this check-in.'));
    }
    const waiting = cards.filter((c) => c.status === 'waiting');

    const findByName = (raw: string) => {
      const name = raw.trim().replace(/[?.!]+$/, '').toLowerCase();
      return waiting.filter((c) => c.who.toLowerCase() === name || c.who.toLowerCase().includes(name) || name.includes(c.who.toLowerCase()));
    };

    const decline = waiting.length ? /\b(?:decline|leave\s+out)\s+(?:the\s+)?question\s+for\s+(.+)/i.exec(message) : null;
    const confirm = waiting.length ? /\bconfirm\s+(?:the\s+)?question\s+for\s+(.+)/i.exec(message) : null;
    /*
     * CONFIRMING WITH THE LEAD'S OWN CHANGED WORDING (decision 34; decision 50, piece 3, item 3):
     * "ask Ben 'how are the Lagos numbers looking?' instead". Read before decline/confirm above so it
     * is tried first, though neither of those patterns matches this shape anyway.
     */
    const reword = waiting.length ? /\bask\s+(.+?)\s+["'“](.+?)["'”]\s*(?:instead)?\s*[.!]?\s*$/i.exec(message) : null;

    if (reword) {
      const found = findByName(reword[1]);
      if (found.length !== 1) return rules('add_context', text(`I cannot tell which question you mean. The people waiting are ${((w) => w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : (w[0] ?? ''))(waiting.map((c) => c.who))}.`));
      const newQuestion = reword[2].trim();
      if (!newQuestion) return rules('add_context', text('Put the question you want asked in quotes.'));
      const proposal = await this.prisma.assistantProposal.create({
        data: {
          organizationId, personExternalId: who, kind: 'question_for_person',
          summary: `I will ask ${found[0].who}, word for word, "${newQuestion}" in ${found[0].who}'s next check-in. Shall I keep it for then?`,
          payload: { groundId: resolved.id, itemId: found[0].id, action: 'confirm', exactQuestion: newQuestion } as never,
        },
      });
      return { lane: 'add_context', composedBy: 'rules', blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }] };
    }

    if (decline) {
      const found = findByName(decline[1]);
      if (found.length !== 1) return rules('add_context', text(`I cannot tell which question you mean. The people waiting are ${((w) => w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : (w[0] ?? ''))(waiting.map((c) => c.who))}.`));
      const proposal = await this.prisma.assistantProposal.create({
        data: {
          organizationId, personExternalId: who, kind: 'question_for_person',
          summary: `Shall I leave out the question for ${found[0].who}, ${quotedThenEnding(found[0].exactQuestion ?? '', '?')}`,
          payload: { groundId: resolved.id, itemId: found[0].id, action: 'decline' } as never,
        },
      });
      return { lane: 'add_context', composedBy: 'rules', blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }] };
    }

    if (confirm) {
      const found = findByName(confirm[1]);
      if (found.length !== 1) return rules('add_context', text(`I cannot tell which question you mean. The people waiting are ${((w) => w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : (w[0] ?? ''))(waiting.map((c) => c.who))}.`));
      const proposal = await this.prisma.assistantProposal.create({
        data: {
          organizationId, personExternalId: who, kind: 'question_for_person',
          summary: `I will ask ${found[0].who}, word for word, "${found[0].exactQuestion}" in ${found[0].who}'s next check-in. Shall I keep it for then?`,
          payload: { groundId: resolved.id, itemId: found[0].id, action: 'confirm' } as never,
        },
      });
      return { lane: 'add_context', composedBy: 'rules', blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }] };
    }

    /* Nothing waiting was named: a question for one person in any words is read by the model and said back before it is kept (D-167). */
    const askedInOtherWords = await this.aQuestionForOnePersonReadByTheModel(message);
    if (askedInOtherWords) return this.proposeAQuestionForAPerson(organizationId, who, userId, resolved.id, askedInOtherWords);
    /* Not a question to ask, and the check-in asks some already: one of them is to be left out, which the set-up does. */
    if (!waiting.length && cards.length) return this.offerToOpenOne(organizationId, who, who, message, GUIDE_BY_KEY.get('change_a_check_in')!.does);
    /* Never "there is no question waiting" to a lead who has just asked for one (D-167): what could not be read is said, and how to say it. */
    if (!waiting.length) return rules('add_context', text(`I could not tell who you want asked on "${resolved.label}", or what. Say the person and the question, for example: Ask Faith, word for word, has the release gone out?`));
    const lines = waiting.map((c) => `${c.who}: "${c.exactQuestion}"`);
    return rules(
      'add_context',
      text(`Waiting to be confirmed:\n${lines.join('\n')}\nSay "confirm the question for" a name to send one, or "leave out the question for" a name to drop it.`),
    );
  }

  /**
   * MORE TIME, ASKED ON THE CHECK-IN IT IS ABOUT (20-day run, day 02, D-172; decided for the client). Aisha's "Can I have more time on my
   * check-in? I need till Friday." went to Kevin as a loose message, and which check-in was never asked. The check-in is found as every
   * set-up door finds one (resolveGroundFor, which asks once when several are open), and the ask is the out-of-time page's own
   * (AskingForMoreTimeService.ask): once a day, the lead emailed with her words. What it did is said from what it returned.
   */
  private async askForMoreTime(organizationId: string, who: string, userId: string, groundId: string | undefined, message: string): Promise<Reply> {
    const lane = 'ask_for_more_time';
    const resolved = await this.resolveGroundFor(organizationId, who, userId, groundId, message, 'more_time');
    if ('lane' in resolved) return resolved.lane === 'unplaced' ? rules(lane, text('You are not taking part in a check-in that is open, so there is no check-in to ask for more time on.')) : resolved;
    const moreTime = await Promise.resolve().then(() => this.moduleRef?.get(AskingForMoreTimeService, { strict: false })).catch(() => null);
    if (!moreTime) return rules(lane, text('I could not ask for more time just now. Please try again in a few minutes.'));
    try {
      const done = await moreTime.ask(resolved.id, userId, new Date(), message);
      /* Who it went to, and why: the person who runs that check-in, whoever she named (D-172). */
      const lead = done.leadFirstName ? `${done.leadFirstName}, who runs "${done.checkInName}",` : `the person who runs "${done.checkInName}"`;
      return rules(lane, text(`I have asked ${lead} for more time on it, in your words. Only the person who runs a check-in can give more time on it. You can ask again tomorrow if you need to.`));
    } catch (err: any) {
      return rules(lane, text(whatAPersonMayReadOf(err, 'I could not ask for more time just now. Please try again in a few minutes.')));
    }
  }

  /**
   * A QUESTION FOR ONE PERSON IN ANY WORDS (D-167). "In D2 login fix once, ask Faith exactly this question, word for word: Is pull request 212
   * merged, yes or no?" was answered "I cannot set the wording of the question". The model that reads what a lead said in the context chat
   * (whatKindOfThingWasSaid) reads who and what, and the question is put in the lead's words the way parseAskAPerson's are, so a question
   * written to the person is kept word for word. Null when it is not a question for one person.
   */
  private async aQuestionForOnePersonReadByTheModel(message: string): Promise<{ name: string; leadWords: string; everyone?: boolean; everyRound?: boolean } | null> {
    if (!this.engine) return null;
    const heard = await whatKindOfThingWasSaid(this.engine as any, message, null).catch(() => null);
    if (heard?.kind !== 'question_for_person' || !heard.question?.trim()) return null;
    return aQuestionSaid(heard);
  }

  /**
   * "ASK AMANI WHETHER THE KILIMANI SHOPS HAVE PAID", SAID BACK AS THE EXACT QUESTION (request 92,
   * point 11; decision 34). Nothing is kept and nobody is asked until the lead says yes to the
   * sentence, and a lead's own question, written to the person, is kept in her words.
   */
  private async proposeAQuestionForAPerson(
    organizationId: string,
    who: string,
    userId: string,
    groundId: string,
    asked: { name: string; leadWords: string; everyone?: boolean; everyRound?: boolean },
  ): Promise<Reply> {
    let q: Awaited<ReturnType<GroundsService['theQuestionForAPerson']>>;
    try {
      q = await this.grounds.theQuestionForAPerson(groundId, userId, asked);
    } catch (err: any) {
      return rules('add_context', text(err?.message ?? 'I could not work out that question, so nothing was asked.'));
    }
    /* Asked for every week or every check-in, it is kept for every round, and said so (D-292M); otherwise once, in their next check-in. */
    const everyRound = asked.everyRound === true;
    const people = (q.people ?? [{ ...q, leadWords: asked.leadWords }]).map((p) => ({ ...p, ...(everyRound ? { everyRound: true } : {}) }));
    const names = people.map((p) => p.who);
    const everyone = names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    const whose = names.length > 1 ? 'their' : `${names[0].split(/\s+/)[0]}'s`;
    const aways = (await Promise.all(names.map((n) => this.anAwayNoteFor(organizationId, userId, n)))).filter(Boolean).join(' ');
    const proposal = await this.prisma.assistantProposal.create({
      data: {
        organizationId, personExternalId: who, kind: 'question_for_person',
        summary: `I will ask ${everyone}, word for word, "${q.exactQuestion}" ${everyRound ? 'in every check-in' : `in ${whose} next check-in`}.${aways ? ` ${aways}` : ''} Shall I keep it${everyRound ? '' : ' for then'}?`,
        payload: { groundId, action: 'keep', participantId: q.participantId, leadWords: people[0].leadWords, exactQuestion: q.exactQuestion, people } as never,
      },
    });
    return { lane: 'add_context', composedBy: 'rules', blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }] };
  }

  /** The yes to a question for one person or several: each is kept through the one door, and what each keep says is said (D-167). */
  private async keepEachQuestion(groundId: string, userId: string, people: { participantId: string; leadWords: string; exactQuestion: string; everyRound?: boolean }[]) {
    /* Said once for all of them, from what each keep returned (D-292M: "I have confirmed it." was said once per person). */
    const results: any[] = [];
    for (const p of people) results.push(await this.grounds.keepAQuestionForAPerson(groundId, userId, p));
    return { say: whatConfirmingSays(results.map((r) => ({ who: r.who, exactQuestion: r.exactQuestion, everyRound: r.everyRound }))) };
  }

  private async resolveParkedQuestionForPerson(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    if (decision === 'decline') {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DECLINED', resolvedAt: new Date() } });
      return rules('add_context', text('I have left it as it was. Nothing was asked.'));
    }
    const payload = parked.payload as { groundId: string; itemId: string; action: 'confirm' | 'decline' | 'keep'; exactQuestion?: string | null; participantId?: string; leadWords?: string; people?: { participantId: string; leadWords: string; exactQuestion: string }[] };
    const person = await this.prisma.person.findFirst({ where: { organizationId, externalId: who }, select: { linkedUserId: true } });
    if (!person?.linkedUserId) {
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text('I could not save that, because I can no longer see you in your organisation records.'));
    }
    try {
      const result = payload.action === 'keep'
        ? await this.keepEachQuestion(payload.groundId, person.linkedUserId, payload.people ?? [{ participantId: payload.participantId as string, leadWords: payload.leadWords as string, exactQuestion: payload.exactQuestion as string }])
        : payload.action === 'decline'
        ? await this.grounds.declineQuestionForPerson(payload.groundId, person.linkedUserId, payload.itemId)
        /* THE LEAD'S OWN CHANGED WORDING (decision 34; decision 50, piece 3, item 3): with
           `exactQuestion` set, `confirmQuestionForPerson` takes it word for word as the question,
           replacing whatever was waiting - the same call the "as shown" confirm makes with nothing. */
        : await this.grounds.confirmQuestionForPerson(payload.groundId, person.linkedUserId, payload.itemId, {
            exactQuestion: payload.exactQuestion ?? undefined,
          });
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'ACCEPTED', resolvedAt: new Date() } });
      return rules('add_context', text((result as any).say));
    } catch (err: any) {
      /* DECISION 63: an admin who listed the questions, while the lead is still in the organisation,
         can still be refused here, honestly - `confirmQuestionForPerson`/`declineQuestionForPerson`
         are the lead's, or an admin's only once the lead has left. */
      await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } });
      return rules('add_context', text(err?.message ?? 'That could not be saved.'));
    }
  }

  /* --- to-dos: a note to yourself, apart from anything promised to anybody --- */

  private async addAToDo(organizationId: string, who: string | null, subject: string, message: string): Promise<Reply> {
    if (!who) return rules('add_a_to_do', text('I cannot see you in your organisation records, so I have no list to put that on.'));
    const todo = readToDo(subject, message);
    if (!todo) return rules('add_a_to_do', text('What goes on the list? A few words is enough.'));
    const proposal = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: 'todo', summary: toDoProposal(todo), payload: todo as any },
    });
    return {
      lane: 'add_a_to_do',
      composedBy: 'rules',
      blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }],
    };
  }

  /**
   * WITHDRAWING YOUR OWN REQUEST TO SPEND (D-14-R2-03). Gloria asked to take back a request she had made twice, and read "I cannot withdraw a
   * spend request here". Only her own requests that still wait are read (the spending suite's `mine`); the one she means is read by the model
   * from that list when there are several, said back, and withdrawn on her yes by the suite, which tells whoever was deciding it.
   */
  private async proposeAWithdrawal(organizationId: string, who: string, userId: string, message: string): Promise<Reply> {
    const lane = 'ask_to_spend';
    if (!this.spending) return rules(lane, whyNot(SPENDING_IS_OFF_FOR_YOUR_QUESTION));
    let refused: string | null = null;
    const mine = await this.spending.mine({ userId, organizationId }).catch((err) => { refused = theSuiteRefusal(err); return null; });
    if (!mine) return rules(lane, whyNot(refused ?? SPENDING_IS_OFF_FOR_YOUR_QUESTION));
    const thing = (r: { amount: number; what: string }) => `your request to spend ${spendInWords(r.amount, mine.currency, r.what)}`;
    const waiting = mine.requests.filter((r) => r.status === 'waiting');
    if (!waiting.length) return rules(lane, text(['You have no request to spend that is still waiting, so there is nothing to withdraw.', ...mine.requests.slice(0, 3).map((r) => r.where)].join(' ')));
    let left = waiting;
    if (waiting.length > 1) {
      const raw = await readTheRequest(this.engine as any, this.prompts as any, message, new Date(), waiting.map((r) => ({ id: r.id, firstName: null, kind: 'spend', thing: `${thing(r)}, asked for on ${r.askedOn}` }))).catch(() => ({} as TheDraft));
      if (raw.which) left = waiting.filter((r) => r.id === raw.which);
    }
    if (left.length !== 1) {
      return rules(lane, text(`You have ${waiting.length} requests to spend still waiting. Which one do you want to withdraw? ${waiting.map((r) => `${thing(r).charAt(0).toUpperCase()}${thing(r).slice(1)}, asked for on ${saidAsADay(r.askedOn)}.`).join(' ')}`));
    }
    const r = left[0];
    const say = `You are withdrawing ${thing(r)}, asked for on ${saidAsADay(r.askedOn)}. Once it is withdrawn, nobody can approve it, and I will tell whoever is deciding it. Is that right?`;
    const row = await this.prisma.assistantProposal.create({ data: { organizationId, personExternalId: who, kind: WITHDRAWAL_KIND, summary: say, payload: { ref: r.id, thing: thing(r) } as never }, select: { id: true } });
    return { lane, composedBy: 'rules', blocks: [text(say), { type: 'proposal', proposalId: row.id, summary: say }] };
  }

  private async resolveParkedWithdrawal(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const lane = 'ask_to_spend';
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() } });
    const p = (parked.payload ?? {}) as { ref?: string; thing?: string };
    const yours = String(p.thing ?? 'your request to spend');
    if (decision === 'decline') return rules(lane, text(`All right. ${yours.charAt(0).toUpperCase()}${yours.slice(1)} is still waiting, and nothing has changed.`));
    const me = await this.theSignInOf(organizationId, who);
    if (!this.spending || !me.linkedUserId || !p.ref) return rules(lane, text('I could not withdraw it. Nothing has changed.'));
    try {
      const done = await this.spending.withdraw({ userId: me.linkedUserId, organizationId }, p.ref);
      const told = done.wasWaitingFor && done.wasWaitingFor !== 'you' ? ` I have told ${done.wasWaitingFor} that there is nothing to decide.` : '';
      return rules(lane, text(`${yours.charAt(0).toUpperCase()}${yours.slice(1)} is withdrawn now.${told}`));
    } catch (err) {
      return rules(lane, text(`I could not withdraw it. ${whatAPersonMayReadOf(err, 'Nothing has changed.')}`));
    }
  }

  private async resolveParkedToDo(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    await this.prisma.assistantProposal.update({
      where: { id: parked.id },
      data: { state: decision === 'accept' ? 'ACCEPTED' : 'DECLINED', resolvedAt: new Date() },
    });
    if (decision === 'decline') return rules('add_a_to_do', text('I have left it as it was. Nothing was added.'));
    const payload = parked.payload as { text: string; dueSaid: string | null };
    await this.prisma.todo.create({
      data: { organizationId, personExternalId: who, text: payload.text, dueSaid: payload.dueSaid, dueAt: null, source: 'chat' },
    });
    return rules('add_a_to_do', text(addedToYourToDos(payload)));
  }

  private async myToDos(organizationId: string, who: string | null): Promise<Reply> {
    if (!who) return rules('my_to_dos', text('I cannot see you in your organisation records, so I have no list to read.'));
    const open = await this.prisma.todo.findMany({
      where: { organizationId, personExternalId: who, state: 'OPEN' },
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
    });
    const listed = rules('my_to_dos', text(listToDos(open)));
    return open.length ? this.withItsSource(listed, YOUR_TO_DOS_SOURCE) : listed;
  }

  /**
   * TICKING SOMETHING OFF IS SAID BACK FIRST (week 18). It used to close on a matching sentence; now
   * it parks a question, and only a yes through `POST /ask/answer` closes it. It reaches the
   * person's own to-dos and their own commitments and nobody else's: not even a lead marks
   * somebody's commitment done, because the person doing the thing owns the answer.
   */
  private async tickOffAToDo(organizationId: string, who: string | null, said: string): Promise<Reply> {
    if (!who) return rules('tick_off_a_to_do', text('I cannot see you in your organisation records, so I have no list to close anything on.'));
    const todos = await this.prisma.todo.findMany({ where: { organizationId, personExternalId: who, state: 'OPEN' } });
    const commitments = await withoutCommitmentsFromGoalsNotToldYet(this.prisma, await this.prisma.commitment.findMany({ where: { organizationId, personExternalId: who, state: 'OPEN', ...notFromAKeptCheckIn(await keptInTheApp(this.prisma as any, organizationId), 'sourceGroundId') } }));
    const open = [
      ...todos.map((t: any) => ({ id: `todo:${t.id}`, text: t.text as string, dueSaid: (t.dueSaid ?? null) as string | null })),
      ...commitments.map((c: any) => ({ id: `commitment:${c.id}`, text: c.text as string, dueSaid: (c.dueSaid ?? null) as string | null })),
    ];
    /*
     * THE LIST MY WORK SHOWS IS THE LIST READ HERE (D-03-09). Pieter's "Mark my pump test plan to-do as done." read "Your list is empty", while
     * My work listed "Attach the pump test plan to the record today": My work's To do is built from what he said in his check-ins
     * (thePromisesOf), and this read the to-do table alone. Both now read his promises from that one owner; one made in a check-in is closed
     * there, from what he says and sends, so he is told where, and asked for its proof.
     */
    const userId = await this.signedInAs(organizationId, who).catch(() => null);
    const here = await this.theCheckInsReadHere(organizationId);
    const places: any[] = userId ? ((await Promise.resolve().then(() => this.prisma.groundParticipant.findMany({ where: { userId, leftAt: null, ground: here }, select: { id: true, groundId: true, ground: { select: { label: true } } } })).catch(() => [])) ?? []) : [];
    const labelOf = new Map(places.map((x: any) => [x.groundId, String(x.ground?.label ?? '')]));
    const promised = places.length ? (await thePromisesOf(this.prisma, places.map((x: any) => x.id), (g) => labelOf.get(g) ?? '').catch(() => [] as any[])).filter((p: any) => p.open) : [];
    const inACheckIn = promised.map((p: any) => ({ id: `promise:${p.groundId}`, text: String(p.text ?? p.raw ?? ''), dueSaid: (p.whenSaid ?? null) as string | null }))
      .filter((p) => p.text && !open.some((o) => o.text.trim().toLowerCase() === p.text.trim().toLowerCase()));
    const which = whichToDo(said, [...open, ...inACheckIn]);
    if (!('none' in which) && !('several' in which) && which.one.id.startsWith('promise:')) {
      const label = labelOf.get(which.one.id.slice('promise:'.length)) ?? '';
      return rules('tick_off_a_to_do', text(`"${which.one.text}" is on your list from your check-in${label ? ` "${label}"` : ''}, so it is closed there. Say it is done in that check-in, and add what shows it is done, so it is on the record.`));
    }
    if ('none' in which) {
      const colleague = await this.aColleagueNamedIn(organizationId, who, said);
      if (colleague) return rules('tick_off_a_to_do', text(onlyTheyCanChangeIt(colleague)));
      const all = [...open, ...inACheckIn];
      return rules('tick_off_a_to_do', text(all.length ? `Nothing on your list reads like "${said}". ${listToDos([...todos, ...inACheckIn])}` : 'Your list is empty, so there is nothing to close.'));
    }
    if ('several' in which) return rules('tick_off_a_to_do', text(`More than one of these could be it. Which?\n${which.several.map((t) => `- ${t.text}`).join('\n')}`));
    const [kind, id] = which.one.id.split(':');
    const tick: ATick = { kind: kind as ATick['kind'], id, text: which.one.text };
    return this.parkAChange('tick_off_a_to_do', organizationId, who, 'tick_off', tickProposal(tick), tick);
  }

  /** One question parked, and the same sentence shown, with the proposal the screen answers. */
  private async parkAChange(lane: Lane, organizationId: string, who: string, kind: string, summary: string, payload: object): Promise<Reply> {
    const proposal = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind, summary, payload: payload as any },
    });
    return { lane, composedBy: 'rules', blocks: [text(proposal.summary), { type: 'proposal', proposalId: proposal.id, summary: proposal.summary }] };
  }

  /**
   * THE FIRST NAME OF A COLLEAGUE THE ASKER NAMED, never anybody the asker did not name. A refusal
   * built from what the asker typed tells them nothing they did not already say.
   */
  private async aColleagueNamedIn(organizationId: string, who: string, said: string): Promise<string | null> {
    const people = await this.prisma.person.findMany({
      where: { organizationId, active: true },
      select: { externalId: true, displayName: true, givenName: true },
    });
    for (const p of people as any[]) {
      if (p.externalId === who) continue;
      const first = ((p.givenName ?? p.displayName ?? '') as string).trim().split(/\s+/)[0];
      if (first.length >= 2 && new RegExp(`\\b${first.replace(/[^a-z0-9]/gi, '')}(?:['’]s)?\\b`, 'i').test(said)) return first;
    }
    return null;
  }

  /**
   * THE COMMITMENTS THIS PERSON MAY MOVE. Their own, and - only for a lead - the ones the lead made
   * for somebody on a check-in the lead runs. A commitment somebody made for themselves is theirs to
   * move, whoever runs the check-in.
   */
  private async commitmentsIMayMove(organizationId: string, who: string, userId: string | null) {
    const own = await withoutCommitmentsFromGoalsNotToldYet(this.prisma, await this.prisma.commitment.findMany({ where: { organizationId, personExternalId: who, state: 'OPEN', ...notFromAKeptCheckIn(await keptInTheApp(this.prisma as any, organizationId), 'sourceGroundId') } }));
    const out: { id: string; text: string; dueAt: Date | null; dueSaid: string | null; ownerExternalId: string; mine: boolean }[] =
      (own as any[]).map((c) => ({ id: c.id, text: c.text, dueAt: c.dueAt ?? null, dueSaid: c.dueSaid ?? null, ownerExternalId: c.personExternalId, mine: true }));
    if (userId) {
      const setByMe = await this.prisma.personObjective.findMany({
        where: { authoredBy: 'lead', status: 'OPEN', ground: { ...await this.theCheckInsReadHere(organizationId), initiatorId: userId } },
        select: { id: true },
      });
      const ids = (setByMe as any[]).map((o) => o.id);
      if (ids.length) {
        const forOthers = await this.prisma.commitment.findMany({
          where: { organizationId, state: 'OPEN', sourcePersonObjectiveId: { in: ids }, personExternalId: { not: who } },
        });
        for (const c of forOthers as any[]) {
          out.push({ id: c.id, text: c.text, dueAt: c.dueAt ?? null, dueSaid: c.dueSaid ?? null, ownerExternalId: c.personExternalId, mine: false });
        }
      }
    }
    return out;
  }

  private async firstNameOf(organizationId: string, externalId: string): Promise<string> {
    const p: any = await this.prisma.person.findFirst({ where: { organizationId, externalId }, select: { displayName: true, givenName: true } });
    return ((p?.givenName ?? p?.displayName ?? 'them') as string).trim().split(/\s+/)[0];
  }

  /**
   * MOVING A DEADLINE, SAID BACK. The day is read in code, by the reader the product uses for a date
   * said in a check-in, or asked for. Nothing is moved here: the exact change is parked as a
   * question, and only a yes moves it.
   */
  private async moveADeadline(organizationId: string, who: string | null, userId: string | null, message: string): Promise<Reply> {
    if (!who) return rules('move_a_deadline', text('I cannot see you in your organisation records, so I have nothing of yours to move.'));
    /*
     * A MOVE IS A CHANGE TO THE RECORD, READ BY THE ONE CHECK THAT READS AND WRITES THE PROMISES (retest 39, D-03-R38-01, D-03-R39-02). This lane
     * read only the older list, which no longer holds promises made in check-ins, matched the words, and answered Moses with another
     * organisation's example; his list kept the old day. Whoever has an account here is understood by the correction check, which writes the
     * new day on the promise. The words-only reading below stays for a person with no account (the developer API).
     */
    if (userId) {
      const checked = await this.aCorrectionChecked(organizationId, userId, message, undefined, true).catch(() => null);
      if (checked?.reply) return rules('move_a_deadline', text(checked.reply));
    }
    const move = readAMove(message);
    if (!move) return rules('move_a_deadline', text(thereIsNoMoveToRead()));

    const mine = await this.commitmentsIMayMove(organizationId, who, userId);
    const which = whichToDo(move.what, mine);
    if ('none' in which) {
      const colleague = await this.aColleagueNamedIn(organizationId, who, move.what);
      if (colleague) return rules('move_a_deadline', text(onlyTheyCanChangeIt(colleague)));
      /* "Move our company to the Business plan" moves no commitment: what she means is read by the model, with the plan, its prices and the
         free month it now carries (D-18-08: Neema read "You have no open commitments to move."). */
      if (userId && 'ask' in readTheDay(move.whenSaid, new Date())) return this.aQuestionAnsweredFromTheDocuments(organizationId, who, userId, null, message);
      if (userId) return rules('move_a_deadline', whyNot(await this.whyNoDayWasMoved(organizationId, userId)));
      return rules('move_a_deadline', text(mine.length
        ? `Nothing you may move reads like "${move.what}". Say part of the words of the commitment you mean.`
        : 'You have no open commitments to move.'));
    }
    if ('several' in which) return rules('move_a_deadline', text(`More than one of these could be it. Which?\n${which.several.map((t) => `- ${t.text}`).join('\n')}`));

    const day = readTheDay(move.whenSaid, new Date());
    if ('ask' in day) return rules('move_a_deadline', text(day.ask));

    const one = which.one as (typeof mine)[number];
    const proposal: AMove = {
      commitmentId: one.id,
      text: one.text,
      ownerExternalId: one.ownerExternalId,
      ownerFirstName: one.mine ? null : await this.firstNameOf(organizationId, one.ownerExternalId),
      was: { at: one.dueAt ? one.dueAt.toISOString() : null, said: one.dueAt ? null : one.dueSaid },
      toISO: day.date.toISOString(),
      toSaid: move.whenSaid,
    };
    return this.parkAChange('move_a_deadline', organizationId, who, 'move_deadline', moveProposal(proposal), proposal);
  }

  /** Why nothing was moved, for the writer who says it: a goal's day is its lead's to move, so a lead is asked which goal, and anybody else is told who can. */
  private async whyNoDayWasMoved(organizationId: string, userId: string): Promise<string> {
    const nothing = 'No day has been moved, and the day on record stands.';
    if ((await this.theCheckInsSheRuns(organizationId, userId, null)).length) return `${nothing} It was not clear which goal you mean. You can move the day of any goal in a check-in you run, by naming the goal and the new day.`;
    const places: any[] = await this.prisma.groundParticipant.findMany({ where: { userId, leftAt: null, ground: await this.theCheckInsReadHere(organizationId) }, select: { ground: { select: { label: true, initiator: { select: { firstName: true, lastName: true } } } } } }).catch(() => [] as any[]);
    const leads = [...new Set(places.map((p) => { const by = [p.ground?.initiator?.firstName, p.ground?.initiator?.lastName].filter(Boolean).join(' '); return by ? `${by} runs "${p.ground.label}"` : ''; }).filter(Boolean))];
    return `${nothing} Only the person who runs a check-in can move the day of a goal in it.${leads.length ? ` ${leads.join('. ')}.` : ''}`;
  }

  /**
   * ADDING A COMMITMENT, SAID BACK. It is always the asker's own: nobody adds one in somebody else's name.
   * What they will do and the day they gave are read by the model into the one draft, in any words, so "I will finish the last five tanks by
   * mid March" is asked back with 15 March, and "by Monday 15 March" is never read as next Monday (retest 33, D-03-R32-01, D-03-R33-01).
   * The rules' reading stays only for when the model reads nothing.
   */
  /**
   * THE CHECK-IN A PROMISE BELONGS TO, where it plainly belongs to one of theirs, so it is that check-in's promise on every page that reads one:
   * the check-in Ask was opened in, else the one the model reads it as about, with their running check-ins listed beside the message (retest 34,
   * D-03-R34-01: Moses's new Kakumiro aim, and then the job cards he said he would bring, were kept apart from R8-03, so Ask, My work and the
   * R8-03 board read none). Null where it belongs to none. The model's draft of the message comes back with it, so it is read once.
   */
  private async theCheckInAPromiseBelongsTo(organizationId: string, userId: string | null, groundId: string | null, message: string): Promise<{ draft: TheDraft; checkIn: { groundId: string; label: string } | null }> {
    const places: any[] = userId ? ((await Promise.resolve((this.prisma as any).groundParticipant?.findMany?.({
      where: { userId, leftAt: null, ground: { organizationId, status: { notIn: A_GROUND_IS_OVER } } }, select: { groundId: true, ground: { select: { label: true } } },
    })).catch(() => [])) ?? []) : [];
    const draft = await readTheRequest(this.engine as any, this.prompts as any, message, new Date(), places.map((p) => ({ id: String(p.groundId), firstName: null, kind: 'check-in', thing: `the check-in "${p.ground?.label}"` }))).catch(() => ({} as TheDraft));
    const place = places.find((p) => p.groundId === (groundId ?? draft.which));
    return { draft, checkIn: place ? { groundId: String(place.groundId), label: String(place.ground?.label ?? '') } : null };
  }

  private async addACommitmentByChat(organizationId: string, who: string | null, userId: string | null, groundId: string | undefined, message: string): Promise<Reply> {
    if (!who) return rules('add_a_commitment', text('I cannot see you in your organisation records, so I have nowhere to write that.'));
    const { draft, checkIn } = await this.theCheckInAPromiseBelongsTo(organizationId, userId, groundId ?? null, message);
    const on = draft.dueOn ? new Date(`${draft.dueOn}T00:00:00Z`) : null;
    const c = draft.promise ? { text: draft.promise, dueSaid: on ? `by ${theDay(on)}` : null } : readACommitment(message);
    if (!c) return rules('add_a_commitment', text(noCommitmentToRead()));
    let dueISO = on?.toISOString() ?? null;
    if (c.dueSaid && !dueISO) {
      const day = readTheDay(c.dueSaid, new Date());
      if ('ask' in day) return rules('add_a_commitment', text(day.ask));
      dueISO = day.date.toISOString();
    }
    const addition: AnAddition = { text: c.text, dueSaid: c.dueSaid, dueISO, checkIn };
    return this.parkAChange('add_a_commitment', organizationId, who, 'add_commitment', additionProposal(addition), addition);
  }

  /**
   * THE YES OR THE NO TO ONE OF THE THREE. Everything is checked again here, at the moment of the
   * yes, because what a person could change when the question was asked is not what they may change
   * now: the commitment may have closed, or the check-in may have passed to somebody else.
   */
  /** The running check-ins this person runs, with their goals on record and their people: what a goal change in Ask is read against. */
  private async theCheckInsSheRuns(organizationId: string, userId: string, groundId: string | null): Promise<(ACheckInSheRuns & { leadParticipantId: string | null })[]> {
    const rows: any[] = await Promise.resolve((this.prisma as any).ground?.findMany?.({
      where: { organizationId, initiatorId: userId, status: { notIn: ['RESOLVED', 'CLOSED'] }, ...(groundId ? { id: groundId } : {}) },
      select: {
        id: true, label: true,
        objectives: { select: { id: true, name: true, target: true, ownerParticipantId: true, dueOn: true } },
        participants: { select: { id: true, partyType: true, nameGiven: true, email: true, user: { select: { id: true, firstName: true, lastName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    })).catch(() => []) ?? [];
    /* Somebody invited and not joined yet is named from the organisation, the one place their name is kept (D-273W: Musa Kiprono, invited to
       D2R Loads weekly by address, had no name here, so Achieng's deadline for him was read as setting nothing, and the check-in said it was ready). */
    for (const g of rows) await withTheirNamesFromTheOrganisation(this.prisma as any, organizationId, g.participants ?? []);
    return rows.map((g) => ({
      id: g.id, label: g.label ?? 'your team', goals: g.objectives ?? [],
      /* Everyone by the full name on the record, the same way for each (D-290M: "Yaw's target" beside "Adwoa Sarpong's target"): joined, their
         first and last name; not joined yet, the whole name given (D-242M). Two people who share a first name are told apart by it too (D-194). */
      people: (g.participants ?? []).map((p: any) => ({ id: p.id, firstName: (p.user?.firstName ? [p.user.firstName, p.user.lastName].filter(Boolean).join(' ') : String(p.nameGiven ?? '')).trim() || null })),
      leadParticipantId: (g.participants ?? []).find((p: any) => p.user?.id === userId)?.id ?? null,
    }));
  }

  /** A goal change said in Ask: read against the goals on record, said back, and kept waiting for her yes. Null where the message changes no goal. */
  /** The goal reader, asked of a message from somebody who runs check-ins: a change it finds is said back for her yes, and any open goal draft is let go (D-226). One road for Ask's lane and for a correction (D-351M). */
  private async theGoalChangeSaidBackFirst(organizationId: string, who: string, userId: string, groundId: string | null, message: string, movesADay = false): Promise<Reply | null> {
    const proposed = await this.aGoalChangeSaidBack(organizationId, who, userId, groundId, message, undefined, movesADay).catch(() => null);
    if (!proposed) return null;
    await Promise.resolve().then(() => this.prisma.objectiveDraft.updateMany({ where: { organizationId, initiatorExternalId: who, state: { in: ['DRAFTING', 'CONTESTED'] } }, data: { state: 'ABANDONED' } })).catch(() => undefined);
    return proposed;
  }

  /**
   * A MESSAGE RIGHT AFTER A YES, ABOUT THE TARGETS JUST KEPT (D-340M). "Nana Ama has 2 because both refund clients are hers from last year.", sent
   * a minute after the refund targets were kept, was read as an answer to a check-in and got "Which is this for? Reply with the number.", and the
   * reason was lost. While the last thing Ask said to her is the targets it has just kept, her next message is read first by the goal reader,
   * with what she first said and what was kept, the same reader that made the say-back. Null when it changes nothing about them, so the door
   * places it as before.
   */
  async aboutTheTargetsJustKept(organizationId: string, personId: string, message: string, door?: { channel: 'whatsapp' } | { channel: 'email'; thread?: string | null }, remembered = true): Promise<Reply | null> {
    /*
     * ON THE DOOR IT WAS SAID ON (D-362M, D-370M, D-363M, retest 10). The doors asked this outside their own door, so what it said back was
     * stamped as said on the web: Zainab's second set on WhatsApp, Bashir's and Kwabena's by email, and Kwabena's reason, each said back and then
     * never found by his plain yes on WhatsApp or by email, which reads only what waits on its own door. He read "Great, thanks for confirming."
     * and the set again, or his yes went to a check-in set-up waiting there ("I have stopped setting it up"), or "which check-in do you mean".
     */
    if (door?.channel === 'whatsapp' && !askedOnWhatsApp()) return onWhatsApp(() => this.aboutTheTargetsJustKept(organizationId, personId, message, door));
    if (door?.channel === 'email' && theChannel() !== 'email') return byEmail(() => this.aboutTheTargetsJustKept(organizationId, personId, message, door), door.thread ?? null);
    const me = await this.prisma.person.findFirst({ where: { id: personId, organizationId }, select: { externalId: true, linkedUserId: true, email: true } }).catch(() => null);
    const who = me?.externalId && !isAGuestsKey(me.externalId) ? me.externalId : null;
    if (!who) return null;
    const kept: any = await Promise.resolve((this.prisma as any).assistantProposal?.findFirst?.({ where: { organizationId, personExternalId: who, kind: GOAL_CHANGE_KIND, state: 'ACCEPTED', resolvedAt: { gte: new Date(Date.now() - 30 * 60_000) } }, orderBy: { resolvedAt: 'desc' } })).catch(() => null);
    if (!kept) return null;
    /*
     * ONLY WHILE THE KEEP IS THE LAST THING SAID (D-362M). A yes answers whatever was said back last. "yes" to adding Adwoa, sent ten minutes
     * after the renewal targets were kept, was read here with the renewals and got them said back again, and Adwoa was never added; so did a yes
     * to a second set of targets and to a correction, on WhatsApp and by email. So this reads her message only when the one thing Groundwork has
     * said since the keep is the keep's own reply, and nothing waits for her answer since.
     */
    const since = new Date(kept.resolvedAt);
    const saidSince = ((await Promise.resolve().then(() => ownAskTurns(this.prisma as any, organizationId, who, { select: { content: true, createdAt: true }, take: 2, role: 'assistant' })).catch(() => [])) ?? [])
      .filter((t: any) => new Date(t.createdAt ?? 0).getTime() >= since.getTime());
    if (saidSince.length !== 1) return null;
    const waitingSince: any = await Promise.resolve((this.prisma as any).assistantProposal?.findFirst?.({ where: { organizationId, personExternalId: who, state: 'PARKED', createdAt: { gt: since } } })).catch(() => null);
    if (waitingSince) return null;
    const userId = await theirSignIn(this.prisma, organizationId, me).catch(() => me?.linkedUserId ?? null);
    if (!userId) return null;
    /* Read beside what was kept, never beside the words that made it: those words held the set before, and so on back, so her third set was
       read with her first one inside it and said back as the first (D-376M). */
    const p = (kept.payload ?? {}) as { groundId?: string };
    const reply = await this.aGoalChangeSaidBack(organizationId, who, userId, p.groundId ?? null, `Groundwork kept: ${kept.summary}\n\nThen she said: ${message}`).catch(() => null);
    if (reply && remembered) await this.remember(organizationId, who, message, reply).catch(() => undefined);
    return reply;
  }

  private async aGoalChangeSaidBack(organizationId: string, who: string, userId: string, groundId: string | null, message: string, fromACheckIn?: { checkInId: string; justSaid: string }, movesADay = false): Promise<Reply | null> {
    const read = await this.theGoalChangeRead(organizationId, who, userId, groundId, message, fromACheckIn, movesADay);
    if (!read) return null;
    /* Stored before it is shown, as its own item with its own door and check-in: what her yes answers is this row and nothing else (B3). */
    const proposal = await this.prisma.assistantProposal.create({
      data: { organizationId, personExternalId: who, kind: GOAL_CHANGE_KIND, state: 'PARKED', summary: read.summary, payload: { groundId: read.groundId, said: read.said, message: read.message, channel: theChannel(), ...(fromACheckIn ? { checkInId: fromACheckIn.checkInId } : {}) } as never },
    });
    return { lane: 'set_an_objective', composedBy: 'rules', blocks: [text(read.summary), { type: 'proposal', proposalId: proposal.id, summary: read.summary }] };
  }

  /** What the goal reader finds in her words, read only: nothing is stored, so reading a yes again for a reason never writes a copy (D-376M). */
  private async theGoalChangeRead(organizationId: string, who: string, userId: string, groundId: string | null, message: string, fromACheckIn?: { checkInId: string; justSaid: string }, movesADay = false): Promise<{ groundId: string; summary: string; said: any; message: string } | null> {
    /* Every check-in she runs, with goals or none yet: a target added to an empty one is hers to add here too (D-209). */
    const grounds = (await this.theCheckInsSheRuns(organizationId, userId, groundId)).filter((g) => g.leadParticipantId);
    if (!grounds.length) return null;
    /* Her words are read with what Groundwork had just asked her, the way the one reading reads them: "Riaan's. The VAT workings are his job.",
       her answer to "Whose record should I put the 22 January deadline on?", was read alone, changed no goal, and opened a goal draft named after
       her sentence (D-243M). */
    const lastSaid: any = fromACheckIn ? { content: fromACheckIn.justSaid, createdAt: new Date() } : ((await Promise.resolve().then(() => ownAskTurns(this.prisma as any, organizationId, who, { select: { content: true, createdAt: true }, take: 1, role: 'assistant' })).catch(() => [])) ?? [])[0] ?? null;
    const asked = lastSaid && Date.now() - new Date(lastSaid.createdAt ?? 0).getTime() < 24 * 3_600_000 ? String(lastSaid.content ?? '').trim().slice(-600) : '';
    const read = asked ? `Groundwork had just said to her: "${asked}"\nShe answered: ${message}` : message;
    const found = await theGoalChangeSheSaid(this.engine as any, this.prompts as any, read, grounds, new Date(), movesADay);
    if (!found) return null;
    const summary = 'adds' in found ? theTargetsSaidBack(found) : theChangeSaidBack(found);
    const said = 'adds' in found ? { changes: true, adds: found.adds.map((a) => ({ checkIn: found.ground.label, aim: a.name, target: a.target, unit: a.unit, whose: a.whose, because: a.because, ...(a.dueOn ? { dueOn: a.dueOn } : {}), ...(a.limit ? { limit: true } : {}) })) } : found.said;
    return { groundId: found.ground.id, summary, said, message: read.slice(0, 2000) };
  }

  /**
   * HER ANSWER TO THE TARGETS SAID BACK, IN ASK OR IN THE CHECK-IN THEY WERE SAID IN. Her yes keeps them by the one writer, her no leaves them,
   * and a change to them ("Yes. It is Nana Ama, not Nana.") is read again with what she first said, by the same reader, and said back changed;
   * with a yes in it, the changed targets are kept at once. Never a correction lane saying lines were changed that nothing wrote (D-242M).
   * Null when her message is about something else, so whoever asked answers it as itself; `besides` is what she said beside her yes.
   */
  private async theirAnswerToTheTargets(organizationId: string, who: string, parked: any, message: string): Promise<{ reply: Reply; besides?: string } | null> {
    const read = await whatTheyDoWithTheSayBack(this.engine as any, this.prompts as any, { message, sayBack: whatWaitsBesideTheMailTheyRepliedTo(parked.summary) }).catch(() => null);
    if (read?.does === 'no') return { reply: await this.resolveParkedGoalChange(organizationId, who, parked, 'decline') };
    if (read?.does !== 'yes' && read?.does !== 'changes') return null;
    const p = parked.payload as { groundId: string; message: string; said?: any; checkInId?: string };
    const userId = await this.signedInAs(organizationId, who);
    /*
     * THE WHOLE ANSWER IS READ BY THE READER THAT MADE THE SAY-BACK (D-340M, three rounds). "Yes that is right. Adwoa has the smallest share
     * because she is still in her first year." was read as a plain yes: the reason was not "something else" to the yes reader, so it never
     * reached the goal reader, and the targets were kept without it. Now every answer, a plain yes too, is read by the goal reader with what she
     * first said and what was said back. What it keeps that belongs to those targets (a reason) is put on them before the yes is acted on; a
     * different number, holder or day is a change, said back again.
     */
    const readAgain = (what: string) => (userId ? this.theGoalChangeRead(organizationId, who, userId, p.groundId ?? null, `${p.message}\n\nGroundwork said back: ${parked.summary}\n\nThen she said: ${what}`, p.checkInId ? { checkInId: p.checkInId, justSaid: '' } : undefined).catch(() => null) : Promise.resolve(null));
    const rows = (x: any): any[] => x?.adds ?? x?.each ?? [];
    const theSame = (x: any) => JSON.stringify(rows(x).map((a: any) => [a.whose, a.target, a.dueOn ?? null]));
    if (read.does === 'yes') {
      /*
       * A YES KEEPS WHAT WAS SAID BACK, AS IT WAS STORED (D-376M, D-362M). Her yes used to be read again into a fresh copy, stored as a second
       * waiting row, and when the copy differed the copy was kept: Kwabena's "ok" to his third set kept his first set a second time. Now the
       * reading is read only and stores nothing; a reason it finds for the same targets is put on them, and the yes keeps the stored item.
       */
      const again = await readAgain(message);
      const reasons = again && theSame(again.said) === theSame(p.said) ? rows(again.said).map((a: any) => (typeof a?.because === 'string' ? a.because.trim() : '')) : [];
      const said = p.said && reasons.some(Boolean) ? { ...p.said, [p.said.adds ? 'adds' : 'each']: rows(p.said).map((a: any, i: number) => (reasons[i] ? { ...a, because: reasons[i] } : a)) } : p.said;
      const withReasons = said === p.said ? parked : { ...parked, payload: { ...p, said } };
      if (withReasons !== parked) await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { payload: withReasons.payload } }).catch(() => undefined);
      /* What else she said beside the yes is answered after it, unless the same reader finds a reason for these targets in it. */
      const about = read.besides && reasons.some(Boolean) ? await readAgain(read.besides) : null;
      const besides = read.besides && !about ? read.besides : undefined;
      return { reply: await this.resolveParkedGoalChange(organizationId, who, withReasons, 'accept'), ...(besides ? { besides } : {}) };
    }
    /* A change: the stored item is closed, and the changed one is said back as its own new item; kept at once only when she also said yes. */
    const again = userId ? await this.aGoalChangeSaidBack(organizationId, who, userId, p.groundId ?? null, `${p.message}\n\nGroundwork said back: ${parked.summary}\n\nThen she said: ${message}`, p.checkInId ? { checkInId: p.checkInId, justSaid: '' } : undefined).catch(() => null) : null;
    if (!again) return null;
    await this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state: 'DROPPED', resolvedAt: new Date() } }).catch(() => undefined);
    const next = again.blocks.find((b: any) => b.type === 'proposal') as any;
    const nextRow = next?.proposalId ? await this.prisma.assistantProposal.findFirst({ where: { id: next.proposalId } }) : null;
    if (!read.andYes || !nextRow) return { reply: again };
    return { reply: await this.resolveParkedGoalChange(organizationId, who, nextRow, 'accept') };
  }

  /**
   * A DEADLINE OR A TARGET SHE SETS IN HER OWN CHECK-IN, FOR SOMEBODY IN IT (20-day run, D-194). Achieng's "Musa has to have the February Kenya
   * transit slots booked by 25 January" typed in Add something was taken as a message to pass on to Musa, asked "which Musa", and never kept.
   * It goes the one way a target is kept: read against the check-ins she runs with what was just said in this one, said back, and written by
   * the board's one writer on her yes in the same check-in, then said back from the row it wrote. Null when her message sets nothing, or when
   * it is about something else while a say-back waits, so the check-in answers it as before. What she reads is plain text.
   */
  async aTargetSetInACheckIn(a: { organizationId: string; userId: string; checkInId: string; groundId: string; message: string; justSaid: string; onlyAnAnswer?: boolean }): Promise<string | null> {
    const me: any = await Promise.resolve((this.prisma as any).person?.findFirst?.({ where: { organizationId: a.organizationId, linkedUserId: a.userId, active: true }, select: { externalId: true } })).catch(() => null);
    const who: string | null = me?.externalId ?? null;
    if (!who) return null;
    const waiting: any[] = ((await Promise.resolve((this.prisma as any).assistantProposal?.findMany?.({ where: { organizationId: a.organizationId, personExternalId: who, kind: GOAL_CHANGE_KIND, state: 'PARKED' }, orderBy: { createdAt: 'desc' }, take: 5 })).catch(() => [])) ?? []) as any[];
    const parked = waiting.find((x) => (x.payload as any)?.checkInId === a.checkInId);
    /* `onlyAnAnswer`: asked before the message is read, only her answer to a say-back waiting in this check-in is heard. */
    const reply = parked
      ? (await this.theirAnswerToTheTargets(a.organizationId, who, parked, a.message))?.reply ?? null
      : a.onlyAnAnswer ? null : await this.aGoalChangeSaidBack(a.organizationId, who, a.userId, a.groundId, a.message, { checkInId: a.checkInId, justSaid: a.justSaid }).catch(() => null);
    const said = (reply?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => String(b.body ?? '').trim()).filter(Boolean).join('\n\n');
    return said || null;
  }

  /** Her yes to a goal change said in Ask: checked again against the goals on record now, and made by the one writer of goal changes. */
  private async resolveParkedGoalChange(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const settle = (state: 'ACCEPTED' | 'DECLINED' | 'DROPPED') => this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state, resolvedAt: new Date() } }).catch(() => undefined);
    if (decision === 'decline') {
      await settle('DECLINED');
      return rules('set_an_objective', text(THE_GOAL_LEFT_AS_IT_WAS));
    }
    const p = parked.payload as { groundId: string; said: any; message: string };
    const userId = await this.signedInAs(organizationId, who);
    const ground = userId ? (await this.theCheckInsSheRuns(organizationId, userId, p.groundId))[0] : null;
    /* Targets she added: each kept by the board's one writer of a target, and what she reads is counted from what it kept (D-209). */
    const added = ground?.leadParticipantId ? theTargetsAddedFrom(p.said, p.message, [ground]) : null;
    if (added && userId) {
      const rows: any[] = [];
      for (const a of added.adds) {
        await this.board.createObjective(ground!.id, userId, { name: a.name, target: a.target, unit: a.unit, ownerParticipantId: a.ownerParticipantId, ...(a.dueOn ? { dueOn: a.dueOn } : {}), ...(a.limit ? { direction: 'LIMIT' as const } : {}), ...(a.because ? { assumes: [a.because] } : {}) })
          .then((row: any) => { rows.push(row ?? {}); }).catch((err: any) => this.logger.warn(`A target added in Ask on ${ground!.id} could not be kept: ${err?.message ?? err}`));
      }
      await settle(rows.length ? 'ACCEPTED' : 'DROPPED');
      /* Said back from the rows the writer kept: their name, holder, number and day as stored, never from what was asked for (D-194). */
      const nameOf = (id: string | null) => ground!.people.find((x) => x.id === id)?.firstName ?? null;
      const each = rows.filter((r) => r?.name).map((r) => aTargetSaid({ name: String(r.name), ...(r.target != null ? { target: Number(r.target) } : {}), ...(r.unit ? { unit: String(r.unit) } : {}), whose: nameOf(r.ownerParticipantId ?? null) ?? 'team', ...(r.dueOn ? { dueOn: new Date(r.dueOn).toISOString().slice(0, 10) } : {}), ...(r.direction === 'LIMIT' ? { limit: true } : {}) }));
      return rules('set_an_objective', text([theTargetsKept(ground!.label, rows.length, added.adds.length), ...each].join(' ')));
    }
    const found = ground?.leadParticipantId ? theChangeFrom({ changes: true, ...p.said }, p.message, [ground]) : null;
    if (!ground?.leadParticipantId || !found) {
      await settle('DROPPED');
      return rules('set_an_objective', text(whatWasDone({ kind: 'not written', why: 'The goals on that check-in have changed since you said this. Say the change again and I will say it back.' })));
    }
    const session: any = await Promise.resolve((this.prisma as any).checkIn?.findFirst?.({ where: { groundId: ground.id }, orderBy: { sessionNumber: 'desc' }, select: { sessionNumber: true } })).catch(() => null);
    /* Said done only from the row the writer hands back (what-was-done.ts). */
    const onlyAReason = found.changes.every((c) => c.onlyTheReason);
    const write: AWrite = await putTheChangesOnTheGoals(this.prisma, found, { participantId: ground.leadParticipantId, said: p.message, sessionNumber: session?.sessionNumber ?? null })
      .then((r): AWrite => ({ kind: 'written', wrote: r.objectiveIds[0], says: found.changes.every((c) => c.onlyTheDay) ? theGoalsDayMoved(found) : onlyAReason ? theReasonKept(ground.label, found.changes.map((c) => theGoalAsItWas(c.keep, ground.people)), found.changes.map((c) => c.because ?? '')) : theChangeMade(ground.label, r.names, found.changes.map((c) => c.because ?? '')) }))
      .catch((err) => notWritten(err, `I could not change the goal on “${ground.label}”.`));
    await settle(write.kind === 'written' ? 'ACCEPTED' : 'DROPPED');
    if (write.kind === 'written') void theRecordChanged(ground.id);
    return rules('set_an_objective', text(whatWasDone(write)));
  }

  private async resolveParkedChange(organizationId: string, who: string, parked: any, decision: 'accept' | 'decline'): Promise<Reply> {
    const lane: Lane = parked.kind === 'move_deadline' ? 'move_a_deadline' : parked.kind === 'add_commitment' ? 'add_a_commitment' : 'tick_off_a_to_do';
    const settle = (state: 'ACCEPTED' | 'DECLINED' | 'DROPPED') =>
      this.prisma.assistantProposal.update({ where: { id: parked.id }, data: { state, resolvedAt: new Date() } });
    if (decision === 'decline') {
      await settle('DECLINED');
      return rules(lane, text(NOTHING_WAS_CHANGED));
    }
    const me: any = await this.prisma.person.findFirst({ where: { organizationId, externalId: who, active: true }, select: { linkedUserId: true } });
    if (!me) {
      await settle('DROPPED');
      return rules(lane, text('I could not change that, because I can no longer see you in your organisation records. Nothing was changed.'));
    }

    if (parked.kind === 'add_commitment') {
      const a = parked.payload as AnAddition;
      await keepAPromise(this.prisma, { organizationId, personExternalId: who, userId: me.linkedUserId ?? null, groundId: a.checkIn?.groundId ?? null, text: a.text, dueSaid: a.dueSaid, dueAt: a.dueISO ? new Date(a.dueISO) : null, source: 'assistant' });
      await settle('ACCEPTED');
      return rules(lane, text(additionDone(a)));
    }

    if (parked.kind === 'tick_off') {
      const t = parked.payload as ATick;
      const row: any = t.kind === 'todo'
        ? await this.prisma.todo.findFirst({ where: { id: t.id, organizationId, personExternalId: who, state: 'OPEN' } })
        : await this.prisma.commitment.findFirst({ where: { id: t.id, organizationId, personExternalId: who, state: 'OPEN' } });
      if (!row) {
        await settle('DROPPED');
        return rules(lane, text(`"${t.text}" is no longer open on your list, so I have changed nothing.`));
      }
      if (t.kind === 'todo') await this.prisma.todo.update({ where: { id: t.id }, data: { state: 'DONE', doneAt: new Date() } });
      else await markACommitmentDone(this.prisma, t.id);
      await settle('ACCEPTED');
      return rules(lane, text(tickDone(t)));
    }

    const m = parked.payload as AMove;
    const allowed = (await this.commitmentsIMayMove(organizationId, who, me.linkedUserId ?? null)).find((c) => c.id === m.commitmentId);
    if (!allowed) {
      await settle('DROPPED');
      const first = m.ownerFirstName ?? (await this.firstNameOf(organizationId, m.ownerExternalId));
      return rules(lane, text(m.ownerExternalId === who
        ? `"${m.text}" is no longer open, so I have changed nothing.`
        : `${onlyTheyCanChangeIt(first)} You can no longer move it for them, so I have changed nothing.`));
    }
    await moveACommitmentsDeadline(this.prisma, m.commitmentId, new Date(m.toISO), m.toSaid);
    await settle('ACCEPTED');
    return rules(lane, text(moveDone(m)));
  }

  /**
   * THE PROMISES STILL OPEN IN THEIR OWN CHECK-INS, READ WHERE MY WORK READS THEM (polish round 15, U5; release test of 22 November 2026, #9 and #10).
   * Kevin asked "What did I promise this week?" and then "What should I do next?", and one lane read his check-ins' promises and the other did not.
   * Then Amani's My work listed "Send the update on Friday" while Ask told her she had said she would do nothing and that nothing was due: Ask read
   * the stored promises its own way, and My work read them through thePromisesOf. Every lane now reads thePromisesOf, the one reader of a person's
   * promises (a promise said done is done, a promise and the to-do written for it are one), for the asker's own places only, never through a name.
   */
  /*
   * THEIR OPEN PROMISES, FROM THE ACCOUNT OF EACH CHECK-IN THEY ARE IN, CUT FOR THEM (retest 26, D-12-R26-02, D-20-R26-01, D-12-R23-04). Grace was
   * told "you said you would withdrawn by Grace ... It is still waiting" of a promise called off on 19 January, and Omari "you said you would do it
   * tomorrow morning" with no task and no day: the lane read its own promise rows, their raw words, and a promise not done as still open. The
   * account's promise is the one owner: open is UNKNOWN, what they would do is its action where the read gave one, and the day is when it was said.
   *
   * THE ONE READ OF A PERSON'S OPEN PROMISES IN ASK (retest 35, D-03-R34-01). Somebody with a running check-in keeps their promises there, which My
   * work and the board read, so the organisation-wide commitments are not read beside them: Moses's aim was counted twice (an old row with no
   * check-in and the R8-03 promise), and two things said in Chat that no page shows were counted too. Only somebody in no running check-in has
   * nowhere else for what they said, so theirs are read from the organisation-wide record (channels month, run 9, R9-13).
   */
  private async theOpenPromisesInTheirCheckIns(organizationId: string, linkedUserId: string | null | undefined, kept: any, who: string | null = null): Promise<{ id: string; text: string; whenSaid: string | null; createdAt: Date; ground: { label: string } | null; toWhom: string | null }[]> {
    /* Held for a seat keeps their own promises (decision 110, B3): only the seat limit stops, and only new participation. */
    const places: any[] = linkedUserId ? await (this.prisma as any).groundParticipant?.findMany?.({
      where: { userId: linkedUserId, ground: { organizationId, ...notAKeptCheckIn(kept) } },
      select: { id: true, groundId: true, user: { select: { firstName: true, lastName: true } }, ground: { select: { label: true, status: true, initiatorId: true, initiator: { select: { firstName: true } } } } },
    })?.catch?.(() => []) ?? [] : [];
    const elsewhere: any[] = who && !places.some((p) => !A_GROUND_IS_OVER.includes(p.ground?.status))
      ? await withoutCommitmentsFromGoalsNotToldYet(this.prisma, await this.prisma.commitment.findMany({ where: { organizationId, personExternalId: who, state: 'OPEN', ...notFromAKeptCheckIn(kept, 'sourceGroundId') }, orderBy: [{ statedAt: 'asc' }] }))
      : [];
    const out: { id: string; text: string; whenSaid: string | null; createdAt: Date; ground: { label: string } | null; toWhom: string | null }[] = [];
    const inTheAccounts = new Set<string>();
    for (const place of places) {
      const runsIt = place.ground?.initiatorId === linkedUserId;
      const account = theAccountForThisReader(await theAccountOf(this.prisma as any, String(place.groundId)), { participantId: String(place.id), runsIt });
      account.promises.forEach((x) => inTheAccounts.add(x.id));
      for (const p of account.promises.filter((x) => x.participantId === String(place.id) && x.theySaidIt && x.status === 'UNKNOWN')) {
        out.push({
          id: p.id, text: withoutItsMaker(String(p.action ?? ''), [place.user?.firstName, place.user?.lastName].filter(Boolean).join(' ')) || p.text, whenSaid: p.whenSaid, createdAt: p.createdAt, ground: { label: String(place.ground?.label ?? 'your check-in') },
          /* Who they were talking to in each: the lead who runs it, so "I'll send you the list" is read back as "send Amani the list" (R6-22). */
          toWhom: place.ground?.initiatorId && !runsIt ? place.ground?.initiator?.firstName ?? null : null,
        });
      }
    }
    /* Their own to-dos, which no check-in's account holds, still open as the one reader of a person's promises reads them. */
    const label = new Map<string, string>(places.map((p) => [String(p.groundId), String(p.ground?.label ?? 'your check-in')]));
    for (const p of (await thePromisesOf(this.prisma as any, places.map((x) => x.id), (g) => label.get(g) ?? 'your check-in').catch(() => [] as any[])).filter((x: any) => x.open && !inTheAccounts.has(String(x.id)))) {
      out.push({ id: p.id, text: String(p.raw ?? ''), whenSaid: p.whenSaid ?? null, createdAt: new Date(p.createdAt ?? Date.now()), ground: { label: label.get(String(p.groundId)) ?? 'your check-in' }, toWhom: null });
    }
    for (const c of elsewhere) out.push({ id: c.id, text: String(c.text), whenSaid: c.dueSaid ?? null, createdAt: new Date(c.statedAt ?? Date.now()), ground: null, toWhom: null });
    return out;
  }

  /**
   * WHO IS WAITING ON THEM, FROM THE ACCOUNT OF EACH CHECK-IN THEY ARE IN, CUT FOR THEM (retest 25, D-12-R25-03). Lilian asked "what do I still
   * owe people" and read "You have not said you will do anything that is still waiting" while five people waited on her: the lane read her
   * promises and nothing else. Each wait on her place is the account's, open as the one wait owner reads it; the person waiting is named where
   * her cut of the account lets her read them (she runs it, or its people are named to each other), else "somebody in" the check-in.
   */
  private async theWaitsOnThemInTheirCheckIns(organizationId: string, linkedUserId: string | null | undefined, kept: any): Promise<string[]> {
    if (!linkedUserId) return [];
    const places: any[] = (await Promise.resolve((this.prisma as any).groundParticipant?.findMany?.({
      where: { userId: linkedUserId, leftAt: null, ground: { organizationId, ...notAKeptCheckIn(kept) } },
      select: { id: true, groundId: true, ground: { select: { label: true, initiatorId: true } } },
    })).catch(() => [])) ?? [];
    const zone = (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const said: string[] = [];
    for (const place of places) {
      const runsIt = place.ground?.initiatorId === linkedUserId;
      const account = theAccountForThisReader(await theAccountOf(this.prisma as any, String(place.groundId)), { participantId: String(place.id), runsIt });
      const onThem = account.waits.filter((w) => w.open && w.onParticipantId === String(place.id));
      if (!onThem.length) continue;
      const mayName = new Set(account.people.map((p) => p.participantId));
      const rows: any[] = (await Promise.resolve((this.prisma as any).groundParticipant?.findMany?.({
        where: { id: { in: onThem.map((w) => w.fromParticipantId) } }, select: { id: true, partyType: true, nameGiven: true, organisationGiven: true, user: { select: { firstName: true, lastName: true } } },
      })).catch(() => [])) ?? [];
      const label = String(place.ground?.label ?? 'your check-in');
      for (const w of onThem) {
        const who = (runsIt || mayName.has(w.fromParticipantId) ? aNameFor(rows.find((r) => r.id === w.fromParticipantId)) : null) ?? somebodyIn(label);
        const what = w.what.replace(/[.\s]+$/, '');
        const { since, told } = theDayInItsSentence(theDayOfAWait(w, (d) => whenItWas(d, 'weekdayAndDay', zone)), who);
        said.push(`${atTheStartOfASentence(who)} is waiting on you ${/^to\b/i.test(what) ? '' : 'for '}${what}, in "${label}"${since && `,${since}`}.${told}`);
      }
    }
    return said;
  }

  /**
   * WHAT THE PERSON SAID THEY WOULD DO, IN PLAIN WORDS (requests 170, 180 item 2 and 182 item 8), from the one owner of a person's promises that
   * My work and the board read: their check-ins, found through the asker's own place in each, never through a name. It read the organisation-wide
   * commitments beside them, so Moses read "You said you would do 4 things" with his aim twice (an old row and the check-in's) and two things said
   * in Chat, while My work and the board said 1 (retest 35, D-03-R34-01). Not reworded by the model: what is written down goes out as written.
   */
  private async myCommitments(organizationId: string, personId: string, message = ''): Promise<Reply> {
    const me = await this.prisma.person.findFirst({
      where: { id: personId, organizationId },
      select: { externalId: true, linkedUserId: true, email: true },
    });
    if (!me) return rules('what_did_i_commit_to', text('I cannot find you in what your organisation has sent me.'));

    const kept = await keptInTheApp(this.prisma as any, organizationId);
    const inCheckIns: any[] = await this.theOpenPromisesInTheirCheckIns(organizationId, me.linkedUserId, kept, me.externalId);
    const owed = await this.theWaitsOnThemInTheirCheckIns(organizationId, me.linkedUserId, kept).catch(() => [] as string[]);
    const theyWait = owed.length > 1 ? `Other people are waiting on you for ${owed.length} things.\n${owed.map((o) => `- ${o}`).join('\n')}` : owed[0] ?? '';

    /* Their places, for saying plainly where they have no seat yet. Their own to-dos and goals' commitments are already among the promises read above (F-5). */
    const noSeat: any[] = (me.linkedUserId
      ? await (this.prisma as any).groundParticipant?.findMany?.({
        where: { userId: me.linkedUserId, ground: { organizationId, ...notAKeptCheckIn(kept) } },
        select: { awaitingSeat: true, ground: { select: { label: true } } },
      })?.catch?.(() => []) ?? []
      : []).filter((x: any) => x.awaitingSeat);

    const lines: string[] = [];
    /* ONCE EACH, AS THE PERSON READS IT. A promise written down in a check-in ("I will call him", said "on the 15th") and the same promise kept as
       her own to-do ("I will call him on the 15th.") differ in their stored words but read as one sentence, and were listed twice. */
    const zone = (await theOrganisationsZone(this.prisma as any, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    for (const c of inCheckIns) {
      /* The day they said it, first, so "tomorrow morning" has its day (D-20-R26-01). */
      const said = aPromiseAsASentence(String(c.text), c.whenSaid, c.ground?.label ?? null, c.toWhom);
      const line = `- On ${whenItWas(c.createdAt, 'weekdayAndDay', zone)}, ${said.charAt(0).toLowerCase()}${said.slice(1)}`;
      if (!lines.includes(line)) lines.push(line);
    }
    /* In a check-in with no seat for them yet, said plainly, so a person is not left to wonder why nothing new is asked of them. */
    if (!lines.length && !owed.length) {
      /* Nothing written down, but what they told Groundwork while in no check-in is theirs to be reminded of, from the one record of it, as Ask's one
         road reads it (run 11, R11-3: Juma's "Remind me what I committed to doing" read "You have not said you will do anything", though on 12
         January he had said two Bamburi routes waited on the keys, and run 10 had told him so). */
      /* So is work the plan gave them with a day: Zainab asked "What have I agreed to do next week?" and read that she had said nothing, with Start
         fieldwork, hers, due on the Monday (31 December 2026). */
      const planned = me.linkedUserId ? await howManyTargetsNow(this.prisma, { dueOn: { not: null }, ownerParticipantId: { in: ((await Promise.resolve((this.prisma as any).groundParticipant?.findMany?.({ where: { userId: me.linkedUserId, leftAt: null, ground: { organizationId, ...notAKeptCheckIn(kept) } }, select: { id: true } })).catch(() => [])) ?? []).map((p: any) => p.id) } }) : 0;
      if (message && (planned || (await whatYouSentThatNoCheckInHeld(this.prisma, organizationId, personId).catch(() => null)))) {
        const userId = await theirSignIn(this.prisma, organizationId, me).catch(() => me.linkedUserId ?? null);
        return userId ? this.aQuestionAnsweredFromTheDocuments(organizationId, me.externalId, userId, null, message) : this.whatYouCanAsk(organizationId, personId, null, message);
      }
      return rules('what_did_i_commit_to', text(`You have not said you will do anything that is still waiting. When you say you will do something in a check-in, it shows up here.${noSeat.length ? `\n\n${noSeat.map((x) => noSeatYetSays(String(x.ground?.label ?? 'your check-in'))).join('\n')}` : ''}`));
    }
    /* One promise is said as one sentence, not a heading over a list of one (channels month, run 14, R14-6). */
    const parts = !lines.length ? ['You have not said you will do anything that is still waiting.'] : lines.length === 1
      ? [`${lines[0].slice(2)} It is still waiting.`]
      : [`You said you would do ${lines.length} things that are still waiting.`, ...lines];
    for (const x of noSeat) parts.push(`\n${noSeatYetSays(String(x.ground?.label ?? 'your check-in'))}`);
    if (theyWait) parts.push(`\n${theyWait}`);
    return this.withItsSource(rules('what_did_i_commit_to', text(parts.join('\n'))), YOUR_COMMITMENTS_SOURCE);
  }

  private async whatICanSee(organizationId: string): Promise<Reply> {
    const subjects = await this.prisma.subject.findMany({
      where: { organizationId, sourceDeletedAt: null },
      select: { sourceSystem: true, syncedAt: true, sourceDeletedAt: true },
    });
    /* EVERYONE WHO BELONGS HERE (B-028): the roster rows, plus members who were invited and never put on a roster, so an organisation of 19 does not read "15 people". */
    const rosterRows = await this.prisma.person.count({ where: { organizationId, active: true } });
    const onTheRoster = new Set<string>(((await (this.prisma as any).person?.findMany?.({ where: { organizationId, active: true, linkedUserId: { not: null } }, select: { linkedUserId: true } })) ?? []).map((r: any) => String(r.linkedUserId)));
    const members: any[] = (await (this.prisma as any).organizationMembership?.findMany?.({
      where: { organizationId, role: { not: 'GUEST' }, user: { deletedAt: null, isActive: true } },
      select: { userId: true },
    })) ?? [];
    const people = rosterRows + members.filter((m) => !onTheRoster.has(String(m.userId))).length;

    if (!subjects.length && !people) {
      return rules('what_you_can_see', text('Nothing is connected yet, so there is genuinely nothing I can tell you. Your admin can connect your systems from the Connect page.'));
    }

    const now = new Date();
    const bySystem = new Map<string, { syncedAt: Date; stale: boolean }>();
    for (const s of subjects) {
      const cur = bySystem.get(s.sourceSystem);
      if (!cur || s.syncedAt > cur.syncedAt) {
        bySystem.set(s.sourceSystem, { syncedAt: s.syncedAt, stale: freshnessOf(s, now) === 'stale' });
      }
    }

    const lines = [
      `${subjects.length} ${subjects.length === 1 ? 'objective or project' : 'objectives and projects'}, and ${people} ${people === 1 ? 'person' : 'people'}.`,
      ...[...bySystem.entries()].map(([sys, v]) =>
        /* Staleness is said out loud rather than left for somebody to infer from a date. */
        v.stale
          ? `${aSourceInPlainWords(sys, true)} last ${aSourceIsGroundworks(sys) ? 'added to' : 'sent anything'} on ${aDaySaidInFull(v.syncedAt)}, which is old enough that I would check it before relying on it.`
          : `${aSourceInPlainWords(sys, false)}, last updated ${aDaySaidInFull(v.syncedAt)}.`,
      ),
    ];

    const quiet = quietUntil(
      await this.prisma.detectionQuietPeriod.findMany({ where: { organizationId }, select: { endsAt: true } }),
      now,
    );
    if (quiet) lines.push(`I am not raising anything until ${aDaySaidInFull(quiet)}, because your systems were only just connected.`);

    /* What they can do with it is the one guide's answer to "What can you help me with?", fitted to them, not a second list here (Batch S, S5). */
    lines.push('', 'To hear what you can do here, ask me "What can you help me with?".');

    return rules('what_you_can_see', text(lines.join('\n')));
  }

  /**
   * Answered from the imported graph, and honest about the difference between the two ways of being
   * on something. "Assigned" is what their tool says; whether the person has ever discussed it is a
   * different question this cannot answer yet, and it does not pretend otherwise.
   */
  private async whatAmIOn(organizationId: string, personId: string): Promise<Reply> {
    const me = await this.prisma.person.findFirst({
      where: { id: personId, organizationId },
      select: { externalId: true },
    });
    if (!me) return rules('what_am_i_on', text('I cannot find you in what your organisation has sent me, which is something your admin would need to look at.'));

    const all = await this.prisma.subject.findMany({
      where: { organizationId, sourceDeletedAt: null },
      /* `justification` and `approach` are the reason the number is the number and what anybody
         meant to do about it. They were collected, carried across the API and rendered into the
         check-in prompt, and were invisible here - so the one place somebody ASKS about their work
         was the one place that could not say what it was for. */
      select: { title: true, target: true, measure: true, ownerExternalId: true, contributorExternalIds: true, dueDate: true, justification: true, approach: true },
      orderBy: { dueDate: 'asc' },
    });

    const owned = all.filter((s) => s.ownerExternalId === me.externalId);
    const contributing = all.filter(
      (s) => s.ownerExternalId !== me.externalId
        && Array.isArray(s.contributorExternalIds)
        && (s.contributorExternalIds as unknown[]).includes(me.externalId),
    );

    if (!owned.length && !contributing.length) {
      /* An empty answer that says WHY it is empty. "Nothing" and "nothing has been sent to me" are
         different facts and only one of them is about the person. */
      return rules('what_am_i_on', text('Nothing your organisation has sent me lists you as an owner or a contributor. That may mean the work is tracked somewhere that is not connected yet.'));
    }

    const parts: string[] = [];
    if (owned.length) parts.push(`You own ${owned.length}:`, ...owned.map(asALine));
    if (contributing.length) parts.push(`${parts.length ? '\n' : ''}You are a contributor on ${contributing.length}:`, ...contributing.map(asALine));

    const missing = whatIsMissingAcrossThem([...owned, ...contributing]);
    if (missing) parts.push(`\n${missing}`);

    parts.push('\nThat is what your systems say. Whether it matches what you are actually spending your time on is the more interesting question, and one for your check-in.');

    return rules('what_am_i_on', text(parts.join('\n')));
  }

  /**
   * WHERE THE RULES PLACE A MESSAGE, WITH "WHO IS ..." KEPT ONLY FOR SOMEBODY WHO IS HERE (release test 21 November, 93). The rules read any "who is X" as a
   * question about a colleague called X, so "hello, who is this?" was answered 'I do not know anyone called "this"', and "Who's my best performer?" had a
   * patch of its own. When nobody here is called X, it was never a question about a colleague: the model reads it like anything the rules do not place.
   */
  private async placed(organizationId: string, message: string): Promise<ReturnType<typeof route>> {
    const r = route(message);
    if (r.lane === 'who_is' && !(await this.theOneCalled(organizationId, r.subject ?? '').catch(() => null))) return { lane: 'unplaced' };
    return r;
  }

  /** The person here with this name, and everybody, or null. A sentence is nobody's name, so it costs no read. */
  private async theOneCalled(organizationId: string, query: string) {
    const q = query.replace(/[?.]+$/, '').trim();
    if (!looksLikeAName(q)) return null;
    const people = await this.prisma.person.findMany({
      where: { organizationId, active: true },
      select: { externalId: true, userName: true, displayName: true, title: true, department: true, managerExternalId: true },
    });
    const lower = q.toLowerCase();
    const hit = people.find(
      (p) => (p.displayName ?? '').toLowerCase() === lower
        || (p.userName ?? '').toLowerCase() === lower
        || (p.displayName ?? '').toLowerCase().split(' ')[0] === lower
        || p.externalId.toLowerCase() === lower,
    );
    return hit ? { hit, people } : null;
  }

  /**
   * A ROSTER LOOKUP AND NOTHING MORE.
   *
   * Name, role, department, who they report to - the things an org chart holds. Deliberately not
   * how they are doing, what they have said, or anything derived from a check-in: this is a
   * question one colleague asks about another, and the answer stays on the side of the wall that
   * shared intelligence lives on.
   */
  private async whoIs(organizationId: string, query: string): Promise<Reply | null> {
    const found = await this.theOneCalled(organizationId, query);
    /* Nobody by that name: it is not a roster question ("Who is waiting on me?", "who's stuck"), so the lane steps aside and the question is
       answered from the record (Halden round 3, group 5: with the waiting lane gone, these reached the roster and read "Who did you mean?"). */
    if (!found) return null;
    const { hit, people } = found;

    const manager = hit.managerExternalId
      ? people.find((p) => p.externalId === hit.managerExternalId)
      : null;

    const bits = [
      `${hit.displayName ?? hit.userName}${hit.title ? `, ${hit.title}` : ''}${hit.department ? `, in ${hit.department}` : ''}.`,
      manager
        ? `Reports to ${manager.displayName ?? manager.userName}.`
        : hit.managerExternalId
          /* The id resolved to nobody: said plainly rather than rendered as "no manager", which is a
             different and wrong fact. */
          ? `Their reporting line points at ${hit.managerExternalId}, who has not been sent to me.`
          : 'No reporting line has been sent for them.',
    ];
    return rules('who_is', text(bits.join(' ')));
  }

}


/** Two check-ins of the same name are offered with when each started, so the person can pick one. */
function toldApart<T extends { id: string; label: string; createdAt?: Date | null; initiator?: { firstName?: string | null } | null }>(candidates: T[]): T[] {
  const said = namesTheyCanTellApart(candidates.map((g) => ({ id: g.id, label: g.label, startedAt: g.createdAt, leadName: g.initiator?.firstName })));
  return candidates.map((g) => ({ ...g, label: said.get(g.id) ?? g.label }));
}

/** A step of a report on request, as Ask serves it: the words, and the file picker when they want to add a document (S8). */
/**
 * THE END A CHECK-IN WILL HAVE, SAID BACK BEFORE HER YES (20-day run day 02, D-165). Tomas was emailed "until 22 April", a day nobody said:
 * the usual length for its kind of check-in, filled in after the yes. Now that usual end is worked out at the say-back, from the same
 * length the check-in would take (DEFAULT_TIMELINE_DAYS from its first day), said back, and opened with as the day her yes agreed to. A
 * daily check-in with no end said runs until it is ended, so it has none to say.
 */
function itsEndSaidBack(n: ANewCheckIn): ANewCheckIn {
  if (n.endsOn && !n.endsOnByDefault) return n;
  /* A signed contract's project runs until its last milestone is due. */
  const last = n.contract?.milestones.map((m) => m.due ?? '').sort().pop();
  if (last) return { ...n, endsOn: last, endsOnByDefault: true };
  const days = DEFAULT_TIMELINE_DAYS[n.scenario as keyof typeof DEFAULT_TIMELINE_DAYS];
  /* A one-time check-in has the same usual length, and its invitation says the day it closes: Kevin's contract check-in was emailed to Neema
     as "closing Wednesday 17 March", a day nobody said to him (D-01-R7-02). */
  if (!days || !['WEEKLY', 'FORTNIGHTLY', 'MONTHLY', 'ONE_TIME'].includes(String(n.cadence))) return n;
  const from = n.startsOn ? new Date(`${n.startsOn}T00:00:00Z`) : new Date(`${theQuietHoursNow().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' })}T00:00:00Z`);
  return { ...n, endsOn: new Date(from.getTime() + days * 86_400_000).toISOString().slice(0, 10), endsOnByDefault: true };
}

function aReportStep(w: WhatWasSaid): Reply {
  const reply = w.upload
    ? rules(REPORT_ON_REQUEST_KIND, text(w.said), { type: 'next_step', label: 'Choose a file', href: '/ask', kind: 'upload_a_document', id: REPORT_ON_REQUEST_KIND })
    : rules(REPORT_ON_REQUEST_KIND, text(w.said));
  return w.comesLater ? { ...reply, comesLater: w.comesLater } : reply;
}
