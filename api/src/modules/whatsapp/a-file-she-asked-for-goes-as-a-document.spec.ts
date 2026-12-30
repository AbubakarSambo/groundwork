import { WhatsAppService } from './whatsapp.service';
import { startRecorder } from '../../../journey/sweep/recorder';

/**
 * A FILE SHE ASKED FOR GOES AS A WHATSAPP DOCUMENT (Halden quarter test, fix-plan-round-2, change C). Twelve report requests made no file, and
 * nothing could send one on WhatsApp. The file is uploaded to Meta's media, then a document message carries its id, its name and one line
 * saying what it is, through the one door. Here Meta is the local recorder the test bed runs, so the file can be fetched back and opened.
 */
const PORT = 4791;

function aService(open = true): any {
  const config: any = { get: (k: string) => ({ 'whatsapp.graphBaseUrl': `http://127.0.0.1:${PORT}/graph`, 'whatsapp.accessToken': 'test-token', 'whatsapp.phoneNumberId': '555', 'whatsapp.enabled': true })[k] };
  const prisma: any = { whatsAppConnection: { findUnique: async () => null } };
  const s: any = new WhatsAppService(config, prisma);
  s.logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };
  s.heldFor = async () => null;
  s.ours = async () => ({ phoneNumberId: '555', accessToken: 'test-token' });
  s.isEnabled = async () => true;
  s.lastWroteOn = async () => (open ? new Date() : new Date(Date.now() - 3 * 24 * 60 * 60 * 1000));
  s.writeItDown = jest.fn(async () => undefined);
  s.counted = async (_o: any, r: any) => r;
  return s;
}

describe('a file she asked for, on WhatsApp', () => {
  let server: any;
  beforeAll(async () => { server = await startRecorder(PORT); });
  afterAll(() => new Promise((ok) => server.close(ok)));

  it('is uploaded, then sent as a document with one line saying what it is, and the recorder keeps the file so it can be opened', async () => {
    const XLSX = require('xlsx');
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Route', 'Planned'], ['Ikeja', 1200]]), 'Deliveries');
    const content = XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    const mark = (await (await fetch(`http://127.0.0.1:${PORT}/_mark`)).json()).mark;
    const r = await aService().sendFileOn('ours', 'org-1', '+2348000000001', { filename: 'Exception report.xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', content }, 'Your report "Exception report", as an Excel file.', { kind: 'report-on-request' });
    expect(r.sent).toBe(true);
    const sent = await (await fetch(`http://127.0.0.1:${PORT}/_sent?to=%2B2348000000001&since=${mark}`)).json();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ kind: 'document', text: 'Your report "Exception report", as an Excel file.', file: { filename: 'Exception report.xlsx', size: content.length } });
    const back = Buffer.from(await (await fetch(`http://127.0.0.1:${PORT}/file/${sent[0].file.id}`)).arrayBuffer());
    expect(back.equals(content)).toBe(true);
    expect(XLSX.utils.sheet_to_json(XLSX.read(back, { type: 'buffer' }).Sheets.Deliveries)).toEqual([{ Route: 'Ikeja', Planned: 1200 }]);
  });

  it('outside the 24 hours nothing is sent, and the record says why', async () => {
    const s = aService(false);
    const mark = (await (await fetch(`http://127.0.0.1:${PORT}/_mark`)).json()).mark;
    const r = await s.sendFileOn('ours', 'org-1', '+2348000000002', { filename: 'a.pdf', contentType: 'application/pdf', content: Buffer.from('%PDF-1.4') }, 'Your report, as a PDF.', { kind: 'report-on-request' });
    expect(r.sent).toBe(false);
    expect(await (await fetch(`http://127.0.0.1:${PORT}/_sent?since=${mark}`)).json()).toEqual([]);
    expect(s.writeItDown).toHaveBeenCalledWith('org-1', '+2348000000002', expect.objectContaining({ sent: false }), expect.anything());
  });
});
