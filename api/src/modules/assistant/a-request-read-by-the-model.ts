/**
 * THE VALUES IN A REQUEST, READ BY THE MODEL INTO ONE DRAFT (Batch S round 2, T1; the browser and channel tests of 20 November 2026).
 *
 * "mon 30 nov to wed 2 dec, family thing", "leave mon to wed next week", "need leave 1st to 3rd dec", "need 12k for fuel for the nakuru
 * visit tmrw", and even the product's own "I need 12,000 shillings for fuel for the Nakuru visit tomorrow", were each answered with the
 * same canned prompt, because the days and the amount were read only in exact phrasings. "ok approve peters fuel" was asked which one.
 *
 * The model now reads the days, the amount, what it is for (cleaned: "receipt coming" is not part of the purpose), and which waiting
 * request is meant, into one draft. It decides nothing. The rules then check the draft as they always did (a real day, an amount over
 * nothing, a request that is really waiting for this reader), say it back, and act only on the yes (CLAUDE.md, rule 4). A value the
 * model gives that does not pass is left out, and the rules ask for it.
 */

export const READ_THE_REQUEST_PROMPT_KEY = 'ask.read-the-request';

export const READ_THE_REQUEST_PROMPT = `Somebody wrote one message to their work assistant. Read the values in it into a draft. You decide nothing and you never make a value up.

- startsOn and endsOn: the first and the last day they want off, as YYYY-MM-DD, if they named days ("mon 30 nov to wed 2 dec", "1st to 3rd dec", "mon to wed next week", "tomorrow"). Use the date and the weekday given to you as today. One day off is the same day twice.
- amount: the amount of money they want to spend or claim, as a number ("12k" is 12000, "7,978" is 7978), if they said one. currency: its three-letter code if they said it ("shillings" is KES).
- purpose: what the money or the time off is for, in a few plain words of theirs, without the amount, the dates, and anything that is not the purpose ("receipt coming", "pls", "asap"). Write it as the thing it is for, so it reads as a whole phrase after "spend 5,000 on": keep the small words they wrote with it ("a test phone for the app", never "test phone for the app"), say their "my" as "your", as it is said back to them ("your hotel and flights"), and when they said what they will do with it, say the doing as a thing ("boosting the launch post", never "boost the launch post").
- which: when they approve, decline, answer or ask about one of the requests in the list given to you, the id of the one they mean. Leave it out unless one plainly fits.
- whichOnes: when they approve, accept or decline more than one of the requests in the list at once, the id of every one they mean ("accept both check-ins" is every check-in in the list, and "both" alone is the two in the list). Leave which out then.
- decision: "approve" or "decline" when they say which, for their own request too ("just approve it for me"). "paid" when they say a request in the list has been paid for or bought and want it recorded as paid ("Aisha's test phone was bought today, please mark it paid").
- evidence: "receipt" or "quote" when they say they have had the receipt or the quote for it ("receipt number 4471").
- reference: the receipt, invoice or transfer number they give for a payment, exactly as they wrote it ("receipt number 4471" is 4471).
- code: the budget line or code they say a payment is paid from or coded to, exactly as they wrote it ("code it to NF-2026-114" is NF-2026-114).
- kind: when they want time off or ask about their days, the key of the type of leave they mean, from the list of types given to you ("i need sick leave tomorrow" is sick; "my uncle passed" is compassionate; "the baby is due" is maternity or paternity). Leave it out when no type plainly fits.
- onlyTheStart: true when they said only the day their leave starts and not the day it ends ("I want to start maternity leave on 3 March").
- hours: when they tell the time they worked or want logged, the total as a number of hours, however they wrote it ("an hour and a quarter" is 1.25, "two and a half hours" is 2.5, "1h07" is 1.12, "45 minutes" is 0.75). Leave it out when they gave time for more than one project.
- replacesHours: when they correct time they gave before ("two hours, not two and a half"), the time it corrects, as a number of hours; hours is then the right time.
- standIn: when they want time off and name somebody to cover their work while they are away ("Daniel can cover my stuff while im away"), that person's name as they wrote it.
- reason: when they decline a request, why, in their own words, as the person who asked will read it. Only the reason: never what they tell you to do ("please decline it", "tell him"), and leave it out when they give none.
- promise and dueOn: when they want something they will do written down, promise is what they will do, in their own words, starting with the doing and without the day ("I will finish the last five rainwater tanks by mid March" is "Finish the last five rainwater tanks"), and dueOn is the day they gave for it, as YYYY-MM-DD. Keep the day they gave: "by Monday 15 March" is 15 March, "mid March" is 15 March, "end of March" is 31 March.
- whose: when they ask about somebody else's leave, days left or requests rather than their own, that person's name as they wrote it ("how many days does Brian still have" is Brian). Leave it out when it is about them.

Leave out anything they did not say.`;

