import { useState, type ReactNode } from 'react'
import { aFirstName } from '@/lib/a-first-name'

export interface AThingToDo { id: string; text: string; when?: ReactNode; who?: string | null; late?: boolean; done?: boolean; inside?: ReactNode }

/** Sentences come off the record as they were said: "a specific area to focus on" starts with a capital here, and ends without a full stop. */
const said = (t: string) => { const s = t.trim().replace(/\.$/, ''); return s.charAt(0).toUpperCase() + s.slice(1) }

/** THE ONE THING TO DO FIRST. Said big, by itself, so nobody has to read a list to know where to start. */
export function DoThisFirst({ thing, action }: { thing: AThingToDo; action?: ReactNode }) {
  return (
    <section className="nl-first-thing" aria-label="Do this first">
      <p className="nl-first-tag">Do this first</p>
      <h2>{said(thing.text)}</h2>
      {thing.when && <p className={thing.late ? 'nl-first-late' : undefined}>{thing.when}</p>}
      {action && <div className="nl-first-act">{action}</div>}
    </section>
  )
}

/** A CHECKLIST, in groups that say why each thing is there. An empty circle is still to do, a tick is done. Tapping a line opens what else is known. */
export function ThingsToDo({ groups, first = 4, open }: { /** How many are still to do, for the number on the tab. */ open?: number; groups: { name: string; tone?: 'late' | 'waiting' | 'done'; things: AThingToDo[] }[]; first?: number }) {
  const n = open ?? groups.filter((g) => g.tone !== 'done').reduce((a, g) => a + g.things.length, 0)
  return <div className="nl-todos" data-things={n}>{groups.filter((g) => g.things.length > 0).map((g) => <AGroup key={g.name} g={g} first={first} />)}</div>
}

function AGroup({ g, first }: { g: { name: string; tone?: string; things: AThingToDo[] }; first: number }) {
  const [all, setAll] = useState(false)
  const shown = all ? g.things : g.things.slice(0, first)
  return (
    <div className={`nl-todo${g.tone ? ` nl-todo-${g.tone}` : ''}`}>
      <h3>{g.name} <span>{g.things.length}</span></h3>
      <div role="list" aria-label={g.name}>
        {shown.map((t) => <ALine key={t.id} t={t} />)}
      </div>
      {g.things.length > shown.length && <button type="button" className="ds-btn ds-btn-link" onClick={() => setAll(true)}>{`and ${g.things.length - shown.length} more`}</button>}
    </div>
  )
}

function ALine({ t }: { t: AThingToDo }) {
  const [open, setOpen] = useState(false)
  const words = (
    <>
      <i className={t.done ? 'on' : ''} aria-hidden>{t.done ? '✓' : ''}</i>
      <span><b className={open ? '' : 'nl-two'}>{said(t.text)}</b>{t.when && <small>{t.when}</small>}</span>
      {t.who && <em title={t.who} aria-label={t.who}>{t.who.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</em>}
    </>
  )
  return (
    <div role="listitem" className={t.done ? 'nl-todo-done-line' : undefined}>
      {t.inside ? <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{words}<svg className="nl-chev" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg></button> : <div>{words}</div>}
      {t.inside && open && <div className="nl-todo-in">{t.inside}</div>}
    </div>
  )
}

/** How much of a whole, as a ring filled that far, with the number inside. */
export function TheRing({ n, of }: { n: number; of: number }) {
  const share = of ? Math.min(1, n / of) : 0, R = 19, C = 2 * Math.PI * R
  return (
    <span className="nl-ring-pic" aria-hidden>
      <svg width="46" height="46" viewBox="0 0 46 46"><circle cx="23" cy="23" r={R} fill="none" stroke="var(--ds-act-soft)" strokeWidth="5" />{share > 0 && <circle cx="23" cy="23" r={R} fill="none" stroke={share >= 1 ? 'var(--ds-rec)' : 'var(--ds-navy)'} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${share * C} ${C}`} transform="rotate(-90 23 23)" />}</svg>
      <b>{n.toLocaleString('en-GB')}</b>
    </span>
  )
}

/** "49 of 30", "1 of 2": a ring. A number with nothing to measure it against is only the number. */
export function ANumberAsARing({ value, label }: { value: string; label: string }) {
  const m = /^([\d,.]+) of ([\d,.]+)$/.exec(value.trim()), num = (x: string) => Number(x.replace(/,/g, ''))
  return (
    <div className="nl-ring" role="listitem">
      {m ? <TheRing n={num(m[1])} of={num(m[2])} /> : <span className="nl-ring-pic"><b>{value}</b></span>}
      <span>{m && <><b>{value}</b> </>}<span>{label}</span></span>
    </div>
  )
}

/** Whose page this is: each person as a circle to tap. */
export function WhosePage({ people, now, me, onPick }: { people: { participantId: string; name: string }[]; now: string; me?: string; onPick: (id: string) => void }) {
  return (
    <div className="nl-whose" role="group" aria-label="Whose work">
      {people.map((p) => (
        <button key={p.participantId} type="button" aria-pressed={p.participantId === now} onClick={() => onPick(p.participantId)}>
          <span aria-hidden>{p.participantId === me || p.name === 'You' ? 'You' : p.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>{p.name === 'You' ? 'You' : aFirstName(p.name)}
        </button>
      ))}
    </div>
  )
}
