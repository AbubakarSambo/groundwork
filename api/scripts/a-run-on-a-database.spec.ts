import { Injectable, Module, OnApplicationBootstrap, OnModuleInit, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { EventEmitter2, EventEmitterModule, OnEvent } from '@nestjs/event-emitter';
import { Interval, ScheduleModule, SchedulerRegistry } from '@nestjs/schedule';
import { OpsSettingsService } from '../src/modules/ops/ops-settings.service';
import { PrismaService } from '../src/modules/prisma/prisma.service';
import { YearEndNarratorService } from '../src/modules/year-end/the-year-end-narrator.service';
import { mayGoOn, theAppWithNothingStarted, whatThisRunMayDo } from './a-run-on-a-database';

const HERE = 'postgresql://me@localhost:5432/gw_x';
const HOSTED = 'postgresql://me@db.example.com:5432/live';

describe('what a one-time script may do to a database', () => {
  let said: jest.SpyInstance;
  beforeEach(() => { said = jest.spyOn(console, 'log').mockImplementation(() => undefined); });
  afterEach(() => said.mockRestore());

  it('is a dry run by default, refuses a hosted database without --hosted-database, and asks for the host back to write there', () => {
    expect(whatThisRunMayDo(HERE, [])).toMatchObject({ refused: false, writes: false });
    expect(whatThisRunMayDo(HERE, ['--write'])).toMatchObject({ refused: false, writes: true, mustTypeTheHostBack: false });
    expect(whatThisRunMayDo(HOSTED, ['--write']).refused).toBe(true);
    expect(whatThisRunMayDo(HOSTED, ['--hosted-database'])).toMatchObject({ refused: false, writes: false });
    expect(whatThisRunMayDo(HOSTED, ['--hosted-database', '--write'])).toMatchObject({ refused: false, writes: true, mustTypeTheHostBack: true });
  });

  it('writes to a hosted database only when its host name is typed back exactly', async () => {
    const both = ['--hosted-database', '--write'];
    const ask = jest.fn(async (): Promise<string | null> => 'db.example.com');
    expect(await mayGoOn(HOSTED, both, ask)).toEqual({ writes: true });
    expect(ask).toHaveBeenCalledWith(expect.stringContaining('db.example.com'));
    for (const typed of ['yes', '', 'example.com', null]) expect(await mayGoOn(HOSTED, both, async () => typed)).toBeNull();
    expect(said).toHaveBeenLastCalledWith('The host name typed back did not match the database, so nothing was written.');
  });

  it('asks nothing for a dry run, or on this machine', async () => {
    const ask = jest.fn();
    expect(await mayGoOn(HOSTED, ['--hosted-database'], ask)).toEqual({ writes: false });
    expect(await mayGoOn(HERE, ['--write'], ask)).toEqual({ writes: true });
    expect(await mayGoOn(HOSTED, ['--write'], ask)).toBeNull();
    expect(ask).not.toHaveBeenCalled();
  });
});

describe('the app as a one-time script opens it', () => {
  const did: string[] = [];
  const starts = (part: Type<unknown>) => ({ provide: part, useValue: { onModuleInit: () => { did.push(part.name); } } });
  @Injectable()
  class Works implements OnModuleInit, OnApplicationBootstrap {
    onModuleInit() { did.push('writes as it opens'); }
    onApplicationBootstrap() { did.push('at every start'); }
    @Interval(1000) sends() { /* a scheduled job */ }
    @OnEvent('changed') async follows() { return 'followed'; }
  }
  @Module({ imports: [ScheduleModule.forRoot(), EventEmitterModule.forRoot()], providers: [Works, starts(PrismaService), starts(OpsSettingsService), starts(YearEndNarratorService)] })
  class App {}

  it('connects, reads the settings and listens to events, and does none of what the server does as it opens', async () => {
    const app = await theAppWithNothingStarted(App);
    expect(app.get(SchedulerRegistry).getIntervals()).toEqual([]);
    expect(did.splice(0)).toEqual(['PrismaService', 'OpsSettingsService', 'YearEndNarratorService']);
    expect(await app.get(EventEmitter2).emitAsync('changed')).toEqual(['followed']);
    await app.close();

    /* The server's own way of opening it is as it was. */
    const server = await NestFactory.createApplicationContext(App, { logger: false });
    expect(server.get(SchedulerRegistry).getIntervals()).toHaveLength(1);
    expect(did).toEqual(expect.arrayContaining(['writes as it opens', 'at every start']));
    await server.close();
  });
});