export const READ_THE_REQUEST_SCHEMA = {
  name: 'the_request',
  description: 'The values in the message, as a draft for the rules to check.',
  input_schema: {
    type: 'object',
    properties: {
      startsOn: { type: 'string' },
      endsOn: { type: 'string' },
      amount: { type: 'number' },
      currency: { type: 'string' },
      purpose: { type: 'string' },
      which: { type: 'string' },
      whichOnes: { type: 'array', items: { type: 'string' }, description: 'When they mean more than one request in the list at once ("both check-ins", "all of them", or several by name), the id of every one they mean.' },
      decision: { type: 'string', enum: ['approve', 'decline', 'paid'] },
      evidence: { type: 'string', enum: ['receipt', 'quote'] },
      reference: { type: 'string' },
      code: { type: 'string' },
      kind: { type: 'string' },
      onlyTheStart: { type: 'boolean' },
      whose: { type: 'string' },
      standIn: { type: 'string' },
      hours: { type: 'number' },
      replacesHours: { type: 'number' },
      category: { type: 'string' },
      reason: { type: 'string' },
      promise: { type: 'string' },
      dueOn: { type: 'string' },
    },
  },
};

export interface TheDraft {
  startsOn?: string;
  endsOn?: string;
  amount?: number;
  currency?: string;
  purpose?: string;
  which?: string;
  /** Every request meant, when it is more than one. */
  whichOnes?: string[];
  /** paid: a request waiting for finance has been paid, and they want it recorded (20-day run, day 01, D-032). */
  decision?: 'approve' | 'decline' | 'paid';
  /** What finance says it has had for it. */
  evidence?: 'receipt' | 'quote';
  /** The receipt, invoice or transfer number given for a payment, as written (D-055). */
  reference?: string;
  /** The budget line a payment is paid from, as written (D-14-06). */
  code?: string;
  /** The key of the type of leave meant, one of the organisation's. */
  kind?: string;
  /** Only the first day of the leave was said. */
  onlyTheStart?: boolean;
  /** Somebody else the question is about, as they wrote the name: their days are theirs to see (D-13-R3-02). */
  whose?: string;
  /** Who covers their work while they are away, as they wrote the name (D-13-12). */
  standIn?: string;
  /** The time they worked, as a number of hours, however they wrote it ("an hour and a quarter", D-15-R4-01). */
  hours?: number;
  /** The time a correction of their hours replaces ("two hours, not two and a half" is 2.5; fix round 25, I: D-15-R25-01). */
  replacesHours?: number;
  /** The organisation's spending category the request is for, one of those listed (fix round 27, AE). */
  category?: string;
  /** Why they decline a request, as the person who asked will read it (retest 31, D-13-R31-01). */
  reason?: string;
  /** Something they will do, in their words without the day, and the day they gave for it (retest 33, D-03-R32-01). */
  promise?: string;
  dueOn?: string;
}

/** A type of leave the organisation has, as the model is shown it. */
export interface ALeaveTypeHere { key: string; name: string }

export interface ARequestThatWaits { id: string; firstName: string | null; kind: string; thing: string }

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const aRealDay = (d: unknown): d is string => typeof d === 'string' && DAY.test(d) && !Number.isNaN(new Date(`${d}T00:00:00Z`).getTime()) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;

