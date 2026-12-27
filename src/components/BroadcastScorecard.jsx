import React from 'react';
import { ArrowRightLeft, Edit2 } from 'lucide-react';

export default function BroadcastScorecard({
  teamName,
  opponentName,
  oversLimit = null,
  runs,
  wickets,
  balls,
  isTest = false,
  inningsIndex = 0,
  stumpsStatus = null,
  completed = false,
  targetInfo = null,
  inningsList = [],
  strikerName = '',
  nonStrikerName = '',
  strikerStats = null,
  nonStrikerStats = null,
  bowlerName = '',
  bowlerStats = null,
  playerHighlight = null,
  onRenameClick = null,
  onSwapBatsmen = null,
}) {
  const overs = `${Math.floor(balls / 6)}.${balls % 6}`;
  const runRate = balls > 0 ? ((runs / balls) * 6).toFixed(2) : '0.00';
  const innings = inningsList[inningsIndex];
  const leadingBatter = Object.entries(innings?.batsmen || {}).sort((a, b) =>
    (Number(b[1]?.runs) || 0) - (Number(a[1]?.runs) || 0)
  )[0];
  const leadingBowler = Object.entries(innings?.bowlers || {}).sort((a, b) =>
    (Number(b[1]?.wickets) || 0) - (Number(a[1]?.wickets) || 0)
      || (Number(a[1]?.runs) || 0) - (Number(b[1]?.runs) || 0)
  )[0];
  const battingPair = [
    { name: strikerName, role: 'striker', stats: strikerStats },
    { name: nonStrikerName, role: 'nonStriker', stats: nonStrikerStats },
  ].filter(player => player.name);
  const highlight = playerHighlight?.inningsIndex === inningsIndex ? playerHighlight : null;
  const highlightedBatter = highlight?.role === 'batter' ? highlight : null;
  const highlightedBowler = highlight?.role === 'bowler' ? highlight : null;

  return (
    <section className="match-scorecard" aria-label={completed ? 'Final scorecard' : 'Live scorecard'}>
      <div className="match-heading">
        <h1>{teamName} <span>vs</span> {opponentName || 'Opposition'}</h1>
        <span className={`score-live-badge ${completed ? 'is-complete' : ''}`}><span aria-hidden="true" />{completed ? 'FINAL' : stumpsStatus ? 'STUMPS' : 'LIVE'}</span>
      </div>
      <div className="score-hero">
        <div className="score-total">
          <span className="score-team-label">{teamName} · Batting</span>
          <strong key={`${runs}-${wickets}`} className="score-value-update" aria-label={`${runs} runs for ${wickets} wickets`}>{runs}/{wickets}</strong>
        </div>
        <div className="score-context" aria-label="Innings highlights">
          {!battingPair.length && <span className="score-context-kicker">{isTest ? 'TEST' : 'MATCH'} · INNINGS {inningsIndex + 1}</span>}
          {battingPair.length ? battingPair.map(player => (
            <div className="score-batter-line" key={player.role} aria-label={`${player.role === 'striker' ? 'Striker' : 'Non-striker'} ${player.name}`}>
              <i className={`score-strike-triangle ${player.role === 'nonStriker' ? 'is-non-striker' : ''}`} aria-hidden="true" />
              <div className="score-batter-details">
                <strong key={highlightedBatter?.name === player.name ? highlightedBatter.id : player.name}
                  className={highlightedBatter?.name === player.name ? `score-player-highlight ${highlightedBatter.type.toLowerCase()}` : ''}
                  aria-label={highlightedBatter?.name === player.name ? `${player.name}: ${highlightedBatter.type.toLowerCase()}` : undefined}>
                  {highlightedBatter?.name === player.name ? highlightedBatter.type : player.name}
                </strong>
                {onRenameClick && <button type="button" className="score-batter-edit" onClick={() => onRenameClick(player.role, player.name)} aria-label={`Rename ${player.role === 'striker' ? 'striker' : 'non-striker'} ${player.name}`} title={`Rename ${player.name}`}><Edit2 size={10} aria-hidden="true" /></button>}
                <b>{player.stats?.runs || 0} ({player.stats?.balls || 0})</b>
              </div>
            </div>
          )) : <>
            {leadingBatter ? <div className="score-context-line"><span>TOP BATTER</span><strong>{leadingBatter[0]} <b>{leadingBatter[1]?.runs || 0} ({leadingBatter[1]?.balls || 0})</b></strong></div>
              : <strong className="score-context-empty">{completed ? 'FINAL SCORE' : 'LIVE SCORING'}</strong>}
          </>}
          {bowlerName ? <div className="score-batter-line score-bowler-line" aria-label={`Bowler ${bowlerName}`}>
            <i className="score-bowler-dot" aria-hidden="true" />
            <div className="score-batter-details">
              <strong key={highlightedBowler?.name === bowlerName ? highlightedBowler.id : bowlerName}
                className={highlightedBowler?.name === bowlerName ? `score-player-highlight ${highlightedBowler.type.toLowerCase()}` : ''}
                aria-label={highlightedBowler?.name === bowlerName ? `${bowlerName}: wicket` : undefined}>
                {highlightedBowler?.name === bowlerName ? highlightedBowler.type : bowlerName}
              </strong>
              {onRenameClick && <button type="button" className="score-batter-edit" onClick={() => onRenameClick('bowler', bowlerName)} aria-label={`Rename bowler ${bowlerName}`} title={`Rename ${bowlerName}`}><Edit2 size={10} aria-hidden="true" /></button>}
              <b>{bowlerStats?.wickets || 0}/{bowlerStats?.runs || 0}</b>
            </div>
          </div> : leadingBowler && <div className="score-context-line"><span>TOP BOWLER</span><strong>{leadingBowler[0]} <b>{leadingBowler[1]?.wickets || 0}/{leadingBowler[1]?.runs || 0}</b></strong></div>}
          {onSwapBatsmen && <button type="button" className="score-swap-button" onClick={onSwapBatsmen} aria-label="Swap striker and non-striker"><ArrowRightLeft size={12} aria-hidden="true" /> Swap strike</button>}
        </div>
        <div className="score-details">
          <span><strong>{overs}</strong>{oversLimit ? ` / ${oversLimit}` : ''} overs</span>
          <span>Run rate <strong>{runRate}</strong></span>
          {targetInfo?.target != null && <span>Target <strong>{targetInfo.target}</strong></span>}
          {targetInfo?.isChasing && targetInfo?.reqRunRate && <span>Required RR <strong>{targetInfo.reqRunRate}</strong></span>}
        </div>
      </div>
      {stumpsStatus && <div className="score-stumps">{stumpsStatus}</div>}
      {isTest && inningsList.length > 0 && (
        <div className="broadcast-test-summary">
          {inningsList.map((inn, idx) => (
            <div key={idx} className={`test-inn-pill ${idx === inningsIndex ? 'active' : ''}`}>
              <span className="inn-num">Inn {idx + 1}:</span>
              <span className="inn-val">{inn.runs}/{inn.wickets}{inn.declared ? 'd' : ''}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
