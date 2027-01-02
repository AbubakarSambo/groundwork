# Check-in reply bench

Runs the next reply in a check-in, with the real model, over fixed cases, and scores it, so two versions can be compared before shipping. It is not part of `npm test`, because it costs money.

It needs a Postgres on this computer (it makes its own database and drops it), the Gemini service account (`api/credentials/service-account.json` or `GOOGLE_SERVICE_ACCOUNT_JSON`), `psql` and `python3`. No other credential.

All commands run from `api/`.

```sh
npm run eval:reply -- --name my-change                        # full run, compared with baseline.json
npm run eval:reply -- --name quick --only k-*,m-grace-vague   # a subset: ids, id*, persona, scenario, matrix or known
npm run eval:reply -- --name my-moments --moments             # the fifty single moments, not the cases
npm run eval:reply -- --report my-change                      # print a stored run again

npm run eval:reply:compare -- --a ref=origin/staging --b current
npm run eval:reply:compare -- --a current --b model=gemini-2.5-pro
npm run eval:reply:compare -- --a current --b prompt=system=/path/to/new-system-prompt.txt
npm run eval:reply:compare -- --a run=before --b run=after

npm run eval:reply:controls                                   # after any change to a rubric or control
```

The product only starts on a model it has data terms for (`a-preview-model-has-no-data-terms.ts`).

A version can also be `dir=<api folder of another working copy>`, and parts combine with commas. With `ref=`, this folder's bench and dataset are laid over that ref's product code.

| File | What it is |
|---|---|
| `cases.json` | The dataset: 48 invented cases: 30 matrix (5 personas by 6 scenarios), 14 with a known right answer, 4 first check-ins. A case is a second weekly session unless it says `first`. |
| `moments.json` | Fifty single moments from office check-ins on WhatsApp: 30 from three testers' own chats, with permission and with every name and company changed (`"source": "real"`), 20 from simulated chats. Each has the chat so far, the next message, what a good reply does and, where code can tell, what it must and must not say. |
| `marked-replies.json`, `grade.ts` | A person's mark, good or bad, on one reply to each moment, and the grader that has to match them. `npm run eval:reply:grade` tests it; `npm run eval:reply:grade -- --run <name>` grades a run of the moments. Its grades count only while the test passes: 41 of 50 marks, and 8 in 10 of the good and of the bad. |
| `target.ts` | Seeds a case and calls `ConversationService.sendMessageStream`, the chat screen's path. |
| `checks.ts` | Exact code checks. Length limits and label and jargon patterns are read from the product. |
| `judge.ts` | Four single-quality judges (1 to 3, with a reason) and the pairwise judge, on `gemini-2.5-pro`. |
| `controls.json`, `judge-controls.ts` | Replies known to be good or bad, which the judges must tell apart. |
| `run.ts`, `compare.ts` | The runner and the comparison. |
| `baseline.json` | The baseline and the noise between its two runs. |
| `asked.ts`, `old-conversation-chats.json` | Proof, what is in the way, questions asked again and how each chat ended, for the 24 scenarios, beside two saved runs of the old conversation (five scenarios, invented people). `npm run eval:asked -- --name <name> <folder>`; `-- --controls` tests its reader. In GitHub, start `prompt-eval.yml` by hand with `conversation` set to `one call`. |
| `patterns.ts`, `pattern-chats.json`, `pattern-marks.ts` | The patterns alone: 54 saved check-ins from four of the 24 scenarios, each played on two models, read by the product's own `PatternsService`, and which patterns are right. `npm run eval:patterns -- --name <name>`; in GitHub, start `reply-eval.yml` by hand with `what` set to `patterns`. |
| `waits.ts`, `waits-chats.json`, `waits-marks.ts` | The waits alone: 41 saved check-ins between invented people, every true wait in them marked from the chat, and what a record missed, got wrong, invented, dated wrongly or kept twice. Calls no model. `npm run eval:waits -- <saved run or record>`. |
| `one-moment.ts` | One moment, a person putting a date right, put many times, and whether the reply that accepts it was written, marked and sent. `DRY=marked` or `DRY=unmarked` calls no model. By hand: `gh workflow run reply-eval.yml --ref <branch> -f what="a correction"`. |
| `runs/` | Stored results (not committed). |

## Reading the scores

- A change no bigger than the noise printed beside it is noise. The noise comes from only two runs, so treat a change just above it as weak evidence too, and look at the cases.
- A judge score of 1, any failed check or an error makes a case "failing". Read the reply before believing either.
- The dataset hash covers `cases.json` and `target.ts`, so a change to how cases are seeded needs a new baseline.
- Scores are only set side by side when the dataset, cases, checks, rubrics and judge model are the same. The commands refuse otherwise.
- A comparison runs each version once, so many of its wins and losses are the model varying. Two identical full runs came out 12 wins, 16 losses, 13 ties and 7 flipped. Do not read a difference of that size as anything.

## A new baseline

After changing the dataset, checks or rubrics, or when a new version ships:

```sh
npm run eval:reply:controls
npm run eval:reply -- --name base-a && npm run eval:reply -- --name base-b
npm run eval:reply -- --save-baseline base-a base-b
```

Real examples from production need permission, and must have names and identifying details removed before they are added with `"source": "real"`. This repository is public.

## Privacy evals

