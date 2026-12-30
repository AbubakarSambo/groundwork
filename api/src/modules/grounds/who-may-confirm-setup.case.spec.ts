import { whoMayConfirmSetup, confirmedByAnAdminSentence, fullNameOr, ONLY_THE_LEAD_CONFIRMS_SETUP } from './who-may-confirm-setup';

describe('who may confirm setup on this check-in (decision 63)', () => {
  const checkIn = { initiatorId: 'lead-1', scenario: 'PULSE_CHECK' as const };

  it('the lead may confirm, no lookup needed', () => {
    expect(whoMayConfirmSetup('lead-1', checkIn)).toEqual({ allowed: true, as: 'lead' });
  });

  /* The 19 December demo run, issue 8: an admin of the organisation keeps its check-ins right while the lead is there too, an exception to
     decision 63 for Hafsah to confirm; what is said names the admin and says nothing about the lead having left. */
  it('an admin of the organisation may change it while the lead is still in it, and is named as an admin', () => {
    const decision = whoMayConfirmSetup('admin-1', checkIn, {
      lead: { isActive: true, firstName: 'Tunde', lastName: 'Ade' },
      confirmer: { role: 'ADMIN', organizationId: 'org-1', firstName: 'Ngozi', lastName: 'Bello' },
      organizationId: 'org-1',
    });
    expect(decision).toEqual({ allowed: true, as: 'admin', confirmedByName: 'Ngozi Bello', leadName: null });
    expect(confirmedByAnAdminSentence('Ngozi Bello', null)).toBe('Ngozi Bello, an admin of the organisation, confirmed this.');
  });

  it('the lead\'s own things (her notes, and who sees whose answers) stay hers while she is there, and an admin\'s once she has left', () => {
    const asked = (isActive: boolean) => whoMayConfirmSetup('admin-1', checkIn, {
      lead: { isActive, firstName: 'Tunde', lastName: 'Ade' },
      confirmer: { role: 'ADMIN', organizationId: 'org-1', firstName: 'Ngozi', lastName: 'Bello' },
      organizationId: 'org-1',
      theLeadsOwn: true,
    });
    expect(asked(true)).toEqual({ allowed: false });
    expect(asked(false)).toEqual({ allowed: true, as: 'admin', confirmedByName: 'Ngozi Bello', leadName: 'Tunde Ade' });
  });

  /* Hafsah, 26 December 2026: a performance check-in is the lead's own to set up; an admin only once the lead has left. */
  it.each(['PIP', 'CONTRACT_RENEWAL', 'RECOGNITION', 'NEW_HIRE'] as const)('a performance check-in (%s) is the lead\'s to change while they are here, and an admin\'s once they have left', (scenario) => {
    const asked = (isActive: boolean) => whoMayConfirmSetup('admin-1', { initiatorId: 'lead-1', scenario }, {
      lead: { isActive, firstName: 'Tunde', lastName: 'Ade' },
      confirmer: { role: 'ADMIN', organizationId: 'org-1', firstName: 'Ngozi', lastName: 'Bello' },
      organizationId: 'org-1',
    });
    expect(asked(true)).toEqual({ allowed: false });
    expect(asked(false)).toMatchObject({ allowed: true, as: 'admin' });
    expect(whoMayConfirmSetup('lead-1', { initiatorId: 'lead-1', scenario })).toEqual({ allowed: true, as: 'lead' });
  });

  it('a participant who is neither the lead nor an admin may never confirm', () => {
    const decision = whoMayConfirmSetup('participant-1', checkIn, {
      lead: { isActive: false, firstName: 'Tunde', lastName: 'Ade' },
      confirmer: { role: 'MEMBER', organizationId: 'org-1' },
      organizationId: 'org-1',
    });
    expect(decision).toEqual({ allowed: false });
  });

  it('an admin of a different organisation may never confirm, even once the lead has left', () => {
    const decision = whoMayConfirmSetup('admin-2', checkIn, {
      lead: { isActive: false, firstName: 'Tunde', lastName: 'Ade' },
      confirmer: { role: 'ADMIN', organizationId: 'org-2' },
      organizationId: 'org-1',
    });
    expect(decision).toEqual({ allowed: false });
  });

  it('an admin of the same organisation may confirm once the lead has left it', () => {
    const decision = whoMayConfirmSetup('admin-1', checkIn, {
      lead: { isActive: false, firstName: 'Tunde', lastName: 'Ade' },
      confirmer: { role: 'ADMIN', organizationId: 'org-1', firstName: 'Ngozi', lastName: 'Bello' },
      organizationId: 'org-1',
    });
    expect(decision).toEqual({ allowed: true, as: 'admin', confirmedByName: 'Ngozi Bello', leadName: 'Tunde Ade' });
  });

  it('falls back to plain words when a name is missing', () => {
    const decision = whoMayConfirmSetup('admin-1', checkIn, {
      lead: { isActive: false },
      confirmer: { role: 'ADMIN', organizationId: 'org-1' },
      organizationId: 'org-1',
    });
    expect(decision).toEqual({ allowed: true, as: 'admin', confirmedByName: 'An admin', leadName: 'The person who ran this check-in' });
  });

  it('builds the one sentence people on the check-in read', () => {
    expect(confirmedByAnAdminSentence('Ngozi Bello', 'Tunde Ade'))
      .toBe('Ngozi Bello confirmed this because Tunde Ade has left the organisation.');
  });

  it('fullNameOr falls back to the given word when there is no name', () => {
    expect(fullNameOr({ firstName: 'Ngozi', lastName: 'Bello' }, 'An admin')).toBe('Ngozi Bello');
    expect(fullNameOr(null, 'An admin')).toBe('An admin');
    expect(fullNameOr({}, 'An admin')).toBe('An admin');
  });

  it('the refusal is a plain sentence, not a code', () => {
    expect(ONLY_THE_LEAD_CONFIRMS_SETUP).toContain('Only the person who runs this check-in');
    expect(ONLY_THE_LEAD_CONFIRMS_SETUP).toContain('or an admin of the organisation');
  });
});
