import { createHmac, timingSafeEqual } from "node:crypto";

const supported = new Set([
  "paragraph", "heading_1", "heading_2", "heading_3", "quote", "callout",
  "bulleted_list_item", "numbered_list_item", "to_do", "toggle", "divider",
  "table", "table_row", "image", "bookmark"
]);

function sign(payload, databaseId, pageId, token) {
  return createHmac("sha256", token).update(`notes:${databaseId}:${pageId}:${payload}`).digest("base64url");
}

// Only issue child handles for supported blocks reached through the trip page.
export function readHandle(handle, context) {
  const match = /^([a-f0-9]{32})\.(\d{1,2})\.(\d{13})\.([\w-]{43})$/.exec(handle);
  if (!match) return null;
  const [, id, depth, expires, mac] = match;
  const expected = sign(handle.slice(0, -44), ...context);
  if (!timingSafeEqual(Buffer.from(mac), Buffer.from(expected)) || Number(expires) <= Date.now()) return null;
  return { id, depth: Number(depth) };
}

function richText(items = []) {
  return items.map(({ plain_text, href, annotations }) => ({
    text: plain_text || "", href: href || undefined, ...annotations
  }));
}

export function convertBlocks(blocks, context, depth) {
  const expires = Date.now() + 60 * 60 * 1000;
  return blocks.flatMap(block => {
    const { type } = block;
    if (!supported.has(type)) return [{ type: "unsupported" }];
    const data = block[type] || {};
    const rich = richText(data.rich_text || data.caption);
    const text = rich.map(part => part.text).join("");
    const item = { type, rich, text, color: data.color };
    if (type === "paragraph" && !text && !block.has_children) return [];
    if (type === "image") {
      item.url = data.external?.url || data.file?.url;
      item.caption = text;
      if (!item.url) return [{ type: "unsupported" }];
    }
    if (type === "bookmark") item.url = data.url;
    if (type === "callout") item.icon = data.icon?.emoji;
    if (type === "to_do") item.checked = data.checked;
    if (type.startsWith("heading_")) item.toggle = data.is_toggleable;
    if (type === "table") {
      item.columnHeader = data.has_column_header;
      item.rowHeader = data.has_row_header;
    }
    if (type === "table_row") item.cells = data.cells.map(richText);
    if (block.has_children) {
      if (depth >= 12) item.truncated = true;
      else {
        const payload = `${block.id.replaceAll("-", "")}.${depth + 1}.${expires}`;
        item.handle = `${payload}.${sign(payload, ...context)}`;
      }
    }
    return [item];
  });
}
