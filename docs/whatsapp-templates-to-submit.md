# WhatsApp templates to submit to Meta

For Kennedy, who submits them, and Abubakar, who updates the server. 30 December 2026.

WhatsApp lets a business write to somebody first, or more than 24 hours after they last wrote, only with a template Meta has approved. This page has all 24 templates Groundwork can send: 21 to have approved, and three older ones that are being replaced. The wording is copied from the code on staging.

## What to do

**Kennedy**

1. Open WhatsApp Manager, then Message templates, on Groundwork's own WhatsApp Business account.
2. Compare what is there with this page. Our notes disagree about which templates are already approved, so go by what Meta shows.
3. Do the first message (section 1) before anything else, then section 2, then section 3.
4. For each one, use the name exactly as written, the category **Utility** and the language **English (en)**. Paste the body exactly, and add the samples.
5. Send Abubakar each name when Meta shows it as **Active**. If Meta refuses one or wants different words, send the reason to Hafsah and Abubakar. Please do not change the words in Meta alone, because the code has to match.

**Abubakar**

1. Add each Active name to `WHATSAPP_APPROVED_TEMPLATES` on the server, separated by commas. Keep the names already there.
2. Restart the API.

Until a name is in that setting, Groundwork does not use that template. Depending on the message, it uses the older template, sends an email, or records that the message was not sent.

## 1. Do this first: the first message

The wording changed on 19 December and the new wording is already in the production code. Until Meta approves the edit, WhatsApp may still send the old words while Groundwork records the new ones.

### 1. `groundwork_first_contact`

**When it goes:** The first message Groundwork ever sends to a phone number, whatever it is about. It also carries a check-in's first question, what a check-in found, and a welcome to somebody just invited.

**Body to paste:**

```text
This is Ask {{1}}. {{2}} Not you? Reply STOP.
```

**Samples:**

- {{1}} Kito Foods
- {{2}} Hi Amani, your check-in for Sales team, Q4 is open. It takes about ten minutes, and you can answer right here. Reply START to begin.

**This is an edit, not a new template.** If Meta already holds `groundwork_first_contact`, open it, choose Edit, and change only the body. The old body was: `This is Groundwork, writing for {{1}}. {{2}} Not you? Reply STOP.` If Meta does not hold it yet, create it with the body above.

If Meta refuses it for having too few fixed words, tell Hafsah and Abubakar before you submit anything else. A longer body is ready, but the code must change with it: `This is Ask {{1}}, writing about your check-ins. {{2}} If this is not you, or you did not expect it, reply STOP and nothing more will be sent.`

## 2. Then these six

They correct "five minutes" to "ten minutes", and cover messages that had no template that fits.

### 2. `groundwork_checkin_open_v2`

**When it goes:** A check-in has opened. Replaces `checkin_open`, which says five minutes.

**Body to paste:**

```text
Hi {{1}}, your check-in for {{2}} is open. It takes about ten minutes, and you can answer right here. Reply START to begin.
```

**Samples:**

- {{1}} Mercy
- {{2}} Sales team, Q4

### 3. `groundwork_checkin_closes_soon_v2`

**When it goes:** A check-in is about to close. Replaces `checkin_closes_soon`.

**Body to paste:**

```text
Hi {{1}}, your check-in for {{2}} closes at {{3}}. It takes about ten minutes, and you can answer right here.
```

**Samples:**

- {{1}} Mercy
- {{2}} Sales team, Q4
- {{3}} 6pm

### 4. `groundwork_checkin_your_view_matters_v2`

**When it goes:** A reminder to somebody who has not answered. The third blank is the lead's first name. Replaces `checkin_your_view_matters`.

**Body to paste:**

```text
Hi {{1}}, your check-in for {{2}} is still waiting. Your answers help {{3}} understand what's in your way, and where they can help. It takes about ten minutes, and you can answer here.
```

**Samples:**

- {{1}} Miriam
- {{2}} the sales team
- {{3}} Wairimu

If Meta calls this Marketing and refuses it as Utility, tell Hafsah and Abubakar. A shorter wording is ready: `Hi {{1}}, your check-in for {{2}} is still waiting. It takes about ten minutes, and you can answer here.` It has two blanks instead of three, so the code must change with it.

### 5. `groundwork_checkin_thanks`

**When it goes:** A thank-you after somebody finishes a check-in.

**Body to paste:**

