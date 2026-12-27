import React, { useState, useEffect } from 'react';
import { Undo, ArrowRight, Share2, Moon, ListOrdered, ClipboardList } from 'lucide-react';
import BroadcastScorecard from './BroadcastScorecard';
import ShareModal from './ShareModal';
import BallByBallDialog from './BallByBallDialog';
import LiveScorecardDialog from './LiveScorecardDialog';
import TestSummaryDialog from './TestSummaryDialog';
import { autoRegisterPlayer } from '../utils/playerDb';
import { getTeamSquad } from '../utils/squadDb';
import { hasFollowOn } from '../utils/testInnings';

export default function GameScreen({
  matchSettings,
  inningsList,
  currentInningsIndex,
  strikerName,
  nonStrikerName,
  bowlerName,
  playerHighlight,
  onBallScored,
  onUndo,
  onScoreAdjustment,
  onDeclare,
  onSwapBatsmen,
  onRenamePlayer,
  onAllOut,
  onDayStumps,
}) {
  const fallbackInnings = {
    team: 'Team 1',
    bowlingTeam: 'Team 2',
    runs: 0,
    wickets: 0,
    balls: 0,
    declared: false,
    allOutForce: false,
    extras: { wide: 0, noBall: 0, bye: 0, legBye: 0 },
    batsmen: {},
    bowlers: {},
    fallOfWickets: [],
    overHistory: [],
  };
  const currentInnings = inningsList?.[currentInningsIndex] || fallbackInnings;
  currentInnings.batsmen = currentInnings.batsmen || {};
  currentInnings.bowlers = currentInnings.bowlers || {};
  currentInnings.extras = currentInnings.extras || { wide: 0, noBall: 0, bye: 0, legBye: 0 };
  currentInnings.fallOfWickets = Array.isArray(currentInnings.fallOfWickets) ? currentInnings.fallOfWickets : [];
  currentInnings.overHistory = Array.isArray(currentInnings.overHistory) ? currentInnings.overHistory : [];

  const isTest = matchSettings?.format === 'test';
  
  const battingSquad = getTeamSquad(currentInnings.team);
  const bowlingSquad = getTeamSquad(currentInnings.bowlingTeam);
  
  // Local modal states
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [wicketType, setWicketType] = useState('bowled');
  const [whoIsOut, setWhoIsOut] = useState('striker');
  const [newBatsmanName, setNewBatsmanName] = useState('');
  
  const [showBowlerModal, setShowBowlerModal] = useState(false);
  const [nextBowlerName, setNextBowlerName] = useState('');
  
  const [showDeclareConfirm, setShowDeclareConfirm] = useState(false);
  const [showAllOutConfirm, setShowAllOutConfirm] = useState(false);
  const [showStumpsConfirm, setShowStumpsConfirm] = useState(false);

  // Share Modal State
  const [showShareModal, setShowShareModal] = useState(false);
  const [showDeliveryHistory, setShowDeliveryHistory] = useState(false);
  const [showLiveScorecard, setShowLiveScorecard] = useState(false);
  const [showTestSummary, setShowTestSummary] = useState(false);
  const [penalty, setPenalty] = useState(null);
  const [penaltyError, setPenaltyError] = useState('');

  // Player Renaming Modal State
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameType, setRenameType] = useState('striker'); // striker, nonStriker, bowler
  const [renameOldName, setRenameOldName] = useState('');
  const [renameNewName, setRenameNewName] = useState('');

  // Test Match Day Stumps state
  const [stumpsStatus, setStumpsStatus] = useState(null);

  // Auto-register current players in Player DB
  useEffect(() => {
    if (strikerName) autoRegisterPlayer(strikerName);
    if (nonStrikerName) autoRegisterPlayer(nonStrikerName);
    if (bowlerName) autoRegisterPlayer(bowlerName);
  }, [strikerName, nonStrikerName, bowlerName]);

  // Helper calculations
  const totalRuns = currentInnings.runs || 0;
  const totalWickets = currentInnings.wickets || 0;
  const totalBalls = currentInnings.balls || 0;
  const oversStr = `${Math.floor(totalBalls / 6)}.${totalBalls % 6}`;
  const runRate = totalBalls > 0 ? ((totalRuns / totalBalls) * 6).toFixed(2) : '0.00';

  // Get active batsmen stats
  const strikerStats = currentInnings.batsmen?.[strikerName] || { runs: 0, balls: 0, fours: 0, sixes: 0 };
  const nonStrikerStats = currentInnings.batsmen?.[nonStrikerName] || { runs: 0, balls: 0, fours: 0, sixes: 0 };
  const bowlerStats = currentInnings.bowlers?.[bowlerName] || { balls: 0, maidens: 0, runs: 0, wickets: 0 };

  // Calculate target, required runs, and live status
  let target = null;
  let runsNeeded = null;
  let ballsRemaining = null;
  let reqRunRate = null;
  let chaseStatusText = '';

  const isLimited = matchSettings.format === 'limited';
  const totalOvers = Number(matchSettings.overs) || 5;
  const maxBalls = totalOvers * 6;
  const firstInnBallsLeft = Math.max(0, maxBalls - totalBalls);
  const projectedScore = totalBalls > 0 ? Math.round((totalRuns / totalBalls) * maxBalls) : maxBalls;

  const isChasing = isLimited ? currentInningsIndex === 1 : (isTest && currentInningsIndex === 3);
  const isFirstInnings = isLimited && currentInningsIndex === 0;

  if (isLimited && currentInningsIndex === 1) {
    const firstInnings = inningsList[0] || { runs: 0, wickets: 0, balls: 0 };
    target = firstInnings.runs + 1;
    runsNeeded = Math.max(0, target - totalRuns);
    ballsRemaining = Math.max(0, maxBalls - totalBalls);
    reqRunRate = ballsRemaining > 0 ? ((runsNeeded / ballsRemaining) * 6).toFixed(2) : (runsNeeded === 0 ? '0.00' : '99.99');

    if (runsNeeded > 1) {
      chaseStatusText = `${currentInnings.team} need ${runsNeeded} runs in ${ballsRemaining} balls`;
    } else if (runsNeeded === 1) {
      chaseStatusText = `Scores Level! ${currentInnings.team} need 1 run in ${ballsRemaining} balls to win`;
    } else {
      chaseStatusText = `Target Achieved! ${currentInnings.team} won the match!`;
    }
  } else if (isLimited && currentInningsIndex === 0) {
    chaseStatusText = `1st Innings: ${firstInnBallsLeft} balls remaining (${Math.floor(firstInnBallsLeft / 6)}.${firstInnBallsLeft % 6} ov) • Projected: ${projectedScore}`;
  } else if (isTest) {
    if (currentInningsIndex === 3) {
      const battingTeam = currentInnings.team;
      const bowlingTeam = currentInnings.bowlingTeam;
      const battingInnings1 = inningsList.find((inn, idx) => idx < 3 && inn.team === battingTeam);
      const bowlingInningsList = inningsList.filter((inn, idx) => idx < 3 && inn.team === bowlingTeam);
      
      if (battingInnings1 && bowlingInningsList.length === 2) {
        const bowlingTeamTotal = bowlingInningsList[0].runs + bowlingInningsList[1].runs;
        target = Math.max(1, bowlingTeamTotal - battingInnings1.runs + 1);
        runsNeeded = Math.max(0, target - totalRuns);
        if (runsNeeded > 1) {
          chaseStatusText = `${currentInnings.team} need ${runsNeeded} runs to win`;
        } else if (runsNeeded === 1) {
          chaseStatusText = `Scores Level! ${currentInnings.team} need 1 run to win`;
        } else {
          chaseStatusText = `Target Achieved! ${currentInnings.team} won the match!`;
        }
      }
    } else if (currentInningsIndex === 1) {
      const inn0 = inningsList[0] || { runs: 0 };
      if (totalRuns < inn0.runs) {
        chaseStatusText = `1st Innings: ${currentInnings.team} trail by ${inn0.runs - totalRuns} runs`;
      } else if (totalRuns > inn0.runs) {
        chaseStatusText = `1st Innings: ${currentInnings.team} lead by ${totalRuns - inn0.runs} runs`;
      } else {
        chaseStatusText = `1st Innings: Scores level at ${totalRuns}`;
      }
    } else if (currentInningsIndex === 2) {
      const inn0 = inningsList[0]?.runs || 0;
      const inn1 = inningsList[1]?.runs || 0;
      const diff = (inn0 + totalRuns) - inn1;
      if (diff > 0) {
        chaseStatusText = `2nd Innings: ${currentInnings.team} lead by ${diff} runs`;
      } else if (diff < 0) {
        chaseStatusText = `2nd Innings: ${currentInnings.team} trail by ${Math.abs(diff)} runs`;
      } else {
        chaseStatusText = `2nd Innings: Scores level`;
      }
    }
  }

  const targetInfo = {
    target,
    teamName: currentInnings.team,
    runsNeeded,
    ballsRemaining,
    reqRunRate,
    chaseStatusText,
    isChasing,
    isFirstInnings,
    firstInnBallsLeft,
    projectedScore,
  };

  // Handle Day Stumps (Test format)
  const handleDeclareStumps = () => {
    // Calculate day number based on total balls or innings
    let dayNum = 1;
    const totalMatchBalls = inningsList.reduce((sum, inn) => sum + inn.balls, 0);
    // Assume ~90 overs per day in test match
    dayNum = Math.min(5, Math.floor(totalMatchBalls / (90 * 6)) + 1);
    
    const label = `Day ${dayNum} Stumps`;
    setStumpsStatus(label);
    setShowStumpsConfirm(false);

    if (onDayStumps) {
      onDayStumps(label);
    }
  };

  // Wicket type handler
  const handleWicketSubmit = (e) => {
    e.preventDefault();
    if (!newBatsmanName.trim()) return;
    if (newBatsmanName.trim() === strikerName || newBatsmanName.trim() === nonStrikerName) {
      alert("New batsman cannot be the same as current batsmen!");
      return;
    }

    autoRegisterPlayer(newBatsmanName.trim());

    onBallScored({
      type: 'wicket',
      wicketType,
      whoIsOut,
      newBatsman: newBatsmanName.trim(),
    });

    setShowWicketModal(false);
    setNewBatsmanName('');
    setWicketType('bowled');
    setWhoIsOut('striker');

  };

  // Bowler change handler
  const handleBowlerSubmit = (e) => {
    e.preventDefault();
    if (!nextBowlerName.trim()) return;
    
    autoRegisterPlayer(nextBowlerName.trim());

    onBallScored({
      type: 'bowler_change',
      nextBowler: nextBowlerName.trim()
    });

    setShowBowlerModal(false);
    setNextBowlerName('');
  };

  // Basic run scorer handler
  const handleScoring = (runs) => {
    onBallScored({ type: 'runs', value: runs });
  };

  // Helper to open rename modal
  const handleRenameClick = (type, oldName) => {
    setRenameType(type);
    setRenameOldName(oldName);
    setRenameNewName(oldName);
    setShowRenameModal(true);
  };

  // Submit rename handler
  const handleRenameSubmit = (e) => {
    e.preventDefault();
    if (!renameNewName.trim()) return;
    autoRegisterPlayer(renameNewName.trim());
    onRenamePlayer(renameType, renameOldName, renameNewName.trim());
    setShowRenameModal(false);
  };

  // Submit all-out handler
  const handleAllOutSubmit = () => {
    setShowAllOutConfirm(false);
    onAllOut();
  };

  // Check legal balls in current over:
  const legalBallsInOver = (currentInnings.overHistory || []).filter(x => !x.includes('wd') && !x.includes('nb')).length;

  const triggerNewBowlerPrompt = () => {
    setShowBowlerModal(true);
  };

  // Helper for ball bubble class
  const getBallBubbleClass = (ball) => {
    if (ball.includes('W')) return 'ball-bubble wicket';
    if (ball.includes('wd') || ball.includes('nb')) return 'ball-bubble extra';
    if (ball === '4') return 'ball-bubble run-4';
    if (ball === '6') return 'ball-bubble run-6';
    return 'ball-bubble';
  };

  return (
    <div className="game-screen" style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', position: 'relative', paddingBottom: '8px' }}>
      
      {/* Top Header Actions (Share & Day Stumps) */}
      <div className="game-actions" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <span className="badge badge-active">
          {isTest ? `Innings ${currentInningsIndex + 1}` : 'Live Match'}
        </span>

        <div className="game-header-actions" style={{ display: 'flex', gap: '6px' }}>
          <button type="button" className="btn btn-secondary game-history-button" onClick={() => setShowLiveScorecard(true)} aria-haspopup="dialog">
            <ClipboardList size={15} aria-hidden="true" /> Scorecard
          </button>
          {isTest && <button type="button" className="btn btn-secondary game-history-button" onClick={() => setShowTestSummary(true)} aria-haspopup="dialog">
            <ClipboardList size={15} aria-hidden="true" /> Summary scorecard
          </button>}
          <button type="button" className="btn btn-secondary game-history-button" onClick={() => setShowDeliveryHistory(true)} aria-haspopup="dialog">
            <ListOrdered size={15} aria-hidden="true" /> Ball-by-ball
          </button>
          {isTest && (
            <button 
              className="btn btn-secondary" 
              onClick={() => setShowStumpsConfirm(true)}
              style={{ padding: '4px 10px', fontSize: '0.75rem', gap: '4px', background: 'rgba(147, 51, 234, 0.2)', color: '#c084fc', border: '1px solid rgba(147, 51, 234, 0.4)' }}
            >
              <Moon size={12} /> Stumps
            </button>
          )}

          <button 
            className="btn btn-secondary" 
            onClick={() => setShowShareModal(true)}
            style={{ padding: '4px 10px', fontSize: '0.75rem', gap: '4px', background: 'rgba(0, 229, 255, 0.15)', color: 'var(--secondary)', border: '1px solid rgba(0, 229, 255, 0.3)' }}
          >
            <Share2 size={12} /> Share
          </button>
        </div>
      </div>

      {showDeliveryHistory && <BallByBallDialog inningsList={inningsList} currentInningsIndex={currentInningsIndex} onClose={() => setShowDeliveryHistory(false)} />}
      {showLiveScorecard && <LiveScorecardDialog inningsList={inningsList} currentInningsIndex={currentInningsIndex} onClose={() => setShowLiveScorecard(false)} />}
      {showTestSummary && <TestSummaryDialog inningsList={inningsList} teamNames={[matchSettings?.team1, matchSettings?.team2]} currentInningsIndex={currentInningsIndex} onClose={() => setShowTestSummary(false)} />}

      {/* Broadcast TV Style Scorecard Header */}
      <BroadcastScorecard
        teamName={currentInnings.team}
        opponentName={currentInnings.bowlingTeam}
        oversLimit={isTest ? null : totalOvers}
        runs={totalRuns}
        wickets={totalWickets}
        balls={totalBalls}
        isTest={isTest}
        inningsIndex={currentInningsIndex}
        stumpsStatus={stumpsStatus}
        targetInfo={targetInfo}
        inningsList={inningsList}
        strikerName={strikerName}
        nonStrikerName={nonStrikerName}
        strikerStats={strikerStats}
        nonStrikerStats={nonStrikerStats}
        bowlerName={bowlerName}
        bowlerStats={bowlerStats}
        playerHighlight={playerHighlight}
        onRenameClick={handleRenameClick}
        onSwapBatsmen={onSwapBatsmen}
      />

      {/* Follow-on status */}
      {isTest && currentInningsIndex >= 2 && hasFollowOn(inningsList) && (
        <p className="follow-on-status">Follow-on enforced · {inningsList[2].team} batted again</p>
      )}
      {/* PERSISTENT LIVE MATCH STATUS & CHASE BANNER ON SCREEN */}
      <div className={`live-screen-chase-banner ${isChasing ? 'is-chase' : 'is-first-inn'}`} role="status">
        {isChasing ? (
          <div className="chase-banner-content">
            <div className="chase-banner-primary">
              <span className="chase-badge-tag">LIVE CHASE</span>
              <span className="chase-stat-headline">
                {runsNeeded > 0 ? (
                  <>
                    Need <strong className="chase-glow-val">{runsNeeded}</strong> {runsNeeded === 1 ? 'run' : 'runs'} in <strong className="chase-glow-val">{ballsRemaining}</strong> {ballsRemaining === 1 ? 'ball' : 'balls'}
                  </>
                ) : runsNeeded === 0 ? (
                  <>
                    Scores Level! Need 1 run in {ballsRemaining} balls to win
                  </>
                ) : (
                  <>
                    Target Achieved! {currentInnings.team} won the match!
                  </>
                )}
              </span>
            </div>
            <div className="chase-banner-meta">
              <span>Target: <strong>{target}</strong></span>
              <span className="meta-sep">•</span>
              <span>Req RR: <strong>{reqRunRate}</strong></span>
              {ballsRemaining != null && (
                <>
                  <span className="meta-sep">•</span>
                  <span>Overs Left: <strong>{Math.floor(ballsRemaining / 6)}.{ballsRemaining % 6}</strong></span>
                </>
              )}
            </div>
          </div>
        ) : isFirstInnings ? (
          <div className="chase-banner-content">
            <div className="chase-banner-primary">
              <span className="chase-badge-tag first-inn">1ST INNINGS</span>
              <span className="chase-stat-headline">
                <strong>{firstInnBallsLeft}</strong> balls left in innings ({oversStr} bowled)
              </span>
            </div>
            <div className="chase-banner-meta">
              <span>Current RR: <strong>{runRate}</strong></span>
              <span className="meta-sep">•</span>
              <span>Projected: <strong>{projectedScore}</strong></span>
              <span className="meta-sep">•</span>
              <span>Match: <strong>{totalOvers} Overs</strong></span>
            </div>
          </div>
        ) : (
          <div className="chase-banner-content">
            <div className="chase-banner-primary">
              <span className="chase-badge-tag">STATUS</span>
              <span className="chase-stat-headline">
                {chaseStatusText || `Innings ${currentInningsIndex + 1}`}
              </span>
            </div>
            <div className="chase-banner-meta">
              <span>Current RR: <strong>{runRate}</strong></span>
            </div>
          </div>
        )}
      </div>

      {/* Over History Bubble Feed */}
      <div className="over-balls-container" style={{ marginTop: '12px' }}>
        <span className="over-balls-label">This Over ({legalBallsInOver}/6):</span>
        <div className="balls-row">
          {currentInnings.overHistory.length === 0 ? (
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>First ball of the over</span>
          ) : (
            currentInnings.overHistory.map((ball, idx) => (
              <div key={idx} className={getBallBubbleClass(ball)}>
                {ball}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Over End Banner Indicator */}
      {legalBallsInOver === 6 && (
        <div className="card" style={{ 
          background: 'rgba(0, 210, 255, 0.1)', 
          border: '1.5px dashed var(--secondary)', 
          textAlign: 'center', 
          padding: '10px',
          animation: 'pulse-cyan 2s infinite',
          cursor: 'pointer',
          marginTop: '8px',
          marginBottom: '8px'
        }} onClick={triggerNewBowlerPrompt}>
          <span style={{ color: 'var(--secondary)', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.9rem' }}>
            Over Complete! Click to change bowler <ArrowRight size={16} />
          </span>
        </div>
      )}

      {/* Scoring Keypad Controls */}
      <div className="scoring-controls" style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px' }}>
        <div className="keypad-grid">
          {/* Normal Runs */}
          <button className="keypad-btn runs" onClick={() => handleScoring(0)} disabled={legalBallsInOver === 6}>0<span className="label">Dot</span></button>
          <button className="keypad-btn runs" onClick={() => handleScoring(1)} disabled={legalBallsInOver === 6}>1<span className="label">Single</span></button>
          <button className="keypad-btn runs" onClick={() => handleScoring(2)} disabled={legalBallsInOver === 6}>2<span className="label">Double</span></button>
          <button className="keypad-btn runs" onClick={() => handleScoring(3)} disabled={legalBallsInOver === 6}>3<span className="label">Triple</span></button>
          
          <button className="keypad-btn boundary" onClick={() => handleScoring(4)} disabled={legalBallsInOver === 6}>4<span className="label">Four</span></button>
          <button className="keypad-btn boundary" onClick={() => handleScoring(6)} disabled={legalBallsInOver === 6}>6<span className="label">Six</span></button>
          
          {/* Extras */}
          <button className="keypad-btn extras" onClick={() => onBallScored({ type: 'extras', subType: 'wd' })} disabled={legalBallsInOver === 6}>wd<span className="label">Wide</span></button>
          <button className="keypad-btn extras" onClick={() => onBallScored({ type: 'extras', subType: 'nb' })} disabled={legalBallsInOver === 6}>nb<span className="label">No Ball</span></button>
          
          <button className="keypad-btn extras" onClick={() => {
            const byes = prompt("Enter Bye runs (1-4):", "1");
            if (byes && ['1','2','3','4'].includes(byes)) {
              onBallScored({ type: 'extras', subType: 'b', value: Number(byes) });
            }
          }} disabled={legalBallsInOver === 6}>B<span className="label">Byes</span></button>

          <button className="keypad-btn extras" onClick={() => {
            const legByes = prompt("Enter Leg Bye runs (1-4):", "1");
            if (legByes && ['1','2','3','4'].includes(legByes)) {
              onBallScored({ type: 'extras', subType: 'lb', value: Number(legByes) });
            }
          }} disabled={legalBallsInOver === 6}>Lb<span className="label">Leg Byes</span></button>

          {/* Wicket */}
          <button className="keypad-btn out" onClick={() => setShowWicketModal(true)} disabled={legalBallsInOver === 6}>
            Wicket <span className="label">Dismissal</span>
          </button>
        </div>

        {/* Action button row */}
        <div className="btn-group" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={onUndo} style={{ flex: '1 1 28%', padding: '8px' }}>
            <Undo size={14} /> Undo
          </button>
          <button type="button" className="btn btn-secondary" style={{ flex: '1 1 28%', padding: '8px' }}
            onClick={() => { setPenalty({ direction: 1, amount: '' }); setPenaltyError(''); }}>
            Penalty
          </button>
          
          {isTest && (
            <button 
              className="btn btn-danger" 
              onClick={() => setShowDeclareConfirm(true)}
              style={{ flex: '1 1 28%', padding: '8px' }}
            >
              Declare
            </button>
          )}

          <button 
            className="btn btn-secondary" 
            onClick={() => setShowAllOutConfirm(true)}
            style={{ 
              flex: '1 1 28%', 
              padding: '8px',
              background: 'rgba(255, 145, 0, 0.15)', 
              color: 'var(--warning)', 
              border: '1px solid rgba(255, 145, 0, 0.4)' 
            }}
          >
            All Out
          </button>
        </div>
      </div>

      {penalty && (
        <div className="overlay">
          <form className="modal" role="dialog" aria-modal="true" aria-labelledby="penalty-title" onSubmit={event => {
            event.preventDefault();
            if (onScoreAdjustment(Number(penalty.amount) * penalty.direction)) {
              setPenalty(null);
            } else {
              setPenaltyError('Enter a positive whole number that keeps the team score at zero or above.');
            }
          }}>
            <h2 id="penalty-title" className="modal-title">Adjust team score</h2>
            <p>{currentInnings.team} · {totalRuns}/{totalWickets}</p>
            <label className="form-label" htmlFor="penalty-direction">Adjustment</label>
            <select id="penalty-direction" className="form-select" value={penalty.direction}
              onChange={event => setPenalty({ ...penalty, direction: Number(event.target.value) })}>
              <option value={1}>Add runs</option>
              <option value={-1}>Subtract runs</option>
            </select>
            <label className="form-label" htmlFor="penalty-runs">Runs</label>
            <input id="penalty-runs" className="form-input" type="number" min="1" step="1" required autoFocus
              value={penalty.amount} onChange={event => setPenalty({ ...penalty, amount: event.target.value })} />
            {penaltyError && <p role="alert">{penaltyError}</p>}
            <div className="btn-group">
              <button type="button" className="btn btn-secondary" onClick={() => setPenalty(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Apply</button>
            </div>
          </form>
        </div>
      )}

      {/* SHARE SCORECARD MODAL */}
      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        matchSettings={matchSettings}
        currentInnings={currentInnings}
        strikerName={strikerName}
        strikerStats={strikerStats}
        nonStrikerName={nonStrikerName}
        nonStrikerStats={nonStrikerStats}
        bowlerName={bowlerName}
        bowlerStats={bowlerStats}
        stumpsStatus={stumpsStatus}
        inningsList={inningsList}
        currentInningsIndex={currentInningsIndex}
      />

      {/* RENAME PLAYER MODAL */}
      {showRenameModal && (
        <div className="overlay">
          <div className="modal">
            <h3 className="modal-title">Rename {renameType.replace(/^\w/, c => c.toUpperCase())}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '8px' }}>
              Modify name of <strong>{renameOldName}</strong>. Stats will be preserved.
            </p>
            
            <form onSubmit={handleRenameSubmit} className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">New Player Name</label>
              <input 
                type="text"
                className="form-input"
                value={renameNewName}
                onChange={(e) => setRenameNewName(e.target.value)}
                maxLength={20}
                required
                autoFocus
              />

              <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowRenameModal(false)}
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  style={{ flex: 1 }}
                >
                  Save Name
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WICKET MODAL */}
      {showWicketModal && (
        <div className="overlay">
          <div className="modal">
            <h3 className="modal-title">Wicket / Dismissal</h3>
            <form onSubmit={handleWicketSubmit}>
              <div className="form-group">
                <label className="form-label">Who is Out?</label>
                <div className="btn-group">
                  <button 
                    type="button" 
                    className={`btn ${whoIsOut === 'striker' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setWhoIsOut('striker')}
                  >
                    Striker ({strikerName})
                  </button>
                  <button 
                    type="button" 
                    className={`btn ${whoIsOut === 'nonStriker' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setWhoIsOut('nonStriker')}
                  >
                    Non-Striker ({nonStrikerName})
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Dismissal Type</label>
                <select 
                  className="form-select"
                  value={wicketType}
                  onChange={(e) => setWicketType(e.target.value)}
                >
                  <option value="bowled">Bowled</option>
                  <option value="caught">Caught</option>
                  <option value="run out">Run Out</option>
                  <option value="lbw">LBW</option>
                  <option value="stumped">Stumped</option>
                  <option value="hit wicket">Hit Wicket</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Pick Incoming Batsman ({currentInnings.team} Squad)</label>
                <div className="squad-quick-chips" style={{ marginBottom: '8px' }}>
                  {battingSquad.map((p, idx) => {
                    const isAlreadyOut = currentInnings.batsmen[p.name]?.out;
                    const isCurrentlyBatting = p.name === strikerName || p.name === nonStrikerName;
                    const isSelected = newBatsmanName === p.name;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAlreadyOut || isCurrentlyBatting}
                        onClick={() => setNewBatsmanName(p.name)}
                        className={`squad-chip ${isSelected ? 'active-striker' : ''} ${(isAlreadyOut || isCurrentlyBatting) ? 'disabled-chip' : ''}`}
                        title={isAlreadyOut ? 'Already Out' : isCurrentlyBatting ? 'On Pitch' : `Pick ${p.name}`}
                      >
                        <span className="chip-avatar">{p.name.substring(0, 2).toUpperCase()}</span>
                        <span className="chip-name">{p.name}</span>
                        {isAlreadyOut && <span style={{ fontSize: '0.6rem', color: 'var(--error)', marginLeft: '2px' }}>Out</span>}
                      </button>
                    );
                  })}
                </div>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Or type incoming batsman name..."
                  value={newBatsmanName}
                  onChange={(e) => setNewBatsmanName(e.target.value)}
                  required
                  maxLength={20}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowWicketModal(false)}
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-danger" 
                  style={{ flex: 1 }}
                >
                  Confirm Wicket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW BOWLER MODAL */}
      {showBowlerModal && (
        <div className="overlay">
          <div className="modal">
            <h3 className="modal-title">Over Complete - Select Bowler</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '8px' }}>
              Current Bowler: <strong>{bowlerName}</strong>. Enter next bowler.
            </p>
            <form onSubmit={handleBowlerSubmit}>
              <div className="form-group">
                <label className="form-label">Pick Next Bowler ({currentInnings.bowlingTeam} Squad)</label>
                <div className="squad-quick-chips" style={{ marginBottom: '8px' }}>
                  {bowlingSquad.map((p, idx) => {
                    const isCurrentBowler = p.name === bowlerName;
                    const isSelected = nextBowlerName === p.name;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isCurrentBowler}
                        onClick={() => setNextBowlerName(p.name)}
                        className={`squad-chip ${isSelected ? 'active-bowler' : ''} ${isCurrentBowler ? 'disabled-chip' : ''}`}
                        title={isCurrentBowler ? 'Cannot bowl consecutive overs' : `Pick ${p.name}`}
                      >
                        <span className="chip-avatar bowler-avatar">{p.name.substring(0, 2).toUpperCase()}</span>
                        <span className="chip-name">{p.name}</span>
                      </button>
                    );
                  })}
                </div>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Or type bowler name..."
                  value={nextBowlerName}
                  onChange={(e) => setNextBowlerName(e.target.value)}
                  required
                  maxLength={20}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowBowlerModal(false)}
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  style={{ flex: 1 }}
                >
                  Set Bowler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DECLARE INNINGS CONFIRMATION MODAL */}
      {showDeclareConfirm && (
        <div className="overlay">
          <div className="modal">
            <h3 className="modal-title">Declare Innings?</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '16px' }}>
              Are you sure you want to declare <strong>{currentInnings.team}</strong>'s innings at {totalRuns}/{totalWickets}?
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn btn-secondary" onClick={() => setShowDeclareConfirm(false)} style={{ flex: 1 }}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={() => { setShowDeclareConfirm(false); onDeclare(); }} style={{ flex: 1 }}>
                Yes, Declare
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ALL OUT CONFIRMATION MODAL */}
      {showAllOutConfirm && (
        <div className="overlay">
          <div className="modal">
            <h3 className="modal-title">Force All Out?</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '16px' }}>
              Declare <strong>{currentInnings.team}</strong> all out with fewer than 10 wickets?
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn btn-secondary" onClick={() => setShowAllOutConfirm(false)} style={{ flex: 1 }}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={handleAllOutSubmit} style={{ flex: 1 }}>
                Yes, End Innings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DAY STUMPS CONFIRMATION MODAL */}
      {showStumpsConfirm && (
        <div className="overlay">
          <div className="modal">
            <h3 className="modal-title">Declare Day Stumps?</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', textAlign: 'center', marginBottom: '16px' }}>
              This will mark the end of today's play in this Test match. The score <strong>{currentInnings.team} {totalRuns}/{totalWickets}</strong> will be saved as Day Stumps and you can resume anytime from the Incomplete Matches tab!
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn btn-secondary" onClick={() => setShowStumpsConfirm(false)} style={{ flex: 1 }}>
                Cancel
              </button>
              <button 
                className="btn btn-primary" 
                onClick={handleDeclareStumps} 
                style={{ flex: 1, background: 'linear-gradient(135deg, #7e22ce, #9333ea)' }}
              >
                Declare Day Stumps
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
