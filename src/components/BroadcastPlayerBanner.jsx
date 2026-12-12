import React, { useState } from 'react';
import { Edit2, Camera, ArrowRightLeft } from 'lucide-react';
import PlayerRole from './PlayerRole';
import { getPlayerByName, updatePlayerPhoto, getPlayerInitials } from '../utils/playerDb';

function PlayerIdentity({ name, role, onRename, onPhotoChange }) {
  const profile = getPlayerByName(name);
  return (
    <div className="match-player-identity">
      <label className="match-player-avatar" title={`Change ${name}'s photo`}>
        {profile?.photo ? <img src={profile.photo} alt="" /> : <span aria-hidden="true">{getPlayerInitials(name)}</span>}
        <Camera className="match-player-camera" size={11} aria-hidden="true" />
        <input type="file" accept="image/*" aria-label={`Change ${name}'s photo`} onChange={event => onPhotoChange(name, event)} />
      </label>
      <div className="match-player-name-block">
        <div className="match-player-name-line">
          <strong>{name}</strong>
          <button type="button" className="match-player-edit" onClick={onRename} aria-label={`Rename ${name}`} title={`Rename ${name}`}><Edit2 size={13} /></button>
        </div>
        {role === 'bowler' ? <span className="match-bowler-label">Current bowler</span> : <PlayerRole role={role} />}
      </div>
    </div>
  );
}

export default function BroadcastPlayerBanner({
  battingTeam,
  bowlingTeam,
  strikerName,
  strikerStats,
  nonStrikerName,
  nonStrikerStats,
  bowlerName,
  bowlerStats,
  onSwapBatsmen,
  onRenameClick,
}) {
  const [, setRefreshKey] = useState(0);

  const handleQuickPhotoUpload = (name, event) => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 250 / img.width, 250 / img.height);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        updatePlayerPhoto(name, canvas.toDataURL('image/jpeg', 0.85));
        setRefreshKey(value => value + 1);
      };
      img.src = loadEvent.target.result;
    };
    reader.readAsDataURL(file);
  };

  const batters = [
    { name: strikerName, role: 'striker', stats: strikerStats },
    { name: nonStrikerName, role: 'nonStriker', stats: nonStrikerStats },
  ];
  const bowlingBalls = Number(bowlerStats.balls) || 0;
  const overs = `${Math.floor(bowlingBalls / 6)}.${bowlingBalls % 6}`;
  const economy = bowlingBalls ? ((Number(bowlerStats.runs) || 0) * 6 / bowlingBalls).toFixed(2) : '\u2014';

  return (
    <div className="live-player-panels">
      <section className="match-player-panel batting-panel" aria-labelledby="live-batting-title">
        <header className="match-player-panel-heading">
          <div><h2 id="live-batting-title">Batting</h2><p>{battingTeam}</p></div>
          <button type="button" className="panel-swap-strike" onClick={onSwapBatsmen}><ArrowRightLeft size={15} aria-hidden="true" />Swap strike</button>
        </header>
        <div className="match-player-table-scroll" role="region" aria-label="Current batters, scroll for all statistics" tabIndex={0}>
          <table className="match-player-table" aria-label="Current batting statistics">
            <thead><tr>
              <th scope="col">Batter</th><th scope="col"><abbr title="Runs">R</abbr></th><th scope="col"><abbr title="Balls faced">B</abbr></th>
              <th scope="col">4s</th><th scope="col">6s</th><th scope="col"><abbr title="Strike rate: runs per 100 balls">SR</abbr></th>
            </tr></thead>
            <tbody>{batters.map(({ name, role, stats }) => (
              <tr key={role} className={role === 'striker' ? 'is-on-strike' : ''}>
                <th scope="row"><PlayerIdentity name={name} role={role} onRename={() => onRenameClick(role, name)} onPhotoChange={handleQuickPhotoUpload} /></th>
                <td className="match-primary-stat">{stats.runs}</td><td>{stats.balls}</td><td>{stats.fours || 0}</td><td>{stats.sixes || 0}</td>
                <td>{Number(stats.balls) > 0 ? ((Number(stats.runs) || 0) * 100 / Number(stats.balls)).toFixed(2) : '\u2014'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className="match-player-panel bowling-panel" aria-labelledby="live-bowling-title">
        <header className="match-player-panel-heading"><div><h2 id="live-bowling-title">Bowling</h2><p>{bowlingTeam}</p></div></header>
        <div className="match-player-table-scroll" role="region" aria-label="Current bowler, scroll for all statistics" tabIndex={0}>
          <table className="match-player-table" aria-label="Current bowling statistics">
            <thead><tr>
              <th scope="col">Bowler</th><th scope="col"><abbr title="Overs bowled">O</abbr></th><th scope="col"><abbr title="Maiden overs">M</abbr></th>
              <th scope="col"><abbr title="Runs conceded">R</abbr></th><th scope="col"><abbr title="Wickets taken">W</abbr></th><th scope="col"><abbr title="Economy: runs conceded per over">Econ</abbr></th>
            </tr></thead>
            <tbody><tr>
              <th scope="row"><PlayerIdentity name={bowlerName} role="bowler" onRename={() => onRenameClick('bowler', bowlerName)} onPhotoChange={handleQuickPhotoUpload} /></th>
              <td>{overs}</td><td>{bowlerStats.maidens || 0}</td><td>{bowlerStats.runs}</td><td className="match-primary-stat">{bowlerStats.wickets}</td><td>{economy}</td>
            </tr></tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
