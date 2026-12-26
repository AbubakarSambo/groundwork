import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { SomebodyWhoDoesNotSignIn } from './SomebodyWhoDoesNotSignIn'

vi.mock('@/api/client', () => ({ apiClient: { post: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

/** D-019, AS LERATO, TAUSI POTTERY'S ADMIN, READS PEOPLE: her chair, Margaret, added by the one path that adds somebody who never signs in. */
const SAID = 'I have added Margaret. Margaret does not need to register or sign in to anything. The email introduction has been sent. The WhatsApp introduction has been sent.'
const show = () => render(<QueryClientProvider client={new QueryClient()}><SomebodyWhoDoesNotSignIn /></QueryClientProvider>)
beforeEach(() => vi.clearAllMocks())

describe('somebody who does not sign in, on People', () => {
  it('says what it is for, in a full sentence', () => {
    show()
    expect(screen.getByText('Somebody who does not sign in')).toBeTruthy()
    expect(screen.getByText('Add somebody senior, like your chair, who will never sign in. Groundwork introduces them by email and on WhatsApp, and knows them when they write.')).toBeTruthy()
  })

  it('adds Margaret through POST /executives, with her introductions approved, and shows the server\'s own sentence', async () => {
    ;(apiClient.post as any).mockResolvedValue({ data: { said: SAID } })
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Add somebody who does not sign in' }))
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Margaret' } })
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Wairimu' } })
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'margaret@tausipottery.test' } })
    fireEvent.change(screen.getByLabelText('WhatsApp number'), { target: { value: '+254722500150' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add and introduce them' }))
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/executives', { firstName: 'Margaret', lastName: 'Wairimu', email: 'margaret@tausipottery.test', whatsappNumber: '+254722500150', permissions: { messaging: true } }))
    expect(await screen.findByText(SAID)).toBeTruthy()
  })

  /* D-025: nothing is asked for that the admin did not say. What she is here, and her year-end report, are sent only when Lerato gives them. */
  it('sends what Lerato calls her, and asks for her year-end report only when Lerato ticks it', async () => {
    ;(apiClient.post as any).mockResolvedValue({ data: { said: SAID } })
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Add somebody who does not sign in' }))
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Grace' } })
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Achola' } })
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'grace.achola@mailbox.test' } })
    fireEvent.change(screen.getByLabelText('What they are here'), { target: { value: 'board member' } })
    expect(screen.getByText('Prepare their year-end report and keep a list of what is still outstanding for them.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Add and introduce them' }))
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/executives', { firstName: 'Grace', lastName: 'Achola', email: 'grace.achola@mailbox.test', role: 'board member', permissions: { messaging: true } }))

    ;(apiClient.post as any).mockClear()
    fireEvent.click(await screen.findByRole('button', { name: 'Add somebody who does not sign in' }))
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Faith' } })
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Njambi' } })
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'faith.njambi@mailbox.test' } })
    fireEvent.click(screen.getByRole('switch', { name: 'Prepare their year-end report' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add and introduce them' }))
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/executives', { firstName: 'Faith', lastName: 'Njambi', email: 'faith.njambi@mailbox.test', yearEndWork: true, permissions: { messaging: true } }))
  })

  it('cannot be sent without a name and an email address', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Add somebody who does not sign in' }))
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Margaret' } })
    expect((screen.getByRole('button', { name: 'Add and introduce them' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
