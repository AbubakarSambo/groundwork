/**
 * RELEASE 6, DIRECTION ("Align people behind a vision"; release plan, Release 6; the Check-in Reports file's "Direction: the company"
 * and "Direction: a team's brief, and recommitting"). When the direction changes, every team knows what it means for them, each person
 * recommits, and nobody is judged against the old plan. This file is the reading: pure, no database. The service writes.
 */
export interface ADirectionNow { achieve?: string; why?: string; believe?: string; learned?: string; mattersMost?: string; whoOwns?: string }
export interface AWhatChanged { assumed?: string; showedNotTrue?: string; learned?: string; decided?: string; newDirection?: string }
export type ABriefVerb = 'Stop' | 'Continue' | 'Continue, changed' | 'Start' | 'Reassign'
export interface ABriefItem { verb: ABriefVerb; what: string; who?: string | null; whoParticipantId?: string | null }
/**
 * ONE PERSON WHO MUST AGREE TO THE DIRECTION, AND WHAT FOR (D-07-05, Hafsah, 19 December: "whatever Thandiwe decides, ask her"). The person
 * who sets the direction says who must agree: the head of a team, the lead of a check-in, or a person by name. `leadUserId` is who agrees;
 * `team` is what it is for (the team, the check-in, or the person's own name). The list of these is the one record every count reads.
 */
export type WhoAgreesFor = 'team' | 'checkIn' | 'person'
export interface ATeamsPart {
  /** How the entry is found: the check-in's id for a check-in (and every entry kept before 19 December), `team:<name>` or `person:<user id>`. */
  key?: string
  for?: WhoAgreesFor
  groundId?: string | null
  team: string
  means?: string | null
  leadUserId?: string | null
  leadName?: string | null
  approvedAt?: string | null
  brief?: { items: ABriefItem[]; unclear?: string | null; questionsNow?: { asks: string; replaces?: string | null }[]; approvedAt?: string | null } | null
}
export interface ADirectionVersion {
  version: number; setAt: string; setBy?: string | null; now: ADirectionNow; whatChanged: AWhatChanged; teams: ATeamsPart[]
  /** When the person who set it said who must agree. Absent: nobody has said, so she is asked. */
  whoMustAgreeSetAt?: string | null
}
export const keyOf = (t: ATeamsPart): string => t.key ?? t.groundId ?? ''
/** Who must agree, said for the reader: what it is for, and whose agreement it waits for. */
const whatItIsFor = (t: ATeamsPart) => (t.for === 'person' ? `${t.team}'s work` : t.team)

/** A live goal (target) in a team's check-in, as the realignment reads it. */
export interface ALiveGoal { id: string; groundId: string; name: string; ownerParticipantId: string | null; ownerName: string | null; target?: number | null }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayAndMonth = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const first = (n: string | null | undefined) => (n ?? '').trim().split(/\s+/)[0] || null;
const sentence = (s: string | null | undefined) => { const t = String(s ?? '').trim(); return t ? (/[.!?]$/.test(t) ? t : `${t}.`) : ''; };
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !['with', 'that', 'this', 'from', 'each', 'month', 'week', 'every'].includes(w)));
const alike = (a: string, b: string) => { const A = words(a), B = words(b); const both = [...A].filter((w) => B.has(w)).length; return both >= 2 || (both >= 1 && Math.min(A.size, B.size) <= 2); };

export const NOW_PARTS: [keyof ADirectionNow, string][] = [
  ['achieve', 'What we’re trying to achieve'], ['why', 'Why it matters'], ['believe', 'What we currently believe'],
  ['learned', 'What we’ve learned so far'], ['mattersMost', 'What matters most right now'], ['whoOwns', 'Who owns what'],
];
export const WHAT_CHANGED_PARTS: [keyof AWhatChanged, string][] = [
  ['assumed', 'What we assumed.'], ['showedNotTrue', 'What showed it wasn’t true.'], ['learned', 'What we learned.'], ['decided', 'What we decided.'], ['newDirection', 'The new direction.'],
];

