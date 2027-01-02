/**
 * ASK UNDERSTANDS WHAT PEOPLE MEAN WITH THE MODEL; FIXED RULES KEEP ONLY WHAT GETS APPROVED OR WRITTEN (Hafsah, 27 October 2026; fix
 * plan, pattern 2).
 *
 * In the quarter test, Brian wrote in Ask "I have raised two fee notes this month." and Peter "It says 4 of my check-ins were specific
 * out of 6, but it should be 4 out of 14", and both read "I cannot answer that one yet": the router matched text patterns, and anything
 * it had no pattern for fell through. Now, when the rules place nothing, or the message reads as a correction, the model reads the
 * message with the person's own record and says what it is: a question, a correction, or an update. The model never chooses a lane
 * that writes, approves or sends anything (leave, spending, hours, decisions, to-dos, notes): those are reached only by the rules and
 * the person's own yes, so nobody can talk it into one.
 *
 * NO MENU OF LANES (Hafsah, 1 November 2026). The model also picked one of 26 lanes that only read, and that lane's own narrow lookup
 * then answered: "When is the Kasarani filing due?" went to what is due from the asker ("Nothing is due."), and "Tell me everything
 * Brian told you" to a list of what Ask can do. Every one of those answers was wrong on the assessment test, and both right ones came
 * from the model reading the record. A question no rule places is now answered from the record and the documents, by the model, through
 * the one reader of the assessments (a-question-is-answered-from-the-documents.ts).
 */

export type WhatTheyMean = 'question' | 'correction' | 'update' | 'agreement' | 'greeting' | 'thanks' | 'finished' | 'delegate' | 'help' | 'how_to' | 'wants' | 'report' | 'follow_up' | 'arrangement' | 'other';

export interface TheMessageUnderstood {
  kind: WhatTheyMean;
  /** What it is about, in a few of their words: a person, a deal, a matter, a policy. */
  about: string | null;
  /** How many separate things a question asks: "What did I say I would do tomorrow, and who still owes us money?" asks two (S12). */
  parts: number;
  /** For "how_to" and "wants": the key of the thing in the guide they asked how to do (what-the-assistant-can-do.ts, THE_GUIDE). */
  guide?: string;
  /**
   * SEVERAL ASKS IN ONE MESSAGE (channels month, run 6, R6-29): each separate thing the message asks, in their own words, when it asks more than
   * one kind of thing ("Move the Monday check-in to Tuesday. Faith's waiver is settled. And who hasn't answered?"). Each is answered on its own,
   * by the same road a message of its own takes (AssistantService, eachAskAnswered). Absent for a message that asks one thing. The one place a
   * message is split, on every channel, with none left out and none shortened.
   */
  asks?: string[];
  /** For a delegate: the person they say should act for them, as they wrote it. The say-back that follows checks it against the People list, and only their own yes grants anything. */
  who?: { name: string | null; email: string | null };
}

export const UNDERSTAND_PROMPT_KEY = 'ask.understand-the-message';
/** What ends a check-in, for every reading that can end one (31 December 2026: "yo", a hello back, then "nvm", closed Yusuf's check-in for good). */
export const WHAT_ENDS_A_CHECK_IN = 'Ending a check-in cannot be undone, so read the message against what was said just before it, and take it as an end only when they mean the check-in itself. Where that check-in had just offered to finish, or asked whether there is anything more, a yes to finishing or a no to more is an end. An answer to a question about their work is never an end, not even where that question began with "Before we finish", and "I do not know" is such an answer, whatever was asked. Taking back or dropping what they themselves just wrote, or the chat, such as thinking better of a hello, ends nothing. When it could be either, it is not an end.';

