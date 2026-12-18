import { useEffect, useState } from "react";
import { loadChildren } from "./noteChildren.js";
import "./NotionContent.css";

const palette = {
  gray: "#68645e", brown: "#844d37", orange: "#ae510e", yellow: "#906900",
  green: "#29734e", blue: "#225f9c", purple: "#77439b", pink: "#a73576", red: "#ad3535"
};

function colorStyle(color = "") {
  const value = palette[color.replace("_background", "")];
  if (!value) return undefined;
  return color.endsWith("_background") ? { backgroundColor: value + "22" } : { color: value };
}

function Link({ href, children }) {
  return /^https?:\/\//i.test(href) || /^(mailto|tel):/i.test(href)
    ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
    : children;
}

function RichText({ parts, fallback }) {
  if (!parts?.length) return fallback;
  return parts.map((part, index) => {
    let text = part.text;
    if (part.code) text = <code>{text}</code>;
    if (part.bold) text = <strong>{text}</strong>;
    if (part.italic) text = <em>{text}</em>;
    if (part.underline) text = <u>{text}</u>;
    if (part.strikethrough) text = <s>{text}</s>;
    return <span key={index} style={colorStyle(part.color)}><Link href={part.href}>{text}</Link></span>;
  });
}

function Table({ block, rows }) {
  return (
    <div className="note-table" role="region" aria-label="筆記表格" tabIndex={0}>
      <table><tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.cells?.map((parts, j) => {
              const scope = !i && block.columnHeader ? "col" : !j && block.rowHeader ? "row" : undefined;
              const Cell = scope ? "th" : "td";
              return <Cell key={j} scope={scope}><RichText parts={parts} /></Cell>;
            })}
          </tr>
        ))}
      </tbody></table>
    </div>
  );
}

function Children({ block, context }) {
  const [blocks, setBlocks] = useState(block.children);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { pageId, offline } = context;

  useEffect(() => {
    if (offline || !block.handle || block.children) return;
    const controller = new AbortController();
    loadChildren(block, pageId, { signal: controller.signal }).then(
      result => { if (!controller.signal.aborted) setBlocks(result); },
      reason => { if (!controller.signal.aborted) setError(reason.message); }
    );
    return () => controller.abort();
  }, [pageId, offline, block, attempt]);

  if (block.truncated) return <p className="note">層級過深，請至 Notion 查看</p>;
  if (error) return <p role="alert">{error} <button type="button" onClick={() => {
    setError("");
    setAttempt(attempt + 1);
  }}>重試</button></p>;
  if (!blocks) return <p role="status">{offline ? "離線版本缺少這段內容" : "內容載入中…"}</p>;
  if (block.type === "table") return <Table block={block} rows={blocks} />;
  return <div className="note-children"><Blocks blocks={blocks} context={context} /></div>;
}

function Toggle({ title, children }) {
  const [opened, setOpened] = useState(false);
  return (
    <details onToggle={event => {
      if (event.target === event.currentTarget && event.currentTarget.open) setOpened(true);
    }}>
      <summary>{title}</summary>
      {opened && children}
    </details>
  );
}

function Block({ block, context }) {
  const { type, text, rich, url, caption } = block;
  const title = <RichText parts={rich} fallback={text} />;
  const nested = (block.handle || block.children || block.truncated)
    ? <Children block={block} context={context} /> : null;
  if (type === "toggle" || block.toggle) {
    return <Toggle title={text ? title : "展開內容"}>{nested}</Toggle>;
  }
  switch (type) {
    case "table": return nested;
    case "heading_1": return <><h3>{title}</h3>{nested}</>;
    case "heading_2": return <><h4>{title}</h4>{nested}</>;
    case "heading_3": return <><h5>{title}</h5>{nested}</>;
    case "paragraph": return <>{text && <p className="paragraph">{title}</p>}{nested}</>;
    case "divider": return <hr />;
    case "quote": return <blockquote>{title}{nested}</blockquote>;
    case "callout": return <aside className="note-callout"><span>{block.icon || "💡"}</span><div>{title}{nested}</div></aside>;
    case "to_do": return <><input type="checkbox" disabled checked={!!block.checked} /> {title}{nested}</>;
    case "bulleted_list_item":
    case "numbered_list_item": return <>{title}{nested}</>;
    case "bookmark": return <Link href={url}>{text || url} ↗</Link>;
    case "image": return (
      <>
        <figure className="image-block">
          <button type="button" className="image-button" aria-label={caption || "放大筆記圖片"} onClick={() => context.onPreview(block)}>
            <img loading="lazy" src={url} alt={caption || ""} className="content-image" />
          </button>
          {caption && <figcaption><RichText parts={rich} fallback={caption} /></figcaption>}
        </figure>
        {nested}
      </>
    );
    default: return <small>此區塊請至 Notion 查看</small>;
  }
}

function Blocks({ blocks, context }) {
  const groups = [];
  for (const block of blocks) {
    const list = block.type === "numbered_list_item" ? "ol" : block.type === "bulleted_list_item" ? "ul" : null;
    if (!list || groups.at(-1)?.list !== list) groups.push({ list, items: [] });
    groups.at(-1).items.push(block);
  }
  return groups.map(({ list, items }, index) => {
    const Container = list || "div";
    return (
      <Container key={index}>
        {items.map((block, i) => {
          const Tag = list ? "li" : "div";
          return <Tag key={block.handle || i} className={"block-" + block.type} style={colorStyle(block.color)}>
            <Block block={block} context={context} />
          </Tag>;
        })}
      </Container>
    );
  });
}

export default function NotionContent({ blocks, ...context }) {
  return <div className="notion-content"><Blocks blocks={blocks} context={context} /></div>;
}
