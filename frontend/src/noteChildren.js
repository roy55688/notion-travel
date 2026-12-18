// The parent page cache owns these objects, so a new page version also invalidates its children.
const requests = new WeakMap();
let queue = Promise.resolve();
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export function loadChildren(block, pageId, { download, signal } = {}) {
  if (block.children) return Promise.resolve(block.children);
  if (!block.handle) return Promise.resolve([]);
  if (requests.has(block)) return requests.get(block);

  const params = new URLSearchParams({ id: pageId, child: block.handle });
  if (download) params.set("download", download);
  let started = false;
  const result = queue.then(async () => {
    signal?.throwIfAborted();
    started = true;
    const response = await fetch(`/.netlify/functions/page?${params}`, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000) });
    if (response.status === 403) throw new Error("筆記連結已失效，請重新整理網頁");
    if (!response.ok) throw new Error("子內容載入失敗");
    const data = await response.json();
    if (!Array.isArray(data.content)) throw new Error("子內容格式錯誤");
    return data.content;
  });
  const spaceRequests = () => started ? pause(360) : undefined;
  queue = result.then(spaceRequests, spaceRequests);
  requests.set(block, result);
  function discard() {
    if (requests.get(block) === result) requests.delete(block);
  }
  signal?.addEventListener("abort", discard, { once: true });
  result.then(() => signal?.removeEventListener("abort", discard), discard);
  return result;
}

export async function expandNote(content, pageId, download, saveImage) {
  let count = 0;
  async function visit(blocks) {
    for (const block of blocks) {
      if (++count > 5000 || block.truncated) throw new Error("筆記過長或層級過深，無法完整保存");
      if (block.handle) {
        block.children = await loadChildren(block, pageId, { download });
        delete block.handle;
      }
      if (block.children) await visit(block.children);
      if (block.type === "image" && block.url) await saveImage(block);
    }
  }
  await visit(content);
}
