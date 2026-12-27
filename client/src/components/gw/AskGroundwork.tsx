import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { askApi, type AskBlock, type AskReply, type AskTurn, type TextBlock, type ClaimBlock, type ProposalBlock, type PickerBlock, type NextStepBlock } from '@/api/ask'
import { anOldAskAnswerReadsProperly } from '@/lib/an-old-ask-answer-reads-properly'
import { documentsApi } from '@/api/documents'
import { groundsApi } from '@/api/grounds'
import { UPLOAD_ACCEPT_ATTR } from '@/lib/what-you-can-upload'
import { whatTellsItApart } from '@/lib/tell-apart-the-same-name'
import { theAssistantsTitle, theAssistantsCaption } from '@/lib/ask-name'
import { useAuthStore } from '@/stores/auth'
import { whatWentWrong, whyYouCannotSeeThis } from '@/pages/report/why-you-cannot-see-this'
import { ProofMark } from './ui/ProofMark'
import { ChatBar } from './ui/ChatBar'
import { GroundworkIsWriting } from './ui/GroundworkIsWriting'
import { STILL_READING_WHAT_YOU_WROTE } from '@/lib/opening-is-slow'
import { whatTheServerSaid } from '@/lib/what-the-server-said'

/** What the Context page already says while a document's read has not landed yet (AddADocument.tsx). */
const STILL_READING = 'Reading it now.'
/** Recognised by Ask Groundwork whichever of the two upload routes sent it (docs/answers-from-engine.md,
    30 September, "a document's numbers, said back through Ask Groundwork"). */
const SAID_AFTER_UPLOAD = "I've uploaded it."
/** The picker's target when the document is for the whole organisation, not a check-in (the server's FOR_THE_ORGANISATION). */
const FOR_THE_ORGANISATION = 'organisation'
/** The picker's target when the file is for a report they asked for (the server's REPORT_ON_REQUEST_KIND, S8). */
const FOR_THE_REPORT = 'report_on_request'
/** The picker's target when the "+" beside the message box opened it: the file is chosen first, and Ask decides where it goes. */
const CHOSEN_FIRST = 'chosen-first'
/** While an answer that could not be made at once is owed (the server's notReached), the words WhatsApp reads in the same wait. */
export const GIVE_ME_A_MOMENT = 'Give me a moment.'
/** Said once the check-backs stop with the answer still owed. It is kept, and is here the next time Ask opens. */
export const STILL_OWED = 'Your answer is taking longer than usual. It will be here the next time you open Ask.'

/**
 * THE ANSWER TO A QUESTION KEPT FOR LATER, FROM THE TURNS GET /ask SERVES (channels month, R8-2): the answer after the latest time they
 * asked it. Null while it is still owed.
 */
export function theLateAnswerTo(question: string, turns: { from: 'you' | 'groundwork'; says: string }[]): string | null {
  let asked = -1
  turns.forEach((t, i) => { if (t.from === 'you' && t.says.trim() === question.trim()) asked = i })
  if (asked < 0) return null
  const answer = turns.slice(asked + 1).find((t) => t.from === 'groundwork')
  return answer?.says ?? null
}
/**
 * THE REPORTS THAT CAME AFTER "I AM WRITING THE REPORT NOW" (the 19 December demo run, issue 10; the 21 December demo run, F2.8; recording 15,
 * F2.8). A report is said in this chat when it is ready, minutes later, and the server says which line it answers (`answers`, the id the
 * writing line was kept under). `writing` is the id of every writing line still waiting; this gives the reports that answer them, in order.
 */
export function theReportsThatCameAfter(writing: string[], turns: AskTurn[]): AskTurn[] {
  return turns.filter((t) => !!t.answers && writing.includes(t.answers))
}
/** The history as it reads: each turn said later sits under the turn it answers, after any said under it before; the rest in time order. */
export function eachUnderWhatItAnswers(turns: AskTurn[]): AskTurn[] {
  const ids = new Set(turns.map((t) => t.id))
  const placed = turns.filter((t) => !(t.answers && ids.has(t.answers)))
  for (const t of turns) {
    if (!(t.answers && ids.has(t.answers))) continue
    let at = placed.findIndex((p) => p.id === t.answers)
    while (at + 1 < placed.length && placed[at + 1].answers === t.answers) at += 1
    placed.splice(at + 1, 0, t)
  }
  return placed
}
/**
 * WHERE THE CONVERSATION SCROLLS TO when something new is said: its newest line, unless the newest answer is taller than the box, when the
 * box opens at that answer's first line (recording 21, F3.7: Fatima's long snapshot opened at its end, its first lines out of sight under the
 * page's header). `newestAnswer` is where that answer starts in the box's scroll, and how tall it is.
 */
export function whereTheConversationScrollsTo(b: { scrollHeight: number; clientHeight: number; newestAnswer: { top: number; height: number } | null }): number {
  const a = b.newestAnswer
  return a && a.height > b.clientHeight ? Math.max(0, a.top - 8) : b.scrollHeight
}
/** What the "+" says to Ask once a file is chosen: the same words a person could type (Hafsah, 15 October). */
export const ADDING_A_FILE = 'I want to add a document.'
export const ADDING_A_FILE_FOR_EVERYONE = 'I want to add a document for the whole organisation.'

/**
 * THE NAME AND CAPTION, BEFORE `GET /ask` HAS ANSWERED (screen fault 5d). Loading, or held up by
 * a 429, the panel already knows both from the signed-in person's own profile: "[first name]'s
 * assistant" and "Helps you navigate your [organisation] Desk." (Hafsah's standards, 2 November
 * 2026), the same words the server serves (api/src/modules/assistant/ask-name.ts), so nothing
 * changes when the request lands.
 */


