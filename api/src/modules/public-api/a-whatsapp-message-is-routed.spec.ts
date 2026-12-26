import { anotherOrganisationNamed } from './a-whatsapp-message-is-routed';

describe('a message that names another of their organisations (channels week 1, run 4)', () => {
  const orgs = [{ id: 'k', name: 'Kijani Grants Trust' }, { id: 't', name: 'Tumaini Water Services' }];
  it('goes to the one it names, not the one chosen before', () => {
    expect(anotherOrganisationNamed('Kijani spend this week is KES 212,400.', orgs, 't')?.id).toBe('k');
  });
  it('stays with the one chosen when it names that one, both or neither', () => {
    expect(anotherOrganisationNamed('Tumaini billing is done', orgs, 't')).toBeNull();
    expect(anotherOrganisationNamed('Kijani and Tumaini both paid', orgs, 't')).toBeNull();
    expect(anotherOrganisationNamed('The courier invoice is with the auditor', orgs, 't')).toBeNull();
  });
});
