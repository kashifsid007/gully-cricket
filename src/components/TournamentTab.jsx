import React, { useState, useEffect } from 'react';
import { 
  Trophy, Calendar, Clock, Shield, AlertTriangle, Play, 
  RotateCcw, CheckCircle2, UserCheck, Sparkles, Award, Plus, X, BarChart3, Trash2
} from 'lucide-react';
import { autoRegisterPlayer, getAllPlayers } from '../utils/playerDb';
import {
  getTournamentData,
  isRealtimeEnabled,
  saveTournamentData,
  subscribeToMatches,
  subscribeToTournament,
} from '../utils/realtimeDb';
import { buildTournamentStats } from '../utils/tournamentStats';
import { determineMatchOutcome, isTeam1Winner, isTeam2Winner } from '../utils/matchOutcome';
import { appendTournamentMatch, canDeleteTournamentMatch, removeTournamentMatch } from '../utils/tournamentMigrations';

const INITIAL_TOURNAMENT_DATA = {
  id: 't10-championship-2026',
  format: 'limited',
  overs: 10,
  seriesTitle: "3-MATCH T10 CHAMPIONSHIP SERIES • 2026",
  subTitle: "T10 CRICKET TOURNAMENT FIXTURE & RULES",
  docInfo: "Official Schedule, Playing Squads & Ground Regulations",
  teams: {
    team1: {
      name: "Team Assasins",
      captain: "Kashif",
      squad: [
        { name: "Kashif", isCaptain: true },
        { name: "Shad", isCaptain: false },
        { name: "Nadir", isCaptain: false },
        { name: "Arish", isCaptain: false },
        { name: "Noraiz", isCaptain: false }
      ]
    },
    team2: {
      name: "Team Battle",
      captain: "Ayan",
      squad: [
        { name: "Ayan", isCaptain: true },
        { name: "Ani", isCaptain: false },
        { name: "Kamran", isCaptain: false },
        { name: "Rafique", isCaptain: false },
        { name: "Almas", isCaptain: false }
      ]
    }
  },
  matches: [
    {
      id: 1,
      name: "Match 1",
      fixture: "Team Assasins vs Team Battle",
      dateDay: "20 Sept 2026 (Sunday)",
      format: "T10 (10 overs/side)",
      tossTime: "3:40 PM",
      startTime: "3:50 PM onwards",
      winner: null, // 'assasins', 'battle', 'tied'
      resultSummary: ""
    },
    {
      id: 2,
      name: "Match 2",
      fixture: "Team Assasins vs Team Battle",
      dateDay: "2 Oct 2026 (Friday)",
      format: "T10 (10 overs/side)",
      tossTime: "3:40 PM",
      startTime: "3:50 PM onwards",
      winner: null,
      resultSummary: ""
    },
    {
      id: 3,
      name: "Match 3",
      fixture: "Team Assasins vs Team Battle",
      dateDay: "4 Oct 2026 (Sunday)",
      format: "T10 (10 overs/side)",
      tossTime: "3:40 PM",
      startTime: "3:50 PM onwards",
      winner: null,
      resultSummary: ""
    }
  ],
  rules: [
    {
      id: 1,
      title: "Bowling Quota",
      desc: "A bowler can bowl upto 4 overs only.",
      highlight: "Max 4 overs / bowler"
    },
    {
      id: 2,
      title: "Wides Scoring",
      desc: "Every wide delivery will be counted and added as a run.",
      highlight: "+1 run on every wide"
    },
    {
      id: 3,
      title: "No Ball & Free Hit",
      desc: "A Free Hit will be awarded for a no-ball; no extra run is added for the no-ball itself.",
      highlight: "Free Hit (0 extra run for ball)"
    },
    {
      id: 4,
      title: "Extras Restriction",
      desc: "No Leg Byes (LB), no overthrows, and no byes runs will be credited or added.",
      highlight: "No LB, Bye, or Overthrow runs"
    },
    {
      id: 5,
      title: "Team Composition",
      desc: "No single player permitted; full team participation is required.",
      highlight: "Full team participation required"
    },
    {
      id: 6,
      title: "Behind the Wicket",
      desc: "If a batsman hits behind the wicket and the ball goes into the ground, the batsman will be given OUT. However, a batting team player is permitted to stand behind to stop/save the ball.",
      highlight: "Hit behind into ground = OUT"
    },
    {
      id: 7,
      title: "Six Rule",
      desc: "Hitting a six is declared OUT immediately.",
      highlight: "Six is declared OUT!"
    },
    {
      id: 8,
      title: "Boundary Interference",
      desc: "If the ball heads toward the boundary and is hit/interfered with by any non-fielding person, it must completely cross over the boundary line to be awarded as 4; otherwise, only 1s and 2s can be scored.",
      highlight: "Interference: complete cross for 4"
    }
  ]
};

const normalizeTournamentStore = (saved) => {
  if (Array.isArray(saved?.tournaments) && saved.tournaments.length > 0) {
    return saved;
  }

  const legacyTournament = {
    ...INITIAL_TOURNAMENT_DATA,
    ...(saved || {}),
    id: saved?.id || INITIAL_TOURNAMENT_DATA.id,
    format: saved?.format || 'limited',
    overs: saved?.overs || 10,
  };

  return {
    activeTournamentId: legacyTournament.id,
    tournaments: [legacyTournament],
  };
};

