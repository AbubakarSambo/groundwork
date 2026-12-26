/** The name a person is called by. "Dr Wanjiku Maina" is Wanjiku, never "Dr". */
export function aFirstName(name: unknown): string {
  const words = String(name ?? '').trim().split(/\s+/)
  return (words.length > 1 && /^(dr|prof|professor|mr|mrs|ms|miss|engr|eng|chief|alhaji|alhaja|hajiya|hon|rev|sir|madam)\.?$/i.test(words[0]) ? words[1] : words[0]) ?? ''
}
