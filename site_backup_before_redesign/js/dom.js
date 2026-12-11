// Safe DOM builders: createElement / createElementNS + textContent only. No HTML strings, ever.

const SVG_NS = "http://www.w3.org/2000/svg";
const BLOCKED_ATTR = /^(on|style$|srcdoc$|href$|xlink:href$|src$|action$|formaction$)/i;

function setAttrs(node, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (BLOCKED_ATTR.test(k)) throw new Error(`attribute not allowed: ${k}`);
    node.setAttribute(k, v === true ? "" : String(v));
  }
}

function append(node, children) {
  for (const c of children.flat(Infinity)) {
    if (c === undefined || c === null || c === false) continue;
    node.append(typeof c === "string" ? document.createTextNode(c) : c);
  }
}

/** el("div", {cls, text, attrs, data}, ...children) */
export function el(tag, opts = {}, ...children) {
  const node = document.createElement(tag);
  if (opts.cls) node.className = opts.cls;
  if (opts.text !== undefined && opts.text !== null) node.textContent = String(opts.text);
  setAttrs(node, opts.attrs);
  for (const [k, v] of Object.entries(opts.data || {})) node.dataset[k] = String(v);
  append(node, children);
  return node;
}

/** svg("path", {d: "..."}, ...children) */
export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  setAttrs(node, attrs);
  append(node, children);
  return node;
}

/** Absolutely place a node on the 1920x1080 stage (static layout, never animated). */
export function place(node, { x, y, w, h, r, b } = {}) {
  node.classList.add("abs");
  if (x !== undefined) node.style.left = `${x}px`;
  if (y !== undefined) node.style.top = `${y}px`;
  if (r !== undefined) node.style.right = `${r}px`;
  if (b !== undefined) node.style.bottom = `${b}px`;
  if (w !== undefined) node.style.width = `${w}px`;
  if (h !== undefined) node.style.height = `${h}px`;
  return node;
}

export function critical(node) {
  node.dataset.critical = "";
  return node;
}
