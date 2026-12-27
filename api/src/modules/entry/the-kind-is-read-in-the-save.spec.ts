import { readFileSync } from 'fs';
import { join } from 'path';

/* D-356W, day 02 retest 9: D2V2 Monday ask was saved with no kind and read 21 seconds later. Both save paths read it before answering. */
it('both save paths read the kind before the save answers, not after it', () => {
  const src = readFileSync(join(__dirname, 'entry.service.ts'), 'utf8');
  const reads = [...src.matchAll(/await Promise\.resolve\(this\.grounds\.aKindByFitWhereItHasNone\?\.\(ground\.id\)\)/g)].map((m) => m.index!);
  expect(reads).toHaveLength(2);
  /* The named lead's: before it answers with the lead's join token. */
  expect(reads[0]).toBeLessThan(src.indexOf('const leadJoinToken', reads[0]) );
  expect(src.slice(reads[0], src.indexOf('const leadJoinToken', reads[0]))).not.toMatch(/return \{/);
  /* Her own: before the reading that runs after the save has answered. */
  expect(src.slice(reads[1], reads[1] + 600)).toMatch(/if \(dto\.history\.length > 0\) \{\s*\/\* After the save has answered/);
});

/* D-356W, retest 10: Durban for Thabo was said back with its board and saved with none; the named lead's save now carries the kind read. */
it('the named lead\'s save is handed the kind the set-up read', () => {
  const src = readFileSync(join(__dirname, 'entry.service.ts'), 'utf8');
  const call = src.slice(src.indexOf('createForLead('), src.indexOf('{ theLeadConfirmsFirst: true }'));
  expect(call).toContain('kindOfWork: dto.kindOfWork,');
});
