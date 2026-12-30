import { INestApplicationContext, Type } from '@nestjs/common';
import { NestApplicationContext, NestFactory } from '@nestjs/core';
import { EventSubscribersLoader } from '@nestjs/event-emitter/dist/event-subscribers.loader';
import * as readline from 'readline';
import { hostOf, isOnThisMachine, theTypedHostMatches } from '../journey/stamp-said-word-for-word';

/**
 * WHAT A ONE-TIME SCRIPT MAY DO TO THE DATABASE IT IS GIVEN, AND HOW IT OPENS THE APP. Every such script reads both from here.
 *
 * A dry run unless --write is given. A hosted database needs --hosted-database, and writing to one needs its host name typed back.
 */
export type WhatMayHappen =
  | { refused: true; why: string }
  | { refused: false; host: string; hosted: boolean; writes: boolean; mustTypeTheHostBack: boolean };

/** From the address and the flags alone, before anything is opened. */
export function whatThisRunMayDo(url: string, args: readonly string[]): WhatMayHappen {
  const host = hostOf(url);
  if (!host) return { refused: true, why: 'DATABASE_URL is not a Postgres address, so nothing was read or written.' };
  const writes = args.includes('--write');
  if (isOnThisMachine(url)) return { refused: false, host, hosted: false, writes, mustTypeTheHostBack: false };
  if (!args.includes('--hosted-database')) {
    return { refused: true, why: `DATABASE_URL points to ${host}, which is not on this machine. Add --hosted-database to run it there. Nothing was read or written.` };
  }
  return { refused: false, host, hosted: true, writes, mustTypeTheHostBack: writes };
}

/** Null where nobody is at a keyboard, which matches no host. */
export function askOnTheKeyboard(question: string): Promise<string | null> {
  if (!process.stdin.isTTY) return Promise.resolve(null);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer); }));
}

/** Whether this run writes, once it may go on; null where it may not, with the reason said. Asked before the database is opened. */
export async function mayGoOn(
  url = process.env.DATABASE_URL ?? '', args: readonly string[] = process.argv.slice(2), ask: typeof askOnTheKeyboard = askOnTheKeyboard,
): Promise<{ writes: boolean } | null> {
  const may = whatThisRunMayDo(url, args);
  if (may.refused) { console.log(may.why); return null; }
  if (may.mustTypeTheHostBack) {
    const typed = await ask(`To write to the database at ${may.host}, type its host name exactly: `);
    if (!theTypedHostMatches(typed, may.host)) { console.log('The host name typed back did not match the database, so nothing was written.'); return null; }
  }
  return { writes: may.writes };
}

/**
 * THE APP, WITH NOTHING STARTED. Opening the app as the server does also does the server's own work: it makes this computer's prompts the
 * ones in use, seals customers' WhatsApp keys with this computer's key, starts the scheduled jobs, and carries on with imports, reports and
 * announcements left half done. On a live database a dry run would then write, and a script could take customers' messages from the server
 * that should send them. Here the database is connected, the settings are read, and events are listened to, so what follows from a change
 * still follows. Nothing else runs.
 */
export async function theAppWithNothingStarted(module: Type<unknown>): Promise<INestApplicationContext> {
  const { PrismaService } = await import('../src/modules/prisma/prisma.service');
  const { OpsSettingsService } = await import('../src/modules/ops/ops-settings.service');
  const { YearEndNarratorService } = await import('../src/modules/year-end/the-year-end-narrator.service');
  const context = NestApplicationContext.prototype as unknown as Record<'callInitHook' | 'callBootstrapHook', (this: INestApplicationContext) => Promise<void>>;
  const { callInitHook, callBootstrapHook } = context;
  context.callInitHook = async function () {
    for (const onlyReads of [PrismaService, OpsSettingsService, YearEndNarratorService]) await this.get<{ onModuleInit(): unknown }>(onlyReads, { strict: false }).onModuleInit();
  };
  context.callBootstrapHook = async function () { this.get(EventSubscribersLoader, { strict: false }).onApplicationBootstrap(); };
  try {
    return await NestFactory.createApplicationContext(module, { logger: ['error', 'warn'] });
  } finally {
    Object.assign(context, { callInitHook, callBootstrapHook });
  }
}
