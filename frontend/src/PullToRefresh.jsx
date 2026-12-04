import { useEffect, useState } from "react";

const THRESHOLD = 60;

export default function PullToRefresh({ enabled, disabled, refreshing, onRefresh }) {
  const [distance, setDistance] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let start = null;
    let pulled = 0;
    const reset = () => { start = null; pulled = 0; setDistance(0); };
    function touchStart(event) {
      reset();
      if (disabled || event.touches.length !== 1 || window.scrollY > 0 ||
          document.querySelector("dialog[open], .image-modal") ||
          event.target.closest?.("button, a, input, select, textarea, .date-tabs")) return;
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }
    function touchMove(event) {
      if (!start) return;
      if (event.touches.length !== 1 || window.scrollY > 0) { reset(); return; }
      const dx = Math.abs(event.touches[0].clientX - start.x);
      const dy = event.touches[0].clientY - start.y;
      if (dy < 0 || (dx > 10 && dx > dy)) { reset(); return; }
      if (dy < 8) return;
      if (!event.cancelable) { reset(); return; }
      event.preventDefault();
      pulled = Math.min(dy * 0.5, 90);
      setDistance(pulled);
    }
    function touchEnd(event) {
      const shouldRefresh = start && pulled >= THRESHOLD && event.touches.length === 0;
      reset();
      if (shouldRefresh) void onRefresh();
    }
    document.documentElement.classList.add("pull-refresh-enabled");
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: false });
    window.addEventListener("touchend", touchEnd);
    window.addEventListener("touchcancel", reset);
    return () => {
      document.documentElement.classList.remove("pull-refresh-enabled");
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
      window.removeEventListener("touchend", touchEnd);
      window.removeEventListener("touchcancel", reset);
    };
  }, [enabled, disabled, onRefresh]);

  return <div className="pull-refresh-status" role="status" aria-live="polite"
    hidden={!enabled || (!distance && !refreshing)} style={{ height: refreshing ? 48 : distance }}>
    <span className={refreshing ? "refresh-icon refresh-icon--spinning" : "refresh-icon"} aria-hidden="true">↻</span>
    {refreshing ? "更新中…" : distance >= THRESHOLD ? "放開以更新" : "下拉更新"}
  </div>;
}
