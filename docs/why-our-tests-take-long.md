# What "running the tests" means, and why it takes long

Written for Abubakar, 5 December 2026.

## Short answer

Two different things get called "the tests". The first is ordinary unit tests, which take minutes to an hour. The second is the judged run, a simulated quarter of a real organisation using Groundwork. That is the slow one: one round takes about a day.

## 1. Unit tests (minutes to an hour)

- The API has about 2,700 spec files (`npx jest --ci`), plus the client suite (`npx vitest run`).
- They run on Hafsah's laptop, because GitHub Actions stopped running them on 19 November when the free minutes ran out.
- They run with **one worker**, at low priority, through `~/Desktop/quarter-test/cool.sh`. That script waits until the machine is cool before it starts anything heavy. The laptop overheated twice when the tests ran in parallel, so this is deliberate. It makes the full suite several times slower than it would be on a normal CI machine.
- During day-to-day work I only run the specs a change touches, plus `tsc`. The full suite runs before a push or a pull request.

## 2. The judged run (about a day per round)

This is what the release bar ("better than what's live") is measured with. One round does this:

| Step | What happens | Why it's slow |
| --- | --- | --- |
| Fresh start | New database, migrations, the API and client started, the test clock set to the start of the quarter | A few minutes, every round |
| Sign-up | The lead signs up on the web in a visible Chrome window, like a real person | Real browser, real pages |
| Replay | About 100 real messages from a 13-week quarter (check-in answers, updates, corrections, closes, requests) go in through the local WhatsApp recorder and mail catcher. The clock moves forward between messages, so reminders, reports and boards run when they would in real life | **Every message makes several real Gemini calls** (the reply, the assessment, the board, the report). The messages must go in order, because each one depends on what came before. Run 5's replay alone took **about 16.5 hours** (28 November 16:22 to 29 November 08:51) |
| Screenshots | One screenshot per message, for every reader (lead, participant, admin), at web and phone width | Run 5 produced about 700 screenshots |
| Checks | Traces of whether the model read each message, the facts check, every file Groundwork sent collected | Reads the whole round |
| Scoring | Three independent judges read what each person actually saw and score 17 areas against the answer key. Any automatic fail (made-up facts, a privacy breach, a lost message, claiming something was done when it wasn't) zeroes the area | Slow on purpose. Every real bug so far was found by reading the output, not the code |

After scoring comes the fix plan, the fixes and another round. Getting to the target (8.5 out of 10, nobody below 7.5) takes several rounds.

## Why we don't just make it faster by cutting steps

- **Real model calls.** The product is model-led. Faked responses would test nothing that matters: fabrication, missed risks and wording are all things the model does.
- **Strict order.** Message 40 depends on messages 1 to 39, so a run can't be split into parallel pieces.
- **One laptop, throttled.** One heavy thing at a time, on the efficiency cores, so the machine doesn't overheat.
- **Release bar.** A batch has to be compared with live on the same full test, so the baseline and the candidate both need a full run.

## What we already do to cut the time

- **Short replays.** `run-round.sh N --until <date>` replays only weeks 1 to 2 (about half the time) to prove a fix. The full quarter only confirms a release.
- **Snapshots.** `--from-snapshot` restores the database straight after sign-up, so a rerun skips the fresh start and the sign-up.
- **Resumable steps.** A round picks up from the step that failed instead of starting again.
- **Targeted unit tests** during work, with the full suite once before a pull request.

## What would make it faster (needs a decision or money)

1. **A proper CI machine,** or paid GitHub Actions minutes, for the unit suite. It could run in parallel without the cooling waits, so minutes instead of an hour.
2. **A cloud machine for judged runs.** The laptop throttle goes away, and several organisations can run side by side, each in its own database.
3. **Screenshots at checkpoints only,** for example once a week of test time instead of every message, with full screenshots kept for the release confirmation run.
4. **Recorded model responses for pure regression checks,** used only for code changes that don't touch prompts or the engine. Any change to the conversation still gets a real run.