/**
 * ASK (D1, U.14): the panel beside every page on a computer, and #/chat on a phone. Named for the
 * organisation on every screen (decision 100, docs/ask-definition.md) - "Ask Baridi", "Ask
 * Groundwork" only where there is no organisation yet.
 *
 * WHAT IS SERVED, EXACTLY AS IT ARRIVES (`GET /ask`, docs/answers-from-engine.md, "Request 153"):
 * `askName`, the caption and the one line under it (`caption`, `addLine`), the greeting
 * (`welcome`, once, then `null`), and the starter questions (`starters`). What Ask answers is the
 * assistant's own, drawn as it comes; this adds nothing to what it says. Your questions are served
 * to you alone, and a request is done only after you say yes to it: both are the server's rules
 * (api/src/modules/ask), not this screen's.
 *
 * ASK COVERS THE WHOLE ORGANISATION AND YOUR OWN WORK BY DEFAULT (decision 100, request 153 part
 * two). A check-in is an optional focus you may pick from "About"; it is never what Ask is about -
 * see the default-focus logic a little further down (`aboutId`).
 *
 * ADDING A DOCUMENT THROUGH THIS PANEL (decision 50, docs/answers-from-engine.md, 30 September). The
 * assistant's `next_step` block with `kind: 'upload_a_document'` opens the same file picker and the
 * same upload route the Context page uses, so the file arrives private to the person exactly as it
 * would from there. Nothing is sent to say the upload happened until the document's own background
 * read has had a chance to land - see `pollNumbersWaiting` below.
 */

/**
 * The check-in the page is about, from its address, so the panel opens on it.
 *
 * Exported for AppShell.tsx's own use (B-224): on a phone, "Ask" navigates away to `/chat` rather
 * than opening a drawer beside the page that is still showing - so whatever this would have read
 * from the page's own address has to be read and carried across before that navigation happens, or
 * it is lost. See AppShell's phone redirect, just above where `/chat` is reached.
 */
