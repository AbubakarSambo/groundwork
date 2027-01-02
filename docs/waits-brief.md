# Waits only: the brief

For whoever builds step 2. You need no history beyond this page. Written 1 January 2027 by the session that owned the conversation code. Line numbers are at commit `80e745fc0`, and paths are under `api/src/modules`.

## What a wait is

Somebody needs something that another person has been asked for, has promised, or owes them. "I asked the vendor to connect the printer in week two and have not heard back" is a wait. It holds who waits, on whom, for what, since when, due when, what they tried, and whether it is over. It is a row in `GroundDependency`. It comes only from the words of the person who waits.

## Who reads it

Every reader should get waits from the account (`account/the-account.ts`), cut for them by `account/the-account-for-this-reader.ts` and said by `theFactSaid` (`account/the-facts-said.ts`). About 25 files still read the table themselves. The list, with counts that may only shrink, is in `account/nothing-outside-the-account-reads-waits-….spec.ts`.

| Where | Lead | Person in the check-in | Admin outside it |
| --- | --- | --- | --- |
| Board (`board/board.service.ts`) | Every wait | The waits they are in | Who answered, never words |
| Today (`grounds/what-needs-you.service.ts`, `conversation/the-one-thing-today.ts`) | Told by their board | Waits on them | Nothing |
| Report (`reports/the-waits-in-what-the-record-shows.ts`) | Every wait, as it stands now | Their own report only | Nothing |
| Ask (`assistant/assistant.service.ts`) | Every wait | Who waits on whom, where people see each other | Nothing |
| Messages (`engagement/the-leads-daily-nudge.ts`, `the-participants-week.ts`, `the-report-follow-up.ts`) | The team's waits | Their own, and those on them. The asker is "somebody" where people do not see each other | Nothing |

The next check-in also reads them, as w1, w2 and so on (`conversation/the-board-the-read-is-given.ts`), and so does a webhook for customers (`webhooks/webhooks.cron.ts`).

## Who writes it today

| Where | What it does | After |
| --- | --- | --- |
| `conversation/the-assessment.ts:354`, `:42`, `:480` | The read of the chat, which finds the waits | **Stays, the one reading** |
| `conversation/conversation.service.ts:12236` `extractDependencies` | Creates (`:12412`), updates (`:12379`), and deletes what a newer reading dropped (`:12267`) | **Becomes the one writer** |
| `conversation/a-wait-is-over-from-what-it-means.ts:290` | A second model read, of all open waits in the organisation. Ends (`:276`), moves the due day (`:390`), rewords (`:393`). Run after each check-in, each correction in Ask, each carried message, and by the risk writer | Shrinks to the small read below, and writes nothing itself |
| same file `:420` | A third model read, which changes the day it began after a correction (`:441`) | Goes |
| `board/board.listener.ts:518` | The item's reading ends waits on that item | Goes. An item that is done already ends its waits (`account/a-wait-is-open.ts`) |
| `conversation/a-wait-is-about-its-item.ts:48` | Links a wait to an item by the moment of the message | Goes. The reading should say which item |
| `conversation/a-wait-for-a-check-in-is-not-a-wait.ts:74` | Deletes waits for somebody's check-in, by a word list | Goes. One sentence in the reading |
| `board/board.service.ts:5258` | The lead answers yes or no to a wait on them | Stays, through the writer |
| `people/departure.service.ts:78` | Somebody leaves, and their waits close | Stays, through the writer |
| `webhooks/webhooks.cron.ts:79` | Stamps that a long wait was sent to the customer's system | Stays. It changes nothing about the wait |

**Keep a small read across check-ins.** Another person's words, in another check-in, can end a wait, and the one reading is given only what its speaker may read. So a small read across check-ins stays, and hands its answer to the one writer. Nobody is given anything they are not given today, so no privacy rule changes.

## Rules that must hold

1. **A day carries the words it came from.** `dueSaid` is copied from the chat, and code works out the day. Keep the same for the day it began. With no words there is no day.
2. **A person's own words.** A row comes only from the lines of the person who waits, never from a colleague's wording of the same thing.
3. **Outsiders keep their name.** A wait is on a person here only when `whoThisNameIs` says so. Otherwise the name stays as said.
4. **Not asked for yet is not a wait.** Nor is a wish, a rule that slows them down, or a promise of their own.
5. **Privacy** is the one cut above. Do not add a second. What a colleague is said to owe is the speaker's account until the colleague or the record confirms it (`grounds/a-wait-is-the-speakers-account.ts`).
6. **Corrections stay fixed.** A later reading never brings back what somebody corrected. I found nothing that guarantees this for waits today: a wait read again is set open again (`conversation.service.ts:12379`).

