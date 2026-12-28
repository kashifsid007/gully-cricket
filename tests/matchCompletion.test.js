import test from 'node:test';
import assert from 'node:assert/strict';
import { isMatchComplete, isTestDeadlineReached, TEST_MATCH_DURATION_MS } from '../src/utils/matchCompletion.js';
import { determineMatchOutcome } from '../src/utils/matchOutcome.js';

const innings = (team, bowlingTeam, runs, options = {}) => ({ team, bowlingTeam, runs, balls: 12, wickets: 0, ...options });

test('limited overs match unlocks scoring only after the chase or innings ends', () => {
  const settings = { format: 'limited', overs: 5 };
  const first = innings('A', 'B', 20, { balls: 30 });
  assert.equal(isMatchComplete([first, innings('B', 'A', 19)], settings), false);
  assert.equal(isMatchComplete([first, innings('B', 'A', 21)], settings), true);
  assert.equal(isMatchComplete([first, innings('B', 'A', 19, { balls: 30 })], settings), true);
  assert.equal(isMatchComplete([first, innings('B', 'A', 19, { allOutForce: true })], settings), true);
});

test('test match completion handles a fourth innings chase and undo', () => {
  const settings = { format: 'test' };
  const first = innings('A', 'B', 30, { allOutForce: true });
  const second = innings('B', 'A', 20, { allOutForce: true });
  const third = innings('A', 'B', 10, { allOutForce: true });
  const fourth = innings('B', 'A', 21);
  assert.equal(isMatchComplete([first, second, third, fourth], settings), true);
  assert.equal(isMatchComplete([first, second, third, { ...fourth, runs: 20 }], settings), false);
});

test('test match completion handles innings wins with and without follow on', () => {
  const settings = { format: 'test' };
  const first = innings('A', 'B', 40, { allOutForce: true });
  const second = innings('B', 'A', 10, { allOutForce: true });
  assert.equal(isMatchComplete([first, second, innings('B', 'A', 20, { allOutForce: true })], settings), true);
  assert.equal(isMatchComplete([first, { ...second, runs: 50 }, innings('A', 'B', 5, { allOutForce: true })], settings), true);
  assert.equal(isMatchComplete([first, second, innings('B', 'A', 30, { allOutForce: true })], settings), false);
});

test('unfinished Tests draw at exactly two days, including before two innings are played', () => {
  const settings = { format: 'test', team1: 'A', team2: 'B' };
  const startedAt = '2026-12-26T09:00:00.000Z';
  const deadline = Date.parse(startedAt) + TEST_MATCH_DURATION_MS;
  const partial = [innings('A', 'B', 50)];
  assert.equal(isTestDeadlineReached(settings, startedAt, deadline - 1), false);
  assert.equal(isMatchComplete(partial, settings, startedAt, deadline - 1), false);
  assert.equal(isTestDeadlineReached(settings, startedAt, deadline), true);
  assert.equal(isMatchComplete(partial, settings, startedAt, deadline), true);
  assert.deepEqual(determineMatchOutcome(partial, settings, {}, true), {
    winner: 'tied', winnerName: 'Draw', summary: 'Match drawn (two-day limit reached)',
  });
  assert.equal(isTestDeadlineReached({ format: 'limited' }, startedAt, deadline), false);
  assert.equal(isTestDeadlineReached(settings, null, deadline), false);
});
