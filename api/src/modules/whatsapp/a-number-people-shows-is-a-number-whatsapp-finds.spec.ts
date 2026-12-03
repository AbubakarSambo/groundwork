import { WhatsAppService } from './whatsapp.service';
import { aRosterForASpec } from './a-roster-for-a-spec';
import { theNumberEachPersonIsReachedOn } from '../../common/the-number-each-person-is-reached-on';

/**
 * A NUMBER PEOPLE SHOWS IS A NUMBER WHATSAPP FINDS (Kestrel, 2 December 2026).
 *
 * People showed each of Kestrel's team a number, and messages from those numbers were met with silence: the inbound lookup read only
 * roster rows marked active, and a sign-in's number only on the organisation that sign-in was made in. Now both read the one reader.
 */
const KESTREL = { id: 'org-kestrel', name: 'Kestrel Pilot' };
const OLD = { id: 'org-old', name: 'Where Tunde Signed Up' };

function service(roster: Parameters<typeof aRosterForASpec>[0]) {
  const prisma: any = aRosterForASpec(roster);
  return { prisma, wa: new WhatsAppService({ get: () => undefined } as any, prisma) };
}

describe('a number People shows', () => {
  it('on a roster row marked inactive, still reaches the person in their organisation', async () => {
    const { prisma, wa } = service({
      organisations: [KESTREL],
      people: [{ id: 'p-amina', organizationId: KESTREL.id, linkedUserId: 'u-amina', phone: '+254711000001', active: false }],
      users: [{ id: 'u-amina', organizationId: KESTREL.id, email: 'amina@kestrel.example' }],
      memberships: [{ userId: 'u-amina', organizationId: KESTREL.id }],
    });
    const shown = await theNumberEachPersonIsReachedOn(prisma, KESTREL.id, [{ id: 'u-amina', email: 'amina@kestrel.example', phoneNumber: null }]);
    expect(shown.get('u-amina')).toBe('+254711000001');
    expect(await wa.whichOrganisations('254711000001')).toEqual([KESTREL]);
    expect(await wa.whoIsWritingTo(KESTREL.id, '254711000001')).toEqual({ personId: 'p-amina', userId: 'u-amina', externalId: null });
  });

  it('only on the sign-in, made in another organisation, reaches the organisation they belong to', async () => {
    const { prisma, wa } = service({
      organisations: [KESTREL, OLD],
      users: [{ id: 'u-tunde', organizationId: OLD.id, email: 'tunde@kestrel.example', phoneNumber: '+2348031234567' }],
      memberships: [{ userId: 'u-tunde', organizationId: KESTREL.id }],
    });
    const shown = await theNumberEachPersonIsReachedOn(prisma, KESTREL.id, [{ id: 'u-tunde', email: 'tunde@kestrel.example', phoneNumber: '+2348031234567' }]);
    expect(shown.get('u-tunde')).toBe('+2348031234567');
    expect(await wa.whichOrganisations('2348031234567')).toEqual([KESTREL]);
    expect(await wa.whoIsWritingTo(KESTREL.id, '2348031234567')).toEqual({ personId: null, userId: 'u-tunde', externalId: null });
  });

  it('on a sign-in that belongs to two organisations, offers both, so the existing question asks which', async () => {
    const { wa } = service({
      organisations: [KESTREL, OLD],
      users: [{ id: 'u-tunde', organizationId: OLD.id, email: 'tunde@kestrel.example', phoneNumber: '+2348031234567' }],
      memberships: [{ userId: 'u-tunde', organizationId: KESTREL.id }, { userId: 'u-tunde', organizationId: OLD.id }],
    });
    expect((await wa.whichOrganisations('2348031234567')).map((o) => o.id).sort()).toEqual([KESTREL.id, OLD.id]);
  });

  it('is not the sign-in\'s number where People shows a roster number instead', async () => {
    const { wa } = service({
      organisations: [KESTREL],
      people: [{ id: 'p-tunde', organizationId: KESTREL.id, email: 'tunde@kestrel.example', phone: '+2348039999999' }],
      users: [{ id: 'u-tunde', organizationId: KESTREL.id, email: 'tunde@kestrel.example', phoneNumber: '+2348031234567' }],
      memberships: [{ userId: 'u-tunde', organizationId: KESTREL.id }],
    });
    expect(await wa.whichOrganisations('2348031234567')).toEqual([]);
    expect(await wa.whichOrganisations('2348039999999')).toEqual([KESTREL]);
  });

  it('is nobody\'s once they were removed: no membership and an inactive row', async () => {
    const { wa } = service({
      organisations: [KESTREL],
      people: [{ id: 'p-gone', organizationId: KESTREL.id, linkedUserId: 'u-gone', phone: '+254711000009', active: false }],
      users: [{ id: 'u-gone', organizationId: KESTREL.id, email: 'gone@kestrel.example' }],
    });
    expect(await wa.whichOrganisations('254711000009')).toEqual([]);
  });

  it('on the roster with no sign-in, reaches them while the Desk lists them', async () => {
    const { wa } = service({
      organisations: [KESTREL],
      people: [{ id: 'p-wanjiru', organizationId: KESTREL.id, externalId: 'hr-7', phone: '+254711000002' }],
    });
    expect(await wa.whoIsWritingTo(KESTREL.id, '254711000002')).toEqual({ personId: 'p-wanjiru', userId: null, externalId: 'hr-7' });
  });
});
