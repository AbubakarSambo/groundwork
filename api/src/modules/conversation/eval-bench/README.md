# Check-in reply bench

Runs the next reply in a check-in, with the real model, over fixed cases, and scores it, so two versions can be compared before shipping. It is not part of `npm test`, because it costs money.

It needs a Postgres on this computer (it makes its own database and drops it), the Gemini service account (`api/credentials/service-account.json` or `GOOGLE_SERVICE_ACCOUNT_JSON`), `psql` and `python3`. No other credential.

All commands run from `api/`.

```sh
npm run eval:reply -- --name my-change                        # full run, compared with baseline.json
npm run eval:reply -- --name quick --only k-*,m-grace-vague   # a subset: ids, id*, persona, scenario, matrix or known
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
| `target.ts` | Seeds a case and calls `ConversationService.sendMessageStream`, the chat screen's path. |
| `checks.ts` | Exact code checks. Length limits and label and jargon patterns are read from the product. |
| `judge.ts` | Four single-quality judges (1 to 3, with a reason) and the pairwise judge, on `gemini-2.5-pro`. |
| `controls.json`, `judge-controls.ts` | Replies known to be good or bad, which the judges must tell apart. |
| `run.ts`, `compare.ts` | The runner and the comparison. |
| `baseline.json` | The baseline and the noise between its two runs. |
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
