import { aCorrectionOf } from '@/components/gw/ThatsNotRight'
import { TheDirectMorning, isTheDirectMorningOn } from '@/lib/the-direct-morning'
import { WaitingForYouToConfirm } from '@/components/gw/ThePlanPage'
import { CheckInOnWhatsApp } from '@/components/gw/CheckInOnWhatsApp'
import { useState, useEffect, useRef } from 'react'
import { nothingInternalReachesTheBubble } from '@/lib/nothing-internal-reaches-the-bubble'
import { Link, useNavigate, useParams, useLocation, useSearchParams } from 'react-router-dom'
import { justTheQuestion } from '@/pages/invite/the-link-opens-on-the-question'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { groundsApi } from '@/api/grounds'
import { conversationApi, streamMessage, type TheEndCard as TheEndCardData } from '@/api/conversation'
import { withTheCards } from './with-the-cards'
import { closingMessageText } from '@/lib/a-closing-message-claims-nothing-it-does-not-keep'
import type { ConnectWhatsApp } from '@/types'
import { documentsApi, type DocumentAssessment } from '@/api/documents'
import { useAuthStore } from '@/stores/auth'
import { SlowStep, CLOSING_STEPS } from '@/components/gw/SlowStep'
import { TheCheckInHeader } from '@/components/gw/checkin/TheCheckInHeader'
import { GroundGone } from '@/components/gw/GroundGone'
import { whereAConversationLives, whereYourReportLives } from '@/pages/grounds/ground-tabs'
import { Bubble } from '@/components/gw/ui/Bubble'
import { GroundworkIsWriting, WritingDots, useWhoIsWriting } from '@/components/gw/ui/GroundworkIsWriting'
import { ConversationCard } from '@/components/gw/ui/ConversationCard'
import { Composer } from '@/components/gw/ui/Composer'
import { Button } from '@/components/gw/ui/Button'
import { IdeaOffer } from '@/components/gw/checkin/IdeaOffer'
import { RequestOffer, OpenTheRequest } from '@/components/gw/checkin/RequestOffer'
import type { TheIdeaOfferInTheCheckIn, TheRequestOfferInTheCheckIn, TheRequestToOpen } from '@/api/anchorShapes'
import { TheEndCard } from '@/components/gw/checkin/TheEndCard'
import { TheReportIsComing } from '@/components/gw/TheReportIsComing'
import { whenTheNextOneOpens } from '@/lib/what-the-end-of-a-check-in-can-say'
import { toast } from 'sonner'
import { useCheckInFocusStore } from '@/stores/check-in-focus'
import '@/components/gw/ui/gw-ui.css'
import { InTheDesignSystem } from '@/components/gw/ui/the-design-system'
import { whatTheServerSaid } from '@/lib/what-the-server-said'
import { useReadItOut } from '@/lib/read-it-out'
import { FirstMessage, HowFar, TapInstead } from './one-question-at-a-time'

/** ONE LIST. The OS dialog offered 23 extensions, the label's title a third list of 9, and the validator refused everything outside these 10 - so the dialog invited a refusal the product then issued. */
/* .webp and .heic too: an iPhone photo is HEIC, and the server has always read both (documents.service ALLOWED_MIME). */
const ACCEPTED_UPLOADS = ['.pdf', '.doc', '.docx', '.txt', '.csv', '.xlsx', '.png', '.jpg', '.jpeg', '.webp', '.heic', '.md']

interface Msg {
  /** The turn that closed the check-in, whose middle sentence waits for the end card (pilots, problem 13). */
  closesTheCheckIn?: boolean
  id: string
  role: 'AI' | 'PERSON'
  content: string
  /** Answers to tap, where the server sends them. */
  suggestedAnswers?: string[]
  docAssessment?: { docId: string; docName: string; assessment: DocumentAssessment }
  /** Piece 21: the yes to capture a concrete idea, attached to the reply that offers it. See IdeaOffer. */
  ideaOffer?: TheIdeaOfferInTheCheckIn | null
  /** Anchor pieces 26/27: a leave or spending request read in the person's own words. See RequestOffer. */
  requestOffer?: TheRequestOfferInTheCheckIn | null
  /** Anchor pieces 26/27: what their yes opens, on the reply that follows. See OpenTheRequest. */
  openTheRequest?: TheRequestToOpen | null
}

/** Shows a document's "what this suggests / what will be done with it" bullets,
 * with an inline correction affordance so the person can fix a wrong read. */
