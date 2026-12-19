export const FOLLOW_ON_MINIMUM_LEAD = 100;

export const getFollowOnOrder = ([first, second], enforce) => {
  const next = enforce ? second : first;
  const last = enforce ? first : second;
  return [next.team, last.team];
};

export const hasFollowOn = (innings) => Boolean(
  innings[1]?.team && innings[2]?.team === innings[1].team,
);
