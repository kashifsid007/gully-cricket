import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const overs = (balls = 0) => `${Math.floor(balls / 6)}.${balls % 6}`;

export default function LiveScorecardDialog({ inningsList, currentInningsIndex, onClose }) {
  const dialog = useRef(null);
  const [selectedInnings, setSelectedInnings] = useState(currentInningsIndex);
  const availableInnings = (inningsList || []).filter((innings, index) => innings && index <= currentInningsIndex);
  const innings = inningsList?.[selectedInnings] || availableInnings[0];
  const batsmen = Object.entries(innings?.batsmen || {});
  const bowlers = Object.entries(innings?.bowlers || {});
  const extras = innings?.extras || {};
  const extraRuns = Object.values(extras).reduce((sum, value) => sum + (Number(value) || 0), 0);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return createPortal(
    <dialog ref={dialog} className="delivery-history-dialog live-scorecard-dialog" aria-labelledby="live-scorecard-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === dialog.current) onClose(); }}>
      <div className="delivery-dialog-shell">
        <header className="delivery-dialog-heading">
          <div><h2 id="live-scorecard-title">Live scorecard</h2><p>Full player stats for this match</p></div>
          <button type="button" className="picker-close" aria-label="Close live scorecard" onClick={onClose}><X size={20} /></button>
        </header>
        <div className="delivery-dialog-body">
          {availableInnings.length > 1 && <div className="tabs-header live-scorecard-tabs" role="group" aria-label="Select innings">
            {availableInnings.map((item, index) => <button type="button" key={index}
              className={`tab-btn ${selectedInnings === index ? 'active' : ''}`}
              aria-pressed={selectedInnings === index} onClick={() => setSelectedInnings(index)}>
              Inn {index + 1}<span className="summary-innings-team" title={item.team}>{item.team}</span>
            </button>)}
          </div>}
          {innings && <>
            <div className="live-scorecard-total">
              <div><strong>{innings.team}</strong><span>{selectedInnings === currentInningsIndex ? 'Live innings' : `Innings ${selectedInnings + 1}`}</span></div>
              <div><strong>{innings.runs || 0}/{innings.wickets || 0}</strong><span>{overs(innings.balls || 0)} overs</span></div>
            </div>
            <h3 className="live-scorecard-section-title">Batting</h3>
            <div className="table-container card live-scorecard-table-wrap"><table className="scorecard-table">
              <thead><tr><th>Batter</th><th>Dismissal</th><th className="runs-col">R</th><th className="stat-col">B</th><th className="stat-col">4s</th><th className="stat-col">6s</th><th className="stat-col">SR</th></tr></thead>
              <tbody>{batsmen.length ? batsmen.map(([name, stats]) => <tr key={name}>
                <td>{name}</td><td>{stats.out ? `out (${stats.howOut || 'b'})` : 'not out'}</td>
                <td className="runs-col">{stats.runs || 0}</td><td className="stat-col">{stats.balls || 0}</td>
                <td className="stat-col">{stats.fours || 0}</td><td className="stat-col">{stats.sixes || 0}</td>
                <td className="stat-col">{stats.balls ? ((stats.runs || 0) * 100 / stats.balls).toFixed(1) : '0.0'}</td>
              </tr>) : <tr><td colSpan="7">No batting stats yet</td></tr>}</tbody>
            </table></div>
            <div className="extras-row"><span>Extras: <strong>{extraRuns}</strong></span><span>Wd: {extras.wide || 0} | Nb: {extras.noBall || 0} | B: {extras.bye || 0} | Lb: {extras.legBye || 0}</span></div>
            <h3 className="live-scorecard-section-title">Bowling</h3>
            <div className="table-container card live-scorecard-table-wrap"><table className="scorecard-table">
              <thead><tr><th>Bowler</th><th className="stat-col">O</th><th className="stat-col">M</th><th className="stat-col">R</th><th className="stat-col">W</th><th className="stat-col">Econ</th></tr></thead>
              <tbody>{bowlers.length ? bowlers.map(([name, stats]) => <tr key={name}>
                <td>{name}</td><td className="stat-col">{overs(stats.balls || 0)}</td>
                <td className="stat-col">{stats.maidens || 0}</td><td className="stat-col">{stats.runs || 0}</td>
                <td className="stat-col">{stats.wickets || 0}</td>
                <td className="stat-col">{stats.balls ? ((stats.runs || 0) * 6 / stats.balls).toFixed(2) : '0.00'}</td>
              </tr>) : <tr><td colSpan="6">No bowling stats yet</td></tr>}</tbody>
            </table></div>
            {innings.fallOfWickets?.length > 0 && <section className="live-scorecard-fow">
              <h3 className="live-scorecard-section-title">Fall of wickets</h3>
              <p>{innings.fallOfWickets.map((fall, index) => typeof fall === 'string' ? fall : `${fall.score ?? fall.runs ?? '?'}-${fall.wickets ?? fall.wicket ?? index + 1} (${fall.overs ?? fall.over ?? overs(fall.balls || 0)} ov)`).join(' · ')}</p>
            </section>}
          </>}
        </div>
      </div>
    </dialog>, document.body
  );
}