function AssessmentCard({ groundId, docId, docName, assessment, onCorrected }: {
  groundId: string; docId: string; docName: string; assessment: DocumentAssessment
  onCorrected: (a: DocumentAssessment) => void
}) {
  const [agreed, setAgreed] = useState(false)
  const [editing, setEditing] = useState(false)
  const [suggestsText, setSuggestsText] = useState(assessment.suggests.join('\n'))
  const [willDoText, setWillDoText] = useState(assessment.willDo.join('\n'))
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      const corrected = {
        suggests: suggestsText.split('\n').map(s => s.trim()).filter(Boolean),
        willDo: willDoText.split('\n').map(s => s.trim()).filter(Boolean),
      }
      const doc = await documentsApi.correctAssessment(groundId, docId, corrected)
      onCorrected(doc.assessment ?? corrected)
      setEditing(false)
    } catch {
      toast.error('The correction did not save. What you wrote is still here, try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    /* A card in the conversation (journey 2): the document's name, what it suggests, what I will do with it, and the two links. */
    <div className="ds-card">
      <h2 className="ds-text-card">{docName}</h2>
      {!editing ? (
        <>
          <p className="ds-text-secondary">What this suggests</p>
          <ul className="ds-list ds-list-bullets ds-text-body">
            {assessment.suggests.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
          <p className="ds-text-secondary">What I will do with it</p>
          <ul className="ds-list ds-list-bullets ds-text-body">
            {assessment.willDo.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
          {/* The prototype's "That's right" beside "Not right" (references-upload-in-check-in.txt), restored 26 October 2026. */}
          {agreed ? <p className="ds-text-secondary">Kept as it reads.</p> : (
            <div className="ds-actions">
              <button type="button" onClick={() => setAgreed(true)} className="ds-btn ds-btn-link">That’s right</button>
              <button type="button" onClick={() => setEditing(true)} className="ds-btn ds-btn-link">Not right? Correct this</button>
            </div>
          )}
        </>
      ) : (
        <>
          <label className="ds-text-secondary" htmlFor={`suggests-${docId}`}>What this suggests, one on each line</label>
          <textarea id={`suggests-${docId}`} value={suggestsText} onChange={e => setSuggestsText(e.target.value)} rows={3} className="ds-composer-field ds-sheet-tall" />
          <label className="ds-text-secondary" htmlFor={`will-do-${docId}`}>What I will do with it, one on each line</label>
          <textarea id={`will-do-${docId}`} value={willDoText} onChange={e => setWillDoText(e.target.value)} rows={2} className="ds-composer-field" />
          <div className="ds-actions">
            <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save correction'}</Button>
            <Button kind="quiet" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
          </div>
        </>
      )}
    </div>
  )
}


/**
 * How long an open request that is still working is waited for before the screen says it could not
 * open. See the watchdog in ChatPage: the first open of a new check-in was measured at 65 and 88
 * seconds against the real model.
 */
const AN_OPEN_MAY_TAKE = 150_000

/**
 * THE CONVERSATION, DRAWN INSIDE ITS CHECK-IN'S OWN TAB (fix plan, batch 2, group 5).
 *
 * It used to be a page of its own at `/checkin/:id`, cut off from the tabs, and finishing led to
 * three more pages (the end page, the report page and the whole report). Now the Check-in tab
 * draws it (TheCheckInTab.tsx), `/checkin/:id` only redirects there, and the end is the last
 * messages plus one small pop-up. The one place it still stands alone is the bare frame: one
 * question opened from a team update's link, which goes to the board when it is answered.
 * `settled` is what the tab draws under a finished conversation: the line about the next one and
 * the box to add something.
 */

/* PRIMARY-BUTTONS-NEVER-TOGETHER: each main button belongs to one state that shows alone (correcting a line, confirming a skip,
   the paste sheet, the document sheet), so a person never sees two at once. */
export function ChatPage({ checkInId: checkInIdGiven, groundId: groundIdGiven, settled, onBack, backTitle }: {
  checkInId?: string
  groundId?: string
  settled?: React.ReactNode
  /** When the page draws this card alone (a check-in that is due), the card's name is the way back to the board. */
  onBack?: () => void
  backTitle?: string
} = {}) {
  const params = useParams<{ checkInId: string }>()
  const checkInId = checkInIdGiven ?? params.checkInId
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore(s => s.user)
  const qc = useQueryClient()
  /* The assistant's name while the first message is written, the same as every other chat (useWhoIsWriting). */
  const isWriting = useWhoIsWriting()

  const [searchParams] = useSearchParams()
  /* Opened from a team update's link: it ends as an update does, with where the report goes. */
  const bareFrame = justTheQuestion(location.search)
  /* The clip's little menu: both ways of adding something, out of the typing row. */
  const [attachOpen, setAttachOpen] = useState(false)
  const isClarificationSession = searchParams.get('clarify') === 'true'

  /*
   * THE SESSION NUMBER COMES FROM THE CHECK-IN, NOT FROM HOW YOU GOT HERE. It read navigation state
   * and defaulted to 1, so every check-in opened from an email, WhatsApp or a bookmark said
   * "Session 1" whatever session it was. Navigation state is the first guess; the transcript's own
   * check-in corrects it the moment it loads.
   */
  const [sessionNumber, setSessionNumber] = useState<number>((location.state as any)?.sessionNumber ?? 1)
  const groundLabel: string   = (location.state as any)?.groundLabel ?? ''
  const [groundId, setGroundId] = useState<string | undefined>(groundIdGiven ?? (location.state as any)?.groundId)
  /** ROUND 6, ITEM 2: the two cards fold behind one quiet link and this panel. */
  /*
   * THE CHECK-IN ITSELF, for its name on the way back ("← Sales team, Q3") and, at the end, for who
   * else answers it. Read from the server rather than from how somebody got here: a check-in opened
   * from an email carries no navigation state, and the way back said "Back" with no name.
   */
  const ground = useQuery({
    queryKey: ['ground', groundId],
    queryFn: () => groundsApi.get(groundId!),
    enabled: !!groundId,
    retry: false,
  })
  const checkInName: string = groundLabel || (ground.data as any)?.label || ''
  /* The direct morning (lib/the-direct-morning.tsx): the fixed lines on this screen are direct where the organisation's switch is on. */
  const direct = isTheDirectMorningOn(ground.data)
  /**
   * "CONNECT WHATSAPP" (decision 106, 5 October, night): served on the person's own transcript
   * read, or null. An optional convenience - never required to answer - so it is drawn as one
   * quiet line, nowhere near the composer.
   */
  const [connectWhatsApp, setConnectWhatsApp] = useState<ConnectWhatsApp | null>(null)

  const [msgs, setMsgs]               = useState<Msg[]>([])
  /**
   * WHETHER WE YET KNOW IF THIS SESSION HAS ANYTHING IN IT.
   *
   * The privacy screen renders when session 1 has no messages, and for up to two seconds after
   * mount that is true of EVERY session 1 - the transcript fetch sits behind a random jitter of up
   * to 2000ms. So a person resuming a check-in got a full-page explainer thrown in front of them
   * and snatched away again before they could read it, which is what "it flashed and then got me
   * into the check-in" is.
   *
   * Empty is a fact you have to have looked to know. This is the looking.
   */
  /* The setter still records that the transcript was looked at; nothing reads the flag now the
     briefing screen it gated is gone. */
  const [, setKnowWhatIsHere] = useState(false)
  /** An assistant bubble with nothing in it yet, however it was minted. */
  const isWaiting = (m: { id: string; role: string; content: string }) =>
    m.id === 'loading' || (m.role === 'AI' && m.content.trim() === '…')

  const [priorTurns, setPriorTurns]   = useState<Msg[]>([])
  // #3: a normal returning session (not self-correction) gets a read-only
  // recap of the person's own prior record entries - the same data the
  // model's PRIOR_SESSION prompt block already reads, but shown to the
  // person themselves instead of continuity depending entirely on whether
  // the AI's opening line happens to mention it.
  const [displayedMsgs, setDisplayedMsgs] = useState<Msg[]>([])
  const [streamingId, setStreamingId] = useState<string | null>(null)
  /* What the lead wrote under her last conversation to check in again arrives ready to send (UntilTheNextOne). */
  const [input, setInput]             = useState<string>(typeof (location.state as any)?.draft === 'string' ? (location.state as any).draft : '')
  const [loading, setLoading]         = useState(false)
  /* True once a reply has been outstanding long enough for somebody to start doubting it. */
  const [opened, setOpened]           = useState(false)
  const [done, setDone]               = useState(false)
  const [completed, setCompleted]     = useState(false)
  /**
   * DECLINING TO TAKE PART, WHICH THE PRODUCT PROMISED AND HAD NO BUTTON FOR.
   *
   * `POST /check-ins/:id/decline` has existed and worked the whole time - it sets the row to DECLINED.
   * Nothing ever called it, so a product whose whole claim is that participation is voluntary offered
   * no way to say no. Somebody who did not want to take part could only go silent, and going silent
   * looks identical to being slow.
   *
   * IT WAS NOT SAFE TO WIRE UNTIL TODAY. `getSessionProgress` counted anyone with an account as still
   * owing an answer and only cleared them on COMPLETED, so a declined party sat in
   * `missingParticipantIds` for good - the round could never finish and the report never left
   * "forming". A button here without that fix would have made permanently stuck check-ins.
   *
   * Her decisions: the round completes and the report names the decline; and a decline is FINAL for
   * that session. Final is why this sits behind a confirm step that spells out the consequences
   * rather than a button in the toolbar, where it would be one mis-tap from irreversible.
   */
  const [declined, setDeclined]       = useState(false)
  /**
   * SCREEN FAULT 2: THE DONE PAGE HAD NO BOTTOM BAR AND NO WAY BACK TO TODAY.
   *
   * AppShell hides the phone's bottom bar for the whole `/checkin/:id` route, because a live
   * session is a full-screen card with its own way out (Pause) and the bar used to sit under the
   * composer fighting it (review round 3, item 7). But `/checkin/:id` is also where this page's
   * own Done state renders, once `completed` or `declined` - no Pause left to fight, and no other
   * way back to Today. `useCheckInFocusStore` tells AppShell which of the two this route is
   * showing right now: "in focus" (hide the bar) while there is still a live session to leave, and
   * not once it has settled. Reset to "in focus" on the way out, so the next session visited here
   * starts hidden-until-known rather than carrying this one's settled state along.
   */
  const setCheckInFocused = useCheckInFocusStore(s => s.setFocused)
  useEffect(() => {
    setCheckInFocused(!(completed || declined))
    return () => setCheckInFocused(true)
  }, [completed, declined, setCheckInFocused])
  const [confirmingDecline, setConfirmingDecline] = useState(false)
  const [openFailed, setOpenFailed]   = useState(false)
  /** The served sentence for why opening failed, read once and shown where the person can keep
      reading it (the banner below), not only in a toast that fades. Falls back to a plain one of
      ours when the server sent nothing usable. */
  const [openFailedMessage, setOpenFailedMessage] = useState('Could not open your check-in. This is usually a temporary issue.')
  /** B-201: the HTTP status the open request failed with, read once, so a stranger's two different
      reasons for not reaching this check-in (it was never theirs; the id is made up) can be told
      apart from everything else that can go wrong, without the server's own two different
      sentences ever reaching the screen - see the GroundGone render below. */
  const [openFailedStatus, setOpenFailedStatus] = useState<number | null>(null)
  /**
   * A RE-ENTRY GUARD KEYED BY SESSION ID, NOT A BARE FLAG RESET ON EVERY CLEANUP.
   *
   * This held a boolean that the effect's own cleanup reset to false on every run - including
   * React StrictMode's synchronous mount/cleanup/mount, and any ordinary re-render that happens to
   * re-run the effect. Resetting it there meant the ONE thing this guard exists to prevent - a
   * second `open()` for the same session - was only ever accidentally avoided (by the cancelled
   * timeout racing the reset), not actually guarded against. Storing the checkInId it was last
   * attempted for, and never clearing it except through the explicit "Try again" retry below,
   * means a page load opens a given session at most once, however many times its own effect runs.
   */
  const openedRef = useRef<string | null>(null)
  /**
   * Mirrors the `opened` STATE for the watchdog below.
   *
   * openedRef is a different thing - a re-entry guard that says "an open attempt
   * is scheduled". This one answers the question the watchdog actually needs to ask: did a
   * session ever open?
   */
  const hasOpenedRef = useRef(false)
  /**
   * WHEN THE OPEN REQUEST NOW IN FLIGHT WAS SENT, so the watchdog below can tell a request that is
   * still working from one that never went. Null when no open request is in flight. Each request
   * carries its own number, so an older one landing late never clears a newer one's time.
   */
  const openInFlightRef = useRef<{ n: number; at: number } | null>(null)
  const openCountRef = useRef(0)

  // Doc context
  const [pendingDoc, setPendingDoc]   = useState<File | null>(null)
  const [docContext, setDocContext]   = useState('')
  const [docContextMode, setDocContextMode] = useState(false)

  // Paste text
  const [pasteMode, setPasteMode]     = useState(false)
  const [pasteText, setPasteText]     = useState('')
  const [pasteLabel, setPasteLabel]   = useState('')

  const readItOut = useReadItOut()
  /* WHILE YOU ARE ANSWERING, THE CHECK-IN IS THE WHOLE SCREEN ON A PHONE: no bar of other places under the box. The arrow and Pause
     are the ways out, and the bar is back the moment the check-in is finished or skipped. */
  const answering = !!onBack && opened && !completed && !declined
  useEffect(() => {
    document.body.classList.toggle('nl-answering', answering)
    return () => document.body.classList.remove('nl-answering')
  }, [answering])
  /* Once it is finished, what comes next is said first, and the conversation is one tap away. */
  const [showBefore, setShowBefore] = useState(false)
  const [showWhatWasSaid, setShowWhatWasSaid] = useState(false)
  const msgsRef = useRef<HTMLDivElement>(null)
  const taRef   = useRef<HTMLTextAreaElement>(null)
  const streamingRef = useRef(false)

  // Typewriter effect for new AI messages. Skipped while a live stream is running -
  // streamed deltas are rendered directly, so the typewriter must not fight them.
  useEffect(() => {
    if (streamingRef.current) return
    const lastIdx = msgs.length - 1
    const last = msgs[lastIdx]
    if (!last || last.role !== 'AI' || last.id === 'loading') {
      setDisplayedMsgs(msgs)
      setStreamingId(null)
      return
    }
    if (displayedMsgs[lastIdx]?.content === last.content) return

    setStreamingId(last.id)
    const full = last.content
    /* The first line was already on screen while the check-in opened: the typing carries on after it, and never writes it again. */
    let i = openingLineRef.current && lastIdx === 0 && full.startsWith(openingLineRef.current) ? openingLineRef.current.length : 0
    const base = msgs.slice(0, lastIdx)
    /*
     * THE TYPEWRITER RAN AT A FIXED RATE, SO A LONG ANSWER TOOK LONGER TO APPEAR THAN TO WRITE.
     *
     * Two characters every 25ms is 80 a second, which is a nice pace for a two-line reply and
     * fifteen seconds for a twelve-hundred-character one. And this product's replies get longer
     * exactly when they matter most - a report summary, a long probe - so the wait grew with the
     * value of what was waiting.
     *
     * It is paced by the whole message now rather than per character: whatever the length, it
     * finishes inside FINISH_WITHIN. Short answers keep the same unhurried feel they had, because
     * the step never drops below the old two.
     */
    const FINISH_WITHIN = 2200
    const step = Math.max(2, Math.ceil(full.length / (FINISH_WITHIN / 25)))
    const tick = setInterval(() => {
      i += step
      setDisplayedMsgs([...base, { ...last, content: full.slice(0, i) }])
      if (i >= full.length) {
        clearInterval(tick)
        setDisplayedMsgs(msgs)
        setStreamingId(null)
      }
    }, 25)
    return () => clearInterval(tick)
  }, [msgs])

  useEffect(() => { hasOpenedRef.current = opened }, [opened])

  useEffect(() => {
    if (msgsRef.current) msgsRef.current.scrollTop = msgsRef.current.scrollHeight
  }, [displayedMsgs, loading])


  /*
   * THE FIRST LINE STRAIGHT AWAY (Hafsah, 3 November night, answer 2). While the check-in opens, the opening's first line is read from
   * the record and shown at once; the saved opening starts with exactly these words, so nothing already read is written again.
   */
  const [openingLine, setOpeningLine] = useState<string | null>(null)
  const openingLineRef = useRef<string | null>(null)
  const openSession = useMutation({
    mutationFn: () => {
      const n = ++openCountRef.current
      openInFlightRef.current = { n, at: Date.now() }
      Promise.resolve(conversationApi.openingLine?.(checkInId!))
        .then((line) => { if (line && openInFlightRef.current?.n === n) { openingLineRef.current = line; setOpeningLine(line) } })
        .catch(() => { /* the opening still comes with the open */ })
      return conversationApi.open(checkInId!).finally(() => {
        if (openInFlightRef.current?.n === n) openInFlightRef.current = null
      })
    },
    onSuccess: res => {
      /* The session whose round had closed was closed as missed and today's opened instead: this page follows it, so what is said goes there. */
      if (res.checkInId && res.checkInId !== checkInId) {
        navigate(whereAConversationLives(res.checkInId, res.groundId ?? groundId), { replace: true, state: { ...((location.state as any) ?? {}), sessionNumber: sessionNumber + 1 } })
        return
      }
      setMsgs([{ id: 'ai-open', role: 'AI', content: res.reply, suggestedAnswers: res.suggestedAnswers, ideaOffer: res.ideaOffer, requestOffer: res.requestOffer, openTheRequest: res.openTheRequest }])
      if (res.groundId && !groundId) setGroundId(res.groundId)
      setOpened(true)
      setOpenFailed(false)
    },
    /*
     * A 400 HERE DOES NOT MEAN THERE IS NOTHING TO SHOW.
     *
     * `open()` is idempotent server-side once a session has turns - a second caller gets the same
     * reply back, not a 400 - but the door it stands behind (on hold, closed, already complete, not
     * yet theirs to open) still answers 400, and so does a genuine race lost to a concurrent open
     * from another tab or a retried request. Before this read that as "could not open your
     * session" and left the person looking at a dead banner, it is worth asking once more whether
     * the session actually did open in the meantime: if the transcript now has turns, show the
     * conversation instead of a failure that no longer describes what happened. Otherwise, the
     * server's own sentence is shown - permanently, in the banner below, not a toast that fades -
     * so "this check-in is on hold" or "not yet theirs" is read, not guessed at.
     */
    onError: async (err: any) => {
      const message: string = err?.response?.data?.message ?? ''
      setOpenFailedStatus(err?.response?.status ?? null)
      if (checkInId) {
        try {
          const t = await conversationApi.transcript(checkInId)
          const turnsSoFar = t.turns ?? []
          if (turnsSoFar.length > 0) {
            setMsgs(turnsSoFar.map(turn => ({ id: turn.id, role: turn.role, content: turn.content, suggestedAnswers: turn.suggestedAnswers, ideaOffer: turn.ideaOffer, requestOffer: turn.requestOffer, openTheRequest: turn.openTheRequest })))
            if (t.checkIn?.groundId && !groundId) setGroundId(t.checkIn.groundId)
            setOpened(true)
            setOpenFailed(false)
            return
          }
          /* B-129: the same "a completed check-in has no turns of its own on this endpoint
             unless this page opened it" case as the mount effect above, reached here when that
             effect's own transcript read raced the open request. A 400 "already finished" or
             "already complete" over a check-in the server itself calls COMPLETED is the settled
             state, not a failure to retry. */
          if (t.checkIn?.groundId && !groundId) setGroundId(t.checkIn.groundId)
          if (t.checkIn?.status === 'COMPLETED') {
            setDone(true); setCompleted(true)
            setOpened(true); setOpenFailed(false)
            return
          }
          if (t.checkIn?.status === 'DECLINED') {
            setDone(true); setDeclined(true)
            setOpened(true); setOpenFailed(false)
            return
          }
        } catch { /* no transcript either; fall through to the failure banner below */ }
      }
      /*
       * B-194: NO TOAST HERE. A toast duplicated the banner's own sentence - the same long
       * message once in the fading red toast and again, permanently, in the banner below with
       * "Try again" - and at 390px the toast sat over the tab row. The comment just above this
       * block already says why the banner, not a toast, is the right place: the state is
       * persistent ("this check-in is on hold", "not yet theirs") until "Try again" is pressed,
       * not a blip that fades on its own. One sentence, said once, is enough.
       */
      setOpenFailedMessage(message || (err?.code === 'ECONNABORTED' ? 'Your first question has not arrived. It is taking much longer than it should, so try again.' : 'Could not open your check-in. This is usually a temporary issue.'))
      setOpenFailed(true)
    },
  })

  /*
   * OPENING A SESSION RUNS SEVERAL MODEL CALLS (ConversationService.open) BEFORE IT ANSWERS, and
   * that is 14 to 60 seconds of "Opening your session…" with nothing else said. Measured against
   * the booted API for the closing wait (SlowStep's own note) and found the same shape here: a
   * silence long enough to read as a hang unless it explains itself. Four seconds, same threshold
   * as the reply wait above, is where somebody starts wondering if anything is happening.
   */
  /* B-208 follow-up: `!openFailed` too - once the open has come back as a failure, the page shows
     its own permanent banner with a "Try again" (below), and "Opening your session…" must not go
     on claiming the session is still opening underneath it. Without this, a failed open on the bed
     (no model reachable) showed the toast, the banner's own 503 sentence, AND this status line, all
     three at once, for the one thing that happened. */
  const openingNow = !openFailed && (openSession.isPending || (!opened && msgs.length === 0 && !completed && !declined))


  const decline = useMutation({
    mutationFn: () => conversationApi.decline(checkInId!),
    onSuccess: () => { setConfirmingDecline(false); setDone(true); setDeclined(true) },
    onError: () => toast.error('Could not record that. Try again.'),
  })

  /* The end card's parts that only the engine can write, sent with the reply that closes the
     conversation (request 7). Null until it does; the card shows what is there. */
  const [endCard, setEndCard] = useState<TheEndCardData | null>(null)
  const [nextThisWeek, setNextThisWeek] = useState<{ checkInId: string; groundId: string; label: string } | null>(null)
  /*
   * A REPLY STILL BEING WRITTEN WHEN THE PAGE WAS LOADED (D-255A, retest 11). Halima's last answer took over two minutes to be answered, and
   * a reload in that wait dropped the request this page was waiting on: nothing then fetched the reply when it was saved, so she saw it only
   * after another reload. When the conversation loads ending on their own message, Groundwork is still writing: it says so, and the
   * conversation is read again until the reply is there, the same reading a reload does.
   */
  const [loadedBeforeTheReply, setLoadedBeforeTheReply] = useState(false)
  /* And a card on one of their files that the server is still writing, which lands after the file's own reply (recording 17, F1.9 and F1.10:
     the page was opened again in that wait, read the reply, stopped, and never drew Ngozi's bills card). One reading waits for both. */
  const [cardsStillComing, setCardsStillComing] = useState(false)
  const replyStillComing = !loading && !done && ((loadedBeforeTheReply && msgs[msgs.length - 1]?.role === 'PERSON') || cardsStillComing)
  useEffect(() => {
    if (!replyStillComing || !checkInId) return
    const tick = setInterval(async () => {
      const t = await conversationApi.transcript(checkInId).catch(() => null)
      const turns = t?.turns ?? []
      if (turns[turns.length - 1]?.role !== 'AI') return
      setCardsStillComing(!!t?.cardsStillComing)
      const lastTurnId = turns[turns.length - 1].id
      /* What came since is added after what is on screen, and nothing already there is drawn twice: her note and "You added" stay. */
      setMsgs(v => withTheCards([...v, ...turns.filter(turn => !v.some(m => m.id === turn.id || m.content === turn.content)).map(turn => ({
        id: turn.id, role: turn.role,
        content: turn.id === lastTurnId ? closingMessageText(turn.content, t?.endCard) : turn.content,
        suggestedAnswers: turn.suggestedAnswers, ideaOffer: turn.ideaOffer, requestOffer: turn.requestOffer, openTheRequest: turn.openTheRequest,
      }))], t?.documentCards))
      setLoadedBeforeTheReply(false)
      if (t?.endCard) { setEndCard(t.endCard); setDone(true) }
      if (t?.checkIn?.status === 'COMPLETED') { setDone(true); setCompleted(true) }
    }, 3_000)
    return () => clearInterval(tick)
  }, [replyStillComing, checkInId])
  /* The end card arrives after the last message, so the conversation scrolls down to it too, and to "That’s right, finish" under it
     (journey 2 run at 375px, 23 November 2026: the button sat half under the box to type in). */
  useEffect(() => {
    if (msgsRef.current) msgsRef.current.scrollTop = msgsRef.current.scrollHeight
  }, [endCard, done])
  /* Whether the card is still being written. It takes ten to forty seconds after the goodbye, so the screen waits for it instead of showing a card with nothing in it (user journeys, F-10). */
  const [cardIsBeingWritten, setCardIsBeingWritten] = useState(false)
  useEffect(() => {
    if (!done || completed || declined || endCard || !checkInId) return
    let stillHere = true
    setCardIsBeingWritten(true)
    Promise.resolve(conversationApi.endCard?.(checkInId, () => stillHere))
      .then((c) => {
        if (!stillHere) return
        if (c) setEndCard(c)
        /* Only now is it known whether the card lists their answers, so only now may the closing line's middle sentence go (pilots, problem 13). */
        const settle = (v: typeof msgs) => v.map((m) => (m.closesTheCheckIn ? { ...m, content: closingMessageText(m.content, c ?? null) } : m))
        setMsgs(settle)
        setDisplayedMsgs(settle)
      })
      .catch(() => { /* No card stands: finishing reads the record, as it always did. */ })
      .finally(() => { if (stillHere) setCardIsBeingWritten(false) })
    /* Never left on "still writing" by a page that stopped asking (D-333W: Achieng's sat on it for three minutes). */
    return () => { stillHere = false; setCardIsBeingWritten(false) }
  }, [done, completed, declined, endCard, checkInId])
  /*
   * JUST FINISHED, HERE AND NOW: the pop-up "Done. Your report is in My work." shows over the
   * conversation, which stays where it is (issue 54). A check-in finished earlier and opened again
   * shows its conversation and nothing over it.
   */
  const [justFinished, setJustFinished] = useState(false)
  /* Whether the end card came from "Pause" before the conversation closed itself: finishing then says it was ended early. */
  const [pausedEarly, setPausedEarly] = useState(false)
  /* This person's own sessions, for when the next one opens. Only while the end is on screen. */
  /* "Your report is ready" only once the report is there, read from its one owner, the session report's state (D-191, D-255A). My work lists
     a check-in as soon as it is finished, so Halima read "Your report is ready in My work" while My work said "This check-in is still open,
     so it has no report of its own yet". */
  const myWorkHasIt = useQuery({
    queryKey: ['session-report', checkInId, 'is-ready'],
    queryFn: () => conversationApi.sessionReport(checkInId!),
    enabled: !!checkInId && completed,
    select: (r) => r?.state === 'ready',
    refetchInterval: (q) => (q.state.data?.state === 'ready' ? false : 15_000),
  })
  const myStatus = useQuery({
    queryKey: ['my-checkin-status', groundId, 'end'],
    queryFn: () => groundsApi.getMyCheckinStatus(groundId!),
    enabled: !!groundId && (done || completed),
    retry: 2,
    retryDelay: 1500,
  })

  const complete = useMutation({
    /* `ended`: the person pressed End session (26 October). */
    mutationFn: (ended?: boolean) => conversationApi.complete(checkInId!, ended === true),
    /*
     * THE ONE-LINE QUESTION ENDS ON THE BOARD. Hafsah, 21 Sep 2026: "I check in on the update scenario...
     * then it should take me to the team board." Somebody who came through the one-line link has one
     * thing to see once they have answered: the board that everybody's answers build. Everybody else
     * stays in the conversation, with the pop-up that says the report is in My work.
     */
    onSuccess: () => {
      setCompleted(true)
      setJustFinished(true)
      /*
       * SCREEN FAULT 3 (FINAL WALK): "YOUR TURN" AND "NOBODY HAS CHECKED IN YET" RIGHT AFTER
       * FINISHING. Finishing a session marks this person's own check-in COMPLETED on the server,
       * but nothing here told the query cache - so the check-in's own page (`['ground', id]`,
       * `railAttention` off its stale `checkIns`), the sidebar's "what needs you" list
       * (`['grounds']`) and the board's "who checked in" (`['board', id]`) kept reading the
       * answer this person had just finished as still outstanding. Invalidated here, the moment
       * the server has actually recorded it.
       */
      if (groundId) {
        qc.invalidateQueries({ queryKey: ['ground', groundId] })
        qc.invalidateQueries({ queryKey: ['board', groundId] })
      }
      qc.invalidateQueries({ queryKey: ['grounds'] })
    },
    /**
     * ALREADY COMPLETE IS NOT A FAILURE.
     *
     * The engine can close a session itself, on the person's last answer. When it
     * does, the record is written and the check-in is COMPLETED before they press
     * anything - and this button then asks the server to complete it a second
     * time, which correctly refuses with "This check-in is already complete".
     *
     * Treating that refusal as an error left `completed` false, so the confirm
     * panel stayed up with a live "Finish check-in" button that could never
     * succeed. The person's account was safely on record and the screen showed
     * them an unfinished session for as long as they were willing to wait. Four
     * separate thirteen-session runs died here, and the first read of it was that
     * the answers had been lost - they had not, the save had already happened.
     *
     * The end state the person asked for is the end state they are in, so this
     * agrees with the server rather than arguing with it.
     */
    onError: (err: any) => {
      const message: string = err?.response?.data?.message ?? ''
      if (/already complete/i.test(message)) {
        setCompleted(true)
        setJustFinished(true)
        /* Screen fault 3: the engine closed this session itself, on the last answer - the same
           stale-cache problem as the success path above, so the same refresh. */
        if (groundId) {
          qc.invalidateQueries({ queryKey: ['ground', groundId] })
          qc.invalidateQueries({ queryKey: ['board', groundId] })
        }
        qc.invalidateQueries({ queryKey: ['grounds'] })
        return
      }
      /**
       * A REFUSAL THAT ASKS FOR MORE HAS TO LET THEM GIVE IT.
       *
       * When the engine decides a session is over it returns sessionComplete, which sets `done`,
       * and `done` disables the composer. If the server then refuses the completion because the
       * record is too thin - "answer a couple of the questions properly, then complete" - the box
       * they would answer in is already switched off. The person is told what to do and given no
       * way to do it, which is the dead end behind "I could not complete my check-in".
       *
       * READS `canContinue` FIRST, THE 400 STATUS AS A FALLBACK (U.8 end-of-module suites,
       * `a-refusal-that-asks-must-be-answerable.spec.ts`). The server marks these two refusals
       * `canContinue: true` - the explicit signal that this 400 is answerable, not a hard stop like
       * a closed ground or a hold, which never carry it. A shared filter once rebuilt every error
       * body between the exception and the client and dropped that field entirely, so the live 400
       * carried no `canContinue` at all and this branch never ran; the filter has been fixed to
       * keep the field, and the `=== 400` fallback stays for exactly that history - if the field
       * were ever dropped again, every completion refusal that is not "already complete" is, by
       * construction, this same case (the gate has only these two throw branches). The server's own
       * sentence is still never shown - only ours.
       */
      if (err?.response?.data?.canContinue || err?.response?.status === 400) {
        /**
         * SAY IT WHERE THE CONVERSATION IS, NOT IN A POP-UP THAT FADES.
         *
         * A toast carrying the server's own gate wording ("the record is still thin") is jargon,
         * and it disappears in a few seconds while the end card came down with it - so the person
         * was left looking at a plain, silent composer with no idea why "finish" did not work.
         * The explanation belongs in the conversation itself, in plain words, as a permanent line
         * they can still see after the toast would have gone. The composer comes back with focus so
         * there is somewhere to act on it straight away.
         */
        setDone(false)
        setMsgs(v => [...v, {
          id: `ai-cannot-finish-yet-${Date.now()}`,
          role: 'AI',
          content: 'I need one or two more answers before I can close this.',
        }])
        requestAnimationFrame(() => taRef.current?.focus())
        return
      }
      toast.error(message || 'Could not complete this check-in.')
    },
  })

  const uploadDoc = useMutation({
    /*
     * WHAT THEY SAID IT IS, KEPT. The line typed in the sheet was shown back as "Context you gave"
     * and then dropped: it never reached the server, so it was gone on the next load and the engine
     * never read it. It goes up as the uploader's note, which the server keeps in their words and
     * shows to them alone (what-a-document-is-for).
     */
    mutationFn: async ({ file, ctx }: { file: File; ctx: string }) => {
      if (!groundId) throw new Error('groundId missing')
      /* Added in the check-in itself: the server files it as evidence on its item, keeps the note as what they said, and answers the file. */
      return documentsApi.upload(groundId, file, false, ctx, checkInId ? { checkInId } : {})
    },
    onSuccess: async (doc, { ctx }) => {
      /* Now that it has landed, the sheet can go. */
      setDocContextMode(false); setPendingDoc(null); setDocContext('')
      setPasteMode(false); setPasteText(''); setPasteLabel('')
      /* What they typed with it is what they said in the check-in, as a WhatsApp caption is; the server keeps it as their turn. Then what
         happened to the file, with no note about who can open it (Hafsah's standards: no privacy notes on screen; release test, 22 November
         2026: "You added “order.png”. Only you can open it."). Who may open it is the server's rule, kept there. */
      const newMsgs: Msg[] = [
        ...(ctx.trim() ? [{ id: `doc-said-${Date.now()}`, role: 'PERSON' as const, content: ctx.trim() }] : []),
        { id: `doc-note-${Date.now()}`, role: 'AI', content: `You added “${doc.name}”, and it is kept with this check-in.` },
      ]
      setMsgs(v => [...v, ...newMsgs])
      /*
       * THE FILE'S OWN REPLY AND ITS CARD, READ FROM THE CHECK-IN (the 21 December demo run, F1.9, F1.10; recording 11). The server writes
       * the reply as soon as the file is stored, and the card from the document's reading once it is read, and serves both with the
       * conversation, so a reload or another device shows them too. The one reading above waits for them, as it does after a reload, until
       * the server says the file is answered (recording 17).
       */
      if (checkInId) setCardsStillComing(true)
    },
    onError: (err: any, { file, ctx }) => {
      // Restore what the person typed/picked instead of silently discarding it -
      // previously a failed upload cleared pendingDoc/docContext with no way to retry.
      setPendingDoc(file)
      setDocContext(ctx)
      setDocContextMode(true)
      /* The server's own sentence when it gave one, such as the size limit for a file that is too large (22 November 2026). */
      const said = err?.response?.data?.message
      toast.error(typeof said === 'string' && said.trim() ? said : 'That did not upload. Nothing was added to the record, try again.')
    },
  })

  // Resume an in-progress check-in with its real transcript. open() only ever
  // returns the single opener line, so opening on every mount wiped the visible
  // conversation for a returning user (their turns are safe server-side, but
  // the screen reset to empty). On mount, load the stored transcript first: if
  // there are already turns, render them; only call open() for a fresh session
  // that has none yet.
  useEffect(() => {
    if (checkInId && !opened && openedRef.current !== checkInId) {
      let cancelled = false
      const t = setTimeout(async () => {
        /* The guard is taken when the open really starts, not when it is scheduled: React's
           development mode runs this effect twice, and a guard taken at scheduling let the first
           run's cancelled timer block the second run, so the page sat on "Opening your session…"
           for good (browser button test, 7 October). */
        if (cancelled || openedRef.current === checkInId) return
        openedRef.current = checkInId
        try {
          const t = await conversationApi.transcript(checkInId)
          if (cancelled) return
          // Reopen (#3): if this is a correction session, show the prior
          // session's turns read-only so the person sees what they said before.
          // Reopen (#3): the prior session's turns, read-only, so the person sees what they said.
          if (t.priorTurns && t.priorTurns.length > 0) {
            setPriorTurns(t.priorTurns.map(turn => ({ id: turn.id, role: turn.role, content: turn.content })))
          }
          if (t.connectWhatsApp) setConnectWhatsApp(t.connectWhatsApp)
          /*
            SCREEN FAULT 3: THE END CARD WAS GONE AFTER A RELOAD, AND THE HEADER READ "ABOUT TWO
            MINUTES" AGAIN. The engine had already closed this conversation - that is exactly what
            `t.endCard` being served means, before the person has pressed "That's right, finish" -
            but only `completed` (set from `t.checkIn.status === 'COMPLETED'` below, which this
            session has not reached yet) ever set `done`, so a reload left `done` false: the end
            card (gated on `done`) did not render, the header fell back to its "About two minutes"
            default, and the only way forward was the manual "Finish my check-in now" fallback
            further down. The served state is the one source of truth for whether this
            conversation has closed, so it is read from here too, not only from the live reply
            that first closed it.
          */
          if (t.endCard) { setEndCard(t.endCard); setDone(true) }
          /*
            AND WHICH SESSION THIS IS, FOR THE SAME REASON AS THE BAND ABOVE.

            This line lived inside the turns check below, so a session with no turns yet - which is
            every session at the moment somebody opens it - kept the default of 1 that navigation
            state carries. Walked in a browser as a participant on session 2: the header said
            "Session 1" and so did the composer, on a page whose opening line was about what they
            said last time.

            Which session this is is a fact about the check-in, not about whether its turns have
            arrived, so it is read from the check-in. Same fix, same paragraph, as the brief.
          */
          if (typeof t.checkIn?.sessionNumber === 'number') setSessionNumber(t.checkIn.sessionNumber)
          if (t.checkIn?.groundId && !groundId) setGroundId(t.checkIn.groundId)
          if (t.turns && t.turns.length > 0) {
            const lastTurnId = t.turns[t.turns.length - 1]?.id
            setLoadedBeforeTheReply(t.turns[t.turns.length - 1]?.role === 'PERSON' && t.checkIn?.status === 'IN_PROGRESS')
            setCardsStillComing(!!t.cardsStillComing)
            setMsgs(withTheCards(t.turns.map(turn => ({
              id: turn.id,
              role: turn.role,
              /* Screen fault 2: a reload replays the closing turn's own stored text, which can
                 still claim a record the end card does not have (see
                 a-closing-message-claims-nothing-it-does-not-keep.ts). */
              content: turn.id === lastTurnId ? closingMessageText(turn.content, t.endCard) : turn.content,
              suggestedAnswers: turn.suggestedAnswers, ideaOffer: turn.ideaOffer, requestOffer: turn.requestOffer, openTheRequest: turn.openTheRequest,
            })), t.documentCards))
          }
          /**
            * A SESSION FINISHED EARLIER OPENS AS ITS CONVERSATION, SETTLED (batch 2, group 5): no
            * done page and no pop-up, which belong to the moment of finishing. Under it the tab
            * draws the line about the next one and the box to add something (`settled`).
            *
            * B-129: NOT NESTED INSIDE THE TURNS CHECK ANY MORE. A session this page has never
            * opened keeps no turns of its own on this endpoint - only a session that was actually
            * opened here has any - so `t.turns` is empty for a check-in completed without ever
            * going through this page's own composer, and this whole branch was unreachable for
            * it. That left a real, server-confirmed "you have already finished this check-in"
            * falling through to `openSession.mutate()`, whose 400 then painted the generic
            * failure banner - "Try again" (which can never work), a message box, and "Opening
            * your session…" stuck forever - over what is, in truth, a finished session like any
            * other. `status` is read from the check-in itself, same as `sessionNumber` and
            * `groundId` just above, never from whether turns happened to come back.
            */
          if (t.checkIn?.status === 'COMPLETED') { setDone(true); setCompleted(true) }
          /** Reopening a session already declined must show the settled state, not the composer. */
          if (t.checkIn?.status === 'DECLINED') { setDone(true); setDeclined(true) }
          if ((t.turns && t.turns.length > 0) || t.checkIn?.status === 'COMPLETED' || t.checkIn?.status === 'DECLINED') {
            setOpened(true)
            setOpenFailed(false)
            setKnowWhatIsHere(true)
            return
          }
        } catch { /* no transcript yet or fetch failed - fall through to open() */ }
        /*
         * WE HAVE NOW LOOKED, whether or not we found anything - including on the failure path,
         * where falling through to open() is exactly the case the privacy screen is FOR.
         */
        if (!cancelled) { setKnowWhatIsHere(true); openSession.mutate() }
      }, 0)

      /**
       * A WATCHDOG, because an opening that never arrives is a dead screen.
       *
       * `openFailed` is only set when the open request comes BACK with an error.
       * If it never returns - or never fires at all, because the transcript fetch
       * ahead of it hangs - then nothing sets it: no message, no "Try again", no
       * composer. The person sits in front of an empty check-in with nothing on
       * screen suggesting anything is wrong and no way forward but a reload.
       *
       * Seen live at sessions 5 and 9 of a thirteen-session ground: the check-in
       * NOT_STARTED, no turns, no error logged anywhere, blank indefinitely.
       *
       * Forty-five seconds is deliberately generous - the opening question is a
       * real model call and twenty seconds is normal - but past that, saying so
       * and offering the retry beats waiting in silence.
       *
       * EXCEPT WHILE THE OPEN REQUEST IS STILL WORKING (release check, 8 October). The first person
       * to open a new check-in waits while the brief is read three times before the first question
       * is written: measured on the test bed against the real model at 65 and 88 seconds. At 45 the
       * screen said "Could not open your session" over a request that was about to succeed, and
       * "Try again" sent a second open beside it, so the person was asked two different first
       * questions. A request in flight is now given until AN_OPEN_MAY_TAKE before the banner; one
       * that never went (the transcript fetch ahead of it hung) still gets the banner at 45.
       */
      let watchdog: ReturnType<typeof setTimeout>
      const fire = () => {
        if (cancelled || hasOpenedRef.current) return
        const inFlight = openInFlightRef.current
        const left = inFlight ? AN_OPEN_MAY_TAKE - (Date.now() - inFlight.at) : 0
        if (left > 0) { watchdog = setTimeout(fire, left); return }
        setOpenFailed(true)
        /**
         * Reset the mutation too, or the retry is offered and unusable.
         *
         * The retry button is disabled while the open request is in flight, and
         * reads "Opening..." rather than "Try again". A request that never comes
         * back is in flight forever, so without this the person gets the banner
         * telling them something went wrong, above a greyed-out button that will
         * never re-enable. Informed and still stuck.
         *
         * Resetting puts the mutation back to idle so the button becomes live.
         * The original request is not cancelled - if it does eventually land,
         * onSuccess still opens the session, which is the outcome they wanted.
         */
        openSession.reset()
      }
      watchdog = setTimeout(fire, 45_000)

      /* The pending timeout and watchdog are always cancelled on cleanup - a genuine unmount must
         not leave either one running against a component that is gone. `openedRef` itself is not
         reset here: the guard it keeps is "has this session already been attempted", which stays
         true until the person presses "Try again" below, whether this cleanup ran because the
         page really unmounted or because the effect merely re-ran. */
      return () => { cancelled = true; clearTimeout(t); clearTimeout(watchdog) }
    }
  }, [checkInId, opened])

  // Streaming send: shows the answer token-by-token. Falls back to the plain
  // request if the stream can't start (proxy buffering, older browser, error).
  async function sendStreaming(message: string) {
    if (!checkInId) return
    setLoading(true)
    const aiId = `ai-${Date.now()}`
    /**
     * The person's own line is echoed locally, before the server has seen it.
     *
     * That is right for the chat - it should feel instant - but it means this
     * message exists on screen whether or not it ever landed. Anything that
     * COUNTS messages to decide what the person may do next has to know the
     * difference, so the optimistic echo is marked as such. See the completion
     * fallback below.
     */
    const localId = `local-${Date.now()}`
    /*
     * THE SAME WORDS, SAID AGAIN TO THE NEXT QUESTION (Baridi Appliances, item 26). Only when this answer is word for word their last
     * one, the question on their screen goes with it, so the server knows they read the reply and are answering it, rather than
     * pressing twice. Any other answer goes as it always has.
     */
    const lastOfTheirs = [...msgs].reverse().find(m => m.role === 'PERSON')?.content ?? null
    const answering = lastOfTheirs != null && lastOfTheirs.trim() === message.trim()
      ? ([...msgs].reverse().find(m => m.role === 'AI' && m.content && m.content !== '…')?.content ?? null)
      : null
    const optimisticTurn: Msg[] = [{ id: localId, role: 'PERSON', content: message }, { id: aiId, role: 'AI', content: '…' }]
    setMsgs(v => [...v, ...optimisticTurn])
    /**
     * `displayedMsgs` is synced here too, not left to the typewriter effect below.
     *
     * That effect only resyncs `displayedMsgs` from `msgs` while `streamingRef.current`
     * is false, and `streamingRef.current` is set true a line below, synchronously, in
     * the same tick as this echo - before React can ever flush a render with it still
     * false. A stream whose mock (or a very fast real one) calls `onDelta`/`onDone` with
     * no genuine async yield then has `onDelta`/`onDone` below run their own `v.map`
     * updates against a `displayedMsgs` that never got these two messages added to it, so
     * the map finds nothing to update and both bubbles never appear - though `msgs` is
     * correct the whole time. Setting it explicitly here means the person's echoed
     * message and the waiting AI bubble are already in `displayedMsgs` before anything
     * else runs, so the `onDelta`/`onDone` maps below always have something to find,
     * whatever the timing of the stream.
     */
    /* From `msgs`, whole, not from what the typewriter has shown so far (Baridi Appliances, 16 October): Mercy answered while the first
       question was still being typed out, and it stayed on her screen as "Last t" for the rest of the check-in, because the
       typewriter is not resumed while a stream runs. */
    setDisplayedMsgs([...msgs, ...optimisticTurn])
    /**
     * Promote the echo once the server has actually answered.
     *
     * The reply is the proof: it can only exist if the turn was stored. Until
     * then the message stays marked local, so nothing that counts landed
     * answers counts this one.
     */
    const acknowledge = () =>
      setMsgs(v => v.map(m => (m.id === localId ? { ...m, id: `sent-${localId}` } : m)))
    let acc = ''
    let started = false
    streamingRef.current = true
    try {
      const handlers: Parameters<typeof streamMessage>[2] = {
        onDelta: (text) => {
          started = true
          acc += text
          setMsgs(v => v.map(m => m.id === aiId ? { ...m, content: acc } : m))
          setDisplayedMsgs(v => v.map(m => m.id === aiId ? { ...m, content: acc } : m))
        },
        onDone: (r) => {
          acknowledge()
          /* Screen fault 2: do not repeat "Below is what I wrote down from your answers." when
             this close sent no record lines - see a-closing-message-claims-nothing-it-does-not-keep.ts. */
          /* Decided only once the card is known: it is written ten to forty seconds after the goodbye (pilots, problem 13). */
          const replyText = r.endCard ? closingMessageText(r.reply, r.endCard) : r.reply
          setMsgs(v => v.map(m => m.id === aiId ? { ...m, content: replyText, closesTheCheckIn: !!r.sessionComplete && !r.endCard, ideaOffer: r.ideaOffer, requestOffer: r.requestOffer, openTheRequest: r.openTheRequest } : m))
          setDisplayedMsgs(v => v.map(m => m.id === aiId ? { ...m, content: replyText, closesTheCheckIn: !!r.sessionComplete && !r.endCard, ideaOffer: r.ideaOffer, requestOffer: r.requestOffer, openTheRequest: r.openTheRequest } : m))
          if (r.sessionComplete) setDone(true)
          if (r.endCard) setEndCard(r.endCard)
          if (r.next) setNextThisWeek(r.next)
        },
        onSuggestions: (answers) => {
          setMsgs(v => v.map(m => m.id === aiId ? { ...m, suggestedAnswers: answers } : m))
          setDisplayedMsgs(v => v.map(m => m.id === aiId ? { ...m, suggestedAnswers: answers } : m))
        },
        onError: (m) => { throw new Error(m) },
      }
      await (answering ? streamMessage(checkInId, message, handlers, answering) : streamMessage(checkInId, message, handlers))
      streamingRef.current = false
      setLoading(false)
    } catch (err) {
      streamingRef.current = false
      // If nothing streamed yet, fall back cleanly to the non-streaming path.
      if (!started) {
        setMsgs(v => v.filter(m => m.id !== aiId)) // drop the empty AI bubble; keep the person's message
        setDisplayedMsgs(v => v.filter(m => m.id !== aiId))
        try {
          const res = await (answering ? conversationApi.send(checkInId, message, answering) : conversationApi.send(checkInId, message))
          acknowledge()
          setMsgs(v => v.concat({ id: `ai-${Date.now()}`, role: 'AI', content: res.endCard ? closingMessageText(res.reply, res.endCard) : res.reply, closesTheCheckIn: !!res.sessionComplete && !res.endCard, suggestedAnswers: res.suggestedAnswers, ideaOffer: res.ideaOffer, requestOffer: res.requestOffer, openTheRequest: res.openTheRequest }))
          if (res.sessionComplete) setDone(true)
          if (res.endCard) setEndCard(res.endCard)
          if (res.next) setNextThisWeek(res.next)
        } catch (sendErr) {
          /**
           * A MESSAGE THAT NEVER LANDED USED TO STAY ON SCREEN.
           *
           * The composer is cleared on the way in, and on a total failure the person's bubble was
           * left sitting in the transcript — never acknowledged, so never real. It looked sent, the
           * words were gone from the box, and a reload made the bubble disappear too. Somebody who
           * reads their own message on screen does not retype it.
           *
           * So the bubble comes back out and the words go back where they were written. `started`
           * is false here, which is what tells us the server took nothing.
           */
          setMsgs(v => v.filter(m => m.id !== localId))
          setDisplayedMsgs(v => v.filter(m => m.id !== localId))
          /* A finished check-in takes words now (D-329A), so nothing the server refuses is answered as finished: the words go back in the box. */
          setInput(message)
          toast.error(whatTheServerSaid(sendErr, 'That did not send. Your message is back in the box, try again.'))
        }
        setLoading(false)
      } else {
        setLoading(false)
        toast.error('The reply was cut off. What you sent is saved. Send again to carry on.')
      }
    }
  }

  function send() {
    const content = input.trim()
    /* `done` blocked this too, so Enter did nothing once the engine had signalled a close - the
       other half of the input going dead. What locks the record is `completed`. */
    if (!content || loading || declined || !opened) return
    /* Typing after the close is carrying on: the check-in takes the words into its own record (D-329A), and closes again in its own time. */
    if (completed) { setCompleted(false); setDone(false) }
    setInput('')
    if (taRef.current) { try { taRef.current.style.height = '38px' } catch { /* ref detached */ } }
    /* Typing after "Pause" is carrying on: the end card goes and comes back at the next close. */
    if (pausedEarly) { setPausedEarly(false); setDone(false) }
    sendStreaming(content)
  }

  function quickSend(msg: string) {
    if (loading || completed || declined || !opened) return
    sendStreaming(msg)
  }

  /**
   * A SUGGESTED ANSWER CONTAINING "..." IS A SHAPE TO FINISH, NOT A THING TO SEND.
   *
   * docs/conversation-standard.md, point 6: the engine's suggestions are "a help, never a limit".
   * Most of them are a real answer someone might give as it stands - "Sent it. They liked it but
   * want to wait until after December." - and pressing one sends it, same as typing it and hitting
   * Enter. But the engine sometimes sends a shape with a gap in it, marked "...", for something it
   * cannot fill in for the person (a name, a number, a date): sending that literally would put an
   * ellipsis in their record. So this puts it in the box instead, with the "..." itself selected -
   * typing immediately replaces it, rather than the person having to find and delete it first.
   */
  function pickSuggestion(a: string) {
    if (loading || completed || declined || !opened) return
    const gap = a.indexOf('...')
    if (gap === -1) { quickSend(a); return }
    setInput(a)
    requestAnimationFrame(() => {
      const el = taRef.current
      if (!el) return
      el.style.height = '38px'
      el.style.height = Math.min(el.scrollHeight, 120) + 'px'
      el.focus()
      try { el.setSelectionRange(gap, gap + 3) } catch { /* not focusable yet */ }
    })
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }


  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!groundId) { toast.error('I could not tell which check-in this is for. Open it from your check-in page.'); e.currentTarget.value = ''; return }
    setPendingDoc(f)
    setDocContext('')
    setDocContextMode(true)
    e.currentTarget.value = ''
  }

  /* The sheet used to close and clear the moment the mutation was fired, so a failed upload left
     nothing to retry and a slow one (this path runs a model assessment) looked like nothing happened.
     It closes in uploadDoc.onSuccess now, and the commit button is disabled while it runs. */
  function submitDocWithContext() {
    if (!pendingDoc || uploadDoc.isPending) return
    if (!groundId) { toast.error('I could not tell which check-in this is for. Open it from your check-in page.'); return }
    uploadDoc.mutate({ file: pendingDoc, ctx: docContext })
  }

  function submitPaste() {
    const text = pasteText.trim()
    if (!text || !groundId || uploadDoc.isPending) return
    const label = pasteLabel.trim() || 'pasted-note.txt'
    const fileName = label.endsWith('.txt') ? label : label + '.txt'
    const file = new File([text], fileName, { type: 'text/plain' })
    uploadDoc.mutate({ file, ctx: '' })
  }


  /*
   * NO LONE "Session 1" AT THE BOTTOM OF AN ORDINARY SESSION (U.8 review). The prototype's own
   * check-in screens (docs/prototype/screens/B3-the-check-in/*.txt) never print a bare session
   * number in the bottom bar - only when there is something to say ABOUT the session, closing one
   * or correcting one, is there a sentence here. An ordinary session says nothing in this spot.
   */

  /**
   * WHAT HAPPENS TO WHAT YOU WRITE, BEFORE YOU ARE ASKED ANYTHING. (G40)
   *
   * Not a footer and not only copy. People write differently depending on what
   * they believe happens next, so this decides the quality of the record itself
   * - and a one-line "your words are private" under the header is doing that job
   * badly, because it answers a question nobody asked in the terms they wanted.
   *
   * Shown once, on the first session only. Anyone who has already seen it and
   * checked in is not made to read it again; a promise repeated every week stops
   * being read and starts being furniture.
   *
   * EVERY LINE IS TRUE AND TESTABLE TODAY, which is the whole constraint:
   *
   *   Nobody in your organisation can read this. Enforced by the report and
   *   board read paths, not by policy.
   *   Our own support tools cannot show it. The platform-admin view excludes
   *   raw turns, record entries, solo artifacts, lead context notes and the
   *   report body, and its test poisons the query with all five to prove it.
   *   Nothing written here trains a model.
   *
   * AND WHAT IS DELIBERATELY NOT SAID: "we cannot see your conversations".
   * Turns are stored unencrypted and transcripts go to Google for processing.
   * One technical question from a founder or an investor finds that out, and a
   * privacy claim caught being false costs more than one never made. G41 is the
   * work that would make the stronger claim true; until it lands, this says the
   * true version.
   */
  /**
   * AND IT MUST NOT SWALLOW A FAILURE TO OPEN.
   *
   * The state this screen appears in - first session, nothing said yet - is
   * exactly the state a check-in that failed to open is also in. The first
   * version returned early on both, so somebody whose session never opened sat
   * looking at a privacy explainer with no error, no "Try again", and no way to
   * tell that anything was wrong. Caught by the open-watchdog tests, which is
   * precisely what they were written for.
   *
   * An explainer can wait. An error cannot.
   */
  /*
   * AND IT IS NOT A FACT ABOUT THE GROUND'S SESSION NUMBER.
   *
   * This required `sessionNumber === 1`, which is a fact about the check-in rather than about the
   * person reading it. Somebody added at session 3 — a new manager, a colleague brought in halfway
   * through — has their first ever check-in numbered 3, so they were never shown this at all, and
   * wrote their account of the work having been told nothing about who reads it. Found by the
   * hundred-journey audit, which counted how many check-ins ever say so.
   *
   * The acknowledgement is what stops it being read twice, and it already errs the safe way: a
   * person on a new device sees the explainer again rather than never.
   */
  /*
   * THE "WHAT HAPPENS TO WHAT YOU WRITE" GATE IS GONE.
   *
   * A full-page screen stood between a person and their first question, headed "Nobody you work
   * with reads it", with a button to press before the check-in would start. Read back: "the nobody
   * sees what you write page should be deleted." The four claims themselves still exist in one
   * file and still render where somebody is deciding whether to take part - the invitation, and
   * the admin's guide - which is where a promise belongs. Not in front of every session.
   */

  /**
   * B-129 / B-201: A CHECK-IN A STRANGER CANNOT REACH IS A REFUSAL, NOT A LOAD FAILURE - AND THE
   * SAME REFUSAL FOR EVERY REASON (GW-PRI-04).
   *
   * An admin who opened a colleague's check-in by its conversation link (rather than its own
   * page) used to be shown the generic failure banner - "That check-in is not yours to open, so
   * go back to your own check-ins." over a live "Try again" (which can only ever fail the same
   * way again), a message box, and a composer, none of which this reader can use.
   *
   * B-201 found the other half of the same mistake: a made-up id (404, "That check-in could not
   * be found…") still fell through to that same stuck banner rather than to this screen, and the
   * server's two sentences - "not yours" against "could not be found" - told a stranger holding a
   * link whether something real sat behind it. Both answer the same way a check-in's own page
   * already does (GroundParticipantPage, GroundAdminPage): one shared screen, the same wording,
   * whichever of the two the server said.
   */
  if (openFailed && (openFailedStatus === 403 || openFailedStatus === 404) && !bareFrame) {
    return <GroundGone />
  }

  /* Only answers the server has acknowledged count: an echo of a send that never landed is not an answer. */
  const lastSaid = nothingInternalReachesTheBubble([...displayedMsgs].reverse().find((m) => m.role === 'AI' && m.content && !isWaiting(m))?.content ?? '')
  const answered = msgs.filter((m) => m.role === 'PERSON').length
  const last = displayedMsgs[displayedMsgs.length - 1]
  const canTap = opened && !loading && !done && !completed && !declined && !confirmingDecline && !input.trim() && streamingId === null
    && last?.role === 'AI' && !isWaiting(last) && !last.docAssessment && !last.ideaOffer && !last.requestOffer && !openFailed
  const finished = completed && !declined && !bareFrame
  const folded = finished && !showWhatWasSaid
  const anAnswerHasLanded = msgs.some((m) => m.role === 'PERSON' && !String(m.id).startsWith('local-'))

  /* Fills the screen exactly, so the composer sits at the bottom of the phone and the transcript scrolls inside. */
  return (
    /*
      THE PROTOTYPE'S SHAPE: the way back above one card, and the whole check-in inside the card
      (check-in-start.jpg). On a phone the card fills the screen.

      GROUP 3, PIECE 3: the page's own frame, and everything below it, is built from the shared
      parts in components/gw/ui - ConversationCard/Composer/Bubble/Modal/Section/Tag/Button - with
      every size, colour and spacing of this screen's own markup in gw-ui.css's `.gwui-ci-*`
      classes rather than an inline style.
    */
    <TheDirectMorning on={direct}>
    {/* The conversation is a rebuilt screen (journey 2, Hafsah, 23 November 2026): every part inside draws from the tokens. */}
    <InTheDesignSystem.Provider value={true}>
    {/* One frame for every check-in, a team update's too: it sits in the check-in's own page with the sidebar (recording 15, F1.8). */}
    <div className="gwui-ci-in-tab nl nl-chat">
      <div className="gwui-ci-in-tab-frame">
      {/**
        * THE WAY OUT, ON THE LEFT, AND POINTED AT THE GROUND.
        *
        * It has to sit where nothing floats over it (the feedback pill once covered every pixel of
        * the old one), and it goes back to THE GROUND rather than the list of all grounds - leaving
        * a session should not cost you your place. Named after the check-in, as the prototype's
        * "← Sales team, Q3".
        */}
      {/* Not in the bare frame: somebody answering one question from their mail has no use for
          a ground page, and the only control on the screen should not lead out of the thing
          they came to do. See the-link-opens-on-the-question. */}
      <ConversationCard
        back={onBack ? <button type="button" onClick={onBack} className="ds-btn ds-btn-link">← {backTitle || checkInName}</button> : undefined}
        header={(
                <TheCheckInHeader
                  /* The check-in's own name, as the prototype has it, and End session, small and quiet, always on screen (Hafsah,
                     3 November evening). Before any answer has landed, ending it is saying no to this session, so it asks first. */
                  /* The check-in's name, said once: in the link above the card when there is one ("← Sales team, Q4", with "Your
                     check-in" as the card's title, as check-in-start.jpg pairs them), otherwise as the card's title. Nothing under it
                     (Hafsah, 3 November evening: no line under the name, so nothing there can disagree with the card). */
                  title={onBack ? 'Your check-in' : (checkInName || 'Your check-in')}
                  underTitle={onBack ? (backTitle || checkInName) : null}
                  steps={opened && !declined && (onBack || !finished) ? <HowFar answered={answered} finished={done || completed} /> : undefined}
                  hear={readItOut.can && opened && lastSaid && !completed && !declined ? { reading: readItOut.reading, press: () => readItOut.read(typeof lastSaid === 'string' ? lastSaid : '') } : undefined}
                  /* Before any answer, leaving is skipping this check-in, so it asks first. After one, "Pause" brings up the end card, so
                     finishing early shows what was written down like any other finish (audit of the check-in pages, row 29). */
                  endLabel={anAnswerHasLanded ? 'Pause' : 'Skip this one'}
                  onEnd={opened && !done && !completed && !declined ? () => {
                    if (anAnswerHasLanded) { setPausedEarly(true); setDone(true) } else setConfirmingDecline(true)
                  } : undefined}
                />
        )}
        banners={(
          <>
                {/* Clarification session banner */}
                {isClarificationSession && (
                  <div className="ds-ci-banner">
                    <p className="ds-text-secondary">I worked part of your report out instead of quoting you. Tell me what really happened and I will fix it.</p>
                  </div>
                )}

                {/* Session open failure - shown at top of chat area so it's always visible */}
                {openFailed && (
                  <div className="ds-ci-banner">
                    <p className="ds-text-secondary">{openFailedMessage}</p>
                    <button
                      type="button"
                      onClick={() => { setOpenFailed(false); openedRef.current = null; openSession.mutate() }}
                      disabled={openSession.isPending}
                      className="ds-btn ds-btn-link"
                    >
                      {openSession.isPending ? 'Opening…' : 'Try again'}
                    </button>
                  </div>
                )}
          </>
        )}
        bodyRef={msgsRef}
        footer={completed && (settled || bareFrame) ? (settled ?? null) : (
                  <div>
                    {/* No line above the box (Hafsah, 3 November evening): a closing or correcting session is named in the first message, and
                        the lead's context and people are on the check-in's own tabs. */}
                    {/*
                      THE COMPOSER, THE SHAPE EVERY PERSON ALREADY KNOWS. 18 September 2026, her words: "the
                      chat box is small and hard to engage, we need to make it look like you are on whatsapp."
                      Measured on a 375px phone before this: the typing box was 89 pixels wide, because Upload
                      doc and Paste text sat in the same row and took it. On the card whose whole promise is
                      two minutes on a phone, that is the thing that breaks it.

                      So: one round attach button holding both ways of adding something, a full-width pill to
                      type in, and a round send. Nothing was removed - the two controls moved inside the clip.
                    */}
                    <div>
                      <input type="file" id="doc-upload" accept={ACCEPTED_UPLOADS.join(',')} className="gwui-sr-only" onChange={e => {
                        const f = e.target.files?.[0]
                        if (f) {
                          const allowed = ACCEPTED_UPLOADS
                          const ext = '.' + f.name.split('.').pop()?.toLowerCase()
                          if (!allowed.includes(ext)) { toast.error(`File type not supported. Accepted: ${allowed.join(', ')}`); e.target.value = ''; return }
                        }
                        handleFileChange(e)
                      }} />
                      {canTap && <TapInstead answers={last.suggestedAnswers} onPick={pickSuggestion} photo={!!groundId} />}
                      <Composer
                        inputRef={taRef}
                        value={input}
                        onChange={(v) => {
                          setInput(v)
                          const el = taRef.current
                          if (el) { el.style.height = '38px'; el.style.height = Math.min(el.scrollHeight, 120) + 'px' }
                        }}
                        onKeyDown={handleKeyDown}
                        onSend={send}
                        sendLabel="Send message"
                        disabled={loading || completed || declined || !opened}
                        /* Always beside the typing box, never missing; only disabled for the moment before the check-in has loaded (26 October 2026). */
                        onPlus={() => { if (groundId) setAttachOpen(o => !o) }}
                        plusOpen={attachOpen}
                        plusDisabled={completed || declined || !groundId}
                        plusMenu={groundId ? (
                          <>
                            {/* A photo first, because that is what the check-in asks for: "A photo of it is
                                enough." (check-in-end-card.txt). It is a real upload, and the server keeps it
                                private to whoever added it until they choose otherwise. */}
                            <label htmlFor="doc-upload"
                              title={`Accepted: ${ACCEPTED_UPLOADS.map(e => e.slice(1).toUpperCase()).join(', ')}`}
                              onClick={() => setAttachOpen(false)}
                            >
                              Add a photo or a document
                            </label>
                            <button
                              type="button"
                              onClick={() => { setAttachOpen(false); if (groundId) setPasteMode(true) }}
                              disabled={completed || declined}
                            >
                              Paste text
                            </button>
                          </>
                        ) : undefined}
                      />
                    </div>
                    {/*
                      AND A WAY BACK, WHICH THE BARE FRAME OTHERWISE HAS NONE OF.
                      "What a person now needs to login, is there a place to proceed to sign-in?" - there was
                      not. Accepting the link signed them in, and the page said nothing about it: no name, no
                      way to return on another device, no sign-in anywhere on screen. One line, under the
                      thing they are typing into, says all three.
                    */}
                  </div>
        )}
      >
          {/* From mount, not from the mutation: the transcript fetch sits behind a deliberate jitter of up to
              two seconds, and openSession.isPending cannot be true until after it, so every arrival opened on
              a blank screen. The jitter is gone (22 November 2026); the sentence still shows from mount. */}
          {openingNow && (
            /*
             * THE SAME "GROUNDWORK IS WRITING…" EVERY OTHER CHAT SHOWS (journey test, 12 October 2026).
             * "Check in yourself" opened this page at once, but the opener took 94 seconds to be
             * written, under "Opening your session…", which read as a page that had not opened. The
             * page is open; Groundwork is writing its first message. Same bubble, sentence and dots
             * as GroundworkIsWriting, kept as one status element so the slow-wait line below sits
             * inside it (the-page-says-what-it-is-doing.spec.ts).
             */
            <Bubble mine={false}>
              {openingLine && <p>{openingLine}</p>}
              <div role="status" aria-live="polite" className="gwui-writing">
                {isWriting}
                <WritingDots />
                {/* Said only once the wait is long enough to need explaining (U.8 review): opening a
                    session runs several model calls and can take up to a minute with nothing else on
                    screen, which read as a hang. */}
              </div>
            </Bubble>
          )}

          {completed && !declined && !bareFrame && groundId && (
            <section className="ds-card nl-finished" aria-label="Finished">
              <span aria-hidden className="nl-tick">✓</span>
              {anAnswerHasLanded ? (
                <p>
                  Done.{justFinished && user?.firstName ? ` Thanks, ${user.firstName}.` : ''} {myWorkHasIt.data ? 'Your report is ready in' : 'Your report is being written, and it will be in'}{' '}
                  <Link to={whereYourReportLives(groundId, checkInId)} className="ds-link">My work</Link>{myWorkHasIt.data ? '.' : ' when it is done.'}
                </p>
              ) : (
                <p>This check-in is closed. You gave no answers in it, so there is no report of yours from it.</p>
              )}
            {anAnswerHasLanded && myWorkHasIt.data && <Button to={whereYourReportLives(groundId, checkInId)}>Read your report</Button>}
              {msgs.length > 0 && <Button kind="quiet" onClick={() => setShowWhatWasSaid(v => !v)}>{folded ? 'Read what you said' : 'Hide what you said'}</Button>}
            </section>
          )}
          <div className="nl-said" hidden={folded}>
          {priorTurns.length > 0 && (
            <>
              {/* REVIEW ROUND 3, ITEM 7: A SENTENCE, NOT A DOT-JOINED FRAGMENT. */}
              <button type="button" className="ds-btn ds-btn-link nl-before" aria-expanded={showBefore} onClick={() => setShowBefore(v => !v)}>{showBefore ? 'Hide what you said before' : 'What you said before'}</button>
              <div className="nl-said" hidden={!showBefore}>
                {priorTurns.map(m => (
                  <Bubble key={`prior-${m.id}`} mine={m.role === 'PERSON'}>{nothingInternalReachesTheBubble(m.content)}</Bubble>
                ))}
              </div>
            </>
          )}
          {/*
            THE WAITING TREATMENT EXISTED AND THE BUBBLE THAT NEEDED IT DID NOT QUALIFY FOR IT.

            "As a participant I type and I don't know if my chat landed until seconds later." The
            message does appear at once, and so does an assistant bubble - carrying a literal "…",
            because the bouncing dots and the after-a-few-seconds explanation below are gated on
            `m.id === 'loading'` and the optimistic bubble is minted with its own id. So the one
            path a person actually takes got a static ellipsis, which reads as a rendering glitch,
            while the treatment written for exactly this sat one condition away.

            Matched on what the bubble IS rather than on which id it happens to carry.
          */}
          {displayedMsgs.map(m => (
            m.docAssessment ? (
              <AssessmentCard
                key={m.id}
                groundId={groundId ?? ''}
                docId={m.docAssessment.docId}
                docName={m.docAssessment.docName}
                assessment={m.docAssessment.assessment}
                onCorrected={(a) => setMsgs(v => v.map(msg => msg.id === m.id ? { ...msg, docAssessment: { ...msg.docAssessment!, assessment: a } } : msg))}
              />
            ) : m === displayedMsgs[0] && m.role === 'AI' && !isWaiting(m) ? (
              <FirstMessage key={m.id} text={nothingInternalReachesTheBubble(m.content)} typing={streamingId === m.id && displayedMsgs.length === 1} />
            ) : (
            <Bubble
              key={m.id}
              mine={m.role === 'PERSON'}
              opacity={isWaiting(m) ? 0.5 : 1}
            >
              {isWaiting(m) ? (
                /*
                 * "GROUNDWORK IS WRITING…", AND AFTER A FEW SECONDS WHAT THE WAIT MEANS.
                 *
                 * Ninety-nine of the hundred audited journeys waited longer than four seconds for
                 * a reply, and the answer to that doubt was people pressing send again — which
                 * used to put the same sentence in the record twice. `wrap={false}`: this turn
                 * already has its own enclosing `Bubble` (the one this content sits inside), so
                 * the indicator draws only its sentence and dots, not a second bubble around them.
                 */
                <GroundworkIsWriting wrap={false} />
              ) : nothingInternalReachesTheBubble(m.content)}
              {/* Only on the message still being typed, the last one: a new message cutting the typing short left the caret
                  blinking in the old one for the rest of the conversation (journey 2 run, 23 November 2026). */}
              {streamingId === m.id && m.id === displayedMsgs[displayedMsgs.length - 1]?.id && (
                <span className="gwui-ci-caret" />
              )}
            </Bubble>
            )
          ))}
          </div>
          {replyStillComing && <GroundworkIsWriting />}
          {/*
            PIECE 21: THE YES TO CAPTURE AN IDEA FOR THE TEAM (plan section 5 row 21; decision 96,
            item 10). The same gate as the suggested answers above: not while its words are still
            arriving, and not once the conversation has closed. "Yes, capture it" and "Not now" are
            sent the same way a suggested answer is - typed and sent, in the person's own words.
          */}
          {(() => {
            const last = displayedMsgs[displayedMsgs.length - 1]
            if (!last || last.role !== 'AI' || isWaiting(last) || streamingId !== null) return null
            if (loading || done || completed || declined || !opened) return null
            return <IdeaOffer offer={last.ideaOffer} onPick={pickSuggestion} />
          })()}
          {/*
            ANCHOR PIECES 26/27: A LEAVE OR SPENDING REQUEST OFFERED IN THE CHECK-IN (section 22;
            docs/answers-from-engine.md, "Anchor pieces 26 and 27"). Same gate as the idea offer
            above. Only one of `ideaOffer` and `requestOffer` ever rides on the same reply, so at
            most one of the two blocks here ever draws anything.
          */}
          {(() => {
            const last = displayedMsgs[displayedMsgs.length - 1]
            if (!last || last.role !== 'AI' || isWaiting(last) || streamingId !== null) return null
            if (loading || done || completed || declined || !opened) return null
            return <RequestOffer offer={last.requestOffer} onPick={pickSuggestion} />
          })()}
          {/*
            ANCHOR PIECES 26/27: WHAT THEIR YES OPENS. Served on the reply that follows their yes -
            the spec's sentence, and, while the suite is on, a button to the suite's own request
            form (Leave or Payment Requests), filled in from what was read in their own words.
            Nothing is sent for them; the button only opens the form.

            STAYS ON THE DONE STATE (screen fault 5). The reply that closes the check-in can be the
            very same reply that carries `openTheRequest` - the form is the person's only way to
            reach the request, so hiding it once `done` stranded them with no way to ask for leave or
            spending after the conversation that offered it. `RequestOffer` just above (the yes/no
            question itself) is a different thing and stays hidden once done: answering it is a
            question, not a path to a form, and the conversation that could hear "yes" or "no" has
            already closed.
          */}
          {(() => {
            const last = displayedMsgs[displayedMsgs.length - 1]
            if (!last || last.role !== 'AI' || isWaiting(last) || streamingId !== null) return null
            if (loading || completed || declined || !opened) return null
            return <OpenTheRequest open={last.openTheRequest} replyText={last.content} />
          })()}
          {/*
            THE END CARD (check-in-end-card.txt). Finishing never happens on its own: the engine
            closing the conversation brings up this card, and only "That’s right, finish" finishes.
            "That’s not right" on a line goes back to the conversation with that line quoted, where they say what is wrong in
            their own words; the card comes back on the next close.
          */}
          {done && !completed && !declined && (
            <TheEndCard
              engine={endCard}
              beingWritten={cardIsBeingWritten}
              nextOpens={whenTheNextOneOpens(myStatus.data?.checkIns, checkInId, undefined, myStatus.data)}
              finishing={complete.isPending}
              /*
                HALF A MINUTE OF "SAVING…" READS AS A HANG. W8-16. Completing runs two model calls
                before it answers - scoring the account, then pulling the record entries out of it -
                so the wait says what is happening.
              */
              whileFinishing={<SlowStep steps={CLOSING_STEPS} />}
              onFinish={() => complete.mutate(pausedEarly)}
              onChange={(line) => { setDone(false); if (line) setInput(`${aCorrectionOf(line)} `); requestAnimationFrame(() => taRef.current?.focus()) }}
            />
          )}
          {/* ONE CONVERSATION A WEEK (the Busara brief): this one is over, and it goes on to their next check-in this week. */}
          {(done || completed) && !declined && nextThisWeek && (
            <p className="ds-text-body">
              You also have “{nextThisWeek.label}” to answer this week.{' '}
              <Link className="ds-link" to={whereAConversationLives(nextThisWeek.checkInId, nextThisWeek.groundId)}>Go on to it now</Link>.
            </p>
          )}
          {/*
            THE TARGETS YOU GAVE, AT THE END OF YOUR OWN CHECK-IN (Hafsah, 18 October). Once the lead has finished, the targets read
            from her words wait here as one card, for her to confirm or correct before they go on record. The server holds them back
            only on a sales check-in with Release 1's sales board on, so with it off nothing shows here.
          */}
          {completed && groundId && (ground.data as any)?.viewerIsInitiator && (
            <WaitingForYouToConfirm groundId={groundId} lookAgain onlyTheTargetsYouGave />
          )}
          {/* THE END, SAID BY GROUNDWORK IN THE CONVERSATION (Hafsah, 15 November): the last line says where the report is, with a plain link, in place of a pop-up with Close. */}
          {/* The one question from a team update's link ends here too: the answer landed, where the report goes, and when the next one opens. */}
          {justFinished && completed && !declined && bareFrame && groundId && (
            <Bubble mine={false}><TheReportIsComing groundId={groundId} /></Bubble>
          )}
          {/* On every visit to a finished conversation, not only the moment it finished (journey 2, 23 November 2026): reopened later,
              it otherwise ended on "Below is what I wrote down" with nothing below it and no way to the report. Thanks only once. */}
          {/* READ FROM WHAT IS STORED (D-03-12, D-08-04): "Done. Your report is being written" went to a lead who had said nothing in the
              check-in. With no answer of theirs stored there is no report of theirs to write, and the line says so. */}
          {/* THE END OF A SESSION (fix list, item 5): the next one can be answered on WhatsApp. Only where the server serves the way to connect. */}
          {/* Said once, at the end of a person's first check-in, and only where the server offers it (it never offers it to somebody who has already written from their WhatsApp number). Audit of the check-in pages, row 30. */}
          {(done || completed) && !declined && sessionNumber <= 1 && connectWhatsApp && (
            <CheckInOnWhatsApp link={connectWhatsApp.link} label={connectWhatsApp.says} testId="check-in-on-whatsapp-next-time" />
          )}
          {/* Manual fallback: "done" flips on the AI's close marker, or when the
              person asked to finish and the reply asked nothing (closesInOtherWords
              on the backend). A closing reply can still miss both, which would
              leave no way to complete. Once there's a real record built,
              offer a manual path - the backend's own readiness gate is the
              actual authority and returns a clear message if it's too early. */}
          {/* COUNT WHAT LANDED, NOT WHAT WAS TYPED.
              This counted every PERSON message on screen, including the ones
              echoed locally on send. So a dropped send inflated the count, this
              offered "Complete session", and the server then refused it: "a few
              more exchanges are needed before this check-in can close". The
              person is invited to finish and immediately turned down.
              Seen four times in one twelve-session run. Only messages the server
              has acknowledged are counted now, so the offer never appears on the
              strength of an echo that never landed.

              THE THRESHOLD IS THE SERVER'S OWN FLOOR (`mayCompleteAfter`), NOT A NUMBER OF ITS
              OWN (restored, U.8 end-of-module suites - `one-floor-not-two.spec.ts`). U.8's fourth
              review tried offering from the first landed answer always, reasoning that the
              engine's closing message and its own completion gate can disagree on the same
              session (request 47) - but that rule exists precisely so the engine, the server's
              refusal, and this offer never disagree about when finishing is allowed: a live
              check-in has deadlocked with the composer disabled, the session read as over, and
              the server refusing to close it, exactly when two sources of truth about the floor
              drifted apart. Removing the gate here recreated that shape from the other side. The
              refusal below still hands the composer back in plain words on an early press either
              way - that part of the fourth review's fix stands - but the offer itself now waits
              for the one floor everybody reads. */}
          {declined && (
            <Bubble mine={false}><p>Skipped. The report will say so.</p></Bubble>
          )}

          {confirmingDecline && !declined && (
            <div className="ds-card">
              <p className="ds-text-card">Skip this check-in? The report will say you skipped it.</p>
              <div className="ds-actions">
                <Button kind="primary" onClick={() => decline.mutate()} disabled={decline.isPending}>
                  {decline.isPending ? 'Recording…' : 'Yes, skip it'}
                </Button>
                <Button kind="quiet" onClick={() => setConfirmingDecline(false)}>Keep going</Button>
              </div>
            </div>
          )}

          {/* The way to say no is "Skip this one" before any answer has landed, in the header: the confirm above asks first. */}

      </ConversationCard>

      </div>

      {/* Paste text overlay */}
      {/* zIndex 9100, ABOVE THE FLOATING HELP BUTTON, which is fixed at 8000.
          These sheets were at 50. At 375px each one asks for text in a box that
          runs the full width, and the "?" button sat directly on top of its right
          edge - over a field somebody is being asked to type in. Found the first
          time any run drove the participant path at a phone width, which is what
          that was for. */}
      {pasteMode && (
        <div className="ds-sheet-over">
          <div className="ds-sheet" role="dialog" aria-label="Paste text">
            <h2 className="ds-text-card">Paste text</h2>
            {/*
              U.8 REVIEW: "Slack thread" AND "THE TOOL" ARE WORK JARGON, AND THE PANEL NEVER SAID
              WHAT THE UPLOAD MODAL RIGHT NEXT TO IT ALREADY SAYS - that this starts private, the
              same as a photo or a document (see the upload label below "Add a photo or a
              document"). Pasted text goes up through the same upload endpoint as a file
              (documentsApi.upload), so it already gets the same OWN-by-default privacy
              (who-can-see-a-document.ts); this only makes the panel say so.
            */}
            <p className="ds-text-secondary">Paste an email, a message or your notes. It starts private to you.</p>
            <label htmlFor="paste-label" className="ds-text-secondary">What is it? You can skip this.</label>
            <input
              id="paste-label"
              value={pasteLabel}
              onChange={e => setPasteLabel(e.target.value)}
              className="ds-composer-field"
            />
            <textarea autoFocus
              aria-label="Your text"
              placeholder="Paste your text here…"
              value={pasteText}
              onChange={e => setPasteText(e.target.value)}
              className="ds-composer-field ds-sheet-tall"
            />
            <div className="ds-actions">
              <Button onClick={submitPaste} disabled={!pasteText.trim() || uploadDoc.isPending}>
                {uploadDoc.isPending ? 'Adding…' : 'Add it'}
              </Button>
              <Button kind="quiet" onClick={() => { setPasteMode(false); setPasteText(''); setPasteLabel('') }}>Cancel</Button>
            </div>
          </div>
        </div>
      )}

      {/* Doc context overlay */}
      {/* Same z-index correction as the paste sheet above: both were at 50,
          under the fixed help button at 8000. */}
      {docContextMode && pendingDoc && (
        <div className="ds-sheet-over">
          <div className="ds-sheet" role="dialog" aria-label={pendingDoc.name}>
            <h2 className="ds-text-card">{pendingDoc.name}</h2>
            <p className="ds-text-secondary">What does it show? One line is enough; you can skip it.</p>
            <textarea autoFocus
              aria-label="What does it show?"
              value={docContext} onChange={e => setDocContext(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitDocWithContext() } }}
              className="ds-composer-field"
            />
            <div className="ds-actions">
              <Button onClick={submitDocWithContext} disabled={uploadDoc.isPending}>
                {uploadDoc.isPending ? 'Adding…' : 'Add to check-in'}
              </Button>
              <Button kind="quiet" onClick={() => { setDocContextMode(false); setPendingDoc(null) }}>Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
    </InTheDesignSystem.Provider>
    </TheDirectMorning>
  )
}
