import { AsyncLocalStorage } from 'async_hooks';
import { theChannel } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/**
 * A STEP WAITING FOR AN ANSWER IS ANSWERED ON THE DOOR IT WAS ASKED ON (20-day run, day 02, D-185 and D-176).
 *
 * Every say-back, draft and question Ask leaves waiting is an `AssistantProposal`, and every reader of what waits took the newest one for
 * the person, whichever door it was asked on. So Lilian's "No to the change for now" on WhatsApp stopped the set-up she was drafting by
 * email, and the email draft's question came back on WhatsApp; Wanjiru's target email was answered with the say-back of a WhatsApp draft.
 *
 * Some fifty places create or read a waiting step, so it is done here, beside the other rules on the database client: a step made while a
 * message is answered on WhatsApp or by email carries that door, and a read of what waits, made while answering on the other door, does not
 * see it. A step the product makes outside any door carries none and is seen everywhere, as before. Only the door is compared:
 * which step a message answers is still the model's reading.
 */
type Door = 'whatsapp' | 'email' | 'web';

/*
 * AND IN THE APP'S ASK, ITS OWN DOOR (B3; D-14-03, D-16-08). Only the phone and the mail carried a door, so a step said back on WhatsApp was
 * read in the app's Ask as waiting there: "I need 5,000,001 shillings for the workshop catering", typed in Ask, was filed as the answer to
 * a WhatsApp request still waiting for its category, and the new request was lost. A message answered in the app's Ask now runs inside
 * `askedInTheApp`, so a step it makes carries the door 'web', and what waits on the other doors is not read there. A step the product makes
 * outside any door (a job, a screen's own button) carries none and is seen everywhere, as before.
 */
const theApp = new AsyncLocalStorage<true>();
export function askedInTheApp<T>(fn: () => Promise<T>): Promise<T> {
  return theChannel() === 'web' ? theApp.run(true, fn) : fn();
}
const theDoorHere = (): Door | null => {
  const here = theChannel();
  if (here === 'whatsapp' || here === 'email') return here;
  return theApp.getStore() ? 'web' : null;
};

export function aWaitingStepCarriesItsDoor<P extends { model?: string; action: string; args?: any }>(params: P): P {
  if (params.model !== 'AssistantProposal' || params.action !== 'create' || !params.args?.data) return params;
  const here = theDoorHere();
  if (!here) return params;
  const data = params.args.data;
  const payload = data.payload && typeof data.payload === 'object' && !Array.isArray(data.payload) ? data.payload : {};
  if (payload.door) return params;
  return { ...params, args: { ...params.args, data: { ...data, payload: { ...payload, door: here } } } };
}

/** Whether a waiting step was asked on another door than the one a message is being answered on. Never, outside any door. */
export function askedOnTheOtherDoor(row: any): boolean {
  const here = theDoorHere();
  const its = row?.payload?.door;
  return !!here && !!its && its !== here;
}

/** The reads of what waits for the person, left without the steps asked on another door. */
export async function aWaitingStepIsReadOnItsDoor(params: { model?: string; action: string; args?: any }, next: (p: any) => Promise<any>): Promise<any> {
  const where = params.args?.where;
  const select = params.args?.select;
  const waits = params.model === 'AssistantProposal' && (params.action === 'findFirst' || params.action === 'findMany')
    && where && where.state === 'PARKED' && !where.id && (!select || select.payload);
  if (!waits || !theDoorHere()) return next(params);
  if (params.action === 'findMany') return ((await next(params)) ?? []).filter((r: any) => !askedOnTheOtherDoor(r));
  const rows: any[] = (await next({ ...params, action: 'findMany', args: { ...params.args, take: 25 } })) ?? [];
  return rows.find((r) => !askedOnTheOtherDoor(r)) ?? null;
}
