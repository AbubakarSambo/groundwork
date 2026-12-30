/**
 * WHAT THE SERVER SAYS, SAID THE WAY PEOPLE TALK (Hafsah, 24 December: "things don't communicate well, everything is so abstract").
 *
 * The server's sentences are written for a record: "is on record", "3 of at most 2", "88 in 100". Each rule here knows one such phrase and
 * says the same fact in everyday words. A sentence no rule knows is left exactly as it came. What a person said, inside quotation marks, is
 * never touched, and neither is any key, name or code: only text with a space in it is read.
 */
const RULES: [RegExp, string | ((...m: string[]) => string)][] = [
  [/\b(\d+) people answer every ([a-z]+)(?:, until ([^,.]+))?, here\./g, (_m, n, when, until) => `${n} people check in every ${when}${until ? ` until ${until}` : ''}.`],
  [/\bPeople and setup\b/g, 'People'],
  [/\bReferences and resources\b/g, 'Files'],
  [/\bYou have completed (\d+) check-ins?, out of (\d+)\./g, 'You’ve done $1 of $2 check-ins.'],
  [/\bYou have not described your role yet\. You can add your job title on your profile\./g, 'You haven’t said what you do yet. Add your job title in your settings.'],
  [/^No targets set yet, so there is nothing for this board to measure progress against\. Add two or three things this check-in is aiming for\.$/, 'There’s no target yet. Add two or three things this team is aiming for.'],
  [/Nothing on record points towards one outcome or another yet\./g, 'It’s too early to say which way this is going.'],
  [/No buying date is on record for any of (.+?)['’]s open deals\./g, 'None of $1’s open deals has a buying date yet.'],
  [/No buying date is on record for any of them\./g, 'None of them has said when they will buy.'],
  [/(\S+(?: \S+)?) has answered (\d+) check-ins?, and has made no commitment on record yet\./g, (_m, who, n) => `${who} has checked in ${n === '1' ? 'once' : `${n} times`} and hasn’t promised to do anything yet.`],
  [/In check-in (\d+), (.+?) answered, and the record holds no new commitment or wait from it\./g, '$2 checked in. Nothing new was promised, and nothing is holding them up.'],
  [/(\w+) (\w+) are on record in this check-in, /g, '$1 $2 are in this one, '],
  [/with nothing on record that shows/g, 'and nothing written shows'],
  [/No wait is listed against a named person, but (\d+) worr(?:y is|ies are) on record\./g, (_m, n) => `Nobody is waiting on anyone by name, but people raised ${n} ${n === '1' ? 'worry' : 'worries'}.`],
  [/(\d+) worries are on record\./g, 'People raised $1 worries.'], [/1 worry is on record\./g, 'Somebody raised a worry.'],
  [/\bNo ([\w’' -]+?) (?:is|are) on record yet\b/g, 'No $1 yet'], [/\bNothing is on record yet\b/g, 'Nothing here yet'], [/ (?:is|are) on record so far\b/g, ' so far'], [/ on record so far\b/g, ' so far'], [/ (is|are|not) on record yet\b/g, ' $1 known yet'], [/ on record yet\b/g, ' yet'],
  [/Nothing checkable in (his|her|their) updates\./g, (_m, w) => `${w[0].toUpperCase()}${w.slice(1)} updates have no dates, numbers or proof in them.`],
  [/Updates had nothing checkable/g, 'No dates, numbers or proof in updates'],
  [/(\d+(?:\.\d+)?) in 100\b/g, '$1%'],
  [/^(\d[\d,.]*) of at most (\d[\d,.]*)$/, '$1. The limit is $2'],
  [/^At most ([\d,.]+%?)\. ([\d,.]+%?) so far\.$/, '$2 so far. The limit is $1.'],
  [/^([\d.]+%) of ([\d.]+%)\.$/, '$1 now. The target is $2.'],
  [/^Agents said it; matched to (\d+) engineering tickets?\.$/, 'The team told us. Engineering has a ticket for it.'], [/^Agents said it\.$/, 'The team told us.'],
  [/^exceptions asked about$/, 'unusual ones we asked about'],
  [/^Forecast: (\d[\d,]*) of (\d[\d,]*), and (\d[\d,]*) more at most from open deals$/, '$1 of $2 so far. Open deals could add $3 at most.'],
  [/^Your (.+) and (.+) see (.+) differently$/, '$1 and $2 see this differently. $3'],
  [/\ba (answer|order|update|offer|agreement|approval|invoice)\b/g, 'an $1'],
  [/, on proof\b/g, ', with proof'], [/on somebody’s word, with no proof yet/g, 'because somebody said so, with no proof yet'], [/on somebody’s word only/g, 'only because somebody said so'],
  [/, and what it changed$/, ''], [/^Where each matter stands, with one line for its fees$/, 'Each case, and what it’s owed'],
  [/^What would settle it$/, 'What you still need to find out'], [/^The possible outcomes$/, 'Your choices'], [/^The signals behind them$/, 'Why'],
  [/^deals? moved stage$/, 'deals moved forward'], [/^sales? backed by a document$/, 'sale with proof'], [/^deals? hit a stall rule$/, 'deals gone quiet'], [/^sales? closed, (\d+) with proof of payment$/, 'sales closed, $1 paid with proof'],
  [/^(.+?) asked you on (\d+ \w+)\. This comes from a blocker\.$/, '$1 asked you on $2 and is stuck until you answer.'],
  [/ This comes from (?:a blocker that keeps coming back|a blocker|the plan)\./g, ''],
  [/^Answer (.+?) on (an? .+)$/, (_m, who, what) => `Answer ${who} about ${what}`],
  [/^(.+?) has not answered this check-in, so nothing below is from this round\.$/, '$1 hasn’t checked in this time, so what’s below is from before.'],
  [/^What each behaviour means and how to improve come from the behaviour and pattern library, so the words are the same in every check-in\.$/, 'Everybody is described with the same words, so it’s fair to all.'],
  [/^Each matter’s fees are read from the fee notes check-in\.$/, 'The fees come from the fee notes check-in.'],
  [/^This comes from (?:a blocker that keeps coming back|a blocker|the plan)\.$/, ''],
  [/^sold, 0 with proof$/, 'sold so far'], [/^Based on (\d+) blockers raised between/, 'Based on the $1 times it came up between'],
  [/^Handling blockers$/, 'Getting unstuck'],
  [/\bTry one thing before you raise a blocker, and say what you tried\./g, 'When you’re stuck, try one thing first, then say what you tried.'], [/\bTrying one thing yourself before you raise a blocker\./g, 'Trying one thing yourself before you say you’re stuck.'],
  [/You raised (\d+) blockers and said what you had tried first on 0 of them\./g, 'You said you were stuck $1 times, and never said what you’d tried first.'], [/You raised (\d+) blockers and said what you had tried first on (\d+) of them\./g, 'You said you were stuck $1 times, and said what you’d tried first $2 of those times.'],
  [/Raising blockers without trying to clear them can look like excuses\./g, 'Saying you’re stuck without trying something first can look like an excuse.'],
  [/Based on (\d+) blockers raised between/g, 'Based on the $1 times it came up between'],
  [/^Your team’s reference for this work\. They can read it, except People\. Only you can add to it\.$/, 'Your team can read this. Only you can add to it.'],
  [/^One client, one kind of work, or how we bill\?$/, 'What keeps causing late payment?'],
]
/** "Joseph and you see The price … differently" → "You and Joseph see this differently. The price …". */
const differently = (s: string) => s.replace(/^(.+?) and you see (?:differently (.+)|(.+) differently)$/s, (_m, who, a, c) => `You and ${who} see this differently. ${(a ?? c).replace(/^./, (x: string) => x.toUpperCase())}`)

export function inPlainWords(text: string): string {
  if (!/\s/.test(text)) return text
  const asked = /^Which team should take on priority \d+, (“.+”)\?$/.exec(text)
  if (asked) return `Which team should work on ${asked[1]}?`
  return text.split(/(“[^”]*”|"[^"]*")/).map((part, i, all) => {
    if (i % 2) return part
    let s = all.length === 1 ? differently(part) : part
    for (const [re, to] of RULES) if (all.length === 1 || !re.source.startsWith('^')) s = s.replace(re, to as string)
    return s
  }).join('')
}

/* Words a person typed, or that the app compares, are left as they came. */
const LEAVE = new Set(['id', 'key', 'type', 'kind', 'state', 'status', 'value', 'section', 'about', 'word', 'words', 'said', 'quote', 'view', 'title_', 'content', 'message', 'body', 'transcript', 'text_', 'brief', 'url', 'to', 'path', 'email', 'filename', 'step'])
export function sayItPlainly<T>(data: T, each?: (was: string, now: string) => void): T {
  if (typeof data === 'string') { const now = inPlainWords(data); each?.(data, now); return now as unknown as T }
  if (Array.isArray(data)) return data.map((x) => sayItPlainly(x, each)) as unknown as T
  if (data && typeof data === 'object' && Object.getPrototypeOf(data) === Object.prototype) {
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, typeof v === 'string' && LEAVE.has(k) ? v : sayItPlainly(v, each)])) as T
  }
  return data
}
/** Every answer the app reads, but never a conversation, a file or a document, where the words are somebody's own. */
export const isReading = (method: string | undefined, url: string) => (method ?? 'get').toLowerCase() === 'get' && !/\/(messages?|conversation|chat|documents?|files?|references?|transcript|record-of|templates?)(\/|\?|$)/.test(url)
