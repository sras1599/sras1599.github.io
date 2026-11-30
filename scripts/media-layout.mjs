/**
 * Parse Adjustable Media's source comments and normalize the supported media
 * settings. Vault lookup and Markdown rendering belong to the importer.
 */
export const localVideoPattern = /\.(mp4|webm)$/i;
const wikiEmbedPattern = /!\[\[([^\]\n]+)\]\]/g;
const opener = /^<!-- vml(?:[ \t]+(.*?))?[ \t]*-->$/;
const closer = "<!-- /vml -->";
const rowToken = /<iframe\b(?:[^<>"']|"[^"]*"|'[^']*')*>\s*<\/iframe\s*>|\n/gi;
const alignments = { left: 0, center: 0.5, right: 1 };
const scales = [1.25, 1.5, 2];

export function isMediaLayoutComment(node) {
  return node.type === "html" && /^<!-- \/?vml(?:\s|-->)/.test(node.value);
}

export function readMediaLayout(nodes, start, source, parseMarkdown, file) {
  const first = nodes[start];
  const fail = (message, line = first.position.start.line) => {
    throw new Error(`${file}: body line ${line}: ${message}`);
  };
  const match = opener.exec(first.value.trim());
  if (!match) fail("expected an Adjustable Media opening comment");

  let end = start + 1;
  while (end < nodes.length && !isMediaLayoutComment(nodes[end])) end++;
  const last = nodes[end];
  if (last?.value.trim() !== closer) fail("missing Adjustable Media closing comment");

  let meta;
  try {
    meta = match[1] ? JSON.parse(match[1]) : {};
  } catch {
    fail("invalid Adjustable Media JSON");
  }
  if (!isObject(meta) || (meta.rows !== undefined &&
    (!Array.isArray(meta.rows) || !meta.rows.every(isObject)))) {
    fail("expected Adjustable Media metadata with an optional array of row objects");
  }
  const version3 = meta.v === 3 && meta.kind === "media";
  if (meta.v !== undefined && meta.v !== 2 && !version3) {
    fail("unsupported Adjustable Media layout version");
  }
  if (meta.wrap != null || meta.type === "text") {
    fail("Adjustable Media text layouts and wrapping are unsupported");
  }

  let body = source.slice(first.position.end.offset, last.position.start.offset);
  // Block anchors are inserted before their paragraphs during indexing. Move
  // them with the layout and remove their declarations from the raw row input.
  const anchors = nodes.slice(start + 1, end)
    .filter((node) => !node.position && node.type === "html");
  for (const anchor of anchors) {
    const id = / id="\^([\w-]+)"/.exec(anchor.value)?.[1];
    if (id) body = body.replace(new RegExp(`[ \\t]+\\^${id}[ \\t]*(?=\\r?$)`, "m"), "");
  }

  const sourceRows = readRows(body, first.position.end.line, parseMarkdown, fail);
  const settings = meta.rows ?? [];
  let rows = sourceRows;
  if (version3 && settings.some((row) => row.items !== undefined)) {
    const items = sourceRows.flat();
    const counts = settings.map((row) => row.items);
    if (!counts.every((count) => Number.isInteger(count) && count > 0) ||
      counts.reduce((total, count) => total + count, 0) !== items.length) {
      fail("Adjustable Media row item counts must match the media in the block");
    }
    let index = 0;
    rows = counts.map((count) => {
      const row = items.slice(index, index + count);
      index += count;
      return row;
    });
  }
  if (!rows.length || settings.length > rows.length) {
    fail("Adjustable Media row settings do not match the media in the block");
  }

  return {
    end,
    anchors,
    width: fraction(meta.frameWidth, 0.2) ?? fraction(meta.width, 0.2),
    offset: fraction(meta.frameOffset) ?? alignment(meta.align) ?? 0,
    line: first.position.start.line,
    caption: isObject(meta.caption)
      ? caption(meta.caption.text, meta.caption.align, meta.caption.scale)
      : null,
    rows: rows.map((items, index) => normalizeRow(items, settings[index] ?? {}, fail)),
  };
}

function readRows(body, firstLine, parseMarkdown, fail) {
  // A newline ends a row unless it occurs inside a pasted YouTube iframe.
  const rows = [];
  let items = [];
  let line = firstLine;
  let cursor = 0;
  for (const { 0: token, index } of body.matchAll(rowToken)) {
    items.push(...readMediaLine(body.slice(cursor, index), line, parseMarkdown, fail));
    if (token === "\n") {
      if (items.length) rows.push(items);
      items = [];
    } else {
      items.push({ type: "iframe", value: token, line });
    }
    line += token.split("\n").length - 1;
    cursor = index + token.length;
  }
  items.push(...readMediaLine(body.slice(cursor), line, parseMarkdown, fail));
  if (items.length) rows.push(items);
  return rows;
}

function readMediaLine(text, line, parseMarkdown, fail) {
  const source = text.trim().replace(/[ \t]*<!-- vml-image-row -->$/, "");
  if (!source.trim()) return [];
  const tree = parseMarkdown(source);
  const [paragraph] = tree.children;
  if (tree.children.length !== 1 || paragraph.type !== "paragraph") {
    fail("expected only media embeds in Adjustable Media rows", line);
  }

  return paragraph.children.flatMap((node) => {
    if (node.type === "image") return [{ type: "markdown", url: node.url, alt: node.alt, line }];
    if (node.type !== "text") fail("expected only media embeds in Adjustable Media rows", line);

    const raw = source.slice(node.position.start.offset, node.position.end.offset);
    const matches = [...raw.matchAll(wikiEmbedPattern)];
    if (raw.replace(wikiEmbedPattern, "").trim()) {
      fail("expected only media embeds in Adjustable Media rows", line);
    }
    return matches.map((match) => ({ type: "wiki", value: match[1], line }));
  });
}

function normalizeRow(items, row, fail) {
  for (const key of ["widths", "heights", "captions", "captionScales"]) {
    if (row[key] !== undefined && (!Array.isArray(row[key]) || row[key].length !== items.length)) {
      fail(`Adjustable Media ${key} must have one value per item`, items[0].line);
    }
  }

  const height = rowHeight(row.height);
  return {
    height: height ?? 220,
    width: items.length === 1 ? fraction(row.width, 0.1) : null,
    mobileWidth: fraction(row["width-mobile"], 0.1),
    mobileHeight: rowHeight(row["height-mobile"]),
    offset: fraction(row.offset) ?? alignment(row.align) ?? 0.5,
    items: items.map((item, index) => ({
      ...item,
      height: rowHeight(row.heights?.[index]) ?? height,
      weight: positive(row.widths?.[index]),
      caption: caption(row.captions?.[index], row.captionAlign, row.captionScales?.[index]),
    })),
  };
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function positive(value) {
  return Number.isFinite(value) && value > 0 ? value : null;
}

function fraction(value, min = 0) {
  return Number.isFinite(value) && value >= min && value <= 1 ? value : null;
}

function alignment(value) {
  return typeof value === "string" && Object.hasOwn(alignments, value)
    ? alignments[value]
    : null;
}

function rowHeight(value) {
  return Number.isFinite(value) ? Math.min(900, Math.max(80, Math.round(value))) : null;
}

function caption(text, align, scale) {
  return typeof text === "string" && text.trim()
    ? { text: text.trim(), align: align === "left" ? "left" : "center",
      scale: scales.includes(scale) ? scale : 1 }
    : null;
}

export function youtubeVideo(target) {
  const url = URL.canParse(target) ? new URL(target) : null;
  if (!url || !["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;

  const host = url.hostname.replace(/^(?:www|m)\./, "");
  let id;
  if (host === "youtu.be") {
    id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = url.pathname === "/watch" ? url.searchParams.get("v")
      : /^\/(?:embed|shorts|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  }
  if (!/^[A-Za-z0-9_-]{11}$/.test(id ?? "")) return null;
  const start = youtubeStart(url.searchParams.get("start") ?? url.searchParams.get("t"));
  return {
    hosted: true,
    src: `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ""}`,
  };
}

function youtubeStart(value) {
  if (!value) return 0;
  if (/^\d{1,8}$/.test(value)) return Number(value);
  const duration = /^(?:(\d{1,4})h)?(?:(\d{1,4})m)?(?:(\d{1,4})s)?$/.exec(value);
  return duration ? Number(duration[1] ?? 0) * 3600 + Number(duration[2] ?? 0) * 60 + Number(duration[3] ?? 0) : 0;
}

export function readYoutubeIframe(value) {
  const match = /^<iframe\b([\s\S]*?)>\s*<\/iframe\s*>$/i.exec(value.trim());
  if (!match) return null;

  const attrs = new Map();
  const attribute = /\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?/gy;
  const markup = match[1].trimEnd();
  let cursor = 0;
  while (cursor < markup.length) {
    const next = attribute.exec(markup);
    if (!next || attrs.has(next[1].toLowerCase())) return null;
    attrs.set(next[1].toLowerCase(), next[2] ?? next[3] ?? next[4] ?? "");
    cursor = attribute.lastIndex;
  }
  if (attrs.has("srcdoc")) return null;
  const video = youtubeVideo(attrs.get("src")?.replace(/&amp;/g, "&") ?? "");
  if (!video) return null;
  return {
    ...video,
    title: attrs.get("title")?.trim(),
    width: iframeDimension(attrs.get("width")),
    height: iframeDimension(attrs.get("height")),
  };
}

function iframeDimension(value) {
  return /^\d{1,4}$/.test(value ?? "") && Number(value) > 0 ? Number(value) : null;
}
