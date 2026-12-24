import { OpenRow, OpenRows } from './OpenRow'

const sentences = (s: string) => s.match(/[^.!?]+(?:[.!?](?!\s)[^.!?]*)*[.!?]+[”"]?(?=\s|$)|[^.!?]+$/g)?.map((x) => x.trim()).filter(Boolean) ?? [s]
const NAMED = /^(\p{Lu}[\p{L}’'-]+ \p{Lu}[\p{L}’'-]+) (?=\p{Ll})/u

/** One long paragraph about several people, cut where it turns to the next person. The words are the server's, in its order; none is left out. */
export function whoItIsAbout(text: string): { lead: string[]; people: { name: string; says: string[] }[] } {
  const lead: string[] = [], people: { name: string; says: string[] }[] = []
  for (const s of sentences(text)) {
    const n = NAMED.exec(s)?.[1]
    if (n && people.at(-1)?.name !== n) people.push({ name: n, says: [s] })
    else if (people.length) people.at(-1)!.says.push(s)
    else lead.push(s)
  }
  return { lead, people }
}

/** WHAT THE WEEK SHOWS: a short lead, then one row for each person, a tap opening the rest of what is said about them. */
export function PersonByPerson({ paragraphs, label }: { paragraphs: string[]; label: string }) {
  const { lead, people } = whoItIsAbout(paragraphs.join(' '))
  if (people.length < 3) return <div className="panel pad stack gw-gap-10">{paragraphs.map((p, i) => <p key={i}>{p}</p>)}</div>
  return (
    <>
      {lead.length > 0 && <p className="nl-week-lead">{lead.join(' ')}</p>}
      <OpenRows label={label}>
        {people.map((p, i) => {
          const first = p.says[0].slice(p.name.length + 1)
          return (
            <OpenRow key={i} round name={p.name} sub={first.charAt(0).toUpperCase() + first.slice(1)}>
              {p.says.length > 1 ? <>{p.says.slice(1).map((s) => <p key={s}>{s}</p>)}</> : null}
            </OpenRow>
          )
        })}
      </OpenRows>
    </>
  )
}
