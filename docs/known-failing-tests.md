# The tests that are already failing

Written 6 December 2026.

## What happened

From 19 November the tests stopped running on pull requests. In the 17 days after that, 377 commits reached main and 144 spec files started failing: 99 in the API and 45 in the client (136 after the prune below: 95 and 41). Almost all of them passed on 19 November.

107 of the 144 come from three commits. Two of them are pull request #423 ("Batch S"), which was built "product only" from `wip/combined`: the code came across, but the specs that matched it did not. The third is #454, which renamed Ask Groundwork to "[first name]'s assistant" and changed one spec.

## How the check works now

The list of these files is in `tools/known-failing/api.txt` and `tools/known-failing/client.txt`. The files still run, and nothing is skipped, so a failing privacy test is still seen failing.

On every pull request into staging, `.github/workflows/tests.yml` runs only the specs the change can reach. Then `tools/known-failing/check.mjs` reads the results and fails the check when either of these happens:

- a spec file that is not on the list fails, which means the change broke something, or
- a spec file on the list now passes, which means it was fixed, so its line must come out in the same pull request.

The list can only get shorter. Never add a line to it to get a new failure through.

To check locally before pushing:

```
cd api && npx jest --ci --testPathIgnorePatterns=/journey/ --json --outputFile=/tmp/jest.json; node ../tools/known-failing/check.mjs api /tmp/jest.json
cd client && npx vitest run --reporter=json --outputFile=/tmp/vitest.json; node ../tools/known-failing/check.mjs client /tmp/vitest.json
```

## How to decide each one

Read the message of the commit that broke the file (below).

- If the message describes the new behaviour, the change was meant, and the test is out of date. Update the test and name the commit in your commit message.
- If the message says nothing about what the test protects, the change was a side effect. Fix the code, not the test.

Start with privacy, money, messages sent and what each reader sees. For example, nothing in #423 asks for quotes to be reworded, so `the-quote-a-person-reads-is-what-they-said` is a code bug.

## Found when the check first ran on GitHub (6 December 2026)

- **Tests now always run in UTC** (`api/jest.config.ts`, `client/vite.config.ts`), as they do on GitHub's runners. `api/src/modules/grounds/the-chosen-end-sets-how-long-it-runs.spec.ts` passed on a Mac in West Africa Time and fails in UTC: the deadline comes out one day minus a millisecond later. It already failed in UTC before this work. Production servers run in UTC, so this may be a real bug there. It is on the list.
- **A flaky client test:** `client/src/pages/enter/people-already-here-need-no-email.spec.tsx` failed once in three runs on its own. For a moment the page draws two copies of the team box with the same `id`, and under load the test's one-second wait runs out. It is not on the list, because it passes most of the time. Two boxes with one `id` may be a real fault in the page.
- **The schema check** found two index names in `schema.prisma` that did not match the database. The migrations asked for names longer than Postgres allows, and Postgres cut them at 63 characters. The schema now names them as the database has them, so nothing changes in any database.

## Which commit broke each file

Found by running each file at every merge into staging after 19 November, then searching inside the guilty merge's branch. A commit named here is the first one where the file fails.

### `e35c4cbdb` #423, 20 Nov: 47 files
Batch S, the api and its migrations: Ask led by the model, the Suites by role, the Desk, reports guided by the chat, the full leave policy, the Fatima office work, and WhatsApp files