/** "Has the organisation actually realigned?", checked every two weeks from the record: teams not approved, goals the brief stops still live, goals nobody has looked at. */
export function theRealignment(d: ADirectionVersion, live: ALiveGoal[], lookedAt: Set<string>): { title: string; says: string }[] {
  const out: { title: string; says: string }[] = [];
  const waiting = d.teams.filter((t) => !t.approvedAt);
  if (waiting.length) out.push({ title: 'Who has not agreed yet', says: waiting.map((t) => `What it means for ${whatItIsFor(t)} is waiting for ${first(t.leadName) ?? 'its lead'}.`).join(' ') });
  for (const t of d.teams) {
    for (const item of (t.brief?.items ?? []).filter((i) => i.verb === 'Stop')) {
      const still = live.filter((g) => !!t.groundId && g.groundId === t.groundId && alike(g.name, item.what) && (!item.whoParticipantId || g.ownerParticipantId === item.whoParticipantId));
      for (const g of still) out.push({ title: 'Commitments that no longer make sense', says: `${first(g.ownerName) ?? 'Someone'}’s target, ${g.name.replace(/[.]+$/, '')}, is still on the board, though ${t.team}'s brief stops it. It is suggested to ${first(g.ownerName) ? 'them' : 'its owner'} as one to stop or change.` });
    }
  }
  const unlooked = live.filter((g) => g.ownerParticipantId && !lookedAt.has(g.id) && d.teams.some((t) => !!t.groundId && t.groundId === g.groundId));
  /* Each goal by its name and whose it is, as the commitments above are said, so the one to look at can be found (boards audit, R6-1). */
  if (unlooked.length) out.push({ title: 'Goals nobody has looked at since the change', says: unlooked.map((g) => `${first(g.ownerName) ?? 'Someone'}’s target, ${g.name.replace(/[.]+$/, '')}, has not been continued, changed or stopped yet.`).join(' ') });
  return out;
}

/**
 * THE ANSWER TO "HAS THE ORGANISATION ACTUALLY REALIGNED?", IN ONE SENTENCE, COUNTED FROM THE ONE RECORD OF WHO MUST AGREE (D-07-01, D-07-05).
 * The count was once the organisation's teams beside a list of check-ins ("0 of 6 teams" over two rows). Now the count and the list are the
 * same entries: the people the setter said must agree. "Yes" only when every one of them has agreed and every goal has been looked at.
 */
export function theRealignmentInOneLine(d: ADirectionVersion, live: ALiveGoal[], lookedAt: Set<string>): string {
  const agreed = d.teams.filter((t) => t.approvedAt).length;
  const teams = d.teams.length;
  const goals = live.filter((g) => g.ownerParticipantId && d.teams.some((t) => !!t.groundId && t.groundId === g.groundId));
  const reviewed = goals.filter((g) => lookedAt.has(g.id)).length;
  if (teams && agreed === teams && goals.length && reviewed === goals.length) return 'Yes. Everyone who must agree has agreed what it means for them, and every goal has been continued, changed or stopped.';
  const teamsSay = !teams ? (d.whoMustAgreeSetAt ? 'Nobody has been asked to agree to it' : 'Nobody has said yet who must agree to it')
    : agreed === teams ? (teams === 1 ? 'The one person who must agree has agreed' : `All ${teams} people who must agree have agreed`)
    : `${agreed} of the ${teams} people who must agree ${agreed === 1 ? 'has' : 'have'} agreed`;
  const goalsSay = !goals.length ? 'no goal has been continued, changed or stopped yet' : !reviewed ? `none of the ${goals.length === 1 ? 'one goal' : `${goals.length} goals`} on the board has been continued, changed or stopped yet` : `${reviewed} of ${goals.length} goals ${reviewed === 1 ? 'has' : 'have'} been continued, changed or stopped`;
  return `Not yet. ${teamsSay}, and ${goalsSay}.`;
}

