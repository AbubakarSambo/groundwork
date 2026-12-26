/**
 * A TEAM TARGET'S NAME NAMES NOBODY (20-day run, day 02, D-344M reopened in retest 10, a release blocker).
 *
 * On D2R build Mondays, where each person sees only their own target, the team's target was stored as "The team ships 12 screens by
 * 26 February, split with Aisha taking 8 and Faith taking 4." Everybody in the check-in may read the team's target, so Ask told Faith
 * "Aisha takes 8 screens and you take 4", while her board and the API served her only her own row. Each person's share already lives in
 * their own target, so a team target's name holds only what the team counts.
 *
 * Team targets are written through many doors: set-up, a named lead's set-up, targets added by talking in a check-in or in Ask, a pasted
 * list, a document's numbers and the board. So the rule sits where every one of them ends, on the write to the target's row, beside the
 * other rules every write keeps (prisma.service.ts). It reads the record, the names of the people in the check-in, never a word list:
 * the name is cut before the part that gives one of them a number.
 */

/** Every name a person in the check-in goes by, one word each: their first and last name and the name the lead gave them. */
export function theNamesInTheCheckIn(people: { nameGiven?: string | null; user?: { firstName?: string | null; lastName?: string | null } | null }[]): string[] {
  const words = new Set<string>();
  for (const p of people) {
    /* A company in brackets after a name ("Halima Juma (Safi Cleaners)") is not the person, so it is left out. */
    for (const said of [p.user?.firstName, p.user?.lastName, String(p.nameGiven ?? '').split('(')[0]]) {
      for (const w of String(said ?? '').split(/\s+/)) if (/^\p{Lu}[\p{L}'’-]+$/u.test(w)) words.add(w.replace(/['’]s$/, ''));
    }
  }
  return [...words];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The team target's name with nobody's share in it. A share is a part of the name, after a comma, semicolon, colon, dash or bracket, that
 * names somebody in the check-in and holds a number ("split with Aisha taking 8 and Faith taking 4"): the name is cut before that part.
 * A name that is about somebody without giving them a share ("Kevin is aiming to confirm the price with Peter Otieno") is left as it is.
 */
export function aTeamTargetsName(name: string, people: string[]): string {
  const said = String(name ?? '').trim();
  if (!said || !people.length) return said;
  const someone = new RegExp(`(?<![\\p{L}])(?:${people.map(escape).join('|')})(?![\\p{L}])`, 'u').exec(said);
  if (!someone) return said;
  const before = said.slice(0, someone.index);
  const breaks = [...before.matchAll(/\s*(?:[,;:(]|\s[-–—]\s)/g)];
  if (!breaks.length) return said;
  const at = breaks[breaks.length - 1].index!;
  const kept = said.slice(0, at).trim();
  if (!/\d/.test(said.slice(at)) || !/\p{L}/u.test(kept)) return said;
  return `${kept}${/\.$/.test(said) ? '.' : ''}`;
}

type Params = { model?: string; action: string; args?: any };
type ReadNames = (groundId: string) => Promise<string[]>;
type ReadRow = (id: string) => Promise<{ groundId: string; ownerParticipantId: string | null } | null>;

const aTeamRow = (r: any) => r && typeof r === 'object' && !r.ownerParticipantId && typeof r.name === 'string' && typeof r.groundId === 'string';

/** The rule on every write of a target's row: create, createMany, and an update that renames a team target. */
export async function aTeamTargetNamesNobody(params: Params, readNames: ReadNames, readRow: ReadRow): Promise<Params> {
  if (params.model !== 'GroundObjective' || !params.args) return params;
  const rename = async (r: any, groundId: string) => {
    const names = await readNames(groundId).catch(() => [] as string[]);
    r.name = aTeamTargetsName(r.name, names);
  };
  if (params.action === 'create' && aTeamRow(params.args.data)) await rename(params.args.data, params.args.data.groundId);
  else if (params.action === 'createMany') {
    const rows = Array.isArray(params.args.data) ? params.args.data : [params.args.data];
    for (const r of rows) if (aTeamRow(r)) await rename(r, r.groundId);
  } else if (params.action === 'update' && typeof params.args.data?.name === 'string' && params.args.where?.id) {
    const row = await readRow(params.args.where.id).catch(() => null);
    const owner = params.args.data.ownerParticipantId !== undefined ? params.args.data.ownerParticipantId : row?.ownerParticipantId;
    if (row && !owner) await rename(params.args.data, row.groundId);
  }
  return params;
}