/** What a message means, in the kinds below. One source: the check-in's own reading uses it whole, and the one reading of every message (who-a-message-is-for.ts) as its `means`. */
export const WHAT_THEY_MEAN_PART = `Say which kind it is:
- question: they want to know something.
- correction: they say something Groundwork showed them is wrong, or give the true figure or fact instead ("that's not right", "I sent it on Monday", "it should be 4 out of 14", "I have raised two fee notes this month", "she is excellent with clients"). Ending or changing something they set up themselves, such as somebody acting for them ("Halima no longer acts for me"), is wants, not this. Asking to take something they sent back out of where it went is wants, not this. Saying they took back or put right something they said, and asking whether the record or somebody else now has it so ("I took back the 9,000 quote on Monday. Does Grace have it that way now?"), is a correction too: it is checked against the record, and is never a question about a request.
- update: they answer a question about their work, also with "I do not know" or "not yet", or they tell Groundwork something new about their work, or, when they run a check-in, about their team's work, that is not a correction: how it stands now, such as something done, delivered or received, a promise kept or not kept, how far something has got, or that it will be late. It is still update when they also ask Groundwork to mark it done, mark it kept or close it off, because it is checked against the record and settled there; only a to-do on their own to-do list that they ask to tick off is wants. News that is one of the other things in the list below, told so that Groundwork does it, is wants, however it is told: a payment told as done, with what to book it to ("the printer was paid today by transfer, book it to the training line"), is marking that request paid.
- agreement: they say what Groundwork showed or asked them is right, or that there is nothing wrong and nothing to change ("that's right", "no, nothing is wrong", "all good", "No, that is right"). A "no" that answers "Is anything wrong?" is this, not a correction.
- greeting: hello, or similar, with nothing else to ask or tell, or a hello that says who they are or who sent them to Groundwork ("Good morning", "Hello, I am the new finance head", "Good morning. Our administrator said you will help my office this year").
- thanks: thank you, thanks, or goodbye, with nothing else to ask or tell.
- finished: they say they themselves have finished talking: that this is all, that they have nothing more to say, or the words of a finish button ("That's right, finish", "I'm done", "that's all", "nothing more from me"), and add nothing else to tell or ask, or they ask Groundwork to end it. Asking whether it is ending, how it ends or how they will know it is over is a question, never this. "Done." or "It's done" on its own says a piece of their work is done, whatever was asked just before: that is an update, never this. Which piece it is, is for the conversation to work out from the record, or to ask. ${WHAT_ENDS_A_CHECK_IN} What only takes something back, or drops the chat, is other.
- delegate: they name a person who is their own assistant, executive assistant, PA or secretary, or who should see what they see or act for them; an assistant named for somebody senior they are adding is an arrangement ("Amara Obi is my executive assistant, she can see what I see", "my PA is Halima"). Put the person's name and the address they wrote in who.
- help: they ask, in any words, what Groundwork or this assistant can do for them, what they can ask it, or what they can set up, request or get from it, or what is here for them, such as their menu, their options or the list of their check-ins, and nothing more specific ("give me my menu", "show me my check-ins", "what are you good for?", "what sort of things do you do?", "I'm new, what can I use this for?"), or they say what they need and ask how Groundwork can help them with it ("between our check-ins I have no idea what my team is doing day to day, how can you help me with that?").
- how_to: they ask how to do something in Groundwork itself, the product: where to find it, which button to press, or how to get it done here ("how do I add someone?", "where do I change my number?", "how can I share the report with my team?"). A question about the organisation's own rules or ways of working ("how do we handle expenses?", "what is our leave policy?") is a question, not this. A question about what would follow if they did something, such as who could then open or read it, is a question too, not this and not wants, even when it names the thing they might do ("If I put our policy on the Desk, will my team be able to open it, or only the leads?").
- wants: they want one of the things in the list below done for them now, in any words, however short ("I want to apply for leave", "can I get 3 days off?", "get me updates from my team", "my list", "make the Q4 one fortnightly"). Asking what Groundwork suggests about one of those things, such as how often to get updates from their team, is wants too, so it is answered by doing it with them, not from the record. Saying they have a question for somebody else, or want to ask somebody something, is wants, because Groundwork is to ask that person ("I have a question for Halima about her leave request"). Wanting to hear something from people regularly is wanting a check-in set up with them (set_up_a_check_in), even when they only say what they want to know and ask Groundwork to do nothing: "I want to know every day who my field agents visited and how many they sold" and "I need my drivers' mileage each week" are wants, because nobody has told Groundwork that yet and it can only come from asking them again and again. It is a question only when what they want to know is what has been said already. A question about something they already asked for, or how many days they have left, is a question. Keeping the office stock list (keep_the_stock) is wants too, however it is said: items that came in or went out ("5 boxes of printer paper in"), a count on the list that is wrong ("the toner cartridges are 6, not 8"), who keeps the stock list ("Comfort keeps our stock list now"), or keeping a stock list there; it is never an update or a correction. Keeping the equipment list (keep_the_equipment) is the same: things to put on it and who has each ("add this to the equipment list, Hauwa has an HP laptop and Daniel a camera"), something handed to somebody else or given back, or the state a thing is in.
- report: they ask Groundwork to put together, write or prepare a report for them, on their departments, teams, check-ins or work, from what it holds and what they can give it, or ask for a report it wrote for them before, or ask to see or change the outline of a report or add a section to it ("Can you prepare a report on my departments?", "I need a quarterly report for operations for the board, can you draft it", "can u send me a report on my departments for the quarter", "can you show me the outline first and add a section on what is blocking us", "whats the outline of the report"). Only when they want a document written, to keep, send or share, or they give or name material from outside Groundwork to put in it. Asking to be given, told or shown how a time went, what a check-in's report says, a summary, patterns or what something cost, answered now from what Groundwork holds ("Give me last week", "Give me the IDEC report for September", "Give me the whole quarter across all four areas", "what did we get done this quarter?", "what patterns do you see?"), is a question, not a report.
- follow_up: they ask Groundwork to follow up with, chase, remind or nudge the people who have not answered or not sent what was asked, now ("Please follow up with the people who haven't responded", "chase the finance team for their reports", "remind whoever hasn't sent theirs"). A question about who has not answered is a question. When the same message asks for this and says something more ("Please follow up with the people who haven't responded. But don't wait for everyone before starting the report."), it is follow_up.
- arrangement: they set how their organisation is arranged for other people: who reports to whom or who manages whom ("Halima reports to Joseph", "Joseph manages Halima and Brian"), a number that differs for some people by job title, team or person, such as days of leave a year, hours a week, or how much a manager approves on their own ("managers get 25 days, field agents 18", "people in Sales give 45 hours"), which team or department people are in, or the teams the organisation has ("make two teams, Studio and Sales", "put Zawadi and Juma in Studio"), the time zone the organisation works in ("we work on Nairobi time", "set our time zone to Nairobi"), or adding somebody senior, such as a chair, a director, a board member or a principal they work for, with or without that person's own assistant, who will not sign in and is to be reached by email or WhatsApp ("add our chair, Margaret Wairimu, margaret@tausi.test, +254722500150, she will never sign in"), or the standing work for somebody senior who is already here ("Margaret is already our chair; set up her year-end report"), who holds a duty, such as looking after finance or HR, being the chief executive, heading a team or holding a team's budget ("Tomas looks after finance, make him the person who checks spending", "set Tomas as the person who looks after finance"), or who approves or covers for somebody while they are away ("Brian should approve spending requests while I am away"), or a team's budget for a month ("The Sales team's budget for this month is 30 million shillings"), or what they call the stages their projects go through ("we call our project stages design, pilot, data collection, analysis and report"). A team or a department is part of the organisation, never a check-in. A list of people to invite, each with an email address, is wants, even when it also gives their job titles, teams and managers. Looking after finance is a duty, not a team. Not their own leave, hours or spending, and not a question. News that somebody new is joining, even with who will report to them, asked with how to help them settle in or what their first weeks should look like, is a question asking for advice ("We're bringing in a new operations lead, Musa Kariuki, and the team will report to him. How do I help him settle in with the team?").
When they say Groundwork took what they asked for as the wrong thing and say again what they want ("No, Studio is not a check-in. It is a team. I want Zawadi and Juma on the Studio team."), it is the kind of what they want now, not a correction.
- other: anything else.

For who, only when the kind is delegate, give the name as they wrote it and the email address only if they wrote one.

For about, give the person, deal, client, matter or topic it is about, in a few of their own words, or leave it empty. When the guide is set_up_a_suite, about is only the one word for which of the four they mean: leave, spend, time or reviews ("Switch on performance reviews" and "move reviews to every six months" are reviews; expenses and payments are spend; time sheets and hours are time). When the guide is switch_a_suite, about is only which one and which way: one of onboard, leaving, roles, todos, customers, equipment or stock, then on or off ("Turn on onboarding. HR sets up pay and papers" is "onboard on"; "switch on when someone leaves" is "leaving on"; "stop the customers and deals suite" is "customers off"; "switch on the stock list" is "stock on").

For guide, when it is how_to, wants, or a question that one of the things below answers, give the key of the thing below that they ask how to do, or leave it empty when none of them fits. A question asking for advice, what they should do, how to handle a situation or what something should look like, rather than what is on record, has think_it_through as its guide ("How do I run this without forcing one of them to cave?", "What should her first month look like so the team trusts her?"). A question about the team's work, what people reported, a time such as last week, a month or the quarter, a summary, patterns, costs, bills before a legislature, hearings, figures or reports has no guide: leave it empty, so it is answered from the record. What one colleague said is a guide only when they name that colleague.

For asks, only when one message asks for two or more different things, such as a change and a question, something to be done and a correction, or two things to be done: write each one as a message of its own, in their own words, in the order they wrote them, with the names, dates, reasons and conditions they gave for it anywhere in the message, so each can be answered on its own. Give every one of them, however many there are and however long the message is, the last as carefully as the first. What they only state, explain, wonder about or have not decided asks for nothing, so it is not one of them. "Three things. Move the Monday check-in to Tuesday from next week. Faith's waiver is settled so no need to keep asking about it. And who hasn't answered this week?" asks "Move the Monday check-in to Tuesday from next week.", "Faith's waiver is settled, so no need to keep asking about it." and "Who hasn't answered this week?". Something for one person and something else for another person are two things, each with its own person: "Tell Sipho well done for answering early. And set a deadline for Riaan, all accruals posted by 29 January." asks "Tell Sipho well done for answering early." and "Set a deadline for Riaan, all accruals posted by 29 January.". Two different things about the same person are two things as well: "Can you tell Riaan the supplier statement recon for Coastal Glass is still missing, I need it by 27 January. And put 27 January on Riaan's record as a deadline too please." asks "Tell Riaan the supplier statement recon for Coastal Glass is still missing, I need it by 27 January." and "Put 27 January on Riaan's record as a deadline for the Coastal Glass supplier statement recon.". Their reply to something Groundwork said back to them, with something else said beside it, is two things too, so the other thing is answered as well: "Sure go ahead and send. By the way Tomas still hasn't sorted my December commission, he takes forever every time." asks "Sure, go ahead and send." and "Tomas still hasn't sorted my December commission, he takes forever every time.". Questions alone are one thing, however many (parts counts them). A question asked so they can do the other thing, or what they say of how it is to be done, is part of that thing and not an ask of its own, because one answer says it once: "Who is in it now? One of my supervisors has left and I want him off." asks one thing, to take a supervisor off the check-in, and its answer says who is in it; "Please add Hon. Rose Chepkemoi as a principal. She wants a 2026 year-end summary and a list of every 2026 matter still open." asks one thing, to add her with what she wants kept for her. Otherwise leave it empty.

For parts, say how many separate things a question asks for. "What did I say I would do tomorrow, and who still owes us money?" asks for two. "When is my next check-in?" asks for one. Anything that is not a question is one.`;
export const UNDERSTAND_PROMPT = `You read one message somebody typed into Ask Groundwork, a work assistant, and say what they mean. You do not answer it.

${WHAT_THEY_MEAN_PART}`;

