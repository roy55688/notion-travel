import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SHOPPING_PROGRESS_PREFIX, readPurchasedIds, savePurchased, resetPurchased } from "./shoppingProgress.js";
import { SHOPPING_OWNER_KEY, readOwnerPreference, getShoppingOwners, getActiveOwner } from "./shoppingOwner.js";
import { getCachedList, loadList } from "./listCache.js";
import PullToRefresh from "./PullToRefresh.jsx";

const ALL_STORE_TYPES = "全部商店類型";
const PURCHASE_FILTERS = { pending: "未購買", purchased: "已購買", all: "全部" };

function readProgress() {
  try { return { ids: readPurchasedIds(), error: "" }; }
  catch { return { ids: null, error: "無法讀取購買進度，目前僅供查看商品。請確認瀏覽器允許儲存網站資料後重試。" }; }
}

function ShoppingPage({ snapshot = null, onLoadFailure }) {
  const [items, setItems] = useState(() => snapshot ? snapshot.shopping ?? [] : getCachedList("shopping") ?? []);
  const [selectedStoreType, setSelectedStoreType] = useState(ALL_STORE_TYPES);
  const [selectedOwner, setSelectedOwner] = useState(readOwnerPreference);
  const [ownerError, setOwnerError] = useState("");
  const [expandedItemId, setExpandedItemId] = useState("");
  const [loading, setLoading] = useState(() => !snapshot && getCachedList("shopping") === undefined);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [configured, setConfigured] = useState(() => (snapshot ? snapshot.shopping : getCachedList("shopping")) !== null);
  const [progress, setProgress] = useState(readProgress);
  const [purchaseFilter, setPurchaseFilter] = useState("pending");
  const [progressMessage, setProgressMessage] = useState("");
  const [progressError, setProgressError] = useState("");
  const resetDialog = useRef(null);
  const refreshRequest = useRef(0);
  const refreshPending = useRef(false);

  useEffect(() => {
    const sync = () => setProgress(readProgress());
    const onStorage = event => {
      if (event.key === null || event.key.startsWith(SHOPPING_PROGRESS_PREFIX)) sync();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", sync);
    };
  }, []);

  useEffect(() => {
    let active = true;

    (snapshot ? Promise.resolve(snapshot.shopping) : loadList("shopping"))
      .then(data => {
        if (!active) return;
        setConfigured(data !== null);
        setItems(data ?? []);
      })
      .catch(error => {
        if (!active) return;
        console.error(error);
        if (getCachedList("shopping") !== undefined) {
          setRefreshError("更新失敗，目前顯示上次資料，請稍後再試。");
          return;
        }
        setLoadError("購物清單載入失敗，請稍後再試");
        onLoadFailure?.(error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      refreshRequest.current = -1;
    };
  }, [snapshot, onLoadFailure]);

  const refreshShoppingItems = useCallback(async () => {
    if (snapshot || refreshPending.current) return;
    refreshPending.current = true;
    const request = ++refreshRequest.current;
    setRefreshing(true);
    setRefreshError("");

    try {
      const data = await loadList("shopping", { refresh: true });
      if (request !== refreshRequest.current) return;
      setLoadError("");
      setConfigured(data !== null);
      setItems(data ?? []);
      setExpandedItemId("");
      setSelectedStoreType(current => {
        const availableTypes = new Set((data ?? []).map(item => item?.storeType).filter(Boolean));
        return current === ALL_STORE_TYPES || availableTypes.has(current)
          ? current
          : ALL_STORE_TYPES;
      });
    } catch (error) {
      console.error(error);
      if (request !== refreshRequest.current) return;
      setRefreshError("更新失敗，目前顯示上次資料，請稍後再試。");
      if (getCachedList("shopping") === undefined) onLoadFailure?.(error);
    } finally {
      refreshPending.current = false;
      if (request === refreshRequest.current) { setRefreshing(false); setLoading(false); }
    }
  }, [snapshot, onLoadFailure]);

  const storeTypes = useMemo(
    () => [...new Set(items.map(item => item?.storeType).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "zh-Hant")),
    [items]
  );

  const owners = useMemo(() => getShoppingOwners(items), [items]);
  const activeOwner = getActiveOwner(owners, selectedOwner);
  const ownerItems = activeOwner ? items.filter(item => item.owner === activeOwner) : items;
  const storeItems = selectedStoreType === ALL_STORE_TYPES
    ? ownerItems
    : ownerItems.filter(item => item.storeType === selectedStoreType);
  const purchasedCount = storeItems.filter(item => progress.ids?.has(item.id)).length;
  const counts = { pending: storeItems.length - purchasedCount, purchased: purchasedCount, all: storeItems.length };
  const visibleItems = storeItems.filter(item => !progress.ids || purchaseFilter === "all" ||
    (purchaseFilter === "purchased" ? progress.ids.has(item.id) : !progress.ids.has(item.id)));

  function togglePurchased(item, purchased) {
    try {
      savePurchased(item.id, purchased);
      setProgress({ ids: readPurchasedIds(), error: "" });
      setProgressError("");
      setProgressMessage(`已將「${item.name || "未命名商品"}」標記為${purchased ? "已購買" : "未購買"}，進度已保存在此瀏覽器。`);
    } catch {
      setProgress(readProgress());
      setProgressMessage("");
      setProgressError("無法確認購買進度已保存，請檢查瀏覽器儲存設定後重試。");
    }
  }

  function resetProgress() {
    try {
      resetPurchased();
      setProgress({ ids: readPurchasedIds(), error: "" });
      setProgressError("");
      setProgressMessage("已重設此瀏覽器的所有購買進度，商品資料與離線下載均保留。");
      setPurchaseFilter("pending");
    } catch {
      setProgress(readProgress());
      setProgressMessage("");
      setProgressError("購買進度未能完整重設，請檢查瀏覽器儲存設定後重試。");
    }
    resetDialog.current.close();
  }

  return (
    <main className="page page--shopping view-enter">
      <PullToRefresh enabled={!snapshot} disabled={loading || refreshing} refreshing={refreshing} onRefresh={refreshShoppingItems} />
      <header className="hero shopping-hero">
        <div>
          <p className="eyebrow">Shopping List</p>
          <h1>我的購物清單</h1>
          <p className="subtitle">只帶走真正想買的旅行好物</p>
        </div>
      </header>

      {configured && <section className="shopping-toolbar" aria-label="購物清單篩選與更新">
        {owners.length > 1 && <label className="store-filter owner-filter">
          <span>擁有者</span>
          <select aria-label="擁有者" value={activeOwner} onChange={event => {
            const owner = event.target.value;
            setSelectedOwner(owner);
            setExpandedItemId("");
            try {
              localStorage.setItem(SHOPPING_OWNER_KEY, owner);
              setOwnerError("");
            } catch {
              setOwnerError("已切換擁有者，但無法記住選擇。請檢查瀏覽器儲存設定。");
            }
          }}>
            <option value="">全部</option>
            {owners.map(owner => <option key={owner} value={owner}>{owner}</option>)}
          </select>
        </label>}
        <label className="store-filter">
          <span>商店類型</span>
          <select
            aria-label="商店類型"
            value={selectedStoreType}
            onChange={event => {
              setSelectedStoreType(event.target.value);
              setExpandedItemId("");
            }}
          >
            <option value={ALL_STORE_TYPES}>{ALL_STORE_TYPES}</option>
            {storeTypes.map(storeType => (
              <option key={storeType} value={storeType}>{storeType}</option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="refresh-button"
          onClick={refreshShoppingItems}
          disabled={loading || refreshing || Boolean(snapshot)}
        >
          <span className={loading || refreshing ? "refresh-icon refresh-icon--spinning" : "refresh-icon"}>↻</span>
          {loading || refreshing ? "更新中" : "更新資料"}
        </button>
      </section>}

      {owners.length > 1 && ownerError && <p className="shopping-progress-error" role="alert">{ownerError}</p>}

      {configured && <div className="shopping-progress-controls">
        <div className="purchase-filters" role="group" aria-label="購買狀態篩選">
          {Object.entries(PURCHASE_FILTERS).map(([key, label]) => <button key={key} type="button" aria-pressed={purchaseFilter === key} disabled={!progress.ids || loading} onClick={() => { setPurchaseFilter(key); setExpandedItemId(""); }}>{label}<span>{progress.ids ? counts[key] : "—"}</span></button>)}
        </div>
        <p className="purchase-local-hint">勾選自動保存在此瀏覽器，不會修改 Notion。</p>
      </div>}

      {(progress.error || progressError) && <div className="shopping-progress-error" role="alert"><span>{progress.error || progressError}</span><button type="button" onClick={() => { setProgress(readProgress()); setProgressError(""); }}>重新讀取進度</button></div>}
      <p className="purchase-message" role="status" aria-live="polite">{progressMessage}</p>

      <section className="shopping-list" aria-live="polite" aria-busy={loading || refreshing}>
        <div className="shopping-list-heading">
          <h2>{selectedStoreType}</h2>
          {!loading && !loadError && configured && <span>{progress.ids ? `${visibleItems.length} 項${purchaseFilter === "all" ? "商品" : PURCHASE_FILTERS[purchaseFilter]}` : `${storeItems.length} 項商品`}</span>}
        </div>

        {loading && items.length === 0 && (
          <div className="loading-card shopping-loading" role="status">購物清單載入中…</div>
        )}

        {refreshError && <p className="refresh-error" role="alert">{refreshError}</p>}
        {loadError && <div className="state-card state-card--error">{loadError}</div>}

        {!loading && !loadError && !configured && (
          <div className="state-card">
            購買清單尚未啟用，完成 README 的選用設定後即可使用。
          </div>
        )}

        {!loading && !loadError && configured && visibleItems.length === 0 && (
          <div className="state-card">{purchaseFilter === "purchased" ? "這個分類目前沒有已購買商品" : purchaseFilter === "all" ? "這個分類目前沒有商品" : "這個分類目前沒有未購買商品"}</div>
        )}

        {!loadError && visibleItems.map(item => {
          const expanded = expandedItemId === item.id;
          const purchased = progress.ids?.has(item.id) || false;

          return (
            <article
              key={item.id}
              className={`shopping-card ${expanded ? "shopping-card--expanded" : ""} ${purchased ? "shopping-card--purchased" : ""}`}
            >
              <div className="shopping-card-top">
                <label className="purchase-check">
                  <input type="checkbox" aria-label={`已購買：${item.name || "未命名商品"}`} checked={purchased} disabled={!progress.ids || !item.id} onChange={event => togglePurchased(item, event.target.checked)} />
                </label>
                <button type="button" className="shopping-item-toggle" onClick={() => setExpandedItemId(expanded ? "" : item.id)} aria-expanded={expanded} aria-controls={`shopping-description-${item.id}`}>
                <span className="shopping-card-main">
                  <span className="shopping-card-title">{item.name || "未命名商品"}</span>
                  <span className="shopping-card-meta">
                    {owners.length > 1 && item.owner && <span className="shopping-badge">{item.owner}</span>}
                    {item.productType && (
                      <span className="shopping-badge shopping-badge--product">
                        {item.productType}
                      </span>
                    )}
                    {item.store && (
                      <span className="shopping-badge shopping-badge--store">
                        {item.store}
                      </span>
                    )}
                  </span>
                </span>
                <span className="shopping-card-arrow" aria-hidden="true">⌄</span>
                </button>
              </div>

              <span className="shopping-description" id={`shopping-description-${item.id}`} hidden={!expanded}>
                {item.description || "目前沒有商品說明"}
              </span>
            </article>
          );
        })}
      </section>

      {configured && <details className="shopping-settings">
        <summary>清單設定</summary>
        <p>重設會將此瀏覽器整份清單恢復為未購買，不受目前擁有者或商店篩選影響。</p>
        <button type="button" className="reset-purchases" disabled={!progress.ids || progress.ids.size === 0} onClick={() => resetDialog.current.showModal()}>重設購買進度</button>
      </details>}
      <dialog ref={resetDialog} className="purchase-reset-dialog" aria-labelledby="purchase-reset-title">
        <h2 id="purchase-reset-title">重設購買進度？</h2>
        <p>將此瀏覽器的所有商品恢復為未購買，不會修改 Notion、刪除商品或清除離線下載。</p>
        <div className="reset-dialog-actions"><button type="button" autoFocus onClick={() => resetDialog.current.close()}>取消</button><button type="button" className="confirm-reset" onClick={resetProgress}>確定重設</button></div>
      </dialog>
    </main>
  );
}

export default ShoppingPage;
