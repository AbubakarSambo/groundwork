/**
 * THE ONE LIST OF PAGES THE SPACING MEASURE WALKS (docs/spacing-audit-15-nov.md, section 5).
 *
 * `path` is a route pattern from client/src/App.tsx, written exactly as it is there, so the guard
 * client/src/every-page-is-measured-for-spacing.spec.ts can check that no page is left out. `url` is
 * the address opened, with the local fixture's ids filled in. `reader` is who looks at it.
 *
 * Pages that are not met by customers (back office, platform admin, prompt tools, developer
 * previews, redirects and the not-found page) are not here; the guard lists them with the reason.
 */
const CHECK_IN = '9028f0ad-293b-4592-9a4e-25b680dd91cd'; // "Sales team, Q3" on the local database

export type SpacingRoute = { path: string; url: string; reader: 'lead' | 'participant' | 'signed-out'; label: string };

export const SPACING_ROUTES: SpacingRoute[] = [
  { path: '/auth', url: '/auth', reader: 'signed-out', label: 'Sign in' },
  { path: '/auth/sent', url: '/auth/sent', reader: 'signed-out', label: 'Link sent' },
  { path: '/verify-email', url: '/verify-email', reader: 'signed-out', label: 'Verify' },
  { path: '/google-failed', url: '/google-failed', reader: 'signed-out', label: 'Google failed' },
  { path: '/set-password', url: '/set-password', reader: 'signed-out', label: 'Set a password' },
  { path: '/reset-password', url: '/reset-password', reader: 'signed-out', label: 'Reset a password' },
  { path: '/start', url: '/start', reader: 'signed-out', label: 'Start' },
  { path: '/invite', url: '/invite', reader: 'signed-out', label: 'Invitation' },
  { path: '/join', url: '/join', reader: 'signed-out', label: 'Join' },
  { path: '/answer', url: '/answer', reader: 'signed-out', label: 'Answer' },
  { path: '/join/confirm', url: '/join/confirm', reader: 'signed-out', label: 'Join, confirm' },
  { path: '/join/waiting', url: '/join/waiting', reader: 'participant', label: 'Waiting for an admin' },
  { path: '/org-new', url: '/org-new', reader: 'lead', label: 'New organisation' },
  { path: '/orgs', url: '/orgs', reader: 'lead', label: 'Choose an organisation' },
  { path: '/welcome', url: '/welcome', reader: 'lead', label: 'Welcome' },
  { path: '/j/:code', url: '/j/abc', reader: 'signed-out', label: 'Join by link' },
  { path: '/grounds', url: '/grounds', reader: 'lead', label: 'Check-ins' },
  { path: '/today', url: '/today', reader: 'lead', label: 'Today' },
  { path: '/you', url: '/you', reader: 'lead', label: 'You' },
  { path: '/company', url: '/company', reader: 'lead', label: 'Company' },
  { path: '/company/context', url: '/company/context', reader: 'lead', label: 'Company context' },
  { path: '/settings/suites', url: '/settings/suites', reader: 'lead', label: 'Suites' },
  { path: '/templates', url: '/templates', reader: 'lead', label: 'Templates' },
  { path: '/direction', url: '/direction', reader: 'lead', label: 'Direction' },
  { path: '/policies', url: '/policies', reader: 'lead', label: 'Policies' },
  { path: '/policies/setup', url: '/policies/setup', reader: 'lead', label: 'Set up from your documents' },
  { path: '/suite/onboard', url: '/suite/onboard', reader: 'lead', label: 'Onboarding' },
  { path: '/suite/mine', url: '/suite/mine', reader: 'participant', label: 'Your requests' },
  { path: '/suite/leave/new', url: '/suite/leave/new', reader: 'participant', label: 'New leave request' },
  { path: '/suite/spend/new', url: '/suite/spend/new', reader: 'participant', label: 'New spend request' },
  { path: '/suite/leave', url: '/suite/leave', reader: 'lead', label: 'Leave' },
  { path: '/suite/queue', url: '/suite/queue', reader: 'lead', label: 'Queue' },
  { path: '/suite/time', url: '/suite/time', reader: 'lead', label: 'Time sheets' },
  { path: '/suite/reviews', url: '/suite/reviews', reader: 'lead', label: 'Reviews' },
  { path: '/suite/reviews/:id', url: '/suite/reviews/r1', reader: 'lead', label: 'One review' },
  { path: '/suite/leaving', url: '/suite/leaving', reader: 'lead', label: 'Leaving' },
  { path: '/suite/roles', url: '/suite/roles', reader: 'lead', label: 'Role map' },
  { path: '/suite/spend', url: '/suite/spend', reader: 'lead', label: 'Spending' },
  { path: '/suite/spend/finance', url: '/suite/spend/finance', reader: 'lead', label: 'Finance' },
  { path: '/suite/todos', url: '/suite/todos', reader: 'lead', label: 'To-dos' },
  { path: '/suite/customers', url: '/suite/customers', reader: 'lead', label: 'Customers' },
  { path: '/suite/equipment', url: '/suite/equipment', reader: 'lead', label: 'Equipment' },
  { path: '/suite/stock', url: '/suite/stock', reader: 'lead', label: 'Stock list' },
  { path: '/chat', url: '/chat', reader: 'lead', label: 'Ask' },
  { path: '/grounds/:id', url: `/grounds/${CHECK_IN}`, reader: 'lead', label: 'Check-in, lead' },
  { path: '/grounds/:id/p', url: `/grounds/${CHECK_IN}/p`, reader: 'participant', label: 'Check-in, participant' },
  { path: '/grounds/:id/report', url: `/grounds/${CHECK_IN}/report`, reader: 'lead', label: 'Report' },
  { path: '/grounds/:id/report/week', url: `/grounds/${CHECK_IN}/report/week`, reader: 'lead', label: 'Weekly report' },
  { path: '/boards', url: '/boards', reader: 'lead', label: 'Boards' },
  { path: '/grounds/:id/board', url: `/grounds/${CHECK_IN}/board`, reader: 'lead', label: 'Board' },
  { path: '/grounds/:id/person/:participantId', url: `/grounds/${CHECK_IN}/person/p1`, reader: 'lead', label: 'One person' },
  { path: '/grounds/:id/still-here/:participantId', url: `/grounds/${CHECK_IN}/still-here/p1`, reader: 'lead', label: 'Should I keep asking them' },
  { path: '/grounds/:id/trace', url: `/grounds/${CHECK_IN}/trace`, reader: 'lead', label: 'Where it started' },
  { path: '/grounds/:id/end', url: `/grounds/${CHECK_IN}/end`, reader: 'lead', label: 'End a check-in' },
  { path: '/grounds/:id/session/:sessionNumber', url: `/grounds/${CHECK_IN}/session/1`, reader: 'lead', label: 'A session report' },
  { path: '/checkin/:checkInId', url: `/checkin/${CHECK_IN}`, reader: 'participant', label: 'Conversation' },
  { path: '/checkin/:checkInId/report', url: `/checkin/${CHECK_IN}/report`, reader: 'participant', label: 'Report from the conversation' },
  { path: '/billing', url: '/billing', reader: 'lead', label: 'Billing' },
  { path: '/pricing', url: '/pricing', reader: 'signed-out', label: 'Pricing' },
  { path: '/talk-to-us', url: '/talk-to-us', reader: 'signed-out', label: 'Talk to us' },
  { path: '/billing/checkout', url: '/billing/checkout', reader: 'lead', label: 'Payment' },
  { path: '/billing/callback', url: '/billing/callback', reader: 'lead', label: 'Payment result' },
  { path: '/settings', url: '/settings', reader: 'lead', label: 'Settings' },
  { path: '/more', url: '/more', reader: 'lead', label: 'More' },
  { path: '/org/members', url: '/org/members', reader: 'lead', label: 'People' },
  { path: '/org/members/:id', url: '/org/members/m1', reader: 'lead', label: 'One person in People' },
  { path: '/org/guide', url: '/org/guide', reader: 'lead', label: "Leads' guide" },
  { path: '/settings/connections', url: '/settings/connections', reader: 'lead', label: 'Connect your systems' },
  { path: '/settings/whatsapp', url: '/settings/whatsapp', reader: 'lead', label: 'WhatsApp' },
  { path: '/settings/tools', url: '/settings/tools', reader: 'lead', label: 'Tools' },
  { path: '/unsubscribe/:token', url: '/unsubscribe/abc', reader: 'signed-out', label: 'Unsubscribe' },
  { path: '/stop-reminders/:token', url: '/stop-reminders/abc', reader: 'signed-out', label: 'Stop reminders' },
];

/* The check-in's own tabs, each opened as it would be met. */
export const SPACING_TABS: { label: string; url: string; reader: 'lead' | 'participant' }[] = [
  { label: 'Lead, Check-in tab', url: `/grounds/${CHECK_IN}`, reader: 'lead' },
  { label: 'Lead, References and resources', url: `/grounds/${CHECK_IN}?tab=docs`, reader: 'lead' },
  { label: 'Lead, My work', url: `/grounds/${CHECK_IN}?tab=record`, reader: 'lead' },
  { label: 'Lead, People and setup', url: `/grounds/${CHECK_IN}?tab=settings`, reader: 'lead' },
  { label: 'Participant, Check-in tab', url: `/grounds/${CHECK_IN}/p`, reader: 'participant' },
  { label: 'Participant, References and resources', url: `/grounds/${CHECK_IN}/p?tab=docs`, reader: 'participant' },
  { label: 'Participant, My work', url: `/grounds/${CHECK_IN}/p?tab=record`, reader: 'participant' },
  { label: 'Participant, People and setup', url: `/grounds/${CHECK_IN}/p?tab=settings`, reader: 'participant' },
];
