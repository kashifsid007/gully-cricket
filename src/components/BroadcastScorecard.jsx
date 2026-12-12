import React from 'react';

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
}) {
  const overs = `${Math.floor(balls / 6)}.${balls % 6}`;
  const runRate = balls > 0 ? ((runs / balls) * 6).toFixed(2) : '0.00';

  return (
    <section className="match-scorecard" aria-label="Live scorecard">
      <div className="match-heading">
        <h1>{teamName} <span>vs</span> {opponentName || 'Opposition'}</h1>
        <span className={`score-live-badge ${completed ? 'is-complete' : ''}`}><span aria-hidden="true" />{completed ? 'FINAL' : stumpsStatus ? 'STUMPS' : 'LIVE'}</span>
      </div>
      <div className="score-hero">
        <div className="score-total">
          <span className="score-team-label">{teamName} · Batting</span>
          <strong aria-label={`${runs} runs for ${wickets} wickets`}>{runs}/{wickets}</strong>
        </div>
        <div className="score-details">
          <span><strong>{overs}</strong>{oversLimit ? ` / ${oversLimit}` : ''} overs</span>
          <span>Run rate <strong>{runRate}</strong></span>
          {targetInfo?.target != null && <span>Target <strong>{targetInfo.target}</strong></span>}
          {targetInfo?.isChasing && targetInfo?.reqRunRate && <span>Required RR <strong>{targetInfo.reqRunRate}</strong></span>}
        </div>
      </div>
      <div className="score-team-roles">
        <div><span>{completed ? 'Batted' : 'Batting'}</span><strong>{teamName}</strong></div>
        <div><span>{completed ? 'Bowled' : 'Bowling'}</span><strong>{opponentName || 'Opposition'}</strong></div>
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
