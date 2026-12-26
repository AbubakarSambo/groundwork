import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BillingPage } from './BillingPage'
import { toast } from 'sonner'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

/**
 * PLAN AND BILLING, AS EACH PERSON READS IT (F2, U.19).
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
/* The people People lists (GET /users), which the plan line says beside the seats (D-069). Here everybody listed takes a seat. */
vi.mock('@/pages/org/people-here', async () => ({
  ...(await vi.importActual<typeof import('@/pages/org/people-here')>('@/pages/org/people-here')),
  fetchMembers: vi.fn().mockImplementation(async () => ({ data: [], meta: { total: m.status?.people?.count ?? 0 } })),
}))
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
      createSubscription: vi.fn(), changeSubscriptionPlan: vi.fn(), portal: vi.fn(),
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
].map((p) => ({ ...p, label: p.plan, hasStripePrice: true, updatedAt: '' }))
const TRIAL_OFF = { on: false, teamsUnder: 20, months: 3 }
const TRIAL_ON = { on: true, teamsUnder: 20, months: 3 }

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
  m.pricing = { plans: PLANS, free: { groundLimit: 10, memberLimit: 5 }, trial: TRIAL_OFF }
})

describe('Grace, an admin, on Growth', () => {
  beforeEach(() => {
    m.status = {
      subscription: { plan: 'GROWTH', status: 'active', periodEnd: '2026-10-01T09:00:00.000Z', endsAt: null, freeExtensionUsed: false },
      people: { count: 27, cap: 100, listed: 27, guestsSay: 'Guests from other companies are free, up to 5 for each paid person.' },
      onTheHouse: null,
      usage: { checkIns: 38, reportsReleased: 12, peopleTakingPart: 25 },
      activeGrounds: [],
      card: { brand: 'visa', last4: '4417' },
      invoices: [{ paidOn: '2026-09-01T09:00:00.000Z', amountCents: 90000, currency: 'USD' }],
    }
  })

  it('reads the prototype’s page, with her own numbers', async () => {
    renderIt()
    /* Updated 15 December 2026 (group C review): the plan is named once, so the people sentence says "the plan is for up to" without naming it again. */
    await waitFor(() => expect(text()).toContain('Growth, $900 a month. 27 people, and the plan is for up to 100. Each of them takes a seat.'))
    expect(screen.getByRole('heading', { name: 'Plan and billing' })).toBeTruthy()
    expect(text()).toContain('Baridi Appliances')
    expect(text()).toContain('1 October, $900, by card ending 4417.')
    /* Who takes a seat is the one guests sentence from common/seats.ts (Hafsah, 14 December 2026); F2's old line, which said a guest
       with an account takes a seat, is gone (20-day run, D-078), and the page never says "account". */
    expect(text()).toContain('Guests from other companies are free, up to 5 for each paid person.')
    expect(text()).not.toMatch(/\baccounts?\b/i)
    expect(text()).toContain('So far there have been 38 check-ins and 12 shared reports, with 25 people taking part.')
    expect(text()).toContain('Each plan is one monthly price, with as many check-ins and reports as you need.')
    expect(text()).toContain('For special needs, a lower price per person, or your own support person.')
    expect(text()).toContain('Pause, or cancel at the end of this period. Either way, everything stays readable.')
    expect(screen.getByText('Change card')).toBeTruthy()
  })

  it('every plan comes from the table, hers says "Your plan", and the others "Move to this"', async () => {
    renderIt()
    /* The page is drawn whole once its reads are in (page loads, 22 November 2026); until then it is out of sight. */
    await waitFor(() => expect(screen.queryByText('Getting your plan and billing')).toBeNull())
    expect(text()).toContain('$4,150/mo')
    expect(screen.getAllByText('Move to this')).toHaveLength(4)
    /* The tag on her plan's card; "Your plan" is also the name of a tab at the top of the page now. */
    expect(screen.getAllByText('Your plan', { selector: '.gwui-plan-card span' })).toHaveLength(1)
    expect(text()).toContain('Up to 500 people')
  })

  it('lists what she has paid', async () => {
    renderIt()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Invoices' })).toBeTruthy())
    expect(text()).toContain('1 September')
    expect(text()).toContain('$900, paid.')
  })

  it('says nothing about a free trial while it is off', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('Growth, $900 a month.'))
    expect(text()).not.toMatch(/free trial|months free/i)
  })

  /**
   * "STARTED WITH" (5 October, evening): `GET /billing/status` serves an admin `startedWith`, one
   * plain sentence about how the organisation began - never shown when the server has not served
   * it, and drawn exactly as it comes.
   */
  it('reads how it began, when the server serves it', async () => {
    m.status = {
      ...m.status,
      startedWith: { said: 'more', line: 20, says: 'When Baridi Appliances was set up, it had 20 or more people.' },
    }
    renderIt()
    await waitFor(() => expect(text()).toContain('When Baridi Appliances was set up, it had 20 or more people.'))
  })

  it('says nothing about how it began when the server has not served it', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('Growth, $900 a month.'))
    expect(text()).not.toMatch(/began on a plan/)
  })

  /*
   * B-231: "All 1 of your check-ins have unlimited sessions" DID NOT READ RIGHT FOR ONE CHECK-IN -
   * "All 1 of" is not how a person counts one thing, and "have" does not agree with "1" either.
   *
   * B-232: "All 2 of your check-ins have unlimited sessions..." read just as oddly for Grace, with
   * two check-ins - updated this test (it used to assert the "All 2" wording directly) because two
   * things reads as "Both", not "All 2 of". Three or more keeps "All N of your check-ins have...".
   *
   * 25 December 2026, the new design: one sentence for any number, "You have N check-ins running."
   */
  describe('"Your check-ins", subscribed', () => {
    it('with one check-in: "You have 1 check-in running."', async () => {
      const { groundsApi } = await import('@/api/grounds')
      ;(groundsApi.list as any).mockResolvedValueOnce([{ id: 'g1', label: 'Faith, first 90 days' }])
      m.status = { ...m.status, usage: { ...m.status.usage, checkIns: 1 } }
      renderIt()
      await waitFor(() => expect(screen.getByText('Your check-ins')).toBeTruthy())
      expect(await screen.findByText('You have 1 check-in running. Use them as often as you like. It costs nothing extra.')).toBeTruthy()
      expect(text()).not.toMatch(/All 1 of|1 check-ins/)
    })

    it('with two check-ins: "You have 2 check-ins running."', async () => {
      const { groundsApi } = await import('@/api/grounds')
      ;(groundsApi.list as any).mockResolvedValueOnce([
        { id: 'g1', label: 'Faith, first 90 days' },
        { id: 'g2', label: 'Leadership, Q3' },
      ])
      m.status = { ...m.status, usage: { ...m.status.usage, checkIns: 2 } }
      renderIt()
      await waitFor(() => expect(screen.getByText('Your check-ins')).toBeTruthy())
      expect(await screen.findByText('You have 2 check-ins running. Use them as often as you like. It costs nothing extra.')).toBeTruthy()
      expect(text()).not.toMatch(/All 2 of/)
    })

    it('with three check-ins: "You have 3 check-ins running."', async () => {
      const { groundsApi } = await import('@/api/grounds')
      ;(groundsApi.list as any).mockResolvedValueOnce([
        { id: 'g1', label: 'Faith, first 90 days' },
        { id: 'g2', label: 'Leadership, Q3' },
        { id: 'g3', label: 'Onboarding, Sam' },
      ])
      m.status = { ...m.status, usage: { ...m.status.usage, checkIns: 3 } }
      renderIt()
      await waitFor(() => expect(screen.getByText('Your check-ins')).toBeTruthy())
      expect(await screen.findByText('You have 3 check-ins running. Use them as often as you like. It costs nothing extra.')).toBeTruthy()
    })

    /* Bug 101 (release test, 21 November 2026): Msingi has three check-ins, and Grace may open two of them, not Imani's first ninety
       days. The line counts the organisation's check-ins, the same count as "So far there have been 3 check-ins". */
    it('Msingi: three check-ins, two of them hers to open, reads 3, never 2', async () => {
      const { groundsApi } = await import('@/api/grounds')
      ;(groundsApi.list as any).mockResolvedValueOnce([
        { id: 'g-stock', label: 'The new stock system, four depots' },
        { id: 'g-sales', label: 'Sales team, Q4' },
      ])
      m.status = { ...m.status, usage: { checkIns: 3, reportsReleased: 0, peopleTakingPart: 11 } }
      renderIt()
      expect(await screen.findByText('You have 3 check-ins running. Use them as often as you like. It costs nothing extra.')).toBeTruthy()
      expect(text()).toContain('So far there have been 3 check-ins and 0 shared reports, with 11 people taking part.')
      expect(text()).not.toMatch(/Both of your check-ins|You have 2 check-ins/)
    })
  })
})

