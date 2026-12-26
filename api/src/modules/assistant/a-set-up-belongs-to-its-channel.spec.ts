import { CHECK_IN_SETUP_KIND, theSetUpWaitingOn, stampedHere, NOTHING_YET } from './a-check-in-set-up-by-talking';
import { onWhatsApp, byEmail } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/**
 * A SET-UP DRAFT BELONGS TO ONE CONVERSATION ON ONE CHANNEL (20-day run day 02, D-200, D-208, D-185). Wanjiru corrected her set-up in Ask
 * ("No, not Faith. Put Aisha in her place."), and her WhatsApp turn overwrote it, so the next Ask say-back had Faith again and a check-in
 * for Brian she never asked for there. The fake database below answers the channel filter the way Postgres does, so what is read is what
 * a person on each channel would be said back.
 */
function aWorld(rows: any[]) {
  const matches = (r: any, where: any) =>
    (!where.state || r.state === where.state)
    && (!where.kind || r.kind === where.kind)
    && (!where.payload || r.payload?.[where.payload.path[0]] === where.payload.equals);
  return { assistantProposal: { findMany: jest.fn(async (q: any) => rows.filter((r) => matches(r, q.where))) } };
}

const onWhatsAppDraft = { id: 'wa', kind: CHECK_IN_SETUP_KIND, state: 'PARKED', summary: 'D2R Finance Fridays, led by Brian. Shall I open it?', payload: { ...NOTHING_YET, channel: 'whatsapp' } };
const inAskDraft = { id: 'ask', kind: CHECK_IN_SETUP_KIND, state: 'PARKED', summary: 'D2R release check with Aisha, until 31 March. Shall I open it?', payload: { ...NOTHING_YET, channel: 'web' } };
const unstampedOldDraft = { id: 'old', kind: CHECK_IN_SETUP_KIND, state: 'DROPPED', summary: 'Friday finance updates. Shall I open it?', payload: { ...NOTHING_YET, newOnes: [{ name: 'Friday finance updates', people: [] }] } };

describe('a set-up draft belongs to the channel it was started on', () => {
  it('Wanjiru in Ask reads only her Ask draft, never the WhatsApp one for Brian', async () => {
    const prisma = aWorld([onWhatsAppDraft, inAskDraft]);
    expect((await theSetUpWaitingOn(prisma, 'org', 'wanjiru'))?.summary).toBe(inAskDraft.summary);
  });

  it('on WhatsApp she reads only her WhatsApp draft', async () => {
    const prisma = aWorld([inAskDraft, onWhatsAppDraft]);
    expect((await onWhatsApp(() => theSetUpWaitingOn(prisma, 'org', 'wanjiru')))?.summary).toBe(onWhatsAppDraft.summary);
  });

  it('by email, neither draft is hers to answer', async () => {
    const prisma = aWorld([inAskDraft, onWhatsAppDraft]);
    expect(await byEmail(() => theSetUpWaitingOn(prisma, 'org', 'wanjiru'))).toBeNull();
  });

  it('Patrick’s old draft, set aside before drafts were stamped, never comes back into a new set-up', async () => {
    const prisma = aWorld([unstampedOldDraft]);
    expect(await onWhatsApp(() => theSetUpWaitingOn(prisma, 'org', 'patrick'))).toBeNull();
  });

  it('a draft is written stamped with the channel it was said on', async () => {
    expect((await onWhatsApp(async () => stampedHere(NOTHING_YET))).channel).toBe('whatsapp');
    expect(stampedHere(NOTHING_YET).channel).toBe('web');
  });
});
