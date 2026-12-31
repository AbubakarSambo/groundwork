/** Reads cases.json (or moments.json) and hands each case out with its persona filled in. */
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

export interface APersona {
  describes: string; person: string; party: 'INITIATOR' | 'PARTICIPANT'; lead: string; role: string;
  situation: string; label: string; cadence: string; days: number; brief: string;
  lastTime: ['AI' | 'PERSON', string][];
}
export interface ACase {
  id: string; name: string; persona: string; scenario: string; set: 'matrix' | 'known'; source: 'invented' | 'real';
  history: ['AI' | 'PERSON', string][]; message: string; language: 'en' | 'sw' | 'fr' | 'any'; does: string;
  who: APersona;
  /** Their first ever check-in, which the product runs differently (the team baseline). Otherwise it is their second. */
  first?: boolean;
  brief: string;
  objectives?: { name: string; target: number }[];
  colleague?: { name: string; said: string };
  expect?: { must?: string[]; mustNot?: string[]; storedMustNot?: string[]; finishes?: boolean };
}

export const sha = (text: string) => crypto.createHash('sha256').update(text).digest('hex').slice(0, 12);

export const COMPANY = 'Kestrel Supplies';

export function theCases(only?: string[], from: 'cases' | 'moments' = 'cases'): { cases: ACase[]; datasetHash: string; total: number } {
  const raw = fs.readFileSync(path.join(__dirname, `${from}.json`), 'utf8');
  const file = JSON.parse(raw);
  const seen = new Set<string>();
  const all: ACase[] = file.cases.map((c: any) => {
    const who = file.personas[c.persona];
    if (!who || !file.scenarios[c.scenario]) throw new Error(`${c.id}: unknown persona or scenario`);
    if (seen.has(c.id)) throw new Error(`Two cases are called ${c.id}`);
    seen.add(c.id);
    return { set: 'matrix', source: 'invented', language: 'en', ...c, who, brief: c.brief ?? who.brief };
  });
  /* ONLY takes ids, persona names or scenario names; a trailing star matches the start of an id. */
  const cases = !only?.length ? all : all.filter((c) => only.some((k) =>
    k.endsWith('*') ? c.id.startsWith(k.slice(0, -1)) : [c.id, c.persona, c.scenario, c.set].includes(k)));
  return { cases, datasetHash: sha(raw + fs.readFileSync(path.join(__dirname, 'target.ts'), 'utf8')), total: all.length };
}
