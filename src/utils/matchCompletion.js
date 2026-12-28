const inningsEnded = (innings) => Boolean(
  innings && (innings.wickets >= 10 || innings.allOutForce || innings.declared)
);

export const TEST_MATCH_DURATION_MS = 2 * 24 * 60 * 60 * 1000;

export function isTestDeadlineReached(matchSettings, startedAt, now = Date.now()) {
  const start = Date.parse(startedAt || '');
  return matchSettings?.format === 'test' && Number.isFinite(start)
    && now >= start + TEST_MATCH_DURATION_MS;
}

export function isMatchComplete(inningsList = [], matchSettings = {}, startedAt, now = Date.now()) {
  if (!Array.isArray(inningsList) || !matchSettings) return false;

  if (matchSettings.format !== 'test') {
    const [first, second] = inningsList;
    if (!first || !second || !(first.balls || first.runs || inningsEnded(first))) return false;
    return second.runs > first.runs
      || inningsEnded(second)
      || second.balls >= Number(matchSettings.overs || 0) * 6 && Number(matchSettings.overs) > 0;
  }

  if (isTestDeadlineReached(matchSettings, startedAt, now)) return true;

  const [first, second, third, fourth] = inningsList;
  if (!first || !second || !third || !inningsEnded(first) || !inningsEnded(second)) return false;
  if (inningsEnded(third)) {
    const firstTotal = inningsList.filter(inn => inn.team === first.team).reduce((sum, inn) => sum + (inn.runs || 0), 0);
    const secondTotal = inningsList.filter(inn => inn.team === second.team).reduce((sum, inn) => sum + (inn.runs || 0), 0);
    if (third.team === first.team && firstTotal < secondTotal) return true;
    if (third.team === second.team && secondTotal < firstTotal) return true;
  }
  if (!fourth || !(fourth.balls || fourth.runs || inningsEnded(fourth))) return false;
  const battingTotal = inningsList.filter(inn => inn.team === fourth.team).reduce((sum, inn) => sum + (inn.runs || 0), 0);
  const bowlingTotal = inningsList.filter(inn => inn.team === fourth.bowlingTeam).reduce((sum, inn) => sum + (inn.runs || 0), 0);
  return battingTotal > bowlingTotal || inningsEnded(fourth);
}