/* Updated 23 November 2026: there is no free plan of check-ins any more (Hafsah, 22 November); an organisation nothing covers
   reads that it has no plan yet. */
describe('Grace, with nothing covering her organisation', () => {
  beforeEach(() => {
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false }, people: { count: 3, cap: 5, listed: 3 }, onTheHouse: null, activeGrounds: [], card: null, invoices: [] }
  })

  it('reads that she has no plan yet, and that nothing is charged until she chooses', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('No plan yet. Choose one below to open check-ins and add people.'))
    expect(text()).not.toMatch(/free plan|check-ins are free/i)
    expect(text()).toContain('Nothing is charged until you choose a plan.')
    expect(screen.getAllByText('Move to this')).toHaveLength(5)
    expect(screen.queryByText('Stopping')).toBeNull()
    expect(screen.queryByText('Change card')).toBeNull()
  })

  it('reads the one shared trial sentence once the trial is switched on', async () => {
    m.pricing = { ...m.pricing, trial: TRIAL_ON }
    renderIt()
    await waitFor(() => expect(text()).toContain('Every team gets 3 months free, WhatsApp included. No card required.'))
  })
})

describe('a new organisation once the switch is on, with no plan yet (U.19)', () => {
  it('reads that it has no plan, and nothing about a free plan', async () => {
    m.pricing = { ...m.pricing, trial: TRIAL_ON }
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false }, people: { count: 1, cap: 1, listed: 1 }, onTheFreePlan: false, onTheHouse: null, activeGrounds: [], card: null, invoices: [] }
    renderIt()
    await waitFor(() => expect(text()).toContain('No plan yet. Choose one below to open check-ins and add people.'))
    expect(text()).toContain('Nothing is charged until you choose a plan.')
    expect(text()).not.toMatch(/free plan|check-ins are free/i)
    expect(screen.getAllByText('Move to this')).toHaveLength(5)
  })

  it('an organisation made before the switch reads the same: no plan yet, never an old free plan', async () => {
    m.pricing = { ...m.pricing, trial: TRIAL_ON }
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null }, people: { count: 3, cap: 1, listed: 3 }, onTheHouse: null, activeGrounds: [], card: null, invoices: [] }
    renderIt()
    await waitFor(() => expect(text()).toContain('No plan yet. Choose one below to open check-ins and add people.'))
    expect(text()).not.toMatch(/free plan|10 check-ins/i)
  })
})