## Tried before, and why it failed

- **Word rules for "is it over" and "is it the same wait".** Each new way of saying it needed a new rule.
- **Ending a wait from a deal's stage.** "Quoted" ended a wait for a price approval that was still open.
- **Letting the reading of the chat end waits.** A promise to send a file was read as the file sent.
- **A separate read for "the same wait".** Folded into the one reading, which can name a wait already on record. It cannot say that two in the same list are one, and nothing in the writer stops the second. The comment there says something does.
- **Making items from the same reading.** It gave due days nobody had said. This is why rule 1 exists.
- **Matching names by letters.** "The InfoSec contractor" became a person whose label was A.

## Edge cases that live only in comments

- Two people wait for the same thing: two rows, each in their own words.
- "Ada, could you ask the photographer to reshoot?" is a wait on Ada, not on the photographer.
- "There is no controller to buy, I need a pressure switch" rewords the wait. It does not end it.
- "It was Tuesday, not Monday" moves the day it began.
- "They sign on Wednesday now" moves the due day, counted from the day that was said.
- Told on Monday "I asked last Wednesday and they said by Thursday": Thursday is counted from Wednesday.
- "Since 17 December", said on 1 January, is last month.
- What a person said before raising the wait, in the same chat, never ends it.
- A yes ends a wait for an answer. It does not end a wait for a thing to be sent.
- Part of it came: still open.
- A wait raised on Monday and repeated on Friday in one chat began on Monday.
- "Waiting on myself" is their own work, not a wait.
- "The supplier will not send the gloves until we pay the old bill" is the supplier waiting on us. It was written as Daniel waiting on the supplier for payment, the wrong way round (trial of 1 January 2027).
- "The certificate ran out, so a new inspection has to be booked. I do not know who is booking it" is a wait on nobody yet. It was written as waiting on the fire office, which nobody said (the same trial).
- Asking Groundwork to read a file is not a wait on anybody.
- A wait an earlier reading found and the newest does not is removed, unless it had already ended.

## What done means

- One writer. The rows marked "Goes" are deleted, with their prompts and tests replaced by tests of the same behaviour.
- The outside readers' list is shorter, never longer.
- All privacy tests pass untouched.
- A wait somebody corrected stays corrected when the chat is read again, and a test proves it (rule 6).
- The five due days people gave are scored: the record holds `due`, and the script's last line says 0 due days were not checked. A due day nobody said counts as a wrong day.
- The marks are beaten. `npm run eval:waits -- <record>` compares a record with 41 marked check-ins (`conversation/eval-bench/waits-marks.ts`).

| 41 check-ins, 26 true waits | Today | To reach |
| --- | --- | --- |
| Kept right | 19 | 24 or more |
| Missed | 4 | 2 or fewer |
| Wrong person, or over when it is not | 2 | 0 |
| Invented | 4 | 1 or fewer |
| Wrong day | 2 | 0 |
| Kept twice | 6 | 0 |

**How to compare.** Run the new writer three times on the 41 chats, and today's path three times on the same chats, with the same model, both read from the kept rows and not from the lead's board. Every one of the new writer's three runs has to reach the last column. The "Today" column is only a first idea, for these reasons. One reader made the marks. "Today" is what the lead's board showed in one saved run, so a wait held back from the lead counts as missed. Those runs are from before rule 4 was added to the reading, which should remove one of the four invented waits. They hold no due days, so the five due days people gave are unchecked: **your record must include them.** I did not trace why the two open waits were ended or what wrote each double.

**Chats you will not see.** You can read these 41, so reaching the numbers on them is not enough. Model B marks waits in some of the 54 varied chats (`journey/many-chats`), keeps those marks back, and scores you on them. Do not ask for them or look for them.

**When to stop.** If the new writer misses more than today's path, or invents a person or a day that today's path does not, it is dropped and not patched. Nothing starts until the new conversation has passed.

To try a new writer, run it on `waits-chats.json`, write a plain record as the top of `waits.ts` describes, and compare. The marks fit those chats only, so a fresh scenario run cannot be scored with them.
