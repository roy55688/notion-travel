import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cachePage, getCachedPage } from "./pageCache.js";
import { getCachedList, loadList } from "./listCache.js";
import PullToRefresh from "./PullToRefresh.jsx";
import TravelIllustration from "./TravelIllustration.jsx";
import {
  EMPTY_DATE_LABEL,
  formatTripDate,
  getInitialTripDate,
  getPendingReservations,
  getTicketStatusTone,
  getTripDateKey,
  getTripDateSummary
} from "./tripDisplay.js";

function groupByDate(items) {
  return items.reduce((groups, item) => {
    const date = getTripDateKey(item?.date);
    if (!groups[date]) groups[date] = [];
    groups[date].push(item);
    return groups;
  }, {});
}

function getListDates(items) {
  return [...new Set(items.map(item => getTripDateKey(item?.date)))].sort();
}

function centerSelectedDate(tabs) {
  const selected = tabs?.querySelector(".active");
  if (!selected) return;
  const container = tabs.getBoundingClientRect();
  const button = selected.getBoundingClientRect();
  tabs.scrollTo({
    left: tabs.scrollLeft + button.left - container.left - (tabs.clientWidth - button.width) / 2,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
  });
}

function TicketReservation({ status, reservationTime }) {
  return (
    <>
      {status && (
        <span className={`ticket-status ticket-status--${getTicketStatusTone(status)}`}>
          {status}
        </span>
      )}

      {reservationTime && (
        <span className="reservation-time">
          預約 {reservationTime}
        </span>
      )}
    </>
  );
}

