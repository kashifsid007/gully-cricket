const value = (number) => Number(number) || 0;
export const MAX_UNDO_STEPS = 30;
const score = (innings) => ({ runs: value(innings?.runs), wickets: value(innings?.wickets), balls: value(innings?.balls) });
const sameScore = (left, right) => left.runs === right.runs && left.wickets === right.wickets && left.balls === right.balls;

export const adjustInningsScore = (innings, runs) => {
  const scoreBefore = score(innings);
  const total = scoreBefore.runs + runs;
  if (!Number.isSafeInteger(runs) || runs === 0 || !Number.isSafeInteger(total) || total < 0) return null;

  return {
    ...innings,
    runs: total,
    deliveries: [...(innings.deliveries || []), {
      kind: 'adjustment',
      over: Math.floor(scoreBefore.balls / 6) + 1,
      legal: false,
      runs,
      wickets: 0,
      scoreBefore,
      scoreAfter: { ...scoreBefore, runs: total },
      source: 'recorded',
    }],
  };
};

// Keep delivery facts separate from the current-over display and Undo snapshots.
export const createDeliveryRecord = (before, after, action, players = {}, recordedAt = new Date().toISOString()) => {
  if (!['runs', 'extras', 'wicket'].includes(action.type)) return null;
  const kinds = { wd: 'wide', nb: 'no-ball', b: 'bye', lb: 'leg-bye' };
  const kind = action.type === 'extras' ? kinds[action.subType] : action.type;
  if (!kind) return null;
  const scoreBefore = score(before);
  const scoreAfter = score(after);
  const legalBallDelta = scoreAfter.balls - scoreBefore.balls;
  const runs = scoreAfter.runs - scoreBefore.runs;
  const wickets = scoreAfter.wickets - scoreBefore.wickets;
  if (runs < 0 || wickets < 0 || wickets > 1 || ![0, 1].includes(legalBallDelta)) return null;
  const illegal = kind === 'wide' || kind === 'no-ball';
  if (legalBallDelta !== (illegal ? 0 : 1) || (illegal && runs === 0) || wickets !== (kind === 'wicket' ? 1 : 0)) return null;
  const dismissedBatter = kind === 'wicket'
    ? action.dismissedBatter || (action.whoIsOut === 'nonStriker' ? players.nonStrikerName : players.strikerName) || null
    : null;
  return {
    over: Math.floor(scoreBefore.balls / 6) + 1,
    ball: `${Math.floor(scoreBefore.balls / 6)}.${scoreBefore.balls % 6 + 1}`,
    legal: legalBallDelta === 1,
    kind, runs, wickets,
    batterRuns: action.type === 'runs' ? runs : 0,
    extras: action.type === 'extras' ? runs : 0,
    striker: players.strikerName || null,
    nonStriker: players.nonStrikerName || null,
    bowler: players.bowlerName || null,
    dismissedBatter,
    wicketType: kind === 'wicket' ? action.wicketType || null : null,
    scoreBefore, scoreAfter, recordedAt,
    source: recordedAt ? 'recorded' : 'recovered',
  };
};

const inferAction = (before, after) => {
  const ballDelta = value(after.balls) - value(before.balls);
  const runDelta = value(after.runs) - value(before.runs);
  const wicketDelta = value(after.wickets) - value(before.wickets);
  if (runDelta < 0 || ![0, 1].includes(ballDelta) || ![0, 1].includes(wicketDelta)) return null;
  const extras = [['wide', 'wd'], ['noBall', 'nb'], ['bye', 'b'], ['legBye', 'lb']]
    .map(([field, subType]) => ({ subType, delta: value(after.extras?.[field]) - value(before.extras?.[field]) }));
  const changedExtras = extras.filter(extra => extra.delta !== 0);
  if (wicketDelta === 1 && ballDelta === 1) {
    if (runDelta !== 0 || changedExtras.length > 0) return null;
    const dismissed = Object.entries(after.batsmen || {}).find(([name, batter]) => batter.out && !before.batsmen?.[name]?.out);
    return { type: 'wicket', dismissedBatter: dismissed?.[0], wicketType: dismissed?.[1]?.howOut };
  }
  if (changedExtras.length === 1 && wicketDelta === 0) {
    const { subType, delta } = changedExtras[0];
    const illegal = subType === 'wd' || subType === 'nb';
    if (delta === runDelta && (illegal ? delta === 1 : delta > 0 && delta <= 4) && ballDelta === (illegal ? 0 : 1)) {
      return { type: 'extras', subType, value: delta };
    }
  }
  return ballDelta === 1 && wicketDelta === 0 && changedExtras.length === 0 && [0, 1, 2, 3, 4, 6].includes(runDelta)
    ? { type: 'runs', value: runDelta } : null;
};

