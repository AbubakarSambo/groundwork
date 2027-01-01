import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { aNameHasNoSpaceAtItsEnds } from './a-name-has-no-space-at-its-ends';
import { aHiddenCheckInIsOnNoList } from './a-hidden-check-in-is-on-no-list';
import { aFoldedItemIsOnNoList, aFoldedItemIsReadAsTheOneItWentInto } from './a-folded-item-is-on-no-list';
import { aWaitingStepCarriesItsDoor, aWaitingStepIsReadOnItsDoor } from './a-waiting-step-stays-on-its-door';
import { aTeamTargetNamesNobody, theNamesInTheCheckIn } from './a-team-target-names-nobody';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({ log: theLevelsToLog(process.env.PRISMA_LOG, process.env.NODE_ENV) });
  }

  /**
   * EVERY USER IS A MEMBER OF THE ORGANISATION THEY ARE IN.
   *
   * `OrganizationMembership` was added with a migration that backfilled every existing user, and no
   * code was ever written to create one. So it was true for everybody who existed on the day of the
   * migration and false for everybody since: `/auth/my-organizations` returned an empty list and
   * `/auth/switch-organization` could not find a row to switch to. The whole multi-organisation
   * feature - routes, reads, migration - worked only for users who predated it.
   *
   * Proved by signing a user up through the real flow and counting their membership rows: zero.
   *
   * WHY THIS IS A MIDDLEWARE AND NOT NINE EDITS. There are nine `user.create` calls across four
   * services, and the reason this broke is that a row had to be remembered in a place far from where
   * the rule lives. Patching nine sites leaves the tenth, written next month, silently broken again.
   * Here it cannot be forgotten: any user created with an organisation gets the membership, including
   * from a path nobody has written yet.
   *
   * `skipDuplicates` in spirit: the create is guarded so a caller that already makes one, or a retry,
   * cannot fail the whole sign-up on a unique violation. A missing membership is a broken switcher; a
   * failed sign-up is a person who cannot get in at all.
   */
  private membershipFollowsTheUser() {
    this.$use(async (params, next) => next(theMembershipFollowsTheUser(params)));
    this.$use(async (params, next) => next(aNameHasNoSpaceAtItsEnds(params)));
    this.$use(async (params, next) => next(aHiddenCheckInIsOnNoList(params)));
    this.$use(async (params, next) => next(aFoldedItemIsOnNoList(params)));
    this.$use(async (params, next) => aFoldedItemIsReadAsTheOneItWentInto(params, next));
    this.$use(async (params, next) => next(aWaitingStepCarriesItsDoor(params)));
    this.$use(async (params, next) => aWaitingStepIsReadOnItsDoor(params, next));
    /* A team target's name names nobody, whichever door writes it (D-344M): each person's share lives only in their own target. */
    this.$use(async (params, next) => next(await aTeamTargetNamesNobody(
      params,
      async (groundId) => theNamesInTheCheckIn(await this.groundParticipant.findMany({ where: { groundId }, select: { nameGiven: true, user: { select: { firstName: true, lastName: true } } } })),
      (id) => this.groundObjective.findUnique({ where: { id }, select: { groundId: true, ownerParticipantId: true } }),
    ) as any));
  }

  async onModuleInit() {
    try {
      this.membershipFollowsTheUser();
      await this.$connect();
      this.logger.log('Database connection established');
    } catch (error) {
      this.logger.error('Failed to connect to database', error);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.locks?.$disconnect();
    await this.$disconnect();
    this.logger.log('Database connection closed');
  }

  /**
   * THE LOCKS HAVE CONNECTIONS OF THEIR OWN (1 January 2027). Each lock holds one while its job runs, and the job needs another to work on.
   * From one pool, eight jobs starting on the same quarter of an hour took every connection there was and waited on each other, and every
   * message waited with them. There is room here for every job at once, and a connection is opened only when a lock needs it.
   */
  private locks?: PrismaClient;
  private theLocksOwn(): PrismaClient {
    if (!this.locks) {
      const url = new URL(process.env.DATABASE_URL as string);
      url.searchParams.set('connection_limit', String(Object.keys(CronLock).length));
      this.locks = new PrismaClient({ datasources: { db: { url: url.toString() } }, log: ['error'] });
    }
    return this.locks;
  }

  /**
   * Run `fn` only if this process can acquire a Postgres advisory lock for
   * `key`. Across multiple API replicas, exactly one wins the lock and runs the
   * body; the others skip. This prevents crons from double-charging, double-
   * sending email, or double-sweeping when the app is scaled horizontally.
   * (GW-60.) The lock is a transaction lock on one connection, released when the job ends.
   */
  async withAdvisoryLock(key: number, fn: () => Promise<void>): Promise<boolean> {
    /*
     * THE LOCK IS HELD ON ONE CONNECTION FOR THE WHOLE JOB (6 October).
     *
     * This took `pg_try_advisory_lock` and `pg_advisory_unlock` as two separate queries, and each went
     * through whichever pooled connection was free. When the unlock went through a different
     * connection it released nothing, the lock stayed on the first connection for as long as that
     * connection lived, and every later run that landed on another connection was told "held
     * elsewhere" and skipped without a word. The WhatsApp builder saw the half-hour warning skip for
     * exactly this reason, and reminders and the lead's daily summary run under the same helper.
     *
     * Now the lock is a transaction lock, taken inside one interactive transaction: one connection,
     * held while the job runs, and released by Postgres itself when the transaction ends, whether the
     * job finished or threw. Nothing is written inside the transaction; the job does its own work on
     * the ordinary client, so a failing job rolls back nothing of its own.
     */
    let ran = false;
    await this.theLocksOwn().$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(${key}) AS locked`;
        if (!rows[0]?.locked) {
          this.logger.debug(`Advisory lock ${key} held elsewhere - skipping this run`);
          return;
        }
        await fn();
        ran = true;
      },
      /* A job may make model calls and send mail for a while; the lock must outlast it. */
      { maxWait: 10_000, timeout: A_JOB_MAY_HOLD_ITS_LOCK_FOR_MS },
    );
    return ran;
  }
}

/** How long one scheduled job may hold its lock before Postgres takes it back: one hour. */
export const A_JOB_MAY_HOLD_ITS_LOCK_FOR_MS = 60 * 60 * 1000;

/**
 * WHAT THE DATABASE CLIENT PRINTS. PRISMA_LOG names the quietest level to print (query, info, warn or error);
 * without it, development prints every query and anything else prints errors only. The test bed sets warn, because
 * every query in its log came to about 150 MB an hour (R78).
 */
export function theLevelsToLog(named: string | undefined, nodeEnv: string | undefined): ('query' | 'info' | 'warn' | 'error')[] {
  const levels = ['query', 'info', 'warn', 'error'] as const;
  const from = levels.indexOf((named ?? '') as (typeof levels)[number]);
  if (from >= 0) return levels.slice(from);
  return nodeEnv === 'development' ? [...levels] : ['error'];
}

/** Stable advisory-lock keys, one per scheduled job. Arbitrary but distinct. */
export const CronLock = {
  SCENARIO_FEES: 920_001,
  STALL_GROUNDS: 920_002,
  SEND_REMINDERS: 920_003,
  PATTERN_BACKSTOP: 920_004,
  SYNTHESIS_BACKSTOP: 920_005,
  AUTO_CLOSE_CHECK_INS: 920_006,
  SESSION_CLOSING_WARNINGS: 920_007,
  /** Invites held back until the person's start date. See grounds.cron.ts inviteJoinersWhoStartToday. */
  DEFERRED_INVITES: 920_008,
  /** Mail held for quiet hours, sent when due. See email/held-mail.cron.ts. */
  HELD_MAIL: 920_009,
  /** Its own lock: it shared SEND_REMINDERS with the daily reminder job, and a long pass overlapping
      09:00 skipped the day's reminders with no retry. */
  SESSION_READY: 920_010,
  /** The invite-expiry sweep. See grounds.cron.ts tellThemBeforeAnInviteLapses. */
  INVITE_EXPIRY: 920_011,
  /** The daily sweep of unredeemed Google sign-in codes. See auth/auth.cron.ts. */
  OAUTH_CODES: 920_012,
  /** The reminder to carry on, for somebody who stopped halfway on WhatsApp. See grounds.cron.ts remindThoseWhoStoppedHalfway. */
  HALFWAY_REMINDERS: 920_013,
  /** WhatsApp messages held for quiet hours, sent at seven in the organisation's morning. See whatsapp/held-for-the-night.cron.ts. */
  HELD_WHATSAPP: 920_015,
  /** The daily delivery alert to Groundwork's own address. See email/the-daily-delivery-alert.cron.ts. */
  DELIVERY_ALERT: 920_016,
  /** The daily usage summary to the back-office team. See back-office/the-daily-usage-summary.cron.ts. */
  DAILY_USAGE: 920_017,
  /** The writes to the record a check-in still owes, tried again. See conversation/the-owed-writes.cron.ts. */
  OWED_WRITES: 920_018,
  /** The minute sweep of the batches a senior person forwarded and the introductions held for WhatsApp. See executive-onboarding/executive-onboarding.service.ts. */
  EXECUTIVE_ONBOARDING: 920_019,
  /** The minute sweep of the standing instructions Ebele gave, and the hourly nudges that help her team. See team-loop/team-loop.service.ts. */
  TEAM_LOOP: 920_020,
  TEAM_LOOP_NUDGES: 920_021,
  /** The reminders people asked for, sent at their moment. See whatsapp/the-reminders-go-out.cron.ts. */
  REMINDERS: 920_022,
} as const;

/**
 * THE HOOK'S OWN RULE, AS A PLAIN FUNCTION (U.3 review), so a test can put a real `user.create` through
 * exactly what the database client does to it. `membershipFollowsTheUser` runs every create through
 * this. A caller that wants a membership with more on it (a role or how they joined) nests its own
 * `memberships`, and this leaves it alone, so there is one membership, never two.
 */
export function theMembershipFollowsTheUser<P extends { model?: string; action: string; args?: any }>(params: P): P {
  if (params.model !== 'User' || params.action !== 'create') return params;

  /**
   * THE MEMBERSHIP IS ADDED TO THE CREATE, NOT WRITTEN AFTER IT.
   *
   * The first attempt did the obvious thing - let the user be created, then upsert the
   * membership - and it failed on every sign-up, silently, into the log line below. Every one of
   * the nine `user.create` calls runs inside a `$transaction`, so the user row does not exist yet
   * on any other connection: the dependent write has nothing to point at.
   *
   * Nesting it into the same create means Prisma issues both inside whatever transaction the
   * caller is already running. Found by making the fix, testing it against a real sign-up, and
   * getting zero memberships again.
   */
  const data = params.args?.data;
  const orgId = data?.organizationId ?? data?.organization?.connect?.id ?? null;
  /** A caller that builds its own memberships is left alone rather than given two. */
  if (data && orgId && !data.memberships) {
    params.args.data = {
      ...data,
      memberships: { create: { organizationId: orgId, role: data.role ?? 'MEMBER' } },
    };
  }
  return params;
}
