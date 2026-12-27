import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * THE LAST THREE FINDINGS FROM THE EIGHTEEN-GROUND RUN.
 *
 * None of them broke a request. All three were things a person would meet and think less of
 * the product for, which is why they are pinned in the same file - they were found together
 * and they fail together.
 */
const read = (p: string) => readFileSync(join(__dirname, p), 'utf8')
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

describe('a check-in is not named after a database value', () => {
  const CREATE = strip(read('../grounds/CreateGroundPage.tsx'))

  it('does not fall back to the raw scenario enum', () => {
    /**
     * `${scenario?.replace(/_/g, ' ')} ground` produced NEW HIRE ground and PIP ground, and the
     * label travels into the invite subject line: "Sahar Okonkwo invited you to check in on:
     * PIP ground". Eighteen out of eighteen grounds in the run were named this way.
     */
    expect(CREATE).not.toMatch(/scenario\?\.replace\(\/_\/g, ' '\)\} ground/)
  })

  it('falls back to the words the person actually clicked', () => {
    /*
     * IT USED TO READ THE WIZARD. `/grounds/new` is a picker that hands over to the setup
     * conversation, whose save is the only thing that creates a check-in now - so the naming rule
     * moved there rather than being deleted with the screen that held it.
     *
     * The conversation's version is the same rule with better material: the situation as it was
     * CLASSIFIED from what the person said, then the first thing they actually typed, and only then
     * "Untitled". A raw enum value never reaches the label, which is what this file is about.
     */
    /*
     * U.6 REVIEW: the fallback is handed the situation the LEAD picked, in its plain words, not the
     * classified one: a check-in set up as "Help someone get back on track" was called "Drift".
     */
    const chat = readFileSync(join(__dirname, '..', 'enter', 'EntryChatPage.tsx'), 'utf8')
    expect(chat).toMatch(/export function fallbackGroundName\(/)
    /*
     * FAULTS 4 AND 6 (live walk, 6 October 2026): THE TWO COMMIT SITES NOW SHARE ONE
     * `theDefaultGroundName()` HELPER, rather than each repeating this exact call - the one place
     * the new hire's own default (naming the person rather than the situation) has to live so the
     * committed name and the side panel's preview can never disagree. The ordering this test pins
     * (the lead's pick first, then the classified situation, never her own first words) now lives
     * inside `theDefaultGroundName`, which still ends by calling `fallbackGroundName` the same way.
     */
    /* Since 21 November the people named may also be the ones added under "Who's in it" (`named`, before the call); the order of the
       situation is unchanged: the lead's pick first, then the classified situation. */
    expect(chat).toMatch(/function theDefaultGroundName\(\): string \{[\s\S]{0,700}?return effectiveFallbackGroundName\(\s*\n\s*theSituationTheLeadPicked\(\) \?\? onboardingSelections\.classifiedScenario,/)
    /* Changed 2 December 2026 (Msingi round 3, M10): the fallback no longer reads what she said; the setup reading names it from that. */
    expect(chat).toMatch(/return fallbackGroundName\(situation, where\)/)
    expect(chat).not.toMatch(/fallbackGroundName\([^)]*onboardingSelections\.initial/)
    /* And the raw key is turned into words rather than printed: "NEW_HIRE" is not a name. */
    expect(chat).toMatch(/\.replace\(\/_\/g, ' '\)/)
  })

  it('and does NOT put the person in front of it, which this used to require', () => {
    /**
     * SUPERSEDED, DELIBERATELY, AND THE REVERSAL IS THE POINT.
     *
     * This assertion originally required the opposite: the label led with the participant's name,
     * "Abubakar, new hire", so the string would be recognisable in an inbox. That was a real
     * improvement on "NEW HIRE ground" and it was wrong for a reason not considered at the time.
     *
     * The label is interpolated into the invite subject: "{founder} invited you to check in on:
     * {label}". Leading with the name renders "invited you to check in on: Abubakar", which makes
     * the participant the subject of the sentence. A message to the second party is anchored to the
     * topic and never to the person, and that rule outranks inbox recognition.
     *
     * Kept rather than deleted because a future change that reaches for the name again should meet
     * this, not silence.
     */
    expect(CREATE).not.toMatch(/firstParticipant/)
    expect(CREATE).not.toMatch(/\$\{name\}, \$\{base/)
  })
})

describe('the status badge says something or says nothing', () => {
  const SHELL = strip(read('../../components/gw/AppShell.tsx'))

  it('stays silent on the ordinary working states', () => {
    /**
     * A check-in sits in AWAITING_PARTIES from its first invite until the last person finishes a
     * round - its entire working life. Every row in a ten-ground org wore "Awaiting parties",
     * including rows where everybody had already checked in.
     */
    expect(SHELL).toMatch(/SILENT_STATUSES = \['ACTIVE', 'AWAITING_PARTIES', 'OPEN'\]/)
    expect(SHELL).toMatch(/if \(SILENT_STATUSES\.includes\(status\)\) return null/)
  })

  it('and the row does not reserve space for a badge it will not render', () => {
    expect(SHELL).toMatch(/\{!SILENT_STATUSES\.includes\(g\.status\)/)
    expect(SHELL).not.toMatch(/\{g\.status !== 'ACTIVE' && \(/)
  })

  it('still speaks for the states that change whether you click', () => {
    /** Paused, closed, resolved, stalled, and waiting-on-somebody all still show. */
    /* AWAITING_LEAD no longer exists as a state anybody meets (10 Sep 2026). */
    expect(SHELL).toMatch(/AWAITING_APPROVAL.*PAUSED/)
  })
})

describe('an invited person reads the disclosure before they commit, once', () => {
  const INVITE = read('./InvitePage.tsx')

  /**
   * CHANGED 15 NOVEMBER 2026 (Hafsah, audit of the check-in pages, row 12): the link "What happens to what you write" and the four-part
   * briefing it opened are deleted, including the paragraph about Google's models. The invitation's one sentence about who can read it
   * (`whoSeesYourAnswers`, now inside "Who sees your answers") stays. Who can read what is the backend's rule and does not change.
   */
  it('the invitation no longer carries a privacy briefing behind a link', () => {
    expect(INVITE).not.toMatch(/What happens to what you write/)
    expect(INVITE).not.toMatch(/Nothing here trains a model/)
    expect(INVITE).not.toMatch(/Nobody you work with reads it/)
    /* Changed 13 December 2026 (channels month, run 12, R12-11; Hafsah's standards of 2 November 2026: "no privacy notes in messages or screens"): the sentence about who can read it is gone too. */
    expect(INVITE).not.toMatch(/preview\.whoCanReadWhatYouSay/)
    expect(INVITE).not.toMatch(/whoCanReadThis/)
  })

  it('and no longer says the people in the check-in can see what you say in it, which misstated that the whole conversation is shared', () => {
    expect(INVITE).not.toMatch(/can see what you say in it/)
  })

  it('and accepting stamps the acknowledgement so the chat opens on the first question', () => {
    /* `onSuccess: async (res)` since the resumed branch refreshes the user before navigating - see
       InvitePage. Matched on the handler rather than on whether it happens to be async. */
    const onSuccess = INVITE.slice(INVITE.search(/onSuccess: (?:async )?\(res\)/))
    expect(onSuccess).toMatch(/localStorage\.setItem\('gw_privacy_seen', '1'\)/)
  })

  it('the chat no longer shows it to anybody, by decision', () => {
    /*
     * This pinned the opposite: that ChatPage kept a full-page disclosure gate for anyone who had not
     * come through the invitation. "The nobody sees what you write page should be deleted." It is.
     * The disclosure lives where somebody decides whether to take part - this page and the admin's
     * guide - not in front of every session.
     */
    const CHAT = read('../chat/ChatPage.tsx')
    expect(CHAT).not.toMatch(/showPrivacyFirst/)
    expect(CHAT).not.toMatch(/WHAT_HAPPENS_TO_WHAT_YOU_WRITE/)
  })
})

describe('accepting an invitation never ends at another button', () => {
  const ACCEPT = readFileSync(
    join(__dirname, '../../../../api/src/modules/participants/participants.service.ts'), 'utf8',
  )

  it('mints a session 1 when the invited person has none', () => {
    /**
     * `checkInId: null` sent them to the check-in page, where accepting an invitation ended at a
     * third click - "Check in for session 1 of 2" - after the email link and "Add my version".
     */
    expect(ACCEPT).toMatch(/if \(!checkIn\) \{/)
    /* Since 22 November a late joiner starts in the team's current session (theSessionANewcomerStartsIn, which is 1 when the team has
       not begun), and that first conversation is still their first. */
    expect(ACCEPT).toMatch(/sessionNumber: await theSessionANewcomerStartsIn\(this\.prisma, ground\.id\), status: CheckInStatus\.NOT_STARTED/)
  })

  it('but never for somebody who has already completed one', () => {
    /**
     * The control, and the one that matters most: minting a fresh session 1 for a person at the
     * end of a finished ground would reopen a closed account.
     */
    expect(ACCEPT).toMatch(/const everCompleted = await this\.prisma\.checkIn\.findFirst/)
    expect(ACCEPT).toMatch(/if \(!everCompleted\) \{/)
  })

  it('and looks for an existing open session before creating anything', () => {
    const body = ACCEPT.slice(ACCEPT.indexOf('let checkIn = await'))
    expect(body.indexOf('findFirst')).toBeLessThan(body.indexOf('checkIn.create'))
  })
})
