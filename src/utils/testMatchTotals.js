export function getTestMatchTotals(inningsList = [], teamNames = [], currentInningsIndex = null) {
  const teams = teamNames.filter(Boolean).map(name => ({ name, runs: 0, wickets: 0, innings: [] }));
  const limit = currentInningsIndex == null ? inningsList.length - 1 : currentInningsIndex;

  inningsList.forEach((innings, index) => {
    if (!innings || index > limit) return;
    let team = teams.find(item => item.name.toLowerCase() === String(innings.team || '').toLowerCase());
    if (!team) {
      team = { name: innings.team || `Team ${teams.length + 1}`, runs: 0, wickets: 0, innings: [] };
      teams.push(team);
    }
    const runs = Number(innings.runs) || 0;
    const wickets = Number(innings.wickets) || 0;
    team.runs += runs;
    team.wickets += wickets;
    if (runs || wickets || innings.balls || innings.declared || innings.allOutForce || index === currentInningsIndex) {
      team.innings.push({ number: index + 1, runs, wickets, declared: Boolean(innings.declared) });
    }
  });

  return teams;
}

export function getTestPlayerStats(inningsList = [], teamNames = [], currentInningsIndex = null) {
  const teams = teamNames.filter(Boolean).map(name => ({ name, batting: [], bowling: [] }));
  const limit = currentInningsIndex == null ? inningsList.length - 1 : currentInningsIndex;
  const number = value => Number(value) || 0;
  const ensureTeam = name => {
    const teamName = name || 'Unknown team';
    let team = teams.find(item => item.name.toLowerCase() === teamName.toLowerCase());
    if (!team) {
      team = { name: teamName, batting: [], bowling: [] };
      teams.push(team);
    }
    return team;
  };
  const ensurePlayer = (players, name, fields) => {
    let player = players.find(item => item.name.toLowerCase() === name.toLowerCase());
    if (!player) {
      player = { name, ...fields, innings: [] };
      players.push(player);
    }
    return player;
  };

  inningsList.forEach((innings, index) => {
    if (!innings || index > limit) return;
    const battingTeam = ensureTeam(innings.team);
    const bowlingName = innings.bowlingTeam || teamNames.find(name => name?.toLowerCase() !== String(innings.team || '').toLowerCase());
    const bowlingTeam = ensureTeam(bowlingName);

    Object.entries(innings.batsmen || {}).forEach(([name, stats]) => {
      if (!name.trim()) return;
      const player = ensurePlayer(battingTeam.batting, name, { runs: 0, balls: 0, fours: 0, sixes: 0, outs: 0 });
      player.runs += number(stats.runs);
      player.balls += number(stats.balls);
      player.fours += number(stats.fours);
      player.sixes += number(stats.sixes);
      player.outs += Number(Boolean(stats.out));
      player.innings.push({ number: index + 1, runs: number(stats.runs), balls: number(stats.balls), out: Boolean(stats.out), howOut: stats.howOut || '' });
    });

    Object.entries(innings.bowlers || {}).forEach(([name, stats]) => {
      if (!name.trim()) return;
      const player = ensurePlayer(bowlingTeam.bowling, name, { balls: 0, maidens: 0, runs: 0, wickets: 0 });
      player.balls += number(stats.balls);
      player.maidens += number(stats.maidens);
      player.runs += number(stats.runs);
      player.wickets += number(stats.wickets);
      player.innings.push({ number: index + 1, balls: number(stats.balls), runs: number(stats.runs), wickets: number(stats.wickets) });
    });
  });

  teams.forEach(team => {
    team.batting.sort((a, b) => b.runs - a.runs || a.name.localeCompare(b.name));
    team.bowling.sort((a, b) => b.wickets - a.wickets || a.name.localeCompare(b.name));
  });
  return teams;
}