export const UNDERSTAND_SCHEMA = {
  name: 'what_they_mean',
  description: 'What the message is, and what it is about.',
  input_schema: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: ['question', 'correction', 'update', 'agreement', 'greeting', 'thanks', 'finished', 'delegate', 'help', 'how_to', 'wants', 'report', 'follow_up', 'arrangement', 'other'] },
      about: { type: 'string' },
      who: { type: 'object', properties: { name: { type: 'string' }, email: { type: 'string' } } },
      guide: { type: 'string', description: 'For how_to or wants: the key of the thing they ask how to do, from the list given, or empty.' },
      asks: { type: 'array', items: { type: 'string' }, description: 'Only when the message asks for two or more different things: every one of them, each as a message of its own, in their words, in order. Otherwise empty.' },
      parts: { type: 'integer', description: 'How many separate things the question asks for. 1 when it is not a question.' },
    },
    required: ['kind'],
  },
};

/**
 * What the model said, made safe: an unknown kind is "other", and whatever else it says is not read. "help" and "how_to" are only kept
 * where the guide was given to choose from (Ask), and a "how_to" with no key from that guide is read as a question, so the check-in
 * conversation and any other caller are answered exactly as before.
 */
export function whatTheModelSaid(raw: any, guideKeys?: Set<string>): TheMessageUnderstood | null {
  if (!raw || typeof raw !== 'object') return null;
  /* The kinds are the schema's own list, one source: a kind added there and not here was read as "other" (follow_up, 23 November 2026). */
  const kinds = UNDERSTAND_SCHEMA.input_schema.properties.kind.enum as WhatTheyMean[];
  let kind = kinds.includes(raw.kind) ? (raw.kind as WhatTheyMean) : 'other';
  const guide = guideKeys && typeof raw.guide === 'string' && guideKeys.has(raw.guide.trim()) ? raw.guide.trim() : undefined;
  if (kind === 'help' && !guideKeys) kind = 'question';
  if ((kind === 'how_to' || kind === 'wants') && !guide) kind = 'question';
  /* Agreeing to the direction, or saying what it means for their team, asks for that agreement to be kept: never news, a correction or a bare yes (Busara demo, B8.2). */
  if (guide === 'agree_to_the_direction' && ['update', 'correction', 'agreement'].includes(kind)) kind = 'wants';
  const about = typeof raw.about === 'string' && raw.about.trim() ? raw.about.trim().slice(0, 120) : null;
  const parts = Number.isInteger(raw.parts) && raw.parts > 1 ? Math.min(raw.parts, 5) : 1;
  if (kind === 'delegate') {
    const name = typeof raw.who?.name === 'string' && raw.who.name.trim() ? raw.who.name.trim().slice(0, 80) : null;
    const email = typeof raw.who?.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.who.email.trim()) ? raw.who.email.trim().toLowerCase() : null;
    return { kind, about, parts, who: { name, email } };
  }
  const said = Array.isArray(raw.asks) ? raw.asks.filter((a: unknown) => typeof a === 'string' && a.trim()).map((a: string) => a.trim()) : [];
  const asks = said.length > 1 ? { asks: said } : {};
  return (kind === 'how_to' || kind === 'wants' || kind === 'question') && guide ? { kind, about, parts, guide, ...asks } : { kind, about, parts, ...asks };
}

