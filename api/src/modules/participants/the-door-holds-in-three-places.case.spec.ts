/**
 * THE GATE IS ONLY A GATE IF IT HOLDS IN ALL THREE PLACES.
 *
 * Adding an address to a check-in used to make it a MEMBER of the inviting organisation the moment
 * they accepted, with no approval and nobody asked - and because a seat is any active user, it went
 * onto the bill at the same time. The queue that replaces this has three halves and losing any one
 * of them makes the other two decoration:
 *
 *   the seat      somebody waiting is not billed for and holds no cap
 *   the check-in  they do their own while they wait (Hafsah, 26 November 2026); a no holds every row they have here
 *   the account   it is still created, because they need one to write their own account
 *
 * Driven against the running system before this was written (journey/hundred):
 *
 *   added by an ADMIN            open their check-in: 201   (they are the approver, no queue)
 *   added by a MEMBER            accept: 201, admin told: yes
 *                                open: 403 "cannot start until an admin ... approves"
 *                                answer without opening: 403
 *                                the admin's queue: 1 waiting, named, with who added them
 *   approved                     open: 201
 *   answered twice               400
 *   left in the queue            waiting_flag: t, request PENDING,
 *                                org seats (billed): 2, waiting and unbilled: 1
 */
import { readFileSync } from 'fs';
import { join } from 'path';

const strip = (p: string) =>
  readFileSync(join(__dirname, p), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');

describe('the seat', () => {
  const seats = strip('../../common/seats.ts');

  it('does not count somebody waiting at the door', () => {
    /* Updated 15 December 2026 (group C third review): somebody waiting holds a place marked held, and a held place is no seat. The
       account-wide flag is no longer read (one reader of waiting). */
    expect(seats).toMatch(/memberships: \{ some: \{ organizationId, heldForASeat: false \} \}/);
    expect(seats).not.toMatch(/awaitingOrgApproval/);
  });

  it('and it is still ONE definition, which is the whole point of that file', () => {
    /* Two seat predicates is the bug that file was written to end. If a second one appears, the
       queue protects the bill on one screen and not the other. */
    expect((seats.match(/export const SEAT_WHERE/g) || []).length).toBe(1);
  });
});

describe('the check-in', () => {
  const conversation = strip('../conversation/conversation.service.ts');

  /*
   * Updated 15 December 2026 (group C fourth review). Hafsah's decision of 26 November 2026: somebody waiting for an admin's yes does
   * their own check-in at once. The old gate read an account-wide flag that nothing writes any more, so it refused nobody. What holds
   * now is the no: an admin's decline holds every row the person has here (who-is-waiting-at-the-door decline), and a held row is
   * refused in the shared loader every write goes through.
   */
  it('is refused once an admin has said no', () => {
    const door = strip('./who-is-waiting-at-the-door.service.ts');
    expect(door).toMatch(/groundParticipant\.updateMany\(\{ where: \{ userId: request\.userId, awaitingSeat: false, leftAt: null, ground: \{ organizationId \} \}, data: \{ awaitingSeat: true \} \}\)/);
  });

  it('and the refusal sits in the SHARED loader, not on one entry point', () => {
    /*
     * open, send a message, complete, attach a document and correct a record all go through
     * loadOwnedOpenCheckIn. A gate on `open` alone is a gate somebody walks around by pressing the
     * next button.
     */
    const loader = conversation.slice(conversation.indexOf('private async loadOwnedOpenCheckIn'));
    expect(loader.slice(0, 600)).toMatch(/participant\?\.awaitingSeat === true\) throw new ForbiddenException\(HELD_FOR_A_SEAT\)/);
  });
});

describe('the account', () => {
  const participants = strip('./participants.service.ts');
  const owner = strip('./a-guest-is-a-guest-from-the-moment-they-are-added.ts');

  /*
   * Updated 15 December 2026 (20-day run, group C second review): accepting no longer decides for itself. The one owner of a place
   * (theirPlaceHereOnceAdded) makes the account if there is none, decides from what it reads before making it, and writes the queue
   * row, all inside the acceptance's transaction. These pin that the door hands it over there, and tells the admins only after.
   */
  it('is still created, because they need one to write their own account of things', () => {
    expect(owner).toMatch(/user = await db\.user\.create\(/);
  });

  it('and the queue row is written in the same transaction as the acceptance', () => {
    /* Outside it, a failure between the two leaves somebody admitted with nobody asked. */
    const tx = participants.slice(
      participants.indexOf('await this.prisma.$transaction'),
      participants.indexOf('// Send a password setup link'),
    );
    expect(tx).toMatch(/await theirPlaceHereOnceAdded\(tx as any,/);
    expect(owner).toMatch(/membershipRequest\.upsert/);
  });

  it('decides whether to queue BEFORE the account exists', () => {
    /* Once the user row exists its own organisationId answers "is this their org?" with yes. The role is read before the create. */
    expect(owner.indexOf('await theRoleTheyTakeHere(')).toBeGreaterThan(-1);
    expect(owner.indexOf('await theRoleTheyTakeHere(')).toBeLessThan(owner.indexOf('user = await db.user.create('));
  });

  /* Updated 15 December 2026 (group C fifth review, item 2): the admins are told by one owner, a sweep that reads every request still
     waiting once it has committed, so no way in tells them itself and none can forget to. The pin is the same promise, after the
     transaction and never inside it: the accept path writes the place in its transaction and sends nothing, and the cron runs the owner. */
  it('and tells the admins after the transaction, never inside it', () => {
    expect(participants.indexOf('await theirPlaceHereOnceAdded(tx as any,')).toBeGreaterThan(-1);
    expect(participants).not.toMatch(/tellTheAdminsSomebodyIsWaiting/);
    expect(owner).not.toMatch(/tellTheAdmins/);
    const cron = readFileSync(join(__dirname, '../grounds/grounds.cron.ts'), 'utf8');
    expect(cron).toMatch(/tellTheAdminsOfEveryoneNewlyWaiting\(/);
  });
});
