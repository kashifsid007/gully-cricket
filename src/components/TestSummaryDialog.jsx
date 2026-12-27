import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import TestSummaryScorecard from './TestSummaryScorecard';

export default function TestSummaryDialog({ inningsList, teamNames, currentInningsIndex, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return createPortal(<dialog ref={dialog} className="delivery-history-dialog test-summary-dialog" aria-labelledby="test-summary-title"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="delivery-dialog-shell">
      <header className="delivery-dialog-heading">
        <div><h2 id="test-summary-title">Test match summary</h2><p>Team and player performance</p></div>
        <button type="button" className="picker-close" aria-label="Close Test match summary" onClick={onClose}><X size={20} /></button>
      </header>
      <div className="delivery-dialog-body">
        <TestSummaryScorecard inningsList={inningsList} teamNames={teamNames} currentInningsIndex={currentInningsIndex} />
      </div>
    </div>
  </dialog>, document.body);
}