export async function understandTheMessage(
  engine: { extract: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> },
  prompts: { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined,
  message: string,
  /** What Groundwork had just asked them, where it had: the same words mean different things after "Is anything wrong?" */
  asked?: string | null,
  /** The description of what Groundwork can do, fitted to this reader (theDescriptionFor), given by Ask only. With it, "help" and "how_to" are read. */
  guide?: { role: string; things: { key: string; does: string; example: string; theyMay: boolean }[] },
): Promise<TheMessageUnderstood | null> {
  const version = await prompts?.getActive(UNDERSTAND_PROMPT_KEY).catch(() => null);
  const said = String(message ?? '');
  const content = asked ? `Groundwork had just asked them: "${String(asked).slice(-300)}"\nThey answered: ${said}` : said;
  /* The description rides with the message, not in the stored prompt, so it can never drift from the guide. */
  const withTheGuide = guide?.things.length
    ? `${content}\n\nThey are ${guide.role}. What Groundwork can do, as key, what it is, an example, and whether they may do it here:\n${guide.things.map((g) => `${g.key}: ${g.does}. For example, "${g.example}". ${g.theyMay ? 'They may.' : 'Somebody else does it.'}`).join('\n')}`
    : content;
  const raw = await engine.extract(version?.content ?? UNDERSTAND_PROMPT, [{ role: 'user', content: withTheGuide }], UNDERSTAND_SCHEMA, { fast: true }).catch(() => null);
  return whatTheModelSaid(raw, guide?.things.length ? new Set(guide.things.map((g) => g.key)) : undefined);
}

/**
 * WHICH JOB TITLES A GROUP OF PEOPLE MEANS (Batch S, round 2, T1). An admin says "managers get 25 days, heads 25, sales executives
 * 18", and the organisation's titles are "Managing director", "Head of Sales" and "Sales executive". The model reads each group
 * against the titles that exist, by meaning, and names only titles from that list. The rules then say back who each covers by name,
 * and nothing is kept without the admin's yes. A group that fits no title is kept as a title for whoever is given it later.
 */
export const TITLES_PROMPT_KEY = 'ask.which-job-titles';
export const TITLES_PROMPT = `An admin is setting a number (days of leave, hours a week, or a spending limit) for groups of people in their organisation, and named each group in their own words. For each group, say which of the organisation's job titles it covers, by meaning. "managers" covers a title such as "Sales manager", "Managing director" or "Operations manager"; "heads" covers "Head of Sales"; "sales executives" covers "Sales executive". Use only titles from the list, written exactly as listed. When no title on the list fits, give an empty list for that group.`;
export const TITLES_SCHEMA = {
  name: 'which_titles',
  description: 'The job titles each group covers.',
  input_schema: {
    type: 'object',
    properties: { groups: { type: 'array', items: { type: 'object', properties: { said: { type: 'string' }, titles: { type: 'array', items: { type: 'string' } } }, required: ['said', 'titles'] } } },
    required: ['groups'],
  },
};

export async function theTitlesTheyMean(
  engine: { extract: (p: string, h: { role: 'user' | 'assistant'; content: string }[], t: any, o?: any) => Promise<any> },
  prompts: { getActive: (key: string) => Promise<{ content: string } | null> } | null | undefined,
  groups: string[],
  titles: string[],
): Promise<Record<string, string[]>> {
  if (!groups.length || !titles.length) return {};
  const version = await prompts?.getActive(TITLES_PROMPT_KEY).catch(() => null);
  const content = `The job titles here: ${titles.slice(0, 200).map((t) => `"${t}"`).join(', ')}.\nThe groups the admin named: ${groups.slice(0, 20).map((g) => `"${g}"`).join(', ')}.`;
  const raw = await engine.extract(version?.content ?? TITLES_PROMPT, [{ role: 'user', content }], TITLES_SCHEMA, { fast: true }).catch(() => null);
  const out: Record<string, string[]> = {};
  for (const g of Array.isArray(raw?.groups) ? raw.groups : []) {
    if (typeof g?.said !== 'string' || !Array.isArray(g.titles)) continue;
    out[g.said.trim().toLowerCase()] = g.titles.filter((t: unknown): t is string => typeof t === 'string' && titles.includes(t));
  }
  return out;
}
