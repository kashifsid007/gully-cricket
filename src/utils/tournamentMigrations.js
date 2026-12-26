export const appendTournamentMatch = (tournament) => {
  const matches = tournament?.matches;
  if (!Array.isArray(matches) || matches.length >= 20) return tournament;

  let matchNumber = matches.length + 1;
  const numericIds = matches.every(match => typeof match.id === 'number');
  const makeId = (number) => numericIds ? number : `${tournament.id}_match_${number}`;
  while (matches.some(match => String(match.id) === String(makeId(matchNumber)))) matchNumber++;

  const fixture = [tournament.teams?.team1?.name, tournament.teams?.team2?.name]
    .filter(Boolean).join(' vs ');
  const match = {
    id: makeId(matchNumber),
    name: `Match ${matchNumber}`,
    fixture,
    format: tournament.format === 'test' ? 'Test Match' : `${tournament.overs} overs/side`,
    winner: null,
    resultSummary: '',
  };
  return { ...tournament, matches: [...matches, match] };
};

export const canDeleteTournamentMatch = (tournament, matchId, appMatches = []) => {
  const matches = tournament?.matches;
  if (!Array.isArray(matches) || matches.length <= 1) return false;
  const match = matches.find(item => String(item.id) === String(matchId));
  if (!match || match.startedAt || match.appMatchId || match.winner || match.resultSummary?.trim()) return false;
  return !appMatches.some(item => item.matchSettings?.tournamentId === tournament.id &&
    String(item.matchSettings?.tournamentMatchId) === String(matchId));
};

export const removeTournamentMatch = (tournament, matchId, appMatches = []) => {
  if (!canDeleteTournamentMatch(tournament, matchId, appMatches)) return tournament;
  return { ...tournament, matches: tournament.matches.filter(match => String(match.id) !== String(matchId)) };
};

export const extendAshesTestSeries = (store) => {
  if (!Array.isArray(store?.tournaments)) return store;

  let changed = false;
  const tournaments = store.tournaments.map((tournament) => {
    const matches = tournament?.matches;
    if (tournament?.id !== 'tournament_1798277826713' || tournament?.format !== 'test' ||
        !/ashes/i.test(tournament.seriesTitle || '') ||
        !Array.isArray(matches) || matches.length < 3 || tournament.ashesFiveMatchUpgradeDone) return tournament;

    changed = true;
    let extended = tournament;
    while (extended.matches.length < 5) extended = appendTournamentMatch(extended);

    return {
      ...extended,
      seriesTitle: tournament.seriesTitle.replace(/\b3([ -]?)match\b/i, '5$1MATCH'),
      ashesFiveMatchUpgradeDone: true,
    };
  });

  return changed ? { ...store, tournaments } : store;
};
