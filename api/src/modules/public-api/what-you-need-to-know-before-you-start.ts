import { GroundScenario, GroundMoment, ObjectiveKind, Cadence } from '@prisma/client';

/**
 * The contract, readable before you fail it.
 *
 * Connecting a system to this API takes six calls, and four of them fail on the
 * first attempt — not because anything is broken, but because each one knows
 * something the caller does not and only says it once the caller has guessed
 * wrong. Walking the whole path as a customer for the first time, that is what
 * it cost:
 *
 *   SCIM stored no email and the failure surfaced three calls later.
 *   `moment` must be one of three values, discovered by sending a fourth.
 *   Opening a check-in needs the person to have SIGNED IN, which nothing says
 *     until it refuses.
 *   The objectives endpoint wants `text`, and `described` is the word every
 *     other part of the product uses.
 *   `kind` is required, and its error is the only place the seven live.
 *
 * Every one of those errors is well written. The problem is that reading them
 * requires already having made the mistake, and an integrator who has made four
 * mistakes in six calls concludes the API is difficult rather than that they are
 * three steps from finished.
 *
 * So this is one call that answers all of it in advance. Generated from the same
 * enums the validators use, so it cannot drift into describing an API we do not
 * have.
 */

export interface IntegrationStep {
  n: number;
  call: string;
  why: string;
  /** The thing that is not obvious and that costs an afternoon. */
  watchOutFor?: string;
  /** The fields the call reads, each said once. */
  fields?: Record<string, string>;
}

export const THE_SEQUENCE: IntegrationStep[] = [
  {
    n: 1,
    call: 'POST /scim/v2/Users',
    why: 'Tell us who your people are. Everything after this refers to them.',
    watchOutFor:
      'Send the address in emails[]. A userName that is an email works too, but a bare login handle leaves the person with no address and nothing fails until step 4.',
  },
  {
    n: 2,
    call: 'POST /api/v1/auth/member-signin  { email }',
    why: 'A check-in is opened as somebody, and that needs a person who has signed in, not only a directory entry. Send each person\'s email address here, with no key, and Groundwork emails them a sign-in link. They are signed in once they open it.',
    watchOutFor:
      'This is a human step in the middle of an automated sequence: step 4 refuses until the person has opened their link. Somebody from another organisation who asked to join waits for an admin here to let them in, and step 4 says so.',
  },
  {
    n: 3,
    call: 'POST /subjects',
    why: 'The things your people work on, so evidence and conversation can point at the same thing twice.',
  },
  {
    n: 4,
    call: 'POST /grounds',
    why: 'Open a check-in. Same engine and same report as one opened in the product.',
    watchOutFor:
      'scenario, moment and cadence are closed sets - see `vocabulary` below. Somebody has to be named as opening it: a key belongs to your organisation, but a check-in has a real person as its initiator.',
    fields: {
      actingPersonExternalId: 'Required. Your id for the person opening the check-in. They lead it unless you send leadPersonExternalId.',
      leadPersonExternalId: 'Your id for the person who leads it, when that is not the person opening it.',
      label: 'Required. The name people see.',
      scenario: 'Required. One of vocabulary.scenario.',
      moment: 'Required. One of vocabulary.moment.',
      participants: 'The people asked, as [{ personExternalId, roleAsDescribed }], by your ids. Each gets an invitation link back.',
      cadence: 'How often people are asked. One of vocabulary.cadence.',
      timelineDays: 'Any number of days, 21 for three weeks. Or send runsUntilEnded: true for a check-in that runs until its lead ends it.',
      startsAt: 'ISO date. The first session waits until that day.',
      endsAt: 'ISO date. No session is scheduled after it.',
      brief: 'What everybody works from.',
    },
  },
  {
    n: 5,
    call: 'POST /grounds/:groundId/objectives',
    why: 'Put the objectives on the check-in. This is where evidence attaches.',
    watchOutFor:
      'The field is `text`, not `described`. `kind` is required and the seven values are not interchangeable.',
    fields: {
      objectives: 'Required. A list. One bad item refuses the whole batch, and nothing from it is written.',
      'objectives[].externalId': 'Required. Your id for it.',
      'objectives[].personExternalId': 'Required. Your id for the person it belongs to.',
      'objectives[].kind': 'Required. One of vocabulary.objectiveKind.',
      'objectives[].text': 'Required. What it is, in words.',
      'objectives[].owedToPersonExternalId': 'Required for a COMMITMENT. Your id for the person waiting on it.',
      'objectives[].dueSaid': 'When it is due, as somebody would say it, for example 29 January or next Friday.',
    },
  },
  {
    n: 6,
    call: 'PUT /evidence',
    why: 'Push your current numbers against those objectives.',
    watchOutFor:
      'Evidence attaches to an objective ON A CHECK-IN, not to a subject. Push it against a subject id and you get a 200 with `"matched": false` on every row and nothing written. The response carries `matched`, `unmatched` and a `says` line for exactly this: check `matched`, not the status code.',
  },
];

