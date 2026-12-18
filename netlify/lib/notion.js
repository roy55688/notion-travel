export async function fetchNotion(url, options) {
  const response = await fetch(url, options);
  if (![429, 529].includes(response.status)) return response;
  const wait = Number(response.headers.get("Retry-After") || 1);
  if (!Number.isFinite(wait) || wait > 5) return response;
  await new Promise(resolve => setTimeout(resolve, Math.max(1, wait) * 1000));
  return fetch(url, options);
}

export async function fetchNotionResults(url, options) {
  const results = [];
  let cursor;
  do {
    const target = new URL(url);
    const request = { ...options };
    if (request.method === "POST") {
      request.body = JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) });
    } else {
      target.searchParams.set("page_size", "100");
      if (cursor) target.searchParams.set("start_cursor", cursor);
    }
    const response = await fetchNotion(target.href, request);
    if (!response.ok) throw new Error(`Notion API 回傳 ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.results)) throw new Error("Notion API 清單格式不正確");
    results.push(...data.results);
    const nextCursor = data.has_more ? data.next_cursor : null;
    if (data.has_more && (!nextCursor || nextCursor === cursor)) throw new Error("Notion API 分頁格式不正確");
    cursor = nextCursor;
  } while (cursor);
  return results;
}
