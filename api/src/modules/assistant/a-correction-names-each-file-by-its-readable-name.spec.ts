import { theCorrectionAsked, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';
import { AssistantService } from './assistant.service';

/*
 * THE CHECK OF A CORRECTION NAMES EACH FILE BY ITS READABLE NAME (the 21 December demo run, F1.10). Tunde was told "I checked photo sent on
 * 4 January.jpeg": the file went to the check by the name it was stored under, so the reply said it back that way.
 */
describe('the check of a correction names each file by its readable name', () => {
  it('the check is handed each file by the name every other reader gives it, never the name it was stored under', async () => {
    const prisma: any = {
      organization: { findUnique: async () => ({ timezone: 'Africa/Lagos' }) },
      groundDocument: { findMany: async () => [
        { participantId: 'p-tunde', fileName: 'photo sent on 4 January.jpeg', createdAt: new Date('2027-01-04T09:26:00Z'), content: 'Ministry of Finance. 14 October 2026.', holds: { called: "photo of the ministry's letter about the spare parts" } },
        { participantId: 'p-tunde', fileName: 'packaging-application.pdf', createdAt: new Date('2027-01-04T09:20:00Z'), content: 'Application.', holds: null },
      ] },
      inboundForward: { findMany: async () => [] },
    };
    const svc = Object.create(AssistantService.prototype) as any;
    svc.prisma = prisma;
    const sent = await svc.whatTheySentGroundwork('org-1', 'u-tunde', ['p-tunde']);
    expect(sent.map((d: any) => d.name)).toEqual(["your photo of the ministry's letter about the spare parts, 4 January", 'packaging-application.pdf']);
    const record: WhatTheRecordHolds = { promises: [], lines: [], numbers: [], firstName: 'Tunde', documents: sent } as any;
    expect(theCorrectionAsked('The letter is dated 14 October 2026.', record)).not.toMatch(/\.jpeg|the file /);
  });
});
