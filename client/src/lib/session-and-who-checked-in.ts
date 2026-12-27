/**
 * WHICH CHECK-IN AND HOW MANY CHECKED IN, IN ONE SENTENCE FOR EVERY REPORT OF ONE SESSION (U.9, one-session.txt): "Check-in 37 of 65. 6 of 6
 * people checked in." The pictured team report said it in its own words, "1 of 1 people checked in" (recording 21, F2.1A), so both read it here.
 */
export function sessionAndWhoCheckedIn(n: number, planned: number | null, answered: number, of: number): string {
  const session = planned ? `Check-in ${n} of ${planned}.` : `Check-in ${n}.`
  if (!of) return session
  return `${session} ${answered} of ${of} ${of === 1 ? 'person' : 'people'} checked in.`
}
