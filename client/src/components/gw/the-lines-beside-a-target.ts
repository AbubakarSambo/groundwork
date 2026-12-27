/**
 * THE SERVER'S SENTENCES BESIDE A TARGET, in one place for every board that draws one: what people said of the things it counts and who
 * holds which (U5, U6), and what a person said they had done while it is not the count ("Brian says 5 of the 14 so far. It is not counted
 * until it is shown.", D-03-R5-03).
 */
export function theLinesBesideATarget(o: { fromTheItems?: { says: string; shares?: string[] } | null; saidBy?: { says?: string | null }[] }): string[] {
  return [
    ...(o.fromTheItems ? [o.fromTheItems.says, ...(o.fromTheItems.shares ?? [])] : []),
    ...(o.saidBy ?? []).map((x) => x.says ?? ''),
  ].filter(Boolean)
}
