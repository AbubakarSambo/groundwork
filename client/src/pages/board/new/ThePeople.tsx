import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { whatTheySaid } from './in-plain-words'

export interface OnePersonHere { id: string; name: string; to?: string; line: string | null; inToday?: boolean | null; lastIn?: string | null; tag?: { word: string; tone: string } | null; squares: boolean[]; about: string[]; work?: ReactNode; nudge?: ReactNode }

/** The board already says the name and whether they are in, so the line says only what is left to say. */
const aboutThem = (l: string | null) => (l && / has checked in, and nothing here needs you this week\.$/.test(l) ? 'Checked in. No problems raised.' : l && / has not checked in yet\.$/.test(l) ? null : l)

/** YOUR TEAM: a face, whether they are in, their own words, and the last ten check-ins. The name opens their page. */
export function ThePeople({ people }: { people: OnePersonHere[] }) {
  const known = people.filter((p) => p.inToday != null), inNow = known.filter((p) => p.inToday).length
  /* On a day nobody was due, the server sends the day each person was last in, and nobody is said to be late. */
  const nobodyWasDue = inNow === 0 && known.some((p) => p.lastIn)
  return (
    <>
      {known.length > 1 && !nobodyWasDue && <p className="nl-in-now">{inNow === 0 ? 'Nobody is in yet today' : inNow === known.length ? 'Everybody is in today' : `${inNow} of ${known.length} are in today`}</p>}
      <div className="nl-people" role="list" aria-label="Your team">
        {people.map((p) => {
          const said = whatTheySaid(aboutThem(p.line)), plain = /^(Checked in today|Hasn’t checked in today)\.$/.test(said.words) ? null : said.words
          return (
            <div key={p.id} role="listitem" className="nl-person-row">
              <span className={`nl-initials${p.inToday ? ' nl-in' : ''}`} aria-hidden>{p.name === 'You' ? 'You' : p.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
              <div>
                <p className="nl-person-top">{p.to ? <Link to={p.to}>{p.name}</Link> : <b>{p.name}</b>}<span className={p.inToday ? 'nl-good-t' : p.lastIn ? 'nl-was-in' : 'nl-late-t'}>{p.inToday ? 'In today' : p.lastIn ? `Last in ${p.lastIn}` : p.inToday === false ? 'Not in yet' : ''}</span></p>
                {plain && <p className="nl-line">{plain}{said.on && <small> {said.on}</small>}</p>}
                {p.about.map((a) => <p key={a} className="nl-line nl-about">{a}</p>)}
                {p.work}
                <p className="nl-person-foot">
                  {p.squares.length > 0 ? <span className="nl-ten" role="img" aria-label={`Checked in ${p.squares.filter(Boolean).length} of the last ${p.squares.length}`}>{p.squares.map((s, i) => <i key={i} className={s ? 'on' : ''} />)}</span> : <small>No check-in yet</small>}
                  {/* Said beside the name already, where the server sent whether they are in. */}
                  {p.tag && !(/^(Not in yet|Last in)/.test(p.tag.word) && (p.inToday != null || p.lastIn)) && <span className={`tag ${({ proven: 'rec', attention: 'att', action: 'act', concern: 'con' } as Record<string, string>)[p.tag.tone] ?? 'plain'}`}>{p.tag.word}</span>}
                  {p.nudge}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
