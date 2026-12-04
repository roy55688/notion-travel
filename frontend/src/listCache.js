const lists = new Map();

export function getCachedList(kind) {
  return lists.get(kind)?.data;
}

export function clearListCache() {
  lists.clear();
}

export function loadList(kind, { refresh = false } = {}) {
  let entry = lists.get(kind);
  if (entry?.pending) return entry.pending;
  if (!refresh && entry?.data !== undefined) return Promise.resolve(entry.data);
  if (!entry) {
    entry = {};
    lists.set(kind, entry);
  }
  entry.pending = (async () => {
    try {
      const response = await fetch(`/.netlify/functions/${kind}?refresh=${Date.now()}`, {
        cache: "no-store", signal: AbortSignal.timeout(30000)
      });
      if (!response.ok) throw new Error(`清單 API 回傳 ${response.status}`);
      const data = kind === "shopping" && response.status === 204 ? null : await response.json();
      if (!Array.isArray(data) && !(kind === "shopping" && data === null && response.status === 204)) {
        throw new Error("清單 API 格式不正確");
      }
      entry.data = data;
      return data;
    } finally {
      entry.pending = null;
    }
  })();
  return entry.pending;
}
