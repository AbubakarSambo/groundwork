import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BillingPage } from './BillingPage'
import { billingApi } from '@/api/billing'

/**
 * WHATSAPP ON PLAN AND BILLING. Updated 24 December 2026: WhatsApp is part of every plan and of the free month (Hafsah,
 * 10 December 2026), replacing the paid add-on of decision 78. There is no switch, no price and no free-people cap any more;
 * an admin reads one short card, "WhatsApp is included in your plan.", and the month's messages against the plan's limit,
 * every sentence exactly as served. Nobody else is served the use or the limit.
 */
const m = vi.hoisted(() => ({
  role: 'ADMIN',
  status: {} as any,
  pricing: {} as any,
  whatsapp: {} as any,
  /** The platform switch (U.6, GET /auth/whatsapp) - on by default, so the existing tests below
   *  keep reading the organisation's own add-on exactly as before; a dedicated block turns it off. */
  platformOn: true,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: any) => sel({ user: { id: 'u1', role: m.role, organizationId: 'o1', organization: { name: 'Baridi Appliances' } } }),
}))
vi.mock('@/api/grounds', () => ({ groundsApi: { list: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/client', () => ({
  apiClient: {
    get: vi.fn().mockImplementation(async (url: string) => (
      url === '/auth/whatsapp' ? { data: { on: m.platformOn } } : { data: { open: {} } }
    )),
    post: vi.fn(),
  },
}))

vi.mock('@/api/billing', async () => {
  const actual = await vi.importActual<typeof import('@/api/billing')>('@/api/billing')
  return {
    ...actual,
    billingApi: {
      status: vi.fn().mockImplementation(async () => m.status),
      getPricing: vi.fn().mockImplementation(async () => m.pricing),
      getContributorCodes: vi.fn().mockResolvedValue([]),
      getWhatsApp: vi.fn().mockImplementation(async () => m.whatsapp),
      createSubscription: vi.fn(), changeSubscriptionPlan: vi.fn(), portal: vi.fn(),
      cancelSubscription: vi.fn(), keepSubscription: vi.fn(), pauseSubscription: vi.fn(), resumeSubscription: vi.fn(),
    },
  }
})

const PLANS = [{ plan: 'GROWTH', amountCents: 40000, memberCap: 100, label: 'GROWTH', hasStripePrice: true, updatedAt: '' }]

const STATUS = {
  subscription: { plan: 'GROWTH', status: 'active', periodEnd: '2026-10-01T09:00:00.000Z', endsAt: null, freeExtensionUsed: false },
  people: { count: 27, cap: 100 },
  onTheHouse: null,
  usage: { checkIns: 38, reportsReleased: 12, peopleTakingPart: 25 },
  activeGrounds: [],
  card: { brand: 'visa', last4: '4417' },
  invoices: [],
}

/** The admin shape `whatTheyRead` serves, with the limit not yet reached. */
const WHATSAPP_ON = {
  use: { month: '2026-10', sent: 412, limit: 2000, startsAgainOn: '2026-11-01T00:00:00.000Z' },
  sending: true,
  heldBecause: null,
  says: {
    included: 'WhatsApp is included in your plan.',
    use: 'Your organisation has sent 412 of its 2,000 WhatsApp messages this month.',
    atTheLimit: 'If your organisation sends all 2,000 messages in a month, nothing more is sent by WhatsApp until the next month begins. Check-ins carry on in the app, and you are told once.',
    reachedTheLimit: null as string | null,
    held: null as string | null,
  },
}

const WHATSAPP_AT_LIMIT = {
  ...WHATSAPP_ON,
  sending: false,
  heldBecause: 'at the limit' as const,
  use: { ...WHATSAPP_ON.use, sent: 2000 },
  says: {
    ...WHATSAPP_ON.says,
    use: 'Your organisation has sent 2,000 of its 2,000 WhatsApp messages this month.',
    reachedTheLimit: 'Your organisation has used all 2,000 of its WhatsApp messages for October. Nothing more is sent by WhatsApp until 1 November 2026. Check-ins carry on in the app, so nobody misses one.',
    held: 'Your organisation has used all its WhatsApp messages for this month, so this check-in stays in the app. WhatsApp starts again on 1 November 2026.',
  },
}

const WHATSAPP_MINIMAL = { sending: true, says: null }

function renderIt() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/billing']}><BillingPage /></MemoryRouter>
    </QueryClientProvider>,
  )
}

const text = () => document.body.textContent ?? ''

beforeEach(() => {
  vi.clearAllMocks()
  m.role = 'ADMIN'
  m.platformOn = true
  m.pricing = { plans: PLANS, free: { groundLimit: 10, memberLimit: 5 }, trial: { on: false, teamsUnder: 20, months: 1 } }
  m.status = STATUS
  m.whatsapp = WHATSAPP_MINIMAL
})

describe('the switch is off (how it ships): nothing about WhatsApp shows, even to an admin', () => {
  it('the section is absent', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('Growth, $400 a month.'))
    expect(screen.queryByRole('heading', { name: 'WhatsApp check-ins' })).toBeNull()
    expect(text()).not.toMatch(/WhatsApp/)
  })
})