- `api/src/common/dto/every-door-into-a-conversation-checks-the-same-things.spec.ts`
- `api/src/modules/assistant/everything-is-offered-or-explained.spec.ts`
- `api/src/modules/assistant/the-six-stages.spec.ts`
- `api/src/modules/auth/a-secret-is-not-readable-from-the-table.spec.ts`
- `api/src/modules/auth/an-invited-person-who-signs-up-gets-no-new-organisation.spec.ts`
- `api/src/modules/auth/the-confirmation-keeps-the-place.spec.ts`
- `api/src/modules/billing/four-weeks-after-a-free-trial-then-a-pause.spec.ts`
- `api/src/modules/board/a-person-history-on-the-board-as-each-reader-reads-it.spec.ts`
- `api/src/modules/board/a-timeline-on-the-board-as-each-reader-reads-it.spec.ts`
- `api/src/modules/board/busy-or-moving-on-the-board-as-each-reader-reads-it.spec.ts`
- `api/src/modules/board/lead-actions-on-the-board-as-each-reader-reads-them.spec.ts`
- `api/src/modules/board/no-working-note-reaches-a-board.spec.ts`
- `api/src/modules/board/questions-for-the-lead-on-the-board-as-each-reader-reads-them.spec.ts`
- `api/src/modules/board/request-123-change-since-the-last-check-in-as-each-reader-reads-it.spec.ts`
- `api/src/modules/board/risks-on-the-board-as-each-reader-reads-them.spec.ts`
- `api/src/modules/conversation/a-failed-open-says-the-right-thing-to-each-reader.spec.ts`
- `api/src/modules/conversation/the-run-is-as-long-as-it-is.spec.ts`
- `api/src/modules/conversation/what-they-said-they-did.spec.ts`
- `api/src/modules/conversation/words-we-do-not-use.spec.ts`
- `api/src/modules/engagement/missed-check-ins-told-first.spec.ts`
- `api/src/modules/entry/request-166-the-anchor-lead-and-her-team.spec.ts`
- `api/src/modules/grounds/a-session-nobody-opened.spec.ts`
- `api/src/modules/grounds/the-lead-checks-in-when-they-choose.spec.ts`
- `api/src/modules/participants/somebody-removed-reads-it-plainly.spec.ts`
- `api/src/modules/public-api/a-forward-from-a-team-member.spec.ts`
- `api/src/modules/public-api/their-number-stays-theirs.spec.ts`
- `api/src/modules/reports/a-party-who-spoke-is-not-absent.spec.ts`
- `api/src/modules/reports/a-percentage-that-can-only-be-zero.spec.ts`
- `api/src/modules/reports/a-private-file-is-not-named-in-the-report.spec.ts`
- `api/src/modules/reports/a-second-ask-keeps-what-the-first-found.spec.ts`
- `api/src/modules/reports/b-164-no-coaching-about-a-session-she-has-not-had.spec.ts`
- `api/src/modules/reports/decision-77-somebody-not-let-in-is-not-counted.spec.ts`
- `api/src/modules/reports/every-path-that-serves-report-text.spec.ts`
- `api/src/modules/reports/forming-report-symmetry.spec.ts`
- `api/src/modules/reports/request-102-a-closed-session-keeps-its-own-coaching.spec.ts`
- `api/src/modules/reports/the-collections-reports-as-each-reader-reads-them.spec.ts`
- `api/src/modules/reports/the-order-is-the-order-on-screen.spec.ts`
- `api/src/modules/reports/the-quote-a-person-reads-is-what-they-said.spec.ts`
- `api/src/modules/reports/the-record-grounds-the-report.spec.ts`
- `api/src/modules/users/a-person-with-no-name-has-a-name-in-the-list.spec.ts`
- `api/src/modules/users/somebody-with-no-seat-is-still-a-row.spec.ts`
- `api/src/modules/whatsapp/first-contact-on-whatsapp-where-the-company-added-the-number.spec.ts`
- `api/src/modules/whatsapp/pilots-the-lead-checks-in-on-whatsapp.spec.ts`
- `api/src/modules/whatsapp/several-check-ins-open-on-whatsapp.spec.ts`
- `api/src/modules/whatsapp/start-goes-to-the-check-in-its-opening-was-about.spec.ts`
- `api/src/modules/whatsapp/there-is-one-way-in-from-whatsapp.spec.ts`
- `api/src/one-word-for-the-thing-on-the-server-too.spec.ts`

### `ef9a3d9de` #423, 20 Nov: 28 files
Batch S, the screens: the Desk, the Suites and the leave policy settings, Ask's panel, reports, and the Fatima office screens

