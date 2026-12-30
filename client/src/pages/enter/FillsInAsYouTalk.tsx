import type React from 'react'
import { useState } from 'react'
import type { Cadence } from '@/components/gw/when-the-check-ins-land'
import { theRhythmInFull } from '@/lib/the-closing-after-your-first-check-in'
import { HOW_OFTEN } from './TheSetup'
import { Panel, SubHeading, Note, RowList, Row, Stack, Button, Select } from '@/components/gw/ui'
import { IT_IS_SOMETHING_ELSE } from './ThisSoundsLike'

/*
 * THE PANEL THAT FILLS IN AS YOU TALK (U.6, B1): the side of #/new and #/start/chat.
 *
 * Words from docs/prototype/screens/B1-starting-a-check-in/new.txt. It shows only what the setup
 * conversation really holds on this page: the name, the situation it was set up as, the rhythm and
 * the days, the dates once they are set, and the people mentioned or added. Nothing is guessed. A
 * row that is not known yet shows its name with an empty mark and no value.
 *
 * Not here: the prototype's "Change" buttons (the name is changed in the header, and the rest on the
 * save card). See item 17 of docs/morning-report-ui.md.
 *
 * THE TEAM IS GIVEN IN THE CONVERSATION, AND SHOWN HERE (F5, the approved target journey, stage 3; new.txt). The lead pastes names,
 * emails and phone numbers into the one box she always types in; the page reads them into the team (EntryChatPage owns the lines), and
 * this row shows each person with what is known of them, under "Who’s in it, 4 people". The box itself opens only from "Change", so
 * there is one place to type. When setup is ready, the panel ends with what sending does and one button ("Send 4 invitations").
 *
 * Before F5: THE TEAM WENT IN HERE, WHILE THEY TALK (round 6, the law firm lead, 1 November 2026). The prototype's row "Let Daniel share his
 * side / His email, once you’re ready" (start-chat.txt) takes the person during the conversation. Ours only said "You mentioned ...",
 * so the lead said "let me add my team" eleven times, was told it could not be done yet, and started over three times. The page now
 * hands in its one team box (`team`): the same box, the same kept lines, as the save card, so there is still one way to add people.
 *
 * FOR AN ANCHOR DRAFT ONLY, THIS PANEL DRAWS SEVEN ITEMS INSTEAD (plan piece 3,
 * docs/anchor-scenario-plan.md section 5 row 2; docs/anchor-scenario.md section 7, "Understand the
 * lead's world"). The seven headings there, in Hafsah's own words and order, are what Groundwork is
 * finding out from the lead before anything else: what they're responsible for, who they're trying
 * to move, how that group contributes to the economic engine, what they're seeing today, why that
 * bothers them, what they think the team doesn't understand, and what the team would do differently
 * if it did. Every other situation's panel - the four rows above - is unchanged.
 *
 * The engine does not yet mark a draft as an anchor one, or send these seven fields (piece 4 is
 * blocked on Needs Hafsah 12; see docs/requests-to-engine.md, request 144, which also asks how an
 * anchor draft will be told apart). Until then, `anchorItems` is simply never passed, so this panel
 * draws nothing for it and no existing page changes. Once the engine sends it, only the caller needs
 * to start passing `anchorItems` - this component already knows what to do with it.
 *
 * GROUP 3 DRIFT LIST, PIECE 1 (Hafsah, 1 October 2026): the page-only gwui-fit-* classes (4D-4's own
 * sheet, copying new.jpg's pixel values under a page name) are gone. The box is now the shared
 * `Panel`; the name and its "N of 4 set" tag sit in a `gwui-sentence-row` (the same row other pages
 * already use for a heading beside a trailing badge) with a real `Tag`; the situation and the "Fills
 * in as you talk" sentence are each a `Note`; and the four rows are a `RowList` of `Row`s, each
 * still carrying its own ✓/○ mark. The mark and its label/value keep their own small classes
 * (`gwui-setrow-*`), written up in docs/the-parts-against-the-prototype.md, since no existing part
 * draws a ticked two-line row inside one.
 */

