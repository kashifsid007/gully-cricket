import React, { useState } from 'react';
import { Edit2, Camera } from 'lucide-react';
import { getPlayerByName, updatePlayerPhoto, getPlayerInitials } from '../utils/playerDb';

function PlayerIdentity({ name, onRename, onPhotoChange }) {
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
        <span className="match-bowler-label">Current bowler</span>
      </div>
    </div>
  );
}

export default function BroadcastPlayerBanner({
  bowlingTeam,
  bowlerName,
  bowlerStats,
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

  const bowlingBalls = Number(bowlerStats.balls) || 0;
  const overs = `${Math.floor(bowlingBalls / 6)}.${bowlingBalls % 6}`;
  const economy = bowlingBalls ? ((Number(bowlerStats.runs) || 0) * 6 / bowlingBalls).toFixed(2) : '\u2014';

  return (
    <div className="live-player-panels">
      <section className="match-player-panel bowling-panel" aria-labelledby="live-bowling-title">
        <header className="match-player-panel-heading"><div><h2 id="live-bowling-title">Bowling</h2><p>{bowlingTeam}</p></div></header>
        <div className="match-player-table-scroll" role="region" aria-label="Current bowler, scroll for all statistics" tabIndex={0}>
          <table className="match-player-table" aria-label="Current bowling statistics">
            <thead><tr>
              <th scope="col">Bowler</th><th scope="col"><abbr title="Overs bowled">O</abbr></th><th scope="col"><abbr title="Maiden overs">M</abbr></th>
              <th scope="col"><abbr title="Runs conceded">R</abbr></th><th scope="col"><abbr title="Wickets taken">W</abbr></th><th scope="col"><abbr title="Economy: runs conceded per over">Econ</abbr></th>
            </tr></thead>
            <tbody><tr>
              <th scope="row"><PlayerIdentity name={bowlerName} onRename={() => onRenameClick('bowler', bowlerName)} onPhotoChange={handleQuickPhotoUpload} /></th>
              <td>{overs}</td><td>{bowlerStats.maidens || 0}</td><td>{bowlerStats.runs}</td><td className="match-primary-stat">{bowlerStats.wickets}</td><td>{economy}</td>
            </tr></tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
