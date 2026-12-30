import { it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SetupBlock } from '@/components/gw/ui'

/** Each question on the last step is one line: a tick when it is settled, and it says it can be skipped when it is not (Hafsah, 25 December 2026). */
it('ticks what is done, says what can be skipped, and opens with a tap', () => {
  render(<><SetupBlock heading="Name" said="Sales team" done>a</SetupBlock><SetupBlock heading="Who’s in it" said="Only you so far">b</SetupBlock></>)
  expect(document.querySelectorAll('.nl-check.on')).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Name, Sales team. Done. Change' })).toBeTruthy()
  const who = screen.getByRole('button', { name: 'Who’s in it, Only you so far. You can skip this. Change' })
  fireEvent.click(who)
  expect(who).toHaveAttribute('aria-expanded', 'true')
})