- `api/src/modules/entry/the-open-link-closes-when-the-session-does.spec.ts`
- `api/src/modules/grounds/a-guest-knows-they-are-a-guest.spec.ts`
- `api/src/modules/grounds/somebody-can-try-it-alone.spec.ts`
- `api/src/modules/grounds/specificity-belongs-to-the-person.spec.ts`
- `api/src/modules/prompts/a-number-on-the-platform-panel-counts-one-kind-of-thing.spec.ts`
- `api/src/modules/reports/one-session-is-not-a-movement.spec.ts`
- `client/src/api/wired-endpoints.spec.ts`
- `client/src/components/gw/every-primary-action-is-a-control.spec.ts`
- `client/src/components/gw/one-arrival.spec.ts`
- `client/src/components/gw/one-test-for-an-address.spec.ts`
- `client/src/components/gw/the-check-in-asks-for-what-it-needs.spec.ts`
- `client/src/components/gw/the-sidebar-as-each-reader-sees-it.spec.tsx`
- `client/src/components/gw/the-two-typefaces.spec.ts`
- `client/src/components/gw/the-way-home-and-the-way-out.spec.ts`
- `client/src/components/gw/ui/no-new-class-without-a-shared-part.spec.ts`
- `client/src/every-colour-has-to-exist.spec.ts`
- `client/src/every-page-is-measured-for-spacing.spec.ts`
- `client/src/lib/the-lead-who-only-manages-is-not-counted-waiting.spec.ts`
- `client/src/one-word-and-it-is-session.spec.ts`
- `client/src/pages/a-failure-is-never-a-success.spec.ts`
- `client/src/pages/board/the-light-sales-board.spec.tsx`
- `client/src/pages/enter/a-team-with-no-emails-saves-and-the-other-kinds-are-reachable.spec.tsx`
- `client/src/pages/enter/entry-opens-prefilled-from-a-recommendation.spec.tsx`
- `client/src/pages/enter/nothing-says-your-work-is-safe-when-it-is-not.spec.tsx`
- `client/src/pages/enter/the-entry-chats-save-card-is-rebuilt.spec.tsx`
- `client/src/pages/org/a-guide-you-are-told-to-send-can-be-sent.spec.tsx`
- `client/src/pages/two-documents-and-one-record.spec.ts`
- `client/src/the-kits-look-holds.spec.ts`

### `8d287f526` #454, 26 Nov: 25 files
The assistant is "[first name]'s assistant"; an unnamed person is said whole; a full sentence for the first thing to do; the reading column is a class

- `api/src/modules/ask/what-ask-offers-is-what-it-can-answer.spec.ts`
- `api/src/modules/conversation/each-team-members-opening-from-the-night-run.spec.ts`
- `api/src/modules/email/a-made-up-workspace-name-is-not-said-as-the-organisations.spec.ts`
- `api/src/modules/email/the-invitation-to-an-organisation-says-it-plainly.spec.ts`
- `api/src/modules/grounds/a-company-rule-said-during-setup-is-offered-once.spec.ts`
- `api/src/modules/grounds/organisation-memory-through-the-setup-chat.spec.ts`
- `api/src/modules/suites/a-question-about-leave-as-each-reader-reads-it.spec.ts`
- `api/src/modules/suites/a-question-about-spending-as-each-reader-reads-it.spec.ts`
- `api/src/modules/whatsapp/a-reply-held-for-a-yes-or-no-is-never-lost.spec.ts`
- `api/src/modules/whatsapp/ask-is-named-for-the-organisation-on-whatsapp.spec.ts`
- `api/src/modules/whatsapp/back-with-nothing-to-go-back-to.spec.ts`
- `api/src/modules/whatsapp/pilots-a-number-on-a-sign-in-reaches-ask.spec.ts`
- `api/src/modules/whatsapp/switching-between-a-check-in-and-ask-groundwork.spec.ts`
- `client/src/a-page-sets-no-spacing-size-or-colour-of-its-own.spec.ts`
- `client/src/components/gw/add-context-with-ask-from-check-in-setup.spec.tsx`
- `client/src/components/gw/ask-groundwork-as-each-reader-sees-it.spec.tsx`
- `client/src/components/gw/ask-groundwork-the-live-checks.spec.tsx`
- `client/src/components/gw/each-person-holds-everything-about-them.spec.tsx`
- `client/src/components/gw/the-old-context-chat-is-drawn-only-while-it-is-open.spec.tsx`
- `client/src/lib/a-made-up-workspace-name-is-not-said.spec.ts`
- `client/src/pages/org/LeadsGuidePage.adminCanSeeCheckIns.spec.tsx`
- `client/src/pages/policy/release-9-the-policy-board-as-each-reader-reads-it.spec.tsx`
- `client/src/pages/preview/EveryReportSideBySide.privacySentence.spec.tsx`
- `client/src/pages/suites/LeaveRequestNewPage.spec.tsx`
- `client/src/pages/suites/SpendRequestNewPage.spec.tsx`