function TripPage({ snapshot = null, onLoadFailure }) {
  const initialItems = snapshot?.trips ?? getCachedList("notion") ?? [];
  const [items, setItems] = useState(initialItems);
  const [selectedDate, setSelectedDate] = useState(() => getInitialTripDate(getListDates(initialItems), window.location.pathname));
  const [selectedItem, setSelectedItem] = useState(null);
  const [pageContent, setPageContent] = useState([]);
  const [previewImage, setPreviewImage] = useState(null);
  const [loading, setLoading] = useState(() => !snapshot && getCachedList("notion") === undefined);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [isMobile, setIsMobile] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  const [reservationsOpen, setReservationsOpen] = useState(false);
  const [jumpTarget, setJumpTarget] = useState(null);
  const [previousDate, setPreviousDate] = useState("");
  const detailRequest = useRef(0);
  const dateTabs = useRef(null);
  const reservationDialog = useRef(null);
  const refreshRequest = useRef(0);
  const refreshPending = useRef(false);

  useEffect(() => () => { detailRequest.current++; }, []);

  useEffect(() => {
    const tabs = dateTabs.current;
    if (!tabs) return undefined;
    const centerSelected = () => centerSelectedDate(tabs);
    centerSelected();
    const observer = new ResizeObserver(centerSelected);
    observer.observe(tabs);
    return () => observer.disconnect();
  }, [selectedDate, loading]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const updateLayout = event => setIsMobile(event.matches);
    media.addEventListener("change", updateLayout);
    return () => media.removeEventListener("change", updateLayout);
  }, []);

  useEffect(() => {
    if (!previewImage && !reservationsOpen) return undefined;

    const previousOverflow = document.body.style.overflow;

    function handleKeyDown(event) {
      if (event.key === "Escape") setPreviewImage(null);
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [previewImage, reservationsOpen]);

  useEffect(() => {
    if (!jumpTarget) return undefined;
    const card = document.getElementById(`trip-card-${jumpTarget.id}`);
    if (!card) return undefined;
    card.querySelector(".card-toggle").focus({ preventScroll: true });
    card.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start"
    });
    const timer = setTimeout(() => setJumpTarget(null), 1800);
    return () => clearTimeout(timer);
  }, [jumpTarget]);

  useEffect(() => {
    let active = true;
    async function loadTrips() {
      try {
        const data = snapshot ? snapshot.trips : await loadList("notion");
        if (!Array.isArray(data)) throw new Error("行程 API 格式不正確");
        if (!active) return;
        setItems(data);

        const dates = getListDates(data);
        const initialDate = getInitialTripDate(dates, window.location.pathname);
        setSelectedDate(initialDate);
        setPreviousDate(initialDate === EMPTY_DATE_LABEL ? "" : initialDate);
      } catch (error) {
        if (!active) return;
        console.error(error);
        if (getCachedList("notion") !== undefined) {
          setRefreshError("更新失敗，目前顯示上次資料，請稍後再試。");
          return;
        }
        setItems([]);
        setLoadError("行程載入失敗，請稍後再試");
        onLoadFailure?.(error);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTrips();
    return () => { active = false; refreshRequest.current = -1; };
  }, [snapshot, onLoadFailure]);

  const refreshTrips = useCallback(async () => {
    if (snapshot || refreshPending.current) return;
    refreshPending.current = true;
    const request = ++refreshRequest.current;
    setRefreshing(true);
    setRefreshError("");
    try {
      const data = await loadList("notion", { refresh: true });
      if (request !== refreshRequest.current) return;
      setItems(data);
      setLoadError("");
      const dates = getListDates(data);
      const initialDate = getInitialTripDate(dates, window.location.pathname);
      setSelectedDate(current => dates.includes(current) ? current : initialDate);
      setPreviousDate(current => dates.includes(current) ? current : initialDate === EMPTY_DATE_LABEL ? "" : initialDate);
      detailRequest.current++;
      setSelectedItem(null);
      setPageContent([]);
      setDetailLoading(false);
      setJumpTarget(null);
    } catch (error) {
      console.error(error);
      if (request !== refreshRequest.current) return;
      setRefreshError("更新失敗，目前顯示上次資料，請稍後再試。");
      if (getCachedList("notion") === undefined) onLoadFailure?.(error);
    } finally {
      refreshPending.current = false;
      if (request === refreshRequest.current) { setRefreshing(false); setLoading(false); }
    }
  }, [snapshot, onLoadFailure]);

  async function openItem(item) {
    const request = ++detailRequest.current;
    if (isMobile && selectedItem?.id === item.id) {
      setSelectedItem(null);
      setPageContent([]);
      setDetailLoading(false);
      return;
    }

    setSelectedItem(item);

    if (!item?.id) {
      setPageContent([]);
      setDetailLoading(false);
      return;
    }

    if (snapshot) {
      setPageContent(snapshot.notes[item.id] || []);
      setDetailLoading(false);
      return;
    }

    const cachedContent = getCachedPage(item.id, item.lastEditedTime);
    if (cachedContent) {
      setPageContent(cachedContent);
      setDetailLoading(false);
      return;
    }

    setDetailLoading(true);
    setPageContent([]);

    try {
      const params = new URLSearchParams({
        id: item.id,
        edited: item.lastEditedTime || ""
      });
      const res = await fetch(`/.netlify/functions/page?${params}`, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`筆記 API 回傳 ${res.status}`);

      const data = await res.json();
      const content = Array.isArray(data)
        ? data
        : Array.isArray(data?.content)
          ? data.content
          : [];

      cachePage(item.id, content, item.lastEditedTime);
      if (request === detailRequest.current) setPageContent(content);
    } catch (error) {
      console.error(error);
      if (request === detailRequest.current) {
        setPageContent([{ type: "paragraph", text: "內容載入失敗" }]);
        onLoadFailure?.(error);
      }
    } finally {
      if (request === detailRequest.current) setDetailLoading(false);
    }
  }

  function selectDate(date) {
    if (date === selectedDate) centerSelectedDate(dateTabs.current);
    if (date !== EMPTY_DATE_LABEL) setPreviousDate(date);
    detailRequest.current++;
    setSelectedDate(date);
    setSelectedItem(null);
    setPageContent([]);
    setDetailLoading(false);
    setJumpTarget(null);
  }

  function jumpToTrip(item) {
    reservationDialog.current.close();
    selectDate(getTripDateKey(item.date));
    setJumpTarget({ id: item.id });
  }

  const grouped = groupByDate(items);
  const dates = Object.keys(grouped).filter(date => date !== EMPTY_DATE_LABEL).sort();
  const undatedItems = grouped[EMPTY_DATE_LABEL] || [];
  const pendingReservations = getPendingReservations(items);
  const dayItems = [...(grouped[selectedDate] || [])]
    .sort((a, b) => (a?.order ?? 9999) - (b?.order ?? 9999));
  const dateSummary = getTripDateSummary(dates);

  const detailContent = selectedItem && (
    <>
      {!isMobile && (
        <div className="detail-header">
          <p className="detail-date">{getTripDateKey(selectedItem.date) === EMPTY_DATE_LABEL ? "未排日期" : formatTripDate(selectedItem.date)}</p>
          <h2>{selectedItem.name || "未命名行程"}</h2>
          <div className="detail-meta">
            {selectedItem.tag && <span className="tag">{selectedItem.tag}</span>}
            <TicketReservation
              status={selectedItem.ticketStatus}
              reservationTime={selectedItem.reservationTime}
            />
          </div>
        </div>
      )}

      {detailLoading && <p className="note" role="status">筆記載入中...</p>}

      {!detailLoading && pageContent.length === 0 && (
        <p className="note">這個項目目前沒有筆記內容</p>
      )}

      {!detailLoading && pageContent.map((block, index) => {
        if (block.type === "paragraph") {
          return block.text ? <p key={index} className="paragraph">{block.text}</p> : null;
        }

        if (block.type === "image" && block.url) {
          return (
            <figure key={index} className="image-block">
              <button
                type="button"
                className="image-button"
                aria-label={block.caption || "放大筆記圖片"}
                onClick={() => setPreviewImage(block)}
              >
                <img src={block.url} alt={block.caption || ""} className="content-image" />
              </button>
              {block.caption && <figcaption>{block.caption}</figcaption>}
            </figure>
          );
        }

        return null;
      })}
    </>
  );

  if (loading) {
    return (
      <main className="page page--trips view-enter">
        <div className="loading-card" role="status">行程載入中…</div>
      </main>
    );
  }

  return (
    <main className="page page--trips view-enter">
      <PullToRefresh enabled={!snapshot} disabled={refreshing || Boolean(previewImage) || reservationsOpen} refreshing={refreshing} onRefresh={refreshTrips} />
      {isMobile ? <h1 className="sr-only">旅行行程</h1> : <header className="hero">
        <div>
          <p className="eyebrow">旅途之間・旅行日常</p>
          <h1>把日子，<br />留給旅行。</h1>
          <p className="subtitle">行程、筆記與喜歡的風景，都在這裡。</p>
        </div>
        <TravelIllustration />
      </header>}
      {!isMobile && <div className="trip-refresh-toolbar">
        <button type="button" className="refresh-button" onClick={refreshTrips} disabled={refreshing || Boolean(snapshot)}>
          <span className={refreshing ? "refresh-icon refresh-icon--spinning" : "refresh-icon"} aria-hidden="true">↻</span>
          {refreshing ? "更新中" : "更新資料"}
        </button>
      </div>}
      {refreshError && <p className="refresh-error" role="alert">{refreshError}</p>}
      {!loadError && <section className="trip-overview" aria-label="旅程概覽">
        <div className="trip-summary" aria-label="旅行日期摘要">
          <span><strong>{dateSummary.dayCount}</strong> 個行程日</span>
          <span className="overview-range">{dateSummary.rangeLabel}</span>
          <span>{items.length} 項行程</span>
        </div>
        {(pendingReservations.length > 0 || undatedItems.length > 0) && <div className="overview-actions" aria-label="行程快速入口">
          {pendingReservations.length > 0 && <button type="button" onClick={() => { reservationDialog.current.showModal(); setReservationsOpen(true); }}>待確認預約 <strong>{pendingReservations.length}</strong></button>}
          {undatedItems.length > 0 && <button type="button" aria-pressed={selectedDate === EMPTY_DATE_LABEL} onClick={() => selectDate(EMPTY_DATE_LABEL)}>未排日期 <strong>{undatedItems.length}</strong></button>}
        </div>}
      </section>}

      {dates.length > 0 && <nav className="date-tabs" ref={dateTabs} aria-label="行程日期">
        {dates.map(date => (
          <button
            key={date}
            className={date === selectedDate ? "active" : ""}
            aria-current={date === selectedDate ? "date" : undefined}
            onClick={() => selectDate(date)}
          >
            <span>{formatTripDate(date)}</span>
            <small>{grouped[date].length} 項</small>
          </button>
        ))}
      </nav>}

      <section className="content" aria-busy={refreshing}>
        <div className="list">
          <div className="trip-list-heading">
            <h2>{selectedDate === EMPTY_DATE_LABEL ? "未排日期" : selectedDate ? formatTripDate(selectedDate) : "行程"}</h2>
            {!loadError && <span>{dayItems.length} 項行程</span>}
            {selectedDate === EMPTY_DATE_LABEL && dates.includes(previousDate) && <button type="button" onClick={() => selectDate(previousDate)}>返回日期行程</button>}
          </div>

          {loadError && <div className="state-card state-card--error">{loadError}</div>}

          {!loadError && dayItems.length === 0 && (
            <div className="state-card">目前沒有可顯示的行程</div>
          )}

          {dayItems.map(item => (
            <article
              key={item.id}
              id={`trip-card-${item.id}`}
              className={`card ${selectedItem?.id === item.id ? "selected" : ""} ${jumpTarget?.id === item.id ? "card--located" : ""}`}
            >
              <div className="card-summary">
                <div className="card-main">
                  <div className="card-title" id={`trip-title-${item.id}`}>{item.name || "未命名行程"}</div>
                  {item.annotation && (
                    <div className="card-annotation">{item.annotation}</div>
                  )}

                  <div className="card-meta">
                    {item.tag && <span className="tag">{item.tag}</span>}
                    <TicketReservation
                      status={item.ticketStatus}
                      reservationTime={item.reservationTime}
                    />
                    {item.mapUrl && (
                      <a href={item.mapUrl} target="_blank" rel="noreferrer">
                        地圖 ↗
                      </a>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  className="card-toggle"
                  aria-labelledby={`trip-title-${item.id}`}
                  aria-expanded={selectedItem?.id === item.id}
                  aria-controls={isMobile ? `trip-note-${item.id}` : "trip-detail"}
                  onClick={() => openItem(item)}
                >
                  <span className="card-arrow" aria-hidden="true">{isMobile ? "⌄" : "›"}</span>
                </button>
              </div>

              {isMobile && (
                <section
                  className="trip-notes"
                  id={`trip-note-${item.id}`}
                  aria-labelledby={`trip-title-${item.id}`}
                  aria-busy={detailLoading && selectedItem?.id === item.id}
                  hidden={selectedItem?.id !== item.id}
                >
                  {selectedItem?.id === item.id && detailContent}
                </section>
              )}
            </article>
          ))}
        </div>

        {!isMobile && <aside className="detail" id="trip-detail" aria-busy={detailLoading}>
          {!selectedItem && (
            <div className="empty-detail">
              <span className="empty-mark" aria-hidden="true">筆記</span>
              <p>
                點選左側的行程項目查看筆記
              </p>
            </div>
          )}

          {detailContent}
        </aside>}
      </section>

      <dialog ref={reservationDialog} className="reservation-sheet" aria-labelledby="reservation-sheet-title" aria-describedby="reservation-sheet-description" onClose={() => setReservationsOpen(false)} onClick={event => { if (event.target === event.currentTarget) reservationDialog.current.close(); }}>
        <div className="reservation-sheet-header">
          <div><small>出發前，確認一下</small><h2 id="reservation-sheet-title">待確認預約 <span>{pendingReservations.length}</span></h2></div>
          <button type="button" className="sheet-close" autoFocus onClick={() => reservationDialog.current.close()}>關閉</button>
        </div>
        <p id="reservation-sheet-description">依日期排列尚未預定的行程，點選即可定位。完成預約後，請在 Notion 更新狀態。</p>
        <ul className="reservation-list">
          {pendingReservations.map(item => <li key={item.id}>
            <button type="button" disabled={!item.id} onClick={() => jumpToTrip(item)}>
              <span className="reservation-row-date">{getTripDateKey(item.date) === EMPTY_DATE_LABEL ? "未排日期" : formatTripDate(item.date)}</span>
              <span className="reservation-row-name">{item.name || "未命名行程"}</span>
              <span className="reservation-row-status">未預定</span>
            </button>
          </li>)}
        </ul>
      </dialog>

      {previewImage && createPortal(
        <div className="image-modal" onClick={() => setPreviewImage(null)}>
          <button
            type="button"
            className="image-modal-close"
            onClick={() => setPreviewImage(null)}
          >
            ×
          </button>

          <img
            src={previewImage.url}
            alt={previewImage.caption || ""}
            className="image-modal-img"
            onClick={event => event.stopPropagation()}
          />

          {previewImage.caption && (
            <div
              className="image-modal-caption"
              onClick={event => event.stopPropagation()}
            >
              {previewImage.caption}
            </div>
          )}
        </div>,
        document.body
      )}
    </main>
  );
}

export default TripPage;
