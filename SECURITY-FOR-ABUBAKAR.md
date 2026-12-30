# Security — for Abubakar. Before we go live.

**Last checked 30 December 2026.** Item 1 is closed: the published signing secret no longer signs anybody in. Item 2's setting is
not set on staging or on production. Item 4 was fixed on 7 September. The sweep in item 3 is still worth doing.

---

## 1. A signing secret was public (closed 30 December 2026)

`api/.env.bak` was committed on **31 July 2026** with the API's `JWT_SECRET` and a `DATABASE_URL`, and this repository is public.
Whoever held that secret could sign in as any person in any organisation, including an admin, with no password and nothing in the logs to
tell them apart.

- **Production** used that secret until 30 December 2026. It now has a new random one, and the API was checked after it restarted.
  Everybody who was signed in there has to sign in again, once.
- **Staging** already had a different one.
- No other secret that was published, including the database address and the Stripe keys, is in use on staging or production.
- **Nobody can say whether anybody used it** in those five months, because such a sign-in looks like any other.

The old file is still in the repository's public history. The secret in it opens nothing now, so rewriting the history is a separate
decision, and it would change every commit's id.

---

## 2. `PLATFORM_ADMIN_BOOTSTRAP_EMAIL` hands out platform admin

If that variable is set and no platform admin exists yet, the API promotes whoever holds that
address to **platform admin** on startup.

The API says so itself at boot:

> `PLATFORM_ADMIN_BOOTSTRAP_EMAIL is set to "staff@groundwork.test" but no user has that address...
> Sign that address up through the normal flow, then restart the API`

So if that variable is set in production and nobody has registered the address, **anyone who signs
up with it becomes platform admin at the next restart.**

**Checked 30 December 2026:** it is not set on staging or on production. Leave it unset, and create an admin's account directly.

---

## 3. A security sweep before launch, not after

These were both found while looking for something else. Neither was caught by tests, CI, or review
— the repository has 5,100 passing tests and both of these sat green through all of them.

That is the part worth acting on. A codebase that can hold a public signing secret for five weeks
without a single check noticing does not have a secrets problem, it has a *coverage* problem, and
the next one will be found the same way: by accident.

**Before going live, someone should deliberately go looking for:**

- every secret in git history, not just the working tree
- every environment variable that grants privilege, and what happens when it is unset, wrong, or
  set to an address nobody owns
- every endpoint that trusts a token's claims rather than re-reading the record
- every place a role is decided on the client and enforced nowhere else
- account creation: what exists before an email is verified, and what a stranger can claim with an
  address they do not own

I can do that sweep and write up what it finds.

---

*Written by Claude, working with Hafsah, 1 September 2026; re-verified 5 and 8 September; items 1 and 2
updated 30 December. No values are repeated in this note — reading it is not a second disclosure.*

---

## 4. A join link plus any email address is a session as that person

**Found 7 September 2026, during the user-journey audit. Verified by reading the code, not by exploiting it.**

`POST /entry/join-accept` (`api/src/modules/entry/entry.controller.ts:271` → `entry.service.ts:1611`)
is `@Public()`, takes `{ joinToken, email }`, looks the email up with
`prisma.user.findUnique({ where: { email } })` — **no organisation scope, no proof
the caller owns the address** — and returns

```ts
const accessToken = this.jwt.sign({
  sub: user.id, email: user.email, organizationId: user.organizationId, role: user.role,
});
```

which is a full session as that user, with their role and their organisation.

`POST /entry/join-commit` (`entry.service.ts:1490`) has the same shape.

**What that means.** A join link is a broadcast credential — it is meant to be handed
to a cohort. Anybody holding one can post the org admin's address and be signed in as
the org admin. `Ground.joinToken` (`prisma/schema.prisma:784`) never expires, is never
rotated, and is never consumed.

Neither route is throttled, so the surface is also brute-forceable at the global
60/min once a join link is known.

Mitigation already in place, and why it is not enough: `grounds.service.ts:1494-1506`
stopped returning `joinToken` to ordinary participants after a related problem, so only
org admins can copy the link from the ground page. But the link's whole purpose is to be
distributed, and every person it is distributed to can do the above.

**FIXED, 7 September 2026**, on Hafsah's instruction, and driven against the running server.

`/entry/join-commit` is **deleted** — nothing called it, the orphan list had already asked
somebody to confirm that before deleting, and it carried the same hole.

`/entry/join-accept` no longer signs anybody in. It records a `PendingJoin`, emails a
single-use 24-hour link to the address that was typed, and answers with the same sentence
whether or not that address has an account here. `POST /entry/join-confirm` is the only
route that now creates an account, a participant, a check-in or a session, and it runs only
because the address opened the link.

The rule is not softer for an address nobody has seen before: typing a colleague's address
would otherwise produce a check-in in their name — a false record, which is worse than
access to an old one. See `api/src/modules/entry/a-join-link-is-not-a-password.ts`.

Driven: posting the admin's address returns `sent: true` with no token and creates nothing;
the emailed link works once and then says so; a made-up token is refused with what to do
next. Both routes are now throttled.
