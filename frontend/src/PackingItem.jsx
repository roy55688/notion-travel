import { useEffect, useRef, useState } from "react";

const ACTION_WIDTH = 104;

export default function PackingItem({ item, packed, disabled, open, adjusting, onOpen, onChange, onSkip }) {
  const row = useRef(null);
  const suppressClickUntil = useRef(0);
  const [drag, setDrag] = useState(null);

  useEffect(() => {
    const node = row.current;
    let start = null;
    let horizontal = false;
    let delta = 0;
    function touchStart(event) {
      if (disabled || adjusting || event.touches.length !== 1 || event.target.closest("button")) return;
      suppressClickUntil.current = 0;
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      horizontal = false;
      delta = 0;
    }
    function cancel() { start = null; setDrag(null); }
    function touchMove(event) {
      if (!start) return;
      if (event.touches.length !== 1) { cancel(); return; }
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (!horizontal) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { cancel(); return; }
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
        horizontal = true;
      }
      if (!event.cancelable) { cancel(); return; }
      event.preventDefault();
      event.stopPropagation();
      suppressClickUntil.current = Date.now() + 500;
      delta = dx;
      setDrag(Math.max(-ACTION_WIDTH, Math.min(0, (open ? -ACTION_WIDTH : 0) + dx)));
    }
    function touchEnd() {
      if (start && horizontal) onOpen(delta < -35 ? item.id : delta > 35 ? "" : open ? item.id : "");
      cancel();
    }
    node.addEventListener("touchstart", touchStart, { passive: true });
    node.addEventListener("touchmove", touchMove, { passive: false });
    node.addEventListener("touchend", touchEnd);
    node.addEventListener("touchcancel", cancel);
    return () => {
      node.removeEventListener("touchstart", touchStart);
      node.removeEventListener("touchmove", touchMove);
      node.removeEventListener("touchend", touchEnd);
      node.removeEventListener("touchcancel", cancel);
    };
  }, [item.id, open, adjusting, disabled, onOpen]);

  const revealed = open || adjusting;
  return <div ref={row} className={`packing-row${packed ? " packing-row--packed" : ""}${revealed ? " packing-row--open" : ""}${adjusting ? " packing-row--adjusting" : ""}${drag !== null ? " packing-row--dragging" : ""}`}>
    <label className="packing-row-body" style={{ width: `calc(100% + ${drag ?? (revealed ? -ACTION_WIDTH : 0)}px)` }} onClickCapture={event => {
      if (Date.now() < suppressClickUntil.current) { event.preventDefault(); event.stopPropagation(); }
    }}>
      <input type="checkbox" checked={packed} disabled={disabled} aria-label={`已放入行李：${item.name}`} onChange={event => onChange(item.id, event.target.checked ? "packed" : null)} />
      <span className="packing-item-copy"><span className="packing-item-name">{item.name}</span>{item.description && <small>{item.description}</small>}</span>
    </label>
    <button type="button" className="packing-skip" disabled={disabled} aria-label={`這次不帶：${item.name}`} onClick={() => onSkip(item)}>這次不帶</button>
  </div>;
}
