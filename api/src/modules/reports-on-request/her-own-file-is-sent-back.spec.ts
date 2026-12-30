import { ReportsOnRequestService } from './reports-on-request.service';

/**
 * HER OWN FILE IS SENT BACK, FROM WHERE IT IS KEPT (channels month, run 9, R9-31), AS ZAWADI READS IT ON WHATSAPP.
 *
 * She emailed kijani-spend-22-jan.csv on Friday 22 January, and on 11 February wrote "Send me the spending sheet I sent you the other Friday."
 * She read "I kept what it says, but not the file itself, so I cannot send it back", because the bytes were asked of the mail provider again
 * and it had none. Every file is now kept as it came (documents/a-file-as-it-came.ts) and is sent back from there, on the channel she asked on.
 * Only her own files are ever listed: a colleague's document in the same check-in is not hers to be sent.
 */
const ASKED = 'Send me the spending sheet I sent you the other Friday.';
const SHEET = Buffer.from('date,item,amount\n2027-01-22,fuel,12000\n');
const PHOTO = Buffer.from('a photo of the pump receipt');

function zawadi() {
  const kept: Record<string, Buffer> = { 'kf-sheet': SHEET, 'kf-photo': PHOTO, 'kf-juma': Buffer.from('juma') };
  const docs = [
    { id: 'd-photo', fileName: 'pump-receipt.jpg', mimeType: 'image/jpeg', createdAt: new Date('2027-02-03T10:00:00Z'), keptFileId: 'kf-photo', isConversation: false, by: 'u-zawadi' },
    { id: 'd-sheet', fileName: 'kijani-spend-22-jan.csv', mimeType: 'text/csv', createdAt: new Date('2027-01-22T12:41:00Z'), keptFileId: 'kf-sheet', isConversation: false, by: 'u-zawadi' },
    { id: 'd-juma', fileName: 'juma-spending.csv', mimeType: 'text/csv', createdAt: new Date('2027-02-05T10:00:00Z'), keptFileId: 'kf-juma', isConversation: false, by: 'u-juma' },
  ];
  const prisma: any = {
    user: { findUnique: async ({ where }: any) => (where.id === 'u-zawadi' ? { id: 'u-zawadi', role: 'MEMBER', email: 'zawadi@kijani.test', phoneNumber: '+254711200005' } : null) },
    person: { findFirst: async () => ({ phone: '+254711200005' }) },
    keptFile: { findUnique: async ({ where }: any) => (kept[where.id] ? { bytes: kept[where.id] } : null) },
    inboundForward: { findMany: async () => [
      { id: 'f-1', providerId: 'em-1', userId: 'u-zawadi', subject: 'Friday spending report', documentIds: ['d-sheet'], receivedAt: new Date('2027-01-22T12:40:00Z'),
        /* In her check-in, so the upload kept it, on the document the mail record names. */
        attachments: [{ id: 'a1', fileName: 'kijani-spend-22-jan.csv', mimeType: 'text/csv' }] },
    ] },
    groundDocument: { findMany: async ({ where }: any) => docs.filter((d) => d.by === where.participant.userId && d.keptFileId && !d.isConversation) },
    reportMaterial: { findMany: async () => [] },
    reportOnRequest: { findFirst: async () => null, findMany: async () => [], create: async ({ data }: any) => data },
  };
  const listed: string[] = [];
  const engine = {
    extract: async (_s: string, history: any[], schema: any) => {
      if (schema.name !== 'what_they_mean_about_the_report') return null;
      const content = String(history[0]?.content ?? '');
      const files = [...content.matchAll(/^(\d+)\. (.+)$/gm)];
      listed.push(...files.map((x) => x[2]));
      const fits = files.find((x) => /spend/i.test(x[2]) && /Friday/.test(x[2]));
      return { means: 'theirs', ...(fits ? { file: Number(fits[1]) } : {}) };
    },
  };
  const phone: { to: string; filename: string; content: Buffer }[] = [];
  const whatsapp: any = { lastWroteTo: async () => 'ours', sendFileOn: async (_v: string, _o: string, to: string, f: any) => { phone.push({ to, filename: f.filename, content: f.content }); return { sent: true }; } };
  /* The mail provider no longer has it, as in the run. */
  const mailClient: any = { attachment: async () => null, body: async () => null };
  const svc = new ReportsOnRequestService(prisma, {} as any, engine as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any, whatsapp, mailClient);
  return { svc, phone, listed };
}

describe('her own file is sent back from where it is kept (R9-31)', () => {
  it('the spending sheet she emailed on Friday 22 January goes back to her on WhatsApp, though the mail provider has nothing', async () => {
    const { svc, phone } = zawadi();
    const said = (await svc.start({ organizationId: 'org-kijani', userId: 'u-zawadi', message: ASKED, channel: 'whatsapp', replyTo: { phone: '+254711200005' } }))!.said;
    console.log(`ZAWADI ASKS FOR HER SPENDING SHEET BACK, AND READS\n${said}`);
    expect(said).toBe('Here is kijani-spend-22-jan.csv, which you emailed me on Friday 22 January 2027 with "Friday spending report".');
    expect(phone).toEqual([{ to: '+254711200005', filename: 'kijani-spend-22-jan.csv', content: SHEET }]);
  });

  it('what she can be sent is her own files only: the photo she sent in her check-in is on the list, a colleague\'s sheet never is, and the emailed sheet is listed once', async () => {
    const { svc, listed } = zawadi();
    await svc.start({ organizationId: 'org-kijani', userId: 'u-zawadi', message: ASKED, channel: 'whatsapp', replyTo: { phone: '+254711200005' } });
    expect(listed).toEqual([
      'pump-receipt.jpg, which you sent me on Wednesday 3 February 2027',
      'kijani-spend-22-jan.csv, which you emailed me on Friday 22 January 2027 with "Friday spending report"',
    ]);
  });
});