describe('Grace, an admin, once the switch is on', () => {
  beforeEach(() => { m.whatsapp = WHATSAPP_ON })

  it('reads that WhatsApp is included and this month’s use, exactly as served', async () => {
    renderIt()
    const section = await screen.findByRole('heading', { name: 'WhatsApp check-ins' })
    const region = section.closest('section') ?? section.parentElement!
    expect(region.textContent).toContain('WhatsApp is included in your plan.')
    expect(region.textContent).toContain('Your organisation has sent 412 of its 2,000 WhatsApp messages this month.')
    expect(region.textContent).toContain('If your organisation sends all 2,000 messages in a month, nothing more is sent by WhatsApp until the next month begins. Check-ins carry on in the app, and you are told once.')
    expect(region.textContent).not.toContain('Your organisation has used all')
  })

  it('there is no switch to turn WhatsApp on or off, and no way to ask the server to', async () => {
    renderIt()
    await screen.findByRole('heading', { name: 'WhatsApp check-ins' })
    expect(screen.queryByRole('switch')).toBeNull()
    expect((billingApi as any).setWhatsApp).toBeUndefined()
  })

  it('at the limit, "Reached" replaces "At the limit", in the served words', async () => {
    m.whatsapp = WHATSAPP_AT_LIMIT
    renderIt()
    const section = await screen.findByRole('heading', { name: 'WhatsApp check-ins' })
    const region = section.closest('section') ?? section.parentElement!
    expect(region.textContent).toContain('Your organisation has used all 2,000 of its WhatsApp messages for October. Nothing more is sent by WhatsApp until 1 November 2026. Check-ins carry on in the app, so nobody misses one.')
    expect(region.textContent).not.toContain('If your organisation sends all 2,000 messages in a month')
  })
})

/* Was the add-on switched off (known issue U16). There is no add-on now (10 December 2026): every organisation reads the same card. */
describe('an organisation that never turned WhatsApp on reads it as included, like everybody else', () => {
  it('reads no off sentence, no price and no per-person charge', async () => {
    m.whatsapp = WHATSAPP_ON
    renderIt()
    const section = await screen.findByRole('heading', { name: 'WhatsApp check-ins' })
    const region = section.closest('section') ?? section.parentElement!
    expect(region.textContent).toContain('WhatsApp is included in your plan.')
    expect(region.textContent).not.toMatch(/is off for your organisation|turn WhatsApp on|per person|second line|\$\d/)
  })

  it('reads the allowance, since WhatsApp is always on for it', async () => {
    m.whatsapp = WHATSAPP_ON
    renderIt()
    expect(await screen.findByText('Your organisation has sent 412 of its 2,000 WhatsApp messages this month.')).toBeTruthy()
  })
})

describe('the platform switch is off (U.6, screen fault 2): nothing about WhatsApp shows, even with the add-on itself on', () => {
  beforeEach(() => { m.platformOn = false; m.whatsapp = WHATSAPP_ON })

  it('Kilima, an admin, reads nothing about WhatsApp at all', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('Growth, $400 a month.'))
    expect(screen.queryByRole('heading', { name: 'WhatsApp check-ins' })).toBeNull()
    expect(text()).not.toMatch(/WhatsApp/)
  })

  it('does not even ask the server for the add-on\'s own state', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('Growth, $400 a month.'))
    expect(billingApi.getWhatsApp).not.toHaveBeenCalled()
  })
})

describe('somebody who is not an admin', () => {
  beforeEach(() => { m.role = 'MEMBER' })

  /* B-216 (said why in the commit): the dead-end sentence this used to check for is gone, replaced
     by the shared door's own wording, with a way back. */
  it('reads only that an admin can open this, nothing about WhatsApp', async () => {
    renderIt()
    await waitFor(() => expect(screen.getByText('Only an admin can open Plan and billing.')).toBeTruthy())
    expect(screen.queryByRole('heading', { name: 'WhatsApp check-ins' })).toBeNull()
    expect(text()).not.toMatch(/WhatsApp/)
  })
})

describe('no price, limit or number of months is written into the screen', () => {
  const PAGE = readFileSync(join(__dirname, 'BillingPage.tsx'), 'utf8')
  /* Renamed 15 October (fix list item 6): "WhatsApp check-ins", the light prototype's heading (s73). */
  const start = PAGE.indexOf('heading="WhatsApp check-ins"')
  const end = PAGE.indexOf('</Section>', start) + '</Section>'.length
  const section = PAGE.slice(PAGE.lastIndexOf('{isWhatsAppBillingAdmin', start), end)

  it('no digit sits beside a currency sign or the word "month": every price and limit comes from `whatsapp.says`', () => {
    expect(section.length).toBeGreaterThan(0)
    expect(section).not.toMatch(/[$£€]\s*\d/)
    expect(section).not.toMatch(/\d+\s*months?\b/i)
  })
})

/*
 * THE FREE MONTH. Was decision D1 of 13 October 2026 (a free WhatsApp month, for up to 20 people from 25 November). Since
 * 10 December 2026 WhatsApp is included in the free month for everyone, so the card reads the same as in any other month.
 */
describe('the free month, as the admin reads it', () => {
  it('says WhatsApp is included, with no cap on people and nothing to add after', async () => {
    m.whatsapp = WHATSAPP_ON
    renderIt()
    await waitFor(() => expect(text()).toContain('WhatsApp is included in your plan.'))
    expect(text()).not.toMatch(/free for up to|add it to your subscription|switch above/)
  })
})
