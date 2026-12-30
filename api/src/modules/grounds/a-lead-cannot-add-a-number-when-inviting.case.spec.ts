import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ValidationPipe, BadRequestException } from '@nestjs/common';
import { AddParticipantDto } from './dto/add-participant.dto';

/**
 * ONE WRITER FOR A NUMBER (until 19 December 2026 the invitation carried none; see the change note below). Decision 106 item 6 ("Leads cannot add numbers when
 * inviting") was replaced by Hafsah on 30 October 2026: "phone numbers are always shown and editable,
 * whether WhatsApp is on or off ... adding people, People and setup, and joining". The add form now asks
 * for a phone number, and it goes through the one writer for a lead's number, PATCH
 * /grounds/:id/participants/:participantId/whatsapp-number (the-lead-adds-a-whatsapp-number.ts), right
 * after the add, and inside the setup's save. So the add's own fields stay as they were, with no number,
 * and the API's pipe still refuses one sent with them: one way in for a number, not two.
 */
const PIPE = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });

const withoutComments = (t: string): string => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('a lead inviting somebody', () => {
  /*
   * CHANGED 20 December 2026 (the 19 December demo run, issue 5, 10e6b3b14). A person known only by their number was added, and their number
   * was kept after the invitation, so the invitation had nothing to go on and nothing reached them. The invitation now carries their number,
   * and addParticipant keeps it first, through the same one writer for a lead's number (theLeadAddsAWhatsAppNumber), before the invitation
   * goes. So there is still one writer for a number; the invitation is one more door to it. These two tests pinned the old "no number on the
   * invitation" and now prove the new shape: one field, named phone, and kept only through the one writer.
   */
  it('can send a number with the invitation, in one field named phone, and no other name for a number', async () => {
    const ok: any = await PIPE.transform({ email: 'amani@kito.test', phone: '+254700000001' }, { type: 'body', metatype: AddParticipantDto });
    expect(ok.phone).toBe('+254700000001');
    const err: any = await PIPE.transform({ email: 'amani@kito.test', whatsapp: '+254700000001' }, { type: 'body', metatype: AddParticipantDto }).catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(JSON.stringify(err.getResponse())).toContain('property whatsapp should not exist');
  });

  it('the number on the invitation is kept only through the one writer for a lead\'s number, before the invitation goes', () => {
    const src = withoutComments(readFileSync(join(__dirname, 'dto', 'add-participant.dto.ts'), 'utf8'));
    expect([...src.matchAll(/\b(phone|phoneNumber|whatsapp|mobile)\w*\??\s*:/gi)].map((m) => m[0].replace(/\W/g, ''))).toEqual(['phone']);
    const service = withoutComments(readFileSync(join(__dirname, 'grounds.service.ts'), 'utf8'));
    const keeper = service.slice(service.indexOf('private async theirNumberKeptFirst('), service.indexOf('}', service.indexOf('catch (err', service.indexOf('private async theirNumberKeptFirst('))));
    expect(keeper).toContain('await theLeadAddsAWhatsAppNumber(this.prisma,');
    expect(keeper).not.toMatch(/\.update\(|\.create\(|\.upsert\(/);
  });

  /*
   * UPDATED (Hafsah's blocker, 31 October 2026: "nothing anyone says in setup is ever lost"). The setup's numbers went through a second
   * request the page made after a signed-in save, so a save finished from the email link, on another browser or through Google kept
   * nobody's number. The setup's save now carries each person's number beside them.
   *
   * UPDATED 29 December 2026 (D25-7). The save kept the number in a second step after the invitation, through grounds.addTheirWhatsAppNumber.
   * It now hands the number to the invitation, as every other way of adding somebody has done since 20 December (above), so addParticipant
   * keeps it through the one writer before the invitation goes. Still one writer for a number; the save no longer has a second door to it.
   */
  it('the people step of a check-in set up in conversation hands each number to the invitation, which keeps it through the one writer', () => {
    const service = withoutComments(readFileSync(join(__dirname, '..', 'entry', 'entry.service.ts'), 'utf8'));
    const loop = service.slice(service.indexOf('const inviteResults:'), service.indexOf('Zero contributors'));
    const invite = loop.slice(loop.indexOf('this.grounds.addParticipant('), loop.indexOf('});', loop.indexOf('this.grounds.addParticipant(')));
    expect(invite).toContain('email: c.email');
    expect(invite).toContain('phone: c.phone.trim()');
    expect(invite).not.toMatch(/whatsapp|mobile/i);
    expect(loop).not.toContain('addTheirWhatsAppNumber');
  });
});
