import test from 'node:test';
import assert from 'node:assert/strict';
import { adjustInningsScore, captureInningsForUndo, getDeliveryCoverage, restoreInningsForUndo } from '../src/utils/deliveryHistory.js';
import { canEnforceFollowOn, getFollowOnOrder, hasFollowOn } from '../src/utils/testInnings.js';

test('a first-innings lead of at least five permits a follow-on choice', () => {
  assert.equal(canEnforceFollowOn(82, 78), false);
  assert.equal(canEnforceFollowOn(82, 77), true);
  assert.equal(canEnforceFollowOn(82, 70), true);
  assert.equal(canEnforceFollowOn(82, 82), false);
  assert.equal(canEnforceFollowOn(81, 82), false);
});

test('team score adjustments persist and undo without changing balls or player figures', () => {
  const innings = { runs: 0, balls: 0, wickets: 0, batsmen: { A: { runs: 0 } }, deliveries: [] };
  const added = adjustInningsScore(innings, 5);
  const undo = captureInningsForUndo([added]);
  const deducted = adjustInningsScore(added, -3);
  assert.equal(deducted.runs, 2);
  assert.equal(deducted.balls, 0);
  assert.deepEqual(deducted.batsmen, innings.batsmen);
  assert.deepEqual(deducted.deliveries.map(entry => entry.runs), [5, -3]);
  assert.ok(deducted.deliveries.every(entry => entry.kind === 'adjustment' && !entry.legal && !entry.ball));
  assert.equal(getDeliveryCoverage(deducted).complete, true);
  assert.deepEqual(restoreInningsForUndo(undo, [deducted], []), [added]);
  assert.equal(adjustInningsScore(deducted, -3), null);
  assert.equal(adjustInningsScore(deducted, 1.5), null);
});

test('enforcing the follow-on reverses the final two innings and is identifiable from saved innings', () => {
  const firstTwo = [{ team: 'A' }, { team: 'B' }];
  const [next, last] = getFollowOnOrder(firstTwo, true);
  assert.deepEqual([next, last], ['B', 'A']);
  assert.equal(hasFollowOn([...firstTwo, { team: next }]), true);
  assert.deepEqual(getFollowOnOrder(firstTwo, false), ['A', 'B']);
  assert.equal(hasFollowOn([...firstTwo, { team: 'A' }]), false);
});
