/**
 * WHAT A CHECK-IN HELD FOR AN ADMIN SAYS, IN ONE PLACE (20-day run, day 01, D-022, a release blocker).
 *
 * Chausiku, a member of Tausi Pottery, set up "Kiln orders" for Amani where new check-ins wait for an admin. Before she sent it she
 * read "1 person gets an invitation now. Their first check-in opens as soon as you send this.", and after it the board said "One
 * person has been invited and nobody has checked in yet." The check-in was AWAITING_APPROVAL and nothing had been sent.
 *
 * Each sentence is said only from the check-in's real state: before sending, the server's `checkInsWaitForAnAdmin` (the rule the save
 * asks); after it, each person's own `waitingBecause`; on the board, the check-in's status.
 */
export const IT_WAITS_FOR_AN_ADMIN = 'This check-in waits for an admin to say yes, so nobody has been invited yet.'

/** Said once to the person who set it up, after they send it. */
export const WAITS_FOR_AN_ADMIN = `${IT_WAITS_FOR_AN_ADMIN} You are told when an admin says yes, and then the invitations go out.`

/** Beside each person on the page after the email link. */
export const THEIR_INVITATION_WAITS_FOR_AN_ADMIN = 'Their invitation goes out once an admin says yes to this check-in.'

/** Whether a board's check-in is held for an admin, from its status. */
export const waitsForAnAdmin = (groundStatus: unknown) => groundStatus === 'AWAITING_APPROVAL'