describe('Grace, inside the free trial’s months', () => {
  const inDays = (d: number) => new Date(Date.now() + d * 24 * 3600 * 1000).toISOString()

  it('reads the plan it covers and the day it ends, with nothing charged', async () => {
    m.pricing = { ...m.pricing, trial: TRIAL_ON }
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false }, people: { count: 12, cap: 20, listed: 12 }, onTheHouse: { plan: 'SMALL_TEAM', until: inDays(40), freeTrial: true }, activeGrounds: [], card: null, invoices: [] }
    renderIt()
    await waitFor(() => expect(text()).toMatch(/Small Team, free until \d+ \w+ \d{4}\. 12 people, and the plan is for up to 20\. Each of them takes a seat\./))
    expect(text()).toContain('Nothing is charged until you choose a plan.')
    expect(text()).not.toContain('Your free 3 months end on')
  })

  /* Local test of staging, 15 October: Baridi Appliances, in its free month, read "0 sessions left", "Free extension available"
     and "Add sessions" on a check-in with 55 of its 56 sessions to come. Nothing counts a session while a free run covers them. */
  it('a check-in in the free months reads that it costs nothing extra, never "0 check-ins left" or "Add check-ins"', async () => {
    m.pricing = { ...m.pricing, trial: TRIAL_ON }
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false }, people: { count: 4, cap: 20, listed: 4 }, onTheHouse: { plan: 'SMALL_TEAM', until: inDays(30), freeTrial: true }, activeGrounds: [], card: null, invoices: [] }
    const { groundsApi } = await import('@/api/grounds')
    ;(groundsApi.list as any).mockResolvedValueOnce([{ id: 'g1', label: 'Sales check-in', sessionsBalance: 0, isFreeGround: false, org: { freeExtensionUsed: false } }])
    renderIt()
    expect(await screen.findByText('You have 1 check-in running. Use them as often as you like. It costs nothing extra.')).toBeTruthy()
    expect(text()).not.toMatch(/(sessions?|check-ins?) left|Free extension available|Add (sessions|check-ins)/)
  })

  it('seven days before the end, reads what keeps it running', async () => {
    m.pricing = { ...m.pricing, trial: TRIAL_ON }
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false }, people: { count: 12, cap: 20, listed: 12 }, onTheHouse: { plan: 'SMALL_TEAM', until: inDays(5), freeTrial: true }, activeGrounds: [], card: null, invoices: [] }
    renderIt()
    await waitFor(() => expect(text()).toMatch(/Your free 3 months end on \d+ \w+/))
    expect(text()).toContain('Your team has 12 people, so Small Team, $190 a month, keeps everything running. Nothing is charged until you choose.')
    expect(screen.getByText('Choose Small Team')).toBeTruthy()
    expect(screen.getByText('See every plan')).toBeTruthy()
  })

  it('a team of 20 or more reads nothing about its size: the month is for any size (25 November 2026)', async () => {
    m.pricing = { ...m.pricing, trial: TRIAL_ON }
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false }, people: { count: 45, cap: 20, listed: 45 }, onTheHouse: { plan: 'SMALL_TEAM', until: inDays(40), freeTrial: true }, activeGrounds: [], card: null, invoices: [] }
    renderIt()
    await waitFor(() => expect(text()).toMatch(/Small Team, free until/))
    expect(text()).not.toMatch(/You now have 45 people|for teams of fewer than/)
  })

  it('reads nothing about the trial if the setting is switched off again', async () => {
    m.pricing = { ...m.pricing, trial: TRIAL_OFF }
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false }, people: { count: 12, cap: 20, listed: 12 }, onTheHouse: { plan: 'SMALL_TEAM', until: inDays(5), freeTrial: true }, activeGrounds: [], card: null, invoices: [] }
    renderIt()
    await waitFor(() => expect(text()).toMatch(/Small Team, free until/))
    expect(text()).not.toMatch(/free 3 months|Every team gets/)
  })
})

