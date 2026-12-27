import React from 'react';
import { getTestMatchTotals, getTestPlayerStats } from '../utils/testMatchTotals';

const overs = balls => `${Math.floor(balls / 6)}.${balls % 6}`;

export default function TestSummaryScorecard({ inningsList, teamNames, currentInningsIndex = null }) {
  const teams = getTestMatchTotals(inningsList, teamNames, currentInningsIndex);
  const playerTeams = getTestPlayerStats(inningsList, teamNames, currentInningsIndex);

  return <section className="test-totals-scorecard" aria-label="Test match summary scorecard">
    <p className="test-totals-intro">Team and player totals across the Test match innings</p>
    <div className="test-totals-grid">
      {teams.map(team => <article className="test-totals-team" key={team.name}>
        <span className="test-totals-name">{team.name}</span>
        <strong className="test-totals-score" aria-label={`${team.name}: ${team.runs} runs and ${team.wickets} wickets`}>{team.runs}/{team.wickets}</strong>
        <span className="test-totals-caption">{team.runs} runs · {team.wickets} wickets</span>
        <div className="test-totals-innings">
          {team.innings.length ? team.innings.map(innings => <span key={innings.number}>
            Inn {innings.number}: {innings.runs}/{innings.wickets}{innings.declared ? 'd' : ''}
          </span>) : <span>Yet to bat</span>}
        </div>
      </article>)}
    </div>
    {playerTeams.map(team => <section className="test-player-team" key={team.name} aria-label={`${team.name} player statistics`}>
      <h3>{team.name} · Player performance</h3>
      <h4>Batting</h4>
      <div className="table-container test-player-table-wrap">
        <table className="scorecard-table test-player-table">
          <thead><tr><th>Batter</th><th className="stat-col">R</th><th className="stat-col">B</th><th className="stat-col">4s</th><th className="stat-col">6s</th><th className="stat-col">Out</th><th className="stat-col">SR</th></tr></thead>
          <tbody>{team.batting.length ? team.batting.map(player => <tr key={player.name}>
            <td><strong>{player.name}</strong><small>{player.innings.map(innings => `Inn ${innings.number}: ${innings.runs} (${innings.balls})${innings.out ? `, out${innings.howOut ? ` (${innings.howOut})` : ''}` : ', not out'}`).join(' · ')}</small></td>
            <td className="stat-col">{player.runs}</td><td className="stat-col">{player.balls}</td>
            <td className="stat-col">{player.fours}</td><td className="stat-col">{player.sixes}</td>
            <td className="stat-col">{player.outs}</td>
            <td className="stat-col">{player.balls ? (player.runs * 100 / player.balls).toFixed(1) : '0.0'}</td>
          </tr>) : <tr><td colSpan="7" className="test-player-empty">No batting figures yet</td></tr>}</tbody>
        </table>
      </div>
      <h4>Bowling</h4>
      <div className="table-container test-player-table-wrap">
        <table className="scorecard-table test-player-table">
          <thead><tr><th>Bowler</th><th className="stat-col">O</th><th className="stat-col">M</th><th className="stat-col">R</th><th className="stat-col">W</th><th className="stat-col">Econ</th></tr></thead>
          <tbody>{team.bowling.length ? team.bowling.map(player => <tr key={player.name}>
            <td><strong>{player.name}</strong><small>{player.innings.map(innings => `Inn ${innings.number}: ${innings.wickets}/${innings.runs} (${overs(innings.balls)} ov)`).join(' · ')}</small></td>
            <td className="stat-col">{overs(player.balls)}</td><td className="stat-col">{player.maidens}</td>
            <td className="stat-col">{player.runs}</td><td className="stat-col">{player.wickets}</td>
            <td className="stat-col">{player.balls ? (player.runs * 6 / player.balls).toFixed(2) : '0.00'}</td>
          </tr>) : <tr><td colSpan="6" className="test-player-empty">No bowling figures yet</td></tr>}</tbody>
        </table>
      </div>
    </section>)}
  </section>;
}
