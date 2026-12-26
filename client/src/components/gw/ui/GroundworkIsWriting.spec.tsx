import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { GroundworkIsWriting } from './GroundworkIsWriting'
import { useAuthStore } from '@/stores/auth'

/**
 * THE SHARED "… IS WRITING" INDICATOR (Hafsah, 9 October). One part, used everywhere a
 * reply is awaited, now that replies arrive whole rather than streamed in piece by piece. Fails
 * before this file existed - there was no one part to test.
 */
describe('GroundworkIsWriting', () => {
  it('says "Your assistant is writing…" by default', () => {
    render(<GroundworkIsWriting />)
    expect(screen.getByText('Your assistant is writing…')).toBeTruthy()
  })

  /* The 21 December demo run (F1.8): the web check-in said "Groundwork is writing…" while the same check-in on WhatsApp spoke as Ask Halden Abuja. */
  it('says the assistant\'s own name, read from the organisation, for a person signed in to one', () => {
    useAuthStore.setState({ user: { id: 'u-1', firstName: 'Ngozi', organization: { name: 'Halden (demo)' } } as any })
    try {
      render(<GroundworkIsWriting />)
      expect(screen.getByText('Ask Halden is writing…')).toBeTruthy()
      expect(screen.queryByText(/Groundwork is writing/)).toBeNull()
    } finally {
      useAuthStore.setState({ user: null } as any)
    }
  })

  it('speaks as Ask, under Ask\'s own name, where one is given', () => {
    render(<GroundworkIsWriting name="Ask Kijani Foods" />)
    expect(screen.getByText('Ask Kijani Foods is writing…')).toBeTruthy()
  })

  it('reads its words to a screen reader: role="status" and aria-live="polite"', () => {
    render(<GroundworkIsWriting />)
    const status = screen.getByRole('status')
    expect(status.textContent).toContain('Your assistant is writing…')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('draws in Groundwork\'s own bubble shape and colours by default', () => {
    const { container } = render(<GroundworkIsWriting />)
    // Bubble.tsx squares the bottom-left corner on Groundwork's own turn.
    const bubble = container.firstElementChild as HTMLElement
    /* UPDATED 24 October: the prototype's .bub.them, whose values Bubble.spec.tsx pins. */
    expect(bubble.className).toBe('bub them')
  })

  it('draws no bubble of its own when `wrap` is false, for a caller that already has one', () => {
    const { container } = render(<GroundworkIsWriting wrap={false} />)
    expect(container.querySelector('[role="status"]')).toBeTruthy()
    // No bubble's own background/border-radius wraps it - just the status span itself.
    expect((container.firstElementChild as HTMLElement).getAttribute('role')).toBe('status')
  })
})
