import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatchStart, recordFixtureStart } from '../src/utils/matchDates.js';
import { buildTournamentStats } from '../src/utils/tournamentStats.js';

test('a start near UTC midnight records the correct local calendar date', () => {
  const start = createMatchStart('2026-12-12T20:30:00.000Z', 'Asia/Kolkata');
  assert.equal(start.date, '2026-12-13');
  assert.match(start.dateDay, /13 Dec 2026/);
  assert.equal(start.startedAt, '2026-12-12T20:30:00.000Z');
  assert.equal(start.timeZone, 'Asia/Kolkata');
});

test('starting a fixture stamps only that fixture and resuming preserves its start', () => {
  const store = { activeTournamentId: 'a', tournaments: [
    { id: 'a', matches: [{ id: 1, winner: null }, { id: 2 }] },
    { id: 'b', matches: [{ id: 1 }] },
  ] };
  const start = createMatchStart('2026-12-12T09:00:00Z', 'Asia/Kolkata');
  const next = recordFixtureStart(store, 'a', '1', 'scorecard-1', start);
  assert.equal(store.tournaments[0].matches[0].startedAt, undefined);
  assert.equal(next.tournaments[0].matches[0].date, '2026-12-12');
  assert.equal(next.tournaments[0].matches[0].appMatchId, 'scorecard-1');
  assert.equal(next.tournaments[0].matches[0].winner, null);
  assert.equal(next.tournaments[0].matches[1], store.tournaments[0].matches[1]);
  assert.equal(next.tournaments[1], store.tournaments[1]);
  assert.equal(recordFixtureStart(next, 'a', 1, 'scorecard-1', createMatchStart('2026-12-14T09:00:00Z', 'Asia/Kolkata')), next);
  assert.equal(recordFixtureStart(next, 'missing', 1, 'x', start), next);
});

const tournament = { id: 'a', teams: {
  team1: { squad: [{ name: 'Aman' }, { name: 'Did not play' }] },
  team2: { squad: [{ name: 'AMAN' }] },
} };

test('older single-tournament stores also record automatic start dates', () => {
  const legacy = { id: 'legacy', matches: [{ id: 1, dateDay: 'Old scheduled date' }] };
  const start = createMatchStart('2026-12-12T09:00:00Z', 'Asia/Kolkata');
  const next = recordFixtureStart(legacy, 'legacy', 1, 'legacy-scorecard', start);
  assert.equal(next.matches[0].date, '2026-12-12');
  assert.equal(next.matches[0].appMatchId, 'legacy-scorecard');
  assert.equal(next.startedAt, start.startedAt);
  assert.equal(legacy.matches[0].dateDay, 'Old scheduled date');
});
const completed = (id, tournamentId, fixtureId, inningsList, updated = 1) => ({
  id, _updatedAt: updated, status: 'Completed',
  matchSettings: { tournamentId, tournamentMatchId: fixtureId, format: 'test' }, inningsList,
});
const innings = (runs, name = 'Aman') => ({
  runs: runs + 3, wickets: 2,
  batsmen: { [name]: { runs, balls: 10, fours: 1, sixes: 1 } },
  bowlers: { 'Former player': { wickets: 2, balls: 8, runs: 12 } },
});

test('tournament stats isolate competitions, include past participants and count multi-innings matches once', () => {
  const result = buildTournamentStats([
    completed('one', 'a', 1, [innings(20), innings(10, ' aman ')]),
    completed('two', 'b', 1, [innings(100)]),
    { ...completed('live', 'a', 2, [innings(80)]), status: 'Incomplete', screen: 'GAME' },
  ], tournament);
  assert.equal(result.completedMatches, 1);
  assert.equal(result.totalRuns, 36); // Includes innings extras.
  assert.equal(result.totalWickets, 4);
  assert.equal(result.players.length, 3); // Squad aliases merge; historical bowler remains.
  const batter = result.players.find(player => player.name === 'Aman');
  assert.equal(batter.matches, 1);
  assert.equal(batter.runs, 30);
  assert.equal(batter.highestScore, 20);
  assert.equal(batter.strikeRate, '150.00');
  const bowler = result.players.find(player => player.name === 'Former player');
  assert.equal(bowler.matches, 1);
  assert.equal(bowler.wickets, 4);
  assert.equal(bowler.overs, '2.4');
  assert.equal(bowler.economy, '9.00');
});

test('duplicate completed scorecards for one fixture count only the latest record', () => {
  const result = buildTournamentStats([
    completed('old', 'a', 1, [innings(20)], 1),
    completed('new', 'a', 1, [innings(40)], 2),
    completed('different-fixture', 'a', 2, [innings(10)], 3),
  ], tournament);
  assert.equal(result.completedMatches, 2);
  assert.equal(result.players.find(player => player.name === 'Aman').runs, 50);
});

test('new tournaments have zero stats and do not display invalid rates', () => {
  const result = buildTournamentStats([], tournament);
  assert.equal(result.completedMatches, 0);
  assert.equal(result.totalRuns, 0);
  assert.equal(result.players.length, 2);
  assert.ok(result.players.every(player => player.matches === 0 && player.strikeRate === '—' && player.economy === '—'));
});