export function checkInOnThisPage(pathname: string): string | null {
  const m = pathname.match(/^\/grounds\/([^/?#]+)/)
  return m ? m[1] : null
}

/* `fileTaken`: this reply's "Choose a file" was already answered by the file chosen with the "+", so it is not drawn again. */
type Said = { from: 'you'; says: string } | { from: 'groundwork'; reply: AskReply; fileTaken?: boolean }

const isText = (b: AskBlock): b is TextBlock => b.type === 'text' && typeof b.body === 'string'
const isClaim = (b: AskBlock): b is ClaimBlock => b.type === 'claim' && typeof b.says === 'string'
const isProposal = (b: AskBlock): b is ProposalBlock =>
  b.type === 'proposal' && typeof b.proposalId === 'string' && typeof b.summary === 'string'
const isPicker = (b: AskBlock): b is PickerBlock => b.type === 'picker' && Array.isArray(b.options)
/* Only a page inside the product: a path the assistant names is followed, a web address is not. */
const isNextStep = (b: AskBlock): b is NextStepBlock =>
  b.type === 'next_step' && typeof b.href === 'string' && b.href.startsWith('/') && !b.href.startsWith('//') && typeof b.label === 'string'
/** The one next step this panel performs itself rather than sending somebody to a page: the file
    picker, on the check-in named by `id` (decision 50). */
const isUploadStep = (b: NextStepBlock): b is NextStepBlock & { id: string } =>
  b.kind === 'upload_a_document' && typeof b.id === 'string'

/**
 * THE CHECK-IN THE UPLOAD BELONGS TO. `id` on this block is the assistant's own session id, not the
 * check-in's - uploading there 404s, because the document route reads a check-in's id, not a
 * session's. `context.groundId` is the check-in's own id, put there for the "I've uploaded it."
 * message that follows; the upload itself was still going to the wrong address. Falls back to `id`
 * only when there is no `context` at all, so an older reply without it still uploads somewhere.
 */
const uploadGroundId = (b: NextStepBlock & { id: string }): string =>
  (typeof b.context?.groundId === 'string' && b.context.groundId) || b.id

/* A bubble in the conversation (blocks.css): yours on the right in ink, Groundwork's on the left. */
const bubble = (mine: boolean): string => (mine ? 'ds-bubble ds-bubble-me' : 'ds-bubble ds-bubble-them')
const chip = 'ds-chip'

/*
 * EACH OF GROUNDWORK'S MESSAGES IS ONE GROUP (the 21 December demo run, F2.8). A long answer is drawn as one bubble a paragraph, so a report
 * that finished while Hajiya Fatima was answering the next outline ran straight on from the outline's last bubble, and the two read as one
 * message. Each message is drawn as one group (.ds-chat-turn, blocks.css), and one that follows another of Groundwork's, as a report that
 * lands later does, opens under a rule.
 */
/**
 * ONE MESSAGE, ONE BUBBLE (recording 15, F2.8). A long answer was drawn a paragraph a bubble, so a three-section outline came as a column of
 * one-line bubbles. Each message is one bubble, and its paragraphs keep their breaks (white-space, blocks.css).
 */
function GroundworksWords({ text }: { text: string }) {
  return <p className={bubble(false)}>{text}</p>
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * POLLS THE CHECK-IN'S OWN DOCUMENT LIST (the same route the Context page reads) until the document
 * just uploaded has numbers waiting on a yes, or the time given has passed - the rule decided in
 * docs/answers-from-engine.md, 30 September, "a document's numbers, said back through Ask Groundwork":
 * the upload's own response always says `numbersWaiting: 0`, because the read runs in the background
 * after it answers, so sending "I've uploaded it." straight away would usually find nothing.
 */
export async function pollNumbersWaiting(
  checkInId: string,
  docId: string,
  intervalMs: number,
  timeoutMs: number,
): Promise<number> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    try {
      const docs = await documentsApi.list(checkInId)
      const doc = docs.find((d) => d.id === docId)
      const n = doc?.holds?.waiting?.length ?? 0
      if (n > 0) return n
    } catch {
      /* Kept trying until the deadline; a document that briefly fails to list is not "no numbers". */
    }
    if (Date.now() >= deadline) return 0
    await wait(intervalMs)
  }
}

/**
 * `initialMessage`: a question typed somewhere else - the board's own Ask bar (U.10 item 8) - asked
 * the moment this panel opens, once, rather than left sitting in a draft the person has to press
 * Ask on again. Consumed once (`sentRef`) so re-opening the panel later, or a re-render, never
 * re-sends it.
 */
export function AskGroundwork({
  onClose, initialMessage, onSentInitialMessage,
  initialOpenedFromGroundId, onSentInitialOpenedFrom,
  aboutGroundId,
  /* Real values in the product; a test hands in small ones so it does not wait a minute. */
  pollIntervalMs = 2000, pollTimeoutMs = 60_000,
  /* How often an owed answer is checked for, and for how long (the sweep that answers it runs every minute). */
  owedIntervalMs = 15_000, owedForMs = 10 * 60_000,
  /* And a report being written, for as long as a long one takes. */
  reportForMs = 30 * 60_000,
}: {
  onClose?: () => void
  initialMessage?: string | null
  onSentInitialMessage?: () => void
  /**
   * DECISION 65: set only when the panel was opened from a check-in's own Context and resources
   * page or setup. The panel's first message is sent empty, with this check-in's id and
   * `openedFrom: "check_in_setup"`; every later message in the same opening carries both too.
   */
  initialOpenedFromGroundId?: string | null
  onSentInitialOpenedFrom?: () => void
  /**
   * B-210: the check-in this panel should open already focused on, for a caller that is not
   * itself a page living at `/grounds/:id` or `/checkin/:id` - the Ask page opened from
   * `/chat?about=<id>`. The same rule `here` already follows below: it only takes effect once
   * this check-in is confirmed to be one the reader may see (the caller passes `null` otherwise).
   */
  aboutGroundId?: string | null
  pollIntervalMs?: number
  pollTimeoutMs?: number
  owedIntervalMs?: number
  owedForMs?: number
  reportForMs?: number
}) {
  const location = useLocation()
  const user = useAuthStore(s => s.user)
  const isAnAdmin = user?.role === 'ADMIN'
  const orgName = (user as any)?.organization?.name?.trim() || user?.organizationName || ''
  const page = useQuery({ queryKey: ['ask'], queryFn: askApi.mine })
  /*
   * B-112: `GET /ask` FAILING, OR STILL LOADING, USED TO READ IDENTICALLY TO "YOU MAY NOT ASK" -
   * the composer is gated on `page.data?.canAsk`, and a failed or slow fetch leaves `page.data`
   * undefined, so the whole question box vanished with nothing on screen to say why. Only the
   * name, the caption and the flag that turns the box off come from this payload at all (the
   * name and caption already fall back to a fixed default, above); the flag is the one thing
   * that cannot be guessed, so a failed load assumes the box still works rather than hiding it -
   * `POST /ask` and `/ask/answer` enforce who may ask on their own (ask.service.ts), so a wrong
   * guess here is caught there, not silently allowed. "About", the starters and the greeting are
   * the extras this payload also carries; they simply wait for a load that lands.
   */
  const askSettled = !page.isLoading
  const askOk = askSettled && (page.isError ? true : !!page.data?.canAsk)
  /*
   * ONE SENTENCE FOR EVERY WAY THIS LOAD CAN FAIL, NOT ONE PER STATUS CODE. `whyYouCannotSeeThis`
   * is written for a record that either opened or did not ("this record could not be opened"),
   * which reads oddly for a question box that keeps working regardless - there is no "it" that
   * failed to open here, only an extra that has not arrived yet. `canRetry` is still worth
   * keeping: a 401 (signed out) is the one case retrying this alone cannot fix.
   */
  /* Who sees the "+": a lead who may add context (served as `addsContext`), or an admin of the organisation. */
  const mayAddAFile = askOk && (!!page.data?.addsContext || isAnAdmin)
  const askWhy = page.isError ? whyYouCannotSeeThis(whatWentWrong(page.error)) : null
  /* The check-in the page is about, from its address, so the panel opens on it. Or, for the Ask
     page itself (`/chat?about=`), the id its caller confirmed the reader may see (B-210). */
  const here = aboutGroundId ?? checkInOnThisPage(location.pathname)
  /*
   * WHEN THE PAGE'S OWN CHECK-IN IS NOT ONE THE ASKER RUNS OR TAKES PART IN, BUT THEY MAY STILL
   * READ IT - an admin of its organisation, opening the panel on somebody else's check-in's page.
   * `askApi.mine`'s "About" only lists check-ins the asker runs or takes part in (ask.service.ts,
   * whatItMayBeAbout), so an admin on "Sales team, Q3" whose own check-ins are three others got a
   * panel that defaulted to one of those three, and anything they typed acted on that one instead of
   * the check-in they were actually reading. `/grounds` already lists every check-in a reader may
   * read, admin or not (groundsAViewerMayList - the same rule the sidebar's own list uses), so if the
   * page's check-in shows up there, the reader may read it, and it is added to "About" here and
   * chosen by default. Only ever fetched when "About" does not already have this check-in on it.
   * This is a screens-owned route (grounds, not ask or assistant); if it should instead come from
   * the engine's own /ask, that is a question for the engine workspace.
   */
  const needsWiderAbout = !!here && !!page.data && !(page.data.about ?? []).some((g) => g.id === here)
  const grounds = useQuery({ queryKey: ['grounds'], queryFn: groundsApi.list, enabled: needsWiderAbout })
  const about = useMemo(() => {
    const base = page.data?.about ?? []
    if (!here || base.some((g) => g.id === here)) return base
    const found = (grounds.data ?? []).find((g) => g.id === here)
    return found ? [...base, { id: found.id, label: found.label }] : base
  }, [page.data, here, grounds.data])
  /*
   * WALKTHROUGH PASS 2, ITEM 7: TWO CHECK-INS ON "ABOUT" CAN SHARE A LABEL. The engine's own
   * `/ask` serves only `id`/`label` for this list, so this reads when each one started from the
   * grounds list (same query the sidebar and YouPage already make), the same way those tell two
   * same-labelled check-ins apart.
   */
  const allGrounds = useQuery({ queryKey: ['grounds'], queryFn: groundsApi.list })
  const aboutWithDates = useMemo(() => {
    const startOf = new Map((allGrounds.data ?? []).map((g) => [g.id, { startsAt: g.startsAt, createdAt: g.createdAt }]))
    return about.map((g) => ({ id: g.id, label: g.label, ...startOf.get(g.id) }))
  }, [about, allGrounds.data])
  const [chosen, setChosen] = useState<string | null>(null)
  /* Decision 65: set once, from `initialOpenedFromGroundId`, for the life of this opening - every
     message sent while it is set carries this check-in's id and `openedFrom: "check_in_setup"`. */
  const [openedFromGroundId, setOpenedFromGroundId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [said, setSaid] = useState<Said[]>([])
  const [answered, setAnswered] = useState<Set<string>>(new Set())
  const [sending, setSending] = useState(false)
  /* True once a reply has been outstanding long enough for somebody to start doubting it - the
     check-in conversation's own four seconds (ChatPage.tsx, opening-is-slow.ts). */
  const [waitedAWhile, setWaitedAWhile] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  /* A question whose answer could not be made at once (notReached): checked back for until its answer lands, then never again. */
  const [owed, setOwed] = useState<{ question: string; gaveUp: boolean } | null>(null)
  /* The reports being written: the id of the line said as each started, oldest first, looked for until each report lands. Something said after it does not stop the look. */
  const [writing, setWriting] = useState<string[]>([])
  /* Set the moment a file is chosen, cleared once "I've uploaded it." has been sent (or the
     upload itself failed). Drawn as its own line, in the Context page's own words. */
  const [reading, setReading] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const sentInitial = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  /* The check-in the file just chosen belongs to - uploaded to, polled, and said "I've uploaded
     it." about afterwards, all the same one (see uploadGroundId). Set when the button is pressed,
     read when the file picker returns. */
  const uploadTarget = useRef<string | null>(null)

  /*
   * REQUEST 153, PART TWO: ASK COVERS THE WHOLE ORGANISATION AND YOUR OWN WORK BY DEFAULT. A
   * check-in is an optional focus you may pick; it is never what Ask is about. So the default is
   * no check-in at all (`''`, sent as no `groundId`) - never the first one on the list, which is
   * what the Company page's two buttons used to open onto before this (docs/answers-from-engine.md,
   * "There is nothing new to call. It already works this way").
   *
   * THE ONE EXCEPTION: a page that is itself about a check-in (`here`) opens the panel already
   * focused on it, so asking about "this check-in" on its own board needs no extra step. Picking
   * a check-in, or picking "The whole organisation and your work" (`''`) from "About", overrides
   * that and is remembered for the rest of the time the panel stays open (`chosen`, `null` until
   * the person has chosen anything).
   */
  const isMine = (id: string | null): id is string => !!id && about.some((g) => g.id === id)
  const aboutId = chosen !== null
    ? (isMine(chosen) ? chosen : '')
    : (isMine(here) ? here : '')

  /* Opens on the newest answer, earlier ones included once they load (26 October 2026: it opened on the oldest). */
  const earlierTurns = page.data?.turns?.length ?? 0
  /* Only the conversation scrolls to its newest line, never the page around it (20-day run, D-027): scrollIntoView also scrolled the
     phone's page, so Chat's box sat half off the top with the lower half of the screen empty. */
  useEffect(() => {
    const body = end.current?.closest('.ds-chat-body') as HTMLElement | null
    if (!body) return
    const turns = body.querySelectorAll('.ds-chat-turn')
    const last = turns[turns.length - 1] as HTMLElement | undefined
    /* While nothing is being sent or read, the last answer is the newest thing said. */
    const newest = last && !sending && !reading
      ? { top: body.scrollTop + last.getBoundingClientRect().top - body.getBoundingClientRect().top, height: last.getBoundingClientRect().height }
      : null
    body.scrollTop = whereTheConversationScrollsTo({ scrollHeight: body.scrollHeight, clientHeight: body.clientHeight, newestAnswer: newest })
  }, [said.length, reading, sending, earlierTurns])

  useEffect(() => {
    if (!sending) { setWaitedAWhile(false); return }
    const t = setTimeout(() => setWaitedAWhile(true), 4000)
    return () => clearTimeout(t)
  }, [sending])

  /*
   * AN ANSWER OWED IS SHOWN WHEN IT LANDS (channels month, R8-2). When the answer could not be made at once, the server keeps the
   * question and answers it a minute or two later; the panel showed it only after a reload. It now reads its own turns again (GET /ask)
   * every so often while the answer is owed, and stops the moment it lands, when something new is said, when the panel closes, or after
   * `owedForMs`, when it says the answer will be here next time.
   */
  useEffect(() => {
    if (!owed || owed.gaveUp) return
    let stopped = false
    const until = Date.now() + owedForMs
    const look = async () => {
      if (stopped) return
      const turns = await askApi.mine().then((p) => p.turns ?? []).catch(() => [])
      if (stopped) return
      const answer = theLateAnswerTo(owed.question, turns)
      if (answer) {
        setSaid((s) => [...s, { from: 'groundwork' as const, reply: { blocks: [{ type: 'text', body: anOldAskAnswerReadsProperly(answer) }], composedBy: 'model', lane: 'answered_later' } }])
        setOwed(null)
        return
      }
      if (Date.now() >= until) { setOwed({ ...owed, gaveUp: true }); return }
      timer = setTimeout(look, owedIntervalMs)
    }
    let timer = setTimeout(look, owedIntervalMs)
    return () => { stopped = true; clearTimeout(timer) }
  }, [owed, owedIntervalMs, owedForMs])

  /* THE REPORT IS SHOWN WHEN IT IS WRITTEN (the 19 December demo run, issue 10): web Ask showed only "I am writing the report now" until a reload.
     Each report is shown as it lands, and the look goes on until every report asked for has (the 21 December demo run, F2.8). */
  useEffect(() => {
    if (!writing.length) return
    let stopped = false
    const until = Date.now() + reportForMs
    const look = async () => {
      if (stopped) return
      const turns = await askApi.mine().then((p) => p.turns ?? []).catch(() => [])
      if (stopped) return
      const landed = theReportsThatCameAfter(writing, turns)
      if (landed.length) {
        /* Each report sits under the "I am writing it" line it answers, by that line's id, not under whatever was asked since (recording 15, F2.8). */
        setSaid((s) => landed.reduce((acc, report) => {
          const at = acc.findIndex((x) => x.from === 'groundwork' && x.reply.comesLater === report.answers)
          const turn = { from: 'groundwork' as const, reply: { blocks: [{ type: 'text' as const, body: anOldAskAnswerReadsProperly(report.says) }], composedBy: 'model' as const, lane: 'answered_later' } }
          return at < 0 ? [...acc, turn] : [...acc.slice(0, at + 1), turn, ...acc.slice(at + 1)]
        }, s))
        setWriting((w) => w.filter((id) => !landed.some((r) => r.answers === id)))
        return
      }
      if (Date.now() >= until) { setWriting([]); return }
      timer = setTimeout(look, owedIntervalMs)
    }
    let timer = setTimeout(look, owedIntervalMs)
    return () => { stopped = true; clearTimeout(timer) }
  }, [writing, owedIntervalMs, reportForMs])

  /*
   * ONLY THE NEWEST WAITING PROPOSAL CAN BE ANSWERED (decision 50). Once a newer one arrives, an
   * older one shows no buttons at all - pressing them would only earn a 409, and the person cannot
   * tell which proposal is still live by looking at it, so the screen decides for them.
   */
  /*
   * The buttons are drawn once, on the newest place it is said (D-16-R8-03): a say-back said again after a change carries the same
   * proposal, and the first one kept its buttons beside the second. A say-back the server says still waits (`sayBack`) is the first
   * place, under the earlier answers, so its buttons are there again after they go to Today and come back.
   */
  const waitingSayBack = page.data?.sayBack ?? null
  const latestProposalAt = useMemo(() => {
    let last: string | null = waitingSayBack ? 'waiting' : null
    /* Only while the reply that asks is the newest: a later reply answered it, whether the yes was pressed or typed (recording 18,
       F4.F1.4: Abubakar typed "Yes.", the change was made, and Yes and No stayed live above it). */
    said.forEach((s, i) => {
      if (s.from !== 'groundwork') return
      last = null
      s.reply.blocks.forEach((b, j) => { if (isProposal(b)) last = `${i}-${j}` })
    })
    return last
  }, [said, waitingSayBack])

  /*
   * ONLY THE NEWEST REPLY'S OPTION BUTTONS CAN BE PRESSED - the same reasoning as a proposal's Yes
   * and No above: once a newer reply has arrived, an older one's picker chips stayed clickable
   * forever, with nothing on screen to say they no longer reflected where the conversation was.
   */
  const latestGroundworkIndex = useMemo(() => {
    let last = -1
    said.forEach((s, i) => { if (s.from === 'groundwork') last = i })
    return last
  }, [said])

  async function send(message: string, how: () => Promise<AskReply>, clearDraft: boolean) {
    setSending(true)
    setProblem(null)
    /* Something new said moves on from an owed answer: the server leaves a question they have moved on from. */
    setOwed(null)
    /* Their own message is on screen from the moment it is sent, with the sign of work under it, never only once the reply comes (fix round
       30, D-03-R29-02: Moses's message was gone for the eight minutes his reply took). The very first message of a check-in-setup opening is
       sent empty, read as "start": there is nothing of the asker's own to show for that one. */
    const mine = message ? { from: 'you' as const, says: message } : null
    if (mine) setSaid((s) => [...s, mine])
    if (clearDraft) setDraft('')
    try {
      const reply = await how()
      /* An answer owed is shown when it lands, below. */
      if (!reply.notReached) setSaid((s) => [...s, { from: 'groundwork' as const, reply }])
      if (reply.notReached && message) setOwed({ question: message, gaveUp: false })
      const line = reply.comesLater
      if (line) setWriting((w) => [...w, line])
    } catch (e: unknown) {
      /* Not sent: the message comes off the screen and goes back in the box. */
      if (mine) setSaid((s) => s.filter((x) => x !== mine))
      if (clearDraft) setDraft(message)
      setProblem(whatTheServerSaid(e, 'That did not send. What you wrote is still here, so you can try again.'))
    } finally {
      setSending(false)
    }
  }

  const ask = (message: string, clearDraft = false, groundIdOverride?: string) => {
    const m = message.trim()
    if (!m || sending) return
    const gid = groundIdOverride ?? openedFromGroundId ?? aboutId ?? undefined
    /* Never sent on an ordinary question - only while this opening is the check-in-setup one. An
       ordinary call still passes exactly two arguments, as it always has. */
    void send(m, () => (openedFromGroundId ? askApi.ask(m, gid, 'check_in_setup') : askApi.ask(m, gid)), clearDraft)
  }

  /** The "Choose a file" button on a `next_step` block: opens the picker for that check-in. */
  const startUpload = (groundId: string) => {
    if (sending || reading) return
    uploadTarget.current = groundId
    fileInput.current?.click()
  }

  /**
   * THE FILE PICKER RETURNED. Upload it privately to the check-in the block named (uploadGroundId,
   * not the assistant's session id), then poll that same check-in's own document list - the Context
   * page's own read - until the document has numbers waiting on a yes or the time given has passed,
   * showing "Reading it now." meanwhile. Only then is "I've uploaded it." sent, against that same
   * check-in, so Ask Groundwork usually has something to say back (decision 50).
   */
  const onFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    const groundId = uploadTarget.current
    uploadTarget.current = null
    if (!file || !groundId) return
    if (groundId === CHOSEN_FIRST) { await addAFileChosenFirst(file); return }
    await uploadTo(file, groundId)
  }

  /**
   * THE "+" BESIDE THE MESSAGE BOX (Hafsah, 15 October): the file is chosen first, as in the check-in chat. Ask is then
   * told what the person could have typed, "I want to add a document." (or, for an admin with no check-in chosen, "for the
   * whole organisation"), and the server decides, exactly as for the typed way, whether they may and where it goes. Its
   * "Choose a file" step is answered with the file already chosen; anything else it says (it cannot go anywhere, say
   * which check-in) is shown as it comes, and the file is not sent. Nothing is kept until the said-back yes, as before.
   */
  const addAFileChosenFirst = async (file: File) => {
    const gid = openedFromGroundId ?? (aboutId || null)
    const message = isAnAdmin && !gid ? ADDING_A_FILE_FOR_EVERYONE : ADDING_A_FILE
    setSending(true)
    setProblem(null)
    let reply: AskReply
    try {
      reply = await (openedFromGroundId ? askApi.ask(message, openedFromGroundId, 'check_in_setup') : askApi.ask(message, gid ?? undefined))
    } catch (e: unknown) {
      const said = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message
      setProblem(typeof said === 'string' ? said : 'That did not send. Choose the file again to try once more.')
      setSending(false)
      return
    }
    setSending(false)
    const step = reply.blocks.find((b): b is NextStepBlock & { id: string } => isNextStep(b) && isUploadStep(b))
    setSaid((s) => [...s, { from: 'you' as const, says: message }, { from: 'groundwork' as const, reply, fileTaken: !!step }])
    if (step) await uploadTo(file, uploadGroundId(step))
  }

  const uploadTo = async (file: File, groundId: string) => {
    setProblem(null)
    /* AN ADMIN'S DOCUMENT FOR THE WHOLE ORGANISATION (fix list, item 3): read and said back by the server in one step. */
    if (groundId === FOR_THE_ORGANISATION || groundId === FOR_THE_REPORT) {
      setReading(true)
      try {
        const reply = await (groundId === FOR_THE_REPORT ? askApi.addToTheReport(file) : askApi.addADocumentForTheOrganisation(file))
        setSaid((s) => [...s, { from: 'you' as const, says: `Here is ${file.name}.` }, { from: 'groundwork' as const, reply }])
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message
        setProblem(typeof msg === 'string' ? msg : 'That did not upload. Try again.')
      } finally {
        setReading(false)
      }
      return
    }
    setReading(true)
    /*
     * WHAT IS IN IT, SAID BACK (26 October 2026): Ask waits for the file's own reading (up to a minute), says in a few lines what it holds,
     * then asks about any numbers in it. A photo with no numbers is not waited on for numbers it will never have.
     * the-document-card-waits-for-its-reading.spec.ts holds the same for the check-in.
     */
    let summary: string[] = []
    try {
      const uploaded = await documentsApi.upload(groundId, file)
      const deadline = Date.now() + pollTimeoutMs
      for (;;) {
        const found = await documentsApi.list(groundId).then((all) => all.find((d) => d.id === uploaded.id)).catch(() => undefined)
        summary = found?.assessment?.suggests ?? []
        if (found?.assessment || Date.now() >= deadline) break
        await wait(pollIntervalMs)
      }
    } catch (err: unknown) {
      setReading(false)
      const msg = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message
      setProblem(typeof msg === 'string' ? msg : 'That did not upload. Try again.')
      return
    }
    setReading(false)
    if (summary.length) {
      const body = `${file.name}: ${summary.slice(0, 3).join(' ')}`
      setSaid((s) => [...s, { from: 'groundwork' as const, reply: { blocks: [{ type: 'text', body }] } as unknown as AskReply }])
    }
    ask(SAID_AFTER_UPLOAD, false, groundId)
  }

  useEffect(() => {
    if (sentInitial.current || sending || !askOk) return
    /*
     * DECISION 65: OPENED FROM A CHECK-IN'S OWN SETUP. Sent before the ordinary `initialMessage`
     * check below, and with an empty message - this is the one case an empty message is sent at
     * all, so Ask Groundwork reads it as "start" rather than nothing being sent.
     */
    if (initialOpenedFromGroundId) {
      sentInitial.current = true
      setOpenedFromGroundId(initialOpenedFromGroundId)
      setChosen(initialOpenedFromGroundId)
      void send('', () => askApi.ask('', initialOpenedFromGroundId, 'check_in_setup'), false)
      onSentInitialOpenedFrom?.()
      return
    }
    if (!initialMessage) return
    sentInitial.current = true
    ask(initialMessage, false)
    onSentInitialMessage?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMessage, initialOpenedFromGroundId, askOk])

  const answer = (proposalId: string, yes: boolean) => {
    if (sending) return
    setAnswered((a) => new Set(a).add(proposalId))
    void send(yes ? 'Yes' : 'No', () => askApi.answer(proposalId, yes ? 'yes' : 'no'), false)
  }

  const yesAndNo = (proposalId: string) => (
    <div className="ds-chat-answers">
      <button type="button" className="ds-btn ds-btn-main" disabled={sending} onClick={() => answer(proposalId, true)}>Yes</button>
      <button type="button" className="ds-btn ds-btn-second" disabled={sending} onClick={() => answer(proposalId, false)}>No</button>
    </div>
  )

  function drawBlocks(reply: AskReply, key: number, isLatest: boolean, fileTaken = false) {
    const texts = new Set(reply.blocks.filter(isText).map((b) => b.body))
    return reply.blocks.map((b: AskBlock, i) => {
      const k = `${key}-${i}`
      if (isText(b)) return <GroundworksWords key={k} text={b.body} />
      if (isClaim(b)) {
        /* A claim with how it is known (request 16). The mark comes from the record, never from here. */
        return <p key={k} className={bubble(false)}><ProofMark mark={b.mark} /> {b.says}</p>
      }
      if (isProposal(b)) {
        return (
          <div key={k} className="ds-chat-ask">
            {!texts.has(b.summary) && <p className={bubble(false)}>{b.summary}</p>}
            {k === latestProposalAt && !answered.has(b.proposalId) && yesAndNo(b.proposalId)}
          </div>
        )
      }
      if (isPicker(b)) {
        return (
          <div key={k} className="ds-chips">
            {b.options.map((o) => (
              <button key={o.key} type="button" className={chip} disabled={sending || !isLatest} onClick={() => ask(o.label)}>{o.label}</button>
            ))}
          </div>
        )
      }
      if (isNextStep(b)) {
        /* The one next step drawn as an action here rather than a link to another page - see
           isUploadStep. Everything else still goes to its own page in the product. */
        if (isUploadStep(b)) {
          if (fileTaken) return null
          return (
            <div key={k} className="ds-chips">
              <button type="button" className={chip} disabled={sending || reading}
                onClick={() => startUpload(uploadGroundId(b))}>
                {b.label}
              </button>
            </div>
          )
        }
        return <div key={k} className="ds-chips"><Link to={b.href} className={chip}>{b.label}</Link></div>
      }
      return null
    })
  }

  /* Named here once, so the header and the "is writing…" indicator always agree. */
  const askDisplayName = page.data?.askName ?? theAssistantsTitle(user?.firstName)

  /* The box's hint, in the prototype's words when Ask is about one check-in. */
  const hint = aboutId ? 'Ask about this check-in' : 'Ask a question'

  return (
    /* D1 (ask-panel-lead.jpg, ask-on-a-phone.jpg), on the design system: the name and About at the top, the
       conversation, then the bar to write in. Beside a page in the drawer, or its own page on a phone. */
    /* Beside a page it names itself; as its own page, the page's title is its name (AskPage), so the name is said once. */
    <section {...(onClose ? { 'aria-labelledby': 'gw-ask-title' } : { 'aria-label': askDisplayName })} className={onClose ? 'ds-chat' : 'ds-chat ds-chat-page'}>
      <header className="ds-chat-head">
        <div className="ds-chat-name">
          {/* Named for the organisation (decision 100). */}
          {onClose && <h2 id="gw-ask-title" className="ds-text-card">{askDisplayName}</h2>}
          {onClose && (
            <button type="button" className="ds-chat-close" onClick={onClose} aria-label="Close">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          )}
        </div>
        {about.length > 0 && (
          /*
           * REQUEST 153, PART TWO: THE FIRST OPTION IS THE ORGANISATION, NOT A CHECK-IN. A check-in is a
           * focus a person may pick; picking the organisation sends no `groundId` at all. On a narrow
           * screen the choice takes its own line rather than being cut (B-231; blocks.css .ds-chat-about).
           */
          <label className="ds-chat-about">
            <span className="ds-text-secondary">About</span>
            <select value={aboutId} onChange={(e) => setChosen(e.target.value)} className="ds-chat-select">
              <option value="">The whole organisation and your work</option>
              {aboutWithDates.map((g) => {
                const apart = whatTellsItApart(aboutWithDates, g)
                return <option key={g.id} value={g.id}>{apart ? `${g.label}, ${apart}` : g.label}</option>
              })}
            </select>
          </label>
        )}
        {/* The one line under the name (decision 100), served as it arrives. */}
        <p className="ds-text-secondary">{page.data?.caption ?? theAssistantsCaption(orgName)}</p>
      </header>

      <div className="ds-chat-body">
        {page.data && !page.data.canAsk && page.data.why && <p className={bubble(false)}>{page.data.why}</p>}
        {/*
         * THE GREETING (`welcome`): served once, the first time somebody opens Ask, then `null`
         * (docs/answers-from-engine.md, "Request 153, part two"). `said.length === 0` keeps it from
         * sitting on screen once this same visit has already asked something.
         */}
        {page.data?.canAsk && page.data.welcome && said.length === 0 && <p className={bubble(false)}>{page.data.welcome}</p>}
        {eachUnderWhatItAnswers(page.data?.turns ?? []).map((t, i) => (
          t.from === 'you'
            ? <p key={`t-${i}`} className={bubble(true)}>{t.says}</p>
            : <div key={`t-${i}`} className="ds-chat-turn"><GroundworksWords text={anOldAskAnswerReadsProperly(t.says)} /></div>
        ))}
        {waitingSayBack && latestProposalAt === 'waiting' && !answered.has(waitingSayBack.proposalId) && (
          <div className="ds-chat-ask">
            {/* Its words are the last earlier answer; said here only when they are not. */}
            {!((page.data?.turns ?? []).slice(-1)[0]?.says ?? '').includes(waitingSayBack.summary) && <p className={bubble(false)}>{waitingSayBack.summary}</p>}
            {yesAndNo(waitingSayBack.proposalId)}
          </div>
        )}
        {/* The questions you could ask, as the prototype's chips, until you ask something this visit. The server chooses
            them and how many, with the reader's own role first (ask-name.ts, askStartersFor). */}
        {page.data?.canAsk && (page.data?.starters ?? []).length > 0 && said.length === 0 && (
          <div role="group" aria-label="Questions you could ask" className="ds-chips">
            {(page.data?.starters ?? []).map((q) => (
              <button key={q} type="button" className={chip} disabled={sending || reading} onClick={() => ask(q)}>{q}</button>
            ))}
          </div>
        )}
        {said.map((s, i) => s.from === 'you'
          ? <p key={`s-${i}`} className={bubble(true)}>{s.says}</p>
          : <div key={`s-${i}`} className="ds-chat-turn">{drawBlocks(s.reply, i, i === latestGroundworkIndex, s.fileTaken)}</div>)}
        {owed && <p role="status" className={bubble(false)}>{owed.gaveUp ? STILL_OWED : GIVE_ME_A_MOMENT}</p>}
        {/* No line under the conversation says a report is still being written: its own "I am writing it" message says so, and the report
            lands under that message (recording 15, F2.8). The line ran on from a finished snapshot as if part of it (recording 21, F2.8). */}
        {reading && <p className={bubble(false)}>{STILL_READING}</p>}
        {sending && (
          /* A sign of work while a reply is on its way (up to 90 seconds), and after four seconds the check-in's own sentence. */
          <>
            <p className={bubble(false)}><GroundworkIsWriting name={askDisplayName} wrap={false} /></p>
            {waitedAWhile && <p role="status" className={bubble(false)}>{STILL_READING_WHAT_YOU_WROTE}</p>}
          </>
        )}
        <div ref={end} />
      </div>

      {/* Hidden: the "Choose a file" step above, and the paperclip, open this. */}
      <input ref={fileInput} type="file" hidden accept={UPLOAD_ACCEPT_ATTR} onChange={onFileChosen} />

      {(askOk || !askSettled) && (
        /*
         * B-112: drawn while `page` is still loading (disabled) and after a failed load too (working - see `askOk`),
         * not only once `canAsk` has arrived true.
         */
        <div className="ds-chat-foot">
          {page.isError && (
            <p role="alert" className="ds-text-secondary ds-chat-note ds-chat-note-wrong">
              Ask didn't load fully. Nothing you have asked is lost. It is usually the connection.
              {askWhy?.canRetry && (
                <>
                  {' '}
                  <button type="button" onClick={() => page.refetch()} className="ds-btn ds-btn-link">Try again</button>
                </>
              )}
            </p>
          )}
          {!askSettled && <p role="status" className="ds-text-secondary ds-chat-note">Getting Ask ready.</p>}
          {problem && <p role="alert" className="ds-text-secondary ds-chat-note ds-chat-note-wrong">{problem}</p>}
          <ChatBar
            value={draft}
            onChange={setDraft}
            onSend={() => ask(draft, true)}
            disabled={sending || !askSettled}
            placeholder={hint}
            /* THE PAPERCLIP (Hafsah, 15 October): for whoever may add a document here, a lead for the check-ins they run
               (`addsContext`, served) or an admin for the whole organisation. The server still decides, on the file's
               way in, whether they may and where it goes. */
            onAttach={mayAddAFile ? () => { if (sending || reading) return; uploadTarget.current = CHOSEN_FIRST; fileInput.current?.click() } : undefined}
            attachDisabled={sending || reading || !askSettled}
          />
        </div>
      )}
    </section>
  )
}
