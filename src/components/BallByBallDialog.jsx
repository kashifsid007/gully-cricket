import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import BallByBallHistory from './BallByBallHistory';

export default function BallByBallDialog({ inningsList, currentInningsIndex, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return createPortal(
    <dialog ref={dialog} className="delivery-history-dialog" aria-labelledby="delivery-dialog-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === dialog.current) onClose(); }}>
      <div className="delivery-dialog-shell">
        <header className="delivery-dialog-heading"><div><h2 id="delivery-dialog-title">Ball-by-ball</h2><p>Full match history</p></div><button type="button" className="picker-close" aria-label="Close ball-by-ball history" onClick={onClose}><X size={20} /></button></header>
        <div className="delivery-dialog-body"><BallByBallHistory inningsList={inningsList} initialInningsIndex={currentInningsIndex} /></div>
      </div>
    </dialog>, document.body
  );
}
