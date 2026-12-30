import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';

/**
 * THE ROLE MAP, ASKED ABOUT (chat is king, section 8).
 *
 * The role map is read by admins only, and nobody can be given a role on it: roles and who holds them come from the organisation's own
 * systems. So by chat it is read, in the same words and by the same admins, and a request to change it is answered plainly that it is not
 * changed here, instead of pretending something was done.
 */
export const THE_ROLE_MAP_PATTERNS: RegExp[] = [
  /\brole\s+map\b/i,
  /\bwho\s+holds\s+(?:each|every|which|the)\s+roles?\b/i,
  /\bwhich\s+roles?\s+(?:has|have|are)\s+(?:nobody|no\s*one|unfilled|empty|vacant)\b/i,
  /\broles?\s+(?:that\s+)?(?:nobody|no\s*one)\s+(?:holds|has)\b/i,
  /\bwho\s+(?:owns|has)\s+which\s+(?:job|role)\b/i,
];

/** The change words: a person asking to build or change the map is told it is read-only here. */
export const ASKS_TO_CHANGE_THE_MAP = /\b(?:build|change|edit|update|assign|create|remove)\b/i;

export const THE_MAP_IS_NOT_CHANGED_HERE = 'The role map cannot be changed here, by chat or on the page. Roles and who holds them come from your organisation’s own systems, so a change there shows on the map by itself. I have changed nothing.';

export interface ARoleRow {
  name: string; owns: string | null; heldBy: string[];
  told?: { by: string; owns: string | null; decides: string | null; dependsOn: string | null; dependedOnBy: string | null; on: Date; corrections?: { on: Date; changed: string[]; before: Record<string, string>; said: string }[] }[];
  waitsOn?: string[];
}

const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
const end = (t: string) => t.replace(/[.\s]+$/, '');

/** What one person said in the role interview, in plain sentences, their words in quotation marks. */
function whatTheyTold(t: NonNullable<ARoleRow['told']>[number]): string {
  const parts = [
    t.owns && `they own "${end(t.owns)}"`,
    t.decides && `they decide "${end(t.decides)}" themselves`,
    t.dependsOn && `they depend on "${end(t.dependsOn)}"`,
    t.dependedOnBy && `"${end(t.dependedOnBy)}" depend on them`,
  ].filter(Boolean) as string[];
  return [`${t.by} answered the role interview on ${whenItWas(t.on, 'full')}${parts.length ? `, and said ${list(parts)}` : ''}.`, ...(t.corrections ?? []).map((c) => aChangeTheyMade(t.by, c))].join(' ');
}

const ABOUT: Record<string, string> = { owns: 'what they own', decides: 'what they decide themselves', dependsOn: 'who they depend on', dependedOnBy: 'who depends on them' };

/**
 * A CHANGE THEY MADE TO AN EARLIER ANSWER, from the same record (D-16-R8-02): which answer, what it said first, and their own words, with the
 * day. Janet was told Mercy "did not mention payroll" when Mercy had said payroll went back to George's team in December.
 */
function aChangeTheyMade(by: string, c: NonNullable<NonNullable<ARoleRow['told']>[number]['corrections']>[number]): string {
  const first = c.changed.filter((k) => c.before[k]).map((k) => `Their first answer about ${ABOUT[k] ?? k} was "${end(c.before[k])}".`);
  return [`On ${whenItWas(c.on, 'full')}, before saving, ${by} changed ${list(c.changed.map((k) => ABOUT[k] ?? k))}.`, ...first, `When changing ${c.changed.length > 1 ? 'them' : 'it'}, ${by} said "${end(c.said)}".`].join(' ');
}

/**
 * THE ROLE MAP IN SENTENCES, as an admin may read it: who holds each role, what it owns, what each holder said in the role interview, who it
 * still waits on, and the jobs nobody holds. Ask answers a question about the map from these sentences (theRoleMapTheyMayRead), so Janet's
 * "has Peter answered, and what did he say he owns?" is answered about Peter (D-16-R6-03).
 */
export function theRoleMapSaid(map: { roles: ARoleRow[]; nobody: { name: string; why: string | null }[] }): string {
  if (!map.roles.length && !map.nobody.length) return 'There are no roles on the role map yet. They appear when your organisation’s systems give them.';
  const held = map.roles.filter((r) => r.heldBy.length);
  const out: string[] = [];
  if (held.length) {
    out.push(held.map((r) => [
      `${r.name} is held by ${list(r.heldBy)}.`,
      r.owns && !(r.told ?? []).length ? `The role map says it owns ${end(r.owns)}.` : '',
      ...(r.told ?? []).map(whatTheyTold),
      (r.waitsOn ?? []).length ? `The role interview was sent to ${list(r.waitsOn!)} and still waits for their answers.` : '',
    ].filter(Boolean).join(' ')).join('\n'));
  }
  if (map.nobody.length) out.push(`${list(map.nobody.map((r) => r.name))} ${map.nobody.length === 1 ? 'is a job' : 'are jobs'} nobody holds right now.${map.nobody.length === 1 && map.nobody[0].why ? ` ${end(map.nobody[0].why)}.` : ''}`);
  return out.join('\n\n');
}

/** The words people typed in the role interview, which an answer about the map may quote. */
export const theWordsTheyTold = (map: { roles: ARoleRow[] }): string[] =>
  map.roles.flatMap((r) => (r.told ?? []).flatMap((t) => [t.owns, t.decides, t.dependsOn, t.dependedOnBy, ...(t.corrections ?? []).flatMap((c) => [c.said, ...Object.values(c.before)])])).filter((w): w is string => !!w?.trim()).map(end);
