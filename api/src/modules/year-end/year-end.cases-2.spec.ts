/* Written by tools/merge-specs/merge.mjs: run it again rather than editing this file. Each case file keeps its
   own describe, so its hooks and variables stay its own; the code under test is loaded once for all of them. */
describe('a-question-is-asked-only-when-its-message-went', () => {
  require('./a-question-is-asked-only-when-its-message-went.case.spec');
});
describe('an-empty-draft-is-never-sent', () => {
  require('./an-empty-draft-is-never-sent.case.spec');
});
describe('forwarded-notes-count-as-coverage', () => {
  require('./forwarded-notes-count-as-coverage.case.spec');
});
describe('the-next-version-reads-the-latest-record', () => {
  require('./the-next-version-reads-the-latest-record.case.spec');
});
describe('the-year-end-journey-end-to-end', () => {
  require('./the-year-end-journey-end-to-end.case.spec');
});
describe('the-year-end-lifecycle', () => {
  require('./the-year-end-lifecycle.case.spec');
});
describe('the-year-end-narrative', () => {
  require('./the-year-end-narrative.case.spec');
});
describe('the-year-end-reads-like-a-report', () => {
  require('./the-year-end-reads-like-a-report.case.spec');
});
