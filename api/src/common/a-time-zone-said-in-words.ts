import { isAZone } from './the-organisations-own-day';

/**
 * A TIME ZONE AS PEOPLE SAY IT (20-day run day 01, D-020). "We work on Nairobi time" names Africa/Nairobi; nobody types the code. The
 * Settings row and Ask both name the zone through here, so a city, a code typed in capitals, or the code itself all reach the one
 * stored value, and anything that is not a zone is refused in a sentence.
 */
const ALL_ZONES: string[] = (() => {
  try { return (Intl as any).supportedValuesOf('timeZone') as string[]; } catch { return []; }
})();

const plain = (s: string) => s.trim().toLowerCase().replace(/[\s-]+/g, '_');

/** The zone the words name: the code itself, or the city at the end of exactly one code ("Nairobi", "dar es salaam"). Null when none. */
export function theZoneNamed(words: string | null | undefined): string | null {
  const said = String(words ?? '').trim().replace(/\s+time$/i, '').trim();
  if (!said) return null;
  if (isAZone(said) && said.includes('/')) return ALL_ZONES.find((z) => z.toLowerCase() === said.toLowerCase()) ?? said;
  const wanted = plain(said);
  const byCity = ALL_ZONES.filter((z) => plain(z.split('/').pop() ?? '') === wanted);
  if (byCity.length === 1) return byCity[0];
  const byCode = ALL_ZONES.filter((z) => plain(z) === wanted);
  return byCode.length === 1 ? byCode[0] : null;
}

export const NOT_A_ZONE = 'That is not a time zone I know. Say the city, like Nairobi, or the zone, like Africa/Nairobi.';

/** What the organisation reads about its own time zone, as one sentence. */
export function theTimeZoneSays(named: string | null, inUse: string | null): string {
  if (named) return `Your organisation’s days run on ${named} time. Check-ins open, and reports and boards are dated, in it.`;
  return `Nobody has set your organisation’s time zone yet, so Groundwork uses ${inUse ?? 'Africa/Lagos'}. Change it to the zone your people work in.`;
}