```text
Thank you, {{1}}. Your answer for {{2}} is in. You will hear here when the team's report is ready to read.
```

**Samples:**

- {{1}} Mercy
- {{2}} Sales team, Q4

### 6. `groundwork_your_report_ready`

**When it goes:** Somebody's own report is ready. The third blank is the link to it.

**Body to paste:**

```text
Hi {{1}}, your own report for {{2}} is ready. It shows what you did, what is still open and what to do next. Open it here: {{3}} . Reply STOP to stop these messages.
```

**Samples:**

- {{1}} Mercy
- {{2}} Sales team, Q4
- {{3}} https://myground.work/r/abc123

### 7. `groundwork_promise_due`

**When it goes:** A follow-up on something the person said they would do.

**Body to paste:**

```text
Hi {{1}}, you said you would {{2}} by {{3}}. Reply DONE if it is done, or tell me what changed.
```

**Samples:**

- {{1}} Joseph
- {{2}} bring the samples to the Westgate shop
- {{3}} Thursday 15 October

## 3. Then the rest, if Meta does not already show them as Active

### 8. `checkin_due_tomorrow`

**When it goes:** The morning before a check-in is due.

**Body to paste:**

```text
Hi {{1}}, your check-in for {{2}} is due tomorrow, {{3}}. You can answer here whenever suits you before then.
```

**Samples:**

- {{1}} Miriam
- {{2}} the sales team
- {{3}} Thursday 8 October

### 9. `checkin_opens_soon`

**When it goes:** About an hour before a check-in opens at a set time.

**Body to paste:**

```text
Hi {{1}}, your check-in for {{2}} opens in an hour, at {{3}}. Reply here when it opens and we'll begin.
```

**Samples:**

- {{1}} Miriam
- {{2}} the sales team
- {{3}} 4:00 pm

### 10. `checkin_overdue`

**When it goes:** The morning after a check-in passed its due day, while it is still open.

**Body to paste:**

```text
Hi {{1}}, your check-in for {{2}} is overdue. It's still open, so you can answer here now.
```

**Samples:**

- {{1}} Miriam
- {{2}} the sales team

### 11. `checkin_team_almost_in`

**When it goes:** A reminder when at least half of the team has answered.

**Body to paste:**

```text
Hi {{1}}, {{2}} of {{3}} people have checked in for {{4}}. Your check-in is still open, and you can answer here.
```

**Samples:**

- {{1}} Miriam
- {{2}} 4
- {{3}} 6
- {{4}} the sales team

### 12. `lead_daily_summary`

**When it goes:** The lead's one message each morning. The third blank is a link.

**Body to paste:**

```text
Good morning {{1}}. Here is today's summary of your check-ins. {{2}} You can open your board for the full picture here {{3}} If you would rather not hear from us here again today, reply "not now".
```

**Samples:**

- {{1}} Wairimu
- {{2}} 5 of 6 people checked in yesterday, and Omar has not yet. One leave request is waiting for you.
- {{3}} https://myground.work/today

### 13. `groundwork_report_ready`

**When it goes:** A report is ready. The second blank is one line about where things stand.

**Body to paste:**

```text
Your report for {{1}} is ready. {{2}} Open Groundwork to read it.
```

**Samples:**

- {{1}} the sales team
- {{2}} You closed two deals this week and one is waiting on a signature.

### 14. `groundwork_request_waiting`

**When it goes:** One request is waiting for somebody to approve.

**Body to paste:**

```text
Hi {{1}}, {{2}} has asked for {{3}}, and it is waiting for you. Reply here to approve or decline it, or open Groundwork to read it first.
```

**Samples:**

- {{1}} Wairimu
- {{2}} Miriam
- {{3}} leave from 20 to 22 October

### 15. `groundwork_requests_waiting`

**When it goes:** Several requests are waiting, said in one message. The third blank is a link.

**Body to paste:**

```text
Hi {{1}}. {{2}} You can read and answer them in Groundwork here {{3}} and nothing is decided until you do.
```

**Samples:**

- {{1}} Omar
- {{2}} Six requests are waiting for you to approve or decline: three for leave and three to spend. The oldest has waited 7 working days.
- {{3}} https://myground.work/today

### 16. `groundwork_request_decided`

**When it goes:** The person is told what was decided about their request.

**Body to paste:**

```text
Hi {{1}}, your request for {{2}} was {{3}} by {{4}}. Open Groundwork to read it.
```

