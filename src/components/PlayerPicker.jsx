import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search, UserPlus, X } from 'lucide-react';
import PlayerRole from './PlayerRole';
import { autoRegisterPlayer } from '../utils/playerDb';

const normalize = (name) => (name || '').trim().toLowerCase();

export default function PlayerPicker({ role, team, players, selected, unavailableName, onSelect, onClose }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState('');
  const nameInput = useRef(null);
  const name = query.trim();
  const unavailable = normalize(unavailableName);
  const filtered = players.filter(player => normalize(player.name).includes(normalize(query)));
  const duplicate = name && unavailable && normalize(name) === unavailable;

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    if (isAdding) nameInput.current?.focus();
  }, [isAdding]);

  const openAddPlayer = () => {
    setNewName(query.trim());
    setAddError('');
    setIsAdding(true);
  };

  const addPlayer = (event) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) { setAddError('Enter a player name.'); return; }
    if (normalize(trimmed) === unavailable) {
      setAddError('This player is already selected as the other batter. Choose a different player.');
      return;
    }
    // Reuse an existing directory record rather than creating a duplicate.
    const player = autoRegisterPlayer(trimmed);
    if (player) onSelect(player.name, { added: true });
  };

  const choose = (playerName) => {
    const trimmed = playerName.trim();
    if (!trimmed || normalize(trimmed) === unavailable) return;
    onSelect(trimmed);
  };

  return createPortal(
    <dialog ref={dialog} className="player-picker-dialog" aria-labelledby="player-picker-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === dialog.current) onClose(); }}>
      <div className="player-picker-shell">
        <header className="player-picker-header">
          <div>
            <PlayerRole role={role} />
            <h2 id="player-picker-title">{isAdding ? 'Add player' : `Choose ${role === 'bowler' ? 'bowler' : 'batter'}`}</h2>
            <p>{team}</p>
          </div>
          <button type="button" className="picker-close" aria-label="Close player selection" onClick={onClose}><X size={20} /></button>
        </header>
        {isAdding ? (
          <form className="player-picker-add-form" onSubmit={addPlayer}>
            <label className="form-label" htmlFor="picker-new-player">Player name</label>
            <input ref={nameInput} id="picker-new-player" className="form-input" value={newName}
              required maxLength={40} autoComplete="off" placeholder="Enter player name"
              aria-invalid={Boolean(addError)} aria-describedby={addError ? 'picker-add-error' : 'picker-add-help'}
              onChange={event => { setNewName(event.target.value); setAddError(''); }} />
            <p id="picker-add-help">Save to the Player Directory and select for this lineup. Existing names reuse the saved player.</p>
            {addError && <p id="picker-add-error" className="picker-unavailable" role="alert">{addError}</p>}
            <button type="submit" className="btn btn-primary"><UserPlus size={17} aria-hidden="true" /> Add &amp; select player</button>
          </form>
        ) : (<>
        <div className="picker-add-action"><button type="button" className="btn btn-secondary" onClick={openAddPlayer}><UserPlus size={17} aria-hidden="true" /> Add player</button></div>
        <form className="player-picker-search" onSubmit={event => { event.preventDefault(); const existing = players.find(player => normalize(player.name) === normalize(name)); if (existing && !duplicate) choose(existing.name); else if (name && !duplicate) openAddPlayer(); }}>
          <label htmlFor="player-picker-search">Search players</label>
          <div className="picker-search-input">
            <Search size={18} aria-hidden="true" />
            <input id="player-picker-search" className="form-input" value={query} autoFocus maxLength={40}
              autoComplete="off" placeholder="Search by name" onChange={event => setQuery(event.target.value)} />
          </div>
          {duplicate && <p className="picker-unavailable" role="status">Already selected as the other batter. Choose a different player.</p>}
        </form>
        <div className="player-picker-list" aria-label="Available players">
          {filtered.map(player => {
            const disabled = normalize(player.name) === unavailable;
            const active = normalize(player.name) === normalize(selected);
            return (
              <button key={normalize(player.name)} type="button" className={`picker-player ${active ? 'is-selected' : ''}`}
                disabled={disabled} aria-pressed={active} onClick={() => choose(player.name)}>
                <span><strong>{player.name}</strong>
                  <small>{disabled ? 'Already selected as the other batter' : player.isCaptain ? 'Captain' : 'Squad player'}</small>
                </span>
                {active && <Check size={18} aria-label="Selected" />}
              </button>
            );
          })}
          {filtered.length === 0 && <div className="picker-empty"><p>No matching squad players.</p><button type="button" className="btn btn-secondary" onClick={openAddPlayer}>Add {name ? `“${name}”` : 'player'}</button></div>}
        </div>
        </>)}
        <footer className="player-picker-footer"><button type="button" className="btn btn-secondary" onClick={isAdding ? () => setIsAdding(false) : onClose}>{isAdding ? 'Back to players' : 'Cancel'}</button></footer>
      </div>
    </dialog>, document.body
  );
}