// Older matches retained pre-action states for Undo. Recover only transitions
// evidenced by those states; never invent deliveries from an aggregate score.
export const restoreDeliveryHistory = (inningsList = [], history = []) => {
  const recovered = inningsList.map(() => []);
  history.forEach((snapshot, index) => {
    const inningsIndex = snapshot.currentInningsIndex;
    const before = snapshot.inningsList?.[inningsIndex];
    const after = (history[index + 1]?.inningsList || inningsList)?.[inningsIndex];
    if (!before || !after || !recovered[inningsIndex]) return;
    const action = inferAction(before, after);
    if (!action) return;
    const delivery = createDeliveryRecord(before, after, action, snapshot, null);
    if (delivery) recovered[inningsIndex].push(delivery);
  });
  return inningsList.map((innings, index) => ({
    ...innings,
    deliveries: Array.isArray(innings.deliveries) && innings.deliveries.length > 0 ? innings.deliveries : recovered[index],
  }));
};

export const getDeliveryCoverage = (innings) => {
  const deliveries = innings?.deliveries || [];
  let previous = { runs: 0, wickets: 0, balls: 0 };
  let complete = true;
  deliveries.forEach(delivery => {
    if (!delivery.scoreBefore || !sameScore(previous, delivery.scoreBefore)) complete = false;
    previous = delivery.scoreAfter || previous;
  });
  return { complete: complete && sameScore(previous, score(innings)), recovered: deliveries.some(delivery => delivery.source === 'recovered') };
};

// Delivery logs live once per innings. Undo saves lengths, not another full copy
// of every delivery on every ball, so long matches remain practical to sync.
export const captureInningsForUndo = (inningsList) => ({
  inningsList: JSON.parse(JSON.stringify(inningsList.map(innings => ({ ...innings, deliveries: undefined })))),
  deliveryCounts: inningsList.map(innings => innings.deliveries?.length || 0),
});

export const restoreInningsForUndo = (snapshot, currentInningsList, priorHistory) => {
  if (!Array.isArray(snapshot.deliveryCounts)) return restoreDeliveryHistory(snapshot.inningsList, priorHistory);
  return snapshot.inningsList.map((innings, index) => ({
    ...innings,
    deliveries: (currentInningsList[index]?.deliveries || []).slice(0, snapshot.deliveryCounts[index] || 0),
  }));
};

// Older saves can contain a full innings snapshot for every ball. Keep a useful
// Undo window while retaining their delivery log for the scorecard.
export const compactMatchHistory = (match) => {
  const history = Array.isArray(match?.history) ? match.history : [];
  if (history.length <= MAX_UNDO_STEPS) return match;
  const inningsList = restoreDeliveryHistory(match.inningsList || [], history);
  return { ...match, inningsList, history: history.slice(-MAX_UNDO_STEPS) };
};

export const describeDelivery = (delivery) => {
  const count = delivery.runs;
  if (delivery.kind === 'adjustment') return `Score adjustment · ${count > 0 ? '+' : ''}${count} ${Math.abs(count) === 1 ? 'run' : 'runs'}`;
  if (delivery.kind === 'wicket') return `${delivery.dismissedBatter || 'Batter'} out${delivery.wicketType ? ` (${delivery.wicketType})` : ''}`;
  const labels = { wide: 'Wide', 'no-ball': 'No ball', bye: 'Bye', 'leg-bye': 'Leg bye' };
  if (labels[delivery.kind]) return `${labels[delivery.kind]} · ${count} ${count === 1 ? 'extra' : 'extras'}`;
  return count === 0 ? 'Dot ball' : `${count} ${count === 1 ? 'run' : 'runs'}`;
};