### Already failing on 19 November: 5 files

- `api/src/common/paying-means-one-thing.spec.ts`
- `api/src/modules/conversation/the-anchor-nudge.spec.ts`
- `api/src/modules/engagement/a-person-the-opening-never-reached.spec.ts`
- `api/src/modules/suites/the-same-approver-twice-as-each-reader-reads-it.spec.ts`
- `api/src/modules/whatsapp/every-session-is-announced-and-reminded-on-whatsapp.spec.ts`

### `c7c6137fa` #455, 26 Nov: 3 files
An office's reports on the record: rows kept and followed week to week, the owner asked first, a three-bucket weekly brief with its PDF, deck changes, and one pseudonym in the code

- `api/src/modules/executive-onboarding/nothing-forwarded-reaches-a-model-or-a-provider.spec.ts`
- `api/src/modules/principal-work/the-outputs.spec.ts`
- `api/src/modules/reports-on-request/a-document-is-read-whole.spec.ts`

### `6f08a476f` #440, 23 Nov: 3 files
The free plan is the free trial, every organisation gets it once, and coaching is always on

- `api/src/modules/coaching/the-assessments-small-step-reaches-the-next-check-in.spec.ts`
- `api/src/modules/conversation/a-leads-private-note-never-reaches-their-session.spec.ts`
- `api/src/modules/organisation/judgements-of-a-person-are-kept-off.spec.ts`

### `e385b0d9a` #440, 23 Nov: 3 files
Every switch is on by default, and one migration turns the stored ones on

- `api/src/modules/ask/ask-groundwork-as-each-reader-reads-it.spec.ts`
- `api/src/modules/ask/ask-says-whether-it-adds-context.spec.ts`
- `api/src/modules/workspace/a-channel-is-read-by-more-people-than-a-check-in.spec.ts`

### `4e161c442` #428, 22 Nov: 2 files
Olu's check-in invitation goes, and his row says what became of it (release test bug 17)

- `api/src/modules/grounds/added-but-waiting-for-a-seat.spec.ts`
- `api/src/modules/grounds/an-invite-waits-for-the-first-day.spec.ts`

### `4ec8f748f` #449, 26 Nov: 2 files
Every team gets the free month whatever its size, with no people limit in the month and WhatsApp free for 20 people; every organisation already here that is not paying gets the month too (Rhea's pilot, 25 November 2026)

- `api/src/modules/billing/whatsapp-is-a-paid-add-on.spec.ts`
- `api/src/modules/billing/whatsapp-is-free-for-a-month.spec.ts`

### `93874c93e` #428, 21 Nov: 2 files
Batch E: what the product promises about sending, what the year says, Ask's answers, the team loop, speed, and no privacy notes on screens (the Dangote rerun's fixes)

- `client/src/pages/report/nothing-was-lost-when-the-body-went.spec.ts`
- `client/src/pages/report/paid-for-and-thrown-away.spec.ts`

### `41347072a` Merge branch 'ci-tests-on-prs-only' into staging, 4 Nov: 2 files
Merge pull request #414 from AbubakarSambo/staging

- `api/src/modules/ask/an-admin-adds-a-document-for-the-whole-organisation.spec.ts`
- `client/src/components/gw/the-context-page-as-each-reader-sees-it.spec.tsx`

### `8d0af04d3` #441, 23 Nov: 2 files
A living reference of the building blocks at /design, in development builds only

