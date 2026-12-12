import { ArrowLeft, ArrowRight, CircleDot } from 'lucide-react';

const roles = {
  striker: { label: 'On strike', Icon: ArrowRight },
  nonStriker: { label: 'Non-striker', Icon: ArrowLeft },
  bowler: { label: 'Bowling', Icon: CircleDot },
};

export default function PlayerRole({ role }) {
  const { label, Icon } = roles[role];
  return (
    <span className={`tv-player-role role-marker role-${role}`}>
      <Icon size={15} strokeWidth={2.5} aria-hidden="true" />{label}
    </span>
  );
}