/**
 * GROUP 1 REVIEW: FOUR FAULTS ON THIS PAGE. "Sahar" named with no introduction, a note that read
 * as three sentences joined without punctuation, a code-sharing section that was a dead end for an
 * ordinary admin, and "Free check-in" / "Free extension available" tags repeating on every row of
 * "In progress" instead of one true sentence above the list.
 */
describe('group 1 review fixes', () => {
  beforeEach(() => {
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false }, people: { count: 3, cap: 5, listed: 3 }, onTheHouse: null, activeGrounds: [], card: null, invoices: [] }
  })

  /* The new design names nobody here (24 December 2026): whoever is free on the team helps. */
  it('says someone from the team helps, in both ways it can, and names no person nobody has introduced', async () => {
    renderIt()
    await waitFor(() => expect(screen.getByText('Going through a report')).toBeTruthy())
    expect(screen.getByText('Someone from our team reads it with you and helps you decide what to do next.')).toBeTruthy()
    expect(screen.getByText('Someone from our team sets you up and trains your people in your first month.')).toBeTruthy()
    /* The page is in tabs now; asking for help is under "Help". */
    fireEvent.click(screen.getByRole('button', { name: 'Help' }))
    expect(await screen.findAllByRole('button', { name: 'Request a call' })).toHaveLength(2)
    expect(text()).not.toContain('Sahar')
  })

  it('says what help from our team costs, under "Need more help?", in full sentences', async () => {
    renderIt()
    await waitFor(() => expect(screen.getByText('Need more help?')).toBeTruthy())
    expect(screen.getByText('This is not part of your plan. We’ll tell you the price before we start.')).toBeTruthy()
  })

  it('hides "Share Groundwork with another organisation" from an ordinary admin with no code to see', async () => {
    renderIt()
    await waitFor(() => expect(screen.getByText('Need more help?')).toBeTruthy())
    expect(screen.queryByText('Share Groundwork with another organisation')).toBeNull()
  })

  it('shows it to a platform admin, unchanged', async () => {
    vi.doMock('@/stores/auth', () => ({
      useAuthStore: (sel: any) => sel({ user: { id: 'u1', role: 'ADMIN', isPlatformAdmin: true, organizationId: 'o1', organization: { name: 'Baridi Appliances' } } }),
    }))
    vi.resetModules()
    const { BillingPage: BillingPageForPlatformAdmin } = await import('./BillingPage')
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/billing']}><BillingPageForPlatformAdmin /></MemoryRouter>
      </QueryClientProvider>,
    )
    await waitFor(() => expect(screen.getByText('Share Groundwork with another organisation')).toBeTruthy())
    vi.doUnmock('@/stores/auth')
  })

  /* Updated 23 November 2026: the free extension went with the free plan, so the sentence no longer offers one. */
  it('says once, truthfully, that every row is a free check-in - no tag on every row', async () => {
    const { groundsApi } = await import('@/api/grounds')
    ;(groundsApi.list as any).mockResolvedValueOnce([
      { id: 'g1', label: 'Faith, first 90 days', isFreeGround: true, org: { freeExtensionUsed: false } },
      { id: 'g2', label: 'Leadership, Q3', isFreeGround: true, org: { freeExtensionUsed: false } },
    ])
    renderIt()
    await waitFor(() => expect(screen.getByText('In progress')).toBeTruthy())
    /* GROUP 1'S THIRD REVIEW: the free extension is claimed from inside a check-in
       (SessionPaywallModal.tsx), never from this page - said truthfully. */
    expect(await screen.findByText('Each of these is a free check-in.')).toBeTruthy()
    expect(screen.queryByText('Free check-in')).toBeNull()
    expect(screen.queryByText('Free extension available')).toBeNull()
  })

  /* WALKTHROUGH PASS 2, ITEM 6: EACH NAME IN "IN PROGRESS" LINKS TO ITS OWN CHECK-IN. */
  it('links each check-in\'s own name to its check-in', async () => {
    const { groundsApi } = await import('@/api/grounds')
    ;(groundsApi.list as any).mockResolvedValueOnce([
      { id: 'g1', label: 'Faith, first 90 days', isFreeGround: true, org: { freeExtensionUsed: false } },
    ])
    renderIt()
    const link = await screen.findByRole('link', { name: 'Faith, first 90 days' })
    expect(link).toHaveAttribute('href', '/grounds/g1')
  })
})

