/**
 * EACH TARGET ONCE, ON THE CHECK-IN IT WAS GIVEN FOR (20-day run, D2S truck arrivals; D-376M, D-380M residue). The bed's D2S truck arrivals
 * holds "Trucks unloaded within two hours of arrival" twice (the same set, team and each person, added at 06:44 and again at 06:46), and
 * "Stock count variances explained", which Zainab gave for D2R stock counts and which was added to D2S truck arrivals on her "yes".
 *
 * For one check-in, named by its label:
 *  - a target with the same name, holder, number and due day as an earlier one is the same target given twice: the later one is removed,
 *    after anything said against it is moved to the earlier one;
 *  - with --move "<name>" --to "<label>", the targets of that name are taken off this check-in. The team's one goes to the named check-in;
 *    a person's one goes only where that person is in it, and is otherwise removed, since it cannot be theirs on a check-in they are not in.
 *
 * Says what it would do without --yes. Nothing is read by a model.
 *
 *   npx ts-node -P tsconfig.json --transpile-only scripts/the-targets-a-check-in-holds-once.ts "D2S truck arrivals" \
 *     --move "Stock count variances explained" --to "D2R stock counts" [--yes]
 */
import { PrismaClient } from '@prisma/client';

const argOf = (flag: string): string | null => {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] ?? null : null;
};
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '');

async function main() {
  const label = process.argv[2];
  const yes = process.argv.includes('--yes');
  const moveName = argOf('--move');
  const toLabel = argOf('--to');
  if (!label || label.startsWith('--') || (!!moveName !== !!toLabel)) {
    console.log('Give the check-in\'s label, and optionally --move "<target name>" --to "<check-in label>". Add --yes to change data.');
    process.exit(1);
  }
  const prisma = new PrismaClient();
  try {
    const grounds: any[] = await prisma.$queryRawUnsafe('select id from grounds where label = $1', label);
    if (grounds.length !== 1) throw new Error(`Expected one check-in called "${label}", found ${grounds.length}.`);
    const groundId = grounds[0].id;
    const objectives: any[] = await prisma.$queryRawUnsafe(
      'select id, name, target, owner_participant_id, due_on, created_at from ground_objectives where ground_id = $1 order by created_at asc, id asc', groundId);
    const plan: { what: string; sql: string; args: unknown[] }[] = [];

    /* The same target given twice. */
    const kept = new Map<string, any>();
    for (const o of objectives) {
      const key = [o.name.trim().toLowerCase(), o.owner_participant_id ?? '', o.target ?? '', day(o.due_on)].join('|');
      const first = kept.get(key);
      if (!first) { kept.set(key, o); continue; }
      plan.push({ what: `Keep the first's own word where a person said a number against both copies of "${o.name}"`, sql: 'delete from ground_objective_said d where d.objective_id = $2 and exists (select 1 from ground_objective_said k where k.objective_id = $1 and k.participant_id = d.participant_id)', args: [first.id, o.id] });
      plan.push({ what: `Move what was said against the second "${o.name}" (${o.target}, ${o.owner_participant_id ?? 'the team'}) to the first, ${first.id}`, sql: 'update ground_objective_said set objective_id = $1 where objective_id = $2', args: [first.id, o.id] });
      plan.push({ what: `Remove the second "${o.name}" (${o.target}, ${o.owner_participant_id ?? 'the team'}), ${o.id}, added ${o.created_at.toISOString()}`, sql: 'delete from ground_objectives where id = $1', args: [o.id] });
    }

    /* A target given for another check-in. */
    if (moveName && toLabel) {
      const to: any[] = await prisma.$queryRawUnsafe('select id from grounds where label = $1', toLabel);
      if (to.length !== 1) throw new Error(`Expected one check-in called "${toLabel}", found ${to.length}.`);
      const toId = to[0].id;
      const theirs: any[] = await prisma.$queryRawUnsafe(
        `select src.id as from_participant, dst.id as to_participant from ground_participants src
           join ground_participants dst on dst.user_id = src.user_id and dst.ground_id = $2
          where src.ground_id = $1 and src.user_id is not null`, groundId, toId);
      const there = new Map(theirs.map((r) => [r.from_participant, r.to_participant]));
      const already: any[] = await prisma.$queryRawUnsafe('select lower(name) as name, owner_participant_id from ground_objectives where ground_id = $1', toId);
      for (const o of objectives.filter((x) => x.name.trim().toLowerCase() === moveName.trim().toLowerCase())) {
        if (plan.some((p) => p.args[0] === o.id && p.sql.startsWith('delete from ground_objectives'))) continue;
        const owner = o.owner_participant_id ? there.get(o.owner_participant_id) ?? null : null;
        const goes = !o.owner_participant_id || !!owner;
        const duplicate = already.some((a) => a.name === o.name.trim().toLowerCase() && (a.owner_participant_id ?? null) === owner);
        if (goes && !duplicate) {
          plan.push({ what: `Move "${o.name}" (${o.target}, ${o.owner_participant_id ? 'a person in both' : 'the team'}) to "${toLabel}"`, sql: 'update ground_objectives set ground_id = $1, owner_participant_id = $2 where id = $3', args: [toId, owner, o.id] });
          plan.push({ what: `  and what was said against it`, sql: 'update ground_objective_said set ground_id = $1 where objective_id = $2', args: [toId, o.id] });
          plan.push({ what: `  and its snapshots`, sql: 'update ground_objective_snapshots set ground_id = $1 where objective_id = $2', args: [toId, o.id] });
        } else {
          plan.push({ what: `Remove "${o.name}" (${o.target}, ${o.owner_participant_id ?? 'the team'}) from "${label}": ${duplicate ? `"${toLabel}" already holds it` : `that person is not in "${toLabel}"`}`, sql: 'delete from ground_objectives where id = $1', args: [o.id] });
        }
      }
    }

    if (!plan.length) { console.log(`"${label}" holds each target once. Nothing to do.`); return; }
    for (const p of plan) console.log(`${yes ? 'Doing' : 'Would'}: ${p.what}`);
    if (!yes) { console.log('Nothing changed. Run again with --yes to do it.'); return; }
    await prisma.$transaction(plan.map((p) => prisma.$executeRawUnsafe(p.sql, ...p.args)));
    console.log(`Done. ${plan.filter((p) => p.sql.startsWith('delete from ground_objectives')).length} removed, ${plan.filter((p) => p.sql.startsWith('update ground_objectives set')).length} moved.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