/** The direction as everybody in the organisation reads it, in plain sentences. */
export function theDirectionAsRead(d: ADirectionVersion, opts: { live?: ALiveGoal[]; lookedAt?: Set<string>; earlier?: ADirectionVersion[]; today?: string } = {}) {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const days = Math.max(0, Math.floor((Date.parse(today) - Date.parse(d.setAt.slice(0, 10))) / 86_400_000));
  const next = new Date(Date.parse(d.setAt.slice(0, 10)) + (Math.floor(days / 14) + 1) * 14 * 86_400_000).toISOString().slice(0, 10);
  return {
    version: d.version,
    setOn: dayAndMonth(d.setAt.slice(0, 10)),
    setBy: d.setBy ?? null,
    now: NOW_PARTS.filter(([k]) => String(d.now[k] ?? '').trim()).map(([k, title]) => ({ title, says: sentence(d.now[k]) })),
    whatChanged: WHAT_CHANGED_PARTS.filter(([k]) => String(d.whatChanged[k] ?? '').trim()).map(([k, label], i) => ({ n: i + 1, label, says: sentence(d.whatChanged[k]) })),
    /* Said back to the setter until she says who must agree; nothing else is counted meanwhile. */
    whoMustAgreeSaid: !!d.whoMustAgreeSetAt,
    teams: d.teams.map((t) => ({
      key: keyOf(t), groundId: t.groundId ?? null, for: t.for ?? 'checkIn', title: t.team, lead: t.leadName ?? null,
      written: !!t.means?.trim(),
      says: t.means ? sentence(t.means) : `What it means for ${t.for === 'person' ? 'them' : t.for === 'team' ? 'this team' : 'this check-in'} is not written yet.`,
      tag: t.approvedAt ? `${first(t.leadName) ?? 'The lead'} agreed` : `Waiting for ${first(t.leadName) ?? 'the lead'}`, approved: !!t.approvedAt,
    })),
    realigned: theRealignment(d, opts.live ?? [], opts.lookedAt ?? new Set()),
    realignedSays: theRealignmentInOneLine(d, opts.live ?? [], opts.lookedAt ?? new Set()),
    nextCheckOn: dayAndMonth(next),
    revisions: (opts.earlier ?? []).map((e) => ({ version: e.version, setOn: dayAndMonth(e.setAt.slice(0, 10)), says: sentence(e.whatChanged.newDirection ?? e.now.achieve ?? '') })),
  };
}

/**
 * A DIRECTION SAID IN WORDS OR IN A DOCUMENT, READ BY THE MODEL INTO WHAT THE DIRECTION HOLDS (code-side words, no stored prompt), and said back
 * before it is set. Only the parts that are said back are read, so nothing is set that was not read by the person who said yes.
 */
type Extract = (system: string, messages: { role: 'user' | 'assistant'; content: string }[], tool: any, opts?: any) => Promise<any>;
export interface ADirectionRead { now: ADirectionNow; whatChanged: AWhatChanged }
const READ_THE_DIRECTION_PROMPT = 'Somebody who leads an organisation is setting its direction, in their own words or from a document they sent. Give its parts as whole plain sentences, in their own words and with every number and date as written. Add nothing they did not say. '
  + 'Leave a part empty when they did not say it, and never put the same thing in two parts. When a direction read back to them is given, what they say changes that one: give every part of it again with their change made. When what they say gives no direction, or is about something other than the one read back, leave every part empty.';
export async function readTheDirection(extract: Extract, said: string, waiting: string | null = null): Promise<ADirectionRead | null> {
  const raw = await extract(
    READ_THE_DIRECTION_PROMPT,
    [{ role: 'user', content: `${waiting ? `The direction read back to them, waiting for their yes: ${waiting}\n\n` : ''}What they said or sent: ${String(said ?? '').slice(0, 20_000)}` }],
    { name: 'the_direction', description: 'The parts of the direction they gave.', input_schema: { type: 'object', properties: {
      direction: { type: 'string', description: 'What the organisation is trying to achieve: the direction itself, in one or two sentences.' },
      why: { type: 'string', description: 'Why it matters, only where they say why.' },
      matters_most: { type: 'string', description: 'What matters most now, or what they will do and by when, each in its own sentence.' },
      decided: { type: 'string', description: 'What they decided to change, stop or not do.' },
    }, required: ['direction', 'why', 'matters_most', 'decided'] } },
    { temperature: 0, anAnswer: true },
  ).catch(() => null);
  const part = (x: unknown) => sentence(String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, 599));
  const achieve = part(raw?.direction);
  if (!achieve) return null;
  const kept = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v)) as T;
  return { now: kept({ achieve, why: part(raw?.why), mattersMost: part(raw?.matters_most) }), whatChanged: kept({ decided: part(raw?.decided) }) };
}

/** What will be set, said back before the yes: every part of it, and who will be asked to agree. */
export function theDirectionSaidBack(r: ADirectionRead, heads: { team: string; leadName?: string | null }[], nobodyHeads: string[]): string {
  return [
    `This is the direction for the company as I read it. ${r.now.achieve}`,
    r.now.why ? `This is why it matters. ${r.now.why}` : '',
    r.now.mattersMost ? `This is what matters most. ${r.now.mattersMost}` : '',
    r.whatChanged.decided ? `This is what was decided. ${r.whatChanged.decided}` : '',
    [heads.length ? `The head of each team will be asked to agree to what it means for their team. ${heads.map((h) => `${h.leadName} heads ${h.team}.`).join(' ')}` : 'Nobody heads a team here yet, so I will ask you who must agree to it.',
      heads.length && nobodyHeads.length ? `Nobody heads ${nobodyHeads.join(' or ')} yet, so ${nobodyHeads.length === 1 ? 'it is' : 'they are'} left out until somebody does.` : ''].filter(Boolean).join(' '),
    'Shall I set this as the direction?',
  ].filter(Boolean).join('\n\n');
}

