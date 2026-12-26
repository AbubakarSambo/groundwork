import { sendTheDirectMorningTo } from './the-leads-daily-nudge';

/**
 * A MORNING IS WEIGHED ONCE (channels month, run 14, R14-13). A morning with nothing to say was not marked, so every quarter-hour sweep
 * from seven to midday read the lead's boards again, and with them the report: the same warning, every fifteen minutes, for a month.
 */
function aRecord() {
  const settings = new Map<string, any>();
  const anyTable = new Proxy({}, { get: () => async () => null });
  const prisma: any = new Proxy({
    platformSetting: {
      findUnique: async ({ where }: any) => (settings.has(where.key) ? { key: where.key, value: settings.get(where.key) } : null),
      create: async ({ data }: any) => { if (settings.has(data.key)) throw new Error('exists'); settings.set(data.key, data.value); return data; },
      update: async ({ where, data }: any) => { settings.set(where.key, data.value); return data; },
    },
  }, { get: (t: any, k) => (k in t ? t[k] : anyTable) });
  return { prisma, settings };
}

describe('the direct morning is weighed once a morning', () => {
  it('reads the board at the first sweep after seven and not at the sweeps after it', async () => {
    const { prisma } = aRecord();
    let reads = 0;
    const doors: any = {
      prisma,
      whatsapp: { sendFor: async () => ({ sent: false }) },
      email: {},
      boards: {} as any,
      frontendUrl: 'https://app.test',
      board: { get: async () => { reads++; return null; } },
    };
    const lead = { userId: 'u-amani', organizationId: 'org-1', grounds: [{ id: 'g-1', scenario: 'ACCOUNTABILITY_LOOP' }] };
    const user = { firstName: 'Amani', email: 'amani@example.test' };
    for (const at of ['06:00', '06:15', '06:30', '08:45']) {
      await sendTheDirectMorningTo(doors, lead, user, new Date(`2027-01-12T${at}:00Z`), { onlyAt7: true });
    }
    expect(reads).toBe(1);
    /* The 9am sweep still reads it once more, for a lead the early one did not reach. */
    expect(await sendTheDirectMorningTo(doors, lead, user, new Date('2027-01-12T08:00:00Z'))).toBe('nothing');
    expect(reads).toBe(2);
    /* The next morning is a new morning. */
    await sendTheDirectMorningTo(doors, lead, user, new Date('2027-01-13T06:00:00Z'), { onlyAt7: true });
    expect(reads).toBe(3);
  });
});
