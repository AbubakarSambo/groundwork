import type { GroundScenario } from '@prisma/client';
import { isEvaluationCheckIn } from '../reports/is-this-an-evaluation-check-in';

/**
 * WHO MAY CONFIRM SETUP ON THIS CHECK-IN: ONE RULE (decision 63, 30 September 2026).
 *
 * "Only the lead confirms setup changes and questions for people, unless the lead has left the
 * organisation; then an admin of that organisation can, and the people on the check-in are told who
 * did it."
 *
 * Before this, the doors disagreed with each other, and with decision 63 itself:
 *   - `applyContextProposal`, `confirmQuestionForPerson` and `declineQuestionForPerson`
 *     (grounds.service.ts) were the lead's alone, with no way through even once the lead had left -
 *     a check-in whose lead left the organisation kept every open question and every proposal
 *     stuck, for ever, with nobody left who could ever confirm one.
 *   - `addContextLine`, `changeContextLine`, `addLeadContext`, `shareLeadContext` and
 *     `stateBaseline` let ANY admin of the organisation confirm at ANY time, whether or not the lead
 *     was still here - the opposite defect: a lead mid-check-in could be silently overridden by any
 *     admin who felt like it.
 *
 * "THE LEAD HAS LEFT" HAS ONE ANSWER: they are no longer in this check-in's organisation
 * (still-in-this-organisation.ts), the same answer sharing a report reads (decision 53), so "has the
 * lead left" never has two different answers in the same product.
 *
 * Every one of the eight writers above now calls `whoMayConfirmSetup`, so "who may confirm setup
 * here" is decided once.
 */

import { theyHaveLeft } from '../users/still-in-this-organisation';

export interface CheckInForSetupConfirm {
  initiatorId: string | null;
  /** What kind of check-in it is. Asked of every caller, so none can forget it: a performance check-in is the lead's own (below). */
  scenario: GroundScenario | null;
}

/** The lead as read with WHAT_SAYS_THEY_ARE_STILL_HERE. */
export interface LeadAccountState {
  isActive?: boolean | null;
  deletedAt?: Date | string | null;
  memberships?: { organizationId: string }[];
  firstName?: string | null;
  lastName?: string | null;
}

