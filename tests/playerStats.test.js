import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlayerStats } from '../src/utils/playerStats.js';
import { buildTournamentStats } from '../src/utils/tournamentStats.js';

const match = (status, screen, runs) => ({
  status,
  screen,
  matchSettings: { format: 'limited', tournamentId: 'cup', tournamentMatchId: runs },
  inningsList: [{
    runs,
    wickets: 1,
    batsmen: { Aman: { runs } },
    bowlers: { Ravi: { wickets: 1 } },
  }],
});

test('player and tournament stats update only after a match is completed', () => {
  const matches = [
    match('Incomplete', 'GAME', 10),
    match('Day Stumps', 'SUMMARY', 20),
    match('Completed', 'SUMMARY', 30),
  ];
  const players = buildPlayerStats(matches);
  assert.equal(players.aman.overall.matches, 1);
  assert.equal(players.aman.overall.runs, 30);
  assert.equal(players.ravi.overall.wickets, 1);
  assert.equal(players.aman.tournament.runs, 30);

  const tournament = buildTournamentStats(matches, { id: 'cup', teams: {} });
  assert.equal(tournament.completedMatches, 1);
  assert.equal(tournament.players.find((player) => player.name === 'Aman').runs, 30);
});
