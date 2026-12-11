// Reads the character map (cmap) inside each shipped .woff2 font and reports which of the
// characters GapCast needs are really present. Uses only Node's built-in Brotli: no extra packages.
// (The brief suggested fontTools; this does the same cmap lookup without adding a Python dependency.)
// Run:  node scripts/font_check.mjs        Exit code 1 if a required glyph is missing.
import { readFileSync, readdirSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FONTS = join(ROOT, "site", "fonts");

const KNOWN_TAGS = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "cvt ", "fpgm", "glyf", "loca",
  "prep", "CFF ", "VORG", "EBDT", "EBLC", "gasp", "hdmx", "kern", "LTSH", "PCLT", "VDMX", "vhea", "vmtx", "BASE",
  "GDEF", "GPOS", "GSUB", "EBSC", "JSTF", "MATH", "CBDT", "CBLC", "COLR", "CPAL", "SVG ", "sbix", "acnt", "avar",
  "bdat", "bloc", "bsln", "cvar", "fdsc", "feat", "fmtx", "fvar", "gvar", "hsty", "just", "lcar", "mort", "morx",
  "opbd", "prop", "trak", "Zapf", "Silf", "Glat", "Gloc", "Feat", "Sill"];

function readBase128(buf, pos) {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    const b = buf[pos.p++];
    if (i === 0 && b === 0x80) throw new Error("bad UIntBase128");
    value = value * 128 + (b & 0x7f);
    if (!(b & 0x80)) return value;
  }
  throw new Error("UIntBase128 too long");
}

/** Returns the set of code points mapped by the font's cmap. */
export function codepoints(file) {
  const buf = readFileSync(file);
  if (buf.toString("latin1", 0, 4) !== "wOF2") throw new Error(`${file}: not WOFF2`);
  const numTables = buf.readUInt16BE(12);
  const totalCompressed = buf.readUInt32BE(20);
  const pos = { p: 48 };
  const tables = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[pos.p++];
    let tag;
    if ((flags & 0x3f) === 0x3f) { tag = buf.toString("latin1", pos.p, pos.p + 4); pos.p += 4; }
    else tag = KNOWN_TAGS[flags & 0x3f];
    const version = flags >> 6;
    const origLength = readBase128(buf, pos);
    const transformed = (tag === "glyf" || tag === "loca") ? version !== 3 : version !== 0;
    const length = transformed ? readBase128(buf, pos) : origLength;
    tables.push({ tag, length });
  }
  const data = brotliDecompressSync(buf.subarray(pos.p, pos.p + totalCompressed));
  let off = 0, cmap = null;
  for (const t of tables) {
    if (t.tag === "cmap") cmap = data.subarray(off, off + t.length);
    off += t.length;
  }
  if (!cmap) throw new Error(`${file}: no cmap`);
  const cps = new Set();
  const n = cmap.readUInt16BE(2);
  for (let i = 0; i < n; i++) {
    const sub = cmap.readUInt32BE(4 + i * 8 + 4);
    const format = cmap.readUInt16BE(sub);
    if (format === 4) {
      const segX2 = cmap.readUInt16BE(sub + 6);
      const ends = sub + 14, starts = ends + segX2 + 2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = cmap.readUInt16BE(ends + s * 2), start = cmap.readUInt16BE(starts + s * 2);
        for (let c = start; c <= end && c !== 0xffff; c++) cps.add(c);
      }
    } else if (format === 12) {
      const groups = cmap.readUInt32BE(sub + 12);
      for (let g = 0; g < groups; g++) {
        const base = sub + 16 + g * 12;
        const start = cmap.readUInt32BE(base), end = cmap.readUInt32BE(base + 4);
        for (let c = start; c <= end; c++) cps.add(c);
      }
    }
  }
  return cps;
}

const CHECK = {
  "₹ U+20B9": 0x20b9, "− U+2212": 0x2212, "· U+00B7": 0xb7, "0": 0x30, "9": 0x39, ",": 0x2c,
  "✓ U+2713": 0x2713, "→ U+2192": 0x2192,
};
// ✓ and → are drawn as SVG (GC.art.check / GC.art.arrow), so no font needs them.
// What must be true for GapCast to render correctly.
// Instrument Serif has no ₹: the display stack starts with "GC Rupee" (Inter Tight latin-ext 500, U+20B9 only),
// so every ₹ comes from a face listed here. tokens.css maps the unicode-ranges.
const NUM = { "− U+2212": true, "· U+00B7": true, "0": true, "9": true, ",": true };
const REQUIRED = {
  "inter-tight-latin-ext-400-normal.woff2": { "₹ U+20B9": true },
  "inter-tight-latin-ext-500-normal.woff2": { "₹ U+20B9": true },
  "inter-tight-latin-ext-600-normal.woff2": { "₹ U+20B9": true },
  "ibm-plex-mono-latin-ext-400-normal.woff2": { "₹ U+20B9": true },
  "ibm-plex-mono-latin-ext-500-normal.woff2": { "₹ U+20B9": true },
  "ibm-plex-mono-latin-ext-600-normal.woff2": { "₹ U+20B9": true },
  "inter-tight-latin-400-normal.woff2": NUM, "inter-tight-latin-500-normal.woff2": NUM, "inter-tight-latin-600-normal.woff2": NUM,
  "ibm-plex-mono-latin-400-normal.woff2": NUM, "ibm-plex-mono-latin-500-normal.woff2": NUM, "ibm-plex-mono-latin-600-normal.woff2": NUM,
  "instrument-serif-latin-400-normal.woff2": NUM, "instrument-serif-latin-400-italic.woff2": NUM,
};
for (const f of Object.keys(REQUIRED)) if (!readdirSync(FONTS).includes(f)) { console.log(`MISSING FILE ${f}`); process.exitCode = 1; }

let failed = false;
const files = readdirSync(FONTS).filter((f) => f.endsWith(".woff2")).sort();
for (const f of files) {
  const cps = codepoints(join(FONTS, f));
  const report = Object.entries(CHECK).map(([k, cp]) => `${k}:${cps.has(cp) ? "yes" : "no"}`).join("  ");
  console.log(`${f.padEnd(40)} glyphs=${String(cps.size).padStart(4)}  ${report}`);
  for (const [k, want] of Object.entries(REQUIRED[f] || {})) {
    if (want === true && !cps.has(CHECK[k])) { console.log(`  MISSING ${k} in ${f}`); failed = true; }
  }
}
if (failed) process.exitCode = 1;
console.log(process.exitCode ? "font_check: FAIL" : "font_check: PASS (every face that shows money has ₹; numerals and U+2212 present)");
