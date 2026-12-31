/**
 * WHAT A MESSAGE MEANS FOR THE EQUIPMENT LIST (the Brightwater demo). Tunde, named to look after equipment, wrote "Zainab has a Dell laptop, Hauwa
 * has an HP laptop, and Daniel has a Canon camera." and nothing was added, because only the stock list could be kept by talking. The model reads
 * every thing the message names beside the list as it stands; the suite's own service writes each (EquipmentService.applyEquipment).
 */
type Extract = (prompt: string, history: { role: 'user'; content: string }[], tool: any, opts?: any) => Promise<any>;

/** `holder` is the name as they wrote it, null when nobody has it any more, and left out when they did not say. */
export interface AnEquipmentChange { id: string | null; name: string; holder?: string | null; condition?: string }
export interface AnEquipmentChangeDone { name: string; isNew: boolean; holder: string | null; condition: string | null; notPlaced: { holder: string; several: string[] | null } | null }

export const EQUIPMENT_PROMPT = `Somebody who looks after an office's equipment wrote to Groundwork, their office assistant. Read what they wrote beside the equipment list as it stands, and give every thing they put on the list or change on it, one entry for each thing, in their order. Leave none out, however many there are.

For each, give item as the number of the thing on the list it is about, or leave item empty when it is a new thing. A thing is on the list already only when they mean that very thing, such as one handed on or given back; another laptop of the same make for another person is new. Give name as a short name for it with a capital first letter, without who has it, such as "Dell laptop". Give holder as the person who has it now, by name as they wrote it, or the writer's own name when they say they have it themselves; say given_back as true when nobody has it any more. Give condition only when they say what state it is in. A question, or a message that puts nothing on the list and changes nothing, has no entries.`;

export const EQUIPMENT_SCHEMA = {
  name: 'what_it_means_for_the_equipment',
  description: 'Every thing the message puts on the equipment list or changes on it.',
  input_schema: {
    type: 'object',
    properties: {
      things: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            item: { type: 'integer', description: 'The number of the thing on the list, or leave it out for a new one.' },
            name: { type: 'string' },
            holder: { type: 'string' },
            given_back: { type: 'boolean' },
            condition: { type: 'string' },
          },
          required: ['name'],
        },
      },
    },
    required: ['things'],
  },
};

export async function readWhatTheEquipmentSays(extract: Extract | undefined, list: { id: string; name: string; holder: string | null; condition: string | null }[], words: string, writer: string | null): Promise<AnEquipmentChange[]> {
  if (typeof extract !== 'function') return [];
  const content = [
    list.length ? 'The equipment list now:' : 'The equipment list is empty.',
    ...list.map((i, n) => `${n + 1}. ${i.name}, ${i.holder ? `with ${i.holder}` : 'with nobody'}${i.condition ? `, ${i.condition}` : ''}`),
    '',
    ...(writer ? [`The writer is ${writer}.`] : []),
    `What they wrote: "${String(words ?? '').slice(0, 6000)}"`,
  ].join('\n');
  const raw = await extract(EQUIPMENT_PROMPT, [{ role: 'user', content }], EQUIPMENT_SCHEMA, { thinkingBudget: 512 }).catch(() => null);
  const said = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
  return (Array.isArray(raw?.things) ? raw.things : []).flatMap((t: any): AnEquipmentChange[] => {
    const on = Number.isInteger(t?.item) ? list[t.item - 1] : undefined;
    const name = on?.name ?? said(t?.name).slice(0, 110);
    if (!name) return [];
    return [{ id: on?.id ?? null, name, ...(t.given_back === true ? { holder: null } : said(t.holder) ? { holder: said(t.holder) } : {}), ...(said(t.condition) ? { condition: said(t.condition) } : {}) }];
  });
}

/** Said from what was written, one full sentence for each thing, so a line read wrongly is put right in the next message. */
export function whatWasDoneToTheEquipmentSaid(done: AnEquipmentChangeDone[]): string {
  const lines = done.map((d) => {
    const with_ = d.holder ? `${d.holder} has it` : 'nobody is down as having it';
    const state = d.condition ? ` Its condition is noted as “${d.condition}”.` : '';
    const who = !d.notPlaced ? ''
      : d.notPlaced.several ? ` I found more than one ${d.notPlaced.holder}, so tell me which one has it, with their full name.`
        : ` I could not find ${d.notPlaced.holder} among the people in your organisation, so tell me their name as it is on the People page.`;
    return `${d.name} is ${d.isNew ? 'now on' : 'changed on'} the equipment list, and ${with_}.${state}${who}`;
  });
  return `Done. ${lines.join('\n')}`;
}

export const NOT_READ_FOR_THE_EQUIPMENT = 'I could not tell which thing that is about, so nothing on the equipment list has changed. Say it like “Grace has a Dell laptop”. The whole list is under Equipment in Suites.';
export const ONLY_WHO_LOOKS_AFTER_IT = (keeper: string | null) => `${keeper ? `${keeper} looks after the equipment list, so please tell ${keeper.split(' ')[0]}, or ask an admin.` : 'Only an admin looks after the equipment list here, so please tell one of your admins.'} Nothing on the list has changed.`;
