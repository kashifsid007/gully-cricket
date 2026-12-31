import React, { useState, useEffect, useRef } from 'react';
import SetupScreen from './components/SetupScreen';
import TossScreen from './components/TossScreen';
import StrikerSetupScreen from './components/StrikerSetupScreen';
import GameScreen from './components/GameScreen';
import SummaryScreen from './components/SummaryScreen';
import HistoryScreen from './components/HistoryScreen';
import PlayersTab from './components/PlayersTab';
import IncompleteMatchesTab from './components/IncompleteMatchesTab';
import TournamentTab from './components/TournamentTab';
import Navbar from './components/Navbar';
import {
  getSyncClientId,
  getMatches,
  isRealtimeEnabled,
  subscribeToMatches,
  subscribeToPlayers,
  subscribeToSaveErrors,
  updateTournamentMatchResult,
  upsertMatch,
} from './utils/realtimeDb';
import { determineMatchOutcome } from './utils/matchOutcome';
import { adjustInningsScore, captureInningsForUndo, createDeliveryRecord, MAX_UNDO_STEPS, restoreDeliveryHistory, restoreInningsForUndo } from './utils/deliveryHistory';
import { canEnforceFollowOn, getFollowOnOrder, hasFollowOn } from './utils/testInnings';
import { isMatchComplete, isTestDeadlineReached } from './utils/matchCompletion';

// Deep cloning helper
const cloneState = (stateObj) => JSON.parse(JSON.stringify(stateObj));

const THEME_STORAGE_KEY = 'gully-cricket-theme';
const AVAILABLE_TABS = new Set(['scorecard', 'tournament', 'players', 'incomplete', 'history']);

const ensureInningsShape = (inn, battingTeam = 'Team 1', bowlingTeam = 'Team 2') => ({
  team: inn?.team || battingTeam || 'Team 1',
  bowlingTeam: inn?.bowlingTeam || bowlingTeam || 'Team 2',
  runs: Number(inn?.runs) || 0,
  wickets: Number(inn?.wickets) || 0,
  balls: Number(inn?.balls) || 0,
  strikerName: inn?.strikerName || '',
  nonStrikerName: inn?.nonStrikerName || '',
  bowlerName: inn?.bowlerName || '',
  declared: Boolean(inn?.declared),
  allOutForce: Boolean(inn?.allOutForce),
  extras: {
    wide: Number(inn?.extras?.wide) || 0,
    noBall: Number(inn?.extras?.noBall) || 0,
    bye: Number(inn?.extras?.bye) || 0,
    legBye: Number(inn?.extras?.legBye) || 0,
  },
  batsmen: inn?.batsmen && typeof inn.batsmen === 'object' ? { ...inn.batsmen } : {},
  bowlers: inn?.bowlers && typeof inn.bowlers === 'object' ? { ...inn.bowlers } : {},
  fallOfWickets: Array.isArray(inn?.fallOfWickets) ? [...inn.fallOfWickets] : [],
  overHistory: Array.isArray(inn?.overHistory) ? [...inn.overHistory] : [],
  deliveries: Array.isArray(inn?.deliveries) ? [...inn.deliveries] : [],
});

const createInnings = (battingTeam, bowlingTeam) => ensureInningsShape({
  team: battingTeam,
  bowlingTeam: bowlingTeam,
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
}, battingTeam, bowlingTeam);

const finalizeExpiredTests = (matches) => matches.map((match) => {
  if (match.status === 'Completed' || match.screen === 'SUMMARY'
    || isMatchComplete(match.inningsList, match.matchSettings)
    || !isTestDeadlineReached(match.matchSettings, match.startedAt)) return match;
  const completedMatch = upsertMatch({ ...match, screen: 'SUMMARY', status: 'Completed' });
  if (match.matchSettings?.tournamentId && match.matchSettings?.tournamentMatchId) {
    updateTournamentMatchResult(match.matchSettings.tournamentId,
      match.matchSettings.tournamentMatchId, 'tied', 'Match drawn (two-day limit reached)');
  }
  return completedMatch;
});