/* SCREEN FAULT 4a: "Move to this" used to show a served Stripe refusal word for word,
   "STRIPE_SECRET_KEY is not configured, so nothing can be charged.", naming a configuration key no
   admin asked to read. Any message naming one now becomes the plain sentence a person needs. */
describe('"Move to this" never names a configuration key (screen fault 4a)', () => {
  beforeEach(() => {
    m.status = { subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false }, people: { count: 3, cap: 5, listed: 3 }, onTheHouse: null, activeGrounds: [], card: null, invoices: [] }
  })

  it('shows "Paying is not set up yet. Nothing was charged." instead of the server\'s own sentence', async () => {
    const { billingApi } = await import('@/api/billing')
    ;(billingApi.createSubscription as any).mockRejectedValueOnce({
      response: { data: { message: 'Billing is not set up on this deployment. STRIPE_SECRET_KEY is not configured, so nothing can be charged. Nothing was attempted and no card was touched.' } },
    })
    renderIt()
    await waitFor(() => expect(screen.getAllByText('Move to this').length).toBeGreaterThan(0))
    fireEvent.click(screen.getAllByText('Move to this')[0])
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Paying is not set up yet. Nothing was charged.'))
    expect(toast.error).not.toHaveBeenCalledWith(expect.stringContaining('STRIPE_SECRET_KEY'))
  })

  it('shows a different server message exactly as sent, when it names no configuration key', async () => {
    const { billingApi } = await import('@/api/billing')
    ;(billingApi.createSubscription as any).mockRejectedValueOnce({ response: { data: { message: 'Your card was declined. Nothing was charged.' } } })
    renderIt()
    await waitFor(() => expect(screen.getAllByText('Move to this').length).toBeGreaterThan(0))
    fireEvent.click(screen.getAllByText('Move to this')[0])
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Your card was declined. Nothing was charged.'))
  })
})

/* SCREEN FAULT 4b: Kijani Foods, a team of 8, used to be offered Starter, "Up to 5 people", with
   no warning that it does not fit them. Both numbers drawn here are served: the plan's own member
   cap (the pricing table) and the organisation's own people count. */
