import { A_FIRST_CONVERSATION } from './somebody-new-writes.service';

/**
 * CHANNELS MONTH, RUN 14, R14-1. Daudi wrote "Ok. What do I do now?" and got four set-up questions at once: his name, his email address,
 * his own work or an organisation, and the organisation's name. Later he was asked "own work or organisation?" again. The first conversation
 * gives one step from what he needs, asks for details only when they are needed, and takes it as his own work unless he speaks of a team.
 */
describe('what the first conversation is told, on WhatsApp and by email', () => {
  for (const channel of ['whatsapp', 'email'] as const) {
    const prompt = A_FIRST_CONVERSATION(channel, 'Monday 11 January 2027', null);
    it(`${channel}: it never asks whether it is for their own work or an organisation`, () => {
      expect(prompt).not.toMatch(/you need their name, (?:their email address, )?and whether this is for their own work or for an organisation/);
      expect(prompt).toContain('never ask whether it is for their own work or for an organisation');
      expect(prompt).toContain('It is for their own work unless they speak of a team, colleagues or an organisation');
    });
    it(`${channel}: "what do I do now?" gets one step, and one thing at a time`, () => {
      expect(prompt).toContain('never more than one thing at a time');
      expect(prompt).toContain('"Tell me one thing you need to keep on top of this week, and I will start keeping track of it."');
    });
  }
});
