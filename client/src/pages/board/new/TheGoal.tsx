import type { ReactNode } from 'react'
import { FirstLook } from './FirstLook'
import { daysLeft, saidPlainly, theGoalIs } from './in-plain-words'

type Any = any
/**
 * THE GOAL, IN ONE LOOK: what the team is after, how much of it is there, and how long is left. Nothing at nought is counted out loud. How the
 * figure is made up is one tap away.
 */
export function TheGoal({ b, aim, today, unproven, legend, quiet, says, word, children }: { /** Deals nobody has spoken to for a while. */ quiet?: number; /** The board’s own sentence about it, where nothing is folded. */ says?: string | null; /** "Behind", as the board puts it. */ word?: ReactNode; b: Any; aim: Any; today: string; /** "Chidi says 2 deals are won. There’s no proof yet." */ unproven?: string | null; legend?: { n: number; says: string; tone: string }[]; children?: ReactNode }) {
  const title = theGoalIs(b.headline?.question) ?? (aim?.name ? String(aim.name).replace(/^The team is aiming for /, '').replace(/[.!?\s]*$/, '').replace(/^./, (c: string) => c.toUpperCase()) : null)
  const done = aim?.count ?? null, target = aim?.target ?? null
  const left = daysLeft(today, aim?.dueDay ?? b.phaseSpine?.endsAt)
  /* What somebody said and nothing shows yet is said as said, never as "none yet": 38 of 400 ringed, beside what is counted. */
  const onlySaid = !legend && done != null && aim?.saidSoFar && aim.saidSoFar.figure > done ? aim.saidSoFar : null
  const parts = (onlySaid ? [{ n: done, says: 'counted', tone: 'good' }, { n: onlySaid.figure - done, says: 'said, with no proof yet', tone: 'warn' }] : legend ?? []).filter((l) => l.n > 0)
  const measured = done != null && target != null
  /* Nobody has said yet: a nought there is a number nobody gave, so the answer is said and no nought is drawn. */
  const notKnown = measured && !done && !onlySaid && /^Not known yet\b/i.test(b.headline?.answer ?? '')
  /* The bar has just said how many of how many; the sentence that only repeats it is left out. */
  const more = says && measured ? saidPlainly(says).replace(new RegExp(`^${Number(done).toLocaleString('en-GB')} of (?:the )?${Number(target).toLocaleString('en-GB')}[^.]*? (?:are|is|were) (?:done|sold|finished|complete)\\.\\s*`), '') : null
  return (
    <section className="nl-goal" aria-label="The goal">
      {title && (word ? <div className="nl-goal-top"><h2>{title}</h2>{word}</div> : <h2>{title}</h2>)}
      {measured && !notKnown ? (
        <>
          <p className="nl-goal-n"><span>{done > 0 ? <><b>{Number(done).toLocaleString('en-GB')}</b> so far, {Math.max(0, target - done).toLocaleString('en-GB')} to go</> : onlySaid ? <><b>{Number(onlySaid.figure).toLocaleString('en-GB')}</b> said so far, none with proof yet</> : <><b>{Number(target).toLocaleString('en-GB')}</b> to go, none yet</>}</span>{left && <span className="nl-left">{left}</span>}</p>
          <span className="nl-goal-bar" role="img" aria-label={`${done} of ${target}`}>{(parts.length ? parts : [{ n: done, says: '', tone: 'good' }]).map((l, i) => <i key={i} className={`nl-${l.tone}`} style={{ width: `${Math.min(100, (l.n / target) * 100)}%` }} />)}</span>
          {parts.length > 0 && <p className="nl-goal-parts">{parts.map((l) => <span key={l.says}><i className={`nl-${l.tone}`} />{l.n} {l.says}</span>)}</p>}
          {onlySaid && <p className="nl-goal-says">{onlySaid.says}</p>}
          {more && <p className="nl-goal-says">{more}</p>}
        </>
      ) : <>{b.headline?.answer && <p className="nl-goal-says">{saidPlainly(b.headline.answer)}</p>}{left && <p className="nl-small">{left}</p>}</>}
      <FirstLook b={b} today={today} quietDeals={quiet} />
      {aim?.countCameFrom && <p className="nl-goal-note">{aim.countCameFrom}</p>}
      {unproven && <p className="nl-goal-note">{unproven}</p>}
      {children && <details className="nl-why"><summary>How this is counted</summary>{children}</details>}
    </section>
  )
}
