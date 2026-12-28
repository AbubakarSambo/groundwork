import { apiClient } from './client';
import type { TheLeadsReveal, ThePeopleStepRules } from './anchorShapes';

const API_BASE = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api/v1` : '/api/v1'

export interface ChatTurn { role: 'user' | 'assistant'; content: string }

export type EntryMessage = ChatTurn
export type EntryMode = 'something_new' | 'look_back' | 'look_forward' | 'both'

export interface ParticipantSession {
  inviteToken: string
  groundLabel: string
  initiatorName: string
  messages: EntryMessage[]
  completed: boolean
}

export interface EntryReport {
  whatGroundworkSaw: string
  yourRole?: string | null
  alignmentStatus: 'Unresolved' | 'Mixed' | 'Emerging' | 'Clear' | 'Aligned'
  alignmentBasis: string
  areasRequiringAlignment: { title: string; observation: string; whyItMatters: string; recommendedMove: string }[]
  alignmentReached: { title: string; note: string }[]
  honestClose: { aligned: string; open: string; revisit: string; risk: string }
  mentionedPeople: { name: string; context: string }[]
  /** W3. Named, described, and not invitable. See a-client-is-not-a-colleague.ts. */
  alsoCameUp?: { name: string; context: string }[]
  alsoCameUpNote?: string | null
  suggestedParties: { role: string; reason: string }[]
  /**
   * PIECE 8/9: THE LEAD'S REVEAL, "Help my team understand" (plan section 5, row 3;
   * docs/answers-from-engine.md, "Request 149 (1 of 6)", `TheLeadsReveal`). Served now, only on an
   * anchor draft's own report (`scenario === 'HELP_TEAM_UNDERSTAND'`) and only while
   * `release.anchorScenario` is on - the key is absent otherwise, never `undefined` with the switch
   * on. Present only for the lead: there is no other reader of a setup report, since it is read
   * before anybody else has joined. `carrying`, `whatTheTeamNeedsToUnderstand` and `seeingToday`
   * still read their "not written down yet" sentence until the seven fields are pulled from the
   * lead's words (a model step, request 149 missing (2)).
   */
  leadsReveal?: TheLeadsReveal | null
}

// ── Entry session storage ─────────────────────────────────────────────────────

const ENTRY_KEY = 'gw-entry-session'

type EntrySession = {
  mode: EntryMode
  messages: EntryMessage[]
  completed?: boolean
  firstMessage?: string
  inviteToken?: string
  inviteNote?: string
  participantEmail?: string
}

export const entryStorage = {
  save: (data: EntrySession) => {
    try { localStorage.setItem(ENTRY_KEY, JSON.stringify(data)) } catch {}
  },
  load: (): EntrySession | null => {
    try { const r = localStorage.getItem(ENTRY_KEY); return r ? JSON.parse(r) : null } catch { return null }
  },
  clear: () => localStorage.removeItem(ENTRY_KEY),
}

// ── Participant session storage ────────────────────────────────────────────────

const PARTICIPANT_KEY = 'gw-participant-session'

export const participantStorage = {
  save: (data: ParticipantSession) => {
    try { localStorage.setItem(PARTICIPANT_KEY, JSON.stringify(data)) } catch {}
  },
  load: (): ParticipantSession | null => {
    try { const r = localStorage.getItem(PARTICIPANT_KEY); return r ? JSON.parse(r) : null } catch { return null }
  },
  clear: () => localStorage.removeItem(PARTICIPANT_KEY),
}

// ── Streaming ─────────────────────────────────────────────────────────────────

/**
 * THE SAME SSE SHAPE THE CHECK-IN PAGE READS. `data:` blocks carry `{type:'delta',text}` while the
 * model is talking, then one `{type:'done', ...}` with exactly what the plain route would have
 * returned, then `[DONE]`. Setup is public, so no token travels.
 */
async function readEntryStream<T>(
  path: string,
  body: unknown,
  onDelta: (text: string) => void,
  /* Called on every line the server sends, its "still working" line included (R6-1), so a screen waits while the server is on it. */
  onAlive?: () => void,
  /* Setup's reply as soon as it is written, before the reading of the conversation that `done` carries (20-day run, D-076). */
  onReply?: (r: { reply: string; ready: boolean }) => void,
): Promise<T> {
  /*
   * THE TOKEN, WHEN THERE IS ONE, AND THESE ROUTES STAY OPEN WITHOUT IT.
   *
   * These are the only calls in the client that use `fetch` rather than `apiClient`, because they
   * read a stream - so they also missed the interceptor that attaches the session. That was
   * invisible until setup started reading who is signed in: the API asked for a user, the browser
   * never sent one, and a lead with four check-ins already running still met a stranger's setup.
   * The routes are @Public: no token is a fine answer, and the header is simply left off.
   */
  const token = (() => { try { return localStorage.getItem('token') } catch { return null } })()
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
  if (!res.ok || !res.body) throw new Error(`stream failed: ${res.status}`)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let done: T | null = null
  let failure: string | null = null
  for (;;) {
    const { done: ended, value } = await reader.read()
    if (ended) break
    buffer += decoder.decode(value, { stream: true })
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() ?? ''
    for (const block of blocks) {
      const line = block.split('\n').find(l => l.startsWith('data: '))
      if (!line) continue
      const data = line.slice(6)
      if (data === '[DONE]') continue
      try {
        const evt = JSON.parse(data)
        onAlive?.()
        if (evt.type === 'delta') onDelta(evt.text)
        else if (evt.type === 'reply') onReply?.({ reply: evt.reply, ready: !!evt.ready })
        else if (evt.type === 'done') done = evt as T
        else if (evt.type === 'error') failure = evt.message
      } catch { /* ignore malformed keepalive lines */ }
    }
  }
  if (done) return done
  /*
   * B-220: THE SERVER'S OWN SENTENCE, KEPT, NOT THROWN AWAY. `failure` is only ever set from a
   * `{type: 'error', message}` block the server itself sent - a real, already-written sentence
   * ("The reply could not be finished. Send that again."), not a technical detail. Marked
   * `isServerMessage` so a caller can tell this apart from an ordinary thrown Error (a dropped
   * connection, a non-200 status) whose `.message` is not fit to show on screen as it is.
   */
  throw Object.assign(new Error(failure ?? 'stream ended without a reply'), { isServerMessage: !!failure })
}

export interface OnboardResult {
    reply: string;
    extracted: {
      mode?: string; initial?: string; whoInvolved?: string; decision?: string;
      /**
       * WHAT THEY ALREADY SAID ABOUT THEIR OWN ROLE. The model asks this FIRST, before anything about
       * the situation, and extracts it into a typed field. It was returned by the endpoint and absent
       * from this type, so the client could not see it and asked the same question a second time with
       * buttons - which reads, correctly, as not having been heard.
       */
      yourRole?: 'a_party' | 'setting_up_for_others';
      /**
       * ONE ENTRY PER INDIVIDUAL. `whoInvolved` is a free string and any string satisfies it, so
       * "My team" passed as an answer to who is involved and the per-person questions had no roster.
       * This is the countable version, and it is what decides whether the lead is warned.
       */
      peopleNamed?: string[];
      goals?: string[]; brief?: string;
      /** The name the lead gave in so many words ("Call it ..."). Absent when they did not. */
      name?: string;
      /** Twice or more a week: the weekdays she named ("Monday and Thursday"), 0 = Sunday. Absent when she named none. */
      cadenceDays?: number[];
      /** The days it runs on, 0 = Sunday, as the save will keep them: the days she said, else Monday to Friday. Absent until how often is known. */
      workingDays?: number[];
      /** An address the lead typed beside a name, kept with that name. */
      peopleEmails?: Record<string, string>;
      // What they actually said about rhythm and length. Absent when they did
      // not say - never guessed. GW-017.
      cadence?: 'DAILY' | 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'ONE_TIME';
      timelineDays?: number;
      /** The day the whole period ends, YYYY-MM-DD, when they named when it ends ("by March"). */
      endsOn?: string;
      /** True when they said it runs until they end it themselves ("when I end it"). The engine then sends no length. */
      runsUntilEnded?: boolean;
      /**
       * THE ANCHOR'S SEVEN ITEMS (fault 2; docs/answers-from-engine.md, "Request 144 (2) and (3)").
       * Not served yet - every key is optional and absent today. Mirrors
       * `FillsInAsYouTalk.tsx`'s `AnchorItemKey`, field for field, so the side panel can draw
       * whichever of the seven the engine has heard so far, the moment it starts sending them.
       */
      responsibleFor?: string;
      tryingToMove?: string;
      howItContributes?: string;
      seeingToday?: string;
      whyItBothersYou?: string;
      whatTheyDontUnderstand?: string;
      whatTheyWouldDoDifferently?: string;
      /** What the lead said the check-in is about, as its key facts: said back on the panel and kept at the save (D-073). */
      keyFacts?: { label: string; fact: string }[];
      /** The questions the check-in will ask, word for word (row 02.05). */
      questions?: { who: string; question: string }[];
      /** The time of day it asks, HH:MM, when they named one; none is 8 in the morning. */
      opensAt?: string;
      /** Who runs it, when the lead said somebody else does (D-190). */
      leadName?: string;
      /** The one weekday it happens on (D-223). */
      anchorDay?: number;
    };
    ready: boolean;
    /**
     * Party path only. Setup can finish without a roster - blocking would just produce another
     * invented answer - but they are told, and they add the people afterwards.
     */
    needsPeople: boolean;
    /** The kind of check-in the server read from their first message, when nothing was picked: the one reading of it. */
    scenario?: string;
}

// ── Entry API ─────────────────────────────────────────────────────────────────

export const entryApi = {
  /** A team typed one per line, read by the server's one reader (POST /entry/people-on-lines). Nothing is stored. */
  peopleOnLines: (pasted: string): Promise<{ name: string | null; email: string | null; phone: string | null }[]> =>
    apiClient.post('/entry/people-on-lines', { pasted }).then((r) => (r.data?.data ?? r.data)?.people ?? []),
  /**
   * `POST /entry/opener`: `reply` is the opening words, as before. `source` and `thePeopleStep`
   * ride on the same call for a scenario that has its own (today the anchor's, with its switch on)
   * and are absent for every other - request 196, docs/answers-from-engine.md, "8 October (later):
   * the anchor through the ordinary routes, route by route". `source` is not read by any caller yet
   * (nothing used it off `/entry/anchor-start` either); `thePeopleStep` is, by `EntryChatPage.tsx`.
   */
  /** How long a team member's check-in takes, from the server's one owner (lib/how-long-setup-takes.ts reads it). */
  aCheckInTakes: () =>
    apiClient.get<{ takes: string }>('/entry/a-check-in-takes').then(r => r.data.takes),

  opener: (scenario?: string, source?: string) =>
    apiClient.post<{ reply: string; source?: string; thePeopleStep?: ThePeopleStepRules }>('/entry/opener', { scenario, source }).then(r => r.data),

  // Supports two call forms:
  //   new: entryApi.chat(mode, messages)       → posts { mode, messages }
  //   old: entryApi.chat(messages, scenario?)  → posts { messages, scenario, groundLabel }
  chat: (
    modeOrMessages: EntryMode | ChatTurn[],
    messagesOrScenario?: ChatTurn[] | string,
    groundLabel?: string,
    /* Who setup already named. Without these the check-in asks who is involved after being told. */
    peopleNamed?: string[],
  ): Promise<{ reply: string; sessionComplete?: boolean }> =>
    typeof modeOrMessages === 'string'
      ? apiClient.post<{ reply: string; sessionComplete: boolean }>(
          '/entry/chat',
          { mode: modeOrMessages, messages: messagesOrScenario },
        ).then(r => r.data)
      : apiClient.post<{ reply: string }>(
          '/entry/chat',
          { messages: modeOrMessages, scenario: messagesOrScenario as string | undefined, groundLabel, peopleNamed },
        ).then(r => r.data),

  onboard: (messages: ChatTurn[], scenario?: string, moment?: string): Promise<OnboardResult> =>
    /* The situation travels with the messages. Without it the endpoint served one prompt to all
       twenty-two cards, so every situation opened with the same question about the situation - which
       is the one question the person answered by clicking. */
    apiClient.post('/entry/onboard', { messages, scenario, moment }).then(r => r.data),

  /** onboard, streamed: deltas arrive as the model speaks, the resolved value is what onboard returns. */
  onboardStream: (
    messages: ChatTurn[],
    scenario: string | undefined,
    moment: string | undefined,
    onDelta: (text: string) => void,
    /* What the last turn already worked out, handed back so setup does not re-read the whole
       situation off the transcript every time somebody speaks. See
       what-setup-already-knows-travels-with-it on the API side. */
    soFar?: Record<string, unknown>,
    /* Every line the server sends, so the screen's wait starts again while the server says it is still working (R6-1). */
    onAlive?: () => void,
    /* The reply as soon as it is written: the box opens with it, and the reading follows (D-076). */
    onReply?: (r: { reply: string; ready: boolean }) => void,
  ): Promise<OnboardResult> =>
    readEntryStream('/entry/onboard/stream', { messages, scenario, moment, soFar }, onDelta, onAlive, onReply),

  /** chat (old form), streamed. */
  chatStream: (
    messages: ChatTurn[],
    scenario: string | undefined,
    groundLabel: string | undefined,
    onDelta: (text: string) => void,
    /* Who setup already named. This is the live path the check-in actually uses, so without it here
       the block that stops "who else is involved" never reaches the conversation people have. */
    peopleNamed?: string[],
    /* And what they typed in setup. Without it their own place names and deadlines read as invented
       the moment the check-in starts, and the sentences carrying them are deleted. */
    alreadySaid?: string[],
  ): Promise<{ reply: string; sessionComplete?: boolean }> =>
    /* No joinToken: the branch it reached served the organiser's brief to whoever supplied one (fix plan D10). */
    readEntryStream('/entry/chat/stream', { messages, scenario, groundLabel, peopleNamed, alreadySaid }, onDelta),

  classifyIntent: (description: string, mode?: string) =>
    /* Null below the confidence bar: the flow keeps the card the person chose rather than a guess. */
    apiClient.post<{ scenario: string | null; confidence: 'high' | 'low' }>('/entry/classify-intent', { description, mode }).then(r => r.data),

  faq: (question: string) =>
    apiClient.post<{ reply: string }>('/entry/faq', { question }).then(r => r.data),

  /*
   * WHO WAS NAMED IN SETUP GOES TO THE REPORT TOO, and did not.
   *
   * The chat has been given `peopleNamed` for a while, so the conversation knows who setup named.
   * The report was never given them, and it reads only the check-in's own turns. So a lead who
   * listed her team in setup got a report saying "team members not named here", and a whole
   * "what's still open" item telling her to go and name them.
   */
  report: (
    messages: ChatTurn[],
    scenario?: string,
    groundLabel?: string,
    peopleNamed?: string[],
    /*
     * THE ANCHOR'S SEVEN ITEMS, SO THE LEAD'S REVEAL SAYS WHAT SHE SAID (request 166). Sent only for
     * an anchor draft's own report - every other situation's report has nothing to send here, and the
     * server reads nothing from an absent field.
     */
    anchorItems?: Record<string, unknown>,
    /* What she said in setup, in her own words, so her report knows her own role and each person's part (15 October). */
    leadsOwnWords?: string[],
  ) =>
    apiClient.post<{ report: EntryReport | null }>('/entry/report', { messages, scenario, groundLabel, peopleNamed, anchorItems, ...(leadsOwnWords?.length ? { leadsOwnWords } : {}) }).then(r => r.data),

  commit: (payload: {
    groundLabel: string
    setupKey?: string
    orgName?: string
    scenario?: string
    kindOfWork?: string
    /* The four-field card sends these directly rather than through an interview - see
       ask-your-team-one-thing. Every other caller still lets the conversation settle them. */
    cadence?: 'DAILY' | 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'ONE_TIME' | 'SEQUENTIAL'
    checkInBy?: string
    /** The last day, YYYY-MM-DD. Left out when it runs until the lead ends it. */
    lastCheckInBy?: string
    /** "When I end it": no planned length and no planned last session. */
    runsUntilEnded?: boolean
    /** "Check in on your own first, invite later": the invitations are kept ready until the lead presses "Send N invitations" on Today. */
    inviteLater?: boolean
    /** Which days people work, 0 = Sunday. Left out when nobody said. */
    workingDays?: number[]
    inviteNote?: string
    cadenceChosen?: boolean
    /** RESTORED (nothing-removed-screens.md item 2): the day check-ins land on - a weekday (0 =
        Sunday) for WEEKLY/FORTNIGHTLY, a day of the month for MONTHLY. Omit to leave it unset. */
    cadenceAnchorDay?: number
    /** Twice or more a week: the weekdays it meets on, as setup's reading heard them. */
    cadenceDays?: number[]
    history: ChatTurn[]
    report?: EntryReport | null
    /** A colleague picked from the list is sent by `colleagueId`, never by address (U.4). */
    contributors: {
      email?: string
      colleagueId?: string
      context?: string
      inviteToken?: string
      note?: string
      /** "Name + email" (anchor section 13): what the lead calls this person, asked beside their email. Anchor draft only. */
      displayName?: string
      /** The phone number given beside them in the setup; the server keeps it once they are on the check-in. */
      phone?: string
    }[]
    // Coordinator/lead path: the committer sets the ground up for someone else
    // to run. The lead is invited to confirm and becomes the initiator; the
    // onboarding context travels as `brief` (the coordinator has no transcript).
    lead?: { email: string; name?: string; contextNote?: string }
    /** True when they said the other people check in and they read what comes back. Without it
     *  somebody who has just said they are not a party is still given a session to answer. */
    managingOnly?: boolean
    brief?: string
    /** What the lead said the check-in is about, as the panel said it back: kept as its key facts (D-073). */
    keyFacts?: { label: string; fact: string }[]
    /** The questions the check-in will ask, as setup said them back and the lead kept them (row 02.05). */
    questions?: { who: string; question: string }[]
    /** The time of day it asks, HH:MM, as the setup reading heard it. */
    opensAt?: string
  }, opts?: { ifThereIsOne?: boolean }) =>
    apiClient.post<{
      groundId: string
      /* Only with `ifThereIsOne`: nothing was saved anywhere, so nothing was made (and `groundId` is absent). */
      nothing?: boolean
      joinToken?: string | null
      // who the commit successfully invited - drives the positive "Invited"
      // confirmation on the completion screen
      /* `waiting` is true where the invitation has NOT gone: the check-in starts in the future and
         the row is written uninvited, for the cron to send on the day. The screen has to say so, or
         "all participants i added didnt get an email" is what it produces. */
      contributors?: { email: string; waiting?: boolean; waitingBecause?: 'starts_later' | 'no_seat' | 'mail_failed' | 'waiting_for_approval' | 'ready_to_send' | 'address_not_confirmed'; saying?: string }[]
      failedInvites?: string[]
      /* Why each one failed, in the API's own words. See entry.service.ts. */
      whyInvitesFailed?: { email: string; because: string }[]
      /* A number given in the setup that did not keep, with why; the person is on the check-in either way. */
      numbersNotKept?: { email: string; because: string }[]
      /* An admin of a new organisation, once: which suites are off and the offer to switch them on, answered in Ask (the-suites-offered-at-the-start.ts). */
      suitesOffer?: string
    }>(opts?.ifThereIsOne ? '/entry/commit?ifThereIsOne=1' : '/entry/commit', payload).then(r => r.data),

  // Pre-auth update of the server-side draft, authorized by the draftToken
  // issued at entry-save. Best-effort: callers swallow failures (localStorage
  // still mirrors the same data for the same-browser case).
  patchDraft: (draftToken: string, payload: Record<string, unknown>) =>
    apiClient.patch<{ ok: true }>('/entry/draft', { draftToken, payload }).then(r => r.data),

  /* The setup a signed-in lead has not saved yet, kept on the server so any device leads back to it (Hafsah's blocker, 31 October 2026).
     The same record /start restores; `null` throws it away. */
  unfinished: () => apiClient.get<{ setup: Record<string, unknown> | null }>('/entry/unfinished').then(r => r.data.setup),
  keepUnfinished: (setup: Record<string, unknown> | null) =>
    apiClient.put<{ ok: true }>('/entry/unfinished', { setup }).then(r => r.data),
}

/**
 * THE ANCHOR SCENARIO'S OWN START CALL (decision 114, docs/decisions-merged.md;
 * docs/answers-from-engine.md, "8 October: decision 114, the anchor changes no screen").
 *
 * `GET /entry/anchor-available` is no longer called from the client: it used to be the public
 * signal `AnchorLandingPage.tsx` asked before showing itself at all, and that page is gone - the
 * anchor now opens from the ordinary entry chat like any scenario, and a 404 from `start` below
 * already says the switch is off, which is the only thing `anchor-available` ever answered.
 */
export const entryAnchorApi = {
  /**
   * `GET /entry/anchor-start?source=<mark>`: called once, by `EntryChatPage.tsx`, on a fresh
   * arrival with `?scenario=HELP_TEAM_UNDERSTAND` in the address. With the switch on it answers the
   * situation key (`HELP_TEAM_UNDERSTAND`), a label for the ground, the source mark read back
   * exactly as sent (or `null`), and `thePeopleStep` (docs/answers-from-engine.md, "Request 149 (2
   * of 6)") - the people step's own heading, intro, context label, button and limit sentence,
   * carried straight into the entry chat's people step rather than read off the fixed
   * `ANCHOR_PEOPLE_STEP_RULES`. With the switch off it answers 404 - the caller falls back to
   * today's ordinary door rather than show a sentence of its own.
   *
   * `firstQuestion` (request 163, item 9): the engine's own opening line for the anchor
   * conversation, "What's happening right now that makes you wish your team saw more of what you
   * see?". Not served yet - the caller falls back to `THE_ANCHOR_FIRST_QUESTION` (TheSetup.tsx)
   * until it is.
   */
  start: (source?: string | null): Promise<{
    available: true
    scenario: 'HELP_TEAM_UNDERSTAND'
    startedFrom: 'anchor'
    groundLabel: string
    source: string | null
    thePeopleStep?: ThePeopleStepRules
    firstQuestion?: string
  }> =>
    apiClient.get('/entry/anchor-start', {
      params: source ? { source } : undefined,
      skipNotFoundToast: true,
    } as any).then(r => r.data),
}

// ── Join API (QR / broadcast link) ───────────────────────────────────────────

/**
 * THE OPEN LINK: ANSWER FIRST, SAY WHO YOU ARE AT THE END. The QR code a lead shares. Nobody is
 * signed in on any of these, which is the point - see the API's the-open-link.service.
 */
export const openLinkApi = {
  /* B-207: `skipNotFoundToast` - AnswerFirstPage already shows a broken link's own screen, "That
     link didn't work" with the server's sentence underneath it. Without this, a bad token also
     raised the generic 404 toast on top of it ("That is not here any more", with the same server
     sentence again as its description) - one failure, said twice, stacked on the same screen. */
  whatThisIs: (token: string) =>
    apiClient.get<{ groundLabel: string; theQuestion: string | null; askedBy: string | null; scenario: string; schedule?: string | null; endsAt?: string | null }>(
      '/entry/open', { params: { t: token }, skipNotFoundToast: true } as any,
    ).then(r => r.data),

  start: (joinToken: string) =>
    apiClient.post<{ key: string; checkInId: string; reply: string | null }>('/entry/open-start', { joinToken }).then(r => r.data),

  say: (key: string, message: string) =>
    apiClient.post<{ reply: string; sessionComplete?: boolean }>('/entry/open-say', { key, message }).then(r => r.data),

  finish: (key: string, email?: string, firstName?: string, wantsTheReport?: boolean, organisation?: string) =>
    apiClient.post<{ willGetTheReport: boolean; at: string | null }>('/entry/open-finish', { key, email, firstName, wantsTheReport, organisation }).then(r => r.data),
}

export const joinApi = {
  /* `skipNotFoundToast`: the /join page already says this itself in its own sentence (the same
     reasoning as participantsApi.preview). Without it, a bad link raised a second, differently
     worded toast on top of the page's own message - group 3's review, request batch A, fault 3. */
  preview: (token: string) =>
    apiClient.get<{ groundId: string; groundLabel: string; scenario: string; initiatorName: string }>(
      '/entry/join-preview',
      { params: { t: token }, skipNotFoundToast: true } as any,
    ).then(r => r.data),

  /**
   * ASKING TO JOIN. This does not sign anybody in and never did anything else
   * safely: it used to hand back a session as whoever the typed address belonged
   * to. It now sends a link and says so.
   */
  accept: (payload: {
    joinToken: string
    email: string
    firstName?: string
    lastName?: string
    roleAsDescribed?: string
    /** Optional, never inferred; blank means blank. */
    department?: string
    /** The honeypot: a filled trap is answered as success and mails nobody. */
    trapFilled?: boolean
  }) =>
    apiClient.post<{ sent: true; to: string; says: string }>(
      '/entry/join-accept',
      payload,
    ).then(r => r.data),

  /**
   * The address answered. This is the call that creates anything.
   *
   * B-213: `skipNotFoundToast`, the same reasoning as `whatThisIs` above - JoinConfirmPage.tsx
   * already shows its own page for a bad or missing token (`LinkProblem`, with the server's own
   * sentence), so a plain 404 toast on top of it was the same failure said twice.
   */
  confirm: (token: string) =>
    apiClient.post<{
      groundId: string; checkInId: string; accessToken: string; userId: string; existingAccount: boolean
      /* An admin has to let them in first; `saying` is the server's sentence for that. */
      queuedForApproval: boolean; saying?: string
    }>(
      '/entry/join-confirm',
      { token },
      { skipNotFoundToast: true } as any,
    ).then(r => r.data),
}
