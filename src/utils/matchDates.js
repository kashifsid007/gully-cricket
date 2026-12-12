// Persist an instant and its local calendar date together, including near midnight.
export const createMatchStart = (instant = new Date().toISOString(), timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) => {
  const date = new Date(instant);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const value = (type) => parts.find((part) => part.type === type).value;
  return {
    startedAt: date.toISOString(),
    timeZone,
    date: `${value('year')}-${value('month')}-${value('day')}`,
    dateDay: date.toLocaleDateString('en-GB', { timeZone, weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }),
    startTime: date.toLocaleTimeString('en-IN', { timeZone, hour: 'numeric', minute: '2-digit' }),
  };
};

export const recordFixtureStart = (store, tournamentId, fixtureId, appMatchId, start) => {
  const isCollection = Array.isArray(store?.tournaments);
  const tournaments = isCollection ? store.tournaments : store ? [store] : [];
  const tournament = tournaments.find((item) => item.id === tournamentId);
  const fixture = tournament?.matches?.find((item) => String(item.id) === String(fixtureId));
  // Resuming, changing innings, and subsequent balls must keep the original start.
  if (!fixture || fixture.startedAt) return store;
  const updatedTournament = {
    ...tournament,
    startedAt: tournament.startedAt || start.startedAt,
    matches: tournament.matches.map((match) => match !== fixture ? match : {
      ...match, ...start, appMatchId,
    }),
  };
  return isCollection ? {
    ...store,
    tournaments: tournaments.map((item) => item !== tournament ? item : updatedTournament),
  } : updatedTournament;
};
