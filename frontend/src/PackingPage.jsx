import { useCallback, useEffect, useRef, useState } from "react";
import { getCachedList, loadList } from "./listCache.js";
import { PACKING_PROGRESS_PREFIX, readPackingProgress, savePackingState, resetPacked } from "./packingProgress.js";
import PackingItem from "./PackingItem.jsx";
import PullToRefresh from "./PullToRefresh.jsx";

function readProgress() {
  try { return { states: readPackingProgress(), error: "" }; }
  catch { return { states: null, error: "無法讀取行李進度，目前僅供查看。請確認瀏覽器允許儲存網站資料後重試。" }; }
}

export default function PackingPage({ snapshot = null, onLoadFailure }) {
  const [items, setItems] = useState(() => (snapshot ? snapshot.packing : getCachedList("packing")) ?? []);
  const [configured, setConfigured] = useState(() => snapshot ? Array.isArray(snapshot.packing) : getCachedList("packing") !== null);
  const [loading, setLoading] = useState(() => !snapshot && getCachedList("packing") === undefined);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [progress, setProgress] = useState(readProgress);
  const [progressError, setProgressError] = useState("");
  const [message, setMessage] = useState("");
  const [undo, setUndo] = useState(null);
  const [openId, setOpenId] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const resetDialog = useRef(null);
  const refreshRequest = useRef(0);
  const refreshPending = useRef(false);

  useEffect(() => {
    const sync = () => { setProgress(readProgress()); setUndo(null); };
    const storage = event => { if (event.key === null || event.key.startsWith(PACKING_PROGRESS_PREFIX)) sync(); };
    const close = event => { if (!event.target.closest?.(".packing-row--open")) setOpenId(""); };
    const escape = event => { if (event.key === "Escape") setOpenId(""); };
    window.addEventListener("storage", storage);
    window.addEventListener("focus", sync);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("storage", storage);
      window.removeEventListener("focus", sync);
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  useEffect(() => {
    if (!undo) return undefined;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);

  useEffect(() => {
    let active = true;
    (snapshot ? Promise.resolve(snapshot.packing ?? null) : loadList("packing"))
      .then(data => {
        if (!active) return;
        setConfigured(data !== null);
        setItems(data ?? []);
      })
      .catch(error => {
        if (!active) return;
        console.error(error);
        setLoadError("行李清單載入失敗，請稍後再試。");
        onLoadFailure?.(error);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; refreshRequest.current = -1; };
  }, [snapshot, onLoadFailure]);

  const refreshItems = useCallback(async () => {
    if (snapshot || refreshPending.current) return;
    refreshPending.current = true;
    const request = ++refreshRequest.current;
    setRefreshing(true);
    setRefreshError("");
    setOpenId("");
    try {
      const data = await loadList("packing", { refresh: true });
      if (request !== refreshRequest.current) return;
      setItems(data ?? []);
      setConfigured(data !== null);
      setLoadError("");
    } catch (error) {
      console.error(error);
      if (request !== refreshRequest.current) return;
      setRefreshError("更新失敗，目前顯示上次資料，請稍後再試。");
      if (getCachedList("packing") === undefined) onLoadFailure?.(error);
    } finally {
      refreshPending.current = false;
      if (request === refreshRequest.current) { setRefreshing(false); setLoading(false); }
    }
  }, [snapshot, onLoadFailure]);

  function changeState(id, state) {
    setUndo(null);
    try {
      savePackingState(id, state);
      setProgress({ states: readPackingProgress(), error: "" });
      setProgressError("");
      setMessage(state === "packed" ? "已標記為放入行李，進度已保存在此瀏覽器。" : "已恢復為待整理，進度已保存在此瀏覽器。");
      return true;
    } catch {
      setProgress(readProgress());
      setMessage("");
      setProgressError("無法確認行李進度已保存，請檢查瀏覽器儲存設定後重試。");
      return false;
    }
  }

  function skip(item) {
    const previous = progress.states?.get(item.id) ?? null;
    if (changeState(item.id, "skipped")) {
      setUndo({ item, previous });
      setMessage(`已略過「${item.name}」。`);
      setOpenId("");
    }
  }

  function resetProgress() {
    setUndo(null);
    try {
      resetPacked();
      setProgress({ states: readPackingProgress(), error: "" });
      setProgressError("");
      setMessage("已重設行李勾選，略過項目與離線下載均保留。");
    } catch {
      setProgress(readProgress());
      setMessage("");
      setProgressError("行李進度未能完整重設，請檢查瀏覽器儲存設定後重試。");
    }
    resetDialog.current.close();
  }

  const skipped = items.filter(item => progress.states?.get(item.id) === "skipped");
  const activeItems = items.filter(item => progress.states?.get(item.id) !== "skipped");
  const packedCount = activeItems.filter(item => progress.states?.get(item.id) === "packed").length;
  const groups = new Map();
  for (const item of activeItems) {
    const category = item.category || "其他用品";
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(item);
  }

  return <main className="page page--packing view-enter">
    <PullToRefresh enabled={!snapshot} disabled={loading || refreshing} refreshing={refreshing} onRefresh={refreshItems} />
    <div className="packing-content">
      <header className="packing-heading">
        <div><h1>行李清單</h1><p className="subtitle">出發前，逐項確認帶齊了。</p></div>
        {!snapshot && <button className="reset-purchases packing-refresh" type="button" disabled={loading || refreshing} onClick={refreshItems}>{refreshing ? "更新中…" : "更新清單"}</button>}
      </header>

      {configured && !loadError && !loading && items.length > 0 && <section className="packing-summary" aria-label="行李準備進度">
        <div className="packing-summary-top">
          <p>{progress.states ? <>已帶 <strong>{packedCount} / {activeItems.length}</strong> 項{skipped.length > 0 && <span>，另略過 {skipped.length} 項</span>}</> : "進度暫時無法讀取"}</p>
          <button type="button" className="packing-adjust" aria-pressed={adjusting} disabled={!progress.states} onClick={() => { setAdjusting(value => !value); setOpenId(""); }}>{adjusting ? "完成調整" : "調整清單"}</button>
        </div>
        <p className="purchase-local-hint">勾選已放入行李的物品，進度僅儲存在此瀏覽器。<br /><span className="packing-swipe-hint">左滑物品可選擇「這次不帶」，也可使用「調整清單」。</span><span className="packing-desktop-hint">不需要的物品可選擇「這次不帶」，之後仍可放回清單。</span></p>
      </section>}

      {(progress.error || progressError) && <div className="shopping-progress-error" role="alert">{progress.error || progressError}<button type="button" onClick={() => { setProgress(readProgress()); setProgressError(""); }}>重新讀取進度</button></div>}
      {loading && <div className="loading-card" role="status">行李清單載入中…</div>}
      {loadError && <div className="state-card state-card--error">{loadError}<button type="button" className="reset-purchases" onClick={refreshItems}>重試</button></div>}
      {refreshError && <p className="refresh-error" role="alert">{refreshError}</p>}
      {!loading && !loadError && !configured && <div className="state-card">{snapshot
        ? "這份離線版本尚未包含行李清單，請確認已啟用，並連網更新離線版本。"
        : "行李清單尚未啟用，請依 README 建立 Notion 資料庫並設定 NOTION_PACKINGLIST_DATABASE_ID。"}</div>}
      {!loading && !loadError && configured && items.length === 0 && <div className="state-card">目前沒有行李項目，請在 Notion 加入要帶的物品。</div>}

      {!loadError && [...groups].map(([category, group]) => <section key={category} className="packing-group" aria-label={category}>
        <h2>{category}<small>{group.length} 項</small></h2>
        {group.map(item => <PackingItem key={item.id} item={item} packed={progress.states?.get(item.id) === "packed"} disabled={!progress.states || !item.id} open={openId === item.id} adjusting={adjusting} onOpen={setOpenId} onChange={changeState} onSkip={skip} />)}
      </section>)}
      {!loadError && configured && items.length > 0 && activeItems.length === 0 && <div className="state-card">所有物品都已略過，可在下方放回需要的物品。</div>}

      {!loadError && skipped.length > 0 && <details className="packing-skipped">
        <summary>略過項目（{skipped.length}）</summary>
        {skipped.map(item => <div className="packing-skipped-item" key={item.id}><span>{item.name}</span><button type="button" disabled={!progress.states} onClick={() => changeState(item.id, null)} aria-label={`放回清單：${item.name}`}>放回清單</button></div>)}
      </details>}

      <div className={`packing-message${undo ? " packing-message--undo" : ""}`} role="status" aria-live="polite"><span>{message}</span>{undo && <button type="button" onClick={() => {
        if (changeState(undo.item.id, undo.previous)) setMessage(`已復原「${undo.item.name}」的略過操作。`);
      }}>復原</button>}</div>

      {configured && <details className="shopping-settings packing-settings">
        <summary>清單設定</summary>
        <p>下一趟旅行可重設勾選；略過項目會保留，需要時可逐項放回清單。所有操作僅影響此瀏覽器，不會修改 Notion 或旅伴的進度。</p>
        <button type="button" className="reset-purchases" disabled={!progress.states || ![...progress.states.values()].includes("packed")} onClick={() => resetDialog.current.showModal()}>重設行李勾選</button>
      </details>}
    </div>
    <dialog ref={resetDialog} className="purchase-reset-dialog" aria-labelledby="packing-reset-title">
      <h2 id="packing-reset-title">重設行李勾選？</h2>
      <p>將此瀏覽器的物品恢復為待整理，保留略過項目、購物進度與離線下載。</p>
      <div className="reset-dialog-actions"><button type="button" autoFocus onClick={() => resetDialog.current.close()}>取消</button><button type="button" className="confirm-reset" onClick={resetProgress}>確定重設</button></div>
    </dialog>
  </main>;
}