export default function TournamentTab({ onStartTournamentMatch }) {
  const [store, setStore] = useState(() =>
    normalizeTournamentStore(getTournamentData(INITIAL_TOURNAMENT_DATA))
  );

  const [syncMessage, setSyncMessage] = useState('');
  const [activeSection, setActiveSection] = useState('overview');
  const [statsView, setStatsView] = useState('batting');
  const [appMatches, setAppMatches] = useState([]);
  const [editingScoreId, setEditingScoreId] = useState(null);
  const [customNote, setCustomNote] = useState('');
  const [showCreateTournament, setShowCreateTournament] = useState(false);
  const [newTournament, setNewTournament] = useState({
    name: '',
    format: 'limited',
    overs: 10,
    matchCount: 3,
    team1Name: '',
    team1Squad: [],
    team2Name: '',
    team2Squad: [],
  });
  const [newPlayerInput1, setNewPlayerInput1] = useState('');
  const [newPlayerInput2, setNewPlayerInput2] = useState('');
  const [squadPlayerInputs, setSquadPlayerInputs] = useState({ team1: '', team2: '' });

  const allDbPlayers = getAllPlayers();

  const handleMatchCountChange = (newCount) => {
    setNewTournament(prev => ({ ...prev, matchCount: newCount }));
  };

  const handleAddExistingPlayer = (teamKey, playerName) => {
    if (!playerName) return;
    const squadKey = `${teamKey}Squad`;
    const currentSquad = newTournament[squadKey] || [];
    if (currentSquad.some(p => p.name.toLowerCase() === playerName.toLowerCase())) {
      alert(`${playerName} is already in Team ${teamKey === 'team1' ? '1' : '2'} squad!`);
      return;
    }
    const isCaptain = currentSquad.length === 0;
    setNewTournament(prev => ({
      ...prev,
      [squadKey]: [...currentSquad, { name: playerName, isCaptain }],
    }));
  };

  const handleAddNewPlayer = (teamKey, rawName) => {
    const trimmed = (rawName || '').trim();
    if (!trimmed) return;
    const squadKey = `${teamKey}Squad`;
    const currentSquad = newTournament[squadKey] || [];
    if (currentSquad.some(p => p.name.toLowerCase() === trimmed.toLowerCase())) {
      alert(`${trimmed} is already in the squad!`);
      return;
    }
    autoRegisterPlayer(trimmed);
    const isCaptain = currentSquad.length === 0;
    setNewTournament(prev => ({
      ...prev,
      [squadKey]: [...currentSquad, { name: trimmed, isCaptain }],
    }));
  };

  const handleRemovePlayer = (teamKey, indexToRemove) => {
    const squadKey = `${teamKey}Squad`;
    const updated = (newTournament[squadKey] || []).filter((_, idx) => idx !== indexToRemove);
    if (updated.length > 0 && !updated.some(p => p.isCaptain)) {
      updated[0].isCaptain = true;
    }
    setNewTournament(prev => ({
      ...prev,
      [squadKey]: updated,
    }));
  };

  const handleSetCaptain = (teamKey, captainIndex) => {
    const squadKey = `${teamKey}Squad`;
    const updated = (newTournament[squadKey] || []).map((p, idx) => ({
      ...p,
      isCaptain: idx === captainIndex,
    }));
    setNewTournament(prev => ({
      ...prev,
      [squadKey]: updated,
    }));
  };

  const data = store.tournaments.find(
    (tournament) => tournament.id === store.activeTournamentId
  ) || store.tournaments[0];

  // Receive tournament changes made on any connected device.
  useEffect(() => {
    const unsubscribeTournament = subscribeToTournament(
      (saved) => setStore(normalizeTournamentStore(saved)),
      INITIAL_TOURNAMENT_DATA
    );
    const unsubscribeMatches = subscribeToMatches(setAppMatches);
    return () => {
      unsubscribeTournament();
      unsubscribeMatches();
    };
  }, []);

  const updateData = (updater) => {
    const next = typeof updater === 'function' ? updater(data) : updater;
    const nextStore = {
      ...store,
      tournaments: store.tournaments.map((tournament) =>
        tournament.id === data.id ? next : tournament
      ),
    };
    setStore(nextStore);
    saveTournamentData(nextStore);
  };

  const handleDeleteMatch = (match) => {
    if (!canDeleteTournamentMatch(data, match.id, appMatches)) return;
    if (!window.confirm(`Delete ${match.name} from ${data.seriesTitle}? This cannot be undone.`)) return;
    updateData(tournament => removeTournamentMatch(tournament, match.id, appMatches));
  };

  const updateSquad = (teamKey, updater) => {
    updateData(prev => {
      const team = prev.teams[teamKey];
      const squad = updater(team.squad || []);
      return {
        ...prev,
        teams: {
          ...prev.teams,
          [teamKey]: {
            ...team,
            squad,
            captain: squad.find(player => player.isCaptain)?.name || squad[0]?.name || '',
          },
        },
      };
    });
  };

  const addSquadPlayer = (teamKey, rawName) => {
    const name = (rawName || '').trim();
    if (!name) return;
    const squad = data.teams[teamKey].squad || [];
    if (squad.some(player => player.name.trim().toLowerCase() === name.toLowerCase())) return;
    autoRegisterPlayer(name);
    updateSquad(teamKey, players => [...players, { name, isCaptain: players.length === 0 }]);
    setSquadPlayerInputs(prev => ({ ...prev, [teamKey]: '' }));
  };

  const removeSquadPlayer = (teamKey, name) => {
    updateSquad(teamKey, players => {
      const remaining = players.filter(player => player.name !== name).map(player => ({ ...player }));
      if (remaining.length && !remaining.some(player => player.isCaptain)) remaining[0].isCaptain = true;
      return remaining;
    });
  };

  const setSquadCaptain = (teamKey, name) => {
    updateSquad(teamKey, players => players.map(player => ({ ...player, isCaptain: player.name === name })));
  };

  const handleCreateTournament = (event) => {
    event.preventDefault();
    const team1Squad = newTournament.team1Squad;
    const team2Squad = newTournament.team2Squad;

    if (!newTournament.name.trim() || !newTournament.team1Name.trim() || !newTournament.team2Name.trim()) {
      alert('Please enter Tournament Name and both Team Names.');
      return;
    }
    if (team1Squad.length < 2 || team2Squad.length < 2) {
      window.alert('Please add at least two players to each team squad. Use Set captain next to a player to choose the captain.');
      return;
    }

    const id = `tournament_${Date.now()}`;
    const isTest = newTournament.format === 'test';
    const matchCount = Number(newTournament.matchCount);
    if (!Number.isInteger(matchCount) || matchCount < 1 || matchCount > 20) {
      window.alert('Enter a number of matches from 1 to 20.');
      return;
    }

    const tournament = {
      id,
      seriesTitle: newTournament.name.trim(),
      subTitle: isTest ? 'TEST CRICKET TOURNAMENT' : `${newTournament.overs}-OVER CRICKET TOURNAMENT`,
      docInfo: 'Playing squads, fixtures and live series standings',
      format: newTournament.format,
      overs: isTest ? null : Math.max(1, Number(newTournament.overs) || 1),
      createdAt: new Date().toISOString(),
      teams: {
        team1: {
          name: newTournament.team1Name.trim(),
          captain: team1Squad.find(p => p.isCaptain)?.name || team1Squad[0].name,
          squad: team1Squad,
        },
        team2: {
          name: newTournament.team2Name.trim(),
          captain: team2Squad.find(p => p.isCaptain)?.name || team2Squad[0].name,
          squad: team2Squad,
        },
      },
      matches: Array.from({ length: matchCount }, (_, index) => {
        return {
          id: `${id}_match_${index + 1}`,
          name: `Match ${index + 1}`,
          fixture: `${newTournament.team1Name.trim()} vs ${newTournament.team2Name.trim()}`,
          format: isTest ? 'Test Match' : `${newTournament.overs} overs/side`,
          winner: null,
          resultSummary: '',
        };
      }),
      rules: [],
    };

    const nextStore = {
      activeTournamentId: id,
      tournaments: [...store.tournaments, tournament],
    };
    tournament.teams.team1.squad.forEach((player) => autoRegisterPlayer(player.name));
    tournament.teams.team2.squad.forEach((player) => autoRegisterPlayer(player.name));
    saveTournamentData(nextStore);
    setShowCreateTournament(false);
    setNewTournament({
      name: '', format: 'limited', overs: 10, matchCount: 3,
      team1Name: '', team1Squad: [], team2Name: '', team2Squad: [],
    });
    setNewPlayerInput1('');
    setNewPlayerInput2('');
  };

  const handleSelectTournament = (tournamentId) => {
    saveTournamentData({ ...store, activeTournamentId: tournamentId });
    setEditingScoreId(null);
    setStatsView('batting');
  };

  const team1Name = data.teams?.team1?.name || 'Team 1';
  const team2Name = data.teams?.team2?.name || 'Team 2';

  // Automatically resolve match winners from completed App scoring or manual entries
  const resolvedMatches = (data.matches || []).map((m) => {
    if (m.winner || m.resultUndone) return m;

    // Search for a completed match scored in the app for this tournament fixture
    const appMatch = appMatches.find((am) =>
      am.matchSettings?.tournamentId === data.id &&
      String(am.matchSettings?.tournamentMatchId) === String(m.id) &&
      (am.status === 'Completed' || am.screen === 'SUMMARY')
    );

    if (appMatch) {
      const outcome = determineMatchOutcome(appMatch.inningsList, appMatch.matchSettings, appMatch.toss);
      if (outcome.winner) {
        return {
          ...m,
          winner: outcome.winner,
          resultSummary: m.resultSummary || outcome.summary,
        };
      }
    }
    return m;
  });

  // Calculate Series Score (e.g. 1-0, 1-1, 2-0) supporting all winner variations
  const assasinsWins = resolvedMatches.filter(m => isTeam1Winner(m.winner, team1Name)).length;
  const battleWins = resolvedMatches.filter(m => isTeam2Winner(m.winner, team2Name)).length;
  const tiedCount = resolvedMatches.filter(m => m.winner === 'tied').length;
  const playedCount = resolvedMatches.filter(m => m.winner !== null && m.winner !== undefined).length;

  const tournamentStats = buildTournamentStats(appMatches, data);
  const tournamentPlayers = tournamentStats.players;
  const topRunScorer = [...tournamentPlayers].filter(player => player.runs > 0).sort((a, b) => b.runs - a.runs)[0];
  const topWicketTaker = [...tournamentPlayers].filter(player => player.wickets > 0).sort((a, b) => b.wickets - a.wickets)[0];
  const rankedPlayers = [...tournamentPlayers].sort((a, b) => statsView === 'batting'
    ? b.runs - a.runs || b.highestScore - a.highestScore || a.name.localeCompare(b.name)
    : b.wickets - a.wickets || (a.bowlingBalls ? a.conceded * 6 / a.bowlingBalls : Infinity) - (b.bowlingBalls ? b.conceded * 6 / b.bowlingBalls : Infinity) || a.name.localeCompare(b.name));

  const winsNeeded = Math.floor(resolvedMatches.length / 2) + 1;
  let seriesStatus = `Series not started yet (${resolvedMatches.length}-Match Championship)`;

  if (assasinsWins > battleWins) {
    if (assasinsWins >= winsNeeded) {
      seriesStatus = `${team1Name} Won the Series (${assasinsWins}-${battleWins})!`;
    } else {
      seriesStatus = `${team1Name} leads the series ${assasinsWins}-${battleWins}`;
    }
  } else if (battleWins > assasinsWins) {
    if (battleWins >= winsNeeded) {
      seriesStatus = `${team2Name} Won the Series (${battleWins}-${assasinsWins})!`;
    } else {
      seriesStatus = `${team2Name} leads the series ${battleWins}-${assasinsWins}`;
    }
  } else if (playedCount > 0) {
    if (assasinsWins === battleWins && playedCount === resolvedMatches.length) {
      seriesStatus = `Series Tied at ${assasinsWins}-${battleWins}!`;
    } else if (assasinsWins > 0) {
      seriesStatus = `Series deadlocked at ${assasinsWins}-${battleWins}!`;
    } else if (tiedCount > 0) {
      seriesStatus = `Match drawn / tied (${tiedCount})`;
    }
  }

  // Handle Match Result Change (manual override or quick picker)
  const handleSetWinner = (matchId, winnerType) => {
    updateData(prev => {
      const updatedMatches = (prev.matches || []).map(match => {
        if (String(match.id) === String(matchId)) {
          return {
            ...match,
            winner: winnerType,
            resultUndone: false,
            resultSummary: (
              winnerType === 'team1' ? `${team1Name} won`
                : winnerType === 'team2' ? `${team2Name} won`
                  : 'Match Tied'
            )
          };
        }
        return match;
      });
      return { ...prev, matches: updatedMatches };
    });
  };

  const handleUndoWinner = (matchId) => {
    updateData(prev => ({
      ...prev,
      matches: (prev.matches || []).map(match => String(match.id) === String(matchId)
        ? { ...match, winner: null, resultSummary: '', resultUndone: true }
        : match),
    }));
  };

  const handleSaveResultSummary = (matchId) => {
    updateData(prev => {
      const updatedMatches = (prev.matches || []).map(match => {
        if (String(match.id) === String(matchId)) {
          return { ...match, resultSummary: customNote };
        }
        return match;
      });
      return { ...prev, matches: updatedMatches };
    });
    setEditingScoreId(null);
    setCustomNote('');
  };

  const handleResetSeries = () => {
    if (window.confirm(`Reset all ${resolvedMatches.length} match results and series score back to 0-0?`)) {
      updateData(prev => ({
        ...prev,
        matches: (prev.matches || []).map(m => ({ ...m, winner: null, resultSummary: "", resultUndone: true }))
      }));
    }
  };

  // Auto-sync players to Player Directory
  const handleSyncPlayers = () => {
    const all = [
      ...data.teams.team1.squad.map(p => p.name),
      ...data.teams.team2.squad.map(p => p.name)
    ];

    all.forEach(name => autoRegisterPlayer(name));
    setSyncMessage(`All ${all.length} squad members synced to Players Directory!`);
    setTimeout(() => setSyncMessage(''), 3500);
  };

  return (
    <div className="tournament-container" style={{ display: 'flex', flexDirection: 'column', width: '100%', flex: 1 }}>
      <div className="tournament-manager-bar card">
        <div>
          <div className="tournament-selector-heading">
            <label className="form-label" htmlFor="tournament-selector">Tournament</label>
            <span className={`sync-status-pill ${isRealtimeEnabled() ? 'online' : 'offline'}`}>
              <span /> {isRealtimeEnabled() ? 'Live sync' : 'Offline cache'}
            </span>
          </div>
          <select
            id="tournament-selector"
            className="form-input"
            value={data.id}
            onChange={(event) => handleSelectTournament(event.target.value)}
          >
            {store.tournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>{tournament.seriesTitle}</option>
            ))}
          </select>
        </div>
        <button type="button" className="btn btn-primary tournament-manager-create" onClick={() => setShowCreateTournament(true)}>
          <Plus size={16} /> Add Tournament
        </button>
      </div>

      <div className="tournament-section-tabs" role="tablist" aria-label="Tournament sections">
        {[
          ['overview', 'Overview'],
          ['fixtures', 'Fixtures'],
          ['squads', 'Squads'],
          ['stats', 'Stats'],
        ].map(([section, label]) => (
          <button
            key={section}
            role="tab"
            aria-selected={activeSection === section}
            className={activeSection === section ? 'active' : ''}
            onClick={() => setActiveSection(section)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Top Banner & Official Header */}
      {activeSection === 'overview' && (
      <div className="tournament-header-banner card compact-tournament-header">
        <div className="series-pill-badge">
          <Sparkles size={13} color="var(--primary)" />
          <span>{data.seriesTitle}</span>
        </div>

        <h1 className="tournament-main-title">
          {data.subTitle || 'CRICKET TOURNAMENT'}
        </h1>
        <div className="tournament-sub-header">
          FIXTURE & RULES
        </div>
        <p className="tournament-caption">
          {data.docInfo}
        </p>

        {/* Big Live Series Standings Scorecard */}
        <div className="series-scoreboard-card">
          <div className="series-header-bar">
            <Trophy size={18} color="var(--primary)" />
            <span className="series-header-text">SERIES STANDINGS (BEST OF {resolvedMatches.length})</span>
          </div>

          <div className="series-vs-display">
            {/* Team 1 */}
            <div className={`series-team-box assasins ${assasinsWins > battleWins ? 'leading' : ''}`}>
              <div className="team-flag-pill assasins">{data.teams.team1.name}</div>
              <div className="series-big-score">{assasinsWins}</div>
              <div className="team-captain-sub">Capt. {data.teams.team1.captain}</div>
            </div>

            <div className="series-vs-divider">
              <span className="vs-sign">VS</span>
              <span className="dash-sign">-</span>
            </div>

            {/* Team 2 */}
            <div className={`series-team-box battle ${battleWins > assasinsWins ? 'leading' : ''}`}>
              <div className="team-flag-pill battle">{data.teams.team2.name}</div>
              <div className="series-big-score">{battleWins}</div>
              <div className="team-captain-sub">Capt. {data.teams.team2.captain}</div>
            </div>
          </div>

          <div className="series-status-pill">
            <span className="pulse-indicator" />
            <span className="status-text">{seriesStatus}</span>
          </div>

          {playedCount > 0 && (
            <button 
              className="btn-reset-series" 
              onClick={handleResetSeries}
              title="Reset series score"
            >
              <RotateCcw size={12} /> Reset Series
            </button>
          )}
        </div>
      </div>
      )}

      {/* Official Playing Squads Section */}
      {activeSection === 'squads' && (
      <>
      <div className="section-title-wrap">
        <h2 className="section-title">
          <Award size={18} color="var(--primary)" />
          OFFICIAL PLAYING SQUADS
        </h2>
        <button className="sync-btn" onClick={handleSyncPlayers}>
          <UserCheck size={14} /> Sync to Player DB
        </button>
      </div>

      {syncMessage && (
        <div className="sync-banner-alert">
          {syncMessage}
        </div>
      )}

      <div className="squads-grid">
        {/* Team Assasins Squad */}
        <div className="card squad-card assasins-card">
          <div className="squad-header assasins-header">
            <div>
              <span className="squad-tag">TEAM A</span>
              <h3 className="squad-team-name">{data.teams.team1.name}</h3>
            </div>
            <div className="squad-count-badge">{data.teams.team1.squad.length} Players</div>
          </div>

          <div className="squad-members-list">
            {data.teams.team1.squad.map((player, idx) => (
              <div key={idx} className="squad-player-row">
                <div className="player-avatar-mini assasins-avatar">
                  {player.name.substring(0, 2).toUpperCase()}
                </div>
                <div className="player-meta-info">
                  <span className="player-name-text">
                    {player.name}
                    {player.isCaptain && <span className="captain-badge"> (c)</span>}
                  </span>
                  <span className="player-role-text">
                    {player.isCaptain ? 'Team Captain & Batsman' : 'Squad Player'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Team Battle Squad */}
        <div className="card squad-card battle-card">
          <div className="squad-header battle-header">
            <div>
              <span className="squad-tag">TEAM B</span>
              <h3 className="squad-team-name">{data.teams.team2.name}</h3>
            </div>
            <div className="squad-count-badge">{data.teams.team2.squad.length} Players</div>
          </div>

          <div className="squad-members-list">
            {data.teams.team2.squad.map((player, idx) => (
              <div key={idx} className="squad-player-row">
                <div className="player-avatar-mini battle-avatar">
                  {player.name.substring(0, 2).toUpperCase()}
                </div>
                <div className="player-meta-info">
                  <span className="player-name-text">
                    {player.name}
                    {player.isCaptain && <span className="captain-badge"> (c)</span>}
                  </span>
                  <span className="player-role-text">
                    {player.isCaptain ? 'Team Captain & Batsman' : 'Squad Player'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="squad-edit-grid">
        {['team1', 'team2'].map(teamKey => {
          const team = data.teams[teamKey];
          const available = allDbPlayers.filter(player =>
            !team.squad.some(member => member.name.trim().toLowerCase() === player.name.trim().toLowerCase())
          );
          return <div className="card squad-edit-card" key={teamKey}>
            <h3>Edit {team.name} squad</h3>
            <label className="form-label" htmlFor={`${teamKey}-registered-player`}>Add registered player</label>
            <select id={`${teamKey}-registered-player`} className="form-input" value="" onChange={event => addSquadPlayer(teamKey, event.target.value)}>
              <option value="">Select a player</option>
              {available.map(player => <option key={player.id || player.name} value={player.name}>{player.name}</option>)}
            </select>
            <label className="form-label" htmlFor={`${teamKey}-new-player`}>Add new player</label>
            <div className="squad-add-row">
              <input id={`${teamKey}-new-player`} className="form-input" value={squadPlayerInputs[teamKey]}
                onChange={event => setSquadPlayerInputs(prev => ({ ...prev, [teamKey]: event.target.value }))}
                onKeyDown={event => { if (event.key === 'Enter') addSquadPlayer(teamKey, squadPlayerInputs[teamKey]); }}
                placeholder="Player name" />
              <button type="button" className="btn btn-primary" onClick={() => addSquadPlayer(teamKey, squadPlayerInputs[teamKey])}><Plus size={15} /> Add</button>
            </div>
            <div className="squad-edit-list">
              {team.squad.map(player => <div className="squad-edit-player" key={player.name}>
                <strong>{player.name}{player.isCaptain ? ' (c)' : ''}</strong>
                <div>
                  <button type="button" className="btn btn-secondary" disabled={player.isCaptain} onClick={() => setSquadCaptain(teamKey, player.name)}>Captain</button>
                  <button type="button" className="btn btn-secondary" aria-label={`Remove ${player.name} from ${team.name}`} disabled={team.squad.length <= 2} title={team.squad.length <= 2 ? 'Keep at least two players for a batting lineup' : 'Remove player'} onClick={() => removeSquadPlayer(teamKey, player.name)}><X size={15} /></button>
                </div>
              </div>)}
            </div>
          </div>;
        })}
      </div>
      </>
      )}

      {/* Tournament fixtures */}
      {activeSection === 'fixtures' && (
      <>
      <div className="section-title-wrap" style={{ marginTop: '16px' }}>
        <h2 className="section-title">
          <Calendar size={18} color="var(--primary)" />
          OFFICIAL {resolvedMatches.length}-MATCH SERIES SCHEDULE
        </h2>
        <button type="button" className="btn btn-primary tournament-add-match" disabled={(data.matches || []).length >= 20}
          onClick={() => updateData(appendTournamentMatch)}>
          <Plus size={16} aria-hidden="true" /> Add Match
        </button>
      </div>

      <div className="fixtures-container">
        {resolvedMatches.map((m) => {
          const isAssasinsWinner = isTeam1Winner(m.winner, team1Name);
          const isBattleWinner = isTeam2Winner(m.winner, team2Name);
          const isTied = m.winner === 'tied';
          const winnerClass = isAssasinsWinner ? 'assasins' : isBattleWinner ? 'battle' : 'tied';
          const isEditingThis = editingScoreId === m.id;
          const scoredMatch = appMatches.find(match => match.matchSettings?.tournamentId === data.id
            && String(match.matchSettings?.tournamentMatchId) === String(m.id));
          const isCompleted = scoredMatch?.status === 'Completed' || scoredMatch?.screen === 'SUMMARY';

          return (
            <div key={m.id} className={`card fixture-match-card ${m.winner ? 'has-winner' : ''}`}>
              <div className="fixture-top-bar">
                <div className="match-number-badge">
                  <span>{m.name}</span>
                </div>
                <div className="fixture-format-pill">
                  {m.format}
                </div>
                {m.winner && (
                  <div className={`match-outcome-badge ${winnerClass}`}>
                    <CheckCircle2 size={12} />
                    {isAssasinsWinner && `${team1Name} Won`}
                    {isBattleWinner && `${team2Name} Won`}
                    {isTied && (m.resultSummary?.toLowerCase().includes('draw') ? 'Match Drawn' : 'Match Tied')}
                  </div>
                )}
              </div>

              <div className="fixture-main-title">
                {m.fixture}
              </div>

              <div className="fixture-info-grid">
                <div className="info-chip">
                  <Calendar size={13} color="var(--primary)" />
                  <span><strong>{m.startedAt ? 'Played:' : m.dateDay ? 'Scheduled:' : 'Date:'}</strong> {m.dateDay || 'Recorded automatically when play starts'}</span>
                </div>
                {m.startTime && (
                  <div className="info-chip">
                    <Clock size={13} color="var(--primary)" />
                    <span><strong>Start:</strong> {m.startTime}{m.timeZone ? ` ? ${m.timeZone}` : ''}</span>
                  </div>
                )}
              </div>

              {/* Match Result / Score Note */}
              {m.resultSummary && !isEditingThis && (
                <div className="fixture-result-summary">
                  <strong>Result:</strong> {m.resultSummary}
                  <button 
                    className="btn-text-edit" 
                    onClick={() => { setEditingScoreId(m.id); setCustomNote(m.resultSummary); }}
                  >
                    Edit Note
                  </button>
                </div>
              )}

              {isEditingThis && (
                <div className="edit-score-box">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Assasins won by 14 runs, Target 85"
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    autoFocus
                  />
                  <div className="edit-actions">
                    <button 
                      className="btn btn-sm btn-primary" 
                      onClick={() => handleSaveResultSummary(m.id)}
                    >
                      Save
                    </button>
                    <button 
                      className="btn btn-sm btn-secondary" 
                      onClick={() => setEditingScoreId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Winner Pickers (Interactive 1-0 series tracker) */}
              <div className="match-action-section">
                <div className="picker-label">Mark Match Winner:</div>
                <div className="winner-buttons-row">
                  <button 
                    className={`btn-winner-pick assasins-btn ${isAssasinsWinner ? 'selected' : ''}`}
                    onClick={() => handleSetWinner(m.id, 'team1')}
                  >
                    {team1Name} Won
                  </button>

                  <button 
                    className={`btn-winner-pick battle-btn ${isBattleWinner ? 'selected' : ''}`}
                    onClick={() => handleSetWinner(m.id, 'team2')}
                  >
                    {team2Name} Won
                  </button>

                  <button 
                    className={`btn-winner-pick tied-btn ${isTied ? 'selected' : ''}`}
                    onClick={() => handleSetWinner(m.id, 'tied')}
                  >
                    Tied
                  </button>

                  {m.winner && (
                    <button 
                      className="btn-winner-pick clear-btn"
                      onClick={() => handleUndoWinner(m.id)}
                      title="Undo result"
                      aria-label={`Undo result for ${m.name}`}
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Direct Match Launch Option */}
                {onStartTournamentMatch && (
                  <button 
                    type="button"
                    className="btn-launch-match"
                    onClick={() => onStartTournamentMatch({
                      matchNumber: m.id,
                      tournamentId: data.id,
                      tournamentName: data.seriesTitle,
                      team1: data.teams.team1.name,
                      team2: data.teams.team2.name,
                      overs: data.overs,
                      format: data.format
                    })}
                  >
                    <Play size={14} /> {isCompleted ? 'View' : scoredMatch ? 'Resume' : 'Start'} {m.name} ({data.format === 'test' ? 'Test' : `${data.overs} Overs`})
                  </button>
                )}
                <button type="button" className="fixture-delete-match"
                  disabled={!canDeleteTournamentMatch(data, m.id, appMatches)}
                  title={canDeleteTournamentMatch(data, m.id, appMatches) ? `Delete ${m.name}` : 'Only an unplayed match can be deleted; keep at least one match'}
                  aria-label={`Delete ${m.name}`}
                  onClick={() => handleDeleteMatch(m)}>
                  <Trash2 size={15} aria-hidden="true" /> Delete Match
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Official Reporting Time & Toss Alert Notice */}
      <div className="timing-notice-card">
        <div className="notice-icon-box">
          <AlertTriangle size={22} color="var(--primary)" />
        </div>
        <div className="notice-content">
          <div className="notice-title">MATCH DATES</div>
          <p className="notice-desc">
            Start a fixture whenever you are ready. Its date and start time are saved automatically when you finish lineup setup and begin scoring. Resuming a match keeps its original date.
          </p>
        </div>
      </div>
      </>
      )}

      {/* Special Tournament Rules & Match Regulations */}
      {activeSection === 'overview' && data.rules?.length > 0 && (
        <>
          <div className="section-title-wrap" style={{ marginTop: '20px' }}>
            <h2 className="section-title">
              <Shield size={18} color="#ff4766" />
              SPECIAL TOURNAMENT RULES & REGULATIONS
            </h2>
          </div>

          <div className="rules-grid">
            {data.rules.map((rule) => (
              <div key={rule.id} className="card rule-card">
                <div className="rule-badge-num">
                  <span aria-hidden="true">•</span>
                </div>
                <div className="rule-details">
                  <div className="rule-title-row">
                    <span className="rule-title">{rule.title}</span>
                    <span className="rule-highlight-pill">{rule.highlight}</span>
                  </div>
                  <p className="rule-text">{rule.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {activeSection === 'stats' && (
        <section className="tournament-stats-section" aria-label={`${data.seriesTitle} statistics`}>
          <div className="section-title-wrap">
            <h2 className="section-title"><BarChart3 size={18} color="var(--primary)" /> Tournament stats</h2>
          </div>
          <p className="stats-scope">{data.seriesTitle} · Completed scorecards only. Switch tournaments above to see their stats.</p>
          <div className="tournament-totals">
            <div><strong>{tournamentStats.completedMatches}</strong><span>Scored matches</span></div>
            <div><strong>{tournamentStats.totalRuns}</strong><span>Total runs</span></div>
            <div><strong>{tournamentStats.totalWickets}</strong><span>Total wickets</span></div>
          </div>
          <div className="tournament-leader-grid">
            <div className="card tournament-leader-card runs">
              <span>TOP RUN SCORER</span><strong>{topRunScorer?.name || 'No runs yet'}</strong><b>{topRunScorer?.runs || 0} runs</b>
            </div>
            <div className="card tournament-leader-card wickets">
              <span>TOP WICKET TAKER</span><strong>{topWicketTaker?.name || 'No wickets yet'}</strong><b>{topWicketTaker?.wickets || 0} wickets</b>
            </div>
          </div>
          <div className="stats-view-toggle" role="group" aria-label="Statistics view">
            <button type="button" aria-pressed={statsView === 'batting'} onClick={() => setStatsView('batting')}>Batting</button>
            <button type="button" aria-pressed={statsView === 'bowling'} onClick={() => setStatsView('bowling')}>Bowling</button>
          </div>
          <div className="card tournament-stats-table-wrap" role="region" aria-label={`${statsView} statistics, scroll horizontally for all columns`} tabIndex={0}>
            <table className="tournament-stats-table">
              <caption>{data.seriesTitle} — {statsView === 'batting' ? 'Batting' : 'Bowling'} leaderboard</caption>
              <thead>
                <tr>
                  <th scope="col">Player</th><th scope="col"><abbr title="Matches played">M</abbr></th>
                  {statsView === 'batting' ? <>
                    <th scope="col">Runs</th><th scope="col">Balls</th><th scope="col"><abbr title="Highest innings score">HS</abbr></th>
                    <th scope="col">4s</th><th scope="col">6s</th><th scope="col"><abbr title="Strike rate: runs per 100 balls">SR</abbr></th>
                  </> : <>
                    <th scope="col">Wkts</th><th scope="col">Overs</th><th scope="col">Runs</th><th scope="col"><abbr title="Economy: runs conceded per over">Econ</abbr></th>
                  </>}
                </tr>
              </thead>
              <tbody>
                {rankedPlayers.map(player => (
                  <tr key={player.name.trim().toLowerCase()}>
                    <th scope="row">{player.name}</th><td>{player.matches}</td>
                    {statsView === 'batting' ? <>
                      <td>{player.runs}</td><td>{player.balls}</td><td>{player.highestScore}</td><td>{player.fours}</td><td>{player.sixes}</td><td>{player.strikeRate}</td>
                    </> : <>
                      <td>{player.wickets}</td><td>{player.overs}</td><td>{player.conceded}</td><td>{player.economy}</td>
                    </>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="stats-scope">Swipe the table to see all columns. Manual winner selections update standings; player stats come from completed scorecards.</p>
          {tournamentStats.completedMatches === 0 && <p className="tournament-stats-empty">Complete a match launched from this tournament to populate its stats.</p>}
        </section>
      )}

      {/* Footer Branding */}
      <div className="tournament-footer-banner">
        <div className="footer-line" />
        <span className="footer-tagline">
          {data.seriesTitle} • {data.teams.team1.name} vs {data.teams.team2.name}
        </span>
      </div>

      {showCreateTournament && (
        <div className="overlay" style={{ zIndex: 1200 }}>
          <div className="modal tournament-create-modal">
            <div className="tournament-modal-header">
              <h3 className="modal-title">Create New Tournament</h3>
              <button className="edit-name-btn" aria-label="Close tournament creation" onClick={() => setShowCreateTournament(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateTournament} className="tournament-create-form">
              <div className="form-group">
                <label className="form-label">Tournament Name</label>
                <input className="form-input" required value={newTournament.name}
                  placeholder="e.g. Winter Cup 2026"
                  onChange={(event) => setNewTournament({ ...newTournament, name: event.target.value })} />
              </div>

              <div className="tournament-form-row">
                <div className="form-group">
                  <label className="form-label">Format</label>
                  <select className="form-input" value={newTournament.format}
                    onChange={(event) => setNewTournament({ ...newTournament, format: event.target.value })}>
                    <option value="limited">Overs Match</option>
                    <option value="test">Test Match</option>
                  </select>
                </div>
                {newTournament.format === 'limited' && (
                  <div className="form-group">
                    <label className="form-label">Overs</label>
                    <input className="form-input" type="number" min="1" max="100" required
                      value={newTournament.overs}
                      onChange={(event) => setNewTournament({ ...newTournament, overs: event.target.value })} />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label" htmlFor="tournament-match-count">Matches</label>
                  <input id="tournament-match-count" className="form-input" type="number" inputMode="numeric" min="1" max="20" step="1" required
                    value={newTournament.matchCount}
                    onChange={(event) => handleMatchCountChange(event.target.value)} />
                </div>
              </div>

              <p className="auto-date-note"><Calendar size={16} aria-hidden="true" /> No dates needed. Each match records its date and time automatically when play starts.</p>

              {['team1', 'team2'].map((teamKey, index) => {
                const squad = newTournament[`${teamKey}Squad`] || [];
                const teamLabel = `Team ${index + 1}`;
                const currentInputValue = teamKey === 'team1' ? newPlayerInput1 : newPlayerInput2;
                const setInputValue = teamKey === 'team1' ? setNewPlayerInput1 : setNewPlayerInput2;

                const availablePlayers = allDbPlayers.filter(
                  (ap) => !squad.some(sp => sp.name.toLowerCase() === ap.name.toLowerCase())
                );

                return (
                  <div key={teamKey} className="card tournament-team-form" style={{ padding: '12px', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <h4 style={{ margin: 0, fontSize: '0.95rem', color: index === 0 ? 'var(--primary)' : 'var(--accent)' }}>
                        {teamLabel} Setup
                      </h4>
                      <span className="badge" style={{ fontSize: '0.72rem', background: 'var(--soft-surface)', color: 'var(--text-secondary)' }}>
                        {squad.length} Players
                      </span>
                    </div>

                    <div className="form-group" style={{ marginBottom: '10px' }}>
                      <label className="form-label">{teamLabel} Name</label>
                      <input className="form-input" required
                        placeholder={`e.g. ${index === 0 ? 'Team Assasins' : 'Team Battle'}`}
                        value={newTournament[`${teamKey}Name`]}
                        onChange={(event) => setNewTournament({
                          ...newTournament,
                          [`${teamKey}Name`]: event.target.value,
                        })} />
                    </div>

                    {/* Choose from Dropdown */}
                    <div className="form-group" style={{ marginBottom: '8px' }}>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>
                        Choose Player from Dropdown
                      </label>
                      <select
                        className="form-input"
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            handleAddExistingPlayer(teamKey, e.target.value);
                          }
                        }}
                      >
                        <option value="">
                          {availablePlayers.length > 0 
                            ? `-- Select registered player (${availablePlayers.length} available) --`
                            : '-- No more registered players --'}
                        </option>
                        {availablePlayers.map((p) => (
                          <option key={p.id || p.name} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Or Add New Player */}
                    <div className="form-group" style={{ marginBottom: '10px' }}>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>
                        Or Add New Player
                      </label>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="text"
                          className="form-input"
                          style={{ flex: 1, padding: '7px 10px', fontSize: '0.84rem' }}
                          placeholder="Type new player name..."
                          value={currentInputValue}
                          onChange={(e) => setInputValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddNewPlayer(teamKey, currentInputValue);
                              setInputValue('');
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '7px 12px', fontSize: '0.78rem', whiteSpace: 'nowrap', width: 'auto' }}
                          onClick={() => {
                            handleAddNewPlayer(teamKey, currentInputValue);
                            setInputValue('');
                          }}
                        >
                          <Plus size={13} /> Add
                        </button>
                      </div>
                    </div>

                    {/* Squad Members Chips List */}
                    <div style={{ 
                      minHeight: '44px', 
                      background: 'var(--soft-surface)', 
                      border: '1px solid var(--divider)', 
                      borderRadius: '8px', 
                      padding: '8px' 
                    }}>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>
                        Squad list (use Set captain to choose a captain):
                      </div>
                      {squad.length === 0 ? (
                        <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-muted)', textAlign: 'center', padding: '6px 0' }}>
                          No players added yet. Choose from dropdown or add new player above.
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {squad.map((player, pIdx) => (
                            <div
                              key={pIdx}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '4px 10px',
                                fontSize: '0.75rem',
                                borderRadius: '20px',
                                background: player.isCaptain ? 'rgba(255, 234, 0, 0.12)' : 'var(--field-bg)',
                                border: player.isCaptain ? '1.5px solid var(--warning)' : '1px solid var(--divider)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <span style={{ fontWeight: 700 }}>{player.name}</span>
                              <button
                                type="button"
                                onClick={() => handleSetCaptain(teamKey, pIdx)}
                                title={player.isCaptain ? 'Team Captain' : 'Click to make Captain'}
                                aria-label={player.isCaptain ? `${player.name} is captain` : `Set ${player.name} as captain`}
                                aria-pressed={player.isCaptain}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  padding: '6px',
                                  minHeight: '36px',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  color: player.isCaptain ? 'var(--primary)' : 'var(--text-secondary)',
                                }}
                              >
                                {player.isCaptain ? 'Captain' : 'Set captain'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemovePlayer(teamKey, pIdx)}
                                title="Remove player from squad"
                                aria-label={`Remove ${player.name} from squad`}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--error)',
                                  cursor: 'pointer',
                                  padding: '6px',
                                  minHeight: '36px',
                                  fontWeight: 'bold',
                                  fontSize: '0.85rem',
                                  lineHeight: 1,
                                }}
                              >
                                <X size={14} aria-hidden="true" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              <button className="btn btn-primary" type="submit" style={{ marginTop: '8px' }}>
                <Trophy size={16} /> Create Tournament
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