describe('a plan too small for the organisation says so (screen fault 4b)', () => {
  beforeEach(() => {
    m.status = {
      subscription: { plan: null, status: null, periodEnd: null, endsAt: null, freeExtensionUsed: false },
      people: { count: 8, cap: null, listed: 8 },
      onTheHouse: null,
      activeGrounds: [],
      card: null,
      invoices: [],
    }
  })

  it('Kijani Foods, 8 people, reads a warning under Starter (cap 5), and nothing under Growth (cap 100)', async () => {
    renderIt()
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Move to this' }).length).toBeGreaterThan(0))
    /* Updated 15 December 2026 (group C review): the warning reads the same people sentence as the Plan row and People. */
    expect(screen.getByText('8 people, and the plan is for up to 5. Each of them takes a seat.')).toBeTruthy()
    const growthCard = screen.getByText('Growth').closest('.gwui-plan-card')!
    expect(growthCard.textContent).not.toMatch(/is for up to/)
  })

  it('an organisation that fits every plan reads no warning anywhere', async () => {
    m.status = { ...m.status, people: { count: 3, cap: null, listed: 3 } }
    renderIt()
    await waitFor(() => expect(screen.getAllByText('Move to this').length).toBeGreaterThan(0))
    expect(screen.queryByText(/is for up to/)).toBeNull()
  })
})

/*
 * SCREEN FAULT 11 (FINAL WALK): "MORE PEOPLE HAVE ACCOUNTS HERE THAN THIS PLAN COVERS." NAMED A
 * PROBLEM WITH NO NEXT STEP BESIDE IT - the row's own action was the same plain "Change" every
 * other plan row carries. Named for what it does here instead: it scrolls to the plans, exactly as
 * "Change" always did, but now says so.
 */
describe('the current plan’s own seat count is over its cap (screen fault 11)', () => {
  beforeEach(() => {
    m.status = {
      subscription: { plan: 'STARTER', status: 'active', periodEnd: '2026-10-01T09:00:00.000Z', endsAt: null, freeExtensionUsed: false },
      people: { count: 8, cap: 5, listed: 8 },
      /* The server's one sentence; the page has none of its own (group C review, item 7). */
      overThePlanSays: '3 people are waiting for a seat because your plan is full. Choose a plan so everyone keeps checking in.',
      onTheHouse: null,
      usage: { checkIns: 3, reportsReleased: 0, peopleTakingPart: 8 },
      activeGrounds: [],
      card: { brand: 'visa', last4: '4417' },
      invoices: [],
    }
  })

  it('names the next step beside the warning, not the plain "Change" every other row has', async () => {
    renderIt()
    await waitFor(() => expect(text()).toContain('Starter, $50 a month. 8 people, and the plan is for up to 5. Each of them takes a seat. 3 people are waiting for a seat because your plan is full.'))
    expect(screen.getByRole('button', { name: "Choose a plan for your team's size" })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Change' })).toBeNull()
  })

  it('still scrolls to the plans, exactly as "Change" always did', async () => {
    renderIt()
    const button = await screen.findByRole('button', { name: "Choose a plan for your team's size" })
    const scrollIntoView = vi.fn()
    const plansSection = document.getElementById('billing-plans')
    if (plansSection) plansSection.scrollIntoView = scrollIntoView
    fireEvent.click(button)
    expect(scrollIntoView).toHaveBeenCalled()
  })
})

describe('everybody but an admin', () => {
  for (const [who, role] of [['Wairimu, a lead', 'LEAD'], ['Miriam, who takes part', 'MEMBER'], ['Tomas, a guest', 'GUEST']]) {
    /* B-216 (said why in the commit): the old sentence here was a dead end with nothing to press -
       checked now against the shared door's own wording, which also offers a way back. */
    it(`${who} reads only that billing is for an admin, and nothing is fetched`, async () => {
      m.role = role
      const { billingApi } = await import('@/api/billing')
      ;(billingApi.status as any).mockClear()
      renderIt()
      await waitFor(() => expect(text()).toContain('Only an admin can open Plan and billing.'))
      expect(text()).toContain('Back to your check-ins')
      expect(text()).not.toMatch(/\$|Move to this|Your plan/)
      expect(billingApi.status).not.toHaveBeenCalled()
    })
  }
})