export default function App() {
  const [activeTab, setActiveTab] = useState('scorecard'); // 'scorecard', 'players', 'incomplete', 'history'
  const [screen, setScreen] = useState('SETUP'); // SETUP, TOSS, STRIKER_SETUP, GAME, SUMMARY, HISTORY
  const [prevScreen, setPrevScreen] = useState('SETUP');
  const [matchSettings, setMatchSettings] = useState(null);
  const [toss, setToss] = useState(null);
  
  const [inningsList, setInningsList] = useState([]);
  const [currentInningsIndex, setCurrentInningsIndex] = useState(0);
  
  const [strikerName, setStrikerName] = useState('');
  const [nonStrikerName, setNonStrikerName] = useState('');
  const [bowlerName, setBowlerName] = useState('');
  const [stumpsStatus, setStumpsStatus] = useState(null);
  const [matchStartedAt, setMatchStartedAt] = useState(null);
  const [clockNow, setClockNow] = useState(Date.now());
  const [saveError, setSaveError] = useState('');

  useEffect(() => subscribeToSaveErrors(setSaveError), []);
  
  // History stack for Undo
  const [history, setHistory] = useState([]);
  const [playerHighlight, setPlayerHighlight] = useState(null);
  const highlightId = useRef(0);
  const completedByPlay = isMatchComplete(inningsList, matchSettings);
  const endedByTime = !completedByPlay && isTestDeadlineReached(matchSettings, matchStartedAt, clockNow);
  const matchComplete = completedByPlay || endedByTime;
  const visibleScreen = matchComplete && (screen === 'GAME' || screen === 'STRIKER_SETUP') ? 'SUMMARY' : screen;

  useEffect(() => {
    if (!playerHighlight) return;
    const timeout = window.setTimeout(() => setPlayerHighlight(null), 1800);
    return () => window.clearTimeout(timeout);
  }, [playerHighlight]);

  const highlightPlayer = (type, playerName, role = 'batter') => {
    highlightId.current += 1;
    setPlayerHighlight({ type, name: playerName, role, inningsIndex: currentInningsIndex, id: highlightId.current });
  };

  // Active match ID for history
  const [currentMatchId, setCurrentMatchId] = useState(null);

  // Incomplete matches count for navbar badge
  const [incompleteCount, setIncompleteCount] = useState(0);
  const [, setPlayerDataVersion] = useState(0);

  // Ref to avoid pushing state when navigating via popstate (browser back/forward)
  const isPopNavigating = useRef(false);
  const skipNextAutoSave = useRef(false);
  const remoteMatchesReady = useRef(!isRealtimeEnabled());

  useEffect(() => {
    const updateClock = () => setClockNow(Date.now());
    const interval = window.setInterval(updateClock, 30000);
    window.addEventListener('focus', updateClock);
    document.addEventListener('visibilitychange', updateClock);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', updateClock);
      document.removeEventListener('visibilitychange', updateClock);
    };
  }, []);

  useEffect(() => {
    if (remoteMatchesReady.current) finalizeExpiredTests(getMatches());
  }, [clockNow]);

  useEffect(() => {
    document.documentElement.dataset.theme = 'broadcast';
    document.documentElement.style.colorScheme = 'dark';
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, 'broadcast');
    } catch (error) {
      console.error('Could not save theme preference.', error);
    }

    const themeColor = document.querySelector('meta[name="theme-color"]');
    themeColor?.setAttribute('content', '#171e2b');
  }, []);

  // Central navigation function synchronized with browser history
  const navigateTo = (newTab, newScreen, replace = false) => {
    const targetTab = newTab !== undefined ? newTab : activeTab;
    const targetScreen = newScreen !== undefined ? newScreen : screen;

    if (!isPopNavigating.current) {
      if (replace) {
        window.history.replaceState({ tab: targetTab, screen: targetScreen }, '');
      } else {
        // Push state only if tab or screen actually changes
        if (targetTab !== activeTab || targetScreen !== screen) {
          window.history.pushState({ tab: targetTab, screen: targetScreen }, '');
        }
      }
    }

    if (newTab !== undefined && newTab !== activeTab) {
      setActiveTab(newTab);
    }
    if (newScreen !== undefined && newScreen !== screen) {
      setScreen(newScreen);
    }
  };

  // Listen to browser Back and Forward navigation
  useEffect(() => {
    // Establish initial history entry if none exists
    if (!window.history.state) {
      window.history.replaceState({ tab: 'scorecard', screen: 'SETUP' }, '');
    }

    const handlePopState = (e) => {
      isPopNavigating.current = true;
      const state = e.state;
      if (state) {
        setActiveTab(AVAILABLE_TABS.has(state.tab) ? state.tab : 'scorecard');
        if (state.screen) setScreen(state.screen);
      } else {
        setActiveTab('scorecard');
        setScreen('SETUP');
      }
      setTimeout(() => {
        isPopNavigating.current = false;
      }, 50);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Back button handler: tries browser back or falls back to sensible previous screen
  const handleBackNavigation = () => {
    if (window.history.length > 1 && window.history.state) {
      window.history.back();
    } else {
      if (activeTab !== 'scorecard') {
        navigateTo('scorecard', screen);
      } else if (screen === 'STRIKER_SETUP') {
        navigateTo('scorecard', 'TOSS');
      } else if (screen === 'TOSS') {
        navigateTo('scorecard', 'SETUP');
      } else {
        navigateTo('scorecard', 'SETUP');
      }
    }
  };

  // Keep the badge and an open match synchronized with every connected device.
  useEffect(() => {
    const unsubscribeMatches = subscribeToMatches((matches, { source }) => {
      if (source === 'remote') {
        remoteMatchesReady.current = true;
        matches = finalizeExpiredTests(matches);
      }
      const count = matches.filter(m => m.status !== 'Completed' && m.screen !== 'SUMMARY').length;
      setIncompleteCount(count);

      if (!currentMatchId || source !== 'remote') return;
      const sharedMatch = matches.find((match) => match.id === currentMatchId);
      if (!sharedMatch || sharedMatch._updatedBy === getSyncClientId()) return;

      skipNextAutoSave.current = true;

      const receivedMatch = sharedMatch;

      setMatchStartedAt(receivedMatch.startedAt || null);
      setMatchSettings(receivedMatch.matchSettings);
      setToss(receivedMatch.toss);
      setInningsList(
        restoreDeliveryHistory(receivedMatch.inningsList || [], receivedMatch.history || []).map((inn, idx) =>
          ensureInningsShape(
            inn,
            idx % 2 === 0 ? receivedMatch.toss?.battingFirst : receivedMatch.toss?.bowlingFirst,
            idx % 2 === 0 ? receivedMatch.toss?.bowlingFirst : receivedMatch.toss?.battingFirst
          )
        )
      );
      setCurrentInningsIndex(receivedMatch.currentInningsIndex || 0);
      setStrikerName(receivedMatch.strikerName || '');
      setNonStrikerName(receivedMatch.nonStrikerName || '');
      setBowlerName(receivedMatch.bowlerName || '');
      setStumpsStatus(receivedMatch.stumpsStatus || null);
      setHistory(receivedMatch.history || []);
      setScreen(receivedMatch.screen || 'GAME');
    });

    // Start the player listener at app launch so photos and squads are ready
    // even when the Players tab has not been opened yet.
    const unsubscribePlayers = subscribeToPlayers(() => {
      setPlayerDataVersion((version) => version + 1);
    });

    return () => {
      unsubscribeMatches();
      unsubscribePlayers();
    };
  }, [currentMatchId]);

  // Auto-save the active match locally and to Firebase.
  useEffect(() => {
    if (skipNextAutoSave.current) {
      skipNextAutoSave.current = false;
      return;
    }

    if (currentMatchId && visibleScreen !== 'SETUP' && visibleScreen !== 'HISTORY') {
      const matchData = {
        id: currentMatchId,
        matchSettings,
        toss,
        inningsList,
        currentInningsIndex,
        strikerName,
        nonStrikerName,
        bowlerName,
        stumpsStatus,
        history,
        screen: visibleScreen,
        status: matchComplete ? 'Completed' : (stumpsStatus || 'Incomplete')
      };
      const savedMatch = upsertMatch(matchData);
      if (savedMatch.startedAt && savedMatch.startedAt !== matchStartedAt) {
        setMatchStartedAt(savedMatch.startedAt);
      }

      // Auto-update tournament series result when match completes
      if (matchComplete && matchSettings?.competitionType === 'tournament' && matchSettings?.tournamentId && matchSettings?.tournamentMatchId) {
        const outcome = determineMatchOutcome(inningsList, matchSettings, toss, endedByTime);
        if (outcome.winner) {
          updateTournamentMatchResult(
            matchSettings.tournamentId,
            matchSettings.tournamentMatchId,
            outcome.winner,
            outcome.summary
          );
        }
      }
    }
  }, [currentMatchId, visibleScreen, matchComplete, inningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName, stumpsStatus, history, matchSettings, toss, endedByTime, matchStartedAt]);

  // Save currentState to history
  const pushHistory = (currentList, currentIndex, striker, nonStriker, bowler, actionType = null) => {
    setHistory(prev => [
      ...prev,
      {
        ...captureInningsForUndo(currentList),
        actionType,
        currentInningsIndex: currentIndex,
        strikerName: striker,
        nonStrikerName: nonStriker,
        bowlerName: bowler
      }
    ].slice(-MAX_UNDO_STEPS));
  };

  // 1. Setup completed
  const handleSetupComplete = (settings) => {
    setMatchStartedAt(null);
    setMatchSettings(settings);
    setCurrentMatchId(Date.now().toString());
    setStumpsStatus(null);
    navigateTo('scorecard', 'TOSS');
  };

  // 2. Toss completed
  const handleTossComplete = (tossData) => {
    setToss(tossData);
    
    // Initialize innings list based on format
    const isTest = matchSettings.format === 'test';
    const initialInningsList = [];
    
    if (isTest) {
      initialInningsList.push(createInnings(tossData.battingFirst, tossData.bowlingFirst));
      initialInningsList.push(createInnings(tossData.bowlingFirst, tossData.battingFirst));
      initialInningsList.push(createInnings(tossData.battingFirst, tossData.bowlingFirst));
      initialInningsList.push(createInnings(tossData.bowlingFirst, tossData.battingFirst));
    } else {
      initialInningsList.push(createInnings(tossData.battingFirst, tossData.bowlingFirst));
      initialInningsList.push(createInnings(tossData.bowlingFirst, tossData.battingFirst));
    }
    
    setInningsList(initialInningsList);
    setCurrentInningsIndex(0);
    navigateTo('scorecard', 'STRIKER_SETUP');
  };

  // 3. Lineup setup completed
  const handleStartGame = (lineup) => {
    const sName = (lineup?.striker || '').trim();
    const nsName = (lineup?.nonStriker || '').trim();
    const bName = (lineup?.bowler || '').trim();

    setStrikerName(sName);
    setNonStrikerName(nsName);
    setBowlerName(bName);
    
    setInningsList(prev => {
      const copy = cloneState(prev);
      const isTest = matchSettings?.format === 'test';
      const targetCount = isTest ? 4 : 2;

      // Ensure array length
      while (copy.length < targetCount) {
        const batting = copy.length % 2 === 0
          ? (toss?.battingFirst || matchSettings?.team1 || 'Team 1')
          : (toss?.bowlingFirst || matchSettings?.team2 || 'Team 2');
        const bowling = copy.length % 2 === 0
          ? (toss?.bowlingFirst || matchSettings?.team2 || 'Team 2')
          : (toss?.battingFirst || matchSettings?.team1 || 'Team 1');
        copy.push(createInnings(batting, bowling));
      }

      copy[currentInningsIndex] = ensureInningsShape(
        copy[currentInningsIndex],
        copy[currentInningsIndex]?.team || (currentInningsIndex % 2 === 0 ? toss?.battingFirst : toss?.bowlingFirst),
        copy[currentInningsIndex]?.bowlingTeam || (currentInningsIndex % 2 === 0 ? toss?.bowlingFirst : toss?.battingFirst)
      );

      const cur = copy[currentInningsIndex];
      cur.strikerName = sName;
      cur.nonStrikerName = nsName;
      cur.bowlerName = bName;
      cur.batsmen = cur.batsmen || {};
      cur.bowlers = cur.bowlers || {};
      cur.extras = cur.extras || { wide: 0, noBall: 0, bye: 0, legBye: 0 };
      cur.fallOfWickets = cur.fallOfWickets || [];
      cur.overHistory = cur.overHistory || [];

      if (!cur.batsmen[sName]) {
        cur.batsmen[sName] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
      }
      if (!cur.batsmen[nsName]) {
        cur.batsmen[nsName] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
      }
      if (!cur.bowlers[bName]) {
        cur.bowlers[bName] = { balls: 0, maidens: 0, runs: 0, wickets: 0 };
      }
      return copy;
    });

    navigateTo('scorecard', 'GAME');
  };

  // Swap strike manually
  const handleSwapBatsmen = () => {
    pushHistory(inningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName);
    setInningsList(prev => {
      const copy = cloneState(prev);
      copy[currentInningsIndex].strikerName = nonStrikerName;
      copy[currentInningsIndex].nonStrikerName = strikerName;
      return copy;
    });
    const temp = strikerName;
    setStrikerName(nonStrikerName);
    setNonStrikerName(temp);
    highlightPlayer('STRIKE', nonStrikerName);
  };

  // Rename a player mid-game
  const handleRenamePlayer = (type, oldName, newName, targetIndex = currentInningsIndex) => {
    if (!newName || !newName.trim()) return;
    const trimmedNewName = newName.trim();
    if (trimmedNewName === oldName) return;

    if (screen !== 'SUMMARY') pushHistory(inningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName);

    setInningsList(prev => {
      const copy = cloneState(prev);
      const cur = copy[targetIndex];
      
      if ((type === 'striker' || type === 'nonStriker') && cur.batsmen[oldName]) {
        cur.batsmen[trimmedNewName] = { ...cur.batsmen[oldName] };
        delete cur.batsmen[oldName];
        if (cur.strikerName === oldName) cur.strikerName = trimmedNewName;
        if (cur.nonStrikerName === oldName) cur.nonStrikerName = trimmedNewName;
      }

      if (type === 'bowler' && cur.bowlers[oldName]) {
        cur.bowlers[trimmedNewName] = { ...cur.bowlers[oldName] };
        delete cur.bowlers[oldName];
        if (cur.bowlerName === oldName) cur.bowlerName = trimmedNewName;
      }

      return copy;
    });

    if (targetIndex === currentInningsIndex) {
      if (type === 'striker') setStrikerName(trimmedNewName);
      if (type === 'nonStriker') setNonStrikerName(trimmedNewName);
      if (type === 'bowler') setBowlerName(trimmedNewName);
    }
  };

  // Declare current innings as "All Out"
  const handleAllOut = () => {
    pushHistory(inningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName);

    const updatedInningsList = cloneState(inningsList);
    const curInnings = updatedInningsList[currentInningsIndex];
    curInnings.allOutForce = true;
    
    setInningsList(updatedInningsList);
    checkInningsAndMatchStatus(updatedInningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName, true);
  };

  // Handle Day Stumps label update
  const handleDayStumps = (label) => {
    setStumpsStatus(label);
  };

  // Ball Scored engine
  const handleBallScored = (action) => {
    const updatedInningsList = cloneState(inningsList);
    const curInnings = updatedInningsList[currentInningsIndex];
    let nextStriker = strikerName;
    let nextNonStriker = nonStrikerName;
    let nextBowler = bowlerName;

    if (action.type !== 'bowler_change') {
      pushHistory(inningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName);
    }

    if (!curInnings.batsmen[strikerName]) {
      curInnings.batsmen[strikerName] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
    }
    if (!curInnings.batsmen[nonStrikerName]) {
      curInnings.batsmen[nonStrikerName] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
    }
    if (!curInnings.bowlers[bowlerName]) {
      curInnings.bowlers[bowlerName] = { balls: 0, maidens: 0, runs: 0, wickets: 0 };
    }

    const striker = curInnings.batsmen[strikerName];
    const bowler = curInnings.bowlers[bowlerName];

    switch (action.type) {
      case 'runs': {
        const runs = action.value;
        curInnings.runs += runs;
        curInnings.balls += 1;
        
        striker.runs += runs;
        striker.balls += 1;
        if (runs === 4) striker.fours += 1;
        if (runs === 6) striker.sixes += 1;
        
        bowler.balls += 1;
        bowler.runs += runs;
        
        curInnings.overHistory.push(runs.toString());
        
        if (runs === 1 || runs === 3) {
          nextStriker = nonStrikerName;
          nextNonStriker = strikerName;
        }
        break;
      }
      
      case 'extras': {
        const { subType, value = 0 } = action;
        if (subType === 'wd') {
          curInnings.runs += 1;
          curInnings.extras.wide += 1;
          bowler.runs += 1;
          curInnings.overHistory.push('wd');
        } else if (subType === 'nb') {
          curInnings.runs += 1;
          curInnings.extras.noBall += 1;
          bowler.runs += 1;
          striker.balls += 1;
          curInnings.overHistory.push('nb');
        } else if (subType === 'b') {
          curInnings.runs += value;
          curInnings.extras.bye += value;
          curInnings.balls += 1;
          striker.balls += 1;
          bowler.balls += 1;
          curInnings.overHistory.push(`${value}b`);
          if (value === 1 || value === 3) {
            nextStriker = nonStrikerName;
            nextNonStriker = strikerName;
          }
        } else if (subType === 'lb') {
          curInnings.runs += value;
          curInnings.extras.legBye += value;
          curInnings.balls += 1;
          striker.balls += 1;
          bowler.balls += 1;
          curInnings.overHistory.push(`${value}lb`);
          if (value === 1 || value === 3) {
            nextStriker = nonStrikerName;
            nextNonStriker = strikerName;
          }
        }
        break;
      }
      
      case 'wicket': {
        const { wicketType, whoIsOut, newBatsman } = action;
        curInnings.wickets += 1;
        curInnings.balls += 1;
        
        const outBatsmanName = whoIsOut === 'striker' ? strikerName : nonStrikerName;
        curInnings.batsmen[outBatsmanName].out = true;
        curInnings.batsmen[outBatsmanName].howOut = wicketType;
        
        striker.balls += 1;
        bowler.balls += 1;
        if (wicketType !== 'run out') {
          bowler.wickets += 1;
        }
        
        curInnings.overHistory.push('W');
        
        curInnings.fallOfWickets.push({
          score: curInnings.runs,
          wickets: curInnings.wickets,
          overs: `${Math.floor(curInnings.balls / 6)}.${curInnings.balls % 6}`
        });

        curInnings.batsmen[newBatsman] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
        
        if (whoIsOut === 'striker') {
          nextStriker = newBatsman;
        } else {
          nextNonStriker = newBatsman;
        }
        break;
      }
      
      case 'bowler_change': {
        pushHistory(inningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName);

        const { nextBowler: newBowler } = action;
        
        const prevOverHistory = curInnings.overHistory;
        const runsConcededInOver = prevOverHistory.reduce((acc, ball) => {
          if (ball.includes('wd') || ball.includes('nb')) return acc + 1;
          const r = parseInt(ball);
          return !isNaN(r) ? acc + r : acc;
        }, 0);
        
        if (runsConcededInOver === 0 && prevOverHistory.length > 0) {
          bowler.maidens += 1;
        }
        
        curInnings.overHistory = [];
        nextBowler = newBowler;
        
        if (!curInnings.bowlers[newBowler]) {
          curInnings.bowlers[newBowler] = { balls: 0, maidens: 0, runs: 0, wickets: 0 };
        }
        
        nextStriker = nonStrikerName;
        nextNonStriker = strikerName;
        break;
      }
      
      default:
        break;
    }

    const delivery = createDeliveryRecord(inningsList[currentInningsIndex], curInnings, action, {
      strikerName, nonStrikerName, bowlerName,
    });
    if (delivery) curInnings.deliveries = [...(curInnings.deliveries || []), delivery];

    curInnings.strikerName = nextStriker;
    curInnings.nonStrikerName = nextNonStriker;
    curInnings.bowlerName = nextBowler;

    setStrikerName(nextStriker);
    setNonStrikerName(nextNonStriker);
    setBowlerName(nextBowler);
    setInningsList(updatedInningsList);

    if (action.type === 'runs' && action.value === 4) highlightPlayer('FOUR', strikerName);
    else if (action.type === 'runs' && action.value === 6) highlightPlayer('SIX', strikerName);
    else if (action.type === 'wicket') highlightPlayer('WICKET', bowlerName, 'bowler');
    else if (nextStriker !== strikerName) highlightPlayer('STRIKE', nextStriker);

    checkInningsAndMatchStatus(updatedInningsList, currentInningsIndex, nextStriker, nextNonStriker, nextBowler);
  };

  const handleScoreAdjustment = (runs) => {
    const adjusted = adjustInningsScore(inningsList[currentInningsIndex], runs);
    if (!adjusted) return false;
    pushHistory(inningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName, 'adjustment');
    const updated = inningsList.map((innings, index) => index === currentInningsIndex ? adjusted : innings);
    setInningsList(updated);
    checkInningsAndMatchStatus(updated, currentInningsIndex, strikerName, nonStrikerName, bowlerName);
    return true;
  };

  // Declare Innings action
  const handleDeclare = () => {
    const updatedInningsList = cloneState(inningsList);
    updatedInningsList[currentInningsIndex].declared = true;
    setInningsList(updatedInningsList);
    
    pushHistory(inningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName);
    
    checkInningsAndMatchStatus(updatedInningsList, currentInningsIndex, strikerName, nonStrikerName, bowlerName);
  };

  // State undo pop action
  const handleUndo = () => {
    if (history.length === 0) return;
    setPlayerHighlight(null);
    const previousState = history[history.length - 1];
    
    const priorHistory = history.slice(0, -1);
    setInningsList(restoreInningsForUndo(previousState, inningsList, priorHistory));
    setCurrentInningsIndex(previousState.currentInningsIndex);
    setStrikerName(previousState.strikerName);
    setNonStrikerName(previousState.nonStrikerName);
    setBowlerName(previousState.bowlerName);
    setHistory(priorHistory);
    if (visibleScreen === 'SUMMARY') {
      if (matchSettings?.tournamentId && matchSettings.tournamentMatchId != null) {
        updateTournamentMatchResult(matchSettings.tournamentId, matchSettings.tournamentMatchId, null);
      }
      navigateTo('scorecard', 'GAME');
    }
  };

  // Engine transition check
  const checkInningsAndMatchStatus = (updatedInningsList, index, striker, nonStriker, bowler, forcedAllOut = false) => {
    const isTest = matchSettings.format === 'test';
    const curInnings = updatedInningsList[index];
    const team1Name = toss.battingFirst;
    const team2Name = toss.bowlingFirst;
    
    if (isTest) {
      const allOut = curInnings.wickets === 10 || forcedAllOut || curInnings.allOutForce;
      const declared = curInnings.declared;

      if (allOut || declared) {
        if (index === 0) {
          if (!updatedInningsList[1]) {
            updatedInningsList[1] = createInnings(team2Name, team1Name);
          } else {
            updatedInningsList[1] = ensureInningsShape(updatedInningsList[1], team2Name, team1Name);
          }
          setCurrentInningsIndex(1);
          setInningsList(updatedInningsList);
          setStrikerName('');
          setNonStrikerName('');
          setBowlerName('');
          navigateTo('scorecard', 'STRIKER_SETUP');
          return;
        }
        
        if (index === 1) {
          const teamAScore1 = updatedInningsList[0].runs;
          const teamBScore1 = updatedInningsList[1].runs;
          
          const lead = teamAScore1 - teamBScore1;
          const enforce = canEnforceFollowOn(teamAScore1, teamBScore1) && window.confirm(
            `${team1Name} leads by ${lead} runs. Enforce the follow-on so ${team2Name} bats again? Cancel keeps the normal batting order.`
          );
          const [thirdBatting, fourthBatting] = getFollowOnOrder(updatedInningsList, enforce);
          updatedInningsList[2] = { ...ensureInningsShape(updatedInningsList[2]), team: thirdBatting, bowlingTeam: fourthBatting };
          updatedInningsList[3] = { ...ensureInningsShape(updatedInningsList[3]), team: fourthBatting, bowlingTeam: thirdBatting };
          setCurrentInningsIndex(2);
          setInningsList(updatedInningsList);
          setStrikerName('');
          setNonStrikerName('');
          setBowlerName('');
          navigateTo('scorecard', 'STRIKER_SETUP');
          return;
        }

        if (index === 2) {
          const isFollowOn = hasFollowOn(updatedInningsList);
          const teamAScore1 = updatedInningsList[0].runs;
          const teamBScore1 = updatedInningsList[1].runs;
          const runs3 = updatedInningsList[2].runs;

          if (isFollowOn) {
            const teamBTotal = teamBScore1 + runs3;
            if (teamBTotal < teamAScore1) {
              setInningsList(updatedInningsList);
              navigateTo('scorecard', 'SUMMARY');
              return;
            }
          } else {
            const teamATotal = teamAScore1 + runs3;
            if (teamATotal < teamBScore1) {
              setInningsList(updatedInningsList);
              navigateTo('scorecard', 'SUMMARY');
              return;
            }
          }

          const fourthBatting = isFollowOn ? team1Name : team2Name;
          const fourthBowling = isFollowOn ? team2Name : team1Name;
          if (!updatedInningsList[3]) {
            updatedInningsList[3] = createInnings(fourthBatting, fourthBowling);
          } else {
            updatedInningsList[3] = ensureInningsShape(updatedInningsList[3], fourthBatting, fourthBowling);
          }
          setCurrentInningsIndex(3);
          setInningsList(updatedInningsList);
          setStrikerName('');
          setNonStrikerName('');
          setBowlerName('');
          navigateTo('scorecard', 'STRIKER_SETUP');
          return;
        }

        if (index === 3) {
          setInningsList(updatedInningsList);
          navigateTo('scorecard', 'SUMMARY');
          return;
        }
      }

      if (index === 3) {
        let team1Total = 0;
        let team2Total = 0;
        
        updatedInningsList.forEach((inn, i) => {
          if (i <= index) {
            if (inn.team === team1Name) team1Total += inn.runs;
            else team2Total += inn.runs;
          }
        });

        if (curInnings.team === team2Name && team2Total > team1Total) {
          setInningsList(updatedInningsList);
          navigateTo('scorecard', 'SUMMARY');
        } else if (curInnings.team === team1Name && team1Total > team2Total) {
          setInningsList(updatedInningsList);
          navigateTo('scorecard', 'SUMMARY');
        }
      }

    } else {
      const allOut = curInnings.wickets === 10 || forcedAllOut || curInnings.allOutForce;
      const oversCompleted = curInnings.balls >= (matchSettings.overs * 6);

      if (index === 0) {
        if (allOut || oversCompleted) {
          const nextBatting = team2Name || toss?.bowlingFirst || matchSettings?.team2 || 'Team 2';
          const nextBowling = team1Name || toss?.battingFirst || matchSettings?.team1 || 'Team 1';
          if (!updatedInningsList[1]) {
            updatedInningsList[1] = createInnings(nextBatting, nextBowling);
          } else {
            updatedInningsList[1] = ensureInningsShape(updatedInningsList[1], nextBatting, nextBowling);
          }
          setCurrentInningsIndex(1);
          setInningsList(updatedInningsList);
          setStrikerName('');
          setNonStrikerName('');
          setBowlerName('');
          navigateTo('scorecard', 'STRIKER_SETUP');
        }
      } else if (index === 1) {
        const target = updatedInningsList[0].runs + 1;
        if (curInnings.runs >= target) {
          setInningsList(updatedInningsList);
          navigateTo('scorecard', 'SUMMARY');
        } else if (allOut || oversCompleted) {
          setInningsList(updatedInningsList);
          navigateTo('scorecard', 'SUMMARY');
        }
      }
    }
  };

  // Reset Match State
  const handleResetMatch = () => {
    setPlayerHighlight(null);
    navigateTo('scorecard', 'SETUP');
    setMatchSettings(null);
    setToss(null);
    setInningsList([]);
    setCurrentInningsIndex(0);
    setStrikerName('');
    setNonStrikerName('');
    setBowlerName('');
    setStumpsStatus(null);
    setHistory([]);
    setCurrentMatchId(null);
    setMatchStartedAt(null);
  };

  // Continue a match from History Screen or Incomplete Matches
  const handleContinueMatch = (match) => {
    if (!match) return;

    skipNextAutoSave.current = true;
    setMatchStartedAt(match.startedAt || null);

    const isTest = match.matchSettings?.format === 'test';
    const totalInningsCount = isTest ? 4 : 2;
    const rawList = restoreDeliveryHistory(Array.isArray(match.inningsList) ? match.inningsList : [], match.history || []);
    
    // Normalize every innings in inningsList
    const sanitizedList = rawList.map((inn, idx) => {
      const defaultBatting = idx % 2 === 0
        ? (match.toss?.battingFirst || match.matchSettings?.team1 || 'Team 1')
        : (match.toss?.bowlingFirst || match.matchSettings?.team2 || 'Team 2');
      const defaultBowling = idx % 2 === 0
        ? (match.toss?.bowlingFirst || match.matchSettings?.team2 || 'Team 2')
        : (match.toss?.battingFirst || match.matchSettings?.team1 || 'Team 1');
      return ensureInningsShape(inn, defaultBatting, defaultBowling);
    });

    while (sanitizedList.length < totalInningsCount) {
      const idx = sanitizedList.length;
      const defaultBatting = idx % 2 === 0
        ? (match.toss?.battingFirst || match.matchSettings?.team1 || 'Team 1')
        : (match.toss?.bowlingFirst || match.matchSettings?.team2 || 'Team 2');
      const defaultBowling = idx % 2 === 0
        ? (match.toss?.bowlingFirst || match.matchSettings?.team2 || 'Team 2')
        : (match.toss?.battingFirst || match.matchSettings?.team1 || 'Team 1');
      sanitizedList.push(createInnings(defaultBatting, defaultBowling));
    }

    let targetIndex = Number(match.currentInningsIndex) || 0;
    if (targetIndex >= sanitizedList.length) targetIndex = sanitizedList.length - 1;

    let targetScreen = match.screen || 'GAME';
    if (match.status === 'Completed' || targetScreen === 'SUMMARY') {
      targetScreen = 'SUMMARY';
    } else {
      // Check if current innings was finished and needed striker setup
      const cur = sanitizedList[targetIndex];
      const maxBalls = match.matchSettings?.overs ? match.matchSettings.overs * 6 : Infinity;
      const isCurFinished = cur.wickets >= 10 || cur.allOutForce || cur.declared || (match.matchSettings?.format === 'limited' && cur.balls >= maxBalls);

      if (isCurFinished && targetIndex === 0) {
        // Automatically advance to innings 1
        targetIndex = 1;
        targetScreen = 'STRIKER_SETUP';
      } else if (isCurFinished && targetIndex === 1 && match.matchSettings?.format === 'limited') {
        targetScreen = 'SUMMARY';
      }
    }

    setCurrentMatchId(match.id);
    setMatchSettings(match.matchSettings);
    setToss(match.toss);
    setInningsList(sanitizedList);
    setCurrentInningsIndex(targetIndex);
    setStrikerName(targetScreen === 'STRIKER_SETUP' ? '' : (match.strikerName || ''));
    setNonStrikerName(targetScreen === 'STRIKER_SETUP' ? '' : (match.nonStrikerName || ''));
    setBowlerName(targetScreen === 'STRIKER_SETUP' ? '' : (match.bowlerName || ''));
    setStumpsStatus(match.stumpsStatus || null);
    setHistory(match.history || []);
    navigateTo('scorecard', targetScreen);
  };

  // View Scorecard of a match
  const handleViewStats = (match) => {
    skipNextAutoSave.current = true;
    setMatchStartedAt(match.startedAt || null);
    setCurrentMatchId(match.id);
    setMatchSettings(match.matchSettings);
    setToss(match.toss);
    setInningsList(restoreDeliveryHistory(match.inningsList || [], match.history || []).map(inn => ensureInningsShape(inn)));
    setCurrentInningsIndex(match.currentInningsIndex);
    setStrikerName(match.strikerName);
    setNonStrikerName(match.nonStrikerName);
    setBowlerName(match.bowlerName);
    setStumpsStatus(match.stumpsStatus || null);
    setHistory(match.history || []);
    navigateTo('scorecard', 'SUMMARY');
  };

  // Launch a Tournament match into the scorecard
  const handleStartTournamentMatch = (matchInfo) => {
    const existing = getMatches().find((match) =>
      match.matchSettings?.tournamentId === matchInfo.tournamentId
      && String(match.matchSettings?.tournamentMatchId) === String(matchInfo.matchNumber)
    );
    if (existing) {
      if (existing.status === 'Completed' || existing.screen === 'SUMMARY') handleViewStats(existing);
      else handleContinueMatch(existing);
      return;
    }
    setMatchStartedAt(null);
    setToss(null);
    setInningsList([]);
    setCurrentInningsIndex(0);
    setStrikerName('');
    setNonStrikerName('');
    setBowlerName('');
    setHistory([]);
    setMatchSettings({
      team1: matchInfo.team1 || 'Team Assasins',
      team2: matchInfo.team2 || 'Team Battle',
      format: matchInfo.format || 'limited',
      overs: matchInfo.overs || 10,
      maxInnings: matchInfo.format === 'test' ? 2 : 1,
      competitionType: 'tournament',
      tournamentId: matchInfo.tournamentId,
      tournamentName: matchInfo.tournamentName,
      tournamentMatchId: matchInfo.matchNumber,
    });
    setCurrentMatchId(Date.now().toString());
    setStumpsStatus(null);
    navigateTo('scorecard', 'TOSS');
  };

  const chaseTarget = matchSettings?.format === 'limited'
    && currentInningsIndex === 1
    && inningsList[0]
    && inningsList[1]
    ? {
        target: inningsList[0].runs + 1,
        runsNeeded: Math.max(0, inningsList[0].runs + 1 - inningsList[1].runs),
        ballsRemaining: Math.max(0, (matchSettings.overs * 6) - inningsList[1].balls),
      }
    : null;

  return (
    <div className="app-container">
      <header className="app-toolbar">
        <div className="app-brand-mark" aria-label="Gully Cricket">
          <img className="app-brand-logo" src="./favicon.svg?v=2" alt="" aria-hidden="true" />
          <span>Gully Cricket</span>
        </div>
      </header>

      {/* Scrollable content area: every screen shares exact same width & padding */}
      <main className="app-content-area">
        {saveError && <div role="alert" style={{ padding: '12px', margin: '12px', background: '#5c322d', color: '#fff', borderRadius: '8px' }}>{saveError}</div>}
        {activeTab === 'scorecard' && (
          <>
            {screen === 'SETUP' && (
              <SetupScreen 
                onSetupComplete={handleSetupComplete} 
                onViewHistory={() => { setPrevScreen('SETUP'); navigateTo('history', 'SETUP'); }} 
              />
            )}
            
            {screen === 'TOSS' && (
              <TossScreen 
                team1={matchSettings?.team1} 
                team2={matchSettings?.team2} 
                onTossComplete={handleTossComplete}
                onBack={handleBackNavigation}
              />
            )}
            
            {visibleScreen === 'STRIKER_SETUP' && (
              <StrikerSetupScreen 
                battingTeam={inningsList[currentInningsIndex]?.team || (currentInningsIndex % 2 === 0 ? (toss?.battingFirst || matchSettings?.team1) : (toss?.bowlingFirst || matchSettings?.team2))} 
                bowlingTeam={inningsList[currentInningsIndex]?.bowlingTeam || (currentInningsIndex % 2 === 0 ? (toss?.bowlingFirst || matchSettings?.team2) : (toss?.battingFirst || matchSettings?.team1))} 
                chaseTarget={chaseTarget}
                onStartGame={handleStartGame}
                onBack={handleBackNavigation}
              />
            )}
            
            {visibleScreen === 'GAME' && (
              <GameScreen
                matchSettings={matchSettings}
                toss={toss}
                inningsList={inningsList}
                currentInningsIndex={currentInningsIndex}
                strikerName={strikerName}
                nonStrikerName={nonStrikerName}
                bowlerName={bowlerName}
                playerHighlight={playerHighlight}
                onBallScored={handleBallScored}
                onUndo={handleUndo}
                onScoreAdjustment={handleScoreAdjustment}
                onDeclare={handleDeclare}
                onSwapBatsmen={handleSwapBatsmen}
                onRenamePlayer={handleRenamePlayer}
                onAllOut={handleAllOut}
                team1={matchSettings.team1}
                team2={matchSettings.team2}
                onDayStumps={handleDayStumps}
              />
            )}
            
            {visibleScreen === 'SUMMARY' && (
              <SummaryScreen
                inningsList={inningsList}
                matchSettings={matchSettings}
                toss={toss}
                endedByTime={endedByTime}
                onResetMatch={handleResetMatch}
                onGoToHistory={() => navigateTo('history', 'SUMMARY')}
                onUndoResult={history.length > 0 ? handleUndo : undefined}
                onRenameInningsBatter={handleRenamePlayer}
                playerHighlight={playerHighlight}
              />
            )}
          </>
        )}

        {activeTab === 'tournament' && (
          <TournamentTab onStartTournamentMatch={handleStartTournamentMatch} />
        )}

        {activeTab === 'players' && (
          <PlayersTab />
        )}

        {activeTab === 'incomplete' && (
          <IncompleteMatchesTab onResumeMatch={handleContinueMatch} />
        )}

        {activeTab === 'history' && (
          <HistoryScreen 
            onContinueMatch={handleContinueMatch}
            onViewStats={handleViewStats}
            onBack={handleBackNavigation}
          />
        )}
      </main>

      {/* Persistent Bottom Navbar: docked directly inside app-container */}
      <Navbar 
        activeTab={activeTab} 
        onTabChange={(tabId) => navigateTo(tabId, screen)} 
        incompleteCount={incompleteCount}
      />
    </div>
  );
}
