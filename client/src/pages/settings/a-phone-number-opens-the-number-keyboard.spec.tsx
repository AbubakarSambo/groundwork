import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SettingsPage } from './SettingsPage'
import { TheirNumberInTheRow } from '@/pages/org/their-number'
import { useAuthStore } from '@/stores/auth'

/**
 * A PHONE NUMBER IS TYPED INTO A PHONE FIELD (Halden quarter test, R97). The box for your own number in Settings was a plain text
 * box, so a phone opened the letter keyboard, and People's box for somebody else's number was the same. Each is the one phone box
 * now, read here as a person reaches it: press Change, and the box is a phone field with the number keyboard.
 */
vi.mock('@/lib/whatsapp-is-on', () => ({ useWhatsAppIsOn: () => true }))

const wrap = (ui: React.ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>,
)

const isAPhoneField = (box: HTMLElement) => {
  expect(box.getAttribute('type')).toBe('tel')
  expect(box.getAttribute('inputmode')).toBe('tel')
}

describe('a phone number box', () => {
  it('in Settings, your own number, is a phone field', async () => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: { id: 'u1', email: 'ebele@halden.test', firstName: 'Ebele', lastName: '', role: 'ADMIN', organizationId: 'o1', organizationName: 'Halden', phoneNumber: '+2348030000001' } as any,
    } as any)
    wrap(<SettingsPage />)
    const row = (await screen.findByText('+234 803 000 0001')).closest('div')!.parentElement!
    fireEvent.click(Array.from(row.querySelectorAll('button')).find((b) => b.textContent === 'Change') ?? screen.getAllByRole('button', { name: 'Change' })[0])
    isAPhoneField(screen.getByLabelText('Your phone number'))
  })

  it('on People, somebody else’s number, is a phone field', () => {
    wrap(<TheirNumberInTheRow m={{ id: 'musa', phoneNumber: '+2348030000002' } as any} first="Musa" whatsappOn />)
    fireEvent.click(screen.getByRole('button', { name: 'Change the phone number for Musa' }))
    isAPhoneField(screen.getByLabelText('Phone number for Musa'))
  })
})
