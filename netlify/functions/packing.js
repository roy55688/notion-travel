import { fetchNotionResults } from "../lib/notion.js";

function plainText(value) {
  return Array.isArray(value) ? value.map(part => part?.plain_text || "").join("") : "";
}

export function transformPackingItem(item = {}) {
  const props = item.properties ?? {};
  return {
    id: item.id ?? "",
    name: plainText(props["名稱"]?.title) || "未命名物品",
    category: props["分類"]?.select?.name?.trim() || "其他用品",
    description: plainText(props["備註"]?.rich_text),
    order: Number.isFinite(props["排序"]?.number) ? props["排序"].number : null
  };
}

export default async () => {
  try {
    const databaseId = Netlify.env.get("NOTION_PACKINGLIST_DATABASE_ID");
    if (!databaseId) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    const token = Netlify.env.get("NOTION_TOKEN");
    if (!token) throw new Error("Notion 行李清單環境變數尚未設定");
    const results = await fetchNotionResults(
      `https://api.notion.com/v1/databases/${databaseId}/query`,
      { method: "POST", headers: { Authorization: `Bearer ${token}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" } }
    );
    const items = results.map(transformPackingItem).sort((a, b) =>
      (a.order ?? Infinity) - (b.order ?? Infinity) || a.name.localeCompare(b.name, "zh-Hant"));
    return Response.json(items, { headers: { "Cache-Control": "no-store", "Netlify-CDN-Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Notion 行李清單載入失敗", error);
    return Response.json({ error: "行李清單資料載入失敗" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
};
