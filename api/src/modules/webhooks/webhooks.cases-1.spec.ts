/* Written by tools/merge-specs/merge.mjs: run it again rather than editing this file. Each case file keeps its
   own describe, so its hooks and variables stay its own; the code under test is loaded once for all of them. */
describe('a-dead-delivery-reaches-a-person', () => {
  require('./a-dead-delivery-reaches-a-person.case.spec');
});
describe('a-delivery-log-is-for-the-customer', () => {
  require('./a-delivery-log-is-for-the-customer.case.spec');
});
describe('a-handoff-that-has-sat-too-long', () => {
  require('./a-handoff-that-has-sat-too-long.case.spec');
});
describe('a-lease-has-to-outlast-its-batch', () => {
  require('./a-lease-has-to-outlast-its-batch.case.spec');
});
describe('a-rotation-does-not-break-the-receiver', () => {
  require('./a-rotation-does-not-break-the-receiver.case.spec');
});
describe('a-row-selected-is-not-a-row-claimed', () => {
  require('./a-row-selected-is-not-a-row-claimed.case.spec');
});
describe('a-webhook-carries-a-fact-and-a-pointer', () => {
  require('./a-webhook-carries-a-fact-and-a-pointer.case.spec');
});
describe('how-a-receiver-knows-it-was-us', () => {
  require('./how-a-receiver-knows-it-was-us.case.spec');
});
