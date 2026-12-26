# Switching the model

How to move Groundwork from one Gemini model to another. Written on 1 December 2026, for the Halden round 3 fix plan (group 2, R96). Moving to gemini-4-neon took four separate fixes because its settings lived in six places. They now live in one.

## Where the settings live

Everything that depends on the model is in its profile, in `api/src/modules/conversation/the-model-profile.ts`:

- the region it answers in;
- how it takes thinking, as a number of tokens or as a level;
- how much it thinks on a turn a person is waiting on;
- the room to answer for each kind of call: a turn, a small read, a report, and a whole year;
- how long each kind of call is waited for: a turn, a small read, Ask's answer, a background read, and a workbook;
- whether it can cache the fixed instructions;
- which model a person talks to when this one runs the reports.

`GEMINI_MODEL` names the profile, and nothing else needs setting. `GEMINI_LOCATION`, `GEMINI_CONVERSATION_MODEL` and `GEMINI_MAX_TOKENS` are no longer read. A model with no profile does not start, and neither does a model that is not in `MODELS_WE_HAVE_TERMS_FOR` (`a-preview-model-has-no-data-terms.ts`).

## The steps

1. **Read the terms.** Check on Vertex that the model is GA (launch stage GA) for our project. A preview model sits outside the data processing terms. Add it to `MODELS_WE_HAVE_TERMS_FOR` only after that.
2. **Probe it.** On our project, ask it one short question, then one report-sized read with a tool call. Note four things:
   - the region it answers in;
   - whether it takes a thinking budget or a level;
   - whether a context cache can be made for it;
   - how long the report-sized read took.
3. **Write its profile.** Copy the nearest profile and change what the probe showed. Set each wait at about twice the slowest time you measured for that kind of call. Name the model a person talks to.
4. **Run the short test set.** Run these specs with `--maxWorkers=1`:
   - `the-model-profile.spec.ts`
   - `a-thinking-budget-as-each-model-takes-it.spec.ts`
   - `a-preview-model-has-no-data-terms.spec.ts`
   - `a-reply-that-fails-keeps-the-words.spec.ts`
   - `ask-answers-from-the-record-on-every-channel.spec.ts`

   Then run a short real run: Halden weeks 1 to 3, setup by WhatsApp. Read `server.log`. There should be no "timed out after", no "MAX_TOKENS", and no "could not be cached" for a model whose profile says it caches. Check that every report was built.
5. **Write the release note for Abubakar.** It says:
   - the model's name;
   - that `GEMINI_MODEL` is the one setting to change on the server;
   - that `GEMINI_LOCATION`, `GEMINI_CONVERSATION_MODEL` and `GEMINI_MAX_TOKENS` can be removed;
   - what the short run showed.

## The release note for this change (group 2)

- The server reads only `GEMINI_MODEL` (and `GEMINI_PROJECT_ID`). The region, the model a person talks to and the output room now come from the model's profile. With `GEMINI_MODEL=gemini-2.5-pro`, nothing changes from today: the region is us-central1, a person talks to gemini-2.5-flash, and the waits and room are the same as before. With `GEMINI_MODEL=gemini-4-neon`, the region is global, and a person talks to gemini-4-neon.
- When a reply fails, the person's words are now kept on the record. Before, they were deleted with the failed reply.
- There is no migration and nothing to switch on.
