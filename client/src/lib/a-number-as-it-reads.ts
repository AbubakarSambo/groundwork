/**
 * A NUMBER AS PEOPLE READ IT, THE SAME ON EVERY PAGE (the 21 December demo run, recording 22). People, Settings and the places list read
 * "+2347000000114", and the setup panel "+234 700 000 0114", as typed. This is the API's aNumberAsItReads (one-number-for-a-person.ts),
 * which the client cannot import: the country code apart, by the ITU's table of how long each code is, the rest in threes with the last
 * four together; anything without its country code is shown as given.
 */
export function aNumberAsItReads(number: string | null | undefined): string {
  const given = String(number ?? '').trim()
  const digits = given.replace(/[^\d]/g, '')
  if (!given.startsWith('+') || digits.length < 8) return given
  const two = /^(2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58])/
  const cc = /^[17]/.test(digits) ? 1 : two.test(digits) ? 2 : 3
  const rest = digits.slice(cc)
  const groups = rest.length > 7 ? [rest.slice(0, 3), rest.slice(3, 6), rest.slice(6)] : [rest.slice(0, 3), rest.slice(3)]
  return `+${digits.slice(0, cc)} ${groups.filter(Boolean).join(' ')}`
}
