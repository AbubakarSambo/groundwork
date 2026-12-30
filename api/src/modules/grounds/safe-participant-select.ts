// Fields safe to expose on a participant to anyone who can view the ground.
// Trust-critical: NEVER serialize inviteToken (magic link → account takeover),
// soloArtifact (the AI summary of this party's PRIVATE record), specificityHistory
// (a behavioural signal about them). Those belong to the
// participant alone - record ownership is the mechanism, enforced here, not by
// policy. (GW-01.)
export const SAFE_PARTICIPANT_SELECT = {
  id: true,
  email: true,
  partyType: true,
  userId: true,
  roleAsDescribed: true,
  /* The name somebody gave at the end of an open link, and whether they asked for the report. The lead's
     roster reads both; the send-to-everyone button says who it will reach. */
  nameGiven: true, organisationGiven: true,
  wantsTheReport: true,
  invitedAt: true,
  notifiedAt: true,
  /* On the check-in with nothing sent to them, waiting on a seat. Without this the roster reads
     "Invite pending" about a mail that was never sent, and the lead chases the person instead of
     the admin. See added-but-waiting-for-a-seat.ts. */
  awaitingSeat: true,
  /* The day their invitation waits for, when it waits (U.6 review): the roster says so instead of
     offering "Resend invite" for a mail that has not been sent yet. A date, nothing about the person. */
  startsAt: true,
  /* Whether this person answers at all. The roster counted a managing-only lead among the people a
     round is waiting for, so "4 of 5 checked in" named the person it was for. */
  managingOnly: true,
  inviteDeliveryStatus: true, // SENT | DELIVERED | BOUNCED | COMPLAINED (Resend webhook mirror)
  soloArtifactAt: true, // timestamp only - never the artifact content
  soloArtifactShared: true, // whether participant chose to share; content fetched separately via get()
  signedOffAt: true, // "my account is accurate" confirmation - safe to show all parties, same tier as soloArtifactAt
  createdAt: true,
  // ONLY the display name of the linked user - so a participant can see WHO is here
  // by name when their email is hidden. Deliberately firstName/lastName only: no email,
  // no other user PII is pulled through this nested select.
  user: { select: { firstName: true, lastName: true } },
} as const;
