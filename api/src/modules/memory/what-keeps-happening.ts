import { SAID_OF_NOBODY } from '../patterns/an-incident-or-a-pattern';
import { roleMapFor } from '../board/role-maps';
import type { AFileToWrite, Cite, HowSure } from './the-memory-format';

/**
 * WHAT KEEPS HAPPENING ACROSS PEOPLE, AND WHAT EACH KIND OF ROLE TENDS TO NEED (Hafsah, 31 December 2026: "org intelligence, role, role
 * tendencies"). Pure, and read from the people's own files, which already say what was seen of each person and what kind of work they do:
 * nothing is worked out a second time here.
 *
 * ONLY FROM TWO OR MORE PEOPLE. One person's behaviour is that person's, and is in that person's file.
 *
 * WHO CAN BE NAMED. A team's file is read by whoever runs that check-in, who already reads each of these people's files, so the line says who.
 * What a kind of role tends to do names nobody anywhere.
 * The organisation's file is read across teams, so it names nobody and counts nobody, and speaks of a kind of role only where three or more
 * people do that work: with two, saying that both do something is naming them.
 *
 * `whatHelps` is what a person may be told in their own check-in: what helps in work like theirs, never what anybody was seen to do.
 */

export interface AnAcrossLine { text: string; cites: Cite[]; sure?: HowSure; roleKind?: string }
export interface AcrossPeople { keepsHappening: AnAcrossLine[]; roleTendencies: AnAcrossLine[]; whatHelps: AnAcrossLine[] }

export const PEOPLE_BEFORE_IT_IS_SAID = 2;
const PEOPLE_IN_A_ROLE_BEFORE_IT_IS_SAID_ACROSS_TEAMS = 3;

type AFile = Pick<AFileToWrite, 'kind' | 'header' | 'sections'>;
interface Seen { who: string; name: string; groundId: string; fn: string | null; key: string; is: 'incident' | 'pattern'; cites: Cite[] }

const names = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const by = <T, K>(xs: T[], of: (x: T) => K) => { const m = new Map<K, T[]>(); for (const x of xs) m.set(of(x), [...(m.get(of(x)) ?? []), x]); return m; };

/**
 * @param files each current person's file.
 * @param personOf who a participant is, so somebody in two check-ins is one person and never two.
 */
export function whatKeepsHappeningAcross(files: AFile[], personOf: (participantId: string) => string, where: 'a team' | 'the organisation'): AcrossPeople {
  const theirs = files.filter((f) => f.kind === 'person' && !f.header.retired && f.header.scope.participantId).map((f) => {
    const all = f.sections.flatMap((s) => s.statements);
    return { who: personOf(f.header.scope.participantId!), name: f.header.subject.label, groundId: f.header.scope.groundId ?? '', fn: all.find((x) => x.roleKind)?.roleKind ?? null, behaviours: all.filter((x) => x.behaviour) };
  });
  const seen: Seen[] = theirs.flatMap((p) => p.behaviours.filter((b) => b.behaviour!.key in SAID_OF_NOBODY)
    .map((b) => ({ who: p.who, name: p.name, groundId: p.groundId, fn: p.fn, key: b.behaviour!.key, is: b.behaviour!.is, cites: b.cites })));
  const people = (xs: { who: string }[]) => new Set(xs.map((x) => x.who)).size;
  const named = where === 'a team';
  const sure = (xs: Seen[]): HowSure => (xs.some((x) => x.is === 'pattern') ? 'it keeps happening' : 'it was noticed once or twice');
  /* Across teams the citation is the check-ins it came from, never one person's own assessment. */
  const cites = (xs: Seen[]): Cite[] => [...new Set(named ? xs.flatMap((x) => x.cites) : xs.map((x) => `r:ground:${x.groundId}`))];
  const who = (xs: Seen[]) => (named ? ` This is about ${names([...new Set(xs.map((x) => x.name))])}.` : '');
  const saying = (key: string) => SAID_OF_NOBODY[key as keyof typeof SAID_OF_NOBODY];
  const mostPeopleFirst = (m: Map<string, Seen[]>) => [...m.entries()].filter(([, xs]) => people(xs) >= PEOPLE_BEFORE_IT_IS_SAID).sort((a, b) => people(b[1]) - people(a[1]));

  const out: AcrossPeople = { keepsHappening: [], roleTendencies: [], whatHelps: [] };
  for (const [key, xs] of mostPeopleFirst(by(seen, (x) => x.key))) {
    out.keepsHappening.push({ text: `More than one person here has ${saying(key).seen}.${who(xs)}${saying(key).helps ? ` It helps to ${saying(key).helps}.` : ''}`, cites: cites(xs), sure: sure(xs) });
  }
  for (const [fn, inRole] of by(seen.filter((x) => x.fn), (x) => x.fn!)) {
    const label = roleMapFor(fn)?.label.toLowerCase();
    if (!label || (!named && people(theirs.filter((p) => p.fn === fn)) < PEOPLE_IN_A_ROLE_BEFORE_IT_IS_SAID_ACROSS_TEAMS)) continue;
    for (const [key, xs] of mostPeopleFirst(by(inRole, (x) => x.key))) {
      out.roleTendencies.push({ text: `In ${label} work here, more than one person has ${saying(key).seen}.`, cites: cites(xs), sure: sure(xs), roleKind: fn });
      if (saying(key).helps) out.whatHelps.push({ text: `In ${label} work here, it helps to ${saying(key).helps}.`, cites: cites(xs), roleKind: fn });
    }
  }
  return out;
}