export interface SetupConfirmer {
  role?: string | null;
  organizationId?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

export type SetupConfirmDecision =
  | { allowed: true; as: 'lead' }
  /* leadName is the lead who has left, or null when the lead is still here and an admin of the organisation changed it (see below). */
  | { allowed: true; as: 'admin'; confirmedByName: string; leadName: string | null }
  | { allowed: false };

export function fullNameOr(person: { firstName?: string | null; lastName?: string | null } | null | undefined, fallback: string): string {
  const full = [person?.firstName, person?.lastName].filter(Boolean).join(' ').trim();
  return full || fallback;
}

/** Whether what is being changed is the lead's alone while they are here: their private things, and everything on a performance check-in. */
export const isTheLeadsOwnToSetUp = (checkIn: Pick<CheckInForSetupConfirm, 'scenario'>, theLeadsOwn = false): boolean => theLeadsOwn || isEvaluationCheckIn(checkIn.scenario);

/**
 * The decision itself, from what the caller has already looked up.
 *
 * `lead` and `confirmer` are only read once the requester is not the lead themselves - a caller
 * confirming their own check-in never has to look either up, which is the common case and keeps
 * every writer's fast path a single query.
 */
export function whoMayConfirmSetup(
  requestingUserId: string | null | undefined,
  checkIn: CheckInForSetupConfirm,
  opts: { lead?: LeadAccountState | null; confirmer?: SetupConfirmer | null; organizationId?: string | null; theLeadsOwn?: boolean } = {},
): SetupConfirmDecision {
  if (requestingUserId && checkIn.initiatorId && checkIn.initiatorId === requestingUserId) {
    return { allowed: true, as: 'lead' };
  }
  const { lead, confirmer, organizationId } = opts;
  const isAdminHere = confirmer?.role === 'ADMIN' && !!organizationId && confirmer.organizationId === organizationId;
  if (!isAdminHere) return { allowed: false };
  const leadHasLeft = theyHaveLeft(lead, organizationId);
  /*
   * AN ADMIN OF THE ORGANISATION KEEPS ITS CHECK-INS RIGHT, WHILE THE LEAD IS THERE TOO (the 19 December demo run, issue 8; an exception to
   * decision 63 for Hafsah to confirm). Patience, the office's admin, changed a check-in's time, then could not put it back or remove a question
   * once Fatima ran it: "Only Fatima Bello, who runs this check-in, can change how it is set up". Its questions, schedule, time and how it runs
   * are now an admin's to change as well as the lead's, and who did it is said, as before. The lead's own private things (her notes about people,
   * and sharing them, and who sees whose answers) stay hers alone until she has left (`theLeadsOwn`), as decision 63 had them.
   */
  /*
   * A PERFORMANCE CHECK-IN IS THE LEAD'S OWN TO SET UP (Hafsah, 26 December 2026): a performance plan, a contract renewal, a promotion or
   * recognition, and a new hire or probation. An admin changes one only once the lead has left. Decided here, from the kind, so a writer and
   * the screens that offer the change cannot answer differently.
   */
  if (isTheLeadsOwnToSetUp(checkIn, opts.theLeadsOwn) && !leadHasLeft) return { allowed: false };
  return {
    allowed: true,
    as: 'admin',
    confirmedByName: fullNameOr(confirmer, 'An admin'),
    leadName: leadHasLeft ? fullNameOr(lead, 'The person who ran this check-in') : null,
  };
}

/**
 * THE ONE SENTENCE (decision 63's "the people on the check-in are told who did it"), built once so
 * every surface that names the admin who confirmed in the lead's place agrees on the words. For
 * example: "Ngozi Bello confirmed this because Tunde Ade has left the organisation."
 */
export function confirmedByAnAdminSentence(byName: string, leadName: string | null): string {
  return leadName ? `${byName} confirmed this because ${leadName} has left the organisation.` : `${byName}, an admin of the organisation, confirmed this.`;
}

/** The one refusal, for a caller who is neither the lead nor (the lead having left) an admin here. */
export const ONLY_THE_LEAD_CONFIRMS_SETUP =
  'Only the person who runs this check-in, or an admin of the organisation, can change how it is set up. Nothing was changed.';

/**
 * THE SAME REFUSAL WITH THE LEAD'S REAL NAME, as a full sentence (request 92, point 8). Used wherever
 * the lead's name is known; the constant above is what is said when it is not.
 */
export function onlyTheLeadConfirmsSetup(leadName: string | null | undefined, theLeadsOwn = false): string {
  const name = (leadName ?? '').trim();
  if (!name) return theLeadsOwn ? 'Only the person who runs this check-in can change how it is set up. An admin can only do that once that person has left the organisation. Nothing was changed.' : ONLY_THE_LEAD_CONFIRMS_SETUP;
  const first = name.split(/\s+/)[0];
  return theLeadsOwn
    ? `Only ${name}, who runs this check-in, can change how it is set up. An admin can only do that once ${first} has left the organisation. Nothing was changed.`
    : `Only ${name}, who runs this check-in, or an admin of the organisation, can change how it is set up. Nothing was changed.`;
}

/**
 * DECISION 72's SENTENCE: the brief (what the check-in says it is for) rewritten by an admin because
 * the lead has left, told to everybody on the check-in. For example: "Otieno Kamau changed what this
 * check-in is for because Wanjiru Mwangi has left the organisation."
 */
export function briefChangedByAnAdminSentence(byName: string, leadName: string | null): string {
  return leadName ? `${byName} changed what this check-in is for because ${leadName} has left the organisation.` : `${byName}, an admin of the organisation, changed what this check-in is for.`;
}