/*
 * A PHOTO SENT ON WHATSAPP WITH NO CHECK-IN OPEN (R9-31, the rest). Rehema sent a photo of the burst pipe on Tudor road while she was in no
 * check-in. It was read and passed where it was for, but only its words were kept. It is now kept in the same store, by the same writer, and
 * written on the one record of what she sent, so "send me back the photo I sent" sends it to her on WhatsApp.
 */
import { WhatsAppForAnOrganisationService } from '../public-api/whatsapp-for-an-organisation.service';

describe('a file sent on WhatsApp with no check-in open is kept and sent back (R9-31)', () => {
  const PIPE = Buffer.from('the photo of the burst pipe');

  function rehema() {
    const store: any[] = [];
    const forwards: any[] = [];
    const prisma: any = {
      keptFile: {
        upsert: async ({ where, create }: any) => { const k = where.organizationId_hash; const had = store.find((r) => r.organizationId === k.organizationId && r.hash === k.hash); if (had) return { id: had.id }; const r = { id: `kf-${store.length + 1}`, ...create }; store.push(r); return { id: r.id }; },
        findUnique: async ({ where }: any) => store.find((r) => r.id === where.id) ?? null,
      },
      person: { findFirst: async () => ({ phone: '+254711200004' }) },
      user: { findUnique: async () => ({ id: 'u-rehema', email: 'rehema@tumaini.test', phoneNumber: '+254711200004' }) },
      inboundForward: { create: async ({ data }: any) => { forwards.push({ id: `f-${forwards.length + 1}`, ...data }); return data; }, findMany: async ({ where }: any) => forwards.filter((f) => where.OR.some((o: any) => o.userId && f.userId === o.userId)) },
      groundDocument: { findMany: async () => [] },
      reportMaterial: { findMany: async () => [] },
      reportOnRequest: { findFirst: async () => null, findMany: async () => [], create: async ({ data }: any) => data },
    };
    return { prisma, store, forwards };
  }

  it('Rehema asks for her photo back on WhatsApp and it is sent to her there, from the one store', async () => {
    const { prisma, store, forwards } = rehema();
    const door: any = Object.create(WhatsAppForAnOrganisationService.prototype);
    door.prisma = prisma;
    door.logger = { warn: jest.fn(), log: jest.fn() };
    await door.keepWhatTheySentHere('org-t', 'p-rehema', 'u-rehema', { mediaId: 'wamid.1', fileName: 'photo sent on 6 February.jpg', caption: 'Burst pipe on Tudor road' }, { buffer: PIPE, mimeType: 'image/jpeg' }, 'A burst water pipe beside a road.');
    expect(store).toHaveLength(1);
    expect(forwards[0]).toMatchObject({ status: 'FILE_KEPT', toAddress: 'whatsapp', userId: 'u-rehema' });

    const phone: any[] = [];
    const whatsapp: any = { lastWroteTo: async () => 'ours', sendFileOn: async (_v: string, _o: string, to: string, f: any) => { phone.push({ to, filename: f.filename, content: f.content }); return { sent: true }; } };
    const engine = { extract: async (_s: string, _h: any[], schema: any) => (schema.name === 'what_they_mean_about_the_report' ? { means: 'theirs', file: 1 } : null) };
    const svc = new ReportsOnRequestService(prisma, {} as any, engine as any, { getActive: async () => null } as any, null as any, { sendTheYearEndFiles: async () => 'sent' } as any, whatsapp, { attachment: async () => null, body: async () => null } as any);
    const said = (await svc.start({ organizationId: 'org-t', userId: 'u-rehema', message: 'Send me back the photo of the pipe I sent you.', channel: 'whatsapp', replyTo: { phone: '+254711200004' } }))!.said;
    console.log(`REHEMA ASKS FOR HER PHOTO BACK, AND READS\n${said}`);
    expect(said).toMatch(/^Here is photo sent on 6 February\.jpg, which you sent me on WhatsApp on /);
    expect(phone).toEqual([{ to: '+254711200004', filename: 'photo sent on 6 February.jpg', content: PIPE }]);
  });

  it('a photo whose words held an account number is not kept, and nothing is written', async () => {
    const { prisma, store, forwards } = rehema();
    const door: any = Object.create(WhatsAppForAnOrganisationService.prototype);
    door.prisma = prisma;
    door.logger = { warn: jest.fn(), log: jest.fn() };
    const { HIDDEN } = await import('../documents/bank-details-are-never-kept');
    await door.keepWhatTheySentHere('org-t', 'p-rehema', 'u-rehema', { mediaId: 'wamid.2', fileName: 'slip.jpg', caption: '' }, { buffer: PIPE, mimeType: 'image/jpeg' }, `Pay to ${HIDDEN.account}`);
    expect(store).toHaveLength(0);
    expect(forwards).toHaveLength(0);
  });
});
