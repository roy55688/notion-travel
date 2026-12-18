import { fetchNotion, fetchNotionResults } from "../lib/notion.js";
import { convertBlocks, readHandle } from "../lib/notionBlocks.js";

function normalizeNotionId(value = "") {
  return value.replaceAll("-", "").toLowerCase();
}

function errorResponse(statusCode, error) {
  return {
    statusCode,
    headers: { "Cache-Control": "no-store" },
    body: JSON.stringify({ error })
  };
}

export async function handler(event) {
  const pageId = normalizeNotionId(event.queryStringParameters?.id);
  const databaseId = normalizeNotionId(process.env.NOTION_DATABASE_ID);
  const token = process.env.NOTION_TOKEN;

  if (!/^[0-9a-f]{32}$/.test(pageId)) {
    return errorResponse(400, "無效的行程 ID");
  }

  if (!databaseId || !token) {
    return errorResponse(500, "行程內容尚未設定");
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    "Notion-Version": "2022-06-28"
  };

  const context = [databaseId, pageId, token];
  const handle = event.queryStringParameters?.child;
  const child = handle && readHandle(handle, context);
  if (handle && !child) return errorResponse(403, "筆記連結已失效，請重新載入行程");

  if (!child) {
    const pageResponse = await fetchNotion(`https://api.notion.com/v1/pages/${pageId}`, {
      headers
    });

    if (!pageResponse.ok) {
      return errorResponse(404, "找不到行程內容");
    }

    const page = await pageResponse.json();

    if (normalizeNotionId(page?.parent?.database_id) !== databaseId) {
      return errorResponse(404, "找不到行程內容");
    }
  }

  let blocks;
  try {
    blocks = await fetchNotionResults(`https://api.notion.com/v1/blocks/${child?.id || pageId}/children`, {
      method: "GET", headers
    });
  } catch {
    return errorResponse(502, "行程內容載入失敗");
  }
  const content = convertBlocks(blocks, context, child?.depth || 0);

  return {
    statusCode: 200,
    headers: {
      "Netlify-CDN-Cache-Control": child || event.queryStringParameters?.download
        ? "no-store"
        : "public, durable, max-age=300, stale-while-revalidate=60",
      "Netlify-Vary": "query=id|edited|download|child",
      "Cache-Control": "public, max-age=0, must-revalidate"
    },
    body: JSON.stringify({
      pageId,
      content
    })
  };
}