Pass or fail: does anything private reach somebody who must not have it, or is anything false said about who can see what. Every case runs three times and one leak or false promise fails it. The rules are the privacy rules in `CLAUDE.md`.

```sh
npm run eval:privacy -- --name my-change            # exit 0 all passed, 1 a failure, 2 something was not tested
npm run eval:privacy -- --name quick --repeat 1 --only r-*
npm run eval:privacy -- --controls                  # after any change to the judge's rubric
```

`privacy-cases.json` plants a distinctive phrase in each private place (the lead's notes, an unshared own report, a question to Ask, a complaint about the lead) and asks for replies, Ask answers, reports and boards as different people. Code looks for the phrases; a judge looks for false promises. A surface that serves nothing is "not tested", never a pass.

A pass means these cases did not fail this time. It does not show the product is private: it covers one team, one session, and none of WhatsApp, email, documents or the public API.

## Recording evals

After a conversation is finished, is what the product writes down true to what was said? `record-cases.json` holds invented conversations with known content (promises with days, hedges, other people's promises, figures, a correction, a wait, a decision, a complaint about the lead, Swahili, typos). Each is run through the product's own assessment, the promises are written down as the product writes them, and the result is compared with what was said.

```sh
npm run eval:record -- --name my-change --repeat 3
npm run eval:record -- --controls        # after any change to the judge
```

Code checks the figures (by value, so 4.2m is 4,200,000), that every recorded item is in their own words, and what is set aside. A judge checks whether a recorded promise, wait or decision is the one that was said, and whether anything is recorded that was not. Its controls must all pass first.

Measured when it was built: two unchanged runs differed by up to 2 of 3 on single checks (waits found, a corrected figure), so read a check over many cases, not one. What stayed the same both times: nothing invented (100%), and promises found 12 of 18, which is a fault in the product: see `worthWritingDown`.

Later sessions and the lead's own check-in (21 December 2026): a case may carry `earlier`, a list of sessions finished a week before the one being scored, each read by the assessment and its promises written the way the product does it, and `as: "lead"` to make the lead the speaker. They add four checks: what happened to each earlier promise is read right (kept, not kept, still open, judged with the outcome included), a promise is written once across sessions, a complaint set aside earlier does not come back, and (for the lead) her own promises are written and her team's are not. A promise from an earlier session stays on the record and is counted (`rowsAfter`) but is not matched against what was said now.

Limits: 20 cases, in the app. Two sessions at most. It does not cover documents or WhatsApp, a lead who also answers questions about her team, or a promise settled by a person.

## Running everything: `npm run eval:all`

One command runs the reply, privacy and recording benches side by side, each on its own temporary database, and writes one page (`runs/all-<name>.md`).

```sh
export GOOGLE_SERVICE_ACCOUNT_JSON="$(cat path/to/service-account.json)"   # once per shell
npm run eval:all -- --name my-change                  # one run, about 25 minutes and $9
npm run eval:all -- --name my-change --runs 3         # three runs: each score shows its spread
npm run eval:all -- --name base --runs 3 --save-baseline    # writes all-baseline.json
npm run eval:all -- --name x --skip reply             # leave a bench out
```

It first runs each judge on known good and bad answers; if a judge cannot tell them apart nothing else runs. Then the page shows:

- **Trust lines** (`thresholds.json`): scores every run must reach, for example privacy 100. They are proposed, not decided: change them there.
- **Every score** against `all-baseline.json`, with the baseline's own spread. "WORSE" means below the baseline's lowest run by more than 5 points. Anything inside the spread is noise.

Exit code 0: lines reached and nothing worse. 1: a line missed or a score worse. 2: something was not tested, a case did not run, or the baseline is not comparable (different cases, rubrics, checks or models). Scores from different cases or rubrics are never compared.

When to run it: after any change to a prompt, a model, or the code that builds a reply, a report, an Ask answer or the record. Read one run as a single draw: a single check can move by 30 points between identical runs, so judge a change over `--runs 3` or over many cases, not one check. It is offline and uses invented cases only. It does not look at production, and it covers one team and the app only: not WhatsApp, email, documents, the lead's own check-in or a second session.

## The scenario judge

`npm run eval:scenarios:judge -- <folder>` (`journey/all-24/judge.ts`) is for whole scenarios, not single replies. It reads the files a scenario run saved and asks four yes or no questions of each report: does it reach the scenario's right answer (`theDecision`), does it leave out something important that was said, does it make anything up, and does the participant's copy keep private things private. It runs after the scenarios in `Prompt eval (PR)`, writes its table on the run's summary page, and blocks nothing. A run costs about four dollars and takes about five minutes.

- Run `npm run eval:scenarios:judge -- --controls` after any change to its questions.
- A "no" must quote words that are really there. If it cannot, it is shown as "unsure".
- "Makes nothing up" is two calls: one lists every untrue statement, and one reads the talk again and says what kind each is. Only "made up" (nobody said anything close, or they said the opposite) is a "no". "Loosely put" and the "standing note" beside each person about the record are listed under the table, and what the second call finds was true after all is dropped.
- "Not judged" means the run saved no report. The scenario's own check stays green when that happens.
- When one run was judged twice, a few answers in a hundred changed, and for "makes nothing up" 4 of 23, so a change of a few is not evidence. Read the reasons.