/**
 * THE CALLS AFTER THE SIX (D-102). Agreeing an objective, the findings, the sense-check and reading the report were in the reference and
 * nowhere in this guide, so a developer met each of them first as a refusal.
 */
export const AND_AFTER_THAT: IntegrationStep[] = [
  {
    n: 7,
    call: 'POST /objective-drafts',
    why: 'Start agreeing an objective with other people. It is not an objective until it is seeded.',
    fields: {
      initiatorExternalId: 'Required. Your id for the person starting it.',
      workingTitle: 'Required. What it is called for now.',
      parentSubjectExternalId: 'The subject it sits under, when there is one.',
    },
  },
  {
    n: 8,
    call: 'POST /objective-drafts/:id/answers',
    why: 'Answer what the draft asks for next, in order: the measure, the target, why that number matters, and how it will move. GET /objective-drafts/:id says what it is asking for in askNext.',
    fields: {
      personExternalId: 'Required. Your id for the person answering.',
      piece: 'Required. One of measure, target, justification, approach.',
      body: 'Required. The answer, in their words.',
    },
  },
  {
    n: 9,
    call: 'POST /objective-drafts/:id/contributions',
    why: 'Somebody else says what they think the measure, target, title or date should be. Where two people give different answers, the draft holds the disagreement and cannot be seeded until they settle it.',
    watchOutFor: 'Invite them first with POST /objective-drafts/:id/participants { byExternalId, personExternalId }. A disagreement is settled with POST /objective-drafts/:id/contentions/:contentionId/resolve { resolution }, which says what was agreed.',
    fields: {
      personExternalId: 'Required. Your id for the person.',
      field: 'Required. One of measure, target, title, dueDate.',
      body: 'Required. What they think it should be.',
    },
  },
  {
    n: 10,
    call: 'POST /objective-drafts/:id/seed',
    why: 'Make the agreed draft into an objective. It is refused while anybody still disagrees, and while nobody has said why the number matters or how it moves.',
    watchOutFor: 'GET /objective-drafts/:id says ready, and when it is not ready, because says why.',
    fields: {
      externalId: 'Required. Your id for the objective it becomes.',
      sourceSystem: 'Required. The name of your system.',
    },
  },
  {
    n: 11,
    call: 'POST /findings/run',
    why: 'Look at the record again now. A finding this run no longer sees is retired, so what GET /findings returns afterwards is the current set.',
  },
  {
    n: 12,
    call: 'GET /findings',
    why: 'What the record shows that somebody should look at, with the evidence for each. GET /findings/structured groups them by what they need from a person.',
  },
  {
    n: 13,
    call: 'GET /grounds/:groundId/sense-check',
    why: 'Questions to ask about the objectives on a check-in before anyone spends a quarter on them. For example, a target with no number, a commitment nobody is waiting on, or a standard nobody has shown the person it is about.',
  },
  {
    n: 14,
    call: 'GET /grounds/:groundId/report',
    why: 'The report for a finished round, read as one person who may read it.',
    watchOutFor: 'The report is written once everybody has answered. Until then this says how many have not finished.',
    fields: {
      as: 'Required, in the query. Your id for the person reading it. They read what they would read in Groundwork, and nothing more.',
    },
  },
];

