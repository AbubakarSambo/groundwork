import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BillingPage } from './BillingPage'
import { billingApi } from '@/api/billing'

/**
 * WHATSAPP ON PLAN AND BILLING. Updated 25 December 2026: WhatsApp is part of every plan and of the free month (Hafsah,
 * 10 December 2026), replacing the paid add-on of decision 78. There is no switch, no price of its own and no limit on people.
 * An admin reads that it is included for everyone, how many of the month's messages have gone, and what happens when they run out,
 * in the server's own sentence. Nobody else is served the use or the limit.
 */
const m = vi.hoisted(() => ({
  role: 'ADMIN',
  status: {} as any,
  pricing: {} as any,
  whatsapp: {} as any,
  /** The platform switch (U.6, GET /auth/whatsapp) - on by default, so the existing tests below
   *  keep reading the WhatsApp part; a dedicated block turns it off. */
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

const PLANS = [{ plan: 'GROWTH', amountCents: 90000, memberCap: 100, label: 'GROWTH', hasStripePrice: true, updatedAt: '' }]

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

const whatsappPart = async () => {
  const heading = await screen.findByRole('heading', { name: 'WhatsApp' })
  return heading.closest('section') ?? heading.parentElement!
}
const AT_THE_LIMIT = 'If your organisation sends all 2,000 messages in a month, nothing more is sent by WhatsApp until the next month begins. Check-ins carry on in the app, and you are told once.'

describe('an admin the server has not sent the month’s messages to', () => {
  it('reads that WhatsApp is included, and no count or limit the page made up', async () => {
    renderIt()
    const part = await whatsappPart()
    expect(part.textContent).toContain('It’s included in your plan, for everyone.')
    expect(part.textContent).not.toMatch(/\d|messages/)
  })
})

describe('Grace, an admin', () => {
  beforeEach(() => { m.whatsapp = WHATSAPP_ON })

  it('reads that WhatsApp is included, this month’s messages with the served numbers, and what happens at the limit', async () => {
    renderIt()
    const part = await whatsappPart()
    expect(part.textContent).toContain('It’s included in your plan, for everyone.')
    expect(part.textContent).toContain('412 of 2,000 messages sent this month.')
    expect(part.textContent).toContain(AT_THE_LIMIT)
    expect(part.textContent).not.toContain('Your organisation has used all')
  })

  it('there is no switch to turn WhatsApp on or off, and no way to ask the server to', async () => {
    renderIt()
    await whatsappPart()
    expect(screen.queryByRole('switch')).toBeNull()
    const { billingApi: real } = await vi.importActual<typeof import('@/api/billing')>('@/api/billing')
    expect((real as any).setWhatsApp).toBeUndefined()
  })

  it('at the limit, the sentence that it is reached replaces the one about reaching it, in the served words', async () => {
    m.whatsapp = WHATSAPP_AT_LIMIT
    renderIt()
    const part = await whatsappPart()
    expect(part.textContent).toContain('2,000 of 2,000 messages sent this month.')
    expect(part.textContent).toContain('Your organisation has used all 2,000 of its WhatsApp messages for October. Nothing more is sent by WhatsApp until 1 November 2026. Check-ins carry on in the app, so nobody misses one.')
    expect(part.textContent).not.toContain('If your organisation sends all 2,000 messages in a month')
  })
})

/* Was the add-on switched off (known issue U16). There is no add-on now (10 December 2026): every organisation reads the same. */
describe('an organisation that never turned WhatsApp on reads it as included, like everybody else', () => {
  beforeEach(() => { m.whatsapp = WHATSAPP_ON })

  it('reads no off sentence, no price and no charge for each person', async () => {
    renderIt()
    const part = await whatsappPart()
    expect(part.textContent).toContain('It’s included in your plan, for everyone.')
    expect(part.textContent).not.toMatch(/is off for your organisation|turn WhatsApp on|per person|second line|\$\d/)
  })

  it('reads the allowance, since WhatsApp is always on for it', async () => {
    renderIt()
    expect(await screen.findByText('412 of 2,000 messages sent this month.')).toBeTruthy()
  })
})

describe('the platform switch is off (U.6, screen fault 2): no WhatsApp part, only that every plan includes it', () => {
  beforeEach(() => { m.platformOn = false; m.whatsapp = WHATSAPP_ON })

  /* 10 December 2026: a plan's own card says what the plan includes, whether the platform switch is on or not. */
  it('Kilima, an admin, reads no WhatsApp part, no messages and no limit', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('Growth, $900 a month.'))
    expect(screen.queryByRole('heading', { name: /WhatsApp/ })).toBeNull()
    expect(text()).not.toMatch(/messages sent|2,000/)
    /* The five plans' own cards, and nowhere else. */
    expect(text().match(/WhatsApp included/g)).toHaveLength(5)
    expect(text().match(/WhatsApp/g)).toHaveLength(5)
    expect(text()).toContain('Up to 100 people. WhatsApp included')
  })

  it('does not even ask the server for the month\'s messages', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('Growth, $900 a month.'))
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
    expect(screen.queryByRole('heading', { name: /WhatsApp/ })).toBeNull()
    expect(text()).not.toMatch(/WhatsApp/)
  })
})

describe('no price, limit or number of months is written into the screen', () => {
  const PAGE = readFileSync(join(__dirname, 'BillingPage.tsx'), 'utf8')
  const start = PAGE.indexOf('heading="WhatsApp" id="billing-whatsapp"')
  const end = PAGE.indexOf('</Section>', start) + '</Section>'.length
  const section = PAGE.slice(PAGE.lastIndexOf('{whatsappIsOn', start), end)

  it('no digit sits beside a currency sign or the word "month": every limit is served', () => {
    expect(section.length).toBeGreaterThan(0)
    expect(section).not.toMatch(/[$£€]\s*\d/)
    expect(section).not.toMatch(/\d+\s*months?\b/i)
  })
})

/*
 * THE FREE MONTH. Was decision D1 of 13 October 2026 (a free WhatsApp month). Since 10 December 2026 WhatsApp is included in the
 * free month for everyone, so this part reads the same as in any other month.
 */
describe('the free month, as the admin reads it', () => {
  it('says WhatsApp is included, with no limit on people and nothing to add after', async () => {
    m.status = { ...STATUS, subscription: { plan: null, status: null, periodEnd: null, endsAt: null }, onTheHouse: { plan: 'GROWTH', until: '2026-11-13T00:00:00.000Z', freeTrial: true } }
    m.whatsapp = WHATSAPP_ON
    renderIt()
    const part = await whatsappPart()
    expect(part.textContent).toContain('It’s included in your plan, for everyone.')
    expect(text()).not.toMatch(/free for up to|add it to your subscription|switch above/)
  })
})
