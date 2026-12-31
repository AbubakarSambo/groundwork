import type { HowAPageIsTabbed } from './InTabs'

/**
 * HOW EACH PAGE IS SPLIT INTO TABS. A long page becomes a few short ones, by the headings it already has. The first match wins; a heading nobody
 * names goes under the last tab, so nothing on a page can be lost by leaving it out of this list.
 */
type T = [name: string, headings: RegExp, count?: boolean]
const page = (path: RegExp, tabs: T[], from = 3, tab?: RegExp, fold?: RegExp): { path: RegExp; tab?: RegExp; how: HowAPageIsTabbed } => ({ path, tab, how: {
  fold,
  label: 'Parts of this page', from, tabs: tabs.map(([name, re, count]) => ({ key: name, name, count: count ? re : undefined })), placeOf: (h: string) => tabs.find(([, re]) => re.test(h))?.[0] ?? tabs[tabs.length - 1][0], say: (h: string) => SAID[h] ?? h,
} })

/** Headings, as somebody would say them. */
const SAID: Record<string, string> = {
  'Everything asked of you this week': 'What people asked you for', 'What you said you’d do': 'What you said you’d do', 'Your work in each': 'Your check-ins',
  'Things that happened in three check-ins in a row or more': 'What keeps happening', 'What people said, and what the proof shows': 'What people said, and the proof', 'For you to do next week': 'Do these next week', 'What this week shows': 'This week',
  'What this report can’t tell you': 'What we don’t know yet', 'What each person did': 'Person by person', 'Has the organisation actually realigned?': 'Has everyone changed course?', 'What it means for each team': 'What it means for each team',
  'Evidence': 'Proof your team added', 'Suggested from your check-ins': 'Add these?', 'Somebody who does not sign in': 'Add someone who doesn’t sign in', 'Waiting for a yes or no': 'Waiting for you', 'Waiting for approval': 'Waiting for you', 'Where the strategy isn’t reaching the work': 'Goals nobody is working on',
  'What these look like': 'How it looks', 'The brief before a hard conversation': 'A brief before a hard conversation', 'Who approves, by amount': 'Who says yes, by amount',
}

/* The check-in's People tab names its first part by the prototype's heading for it, "Who’s in it", never "People" again inside a tab
   already called People (recording 15, F1.2). */
const PAGES = [
  page(/^\/company$/, [['Goals', /^(What we’re working|The check-ins you run|Change a goal|Where the strategy|What you say|Named by|Your goals|Goals)/], ['Documents', /^Policies/], ['People', /^Who works/], ['More', /./]], 2),
  page(/^\/you$/, [['To do', /^(What you said|Everything asked|Your turn|Your to-dos)/, true], ['Goals', /^(Your board|Your goals|Coaching|Where you stand|Your record|What keeps|Worth knowing|What you contributed|Your performance|Your running)/], ['Check-ins', /^(Your work in each|Your own reports|Your reports|Your check-ins)/], ['Requests', /^(Your leave|Your requests|Your hours|Your spending)/], ['About', /./]]),
  page(/^\/grounds\/[^/]+$/, [['Who’s in it', /^Who’s in it|^Who's in it|^Waiting|^Asked/], ['Settings', /^(How it runs|What it is|Who sees)/], ['Pause or end', /./]], 3, /people|settings|setup|sessions/),
  page(/^\/grounds\/[^/]+$/, [['Files', /^(Documents|Evidence|Proof)/], ['About', /^(About|Suggested|Add these)/], ['How we work', /^How we work/], ['Questions', /^Questions/], ['Notes', /./]], 3, /docs|references|context/),
  page(/^\/grounds\/[^/]+$/, [['To do', /^(To do|Asked|This week)/, true], ['Done', /(achieved|check-ins|reports)$/i], ['Targets', /^(Targets|How .* performing|.* deals$|Your deals)/], ['Coaching', /^Coaching/], ['Files', /./]], 3, /mywork|myrecord|record/),
  page(/^\/grounds\/[^/]+\/person\//, [['Work', /(record shows|deals|work|kept to)$/], ['Check-ins', /(check-ins|Signals)$/], ['Your notes', /./]]),
  page(/^\/grounds\/[^/]+\/session\//, [['In short', /^(In short|Against the target|What moved|Today|At a glance|Shared)/], ['People', /^(What each person|Who |Each person)/], ['More', /./]]),
  page(/^\/grounds\/[^/]+\/report\/week$/, [['This week', /^(The week in numbers|What this week|For you to do|For next week)/], ['Changes', /^What changed/], ['Patterns', /./]]),
  page(/^\/direction$/, [['Now', /^(Now|What changed|The direction)/], ['Teams', /^(What it means|Has the org)/], ['History', /./]]),
  page(/^\/(settings\/)?billing$/, [['Your plan', /^(Your plan|WhatsApp|Your check-ins|Stopping|This month)/], ['All plans', /^Plans/], ['Invoices', /^Invoices/], ['Help', /./]], 3, undefined, /^Stopping/),
  page(/^\/org\/members$/, [['People', /^(Invite people|Waiting|Everyone|Teams)/], ['Joining', /^(Who can join|Who can open|The invite|Somebody who)/], ['More', /./]]),
  page(/^\/org\/members\/[^/]+$/, [['Role', /^(Where they sit|Role|Team)/], ['Check-ins', /^(Across|Check-ins)/], ['Details', /./]]),
  page(/^\/settings$/, [['You', /^(You$|Password|This device|What we send|Your number)/], ['Organisation', /^(Organisation|Leaving)/], ['Your data', /./]]),
  page(/^\/settings\/connections$/, [['Numbers', /^(Your numbers|Notices|Figures)/], ['People and goals', /^(Your people|Your goals|Roles|Your handbook)/], ['More', /./]], 3, undefined, /./),
  page(/^\/settings\/tools$/, [['All', /./]], 1, undefined, /./),
  page(/^\/settings\/suites$/, [['People', /^People/], ['Money', /^Money/], ['Work', /^Work/], ['Built in', /./]]),
  page(/^\/suite\/leave$/, [['Waiting', /^Waiting/, true], ['Who’s away', /^Who/], ['How it works', /./]]),
  page(/^\/suite\/stock$/, [['In stock', /^What’s in stock/], ['Add', /^Add an item/], ['In and out', /^What came in/], ['What it records', /./]]),
  page(/^\/suite\/spend$/, [['Waiting', /^Waiting/, true], ['Budgets', /budget/], ['How it works', /./]]),
  page(/^\/suite\/spend\/finance$/, [['To pay', /^Waiting to be paid/, true], ['Paid', /^Paid/], ['This month', /./]]),
  page(/^\/suite\/reviews\/[^/]+$/, [['What happened', /^(About|What .* committed|Blocked|What Groundwork|What the record|The record)/], ['Their view', /own view$/], ['Decide', /./]]),
  page(/^\/suite\/time$/, [['Waiting', /^(This week|Hours still)/], ['Agreed hours', /./]], 2),
  page(/^\/suite\/mine$/, [['Leave', /^Your leave/], ['Spending', /^Your requests/], ['Hours', /^Your hours/], ['Reviews', /./]]),
]
export function howThisPageIsTabbed(path: string, tab: string | null): HowAPageIsTabbed | null {
  return PAGES.find((p) => p.path.test(path) && (!p.tab || p.tab.test(tab ?? '')))?.how ?? null
}
const PLAIN: HowAPageIsTabbed = { label: 'Parts of this page', from: Infinity, tabs: [{ key: 'all', name: 'All' }], placeOf: () => 'all', say: (h) => SAID[h] ?? h }
export const aPageWithNoTabs = PLAIN
