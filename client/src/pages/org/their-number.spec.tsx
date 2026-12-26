import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { apiClient } from '@/api/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TheirNumberInTheRow } from './their-number'

/**
 * A ROW'S PHONE LINE IS ONE PLAIN LINE (Hafsah, 21 November 2026, after a browser test): the number, whether it is connected, and
 * WhatsApp, as the server writes it (can-they-check-in-on-whatsapp.ts theirPhoneLine), with "Change" beside it.
 */
const row = (m: any) => render(<QueryClientProvider client={new QueryClient()}><TheirNumberInTheRow m={m} first="Imani" whatsappOn /></QueryClientProvider>)

describe('the phone line in a row on People', () => {
  /* Changed for recording 18: "Change" is held to the sentence's last word by a space that does not break, so it never sits on a
     line of its own under some people's numbers and at the end of others'. */
  it('reads the one line, and none of the three sentences it replaces', () => {
    const { container } = row({ id: 'imani', phoneNumber: '+254700100008', whatsappSays: 'Not connected yet. Nothing has been sent to this number.', phoneLine: '+254700100008, not connected yet. Can check in on WhatsApp in The new stock system, four depots.' })
    expect(container.textContent).toBe(' +254700100008, not connected yet. Can check in on WhatsApp in The new stock system, four depots.\u00a0Change')
    expect(container.textContent).not.toMatch(/Their phone number is|Nothing has been sent|Checks in/)
  })

  /* D-009: somebody on the roster who never signs in has a number on People, and it can always be changed there. */
  it('somebody who never signs in has their number, with Change, saved on their roster entry', async () => {
    const patch = vi.spyOn(apiClient, 'patch').mockResolvedValue({ data: { id: 'person:p-daniel', phoneNumber: '+254711300007' } } as any)
    const { container } = row({ id: 'person:p-daniel', noAccountYet: true, onTheRosterOnly: true, phoneNumber: '+254711300006', phoneLine: '+254711300006, not connected yet.' })
    expect(container.textContent).toBe(' +254711300006, not connected yet.\u00a0Change')
    fireEvent.click(screen.getByRole('button', { name: 'Change the phone number for Imani' }))
    fireEvent.change(screen.getByLabelText('Phone number for Imani'), { target: { value: '+254711300007' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/users/person:p-daniel', { phoneNumber: '+254711300007' }))
  })
})