export const FILLS_IN = {
  /* What the panel is, for a screen reader; "Fills in as you talk" is gone from the screen (round 7: "I am typing"). */
  label: 'What is set so far',
  name: 'A name',
  howOften: 'How often',
  /* The four parts of a check-in the setup agrees (the 19 December demo recording, F1.2 and F1.4): who it asks, what, how often and at what time, and who leads it. */
  whatTime: 'What time it asks',
  atTime: (hhmm?: string) => aTimeSaid(hhmm || '08:00'),
  whoLeads: 'Who leads it',
  theLeadNeedsAnEmail: (name: string) => `Add an email address for ${name.split(/\s+/)[0]}, so they can lead it. Until then, you lead it.`,
  youLeadIt: 'You',
  /* For somebody setting it up for others with no part in it, and no lead named yet (recording 18, F5.F1.3: Abubakar said he has no part, and
     the panel said "You"). It stays with them until they choose, which is what the save does, so that is said too. */
  notChosenYet: 'Not chosen yet',
  untilChosen: 'Until you choose somebody, it stays with you.',
  /* What the link under the kind does, said beside it: it sat alone with nothing to say what it was for (recording 19, F1). */
  notThisKind: 'If this is not the kind of check-in you mean, you can choose another.',
  chooseTheLead: 'Choose who leads it',
  whenItRuns: 'When it runs',
  whoIsIn: 'Who’s in it',
  /* What the lead said the check-in is about, said back as she gave it (20-day run, D-073); References keeps them under the same name. */
  keyFacts: 'Key facts',
  /* The questions the check-in asks word for word, as the set-up heard them (D-338W); People and setup keeps them under Keep it. */
  questions: 'Questions asked word for word',
  /* Who is asked, by name wherever the people in it are known: a question for everyone names them, so one panel never reads "Everyone is
     asked" beside another's "Tunde Adeyemi is asked" (recording 18, F5.F1.3). "Everyone" only while nobody is named yet. */
  aQuestion: (q: { who: string; question: string }, names: string[] = []) => {
    const who = /^everyone$/i.test(q.who.trim()) ? (names.length ? `${andList(names)} ${names.length === 1 ? 'is' : 'are'}` : 'Everyone is') : `${q.who.trim()} is`
    return `${who} asked “${q.question.trim().replace(/^[“"]|[”"]$/g, '')}”`
  },
  people: (n: number) => (n === 1 ? '1 person' : `${n} people`),
  change: 'Change',
  /* The one link that opens the whole setup on the save card says what it changes: a lone "Change" under "It’s something else" read as
     changing the kind (recording 17, F1.2). */
  changeTheSetup: 'Change the name, how often it asks, or when it runs',
  /* The target journey's line for somebody named with no email yet. */
  noEmailYet: (names: string[], listed: number) => `${listed ? `${names.length} more you mentioned: ${andList(names)}` : `You mentioned ${andList(names)}`}. ${names.length === 1 ? 'Add their email here when you have it.' : 'Add their emails here when you have them.'}`,
  ready: 'Ready to send when you are',
  sends: (n: number, opens: string) => `${n === 1 ? '1 person gets an invitation now' : `${n} people get an invitation now`}. ${opens}`,
  send: (n: number) => (n === 1 ? 'Send 1 invitation' : `Send ${n} invitations`),
  /*
   * WHEN THE ORGANISATION HOLDS NEW CHECK-INS FOR AN ADMIN (20-day run, D-022). A member was told "1 person gets an invitation now" and
   * nothing went, because the check-in waited for an admin. Whether it waits is the server's answer (`checkInsWaitForAnAdmin`, the
   * same rule the save asks), and with it the panel says what will really happen.
   */
  waits: (n: number) => `${n === 1 ? '1 person is' : `${n} people are`} on it. An admin has to say yes before anybody is invited, and you are told when they do.`,
  sendForAnAdmin: 'Send it to an admin to approve',
  /* Somebody else runs it (D-190): it goes to them first, and nobody is invited until they confirm it. */
  theyLeadIt: (lead: string, waits: boolean) => `${lead} runs this check-in.${waits ? ' An admin has to say yes first.' : ''} It goes to ${lead.split(' ')[0]} to look over and confirm, and nobody else is invited until ${lead.split(' ')[0]} does.`,
  sendToTheLead: (lead: string) => `Send it to ${lead.split(' ')[0]}`,
  /* The approved journey, stage 5 (Hafsah, 3 November 2026): the invitations stay ready until "Send N invitations" on Today. Said as what it
     does (recording 22): whoever sets a check-in up here runs it and answers none of it (theLeadsPlaceIn), so "Check in on your own first"
     was offered to Abubakar, who has nothing to check in on. */
  later: 'Save it, and send the invitations later',
  /* What each button is doing while it works, said as what it does (recording 18, F4.F1.2: "invite later" showed "Sending…" though nothing was sent). */
  sending: 'Sending…',
  saving: 'Saving it, with nobody invited yet…',
  /* The phone's one line above the answer box (stage 3). */
  /* Hafsah's own form for the phone's one line, 3 November evening: "4 people · Sales team". */
  inOneLine: (n: number, kind: string) => [n ? (n === 1 ? '1 person' : `${n} people`) : null, kind || null].filter(Boolean).join(' · ') || 'What is set so far',
} as const