- `api/src/modules/grounds/a-check-in-s-length-has-one-owner.spec.ts`
- `client/src/pages/grounds/every-route-has-a-door.spec.ts`

### `a6a9f4b3b` #440, 23 Nov: 2 files
Nobody is paused or refused for having no plan while paying is not wired

- `api/src/modules/entry/a-forwarded-join-link-still-waits-at-the-door.spec.ts`
- `api/src/modules/grounds/free-participant-cap.spec.ts`

### `80c35f902` #431, 22 Nov: 1 file
Merge pull request #431 from AbubakarSambo/design-and-boards-behind-the-switch

- `api/src/modules/auth/one-shape-for-a-person.spec.ts`

### `5c0a2aff1` #462, 3 Dec: 1 file
A phone several people share is asked who is writing, never guessed

- `api/src/modules/whatsapp/the-ticks-turn-blue-while-the-answer-is-written.spec.ts`

### `fcf3dd058` #447, 23 Nov: 1 file
The report page says each thing once, with no explaining sentences (page audit, 24 November, rows 6 and 9)

- `api/src/modules/reports/the-template-is-on-the-screens.spec.ts`

### `0714d2ad0` #447, 23 Nov: 1 file
The Reports tab: the team summary, what to settle together and the board, for a member; no explaining line for the lead (page audit, 24 November, rows 5 and 14)

- `client/src/pages/grounds/GroundParticipantPage.atLeastTwoInThisRound.spec.tsx`

### `f2edfc937` #451, 26 Nov: 1 file
A seat is taken when an admin says yes; a lead's new people check in for a week while an admin decides; reminders, targets and the free month said where people look (Hafsah, 26 November 2026)

- `api/src/modules/grounds/b-097-today-tells-an-admin-who-is-waiting-to-be-let-in.spec.ts`

### `56f451121` #447, 23 Nov: 1 file
A person in a sales check-in reads only their own part of the board (page audit, 24 November, row 1)

- `client/src/pages/board/the-ideas-from-your-team.spec.tsx`

### `c15d8de8d` #460, 2 Dec: 1 file
A number People shows is a number WhatsApp finds, in every organisation the person belongs to

- `api/src/modules/whatsapp/a-reminder-names-the-organisation-for-somebody-in-two.spec.ts`

### `ceea9c0b7` #454, 26 Nov: 1 file
Setting up a check-in by talking: "set up a check-in" sets one up, people named are reached, a doubt is answered, and "cancel" stops

- `api/src/modules/assistant/a-check-in-set-up-led-by-the-model-as-hafsah-wrote-it.spec.ts`

### `2aac129b0` #453, 26 Nov: 1 file
Take the test changes out of this pull request (Hafsah, 27 November); they stay on wip/reading-documents-2

- `api/src/modules/reports-on-request/a-report-on-request-as-each-reader-reads-it.spec.ts`

### `ec69054b5` #428, 22 Nov: 1 file
A guest on /start reads why a guest cannot open a check-in (release test bug 95)

- `client/src/a-control-is-offered-only-to-whoever-can-use-it.spec.ts`

## The 101 spec files deleted on 6 December 2026

Abubakar's decision. Each one met all of these:

- it read source files as text (`readFileSync`, `readdirSync`) and imported no product code, so it never ran anything;
- neither its name nor its assertions touched privacy, access, money, messages sent, secrets, the database schema or migrations;
- it did not read or check the engine's prompts or instructions;
- it was not one of 17 kept by hand because its name shows it guards who may see what, anonymity, or labels on people.

Nothing imported any of them. 8 were on the list of known failures. Both full suites were run after the deletion and checked against the lists.

