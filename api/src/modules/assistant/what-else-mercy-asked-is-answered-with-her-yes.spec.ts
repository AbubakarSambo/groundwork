import { theRestOfWhatWentAtOnce } from './a-message-is-carried';

/* D-243M (20-day run, day 02, retest 6): Mercy's "please tell Wanjiru the CRM export ... is broken ... Also, when is my next check-in?" was said
   back with "You also asked “When is my next check-in”, and I will come to that once you have answered this." Her "Yes, send it." sent it, and her
   question was answered only when she asked again. What else she asked is handed on once the message has gone on her yes, as when it goes at once. */
describe('what else Mercy asked beside her message is handed on with her yes', () => {
  function jobs(row: any) {
    const updates: any[] = [];
    return { updates, prisma: { persistentJob: { findMany: async () => [row], update: async (a: any) => { updates.push(a); return {}; } } } };
  }

  it('hands back "When is my next check-in" once the message went on her yes, and takes it off the message', async () => {
    const k = jobs({ id: 'j1', kind: 'carry:1', state: 'done', createdAt: new Date(), details: { rest: 'When is my next check-in?' } });
    expect(await theRestOfWhatWentAtOnce(k.prisma, 'org', 'u-mercy')).toBe('When is my next check-in?');
    expect(k.updates[0].data.details.rest).toBeNull();
  });

  /* CHANGED (VM-01, 29 December 2026): what else she asked beside the message itself is answered in the same reply and never kept on it, so a
     message still waiting holds nothing to hand back. Only what she said beside her yes is kept. */
  it('hands back nothing while the message still waits for her yes', async () => {
    const k = jobs({ id: 'j1', kind: 'carry:1', state: 'proposed', createdAt: new Date(), details: {} });
    expect(await theRestOfWhatWentAtOnce(k.prisma, 'org', 'u-mercy')).toBeNull();
  });
});
