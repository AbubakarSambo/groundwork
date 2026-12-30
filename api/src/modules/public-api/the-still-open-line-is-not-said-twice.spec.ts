import { WhatsAppForAnOrganisationService } from './whatsapp-for-an-organisation.service';

/* W13 (10 December 2026): "what check-ins do I have here?" listed her check-in, then a second line said it was still open. */
describe('the still-open line after an Ask answer', () => {
  const svc = Object.create(WhatsAppForAnOrganisationService.prototype) as any;
  svc.prisma = { whatsAppSend: { findFirst: jest.fn(async () => null), create: jest.fn(async () => ({})) } };
  const current = { id: 'c1', label: 'Ward handover, weekly', status: 'NOT_STARTED' };

  it('is not added when the answer already names the check-in', async () => {
    expect(await svc.sayOnceADayThatItIsStillOpen(current, 'o1', '+254700000001', null, 'Your check-in for Ward handover, weekly is open now.')).toBe('');
  });

  it('is still added, once a day, after an answer about something else', async () => {
    expect(await svc.sayOnceADayThatItIsStillOpen(current, 'o1', '+254700000002', null, 'Nobody in your team is off next week.')).toContain('Your check-in for Ward handover, weekly is still open.');
  });
});
