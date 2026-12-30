import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const api = vi.hoisted(() => ({ organisationLogo: vi.fn(), setOrganisationLogo: vi.fn(), removeOrganisationLogo: vi.fn() }))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('@/api/auth', () => ({ authApi: api }))
vi.mock('sonner', () => ({ toast }))
import { TheOrganisationsLogo } from './TheOrganisationsLogo'

const draw = () => render(<QueryClientProvider client={new QueryClient()}><TheOrganisationsLogo /></QueryClientProvider>)
beforeEach(() => { vi.clearAllMocks() })

describe('the organisation’s logo, in Settings', () => {
  it('chooses a file, shows it, and removes it', async () => {
    api.organisationLogo.mockResolvedValue({ logoKey: null })
    api.setOrganisationLogo.mockResolvedValue({ logoKey: 'k1' })
    api.removeOrganisationLogo.mockResolvedValue({ logoKey: null })
    draw()
    expect(await screen.findByText('Your logo. It goes at the top of the emails your team gets.')).toBeTruthy()
    expect(screen.queryByText('Remove')).toBeNull()
    const file = new File(['x'], 'logo.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Choose a logo'), { target: { files: [file] } })
    expect((await screen.findByAltText('Your logo')).getAttribute('src')).toContain('/api/v1/logos/k1.png')
    fireEvent.click(screen.getByText('Remove'))
    await waitFor(() => expect(screen.queryByAltText('Your logo')).toBeNull())
  })

  it('refuses a file over 2 MB before sending it', async () => {
    api.organisationLogo.mockResolvedValue({ logoKey: null })
    draw()
    await screen.findByText('Not set')
    const file = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'logo.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Choose a logo'), { target: { files: [file] } })
    expect(toast.error).toHaveBeenCalled()
    expect(api.setOrganisationLogo).not.toHaveBeenCalled()
  })
})