/** The lines of a brief, each as one sentence: "Start signing 700,000 dollars." */
export const theBriefInSentences = (items: { verb: string; what: string }[]): string => items.map((i) => sentence(`${i.verb} ${i.what}`)).join(' ');

/** A team's brief, as the lead and the team read it: each line, then what was unclear, then the team's check-in questions now. */
export function theTeamsBriefAsRead(d: ADirectionVersion, t: ATeamsPart) {
  return {
    team: t.team,
    lead: first(t.leadName),
    says: [sentence(d.whatChanged.decided), d.whatChanged.showedNotTrue ? `This is because ${sentence(d.whatChanged.showedNotTrue).charAt(0).toLowerCase()}${sentence(d.whatChanged.showedNotTrue).slice(1)}` : ''].filter(Boolean).join(' '),
    items: (t.brief?.items ?? []).map((i) => ({ verb: i.verb, says: `${i.what.replace(/[.]+$/, '')}${i.who ? ` (${first(i.who)})` : ''}`, tone: i.verb === 'Stop' ? 'con' : i.verb === 'Reassign' ? 'att' : 'rec' })),
    unclear: t.brief?.unclear ? sentence(t.brief.unclear) : null,
    approvedSays: t.brief?.approvedAt ? `${first(t.leadName) ?? 'The lead'} approved the change for the team on ${dayAndMonth(t.brief.approvedAt.slice(0, 10))}.` : null,
    questionsNow: (t.brief?.questionsNow ?? []).map((q) => q.replaces ? `“${q.asks.replace(/[“”"]/g, '')}” replaces “${q.replaces.replace(/[“”"]/g, '')}”` : `“${q.asks.replace(/[“”"]/g, '')}”`),
  };
}

/**
 * WHAT A TEAM'S CHECK-IN KNOWS OF THE DIRECTION (Release 6). Code-side words, no stored prompt: the new direction, what it means for this
 * team, the brief, the questions to ask now, and the goals stopped or replaced, which are never counted as missed. Only where Release 6 is
 * on and the team is in the direction; anywhere else it is empty and the check-in asks exactly as before.
 */
export function theDirectionBlock(d: ADirectionVersion | null, groundId: string, stopped: { name: string; owner: string | null }[] = []): string {
  if (!d) return '';
  const t = d.teams.find((x) => !!x.groundId && x.groundId === groundId);
  if (!t) return '';
  const lines = [
    `THE COMPANY'S DIRECTION CHANGED on ${dayAndMonth(d.setAt.slice(0, 10))}.${d.whatChanged.newDirection || d.now.achieve ? ` The new direction: ${sentence(d.whatChanged.newDirection ?? d.now.achieve)}` : ''}${d.whatChanged.decided ? ` What was decided: ${sentence(d.whatChanged.decided)}` : ''}`,
    t.means && t.approvedAt ? `For this team it means: ${sentence(t.means)}` : '',
    ...(t.brief?.items ?? []).map((i) => `${i.verb}: ${i.what}${i.who ? ` (${i.who})` : ''}.`),
    (t.brief?.questionsNow ?? []).length ? `Ask about the new direction, in your own words, where it fits: ${(t.brief!.questionsNow!).map((q) => `"${q.asks}"`).join(' ')}${(t.brief!.questionsNow!).some((q) => q.replaces) ? ` Do not ask the old questions they replace: ${(t.brief!.questionsNow!).filter((q) => q.replaces).map((q) => `"${q.replaces}"`).join(' ')}` : ''}` : '',
    stopped.length ? `These goals were stopped or replaced with the change. Never count them as missed or late, and never ask for progress on them: ${stopped.map((s) => `${s.name}${s.owner ? ` (${s.owner})` : ''}`).join('; ')}.` : '',
    'If a person is still working on what the brief stops, ask what is making the switch hard, once, without blame.',
  ].filter(Boolean);
  return lines.join('\n');
}
