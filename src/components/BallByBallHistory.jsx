import React, { useId, useState } from 'react';
import { describeDelivery, getDeliveryCoverage } from '../utils/deliveryHistory';

const PAGE_SIZE = 60;
const badges = { wide: 'Wd', 'no-ball': 'Nb', bye: 'B', 'leg-bye': 'Lb', wicket: 'W', adjustment: '±' };

export default function BallByBallHistory({ inningsList = [], initialInningsIndex = 0 }) {
  const id = useId();
  const [selectedInnings, setSelectedInnings] = useState(initialInningsIndex);
  const [selectedOver, setSelectedOver] = useState('all');
  const [newestFirst, setNewestFirst] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const choices = inningsList.map((innings, index) => ({ innings, index })).filter(({ innings, index }) =>
    index === 0 || index === initialInningsIndex || innings.runs > 0 || innings.balls > 0 || innings.wickets > 0 || innings.deliveries?.length || innings.declared || innings.allOutForce
  );
  const selected = choices.find(choice => choice.index === selectedInnings) || choices[0];
  const innings = selected?.innings;
  const deliveries = Array.isArray(innings?.deliveries) ? innings.deliveries : [];
  const coverage = getDeliveryCoverage(innings);
  const overs = [...new Set(deliveries.map(delivery => delivery.over))];
  const filtered = deliveries.filter(delivery => selectedOver === 'all' || delivery.over === Number(selectedOver));
  const ordered = newestFirst ? [...filtered].reverse() : filtered;
  const visible = ordered.slice(0, limit);
  const groups = new Map();
  visible.forEach(delivery => {
    if (!groups.has(delivery.over)) groups.set(delivery.over, []);
    groups.get(delivery.over).push(delivery);
  });

  return (
    <section className="delivery-history" aria-label="Ball-by-ball history">
      <p className="delivery-history-help">Deliveries and team score adjustments. Wides and no-balls repeat the next ball number.</p>
      <div className="delivery-history-controls">
        <label htmlFor={`${id}-innings`}>Innings
          <select id={`${id}-innings`} className="form-select" value={selected?.index ?? 0} onChange={event => { setSelectedInnings(Number(event.target.value)); setSelectedOver('all'); setLimit(PAGE_SIZE); }}>
            {choices.map(({ innings: choice, index }) => <option key={index} value={index}>Innings {index + 1} · {choice.team}</option>)}
          </select>
        </label>
        <label htmlFor={`${id}-over`}>Over
          <select id={`${id}-over`} className="form-select" value={selectedOver} onChange={event => { setSelectedOver(event.target.value); setLimit(PAGE_SIZE); }}>
            <option value="all">All overs</option>{overs.map(over => <option key={over} value={over}>Over {over}</option>)}
          </select>
        </label>
        <label htmlFor={`${id}-order`}>Order
          <select id={`${id}-order`} className="form-select" value={newestFirst ? 'newest' : 'oldest'} onChange={event => { setNewestFirst(event.target.value === 'newest'); setLimit(PAGE_SIZE); }}>
            <option value="oldest">First ball first</option><option value="newest">Latest ball first</option>
          </select>
        </label>
      </div>
      {!coverage.complete && <p className="delivery-history-notice" role="status">Some earlier deliveries were not saved by the previous app version. This list contains only the deliveries that could be recorded or recovered.</p>}
      {coverage.recovered && <p className="delivery-history-help">Older deliveries were recovered from saved scoring history.</p>}
      {deliveries.length === 0 ? <p className="delivery-history-empty">{coverage.complete ? 'The first delivery will appear here when it is scored.' : 'No individual deliveries are available for this innings.'}</p> : <>
        <div className="delivery-history-count">Showing {visible.length} of {filtered.length} entries · {innings?.team} {innings?.runs}/{innings?.wickets}</div>
        {[...groups.entries()].map(([over, balls]) => {
          const allOverBalls = deliveries.filter(delivery => delivery.over === over);
          const runs = allOverBalls.reduce((sum, delivery) => sum + (delivery.kind === 'adjustment' ? 0 : delivery.runs), 0);
          const wickets = allOverBalls.reduce((sum, delivery) => sum + delivery.wickets, 0);
          return (
            <section key={over} className="delivery-over" aria-label={`Over ${over}`}>
              <header><h3>Over {over}</h3><span>{runs} {coverage.complete ? '' : 'recorded '}{runs === 1 ? 'run' : 'runs'} · {wickets} {wickets === 1 ? 'wicket' : 'wickets'}</span></header>
              <ol>
                {balls.map((delivery, index) => <li key={`${over}-${index}`} className={`delivery-row delivery-${delivery.kind}`}>
                  <span className="delivery-ball-number" aria-label={delivery.ball ? `Ball ${delivery.ball}` : undefined}>{delivery.ball || '—'}</span>
                  <span className={`delivery-outcome ${delivery.kind === 'runs' && (delivery.runs === 4 || delivery.runs === 6) ? 'is-boundary' : ''}`} aria-label={describeDelivery(delivery)}>{badges[delivery.kind] || delivery.runs}</span>
                  <div className="delivery-commentary"><strong>{describeDelivery(delivery)}</strong><span>{delivery.kind === 'adjustment' ? 'Team total only' : `${delivery.bowler || 'Unknown bowler'} to ${delivery.striker || 'unknown batter'}`}</span></div>
                  <span className="delivery-score-after" aria-label={`Score after delivery ${delivery.scoreAfter.runs} for ${delivery.scoreAfter.wickets}`}><strong>{delivery.scoreAfter.runs}/{delivery.scoreAfter.wickets}</strong><small>Score</small></span>
                </li>)}
              </ol>
            </section>
          );
        })}
        {visible.length < filtered.length && <button type="button" className="btn btn-secondary" onClick={() => setLimit(previous => previous + PAGE_SIZE)}>Show next {Math.min(PAGE_SIZE, filtered.length - visible.length)} deliveries</button>}
      </>}
    </section>
  );
}
