import { hoursSaidBack, readHours } from './hours-said-in-chat';
import { inTheOrganisationsDay } from '../../common/the-organisations-own-day';
import { AssistantService } from '../assistant/assistant.service';

/*
 * D-15-R4-01 and D-15-03 (20-day run, day 15). Nia's "please record an hour and a quarter for me today on the Volta Cement audit planning"
 * was said back as "1 hour", and "two and a half hours" was not read at all. Her "No, it was 1 hour 15 minutes, not 1 hour." went to the
 * correction check, which asked her for outside proof of her own hours. The time is the model's reading of her words; a change said in the
 * reply to the say-back is said back again for her yes.
 */
const TODAY = new Date('2027-01-15T09:00:00Z');
const CLIENTS = ['Volta Cement Ltd', 'Ashanti Cocoa Exporters'];

describe('hours written in words', () => {
  it('"an hour and a quarter" is 1 hour 15 minutes, as the model read it', () => {
    expect(readHours('please record an hour and a quarter for me today on the Volta Cement audit planning', CLIENTS, TODAY, 1.25))
      .toEqual({ kind: 'ok', said: { onDay: '2027-01-15', entries: [{ client: 'Volta Cement Ltd', hours: 1.25 }] } });
  });
  it('"two and a half hours", which the rules find no amount in, is read from the model', () => {
    expect(readHours('Log two and a half hours on Ashanti Cocoa yesterday', CLIENTS, TODAY, 2.5))
      .toEqual({ kind: 'ok', said: { onDay: '2027-01-14', entries: [{ client: 'Ashanti Cocoa Exporters', hours: 2.5 }] } });
  });
  it('with no model reading, the rules read as before', () => {
    expect(readHours('I did 6 hours on Volta Cement Ltd today', CLIENTS, TODAY)).toEqual({ kind: 'ok', said: { onDay: '2027-01-15', entries: [{ client: 'Volta Cement Ltd', hours: 6 }] } });
  });
  it('"today" is the organisation\'s own day: 23:04 UTC on Friday is Saturday in Nairobi (D-15-R30-01)', () => {
    const late = new Date('2027-01-22T23:04:00Z');
    expect(inTheOrganisationsDay('Africa/Nairobi', () => readHours('I did 2 hours on Volta Cement Ltd today', CLIENTS, late)))
      .toEqual({ kind: 'ok', said: { onDay: '2027-01-23', entries: [{ client: 'Volta Cement Ltd', hours: 2 }] } });
  });
});

describe('hours on two days in one message (the Brightwater demo, 30 December)', () => {
  const STUDY = ['Cold Storage Market Study', ...CLIENTS];
  it('one project named once is every amount\'s, each on its own day, and both are said back', () => {
    const read = readHours('I worked 6 hours on the Cold Storage Market Study on Monday and 5 hours on Tuesday.', STUDY, TODAY);
    expect(read).toEqual({ kind: 'ok', said: { onDay: '2027-01-11', entries: [
      { client: 'Cold Storage Market Study', hours: 6, onDay: '2027-01-11' }, { client: 'Cold Storage Market Study', hours: 5, onDay: '2027-01-12' },
    ] } });
    expect(hoursSaidBack((read as any).said, 'Zuri')).toBe('Shall I log 6 hours on Cold Storage Market Study for Monday 11 January and 5 hours on Cold Storage Market Study for Tuesday 12 January and send it to Zuri to approve?');
  });
  it('a second project we do not know is still asked about, never put on the first', () => {
    expect(readHours('I worked 6 hours on the Cold Storage Market Study on Monday and 5 hours on the Harbour Survey on Tuesday.', STUDY, TODAY))
      .toMatchObject({ kind: 'ask', say: expect.stringMatching(/^Which project or client was 5 hours on\?/) });
  });
  it('two projects on one day stay on that day, and two days for one amount are asked about', () => {
    expect(readHours('Yesterday I did 3 hours on Volta Cement Ltd and 2 hours on Ashanti Cocoa Exporters', STUDY, TODAY))
      .toEqual({ kind: 'ok', said: { onDay: '2027-01-14', entries: [{ client: 'Volta Cement Ltd', hours: 3 }, { client: 'Ashanti Cocoa Exporters', hours: 2 }] } });
    expect(readHours('I did 6 hours on Volta Cement Ltd on Monday and Tuesday', STUDY, TODAY)).toMatchObject({ kind: 'ask', say: expect.stringMatching(/^Which day was that\?/) });
  });
});

describe('a change to the hours in the reply to their say-back', () => {
  it('is said back again with the new time, and nothing is kept before the yes', async () => {
    const s: any = Object.create(AssistantService.prototype);
    const made: any[] = [];
    const states: string[] = [];
    s.prisma = { assistantProposal: { update: async (a: any) => { states.push(a.data.state); return {}; }, create: async (a: any) => { made.push(a.data); return { id: 'p2' }; } } };
    s.timeSheets = { forChat: async () => ({ clients: CLIENTS, approverFirstName: 'Zuri' }) };
    s.theDraftOf = async () => ({ hours: 1.25 });
    const parked = { id: 'p1', kind: 'hours_entry', summary: 'Shall I log 1 hour on Volta Cement Ltd for Friday 15 January and send it to Zuri to approve?', payload: { onDay: '2027-01-15', entries: [{ client: 'Volta Cement Ltd', hours: 1 }] } };
    const r = await s.resolveParked('org', 'p-nia', 'x-nia', parked, 'No, it was 1 hour 15 minutes, not 1 hour.', { userId: 'u-nia' });
    expect(states).toEqual(['DROPPED']);
    expect(r.blocks[0].body).toBe('Shall I log 1 hour 15 minutes on Volta Cement Ltd for Friday 15 January and send it to Zuri to approve?');
    expect(made[0]).toMatchObject({ kind: 'hours_entry', payload: { onDay: '2027-01-15', entries: [{ client: 'Volta Cement Ltd', hours: 1.25 }] } });
  });
});
