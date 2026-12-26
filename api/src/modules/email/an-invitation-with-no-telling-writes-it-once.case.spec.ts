import { EmailService } from './email.service';
import { theTellingInForce } from '../grounds/the-telling-in-force';

/**
 * SAIDA'S INVITATION SAYS WHAT THE CHECK-IN IS FOR (20-day run, retest 16, D-08-R16-01). A data step cleared what the people in R9-08 are told,
 * and her invitation then read "Hi Saida, Amani invited you to the R9-08 Shela Dunes brochure check-in. About ten minutes every Thursday ..."
 * with nothing on what it is about. The read writes the short version again, once, through the one writer, and serves that. Never the brief.
 */
const BRIEF = 'Track how many of the 16 pages of the Shela Dunes brochure are finished, what each page still needs, and who is waiting on whom.\n\nAsked what the questions should focus on, Amani said "Saida is slow with the map".';
const TOLD = 'Each Thursday you say how many pages of the Shela Dunes brochure are finished, and what each page still needs.';

function theBed(told: string | null) {
  const row: any = { id: 'g-r908', label: 'R9-08 Shela Dunes brochure', toldToParticipants: told, brief: BRIEF, scenario: 'TEAM_UPDATES', startedFrom: null, cadence: 'WEEKLY' };
  const writes: any[] = [];
  const prisma: any = {
    ground: {
      findUnique: async () => row,
      updateMany: async (q: any) => { writes.push(q); if (!String(row.toldToParticipants ?? '').trim()) row.toldToParticipants = q.data.toldToParticipants; return { count: 1 }; },
    },
    groundParticipant: { findMany: async () => [], findUnique: async () => ({ nameGiven: 'Saida Omar', user: null }) },
    user: { findFirst: async () => ({ firstName: 'Saida', lastName: 'Omar' }) },
  };
  const asked: string[] = [];
  const anthropic = { respond: async (_s: string, h: any[]) => { asked.push(String(h[0]?.content ?? '')); return TOLD; } };
  return { row, writes, prisma, anthropic, asked };
}

function theMailbox(bed: ReturnType<typeof theBed>) {
  const svc = Object.create(EmailService.prototype) as any;
  const sent: { to: string; subject: string; html: string }[] = [];
  svc.prisma = bed.prisma;
  svc.anthropic = bed.anthropic;
  svc.frontendUrl = 'https://myground.work';
  svc.layout = (h: string) => h;
  svc.theWhatsAppLine = async () => '';
  svc.theWayToStopBeingChased = async () => '';
  svc.whatHappensWhenTheyJoin = async () => '';
  svc.sendEmail = async (m: any) => { sent.push(m); return undefined; };
  return { svc, sent };
}

describe('an invitation to a check-in whose short version was cleared, as Saida reads it', () => {
  it('says what the check-in is for, in the words written for the people in it', async () => {
    const bed = theBed(null);
    const { svc, sent } = theMailbox(bed);
    await svc.sendParticipantInvite('saida@shela.test', 'Amani', 'R9-08 Shela Dunes brochure', 't', undefined, { kind: 'PARTICIPANT_INVITE', groundId: 'g-r908', participantId: 'p-saida' });
    const text = sent[0].html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    console.log(`WHAT SAIDA READS\n${text}`);
    expect(text).toContain(TOLD);
  });

  it('never carries the brief, nor the lead\'s words about her', async () => {
    const bed = theBed(null);
    const { svc, sent } = theMailbox(bed);
    await svc.sendParticipantInvite('saida@shela.test', 'Amani', 'R9-08 Shela Dunes brochure', 't', undefined, { kind: 'PARTICIPANT_INVITE', groundId: 'g-r908', participantId: 'p-saida' });
    expect(sent[0].html).not.toContain('Track how many');
    expect(sent[0].html).not.toContain('slow with the map');
    /* And the writer was never handed the setup answers. */
    expect(bed.asked.join(' ')).not.toContain('slow with the map');
  });

  it('writes it once, where it is still empty, and the next read serves the stored one', async () => {
    const bed = theBed('');
    expect(await theTellingInForce(bed.prisma, bed.anthropic, 'g-r908')).toBe(TOLD);
    expect(bed.writes).toHaveLength(1);
    expect(JSON.stringify(bed.writes[0].where)).toContain('"toldToParticipants":null');
    expect(await theTellingInForce(bed.prisma, bed.anthropic, 'g-r908')).toBe(TOLD);
    expect(bed.asked).toHaveLength(1);
  });

  it('the anchor team is still told nothing from the lead\'s own conversation', async () => {
    const bed = theBed(null);
    bed.row.startedFrom = 'anchor';
    expect(await theTellingInForce(bed.prisma, bed.anthropic, 'g-r908')).toBeNull();
    expect(bed.asked).toHaveLength(0);
  });
});
