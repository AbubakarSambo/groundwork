/* Written by tools/merge-specs/merge.mjs: run it again rather than editing this file. Each case file keeps its
   own describe, so its hooks and variables stay its own; the code under test is loaded once for all of them. */
describe('a-reference-we-cannot-resolve-is-not-one-we-drop', () => {
  require('./a-reference-we-cannot-resolve-is-not-one-we-drop.case.spec');
});
describe('a-rotated-credential-is-the-same-roster', () => {
  require('./a-rotated-credential-is-the-same-roster.case.spec');
});
describe('a-userName-that-is-an-email-is-an-email', () => {
  require('./a-userName-that-is-an-email-is-an-email.case.spec');
});
describe('departure.service', () => {
  require('./departure.service.case.spec');
});
describe('erasing-an-account-does-not-hide-it-from-the-sweep', () => {
  require('./erasing-an-account-does-not-hide-it-from-the-sweep.case.spec');
});
describe('joiner-mover-leaver', () => {
  require('./joiner-mover-leaver.case.spec');
});
describe('my-own-record.service', () => {
  require('./my-own-record.service.case.spec');
});
describe('what-i-can-see-about-myself', () => {
  require('./what-i-can-see-about-myself.case.spec');
});
describe('when-somebody-leaves', () => {
  require('./when-somebody-leaves.case.spec');
});
