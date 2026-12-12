const number = (value) => Math.max(0, Number(value) || 0);
const playerKey = (name) => String(name || '').trim().toLowerCase();

export const buildTournamentStats = (matches, tournament) => {
  const players = new Map();
  const ensurePlayer = (name) => {
    const key = playerKey(name);
    if (!key) return null;
    if (!players.has(key)) players.set(key, {
      name: name.trim(), matches: 0, runs: 0, balls: 0, fours: 0, sixes: 0,
      highestScore: 0, wickets: 0, bowlingBalls: 0, conceded: 0,
    });
    return players.get(key);
  };
  Object.values(tournament.teams || {}).forEach((team) =>
    (team.squad || []).forEach((player) => ensurePlayer(player.name))
  );

  // Older app versions could start the same fixture twice. Count its latest
  // completed scorecard once, while keeping unlinked legacy scorecards distinct.
  const completed = new Map();
  matches.filter((match) => match.matchSettings?.tournamentId === tournament.id
    && (match.status === 'Completed' || match.screen === 'SUMMARY'))
    .forEach((match) => {
      const key = String(match.matchSettings.tournamentMatchId ?? match.id);
      const previous = completed.get(key);
      if (!previous || number(match._updatedAt || match.id) > number(previous._updatedAt || previous.id)) completed.set(key, match);
    });

  let totalRuns = 0;
  let totalWickets = 0;
  completed.forEach((match) => {
    const participants = new Set();
    (match.inningsList || []).forEach((innings) => {
      totalRuns += number(innings.runs);
      totalWickets += number(innings.wickets);
      Object.entries(innings.batsmen || {}).forEach(([name, batting]) => {
        const player = ensurePlayer(name);
        if (!player) return;
        participants.add(playerKey(name));
        player.runs += number(batting.runs);
        player.balls += number(batting.balls);
        player.fours += number(batting.fours);
        player.sixes += number(batting.sixes);
        player.highestScore = Math.max(player.highestScore, number(batting.runs));
      });
      Object.entries(innings.bowlers || {}).forEach(([name, bowling]) => {
        const player = ensurePlayer(name);
        if (!player) return;
        participants.add(playerKey(name));
        player.wickets += number(bowling.wickets);
        player.bowlingBalls += number(bowling.balls);
        player.conceded += number(bowling.runs);
      });
    });
    participants.forEach((key) => { players.get(key).matches += 1; });
  });

  return {
    completedMatches: completed.size, totalRuns, totalWickets,
    players: [...players.values()].map((player) => ({
      ...player,
      strikeRate: player.balls ? (player.runs * 100 / player.balls).toFixed(2) : '—',
      economy: player.bowlingBalls ? (player.conceded * 6 / player.bowlingBalls).toFixed(2) : '—',
      overs: `${Math.floor(player.bowlingBalls / 6)}.${player.bowlingBalls % 6}`,
    })),
  };
};
