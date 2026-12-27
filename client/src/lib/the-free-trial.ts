/**
 * THE ONE SENTENCE ABOUT THE FREE TRIAL. Every team, whatever its size, gets Groundwork free for a month, WhatsApp
 * included for everyone (Hafsah, 10 December 2026; the month is decision 78's).
 *
 * The numbers come from the server (`trial` on GET /billing/pricing), never from a screen, and every
 * screen that mentions the trial uses this, so they all say it the same way. It gives nothing while
 * the trial is off. The same setting decides whether billing grants the trial (U.19,
 * api/src/modules/billing/the-free-trial.service.ts), so the sentence is true exactly while it shows:
 * no screen may promise what billing does not do.
 */
export interface FreeTrial { on: boolean; /** No longer said: nobody is left out of WhatsApp. */ teamsUnder?: number; months: number }

export function theFreeTrialSentence(trial: FreeTrial | null | undefined): string | null {
  if (!trial?.on) return null
  if (!Number.isInteger(trial.months) || trial.months < 1) return null
  const length = trial.months === 1 ? '1 month' : `${trial.months} months`
  return `Every team gets ${length} free, WhatsApp included. No card required.`
}
