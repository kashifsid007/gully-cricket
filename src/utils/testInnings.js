export const getFollowOnOrder = ([first, second], enforce) => {
  const next = enforce ? second : first;
  const last = enforce ? first : second;
  return [next.team, last.team];
};

export const hasFollowOn = (innings) => Boolean(
  innings[1]?.team && innings[2]?.team === innings[1].team,
);
export const canEnforceFollowOn = (firstInningsRuns, secondInningsRuns) =>
  Number(firstInningsRuns) - Number(secondInningsRuns) >= 5;
