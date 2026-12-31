import test from 'node:test';
import assert from 'node:assert/strict';
import {
  captureInningsForUndo, compactMatchHistory, createDeliveryRecord, describeDelivery, MAX_UNDO_STEPS,
  getDeliveryCoverage, restoreDeliveryHistory, restoreInningsForUndo,
} from '../src/utils/deliveryHistory.js';

test('old match saves retain their score and recover deliveries while trimming undo snapshots', () => {
  const history = Array.from({ length: MAX_UNDO_STEPS + 5 }, (_, balls) => ({
    ...captureInningsForUndo([innings({ balls }), innings()]),
    currentInningsIndex: 0,
    strikerName: 'Aman', nonStrikerName: 'Rahul', bowlerName: 'Ali',
  }));
  const match = { inningsList: [innings({ balls: history.length }), innings()], history };
  const compacted = compactMatchHistory(match);
  assert.equal(compacted.history.length, MAX_UNDO_STEPS);
  assert.equal(compacted.inningsList[0].balls, history.length);
  assert.equal(compacted.inningsList[0].deliveries.length, history.length);
  assert.equal(compacted.history[0], history[5]);
  assert.equal(compactMatchHistory(compacted), compacted);
});

const innings = (changes = {}) => ({
  team: 'A', bowlingTeam: 'B', runs: 0, wickets: 0, balls: 0,
  extras: { wide: 0, noBall: 0, bye: 0, legBye: 0 },
  batsmen: {}, bowlers: {}, overHistory: [], deliveries: [], ...changes,
});
const players = { strikerName: 'Aman', nonStrikerName: 'Rahul', bowlerName: 'Ali' };
const append = (before, after, action, names = players) => ({
  ...after, deliveries: [...before.deliveries, createDeliveryRecord(before, after, action, names, '2026-12-13T10:00:00Z')],
});

test('full history survives the over display being cleared and numbers extras correctly', () => {
  let current = innings();
  for (let ball = 1; ball <= 6; ball++) current = append(current, innings({ balls: ball }), { type: 'runs', value: 0 });
  assert.equal(current.deliveries[5].ball, '0.6');
  const nextOver = { ...current, overHistory: [] };
  assert.equal(createDeliveryRecord(current, nextOver, { type: 'bowler_change' }), null);
  current = append(nextOver, { ...nextOver, runs: 1, extras: { ...nextOver.extras, wide: 1 } }, { type: 'extras', subType: 'wd' });
  current = append(current, { ...current, runs: 2, extras: { ...current.extras, noBall: 1 } }, { type: 'extras', subType: 'nb' });
  current = append(current, { ...current, runs: 6, balls: 7 }, { type: 'runs', value: 4 }, { ...players, bowlerName: 'New bowler' });
  assert.deepEqual(current.deliveries.slice(6).map(delivery => delivery.ball), ['1.1', '1.1', '1.1']);
  assert.deepEqual(current.deliveries.slice(6).map(delivery => delivery.legal), [false, false, true]);
  assert.deepEqual(current.deliveries.slice(6).map(delivery => delivery.runs), [1, 1, 4]);
  assert.equal(current.deliveries[8].bowler, 'New bowler');
  assert.equal(current.deliveries.length, 9);
  assert.equal(getDeliveryCoverage(current).complete, true);
  assert.deepEqual(restoreDeliveryHistory(JSON.parse(JSON.stringify([current])))[0].deliveries, current.deliveries);
});

test('byes and leg byes are recorded as extras on a legal ball', () => {
  const before = innings();
  const bye = createDeliveryRecord(before, innings({ runs: 2, balls: 1 }), { type: 'extras', subType: 'b', value: 2 }, players);
  const legBye = createDeliveryRecord(before, innings({ runs: 1, balls: 1 }), { type: 'extras', subType: 'lb', value: 1 }, players);
  assert.equal(bye.kind, 'bye');
  assert.equal(bye.batterRuns, 0);
  assert.equal(bye.extras, 2);
  assert.equal(bye.legal, true);
  assert.equal(legBye.kind, 'leg-bye');
  assert.equal(describeDelivery(legBye), 'Leg bye · 1 extra');
});

test('a non-striker run-out records both the facing batter and dismissed batter', () => {
  const record = createDeliveryRecord(innings(), innings({ wickets: 1, balls: 1 }), {
    type: 'wicket', wicketType: 'run out', whoIsOut: 'nonStriker', newBatsman: 'New batter',
  }, players);
  assert.equal(record.striker, 'Aman');
  assert.equal(record.dismissedBatter, 'Rahul');
  assert.equal(record.wickets, 1);
  assert.equal(describeDelivery(record), 'Rahul out (run out)');
  assert.deepEqual(record.scoreAfter, { runs: 0, wickets: 1, balls: 1 });
});

