// Copies only the runtime files GapCast needs from node_modules into site/vendor and site/fonts,
// with their licence files, and writes site/vendor/VENDOR.md with each file's SHA-256.
// Run:  node scripts/vendor.mjs      (after npm ci)
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const NM = join(ROOT, "node_modules");
const SITE = join(ROOT, "site");
const VENDOR = join(SITE, "vendor");
const FONTS = join(SITE, "fonts");

// [package, file inside the package, destination relative to site/]
const FS = (pkg, name) => [`@fontsource/${pkg}`, `files/${name}`, `fonts/${name}`];
const FILES = [
  ["gsap", "dist/gsap.min.js", "vendor/gsap/gsap.min.js"],
  ["gsap", "dist/SplitText.min.js", "vendor/gsap/SplitText.min.js"],
  ["gsap", "dist/DrawSVGPlugin.min.js", "vendor/gsap/DrawSVGPlugin.min.js"],
  ["gsap", "dist/ScrollTrigger.min.js", "vendor/gsap/ScrollTrigger.min.js"],
  // Display: Instrument Serif (no ₹ glyph: ₹ falls back to Inter Tight through the "GC Rupee" face).
  FS("instrument-serif", "instrument-serif-latin-400-normal.woff2"),
  FS("instrument-serif", "instrument-serif-latin-400-italic.woff2"),
  FS("instrument-serif", "instrument-serif-latin-ext-400-normal.woff2"),
  // Interface: Inter Tight. ₹ lives in the latin-ext files.
  ...[400, 500, 600].flatMap((w) => [FS("inter-tight", `inter-tight-latin-${w}-normal.woff2`), FS("inter-tight", `inter-tight-latin-ext-${w}-normal.woff2`)]),
  // Numerals: IBM Plex Mono (tabular). ₹ lives in the latin-ext files.
  ...[400, 500, 600].flatMap((w) => [FS("ibm-plex-mono", `ibm-plex-mono-latin-${w}-normal.woff2`), FS("ibm-plex-mono", `ibm-plex-mono-latin-ext-${w}-normal.woff2`)]),
  ["@fontsource/instrument-serif", "LICENSE", "fonts/LICENSE-instrument-serif.txt"],
  ["@fontsource/inter-tight", "LICENSE", "fonts/LICENSE-inter-tight.txt"],
  ["@fontsource/ibm-plex-mono", "LICENSE", "fonts/LICENSE-ibm-plex-mono.txt"],
  // Redesign 2 (12 Dec 2026), font pack A: Anybody (variable wdth 50-150, wght 100-900) for the kinetic hero,
  // JetBrains Mono for numerals, Saira Stencil One for carton print only. ₹ falls back to GC Rupee / GC Mono Rupee.
  ["@fontsource-variable/anybody", "files/anybody-latin-wdth-normal.woff2", "fonts/anybody-latin-wdth-normal.woff2"],
  ["@fontsource-variable/anybody", "files/anybody-latin-ext-wdth-normal.woff2", "fonts/anybody-latin-ext-wdth-normal.woff2"],
  ["@fontsource-variable/anybody", "LICENSE", "fonts/LICENSE-anybody.txt"],
  ...[400, 500, 700].flatMap((w) => [FS("jetbrains-mono", `jetbrains-mono-latin-${w}-normal.woff2`), FS("jetbrains-mono", `jetbrains-mono-latin-ext-${w}-normal.woff2`)]),
  ["@fontsource/jetbrains-mono", "LICENSE", "fonts/LICENSE-jetbrains-mono.txt"],
  FS("saira-stencil-one", "saira-stencil-one-latin-400-normal.woff2"),
  ["@fontsource/saira-stencil-one", "LICENSE", "fonts/LICENSE-saira-stencil-one.txt"],
  // Style tile only (type shootout, packs B and C). Dev dependencies; never loaded by index.html.
  ...[["unbounded", "unbounded-latin-800-normal.woff2"], ["fraunces", "fraunces-latin-400-italic.woff2"], ["sora", "sora-latin-400-normal.woff2"],
    ["sora", "sora-latin-600-normal.woff2"], ["space-mono", "space-mono-latin-400-normal.woff2"], ["syne", "syne-latin-800-normal.woff2"],
    ["bodoni-moda", "bodoni-moda-latin-400-italic.woff2"], ["dm-sans", "dm-sans-latin-400-normal.woff2"], ["dm-sans", "dm-sans-latin-600-normal.woff2"]]
    .map(([p, n]) => [`@fontsource/${p}`, `files/${n}`, `fonts/shootout/${n}`]),
  ...["unbounded", "fraunces", "sora", "space-mono", "syne", "bodoni-moda", "dm-sans"].map((p) => [`@fontsource/${p}`, "LICENSE", `fonts/shootout/LICENSE-${p}.txt`]),
];

function inside(base, p) {
  const rel = relative(base, p);
  return rel && !rel.startsWith("..") && !rel.includes(":") && !rel.startsWith(sep);
}

function pkgVersion(pkg) {
  return JSON.parse(readFileSync(join(NM, pkg, "package.json"), "utf8")).version;
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

// Start clean: only these two generated folders are removed.
for (const dir of [VENDOR, FONTS]) {
  if (!inside(SITE, dir)) throw new Error("refusing to clean outside site/");
  rmSync(dir, { recursive: true, force: true });
}

const rows = [];
for (const [pkg, from, to] of FILES) {
  const src = join(NM, pkg, from);
  const dst = join(SITE, to);
  if (!inside(join(NM, pkg), src) || !inside(SITE, dst)) throw new Error(`bad path: ${pkg}/${from}`);
  mkdirSync(dirname(dst), { recursive: true });
  copyFileSync(src, dst);
  rows.push([to, pkg, pkgVersion(pkg), sha256(dst)]);
}

// GSAP ships its licence as a notice (header comments + package.json), not a LICENSE file.
const gsapPkg = JSON.parse(readFileSync(join(NM, "gsap", "package.json"), "utf8"));
const headers = FILES.filter(([p, f]) => p === "gsap" && f.endsWith(".js")).map(([, f]) => {
  const text = readFileSync(join(NM, "gsap", f), "utf8");
  const m = text.match(/^\/\*![\s\S]*?\*\//);
  if (!m) throw new Error(`no licence header in gsap/${f}`);
  return m[0];
});
const notice = [
  `GSAP ${gsapPkg.version}, vendored from the npm package "gsap".`,
  `Licence (from package.json): ${gsapPkg.license}`,
  "",
  "Licence headers of the vendored files (kept unchanged inside each file):",
  "",
  ...headers,
  "",
].join("\n");
const noticePath = join(VENDOR, "gsap", "LICENSE.txt");
writeFileSync(noticePath, notice, "utf8");
rows.push(["vendor/gsap/LICENSE.txt", "gsap", gsapPkg.version, sha256(noticePath)]);

rows.sort((a, b) => a[0].localeCompare(b[0]));
const md = [
  "# Vendored files",
  "",
  "Generated by `node scripts/vendor.mjs`. Do not edit by hand. `tests/test_vendor.py` checks every hash.",
  "",
  "| File (under site/) | Package | Version | SHA-256 |",
  "|---|---|---|---|",
  ...rows.map(([f, p, v, h]) => `| ${f} | ${p} | ${v} | ${h} |`),
  "",
].join("\n");
writeFileSync(join(VENDOR, "VENDOR.md"), md, "utf8");

for (const [f, , , h] of rows) console.log(`${h.slice(0, 16)}…  ${f}`);
console.log(`vendored ${rows.length} files`);
