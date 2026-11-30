import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import ShoppingPage from "./ShoppingPage.jsx";
import TripPage from "./TripPage.jsx";
import { getView } from "./viewRoute.js";
import { clearSnapshot, readSnapshot, readUsageMode, saveSnapshot, writeUsageMode } from "./offline.js";

function App() {
  const [view, setView] = useState(() => getView(window.location.pathname));
  const [saved, setSaved] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState("online");
  const modeRef = useRef("online");

  const returnOnline = useCallback(() => {
    setSnapshot(null);
    setFailed(false);
    setMessage("已要求重新讀取線上資料。");
    setRevision(value => value + 1);
  }, []);

  const handleLoadFailure = useCallback(async error => {
    if (modeRef.current === "offline") return;
    setFailed(true);
    try {
      const stored = await readSnapshot();
      if (modeRef.current === "offline") return;
      setSaved(stored);
      if (stored && (!navigator.onLine || error instanceof TypeError || error?.name === "TimeoutError")) {
        setSnapshot(stored);
        setMessage("無法連線，已切換為保存的離線版本。");
      }
      if (!stored) setMessage("無法取得線上資料；此裝置尚未保存離線版本，請連網後再試。");
    } catch {
      setMessage("無法讀取離線資料，請檢查瀏覽器儲存空間或連網後重試。");
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([readSnapshot(), readUsageMode()]).then(async ([stored, preference]) => {
      if (preference === "offline" && !stored) await writeUsageMode("online");
      if (!active) return;
      setSaved(stored);
      const nextMode = stored ? preference : "online";
      modeRef.current = nextMode;
      setMode(nextMode);
      if (nextMode === "offline") setSnapshot(stored);
    }).catch(() => {
      if (active) setMessage("此瀏覽器無法讀取離線儲存空間。");
    }).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const handleOnline = () => { if (modeRef.current === "online") returnOnline(); };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleLoadFailure);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleLoadFailure);
    };
  }, [ready, returnOnline, handleLoadFailure]);

  async function changeMode(nextMode) {
    setBusy(true);
    try {
      const stored = nextMode === "offline" ? await readSnapshot() : null;
      if (nextMode === "offline" && !stored) {
        setSaved(null);
        setMessage("此裝置尚未保存離線版本，請先儲存供離線使用。");
        return;
      }
      await writeUsageMode(nextMode);
      modeRef.current = nextMode;
      setMode(nextMode);
      if (nextMode === "offline") {
        setSaved(stored);
        setSnapshot(stored);
        setFailed(false);
        setMessage("");
      } else returnOnline();
    } catch {
      setMessage("無法切換使用模式，請檢查瀏覽器儲存空間後再試。");
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    setBusy(true);
    setMessage("正在準備離線版本…");
    try {
      const stored = await saveSnapshot(setMessage);
      setSaved(stored);
      if (snapshot) setSnapshot(stored);
      setMessage("離線版本已保存，可開啟飛航模式測試。");
    } catch (error) {
      console.error(error);
      setMessage(`保存失敗：${error.message}。原有離線版本不受影響。`);
    } finally {
      setBusy(false);
    }
  }

  async function removeDownload() {
    setBusy(true);
    try {
      await clearSnapshot();
      modeRef.current = "online";
      setMode("online");
      setSaved(null);
      setSnapshot(null);
      setFailed(false);
      setRevision(value => value + 1);
      setMessage("已清除此裝置的離線版本。");
    } catch {
      setMessage("清除未完成，請稍後再試。");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    document.body.dataset.view = view;
    return () => delete document.body.dataset.view;
  }, [view]);

  useEffect(() => {
    function handlePopState() {
      setView(getView(window.location.pathname));
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function navigate(nextView) {
    const path = nextView === "shopping" ? "/shopping" : "/";
    window.history.pushState({}, "", path);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const pageKey = `${view}-${revision}-${snapshot?.savedAt || "online"}`;

  return (
    <>
      <header className="site-header">
        <div className="site-brand"><span className="site-brand-mark" aria-hidden="true">旅</span><span>旅途之間<small>Notion Travel</small></span></div>
        <nav className="site-nav" aria-label="主要功能">
          <button type="button" aria-current={view === "trips" ? "page" : undefined} onClick={() => view !== "trips" && navigate("trips")}>行程清單</button>
          <button type="button" aria-current={view === "shopping" ? "page" : undefined} onClick={() => view !== "shopping" && navigate("shopping")}>購物清單</button>
        </nav>
      </header>
      <section className="usage-toolbar" aria-label="使用模式">
        <div className="usage-options" role="group" aria-label="選擇使用模式">
          <button type="button" aria-pressed={mode === "online"} disabled={!ready || busy} onClick={() => mode === "online" ? returnOnline() : changeMode("online")}>連線使用</button>
          <button type="button" aria-pressed={mode === "offline"} disabled={!ready || busy || !saved} onClick={() => changeMode("offline")}>離線使用</button>
        </div>
        <small>{!ready ? "正在讀取使用設定…" : !saved ? "使用離線模式前，請先至頁面底部儲存離線版本。" : mode === "offline" ? "已記住離線模式，連線恢復時仍使用保存版本。" : "已記住連線模式，優先讀取線上資料。"}</small>
      </section>
      {(snapshot || failed) && <aside className="offline-notice" aria-label="資料連線狀態" aria-live="polite">
        <span>{snapshot ? <><strong>目前使用離線版本</strong> · {new Date(snapshot.savedAt).toLocaleString("zh-TW")}</> : saved ? "線上資料讀取失敗" : "線上資料讀取失敗，且此裝置尚未保存離線版本"}</span>
        {failed && saved && !snapshot && <button type="button" disabled={busy} onClick={() => { setSnapshot(saved); setMessage(""); }}>查看已保存版本</button>}
        <button type="button" disabled={busy} onClick={() => mode === "offline" ? changeMode("online") : returnOnline()}>{mode === "offline" ? "切回連線使用" : "重試線上資料"}</button>
      </aside>}
      {!ready ? <main className="page"><div className="loading-card">正在讀取使用設定…</div></main> : view === "shopping" ? (
        <ShoppingPage key={pageKey} snapshot={snapshot} onLoadFailure={handleLoadFailure} />
      ) : (
        <TripPage key={pageKey} snapshot={snapshot} onLoadFailure={handleLoadFailure} />
      )}
      <details className="offline-panel">
        <summary>離線使用{saved && <small>已保存</small>}</summary>
        <div className="offline-content">
          <p>出發前可保存到此裝置；訊號不穩或斷網時，可在頁面上方切換為離線使用。</p>
          <p>{saved
            ? `離線版本保存時間：${new Date(saved.savedAt).toLocaleString("zh-TW")}`
            : "出發前先保存，斷網後仍可查看行程、筆記圖片與購物清單。"}</p>
          {snapshot && <p>離線內容不會自動更新；外部地圖與導航仍需網路。</p>}
          {failed && !snapshot && saved && <p>線上資料讀取失敗，可重試或查看已保存版本。</p>}
          <p role="status" aria-live="polite">{message}</p>
          <div className="offline-actions">
            <button type="button" onClick={download} disabled={busy}>{busy ? "處理中…" : saved ? "更新離線版本" : "儲存供離線使用"}</button>
            {saved && <button type="button" disabled={busy} onClick={removeDownload}>清除離線資料</button>}
          </div>
        </div>
      </details>
    </>
  );
}

export default App;