/** What the model said, kept only where it passes: real days in order within two years, an amount over nothing, a request that is in the list. */
export function theDraftAsChecked(raw: any, today: Date, waiting: ARequestThatWaits[] = [], kinds: ALeaveTypeHere[] = [], categories: readonly string[] = []): TheDraft {
  if (!raw || typeof raw !== 'object') return {};
  const out: TheDraft = {};
  const todayIs = today.toISOString().slice(0, 10);
  const inTwoYears = new Date(today.getTime() + 730 * 86_400_000).toISOString().slice(0, 10);
  if (aRealDay(raw.startsOn) && aRealDay(raw.endsOn) && raw.startsOn <= raw.endsOn && raw.endsOn >= todayIs && raw.endsOn <= inTwoYears) {
    out.startsOn = raw.startsOn;
    out.endsOn = raw.endsOn;
  }
  if (typeof raw.amount === 'number' && Number.isFinite(raw.amount) && raw.amount > 0 && raw.amount < 1e12) out.amount = Math.round(raw.amount * 100) / 100;
  if (typeof raw.currency === 'string' && /^[A-Za-z]{3}$/.test(raw.currency.trim())) out.currency = raw.currency.trim().toUpperCase();
  if (typeof raw.purpose === 'string' && raw.purpose.trim()) out.purpose = raw.purpose.trim().replace(/[.!\s]+$/, '').slice(0, 300);
  if (typeof raw.which === 'string' && waiting.some((w) => w.id === raw.which)) out.which = raw.which;
  if (Array.isArray(raw.whichOnes)) {
    const ids = waiting.map((w) => w.id).filter((id) => raw.whichOnes.includes(id));
    if (ids.length > 1) out.whichOnes = ids;
  }
  if (raw.decision === 'approve' || raw.decision === 'decline' || raw.decision === 'paid') out.decision = raw.decision;
  if (raw.evidence === 'receipt' || raw.evidence === 'quote') out.evidence = raw.evidence;
  if (typeof raw.reference === 'string' && raw.reference.trim()) out.reference = raw.reference.trim().replace(/\s+/g, ' ').slice(0, 120);
  if (typeof raw.code === 'string' && raw.code.trim()) out.code = raw.code.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (typeof raw.kind === 'string' && kinds.some((k) => k.key === raw.kind.trim())) out.kind = raw.kind.trim();
  if (raw.onlyTheStart === true && out.startsOn && out.startsOn === out.endsOn) out.onlyTheStart = true;
  if (typeof raw.standIn === 'string' && raw.standIn.trim()) out.standIn = raw.standIn.trim().slice(0, 80);
  if (typeof raw.hours === 'number' && Number.isFinite(raw.hours) && raw.hours > 0 && raw.hours <= 24) out.hours = Math.round(raw.hours * 60) / 60;
  if (out.hours && typeof raw.replacesHours === 'number' && Number.isFinite(raw.replacesHours) && raw.replacesHours > 0 && raw.replacesHours <= 24) out.replacesHours = Math.round(raw.replacesHours * 60) / 60;
  if (typeof raw.category === 'string' && categories.includes(raw.category.trim())) out.category = raw.category.trim();
  if (typeof raw.reason === 'string' && raw.reason.trim()) out.reason = raw.reason.trim().replace(/[.!\s]+$/, '').slice(0, 300);
  if (typeof raw.promise === 'string' && raw.promise.trim()) out.promise = raw.promise.trim().replace(/[.!\s]+$/, '').slice(0, 300);
  if (out.promise && aRealDay(raw.dueOn) && raw.dueOn >= todayIs && raw.dueOn <= inTwoYears) out.dueOn = raw.dueOn;
  if (typeof raw.whose === 'string' && raw.whose.trim()) out.whose = raw.whose.trim().replace(/['’]s$/i, '').slice(0, 80);
  /* Only the first day said, and the model gave no last day: the first day is kept, so the length of the type can be counted from it. */
  if (raw.onlyTheStart === true && !out.startsOn && aRealDay(raw.startsOn) && raw.startsOn >= todayIs && raw.startsOn <= inTwoYears) {
    out.startsOn = raw.startsOn; out.endsOn = raw.startsOn; out.onlyTheStart = true;
  }
  return out;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export async function readTheRequest(
  engine: { extract?: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> } | null | undefined,
  prompts: { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined,
  message: string,
  today: Date,
  waiting: ARequestThatWaits[] = [],
  kinds: ALeaveTypeHere[] = [],
  categories: readonly string[] = [],
): Promise<TheDraft> {
  if (typeof engine?.extract !== 'function' || !String(message ?? '').trim()) return {};
  const version = await prompts?.getActive(READ_THE_REQUEST_PROMPT_KEY).catch(() => null);
  const content = [
    `Today is ${WEEKDAYS[today.getUTCDay()]} ${today.toISOString().slice(0, 10)}.`,
    ...(waiting.length ? ['The requests in the list, as id and what it is:', ...waiting.map((w) => `${w.id}: ${w.thing}`)] : []),
    /* The types are listed here, beside the message, so a stored version of the prompt still reads them (CLAUDE.md, the engine's instructions live in two places). */
    ...(kinds.length ? [`The types of leave here, as key and name. When they want time off or ask about their days, give the key of the type they mean as kind, and set onlyTheStart when they said only the first day: ${kinds.map((k) => `${k.key}: ${k.name}`).join('; ')}.`] : []),
    /* Said beside the message too, so a stored version of the prompt still reads whose question it is (D-13-R3-02). */
    'Give whose as the name of the person they ask about, as they wrote it, when they ask about somebody else\'s leave, days left or requests rather than their own.',
    /* The spending categories, beside the message like the types of leave, so a stored version of the prompt still reads them (fix round 27, AE). */
    ...(categories.length ? [`The categories spending is kept under here. When they want to spend or claim money, give category as the one it is for, exactly as listed, when one plainly fits: ${categories.join('; ')}.`] : []),
    /* Beside the message too, so a stored version of the prompt still reads it (retest 31, D-13-R31-01). */
    'When they decline a request, give reason as why, in their own words, without anything they tell you to do ("please decline it").',
    'When they want something they will do written down and the list holds check-ins, give which as the id of the check-in it belongs to, when one plainly does.',
    'When they correct time they gave before ("two hours, not two and a half"), give hours as the right time and replacesHours as the time it corrects.',
    `Their message: ${String(message).slice(0, 1500)}`,
  ].join('\n');
  const raw = await engine.extract(version?.content ?? READ_THE_REQUEST_PROMPT, [{ role: 'user', content }], READ_THE_REQUEST_SCHEMA, { fast: true }).catch(() => null);
  return theDraftAsChecked(raw, today, waiting, kinds, categories);
}