/**
 * THE SEVEN ITEMS, ANCHOR DRAFT ONLY. One label per heading in docs/anchor-scenario.md section 7,
 * in its order, as a plain sentence. The key is what the engine will send the matching answer under
 * (request 144 asks the engine to confirm or correct these names).
 */
export const ANCHOR_ITEM_LABELS = {
  responsibleFor: 'What you’re responsible for',
  tryingToMove: 'Who you’re trying to move',
  howItContributes: 'How this group helps the organisation keep going',
  seeingToday: 'What you’re seeing today',
  whyItBothersYou: 'Why that bothers you',
  whatTheyDontUnderstand: 'What you think they don’t understand',
  whatTheyWouldDoDifferently: 'What they’d do differently if they understood',
} as const

export type AnchorItemKey = keyof typeof ANCHOR_ITEM_LABELS

/** What the setup conversation has heard for each of the seven items so far, once known. */
export type WhatTheAnchorConversationKnows = Partial<Record<AnchorItemKey, string>>

export function theAnchorRows(k: WhatTheAnchorConversationKnows): { label: string; set: boolean; value: string | null }[] {
  return (Object.keys(ANCHOR_ITEM_LABELS) as AnchorItemKey[]).map((key) => {
    const value = k[key]?.trim() || null
    return { label: ANCHOR_ITEM_LABELS[key], set: !!value, value }
  })
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const theDate = (s: string) => { const d = new Date(`${s}T00:00:00`); return `${d.getDate()} ${MONTHS[d.getMonth()]}` }
/** "8:00 in the morning", "2:30 in the afternoon": a time of day as people say it. */
export function aTimeSaid(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  const part = h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : 'in the evening'
  return `At ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${part}`
}
const andList = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

export type WhatSetupKnows = {
  name: string
  /** The situation it was set up as, in the words people read. Empty until there is one. */
  situation: string
  cadence: Cadence
  cadenceChosen: boolean
  workingDays: number[]
  startsOn: string
  endsOn: string
  /** True when the end is one the lead said or chose, not the situation's usual one (piece 3a). */
  endSaid?: boolean
  /** True when she said it runs until she ends it (piece 3a). */
  runsUntilEnded?: boolean
  /** Everyone the conversation heard named who is not on the list yet, as the page's one reader of who is on it decides (alreadyOnTheList). */
  mentioned: string[]
  /** Everyone actually added, as they are shown. */
  added: string[]
  /**
   * Given only for an anchor draft (request 144 asks the engine how one is marked). When given,
   * the panel draws the seven items of anchor-scenario.md section 7 instead of the four rows below.
   */
  anchorItems?: WhatTheAnchorConversationKnows
  /** What the kind of check-in means, said under its name, and the way to say it is something else. */
  meaning?: string | null
  onSomethingElse?: () => void
  /** What the lead said the check-in is about, as the setup reading heard it: the key facts saving keeps on References (D-073). */
  keyFacts?: { label: string; fact: string }[]
  /** The questions the check-in will ask word for word, as the set-up heard them (D-338W). */
  questions?: { who: string; question: string }[]
  /** The time of day it asks, HH:MM, when they named one; none is 8 in the morning. */
  opensAt?: string
  /** Who runs it, when the lead said somebody else does (D-190); otherwise the person setting it up. */
  leadName?: string
  /**
   * WHO LEADS IT, CHOSEN ON THE PAGE TOO (the 19 December demo run, issue 6): the people in it who could run it instead, by name. Choosing one
   * makes them the lead the way saying so in the conversation does (leadName); "You" makes it the person setting it up again.
   */
  leadChoices?: string[]
  /** They said they are setting it up for others and have no part in it: the lead is not chosen yet, never "You". */
  noPartForYou?: boolean
  onChooseLead?: (name: string | null) => void
  /** The team as the page holds it, one line per person ("Name, email, phone"), from the conversation and the box. */
  people?: string[]
  /** Who was named and has no email yet. */
  noEmailYet?: string[]
  /** The page's one team box, drawn under "Who’s in it" only while the lead is changing the team. */
  team?: React.ReactNode
  /** "Change" under "Who’s in it" opens the box. */
  onChangeTeam?: () => void
  /** When setup is ready: what sending does, and the one button. */
  ready?: { opens: string; onSend: () => void; onLater?: () => void; sending: boolean; why?: string; waits?: boolean; leadName?: string } | null
  /** Once setup is ready, "Change" beside the name, how often and when it runs opens the full setup. */
  onChangeSetup?: () => void
  /** On a phone: one line above the answer box that opens the panel. */
  asOneLine?: boolean
}

/**
 * People mentioned in the conversation who are not on the list yet. Who is on the list is the page's to say, by who they are; a first
 * word matched here made "the Federal liaison officer" a different person from anybody added (recording 24, F5). A role and the person
 * holding it are one entry already, by the setup reading.
 */
export function notYetAdded(k: Pick<WhatSetupKnows, 'mentioned' | 'added'>): string[] {
  /* The lead is never somebody still to add: "Just David and me" read "You mentioned David Mutua and You." (reviewer, 14 October). */
  return k.mentioned.filter((m) => m.trim() && !/^(?:you|me|i|myself|yourself)$/i.test(m.trim()))
}

export function theRows(k: WhatSetupKnows): { label: string; set: boolean; value: string | null; values?: string[] }[] {
  /* How often, in the one wording every page uses (theRhythmInFull, staging check S18): "Every weekday, Monday to Friday", never
     the picker's "Every day" with ", weekdays" after it. */
  const often = k.cadenceChosen
    ? (k.cadence === 'SEQUENTIAL' ? (HOW_OFTEN.find(([c]) => c === k.cadence)?.[1] ?? null) : theRhythmInFull({ cadence: k.cadence, workingDays: k.workingDays, startsAt: k.startsOn || null }, { stop: false }))
    : null
  /* Setup page, piece 3a: an end she said ("until 30 December") or "when I end it" fills this row
     too, with no start date said; a start said with no end still reads "From". */
  const when = k.runsUntilEnded
    ? (k.startsOn ? `From ${theDate(k.startsOn)}, until you end it` : 'Until you end it')
    : k.startsOn && k.endsOn ? `${theDate(k.startsOn)} to ${theDate(k.endsOn)}`
    : k.endSaid && k.endsOn ? `Until ${theDate(k.endsOn)}`
    : k.startsOn ? `From ${theDate(k.startsOn)}` : null
  const notYet = notYetAdded(k)
  const total = k.added.length + notYet.length
  /* With the team read from the conversation (F5), the row says how many people, and each is listed under it. */
  const who = k.people
    ? (k.people.length ? FILLS_IN.people(k.people.length) : null)
    : k.added.length
    ? `${k.added.length} of ${total} added`
    : notYet.length ? `You mentioned ${andList(notYet)}.` : null
  const whoIsSet = k.people ? k.people.length > 0 && !(k.noEmailYet ?? []).length : k.added.length > 0 && notYet.length === 0
  const facts = (k.keyFacts ?? []).map((f) => f.fact.trim()).filter(Boolean)
  const asked = (k.questions ?? []).filter((q) => q.question?.trim()).map((q) => FILLS_IN.aQuestion(q, k.leadChoices ?? []))
  return [
    { label: FILLS_IN.name, set: !!k.name.trim(), value: k.name.trim() || null },
    { label: FILLS_IN.howOften, set: !!often, value: often },
    { label: FILLS_IN.whenItRuns, set: !!when, value: when },
    { label: FILLS_IN.whoIsIn, set: whoIsSet, value: who },
    /* Said once it is known: the time once how often is, and who leads it once she named somebody or the team is there to be led. */
    ...(often && k.cadence !== 'SEQUENTIAL' ? [{ label: FILLS_IN.whatTime, set: true, value: FILLS_IN.atTime(k.opensAt) }] : []),
    ...(k.leadName?.trim() || who ? [{ label: FILLS_IN.whoLeads, set: true, value: k.leadName?.trim() || (k.noPartForYou ? FILLS_IN.notChosenYet : FILLS_IN.youLeadIt) }] : []),
    /* The questions come before the key facts: they are short and are what the person checks, and long facts below them
       must never push them out of view beside the chat (recording 21, F1.3). Each fact is its own full sentence, one under another. */
    ...(asked.length ? [{ label: FILLS_IN.questions, set: true, value: null, values: asked }] : []),
    ...(facts.length ? [{ label: FILLS_IN.keyFacts, set: true, value: null, values: facts }] : []),
  ]
}

/**
 * ONE QUIET SUMMARY OF WHAT HAS BEEN UNDERSTOOD SO FAR (Hafsah, 3 November evening: "the team as named, the kind of check-in, filling
 * in as the lead talks, and at the end one button, 'Send N invitations'"). No count of what is set and no ticks: each line is there
 * once the conversation has given it. The kind of check-in is said here, not on a card in the conversation, with "It’s something else"
 * beside it. On a phone it is one line at the top, "2 people · Keep a read on live work", that opens on tap.
 */
export function FillsInAsYouTalk(k: WhatSetupKnows) {
  const isAnchor = !!k.anchorItems
  const rows: { label: string; set: boolean; value: string | null; values?: string[] }[] = isAnchor ? theAnchorRows(k.anchorItems!) : theRows(k)
  /* A line is there once the conversation has given it; who is in it is there too while the box is open or someone still needs an email. */
  const known = rows.filter((r) => r.value || !!r.values?.length || (r.label === FILLS_IN.whoIsIn && (!!k.team || (k.noEmailYet ?? []).length > 0)))
  const fromTheChat = !isAnchor && !!k.people
  const readyToSend = !!k.ready && fromTheChat && k.people!.length > 0
  const addedNotYet = !isAnchor && k.added.length ? notYetAdded(k) : []
  const name = k.name.trim()
  const panel = (
    <aside aria-label={FILLS_IN.label}>
      <Panel>
        <Stack gap={10}>
          {name && <SubHeading>{name}</SubHeading>}
          {k.situation && (
            <div>
              <span className="gwui-setrow-label">{k.situation}</span>
              {k.meaning && <span className="gwui-setrow-value">{k.meaning}</span>}
              {k.onSomethingElse && <><span className="gwui-setrow-value gwui-setrow-more">{FILLS_IN.notThisKind}</span><button type="button" className="gwui-plain-link" onClick={k.onSomethingElse}>{IT_IS_SOMETHING_ELSE}</button></>}
            </div>
          )}
          {/* Once setup has ended, one link opens the whole setup (the name, how often, when it runs) on the save card. */}
          {fromTheChat && k.onChangeSetup && <button type="button" className="gwui-plain-link" onClick={k.onChangeSetup}>{FILLS_IN.changeTheSetup}</button>}
          {known.length > 0 && (
            <RowList label="What's set so far">
              {known.filter((r) => r.label !== FILLS_IN.name).map((r) => (
                <Row key={r.label} columns="1fr">
                  <span>
                    <span className="gwui-setrow-label">{r.label}</span>
                    {/* Who leads it is said once: by its drop-down where there is one to choose from, else as a line (recording 15, F1.2:
                        "You" above a drop-down also saying "You"). */}
                    {r.value && !(r.label === FILLS_IN.whoLeads && k.onChooseLead && (k.leadChoices ?? []).length > 0) && <span className="gwui-setrow-value">{r.value}</span>}
                    {r.values?.map((v) => <span key={v} className="gwui-setrow-value">{v}</span>)}
                    {fromTheChat && r.label === FILLS_IN.whoIsIn && k.people!.map((line) => <span key={line} className="gwui-setrow-value gwui-setrow-value-name">{line}</span>)}
                    {!fromTheChat && !isAnchor && r.label === FILLS_IN.whoIsIn && k.added.map((a) => <span key={a} className="gwui-setrow-value gwui-setrow-value-name">{a}</span>)}
                    {addedNotYet.length > 0 && r.label === FILLS_IN.whoIsIn && (
                      <span className="gwui-setrow-value gwui-setrow-more">{`${addedNotYet.length} more you mentioned: ${andList(addedNotYet)}.`}</span>
                    )}
                    {r.label === FILLS_IN.whoIsIn && fromTheChat && (k.noEmailYet ?? []).length > 0 && <span className="gwui-setrow-value gwui-setrow-more">{FILLS_IN.noEmailYet(k.noEmailYet!, k.people!.length)}</span>}
                    {r.label === FILLS_IN.whoLeads && k.onChooseLead && (k.leadChoices ?? []).length > 0 && (
                      <Select aria-label={FILLS_IN.chooseTheLead} value={k.leadName?.trim() || ''} onChange={(e) => k.onChooseLead!(e.target.value || null)}>
                        <option value="">{k.noPartForYou ? FILLS_IN.notChosenYet : FILLS_IN.youLeadIt}</option>
                        {[...new Set([...(k.leadChoices ?? []), ...(k.leadName?.trim() ? [k.leadName.trim()] : [])])].map((n) => <option key={n} value={n}>{n}</option>)}
                      </Select>
                    )}
                    {r.label === FILLS_IN.whoLeads && k.noPartForYou && !k.leadName?.trim() && <span className="gwui-setrow-value gwui-setrow-more">{FILLS_IN.untilChosen}</span>}
                    {r.label === FILLS_IN.whoLeads && (k.noEmailYet ?? []).includes(k.leadName?.trim() ?? '') && <span className="gwui-setrow-value gwui-setrow-more">{FILLS_IN.theLeadNeedsAnEmail(k.leadName!.trim())}</span>}
                    {r.label === FILLS_IN.whoIsIn && (k.team ?? (fromTheChat && k.onChangeTeam && (
                      <button type="button" className="gwui-plain-link" onClick={k.onChangeTeam}>{FILLS_IN.change}</button>
                    )))}
                  </span>
                </Row>
              ))}
            </RowList>
          )}
          {readyToSend && k.ready && <ReadyToSend people={k.people!.length} {...k.ready} />}
        </Stack>
      </Panel>
    </aside>
  )
  if (!k.asOneLine) return panel
  /* Everybody named so far, with an email or still without one. */
  const howMany = k.people ? k.people.length + (k.noEmailYet ?? []).length : k.added.length + notYetAdded(k).length
  return (
    <details className="gwui-ec-panel-line" open={readyToSend || undefined}>
      <summary>{FILLS_IN.inOneLine(howMany, k.situation || name)}</summary>
      {panel}
    </details>
  )
}

export function ReadyToSend({ people, opens, onSend, onLater, sending, why, lines, onChange, waits, leadName }: { people: number; opens: string; onSend: () => void; onLater?: () => void; sending: boolean; why?: string; lines?: string[]; onChange?: () => void; waits?: boolean; leadName?: string }) {
  const lead = leadName?.trim()
  /* Which button was pressed, so only that one says what it is doing. */
  const [pressed, setPressed] = useState<'send' | 'later' | null>(null)
  return (
    <section aria-label={FILLS_IN.ready} className="gwui-ready">
      <Stack gap={6}>
        {lines && lines.length > 0 && (
          <div>
            <div className="gwui-ready-lines">{lines.map((l) => <span key={l} className="gwui-setrow-value gwui-setrow-value-name">{l}</span>)}</div>
            {onChange && <button type="button" className="gwui-plain-link" onClick={onChange}>{FILLS_IN.change}</button>}
          </div>
        )}
        <Note>{lead ? FILLS_IN.theyLeadIt(lead, !!waits) : waits ? FILLS_IN.waits(people) : FILLS_IN.sends(people, opens)}</Note>
        <Button kind="primary" wide onClick={() => { setPressed('send'); onSend() }} disabled={sending}>
          {sending && pressed !== 'later' ? FILLS_IN.sending : waits ? FILLS_IN.sendForAnAdmin : lead ? FILLS_IN.sendToTheLead(lead) : FILLS_IN.send(people)}
        </Button>
        {onLater && !lead && people > 0 && <button type="button" className="gwui-plain-link" onClick={() => { setPressed('later'); onLater() }} disabled={sending}>{sending && pressed === 'later' ? FILLS_IN.saving : FILLS_IN.later}</button>}
        {why && <Note tone="error">{why}</Note>}
      </Stack>
    </section>
  )
}
