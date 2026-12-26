import { TYPES_A_SCENARIO_OFFERS, theTypeOfAKind, theScenarioAKindImplies } from '../board/the-switchboard';

/**
 * A SITUATION THE KIND OF WORK CANNOT RUN AS IS READ AGAIN FROM THE KIND (20-day run, D-370W). Achieng's Embakasi cold store (pallets, a
 * compressor service, temperature breaches, a power bill limit) was saved as "Collect what's owed" from her first message ("dollars a month").
 * The kind was read as distribution operations, but the situation was never read again, so the board said "Collect what's owed" and People
 * and setup offered "Fee notes and invoices" after she said it was not about collecting money. Where a situation offers only some kinds of
 * work (collecting what is owed offers invoices and loans) and the kind on record is not one of them, the situation is the one the kind runs
 * as, so the stored situation, the board and People and setup read one record. Null where nothing changes.
 */
export function theSituationTheKindRunsAs(scenario: string | null | undefined, kind: string | null | undefined): string | null {
  const offered = scenario ? TYPES_A_SCENARIO_OFFERS[scenario as keyof typeof TYPES_A_SCENARIO_OFFERS] : undefined;
  const type = theTypeOfAKind(kind);
  if (!offered || !type || offered.includes(type)) return null;
  const runsAs = theScenarioAKindImplies(kind);
  return runsAs && runsAs !== scenario ? runsAs : null;
}