**Samples:**

- {{1}} Miriam
- {{2}} leave from 20 to 22 October
- {{3}} approved
- {{4}} Wairimu

### 17. `groundwork_request_decided_with_reason`

**When it goes:** The same, with the reason that was given.

**Body to paste:**

```text
Hi {{1}}, your request for {{2}} was {{3}} by {{4}}. {{5}} Open Groundwork to read it.
```

**Samples:**

- {{1}} Peter
- {{2}} leave on Friday 23 October
- {{3}} declined
- {{4}} Grace
- {{5}} Grace said, “We are two short that Friday.”

### 18. `groundwork_review_started`

**When it goes:** Somebody's review has been started.

**Body to paste:**

```text
Hi {{1}}, {{2}} has started your review. Open Groundwork to read it and add your own view before you meet.
```

**Samples:**

- {{1}} Aisha
- {{2}} Wairimu

### 19. `groundwork_review_decided`

**When it goes:** Somebody's review has been decided. The decision itself is not in the message.

**Body to paste:**

```text
Hi {{1}}, {{2}} has decided your review. Open Groundwork to read the decision and the reasons.
```

**Samples:**

- {{1}} Aisha
- {{2}} Wairimu

### 20. `anchor_checkin_follow_up`

**When it goes:** A reminder that repeats the person's own promise, sent only to them.

**Body to paste:**

```text
Hi {{1}}, last time you said you would {{2}}. I'd love to hear how it went. Your check-in for {{3}} is open, and you can answer here.
```

**Samples:**

- {{1}} Rukia
- {{2}} send your manager the deck
- {{3}} Everyone pulling the same way

### 21. `anchor_weekly_insight`

**When it goes:** The lead's Friday summary. The third blank is a link.

**Body to paste:**

```text
Hi {{1}}. {{2}} This week's picture is on the board at {{3}}, if you want the rest.
```

**Samples:**

- {{1}} Amina
- {{2}} Your team is starting to move. This week, three of five people checked in. One thing still needs attention. Baraka is waiting on Rukia for the sales deck.
- {{3}} https://myground.work/grounds/g-1/board

## 4. Older templates being replaced

Do not submit these again. If Meta already has them, leave them there: Groundwork uses each one until its replacement is approved and in the setting.

| Older template | Replaced by | Its wording |
| --- | --- | --- |
| `checkin_open` | `groundwork_checkin_open_v2` | Hi {{1}}, your check-in for {{2}} is open. It takes about five minutes, and you can answer right here. Reply START to begin. |
| `checkin_closes_soon` | `groundwork_checkin_closes_soon_v2` | Hi {{1}}, your check-in for {{2}} closes in an hour, at {{3}}. Five minutes now means your view is part of this round. |
| `checkin_your_view_matters` | `groundwork_checkin_your_view_matters_v2` | Hi {{1}}, your check-in for {{2}} is still waiting. Your answers help {{3}} understand what's in your way, and where they can help. It takes about five minutes, and you can answer here. |

## 5. Do not submit these

- `groundwork_request_question`, `groundwork_leave_told_to_hr`, `groundwork_first_question` and `groundwork_since_you_last_wrote` are only ideas. The code does not send them.
- `groundwork_review_appeal_waiting`, `groundwork_review_appeal_needs_admin` and `groundwork_review_appeal_decided` were withdrawn. Those messages go by email and in the app.
- `groundwork_session_ready`, `groundwork_check_in_opened` and `groundwork_check_in_nudge` are old names that are no longer used.

## All 21 names, for the server setting

Add a name only once Meta shows it as Active.

```text
groundwork_first_contact
groundwork_checkin_open_v2
groundwork_checkin_closes_soon_v2
groundwork_checkin_your_view_matters_v2
groundwork_checkin_thanks
groundwork_your_report_ready
groundwork_promise_due
checkin_due_tomorrow
checkin_opens_soon
checkin_overdue
checkin_team_almost_in
lead_daily_summary
groundwork_report_ready
groundwork_request_waiting
groundwork_requests_waiting
groundwork_request_decided
groundwork_request_decided_with_reason
groundwork_review_started
groundwork_review_decided
anchor_checkin_follow_up
anchor_weekly_insight
```

The reasons behind each template and its sending rules are in `docs/whatsapp-templates.md`. The code is in `api/src/modules/whatsapp/a-message-outside-the-window.ts`.
