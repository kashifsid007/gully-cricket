import test from 'node:test';
import assert from 'node:assert/strict';
import { getTestMatchTotals, getTestPlayerStats } from '../src/utils/testMatchTotals.js';

test('Test team totals sum both innings and keep the follow on order', () => {
  const innings = [
    { team: 'A', runs: 120, wickets: 10, balls: 180 },
    { team: 'B', runs: 60, wickets: 10, balls: 120 },
    { team: 'B', runs: 80, wickets: 6, balls: 100, declared: true },
    { team: 'A', runs: 21, wickets: 2, balls: 36 },
  ];
  assert.deepEqual(getTestMatchTotals(innings, ['A', 'B']), [
    { name: 'A', runs: 141, wickets: 12, innings: [
      { number: 1, runs: 120, wickets: 10, declared: false },
      { number: 4, runs: 21, wickets: 2, declared: false },
    ] },
    { name: 'B', runs: 140, wickets: 16, innings: [
      { number: 2, runs: 60, wickets: 10, declared: false },
      { number: 3, runs: 80, wickets: 6, declared: true },
    ] },
  ]);
});

test('live totals exclude future innings while retaining the other team', () => {
  const innings = [
    { team: 'A', runs: 25, wickets: 2, balls: 42 },
    { team: 'B', runs: 0, wickets: 0, balls: 0 },
    { team: 'A', runs: 0, wickets: 0, balls: 0 },
  ];
  assert.deepEqual(getTestMatchTotals(innings, ['A', 'B'], 0), [
    { name: 'A', runs: 25, wickets: 2, innings: [{ number: 1, runs: 25, wickets: 2, declared: false }] },
    { name: 'B', runs: 0, wickets: 0, innings: [] },
  ]);
});

test('player figures combine both batting and bowling innings for the correct team', () => {
  const innings = [
    { team: 'A', bowlingTeam: 'B', batsmen: { Alex: { runs: 40, balls: 60, fours: 5, sixes: 1, out: true, howOut: 'caught' } }, bowlers: { Ben: { balls: 30, maidens: 1, runs: 20, wickets: 2 } } },
    { team: 'B', bowlingTeam: 'A', batsmen: { Ben: { runs: 10, balls: 20, fours: 1, sixes: 0, out: true } }, bowlers: { Alex: { balls: 42, maidens: 2, runs: 19, wickets: 3 } } },
    { team: 'A', bowlingTeam: 'B', batsmen: { Alex: { runs: 25, balls: 30, fours: 3, sixes: 0, out: false } }, bowlers: { Ben: { balls: 24, maidens: 0, runs: 18, wickets: 1 } } },
  ];
  const [a, b] = getTestPlayerStats(innings, ['A', 'B']);
  assert.deepEqual(a.batting, [{ name: 'Alex', runs: 65, balls: 90, fours: 8, sixes: 1, outs: 1, innings: [
    { number: 1, runs: 40, balls: 60, out: true, howOut: 'caught' },
    { number: 3, runs: 25, balls: 30, out: false, howOut: '' },
  ] }]);
  assert.equal(a.bowling[0].name, 'Alex');
  assert.equal(a.bowling[0].wickets, 3);
  assert.deepEqual(b.bowling[0], { name: 'Ben', balls: 54, maidens: 1, runs: 38, wickets: 3, innings: [
    { number: 1, balls: 30, runs: 20, wickets: 2 },
    { number: 3, balls: 24, runs: 18, wickets: 1 },
  ] });
  assert.equal(getTestPlayerStats(innings, ['A', 'B'], 1)[0].batting[0].runs, 40);
});