- `api/src/modules/admin/the-list-you-can-check.spec.ts`
- `api/src/modules/auth/every-new-organisation-has-a-holder.spec.ts`
- `api/src/modules/board/a-heading-over-nothing.spec.ts`
- `api/src/modules/board/no-board-panel-shows-the-engines-own-markers.spec.ts`
- `api/src/modules/board/the-marker-is-a-column-not-a-prefix.spec.ts`
- `api/src/modules/conversation/a-dash-is-not-a-comma.spec.ts`
- `api/src/modules/conversation/the-engine-is-one.spec.ts`
- `api/src/modules/conversation/the-lead-is-not-a-stranger-to-their-own-targets.spec.ts`
- `api/src/modules/conversation/the-opener-is-held-to-the-same-bar.spec.ts`
- `api/src/modules/conversation/the-order-the-guards-run-in.spec.ts`
- `api/src/modules/documents/a-browser-does-not-know-what-a-file-is.spec.ts`
- `api/src/modules/documents/the-list-carries-what-was-read.spec.ts`
- `api/src/modules/documents/what-a-document-says-about-itself.spec.ts`
- `api/src/modules/entry/a-finished-session-is-announced.spec.ts`
- `api/src/modules/entry/the-whole-journey-lands-five-targets.spec.ts`
- `api/src/modules/entry/what-she-said-she-is-aiming-at-becomes-a-target.spec.ts`
- `api/src/modules/entry/who-setup-named-reaches-the-report.spec.ts`
- `api/src/modules/grounds/a-lead-who-is-not-a-party.spec.ts`
- `api/src/modules/grounds/a-setting-nobody-can-set-is-not-a-setting.spec.ts`
- `api/src/modules/grounds/a-start-date-can-be-changed-until-it-matters.spec.ts`
- `api/src/modules/grounds/a-to-do-is-moved-by-whose-it-is.spec.ts`
- `api/src/modules/grounds/changing-the-timeline-changes-the-timeline.spec.ts`
- `api/src/modules/grounds/covering-for-a-lead-means-steering-it.spec.ts`
- `api/src/modules/grounds/every-way-a-check-in-completes-closes-its-round.spec.ts`
- `api/src/modules/grounds/setting-up-is-not-testifying.spec.ts`
- `api/src/modules/grounds/the-brief-is-what-they-said.spec.ts`
- `api/src/modules/grounds/the-context-chat-says-check-in.spec.ts`
- `api/src/modules/grounds/the-ground-read-says-which-check-in-is-a-setup.spec.ts`
- `api/src/modules/grounds/the-list-carries-what-the-rail-reads.spec.ts`
- `api/src/modules/grounds/the-teams-starting-point.spec.ts`
- `api/src/modules/public-api/a-metric-needs-words-and-a-date.spec.ts`
- `api/src/modules/public-api/escalation-reads-real-state.spec.ts`
- `api/src/modules/reports/a-length-pass-cannot-lose-a-report.spec.ts`
- `api/src/modules/reports/a-read-needs-the-marker-it-reads.spec.ts`
- `api/src/no-spec-hardcodes-a-home-directory.spec.ts`
- `client/src/App.B-221-hash-survives-sign-in-redirect.spec.ts`
- `client/src/a-comment-in-jsx-is-text-unless-you-brace-it.spec.ts`
- `client/src/api/a-bad-answer-link-says-it-once.spec.ts`
- `client/src/api/a-bad-join-link-says-it-once.spec.ts`
- `client/src/api/every-admin-call-has-a-route.spec.ts`
- `client/src/api/nothing-in-the-ops-system-is-wired-to-nothing.spec.ts`
- `client/src/api/one-method-per-route.spec.ts`
- `client/src/api/the-same-refusal-needs-no-second-toast.spec.ts`
- `client/src/api/the-suite-reads-are-quiet-when-off.spec.ts`
- `client/src/b-128-check-in-permalink-redirects.spec.ts`
- `client/src/b153-one-wording-for-a-correction.spec.ts`
- `client/src/components/gw/a-colour-does-one-job.spec.ts`
- `client/src/components/gw/a-feature-nobody-can-see-is-not-shipped.spec.ts`
- `client/src/components/gw/a-label-that-loses-its-start.spec.ts`
- `client/src/components/gw/a-line-is-changed-by-talking-about-it.spec.tsx`
- `client/src/components/gw/a-page-has-a-name-and-a-body.spec.ts`
- `client/src/components/gw/a-party-is-never-offered-closed.spec.ts`
- `client/src/components/gw/a-phone-is-not-a-narrow-desktop.spec.ts`
- `client/src/components/gw/a-report-you-cannot-argue-with.spec.ts`
- `client/src/components/gw/a-round-everybody-answered-is-not-forming.spec.ts`
- `client/src/components/gw/an-icon-is-not-a-target.spec.ts`
- `client/src/components/gw/an-overlay-covers-the-rail.spec.ts`
- `client/src/components/gw/no-size-in-the-frozen-close-is-below-13px.spec.ts`
- `client/src/components/gw/one-main-and-one-skip-target.spec.ts`
- `client/src/components/gw/one-question-one-name.spec.ts`
- `client/src/components/gw/the-brief-answers-this-bands-question.spec.ts`
- `client/src/components/gw/the-brief-is-editable.spec.ts`
- `client/src/components/gw/the-context-page-says-where-things-stand.spec.ts`
- `client/src/components/gw/the-earlier-rounds-live-under-the-report.spec.ts`
- `client/src/components/gw/the-feedback-panel-opens-in-the-middle.spec.tsx`
- `client/src/components/gw/the-feedback-sheet-sits-on-the-screen.spec.ts`
- `client/src/components/gw/the-objective-reaches-the-tabs-people-open.spec.ts`
- `client/src/components/gw/the-order-comes-from-one-place.spec.ts`
- `client/src/components/gw/ui/phone-tap-targets-release-walkthrough.spec.tsx`
- `client/src/components/gw/ui/the-page-makes-room-for-ask.spec.ts`
- `client/src/components/nothing-is-left-behind.spec.ts`
- `client/src/lib/a-link-to-the-api-is-not-a-link-to-the-app.spec.ts`
- `client/src/lib/one-word-for-the-thing.spec.ts`
- `client/src/one-spelling-for-one-word.spec.ts`
- `client/src/one-word-for-a-person.spec.ts`
- `client/src/pages/auth/one-google-mark.spec.ts`
- `client/src/pages/auth/the-ground-survives-the-sign-in.spec.ts`
- `client/src/pages/board/pictured/the-design-of-the-quality-pass.spec.tsx`
- `client/src/pages/board/the-kind-of-works-records-are-not-invented-here.spec.ts`
- `client/src/pages/chat/the-band-says-why-the-list-is-short.spec.ts`
- `client/src/pages/chat/which-session-this-is-does-not-wait-for-turns.spec.ts`
- `client/src/pages/enter/the-entry-door-refuses-before-the-work.spec.ts`
- `client/src/pages/grounds/a-counter-must-count-what-it-says.spec.ts`
- `client/src/pages/grounds/a-forming-report-does-not-claim-to-be-finished.spec.ts`
- `client/src/pages/grounds/an-input-that-does-not-look-like-one.spec.ts`
- `client/src/pages/grounds/no-report-yet-is-not-an-error.spec.ts`
- `client/src/pages/grounds/nothing-here-is-not-could-not-load.spec.ts`
- `client/src/pages/grounds/nothing-pushes-the-page-sideways.spec.ts`
- `client/src/pages/grounds/one-list-not-three.spec.ts`
- `client/src/pages/grounds/setup-asks-one-question-at-a-time.spec.ts`
- `client/src/pages/grounds/the-admin-console-does-not-vanish.spec.ts`
- `client/src/pages/grounds/the-dashboard-uses-the-screen.spec.ts`
- `client/src/pages/grounds/the-picker-gets-the-whole-width.spec.ts`
- `client/src/pages/grounds/the-report-tab-shows-the-reports.spec.ts`
- `client/src/pages/grounds/the-sessions-tab-is-about-sessions.spec.ts`
- `client/src/pages/grounds/the-tile-and-the-list-agree.spec.ts`
- `client/src/pages/org/the-admin-pages-are-one-shape.spec.ts`
- `client/src/pages/report/b-134-the-report-keeps-reading-until-it-is-ready.spec.ts`
- `client/src/pages/report/the-finding-comes-before-the-method.spec.ts`
- `client/src/pages/report/the-report-you-saw-is-the-one-that-opens.spec.ts`
- `client/src/pages/report/the-sharp-part-first.spec.ts`