/** The closed sets, straight from the enums the validators use. */
/**
 * THE PANEL, WHICH IS THE OTHER HALF OF THE API AND WAS NOT WRITTEN DOWN HERE.
 *
 * Everything above is a machine talking to us. The panel is a person: one script tag on the
 * customer's page, signed in by their own login, and from it the person runs their check-in, reads
 * their report, states what success looks like, and keeps their commitments. These are the routes
 * it uses, every one of them acting as the signed-in person and never as anybody else.
 */
export const THE_PANEL = {
  whoCalls: 'Every route here is called as one signed-in person, with the panel session POST /embed/session returns, never with a key. A key token is refused on them.',
  embed: '<script src="{api}/embed.js" data-token="{identity token}"></script>; data-mode="anchor" data-anchor="#el" pins it inside your own element',
  session: 'POST /embed/session (the loader does this); GET /embed/opening returns the first line, what is due, and what the person can do next',
  routes: [
    'GET /check-ins/mine',
    'GET /grounds/awaiting-me',
    'POST /grounds/:id/confirm-lead',
    'POST /check-ins  { label, scenario, moment, timelineDays (or runsUntilEnded: true, for a check-in that runs until its lead ends it), cadence, startsAt, brief, participants[] }',
    'POST /check-ins/:id/open',
    'POST /check-ins/:id/messages  { message }',
    'POST /check-ins/:id/complete',
    'GET /check-ins/:id/report',
    'GET /check-ins/:id/transcript',
    'POST /check-ins/:id/success-looks-like  { text }',
    'POST /grounds/:groundId/documents  (multipart file, uploaderNote, visibility OPEN|OWN)',
    'PATCH /grounds/:groundId/documents/:docId/visibility  { visibility }',
    'GET /commitments/mine',
    'POST /commitments  { text, dueSaid, dueAt, subjectExternalId }',
    'POST /commitments/:id/done',
    'GET /todos/mine',
    'POST /todos  { text, dueSaid, dueAt }',
    'POST /todos/:id/done',
    'GET /reports/my-people',
    'POST /chat  { message }',
  ],
  whatsapp: 'PUT /integrations/whatsapp from Connect with your Meta number id, token and app secret; point Meta\'s webhook at /api/v1/webhooks/whatsapp/{organizationId} with the verify token shown; send phoneNumbers[] on SCIM users or phone on POST /people. A person then does their check-in by replying on WhatsApp, and asks the assistant the same way.',
  says: "The panel runs the check-in in place. A check-in that becomes open fires checkin.opened to your webhooks, with the person's own id, so you can tell them in your channel.",
} as const;

export const VOCABULARY = {
  /* The anchor's own situation is not one the developer API offers: it starts from its link, and the API keeps working exactly as it did. */
  scenario: Object.values(GroundScenario).filter((s) => s !== GroundScenario.HELP_TEAM_UNDERSTAND),
  moment: Object.values(GroundMoment),
  objectiveKind: Object.values(ObjectiveKind),
  cadence: Object.values(Cadence),
} as const;

/**
 * Where two names for one idea will trip somebody up.
 *
 * Kept as data rather than prose because these are the ones that cost real
 * time, and a list somebody can read is worth more than a paragraph they skim.
 */
export const WORDS_THAT_DIFFER = [
  {
    endpoint: 'POST /grounds/:groundId/objectives',
    field: 'text',
    notCalled: 'described',
    note: 'Everything else in the product speaks of an objective being described. Here it is `text`.',
  },
  {
    endpoint: 'POST /scim/v2/Users',
    field: 'emails[].value',
    notCalled: 'email',
    note: 'SCIM shape. A userName that is an address is accepted as a fallback.',
  },
];

/**
 * WHAT A FAILURE LOOKS LIKE, so a parser learns it once. Every route under /api/org/v1 returns a
 * raw body on success and this shape on failure; `message` is always one sentence, and `details`
 * carries the pipe's sentences when a body did not validate (fix plan F14).
 */
export const THE_ERROR_SHAPE = {
  shape: '{ error: { code, message, details } }',
  code: 'A stable word: bad_request, unauthorized, forbidden, not_found, conflict, gone, too_many_requests, server_error - or a route\'s own.',
  message: 'One sentence, always a string, written to be read.',
  details: 'The individual validation sentences when a body did not validate; otherwise null.',
  retries: 'Send Idempotency-Key on any POST. A retry with the same key and body is answered with the first call\'s response; the same key with a different body is refused.',
};
