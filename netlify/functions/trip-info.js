export default async () => {
  const headers = { "Cache-Control": "no-store", "Netlify-CDN-Cache-Control": "no-store" };
  try {
    const databaseId = Netlify.env.get("NOTION_DATABASE_ID");
    const token = Netlify.env.get("NOTION_TOKEN");
    if (!databaseId || !token) throw new Error("Notion 環境變數尚未設定");

    const options = {
      headers: { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28" },
      signal: AbortSignal.timeout(10000)
    };
    const databaseResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, options);
    if (!databaseResponse.ok) throw new Error("無法讀取行程資料庫");
    const database = await databaseResponse.json();
    const pageId = database.parent?.page_id;
    if (!pageId) return Response.json({ title: "" }, { headers });

    const pageResponse = await fetch(`https://api.notion.com/v1/pages/${pageId}`, options);
    if (!pageResponse.ok) throw new Error("無法讀取旅程頁面");
    const page = await pageResponse.json();
    const property = Object.values(page.properties ?? {}).find(value => value.type === "title");
    const title = (property?.title ?? []).map(text => text.plain_text ?? "").join("").trim();
    return Response.json({ title }, { headers });
  } catch {
    return Response.json({ error: "旅程標題載入失敗" }, { status: 502, headers });
  }
};
