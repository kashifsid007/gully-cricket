import React, { useState } from 'react';
import { ArrowLeft, ArrowRightLeft, ChevronRight } from 'lucide-react';
import { autoRegisterPlayer } from '../utils/playerDb';
import { getTeamSquad } from '../utils/squadDb';
import PlayerPicker from './PlayerPicker';
import PlayerRole from './PlayerRole';

export default function StrikerSetupScreen(props) {
  return <OpeningLineup key={`${props.battingTeam}:${props.bowlingTeam}`} {...props} />;
}

function OpeningLineup({ battingTeam, bowlingTeam, chaseTarget, onStartGame, onBack }) {
  const [addedPlayers, setAddedPlayers] = useState({});
  const squadFor = (team) => {
    const squad = getTeamSquad(team);
    const names = new Set(squad.map(player => player.name.trim().toLowerCase()));
    return [...squad, ...(addedPlayers[team] || []).filter(player => !names.has(player.name.trim().toLowerCase()))];
  };
  const battingSquad = squadFor(battingTeam);
  const bowlingSquad = squadFor(bowlingTeam);
  const [striker, setStriker] = useState(battingSquad[0]?.name || '');
  const [nonStriker, setNonStriker] = useState(battingSquad[1]?.name || '');
  const [bowler, setBowler] = useState(bowlingSquad[0]?.name || '');
  const [pickerRole, setPickerRole] = useState(null);
  const [error, setError] = useState('');
  const selections = { striker, nonStriker, bowler };

  const handleSelect = (name, { added = false } = {}) => {
    if (added) {
      const team = pickerRole === 'bowler' ? bowlingTeam : battingTeam;
      setAddedPlayers(previous => ({
        ...previous,
        [team]: [...(previous[team] || []).filter(player => player.name.trim().toLowerCase() !== name.trim().toLowerCase()), { name, isCaptain: false }],
      }));
    }
    if (pickerRole === 'striker') setStriker(name);
    else if (pickerRole === 'nonStriker') setNonStriker(name);
    else setBowler(name);
    setError('');
    setPickerRole(null);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const lineup = { striker: striker.trim(), nonStriker: nonStriker.trim(), bowler: bowler.trim() };
    if (!lineup.striker || !lineup.nonStriker || !lineup.bowler) {
      setError('Choose two batters and an opening bowler.');
      return;
    }
    if (lineup.striker.toLowerCase() === lineup.nonStriker.toLowerCase()) {
      setError('Choose different players for striker and non-striker.');
      return;
    }
    Object.values(lineup).forEach(autoRegisterPlayer);
    onStartGame(lineup);
  };

  const playerButton = (role) => (
    <button type="button" className="lineup-player-select" onClick={() => setPickerRole(role)}
      aria-label={`Choose ${role === 'striker' ? 'striker' : role === 'nonStriker' ? 'non-striker' : 'opening bowler'}: ${selections[role] || 'not selected'}`}
      aria-haspopup="dialog">
      <span className="lineup-player-selection"><PlayerRole role={role} /><strong>{selections[role] || 'Choose a player'}</strong></span>
      <span className="lineup-change">Choose <ChevronRight size={18} aria-hidden="true" /></span>
    </button>
  );

  return (
    <div className="striker-setup-container opening-lineup">
      <header className="lineup-page-heading">
        {onBack && <button type="button" className="btn btn-secondary" onClick={onBack}><ArrowLeft size={16} />Back</button>}
        <span>Match lineup</span>
      </header>
      <div className="lineup-intro"><h1>Choose your opening lineup</h1><p>Tap a player to choose from the squad or enter a new name.</p></div>
      {chaseTarget && chaseTarget.runsNeeded > 0 && (
        <div className="innings-target-card" role="status">
          <div className="innings-target-label">SECOND INNINGS TARGET</div>
          <div className="innings-target-score">{chaseTarget.target}</div>
          <div className="innings-target-message">{battingTeam} need <strong>{chaseTarget.runsNeeded}</strong> {chaseTarget.runsNeeded === 1 ? 'run' : 'runs'} from <strong>{chaseTarget.ballsRemaining}</strong> {chaseTarget.ballsRemaining === 1 ? 'ball' : 'balls'} to win</div>
        </div>
      )}
      <form onSubmit={handleSubmit} className="opening-lineup-form">
        <section className="card lineup-selection-card" aria-label="Batting lineup">
          <div className="lineup-selection-heading"><div><span>Batting team</span><h2>{battingTeam}</h2></div><span>{battingSquad.length} players</span></div>
          {playerButton('striker')}
          <div className="lineup-swap-row"><button type="button" className="btn-swap-lineup" onClick={() => { setStriker(nonStriker); setNonStriker(striker); }}><ArrowRightLeft size={16} />Swap strike</button></div>
          {playerButton('nonStriker')}
          <p className="lineup-arrow-hint">The right arrow marks the batter facing the next ball. The left arrow marks the non-striker.</p>
        </section>
        <section className="card lineup-selection-card" aria-label="Bowling lineup">
          <div className="lineup-selection-heading"><div><span>Bowling team</span><h2>{bowlingTeam}</h2></div><span>{bowlingSquad.length} players</span></div>
          {playerButton('bowler')}
        </section>
        {error && <p className="lineup-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary">Confirm lineup &amp; start match</button>
      </form>
      {pickerRole && <PlayerPicker key={pickerRole} role={pickerRole} team={pickerRole === 'bowler' ? bowlingTeam : battingTeam}
        players={pickerRole === 'bowler' ? bowlingSquad : battingSquad} selected={selections[pickerRole]}
        unavailableName={pickerRole === 'striker' ? nonStriker : pickerRole === 'nonStriker' ? striker : ''}
        onSelect={handleSelect} onClose={() => setPickerRole(null)} />}
    </div>
  );
}
