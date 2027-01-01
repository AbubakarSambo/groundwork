/**
 * A DAY PASSES IN THE TEST DATABASE, by moving everything on record one day back. Every check-in of a run is played on one real day, so without
 * this "yesterday" is a minute ago.
 *
 * One rule, for every table, because the product matches a time in one place to the same time in another (an item's stages to the lines they came
 * from): A STORED MOMENT MOVES, AND A STORED DAY STAYS. A day is a date column, or a time of exactly midnight or noon, which is how the product
 * keeps a date somebody said ("by 22 January"). A moment has any other time of day. Inside JSON the same two are told apart the same way.
 *
 * What it cannot do: a day the product worked out from "tomorrow" or "on Tuesday" was worked out from the real day, so a day later it is one day
 * too late. The people played over three days name their days by date, and a chat in which a day was said another way is listed by the score.
 */
import type { PrismaClient } from '@prisma/client';

const A_DAY = `(t::time in ('00:00:00', '12:00:00'))`;

export async function aDayPasses(prisma: Pick<PrismaClient, '$transaction'>): Promise<{ columns: number; json: number }> {
  return (prisma as PrismaClient).$transaction(async (tx) => {
    /* Each distinct moment in a JSON text, the earliest first, so that one already moved is never moved again. */
    await tx.$executeRawUnsafe(`
      create or replace function pg_temp.a_day_earlier(said text) returns text language plpgsql as $f$
      declare was text; t timestamp;
      begin
        for was in select distinct m[1] from regexp_matches(said, '(\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?Z)', 'g') m order by 1 loop
          t := (was::timestamptz at time zone 'UTC');
          if not ${A_DAY} then
            said := replace(said, was, to_char(t - interval '1 day', case when was like '%.%' then 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"' else 'YYYY-MM-DD"T"HH24:MI:SS"Z"' end));
          end if;
        end loop;
        return said;
      end $f$`);
    const columns: { tab: string; col: string; kind: string }[] = await tx.$queryRawUnsafe(`
      select c.table_name::text as tab, c.column_name::text as col, c.data_type::text as kind from information_schema.columns c
      join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
      where c.table_schema = current_schema() and c.table_name <> '_prisma_migrations' and c.is_generated = 'NEVER'
        and c.data_type in ('timestamp without time zone', 'timestamp with time zone', 'jsonb', 'json')`);
    const byTable = new Map<string, string[]>();
    for (const { tab, col, kind } of columns) {
      const to = kind.startsWith('json')
        ? `"${col}" = pg_temp.a_day_earlier("${col}"::text)::${kind}`
        : `"${col}" = (select case when ${A_DAY} then "${col}" else "${col}" - interval '1 day' end from (select "${col}" as t) x)`;
      byTable.set(tab, [...(byTable.get(tab) ?? []), to]);
    }
    for (const [tab, sets] of byTable) await tx.$executeRawUnsafe(`update "${tab}" set ${sets.join(', ')}`);
    return { columns: columns.filter((c) => !c.kind.startsWith('json')).length, json: columns.filter((c) => c.kind.startsWith('json')).length };
  }, { timeout: 120_000, maxWait: 30_000 });
}
