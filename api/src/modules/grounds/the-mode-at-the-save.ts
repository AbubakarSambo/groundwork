import { GroundMode, GroundScenario } from '@prisma/client';
import { defaultModeFor } from '../board/board-families';

/**
 * WHO READS EACH OTHER'S ANSWERS, SET AT THE SAVE, FROM ONE PLACE (20-day run, D-10-01). Amani's break-in check-ins were set up asking for
 * each person's account on their own ("I don't want them reading each other's answers"), and were stored SHARED, because the save kept the
 * mode set-up handed it before it read her words. The lead's words now come first: where they ask for the accounts to be kept apart, the
 * check-in is PRIVATE, whatever set-up handed in. Otherwise what set-up chose, else the situation's default. A privacy rule is fixed, never
 * guessed wider: words can only make a check-in private, never shared.
 */
const THE_LEAD_ASKED_FOR_PRIVACY = new RegExp(
  [
    String.raw`\b(?:private(?:ly)?|confidential(?:ly)?|in confidence)\b`,
    String.raw`\bon (?:their|his|her) own\b`,
    String.raw`\beach (?:one|person|of them) separately\b|\bseparately\b`,
    String.raw`\bwithout the others (?:seeing|knowing|reading)\b`,
    String.raw`\b(?:won't|will not|don't|do not|shouldn't|should not|mustn't|must not|can't|cannot) (?:want them )?(?:see|seeing|read|reading) (?:each other|one another|the others|what the others)`,
    String.raw`\b(?:read|reading|see|seeing) each other'?s? answers\b`,
    String.raw`\bonly (?:i|me|you|\w+) (?:sees?|reads?|will (?:see|read)) (?:your|their|the|his|her) answers\b`,
  ].join('|'),
  'i',
);

export function theLeadAskedForPrivacy(...words: (string | null | undefined)[]): boolean {
  return THE_LEAD_ASKED_FOR_PRIVACY.test(words.filter(Boolean).join(' '));
}

export function theModeAtTheSave(dto: { mode?: GroundMode | null; scenario: GroundScenario; brief?: string | null; resolutionState?: string | null; leadsOwnWords?: string[] | null }): GroundMode {
  if (theLeadAskedForPrivacy(...(dto.leadsOwnWords ?? []), dto.brief, dto.resolutionState)) return GroundMode.PRIVATE;
  return dto.mode ?? defaultModeFor(dto.scenario);
}
