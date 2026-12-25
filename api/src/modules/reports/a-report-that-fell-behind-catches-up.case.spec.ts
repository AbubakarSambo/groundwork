import { ReportsService } from './reports.service';

/**
 * A REPORT THAT FELL BEHIND THE RECORD, AND THE SWEEP THAT CATCHES IT UP.
 *
 * Synthesis runs on every completion, so a report is normally as current as the record. It is not always: a synthesis that throws leaves the
 * PREVIOUS report standing, and on the IDEC check-in the same people kept answering and sending documents after 14 November, so a sweep that
 * counted people who had answered never saw anything new, and the report Ebele read stayed the one of 14 November (Halden round 3, group 15;
 * R75).
 *
 * Changed in group 15, and why: this spec pinned the answer-count trigger (more people answered than the report read). That trigger is
 * what R75 replaced. The sweep now writes a report again when its check-in's newest record entry or newest document is later than the
 * report (`builtAt`). A report written before the column is left alone, as the old sweep left its own null alone, so a deploy does not write
 * every old report at once; its next synthesis sets the column. Opening a report never writes it: see the last case of
 * opening-a-report-asks-no-model.spec.ts.
 */
const BUILT = new Date('2026-11-14T16:00:00Z');

function makeService(reports: any[], newer: { lines?: Record<string, Date[]>; documents?: Record<string, Date[]> } = {}) {
  const synthesised: string[] = [];
  const after = (rows: Date[] | undefined, gt: Date) => ((rows ?? []).some((d) => d.getTime() > gt.getTime()) ? { id: 'x' } : null);
  const prisma: any = {
    report: { findMany: jest.fn(async () => reports) },
    recordEntry: { findFirst: jest.fn(async ({ where }: any) => after(newer.lines?.[where.participant.groundId], where.OR[0].createdAt.gt)) },
    groundDocument: { findFirst: jest.fn(async ({ where }: any) => after(newer.documents?.[where.groundId], where.createdAt.gt)) },
  };
  const service = new ReportsService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, { tell: async () => [] } as any);
  jest.spyOn(service, 'synthesize').mockImplementation(async (id: string) => {
    synthesised.push(id);
    return undefined as any;
  });
  return { service, synthesised, prisma };
}

describe('the sweep that catches a report up with its record', () => {
  it('writes the report again when a document came in after it was written', async () => {
    const { service, synthesised } = makeService(
      [{ groundId: 'idec', builtAt: BUILT, updatedAt: BUILT }],
      { documents: { idec: [new Date('2026-11-28T09:00:00Z')] } },
    );
    await service.catchUpReportsLeftBehind();
    expect(synthesised).toEqual(['idec']);
  });

  it('writes the report again when a line came onto the record after it was written, though nobody new answered', async () => {
    const { service, synthesised } = makeService(
      [{ groundId: 'idec', builtAt: BUILT, updatedAt: BUILT }],
      { lines: { idec: [new Date('2026-11-21T10:00:00Z')] } },
    );
    await service.catchUpReportsLeftBehind();
    expect(synthesised).toEqual(['idec']);
  });

  it('leaves a report alone when nothing on its record is newer than it', async () => {
    const { service, synthesised } = makeService(
      [{ groundId: 'idec', builtAt: BUILT, updatedAt: BUILT }],
      { lines: { idec: [new Date('2026-11-14T10:00:00Z')] }, documents: { idec: [new Date('2026-11-13T09:00:00Z')] } },
    );
    await service.catchUpReportsLeftBehind();
    expect(synthesised).toEqual([]);
  });

  it('never touches a report written before builtAt existed, so a deploy does not write every old report at once', async () => {
    const { service, synthesised, prisma } = makeService(
      [{ groundId: 'old', builtAt: null, updatedAt: BUILT }, { groundId: 'older', builtAt: undefined, updatedAt: BUILT }],
      { documents: { old: [new Date('2026-11-20T09:00:00Z')], older: [new Date('2026-11-20T09:00:00Z')] } },
    );
    await service.catchUpReportsLeftBehind();
    expect(synthesised).toEqual([]);
    expect(prisma.groundDocument.findFirst).not.toHaveBeenCalled();
  });

  it("asks only about the check-in's own record: its people's lines and its documents", async () => {
    const { service, prisma } = makeService([{ groundId: 'idec', builtAt: BUILT, updatedAt: BUILT }]);
    await service.catchUpReportsLeftBehind();
    /* Changed 6 December (R7-13): the lines a report reads, of people still in it, and a line in a check-in closed after the report (the
       OR since 32b701152, which this case had not caught up with). Somebody who has left is never read, so never makes it stale. */
    expect(prisma.recordEntry.findFirst.mock.calls[0][0].where).toEqual({ participant: { groundId: 'idec', leftAt: null }, OR: [{ createdAt: { gt: BUILT } }, { checkIn: { completedAt: { gt: BUILT } } }] });
    expect(prisma.groundDocument.findFirst.mock.calls[0][0].where).toEqual({ groundId: 'idec', createdAt: { gt: BUILT } });
  });

  it('carries on down the list when one ground fails', async () => {
    const { service, synthesised } = makeService(
      [{ groundId: 'g1', builtAt: BUILT, updatedAt: BUILT }, { groundId: 'g2', builtAt: BUILT, updatedAt: BUILT }],
      { documents: { g1: [new Date('2026-11-20T09:00:00Z')], g2: [new Date('2026-11-20T09:00:00Z')] } },
    );
    (service.synthesize as jest.Mock).mockImplementationOnce(async () => {
      throw new Error('the model returned prose');
    });
    await expect(service.catchUpReportsLeftBehind()).resolves.toBeUndefined();
    expect(synthesised).toEqual(['g2']);
  });

  it('says nothing and throws nothing when the read itself fails', async () => {
    const { service } = makeService([]);
    (service as any).prisma.report.findMany = jest.fn(async () => {
      throw new Error('the database is not there');
    });
    await expect(service.catchUpReportsLeftBehind()).resolves.toBeUndefined();
  });

  it('only looks at grounds that are still running', async () => {
    const { service, prisma } = makeService([]);
    await service.catchUpReportsLeftBehind();
    const where = (prisma.report.findMany as jest.Mock).mock.calls[0][0].where;
    expect(where.ground.status.notIn).toEqual(expect.arrayContaining(['CLOSED', 'RESOLVED']));
  });
});
