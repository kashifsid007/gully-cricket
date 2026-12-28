import React, { useState } from 'react';
import { Trophy, RefreshCw, Calendar, Share2, X } from 'lucide-react';
import BroadcastScorecard from './BroadcastScorecard';
import ShareModal from './ShareModal';
import BallByBallHistory from './BallByBallHistory';
import TestSummaryScorecard from './TestSummaryScorecard';
import { hasFollowOn } from '../utils/testInnings';
import { autoRegisterPlayer, getPlayerByName, getPlayerInitials } from '../utils/playerDb';

export default function SummaryScreen({
  inningsList,
  matchSettings,
  toss,
  endedByTime,
  onResetMatch,
  onGoToHistory,
  onUndoResult,
  onRenameInningsBatter,
  playerHighlight,
}) {
  const [showShareModal, setShowShareModal] = useState(false);
  const [reviewView, setReviewView] = useState('scorecard');
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameName, setRenameName] = useState('');
  const [renameError, setRenameError] = useState('');

  const saveBatterName = (event) => {
    event.preventDefault();
    if (!renameTarget || !onRenameInningsBatter) return;
    const name = renameName.trim();
    if (!name) { setRenameError('Enter a player name.'); return; }
    const players = renameTarget.role === 'bowler'
      ? inningsList[renameTarget.inningsIndex]?.bowlers || {}
      : inningsList[renameTarget.inningsIndex]?.batsmen || {};
    if (name !== renameTarget.oldName && Object.keys(players).some(existing => existing.toLowerCase() === name.toLowerCase())) {
      setRenameError('This player is already in this innings.');
      return;
    }
    autoRegisterPlayer(name);
    onRenameInningsBatter(renameTarget.role, renameTarget.oldName, name, renameTarget.inningsIndex);
    setRenameTarget(null);
    setRenameError('');
  };

  // Calculate result text
  const getMatchResult = () => {
    const isTest = matchSettings?.format === 'test';
    if (isTest && endedByTime) return 'Match Drawn — two-day limit reached';
    
    if (isTest) {
      const playedInnings = inningsList.filter(inn => inn.balls > 0 || inn.runs > 0 || inn.declared || inn.wickets > 0 || inn.allOutForce);
      const numInnings = playedInnings.length;

      if (numInnings < 2) {
        return "Match drawn (Incomplete data)";
      }

      let team1Total = 0;
      let team2Total = 0;

      inningsList.forEach(inn => {
        if (inn.team === toss?.battingFirst) {
          team1Total += inn.runs;
        } else {
          team2Total += inn.runs;
        }
      });

      const team1Name = toss?.battingFirst || 'Team A';
      const team2Name = toss?.bowlingFirst || 'Team B';

      const lastInningsIndex = playedInnings.length - 1;
      const lastInnings = playedInnings[lastInningsIndex];
      
      if (lastInningsIndex === 3) {
        const chasingTeam = lastInnings.team;
        const defendingTeam = lastInnings.bowlingTeam;
        
        const chasingTeamTotal = chasingTeam === team1Name ? team1Total : team2Total;
        const defendingTeamTotal = defendingTeam === team1Name ? team1Total : team2Total;
        
        if (chasingTeamTotal > defendingTeamTotal) {
          const wicketsLeft = 10 - lastInnings.wickets;
          return `${chasingTeam} won by ${wicketsLeft} wickets!`;
        } else {
          const isFinished = lastInnings.wickets === 10 || lastInnings.declared || lastInnings.allOutForce;
          if (isFinished) {
            if (chasingTeamTotal < defendingTeamTotal) {
              const margin = defendingTeamTotal - chasingTeamTotal;
              return `${defendingTeam} won by ${margin} runs!`;
            } else {
              return "Match Tied!";
            }
          }
        }
      }

      if (lastInningsIndex === 2) {
        const thirdInnings = playedInnings[2];
        const isFinished = thirdInnings.wickets === 10 || thirdInnings.declared || thirdInnings.allOutForce;
        if (isFinished) {
          if (thirdInnings.team === team2Name) {
            if (team2Total < team1Total) {
              const margin = team1Total - team2Total;
              return `${team1Name} won by an innings and ${margin} runs!`;
            }
          } else {
            if (team1Total < team2Total) {
              const margin = team2Total - team1Total;
              return `${team2Name} won by an innings and ${margin} runs!`;
            }
          }
        }
      }

      if (team1Total > team2Total) {
        return `${team1Name} led by ${team1Total - team2Total} runs (Match Ended)`;
      } else if (team2Total > team1Total) {
        return `${team2Name} led by ${team2Total - team1Total} runs (Match Ended)`;
      } else {
        return "Match Tied / Drawn!";
      }

    } else {
      if (inningsList.length < 2) return "Match Incomplete";
      
      const firstInnings = inningsList[0];
      const secondInnings = inningsList[1];
      
      const team1Name = firstInnings.team;
      const team2Name = secondInnings.team;
      
      if (secondInnings.runs > firstInnings.runs) {
        const wicketsLeft = 10 - secondInnings.wickets;
        return `${team2Name} won by ${wicketsLeft} wickets!`;
      } else if (secondInnings.wickets === 10 || secondInnings.declared || secondInnings.allOutForce || (secondInnings.balls === (matchSettings?.overs * 6))) {
        if (firstInnings.runs > secondInnings.runs) {
          const margin = firstInnings.runs - secondInnings.runs;
          return `${team1Name} won by ${margin} runs!`;
        } else {
          return "Match Tied!";
        }
      }
      return "Match Incomplete";
    }
  };

  const getFormatLabel = () => {
    return matchSettings?.format === 'test' ? 'Test Match' : `${matchSettings?.overs || 5} Overs Match`;
  };

  const renderInningsDetails = (innings, index) => {
    const batsmen = Object.entries(innings?.batsmen || {});
    const bowlers = Object.entries(innings?.bowlers || {});
    const extras = innings?.extras || { wide: 0, noBall: 0, bye: 0, legBye: 0 };

    return (
      <div key={index} style={{ animation: 'pop-in 0.3s ease' }}>
        {/* TV Graphic Scorecard View */}
        <BroadcastScorecard
          teamName={innings.team}
          opponentName={innings.bowlingTeam || (innings.team === matchSettings?.team1 ? matchSettings?.team2 : matchSettings?.team1)}
          oversLimit={matchSettings?.format === 'test' ? null : matchSettings?.overs}
          completed
          runs={innings.runs}
          wickets={innings.wickets}
          balls={innings.balls}
          isTest={matchSettings?.format === 'test'}
          inningsIndex={inningsList.indexOf(innings)}
          inningsList={inningsList}
          strikerName={innings.strikerName}
          nonStrikerName={innings.nonStrikerName}
          strikerStats={innings.batsmen?.[innings.strikerName]}
          nonStrikerStats={innings.batsmen?.[innings.nonStrikerName]}
          bowlerName={innings.bowlerName}
          bowlerStats={innings.bowlers?.[innings.bowlerName]}
          playerHighlight={playerHighlight}
          onRenameClick={onRenameInningsBatter ? (role, oldName) => {
            setRenameTarget({ role, oldName, inningsIndex: inningsList.indexOf(innings) });
            setRenameName(oldName);
            setRenameError('');
          } : null}
        />

        {/* Batsmen Table */}
        <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px', marginTop: '16px', textTransform: 'uppercase' }}>
          Batting Scorecard
        </h4>
        <div className="table-container card" style={{ padding: '10px', marginBottom: '16px' }}>
          <table className="scorecard-table">
            <thead>
              <tr>
                <th>Batter</th>
                <th>Dismissal</th>
                <th className="runs-col">R</th>
                <th className="stat-col">B</th>
                <th className="stat-col">4s</th>
                <th className="stat-col">6s</th>
                <th className="stat-col">SR</th>
              </tr>
            </thead>
            <tbody>
              {batsmen.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No batting stats available</td>
                </tr>
              ) : (
                batsmen.map(([name, stats]) => {
                  const p = getPlayerByName(name);
                  return (
                    <tr key={name}>
                      <td style={{ fontWeight: '500', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div className="player-avatar-wrapper small">
                          {p && p.photo ? (
                            <img src={p.photo} alt={name} className="player-avatar-img" />
                          ) : (
                            <div className="player-avatar-initials">
                              {getPlayerInitials(name)}
                            </div>
                          )}
                        </div>
                        {name}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                        {stats.out ? `out (${stats.howOut || 'b'})` : 'not out'}
                      </td>
                      <td className="runs-col">{stats.runs}</td>
                      <td className="stat-col">{stats.balls}</td>
                      <td className="stat-col">{stats.fours}</td>
                      <td className="stat-col">{stats.sixes}</td>
                      <td className="stat-col">
                        {stats.balls > 0 ? ((stats.runs / stats.balls) * 100).toFixed(1) : '0.0'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Extras Row */}
        <div className="extras-row">
          <span>Extras: <strong>{(extras.wide || 0) + (extras.noBall || 0) + (extras.bye || 0) + (extras.legBye || 0)}</strong></span>
          <span style={{ fontSize: '0.75rem' }}>
            Wd: {extras.wide || 0} | Nb: {extras.noBall || 0} | B: {extras.bye || 0} | Lb: {extras.legBye || 0}
          </span>
        </div>

        {/* Bowlers Table */}
        <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase' }}>
          Bowling Scorecard
        </h4>
        <div className="table-container card" style={{ padding: '10px' }}>
          <table className="scorecard-table">
            <thead>
              <tr>
                <th>Bowler</th>
                <th className="stat-col">O</th>
                <th className="stat-col">M</th>
                <th className="stat-col">R</th>
                <th className="stat-col font-bold">W</th>
                <th className="stat-col">Econ</th>
              </tr>
            </thead>
            <tbody>
              {bowlers.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No bowling stats available</td>
                </tr>
              ) : (
                bowlers.map(([name, stats]) => {
                  const oversStr = `${Math.floor(stats.balls / 6)}.${stats.balls % 6}`;
                  const econ = stats.balls > 0 ? ((stats.runs / stats.balls) * 6).toFixed(2) : '0.00';
                  const p = getPlayerByName(name);
                  return (
                    <tr key={name}>
                      <td style={{ fontWeight: '500', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div className="player-avatar-wrapper small">
                          {p && p.photo ? (
                            <img src={p.photo} alt={name} className="player-avatar-img" />
                          ) : (
                            <div className="player-avatar-initials bowler">
                              {getPlayerInitials(name)}
                            </div>
                          )}
                        </div>
                        {name}
                      </td>
                      <td className="stat-col">{oversStr}</td>
                      <td className="stat-col">{stats.maidens}</td>
                      <td className="stat-col">{stats.runs}</td>
                      <td className="stat-col" style={{ fontWeight: 'bold', color: 'var(--secondary)' }}>{stats.wickets}</td>
                      <td className="stat-col">{econ}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {innings.fallOfWickets?.length > 0 && <div className="summary-fall-of-wickets">
          <h4>Fall of wickets</h4>
          <p>{innings.fallOfWickets.map(wicket => `${wicket.wickets}-${wicket.score} (${wicket.overs} ov)`).join(' · ')}</p>
        </div>}
      </div>
    );
  };

  const activeInningsList = inningsList.map((inn, index) => ({ inn, index })).filter(({ inn, index }) => inn.runs > 0 || inn.balls > 0 || inn.declared || inn.allOutForce || inn.wickets > 0 || inn.deliveries?.length || index === 0);
  const currentDisplayedInnings = activeInningsList.at(-1)?.inn || inningsList[0];
  const currentDisplayedIndex = activeInningsList.at(-1)?.index || 0;

  return (
    <div className="summary-screen-container">
      {/* Trophy Header Section */}
      <div className="summary-header">
        
        {/* Match Result Banner */}
        <div className="summary-result-banner">
          <div className="summary-title-row"><Trophy size={20} aria-hidden="true" /><h2 className="summary-result-title">{getMatchResult()}</h2></div>
          <div className="summary-result-actions">
            <span className="summary-result-subtitle">
              <Calendar size={12} /> {getFormatLabel()}
            </span>
            <button 
              className="btn btn-secondary" 
              onClick={() => setShowShareModal(true)}
            >
              <Share2 size={12} /> Share
            </button>
          </div>
          {matchSettings?.format === 'test' && hasFollowOn(inningsList) && <p className="follow-on-status">Follow-on enforced</p>}
        </div>
      </div>

      {/* Scorecard Tabs */}
      <div className="match-review-tabs" role="group" aria-label="Match review">
        <button type="button" aria-pressed={reviewView === 'scorecard'} onClick={() => setReviewView('scorecard')}>Scorecard</button>
        {matchSettings?.format === 'test' && <button type="button" aria-pressed={reviewView === 'totals'} onClick={() => setReviewView('totals')}>Summary scorecard</button>}
        <button type="button" aria-pressed={reviewView === 'deliveries'} onClick={() => setReviewView('deliveries')}>Ball-by-ball</button>
      </div>
      {reviewView === 'deliveries' ? <BallByBallHistory inningsList={inningsList} initialInningsIndex={currentDisplayedIndex} />
        : reviewView === 'totals' && matchSettings?.format === 'test' ? <TestSummaryScorecard inningsList={inningsList} teamNames={[matchSettings?.team1, matchSettings?.team2]} /> : <div>
        {activeInningsList.map(({ inn, index }) => (
          <section className="summary-innings-section" key={index} aria-label={`Innings ${index + 1}: ${inn.team}`}>
            <h3 className="summary-innings-heading">Innings {index + 1} · {inn.team}</h3>
            {renderInningsDetails(inn, index)}
          </section>
        ))}
      </div>}

      {/* Action buttons */}
      <div style={{ marginTop: 'auto', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {onUndoResult && <button type="button" className="btn btn-secondary" onClick={onUndoResult}>Undo last action and resume match</button>}
        <button className="btn btn-primary" onClick={onResetMatch}>
          <RefreshCw size={16} /> Score New Match
        </button>
        <button className="btn btn-secondary" onClick={onGoToHistory}>
          View Match History Archive
        </button>
      </div>

      {/* SHARE SCORECARD MODAL */}
      {renameTarget && <div className="overlay" role="presentation">
        <div className="modal" role="dialog" aria-modal="true" aria-label="Rename batter">
          <div className="tournament-modal-header">
            <h3 className="modal-title">Rename {renameTarget.role === 'striker' ? 'striker' : renameTarget.role === 'bowler' ? 'bowler' : 'non-striker'}</h3>
            <button type="button" className="edit-name-btn" aria-label="Close rename" onClick={() => setRenameTarget(null)}><X size={18} /></button>
          </div>
          <form onSubmit={saveBatterName}>
            <label className="form-label" htmlFor="summary-batter-name">Player name</label>
            <input id="summary-batter-name" className="form-input" value={renameName} onChange={event => setRenameName(event.target.value)} autoFocus />
            {renameError && <p className="lineup-error" role="alert">{renameError}</p>}
            <button type="submit" className="btn btn-primary" style={{ marginTop: '12px' }}>Save name</button>
          </form>
        </div>
      </div>}
      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        matchSettings={matchSettings}
        currentInnings={currentDisplayedInnings}
        stumpsStatus={null}
        resultText={getMatchResult()}
        inningsList={inningsList}
        currentInningsIndex={currentDisplayedIndex}
      />
    </div>
  );
}
