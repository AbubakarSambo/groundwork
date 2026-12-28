import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

/**
 * FAULT 6 (LIVE RE-WALK): "THIS ISN'T RIGHT, CORRECT IT" WAS DARK BLUE ON NAVY, AT 1440 AND 375.
 *
 * `TheReportYouSawAtTheEnd`'s own opening summary sits on a dark card (`.gw-head`, `background:
 * var(--gw-dark)`), and the correction link inside it (`correctionSlot`, supplied by
 * EntryChatPage.tsx) carried only `gwui-plain-link`, whose default ink is `var(--gw-navy)` -
 * unreadable on the ground it sits on.
 *
 * Fixed in the shared stylesheet both reports already draw from (CLOSE_SHEET, the-shape-every-
 * close-is-drawn-in.tsx), scoped to `.gw-head .gwui-plain-link` - not with an inline colour or a
 * new one-off class on EntryChatPage.tsx, which (as a rebuilt page) may carry neither
 * (the-rebuilt-pages-use-only-the-new-parts.spec.ts; one-off-uses-only-go-down.spec.ts, which
 * does not let a file gain its first one-off use).
 */
const entryChatSrc = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'EntryChatPage.tsx'),
  'utf8',
)
const closeSheetSrc = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'components', 'gw', 'the-shape-every-close-is-drawn-in.tsx'),
  'utf8',
)

describe('the correction link inside the dark summary card is readable on it', () => {
  it('the shared stylesheet gives a light ink to a plain link inside the dark head, and nowhere else', () => {
    expect(closeSheetSrc).toMatch(/\.gw-close \.gw-head \.gwui-plain-link\s*\{\s*color:\s*rgba\(255,\s*255,\s*255,\s*\.\d+\)/)
    /* Scoped to `.gw-head`: every other `.gwui-plain-link` in the product - navy on white - is
       untouched, including the second correction link on this very report (`renderCorrect`, used
       inside "What's still open", a white card). */
    expect(closeSheetSrc).not.toMatch(/^\.gwui-plain-link\s*\{/m)
  })

  /* UPDATED (Hafsah, 28 December 2026: the setup ends at its save): the dark summary card is no longer drawn on the setup page; it is read on My work. */
  it('and EntryChatPage.tsx no longer draws the dark summary card or its correction slot', () => {
    expect(entryChatSrc.indexOf('correctionSlot={')).toBe(-1)
  })
})
