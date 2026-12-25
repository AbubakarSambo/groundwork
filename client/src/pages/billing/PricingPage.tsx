import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { billingApi, PLAN_LABELS, PLAN_PRICES, formatMemberCap, formatDollars, type SubscriptionPlan } from '@/api/billing'
import { theFreeTrialSentence } from '@/lib/the-free-trial'
import { useAuthStore } from '@/stores/auth'
import { toast } from 'sonner'
import { Mark } from '@/components/gw/ui'

const PLANS: SubscriptionPlan[] = ['STARTER', 'SMALL_TEAM', 'GROWTH', 'BUSINESS', 'SCALE']

/* The prototype's words, from docs/prototype/screens/F2-billing/pricing.txt. */
const PLAN_DESCRIPTIONS: Record<SubscriptionPlan, string> = {
  STARTER: 'For one small team.',
  SMALL_TEAM: 'For a growing team with a few check-ins.',
  GROWTH: 'For several departments or client groups.',
  BUSINESS: 'For a larger organisation with many teams.',
  SCALE: 'For hundreds of people across many teams.',
  ENTERPRISE: 'For anything bigger, or if you need something special.',
}


export function PricingPage() {
  const navigate = useNavigate()

  const { user } = useAuthStore()
  const [subscribingPlan, setSubscribingPlan] = useState<SubscriptionPlan | null>(null)
  /*
   * Nothing on this page said which plan you are on. `subscriptionPlan` is null for everybody who
   * has never paid, which is what "on the free tier" means.
   */
  /*
   * "YOUR CURRENT PLAN" ONLY FOR SOMEBODY WHO HAS ONE (U.19). This read `!subscriptionPlan`, which is
   * also true of a visitor who is not signed in, so the public page told every stranger the free plan
   * was theirs. And it was true of an organisation inside a free run, which is not on the free plan.
   * Signed in, the server says what covers the organisation; signed out, nothing is anybody's.
   */
  const { data: status } = useQuery({
    queryKey: ['billing-status'],
    queryFn: billingApi.status,
    enabled: !!user,
    retry: false,
  })

  /** Live prices (Admin -> System -> Pricing) - PLAN_PRICES is only the pre-load fallback. */
  const { data: livePricing } = useQuery({
    queryKey: ['public-pricing'],
    queryFn: billingApi.getPricing,
    staleTime: 60 * 1000,
  })
  /*
   * THE FREE MONTH IS SAID WHEREVER THE APP SAYS IT (run 9). The app told an admin "Your free month has started" while this page said "Start free with 10
   * check-ins" and "Free, Always", because the page read only the setting for new organisations. Signed in, an organisation that is on a free month is
   * told so here too, in the same words as everywhere; the setting's own numbers are used where it has them.
   */
  const onAFreeMonth = !!user && status?.onTheHouse?.freeTrial === true
  const trialShown = livePricing?.trial?.on ? livePricing.trial : (onAFreeMonth || livePricing?.anchorTrial?.on === true) ? { on: true, months: livePricing?.anchorTrial?.on ? livePricing.anchorTrial.months : livePricing?.trial?.months ?? 1 } : livePricing?.trial
  /* The shared sentence, or nothing while the trial is off. */
  const trialSentence = theFreeTrialSentence(trialShown)
  const trialLength = trialShown?.months === 1 ? '1 month' : `${trialShown?.months ?? 0} months`

  /*
   * SCREEN FAULT 11 (FINAL WALK): "$25/mo" IS NOT A SENTENCE. Drawn here as one plain line of text
   * (unlike BillingPage's own plan card, which deliberately splits a big price figure from a small
   * "/mo" unit label beside it, the prototype's own card shape), so this is "the screen formats
   * it" - "/mo" becomes "a month", keeping the currency symbol and the number exactly as served.
   */
  function priceLabel(plan: SubscriptionPlan): string {
    const live = livePricing?.plans?.find(p => p.plan === plan)
    /** A contact-sales plan has no amount, and "$0 a month" is the one thing this must never say. */
    if (live) return live.amountCents === null ? 'Contact us' : `${formatDollars(live.amountCents)} a month`
    return PLAN_PRICES[plan].replace(/\/mo$/, ' a month')
  }

  /** No fallback: an absent seat count is honest, a stale one is the bug being removed. */
  function capLabel(plan: SubscriptionPlan): string {
    const cap = livePricing?.plans?.find(p => p.plan === plan)?.memberCap
    /* "5 seats included" (fix list item 6, the light prototype's s74), once a plan can add seats. */
    if (cap != null && seatCents != null) return `${cap.toLocaleString('en-US')} seats included`
    return formatMemberCap(cap)
  }
  /* The extra seat, from the plan rows (Admin, System, Pricing). Said only when served. */
  /* Only once the new pricing is switched on, with the free trial (release step 13a); until then the plans are as before. */
  const newPricing = !!trialShown?.on
  const seatCents = newPricing ? livePricing?.plans?.find(p => p.extraSeatCents != null)?.extraSeatCents ?? null : null
  const oneMonth = trialShown?.months === 1

  const subscribeMut = useMutation({
    mutationFn: (plan: SubscriptionPlan) => billingApi.createSubscription(plan),
    onSuccess: (data) => {
      window.location.href = data.checkoutUrl
    },
    /* No onError at all: a failed checkout left the row spinning for ever. Clearing the plan is half the fix. */
    onError: (e: any) => { setSubscribingPlan(null); toast.error(e?.response?.data?.message ?? 'Could not start checkout. Try again.') },
  })

  const handleSubscribe = (plan: SubscriptionPlan) => {
    if (!user) {
      navigate('/auth?next=/pricing')
      return
    }
    setSubscribingPlan(plan)
    subscribeMut.mutate(plan)
  }

  return (
    <div className="nl-price">
      <div>

        {/*
          B-162: A SIGNED-OUT VISITOR HAD NO WAY OFF THIS PAGE BUT THE BROWSER'S OWN BACK BUTTON.
          Every other public page (Talk to us, the invitation, "Almost in") carries the logo, which
          always goes home; this one had neither it nor a way to sign in or sign up, only five
          "Subscribe" buttons that each demand an account anyway. A signed-in visitor gets a way
          back into the product instead, matching what B-046 already notes about this page losing
          the side menu.
        */}
        <div className="nl-price-bar">
          <Mark />
          {user ? (
            <Link to="/today" className="gwui-plain-link">Go to your check-ins</Link>
          ) : (
            <div style={{ display: 'flex', gap: 16 }}>
              <Link to="/auth" className="gwui-plain-link">Sign in</Link>
              <Link to="/auth?mode=signup" className="gwui-plain-link">Sign up</Link>
            </div>
          )}
        </div>

        <h1 className="nl-price-h">Pricing</h1>
        <p className="nl-price-p">Check in and read reports as often as you like, on every plan.</p>

        {/*
          THE FREE TRIAL, ONLY WHILE BILLING GIVES IT (U.19). The same setting switches the sentence
          and the grant (api/src/modules/billing/the-free-trial.service.ts), so while this shows it is
          true. Its offer is said in the one shared sentence; the numbers are the setting's.
        */}
        {trialSentence && trialShown && (
          <div className="nl-price-card nl-price-free">
            <div className="nl-price-top"><h2>{trialLength} free</h2><b>{`$0 for ${trialLength}`}</b></div>
            <p>
              {oneMonth
                ? 'Everything, for as many people as you like, WhatsApp included. No card needed.'
                : `${trialSentence} After ${trialLength}, subscribe to keep going.`}
            </p>
            {!user && (
              /* Sign up, not Sign in: the free month starts with a new organisation (Hafsah, 26 November 2026). */
              <Link to="/auth?mode=signup" className="btn pri">{oneMonth ? 'Start your free month' : `Start your free ${trialLength}`}</Link>
            )}
          </div>
        )}

        <h2 className="nl-price-h2">Subscribe as your team grows</h2>
        <p className="nl-price-p">
          {seatCents != null
            ? `Every person on your team counts as a seat. Each plan includes a number of seats; add more any time for ${formatDollars(seatCents)} a month each.`
            : 'Every person on your team counts toward your plan. One flat monthly rate, unlimited everything.'}
        </p>

        {/* The plans, one under the other in one card, so the prices read down one line. */}
        <div className="nl-price-card nl-price-plans">
          {PLANS.map((plan) => (
            <div key={plan} className="nl-price-plan">
              <div className="nl-price-top"><h3>{PLAN_LABELS[plan]}</h3><b>{priceLabel(plan)}</b></div>
              <p>{PLAN_DESCRIPTIONS[plan]}</p>
              <p className="nl-price-small">
                {capLabel(plan) ? `${capLabel(plan).replace(/ included$/, '')} and WhatsApp included` : 'WhatsApp included'}
              </p>
              <button className="btn sec" onClick={() => handleSubscribe(plan)} disabled={subscribeMut.isPending && subscribingPlan === plan} aria-label={`Subscribe to ${PLAN_LABELS[plan]}`}>
                {subscribeMut.isPending && subscribingPlan === plan ? 'Loading...' : 'Subscribe'}
              </button>
            </div>
          ))}
          <div className="nl-price-plan">
            <div className="nl-price-top"><h3>Enterprise</h3></div>
            <p>{PLAN_DESCRIPTIONS.ENTERPRISE}</p>
            <a className="btn sec" href="mailto:hello@myground.work">Contact us</a>
          </div>
        </div>

        {/* WhatsApp, explained once. It is part of every plan and of the free month (Hafsah, 10 December 2026). */}
        <div className="nl-price-card">
          <h3>WhatsApp is included</h3>
          <p>Your team can check in on WhatsApp instead of this app. {trialSentence ? 'It’s part of every plan and of the free month.' : 'It’s part of every plan.'} Nobody has to download anything.</p>
        </div>
      </div>
    </div>
  )
}
