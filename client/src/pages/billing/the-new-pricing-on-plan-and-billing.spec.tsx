import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BillingPage } from './BillingPage'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

/**
 * THE NEW PRICING ON PLAN AND BILLING (fix list item 6; the light prototype's s73), as Grace, Baridi's admin, reads it.
 *
 * Baridi Appliances. Grace is an admin; Wairimu a lead; Miriam takes part; Tomas is a guest. The
 * words are the prototype's (docs/prototype/screens/F2-billing/settings-billing.txt and upgrade.txt),
 * and every number comes from the server: the plans and prices from the pricing table, the people
 * from the seat count, the free limits and the trial from the platform settings.
 */
const m = vi.hoisted(() => ({
  role: 'ADMIN',
  status: {} as any,
  pricing: {} as any,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: any) => sel({ user: { id: 'u1', role: m.role, organizationId: 'o1', organization: { name: 'Baridi Appliances' } } }),
}))
vi.mock('@/api/grounds', () => ({ groundsApi: { list: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/api/client', () => ({ apiClient: { get: vi.fn().mockResolvedValue({ data: { open: {} } }), post: vi.fn() } }))
vi.mock('@/api/billing', async () => {
  const actual = await vi.importActual<typeof import('@/api/billing')>('@/api/billing')
  return {
    ...actual,
    billingApi: {
      status: vi.fn().mockImplementation(async () => m.status),
      getPricing: vi.fn().mockImplementation(async () => m.pricing),
      getContributorCodes: vi.fn().mockResolvedValue([]),
      /* WhatsApp is covered on its own, in the-whatsapp-add-on-as-each-reader-sees-it.spec.tsx;
         the minimal shape here just keeps this page's own query from erroring in every test above. */
      getWhatsApp: vi.fn().mockResolvedValue({ sending: true, says: null }),
      createSubscription: vi.fn(), changeSubscriptionPlan: vi.fn().mockResolvedValue({ plan: 'STARTER', periodEnd: null }), portal: vi.fn(),
      cancelSubscription: vi.fn(), keepSubscription: vi.fn(), pauseSubscription: vi.fn(), resumeSubscription: vi.fn(),
    },
  }
})

const PLANS = [
  { plan: 'STARTER', amountCents: 5000, memberCap: 5 },
  { plan: 'SMALL_TEAM', amountCents: 19000, memberCap: 20 },
  { plan: 'GROWTH', amountCents: 90000, memberCap: 100 },
  { plan: 'BUSINESS', amountCents: 215000, memberCap: 250 },
  { plan: 'SCALE', amountCents: 415000, memberCap: 500 },
  { plan: 'ENTERPRISE', amountCents: null, memberCap: null },
].map((p) => ({ ...p, label: p.plan, hasStripePrice: true, updatedAt: '', extraSeatCents: p.amountCents == null ? null : 1000 }))

/*
 * What the server says for Baridi on Small Team with 27 people. WhatsApp is part of every plan's price (Hafsah, 10 December
 * 2026), so the prices are the new ones ($190 for 20, +$10 a seat) and the month has no WhatsApp line.
 */
const MONTH = {
  people: 27,
  plan: 'SMALL_TEAM',
  included: 'Small Team, 20 seats included, plus 7 extra at +$10 each',
  peopleSays: 'Each person at Baridi Appliances takes a seat. Guests from other companies are free, up to 5 for each paid person. Your plan includes a set number of seats; each extra seat is +$10 a month. You see the price before an invitation goes.',
  lines: [
    { says: 'Small Team', amount: '$190' },
    { says: '7 extra seats × $10', amount: '$70' },
  ],
  total: { says: 'This month', amount: '$260' },
  free: null,
  priceChanges: 'Your price only changes when you add people or move plan.',
  cheaper: null,
  plansNote: 'Any plan: +$10 per extra seat',
  plans: [
    ['STARTER', 'Starter', '$50/mo', '5 people', '$270'],
    ['SMALL_TEAM', 'Small Team', '$190/mo', '20 people', '$260'],
    ['GROWTH', 'Growth', '$900/mo', '100 people', '$900'],
    ['BUSINESS', 'Business', '$2,150/mo', '250 people', '$2,150'],
    ['SCALE', 'Scale', '$4,150/mo', '500 people', '$4,150'],
  ].map(([plan, name, price, includes, forYou]) => ({ plan, name, price, includes, extraSeats: '+$10 each', whatsapp: 'WhatsApp included', forYou, yours: plan === 'SMALL_TEAM' })),
  forHowMany: 'For 27',
}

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
  m.role = 'ADMIN'
  m.pricing = { plans: PLANS, free: { groundLimit: 10, memberLimit: 5 }, trial: { on: true, teamsUnder: 20, months: 1 } }
  m.status = {
    subscription: { plan: 'SMALL_TEAM', status: 'active', periodEnd: '2026-11-01T09:00:00.000Z', endsAt: null, freeExtensionUsed: false },
    people: { count: 27, cap: 20 },
    onTheHouse: null,
    activeGrounds: [],
    card: { brand: 'visa', last4: '4417' },
    invoices: [],
    startedWith: { said: 'more', line: 20, says: 'Baridi Appliances started with 27.' },
    month: MONTH,
  }
})

describe('Grace, on Small Team with 27 people', () => {
  it('reads her plan, the people, this month line by line and the next payment, in the prototype\'s words', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('Small Team, 20 seats included, plus 7 extra at +$10 each'))
    expect(text()).toContain('Each person at Baridi Appliances takes a seat. Guests from other companies are free, up to 5 for each paid person. Your plan includes a set number of seats; each extra seat is +$10 a month. You see the price before an invitation goes.')
    for (const [a, b] of [['Small Team', '$190'], ['7 extra seats × $10', '$70'], ['This month', '$260']]) {
      expect(text()).toContain(a)
      expect(text()).toContain(b)
    }
    expect(text()).not.toMatch(/people used it|switched off|per person who uses it/)
    expect(screen.getAllByRole('cell', { name: 'Included' })).toHaveLength(5)
    expect(text()).toContain('Next payment 1 November, by card ending 4417. Your price only changes when you add people or move plan.')
    expect(text()).toContain('Any plan: +$10 per extra seat')
    expect(text()).toContain('For 27')
    expect(text()).toContain('Every team gets 1 month free, WhatsApp included. No card required. Organisations that were already using Groundwork get it too. Baridi Appliances started with 27.')
    expect(screen.getByRole('heading', { name: 'Free month' })).toBeTruthy()
    expect(screen.getAllByText('Move to this')).toHaveLength(4)
    /* The old rule on who counts is gone (20-day run, D-078): it disagreed with the guests rule beside it, and the page never says "account". */
    expect(text()).not.toContain('Guests without an account')
    expect(text()).not.toMatch(/\baccounts?\b/i)
    expect(text()).not.toMatch(/3 months|undefined|NaN/)
  })

  it('the counter shows what more people would cost, and changes nothing', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('For 27'))
    fireEvent.click(screen.getByRole('button', { name: 'One more' }))
    await waitFor(() => expect(text()).toContain('For 28'))
    expect(text()).toContain('Small Team, 20 seats included, plus 8 extra at +$10 each')
    expect(text()).toContain('8 extra seats × $10')
    expect(text()).toContain('$270')
    fireEvent.click(screen.getByRole('button', { name: 'One fewer' }))
    await waitFor(() => expect(text()).toContain('For 27'))
  })

  it('a cheaper plan is suggested with a button, and only her press moves her', async () => {
    const { billingApi } = await import('@/api/billing')
    m.status = { ...m.status, subscription: { ...m.status.subscription, plan: 'GROWTH' }, people: { count: 12, cap: 100 },
      month: { ...MONTH, people: 12, plan: 'GROWTH', included: 'Growth, 100 seats included', lines: [{ says: 'Growth', amount: '$900' }], total: { says: 'This month', amount: '$900' },
        cheaper: { plan: 'STARTER', says: 'Cheaper for 12 people: Starter with 7 extra seats, $120 a month instead of $900.', button: 'Switch to Starter' } } }
    renderIt()
    await waitFor(() => expect(text()).toContain('Cheaper for 12 people: Starter with 7 extra seats, $120 a month instead of $900.'))
    expect(billingApi.changeSubscriptionPlan).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Starter' }))
    await waitFor(() => expect(billingApi.changeSubscriptionPlan).toHaveBeenCalledWith('STARTER'))
  })

  it('a lead never opens the page', async () => {
    m.role = 'LEAD'
    renderIt()
    await waitFor(() => expect(text()).not.toContain('This month'))
    expect(text()).not.toContain('$260')
  })
})