test('Undo truncates the delivery log along with the score without copying logs into every snapshot', () => {
  const first = append(innings(), innings({ runs: 1, balls: 1 }), { type: 'runs', value: 1 });
  const snapshot = captureInningsForUndo([first, innings()]);
  const second = append(first, { ...first, runs: 5, balls: 2 }, { type: 'runs', value: 4 });
  assert.equal(snapshot.inningsList[0].deliveries, undefined);
  assert.deepEqual(snapshot.deliveryCounts, [1, 0]);
  const restored = restoreInningsForUndo(JSON.parse(JSON.stringify(snapshot)), [second, innings()], []);
  assert.equal(restored[0].runs, 1);
  assert.equal(restored[0].balls, 1);
  assert.equal(restored[0].deliveries.length, 1);
  assert.equal(getDeliveryCoverage(restored[0]).complete, true);
  const replacement = append(restored[0], { ...restored[0], runs: 3, balls: 2 }, { type: 'runs', value: 2 });
  assert.deepEqual(replacement.deliveries.map(delivery => delivery.runs), [1, 2]);
});

test('older Undo states recover dots, wides, wickets and all innings without inventing non-ball events', () => {
  const initial = innings();
  const dot = innings({ balls: 1 });
  const wide = innings({ balls: 1, runs: 1, extras: { ...initial.extras, wide: 1 } });
  const wicket = { ...wide, balls: 2, wickets: 1, batsmen: { Rahul: { out: true, howOut: 'run out' } } };
  const otherInitial = innings({ team: 'B', bowlingTeam: 'A' });
  const otherScored = { ...otherInitial, balls: 1, runs: 6 };
  const snapshot = (first, second, index = 0) => ({ inningsList: [first, second], currentInningsIndex: index, ...players });
  const history = [snapshot(initial, otherInitial), snapshot(dot, otherInitial), snapshot(wide, otherInitial),
    snapshot(wicket, otherInitial), snapshot({ ...wicket, declared: true }, otherInitial, 1)];
  const restored = restoreDeliveryHistory([{ ...wicket, declared: true }, otherScored], history);
  assert.deepEqual(restored[0].deliveries.map(delivery => delivery.kind), ['runs', 'wide', 'wicket']);
  assert.equal(restored[0].deliveries[2].dismissedBatter, 'Rahul');
  assert.equal(restored[1].deliveries.length, 1);
  assert.equal(restored[1].deliveries[0].runs, 6);
  assert.equal(restored[0].deliveries[0].recordedAt, null);
  assert.equal(getDeliveryCoverage(restored[0]).complete, true);
  assert.equal(getDeliveryCoverage(restored[1]).complete, true);
  assert.equal(getDeliveryCoverage(restored[0]).recovered, true);
});

test('missing historical deliveries are reported as gaps, never fabricated from totals', () => {
  const oldMatch = innings({ runs: 100, balls: 60 });
  const restored = restoreDeliveryHistory([oldMatch], []);
  assert.deepEqual(restored[0].deliveries, []);
  assert.equal(getDeliveryCoverage(restored[0]).complete, false);
  const after = append(oldMatch, { ...oldMatch, runs: 101, balls: 61 }, { type: 'runs', value: 1 });
  assert.equal(after.deliveries[0].ball, '10.1');
  assert.equal(getDeliveryCoverage(after).complete, false);
  assert.equal(getDeliveryCoverage(innings()).complete, true);
});

test('administrative actions and malformed transitions do not become fake deliveries', () => {
  const before = innings();
  assert.equal(createDeliveryRecord(before, before, { type: 'declare' }), null);
  assert.equal(createDeliveryRecord(before, before, { type: 'runs', value: 0 }), null);
  assert.equal(createDeliveryRecord(before, innings({ runs: 4, balls: 2 }), { type: 'runs', value: 4 }), null);
  assert.equal(createDeliveryRecord(before, innings({ runs: 1, balls: 1 }), { type: 'extras', subType: 'wd' }), null);
});

test('recovery does not collapse several missing extras into a fabricated single delivery', () => {
  const before = innings();
  const twoWides = innings({ runs: 2, extras: { ...before.extras, wide: 2 } });
  const snapshot = { inningsList: [before], currentInningsIndex: 0, ...players };
  const result = restoreDeliveryHistory([twoWides], [snapshot]);
  assert.deepEqual(result[0].deliveries, []);
  assert.equal(getDeliveryCoverage(result[0]).complete, false);
});
