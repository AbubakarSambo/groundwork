import { GroundScenario } from '@prisma/client';
import { VOCABULARY } from './what-you-need-to-know-before-you-start';
import { GroundsByApiService } from './grounds-by-api.service';

/** The developer API keeps working exactly as it did: the anchor's own situation starts from its link, so it is neither listed nor accepted here. */
describe('the developer API and the anchor situation', () => {
  it('does not list it among the situations a developer may send', () => {
    expect(VOCABULARY.scenario).not.toContain('HELP_TEAM_UNDERSTAND');
    expect(VOCABULARY.scenario).toContain(GroundScenario.NEW_PROJECT);
  });
  /* UPDATED (fix group I, D-086): the check reads the one list how-to-connect gives (VOCABULARY), not a copy of it in
     grounds-by-api.service.ts, so this asks the route itself rather than matching the copy's source line. */
  it('does not accept it, and does not name it in its refusal', async () => {
    const svc = new GroundsByApiService({} as any, {} as any, {} as any, {} as any, {} as any);
    const err = await svc.open('org', { actingPersonExternalId: 'p-1', label: 'x', scenario: 'HELP_TEAM_UNDERSTAND', moment: 'STARTING' } as any).catch((e) => e);
    expect(err.message).toMatch(/is not a situation we have/);
    expect(err.message.replace('"HELP_TEAM_UNDERSTAND"', '')).not.toContain('HELP_TEAM_UNDERSTAND');
  });
});
