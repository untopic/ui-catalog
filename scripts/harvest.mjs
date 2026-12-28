// Rebuilds data/components.jsonl from the public registries and indexes named in data/libraries.json.
// Usage: node scripts/harvest.mjs [library-id ...]   (no ids = all)
import { existsSync, writeFileSync } from "node:fs";
import { libraries, loadComponents, categorize, losses, root } from "./lib.mjs";

const UA = { "user-agent": "Mozilla/5.0 (compatible; ui-library-catalog)" };
const get = async url => {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(40_000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
};
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#x27": "'", nbsp: " " };
const plain = s => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/&(#?\w+);/g, (m, e) => ENT[e] ?? m)
  .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[`*]/g, "").replace(/\s+/g, " ").trim();
const kebab = s => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const titled = s => plain(kebab(s).replace(/-/g, " ")).replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bAi\b/g, "AI").replace(/\bFaqs?\b/g, m => m.replace("Faq", "FAQ"));
const spaced = s => (/\s/.test(s) ? s : /[a-z][A-Z]/.test(s) ? s.replace(/([a-z0-9])([A-Z])/g, "$1 $2") : titled(s));
const slugOf = url => url.replace(/[#?].*$/, "").replace(/\/$/, "").split("/").pop().replace(/\.md$/, "");
// Keep one short sentence: enough to choose by, with the source page one click away.
const short = s => {
  const t = plain(s), first = t.match(/^.{45,}?[.!?](?=\s|$)/)?.[0] ?? t;
  const cap = first.charAt(0).toUpperCase() + first.slice(1);
  return cap.length > 180 ? cap.slice(0, 177).replace(/\s+\S*$/, "") + "…" : cap;
};
const locs = xml => [...xml.matchAll(/<loc>\s*([^<\s]+)/g)].map(m => m[1].replace(/^(https?:)\/(?!\/)/, "$1//"));

async function registry(lib, s) {
  const raw = JSON.parse(await get(s.url));
  let items = (Array.isArray(raw) ? raw : raw.items).map(x => ({ ...x, kind: x.type.replace("registry:", "") }));
  items = items.filter(x => (s.themes || !["style", "theme"].includes(x.kind)) && !["lib", "font", "example", "item", "file"].includes(x.kind)
    && !/(^|-)demo(-|$)|^(index|ui|cli|shared)$/.test(x.name) && !/^deprecated/i.test(x.description ?? "") && !(s.exclude && new RegExp(s.exclude).test(x.name)));
  if (s.dedupe) { // React Bits publishes every component in four language and styling variants.
    const best = new Map();
    const rank = n => ["-TS-TW", "-TS", "-TS-CSS", ""].findIndex(e => n.endsWith(e));
    for (const x of items) {
      const k = x.name.replace(/-(JS|TS)(-(CSS|TW))?$/, "");
      if (!best.has(k) || rank(x.name) < rank(best.get(k).name)) best.set(k, x);
    }
    items = [...best.values()];
  }
  const pages = new Map((s.sitemap ? locs(await get(s.sitemap)).filter(u => !u.includes("/blog/")) : []).map(u => [slugOf(u), u]));
  const parts = new Set(items.filter(x => x.kind === "ui" && !s.noPage?.includes(x.name)).map(x => x.name)); // only these have a page under s.page
  return items.map(x => {
    const variant = s.variant && new RegExp(s.variant).test(x.name);
    const title = spaced(x.title ?? x.name), cat = x.categories?.[0], slug = kebab(x.name);
    const owner = [slug, ...(x.categories ?? []).map(kebab)].find(n => parts.has(n));
    const base = kebab(x.title ?? x.name);
    const page = x.meta?.live ?? x.meta?.docsUrl ?? pages.get(x.name) ?? pages.get(slug) ?? pages.get(base) ?? pages.get(slug.split("-").reverse().join("-")) ?? pages.get(slug.replace(/-\d+$/, ""))
      ?? (s.page && owner ? s.page.replace("{slug}", owner) : undefined);
    const tier = s.tier ?? x.tier ?? x.meta?.tier ?? (s.proBlocks ? (x.kind === "block" && !variant ? "pro" : "free") : null);
    const type = variant ? "variant" : { hook: "hook", block: "block", theme: "theme", style: "theme" }[x.kind] ?? "component";
    return { slug: x.name, title: variant && !x.title ? `${titled(cat ?? "")}: ${plain(x.description) || x.name}` : title,
      type, hint: cat, description: x.description, url: page ?? lib.url, install: s.install.replace("{name}", x.name), tier };
  });
}

async function links(lib, s) {
  const out = [], re = new RegExp(s.match);
  const names = s.names && new Set(JSON.parse(await get(s.names)).items.map(x => x.name));
  let section = "";
  for (const line of (await get(s.url)).split("\n")) {
    if (/^#+ /.test(line)) section = line.replace(/^#+ /, "");
    const m = line.match(/^\s*[-*]\s+\[([^\]]+)\]\(([^)\s]+)\)\s*(?:[:–—-]\s*)?(.*)$/);
    if (!m) continue;
    const url = new URL(m[2], s.url).href;
    if (!re.test(url)) continue;
    const isPro = /\(PRO\)/i.test(m[3]) || (s.proMatch && new RegExp(s.proMatch).test(url)) || (s.proSection && new RegExp(s.proSection).test(section));
    const tier = isPro ? "pro" : s.freeTitles ? (s.freeTitles.includes(m[1]) ? "free" : "pro") : s.tier ?? (s.proMatch || s.proSection ? "free" : null);
    const slug = slugOf(url);
    const native = /\/native\//.test(url) ? " (React Native)" : "";
    out.push({ slug: slug + (native && "-native"), title: plain(m[1]) + native, type: s.kind ?? (/\/blocks\//.test(url) ? "block" : /\/hooks\//.test(url) ? "hook" : "component"),
      hint: section, description: m[3].replace(/^\(PRO\)\s*/i, ""), url: s.keepMd ? url : url.replace(/\.md$/, ""), install: !names || names.has(slug) ? s.install?.replace("{slug}", slug) : undefined, tier });
  }
  return out;
}

const fromUrls = (urls, s) => [...new Set(urls)].map(url => ({ slug: slugOf(url), title: titled(slugOf(url)), type: s.kind ?? "component", url, tier: s.tier ?? null }));

const adapters = {
  registry, links,
  sitemap: async (_, s) => fromUrls(locs(await get(s.url)).filter(u => new RegExp(s.match).test(u)), s),
  hrefs: async (_, s) => fromUrls([...(await get(s.url)).matchAll(/href="([^"#?]+)"/g)].map(m => m[1]).filter(h => new RegExp(s.match).test(h)).map(h => new URL(h, s.url).href), s),
  gallery: async (_, s) => [...(await get(s.url)).matchAll(/<a href="(\/components\/[^"]+)" class="primary-link"[^>]*>([^<]+)<\/a>(.*?)<\/li>/gs)].map(m => {
    const aka = plain(m[3].match(/italic">([^<]*)</)?.[1]);
    return { slug: slugOf(m[1]), title: plain(m[2]), type: s.kind, url: new URL(m[1], s.url).href, tier: s.tier, aka,
      description: plain(m[3].match(/body-text[^>]*>(.*?)<\/div>/s)?.[1]) };
  }),
  daisyui: async (_, s) => [...(await get(s.url)).matchAll(/^### (.+)\n([^\n#[][^\n]*)\n\n\[[^\]]+\]\((https:\/\/daisyui\.com\/components\/[^)]+)\)/gm)].map(m => (
    { slug: slugOf(m[3]), title: plain(m[1]), type: "component", description: m[2], url: m[3], tier: s.tier })),
};

// Reads what only the component's own page has: a description (source.describe) or a link to its preview image (thumb: "page").
async function readPages(items, lib) {
  const byUrl = {};
  for (const x of items) (byUrl[x.url] ??= []).push(x);
  const queue = Object.entries(byUrl);
  const meta = (html, name) => html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*>`, "i"))?.[0].match(/content="([^"]*)"|content='([^']*)'/i)?.slice(1).find(Boolean);
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let q; (q = queue.shift());) {
      const [url, group] = q, html = await get(url).catch(() => "");
      const image = lib.thumb === "page" && meta(html, "og:image")?.replace(/&amp;/g, "&");
      for (const x of group) {
        if (lib.source.describe) x.description = meta(html, "description");
        if (image && URL.canParse(image, url)) x.image = new URL(image, url).href;
      }
    }
  }));
  // An image shared by several pages is the site's own banner, not a preview.
  const pages = new Map();
  for (const x of items) if (x.image) pages.set(x.image, (pages.get(x.image) ?? new Set()).add(x.url));
  for (const x of items) if (pages.get(x.image)?.size > 2 || !x.image?.startsWith("https:")) delete x.image;
}

// Some registries list paid items without saying so; those answer 401 or 403 without a licence.
async function probe(items) {
  const queue = [...items];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let x; (x = queue.shift());) {
      const status = await fetch(x.install.split(" ").pop(), { method: "HEAD", headers: UA, signal: AbortSignal.timeout(15_000) }).then(r => r.status, () => 0);
      x.tier = status === 200 ? "free" : [401, 402, 403].includes(status) ? "pro" : null;
    }
  }));
}

const only = process.argv.slice(2);
const unknown = only.filter(id => !libraries.some(l => l.id === id));
if (unknown.length) { console.error(`Unknown library: ${unknown.join(", ")}`); process.exit(1); }
const previous = existsSync(new URL("data/components.jsonl", root)) ? loadComponents() : [];
const results = await Promise.all(libraries.filter(l => l.source).map(async lib => {
  const kept = previous.filter(c => c.library === lib.id);
  if (only.length && !only.includes(lib.id)) return kept;
  try {
    const items = await adapters[lib.source.type](lib, lib.source);
    if (!items.length) throw new Error("source returned no items; its format may have changed");
    if (lib.source.describe || lib.thumb === "page") await readPages(items, lib);
    if (lib.source.probe) await probe(items);
    const seen = new Set();
    const rows = items.filter(x => !seen.has(x.slug) && seen.add(x.slug)).map(x => {
      const category = categorize({ ...x, fallback: lib.source.category });
      const description = short(x.description) || `${x.title} ${x.type === "reference" ? "reference page" : x.type === "collection" ? "collection" : x.type} from ${lib.name}.`;
      return { id: `${lib.id}/${x.slug}`, title: x.title, library: lib.id, category, type: x.type, tier: x.tier ?? "unknown", description: x.aka ? `${description} Also called: ${x.aka}.` : description, url: x.url, ...(x.install && { install: x.install }), ...(x.image && { image: x.image }) };
    });
    console.log(`${lib.id.padEnd(20)} ${String(rows.length).padStart(5)}`);
    return rows;
  } catch (e) {
    // Keep the last good copy so one broken site never empties its part of the catalog.
    console.error(`${lib.id.padEnd(20)} FAILED, kept ${kept.length} existing: ${e.message}`);
    process.exitCode = 1;
    return kept;
  }
}));
const rows = results.flat();

// Standard components often ship without a description; reuse The Component Gallery's definition of the same thing.
const key = s => s.toLowerCase().replace(/[^a-z]/g, "").replace(/s$/, "");
const definitions = new Map();
for (const g of rows.filter(r => r.library === "component-gallery")) {
  const [text, aka = ""] = g.description.split(" Also called: ");
  for (const n of [g.title, ...aka.split(",")]) if (key(n) && !definitions.has(key(n))) definitions.set(key(n), text);
}
for (const r of rows) {
  const name = libraries.find(l => l.id === r.library).name;
  if (r.library !== "component-gallery" && r.description.endsWith(` from ${name}.`) && definitions.has(key(r.title))) r.description = definitions.get(key(r.title));
}
// Some libraries name preview images after the component, so the link follows from the page address: thumb is [pattern, replacement].
for (const { id, thumb } of libraries) if (Array.isArray(thumb)) for (const r of rows) if (r.library === id) {
  const re = new RegExp(thumb[0]);
  if (re.test(r.url)) r.image = r.url.replace(re, thumb[1]); else delete r.image;
}
// Losing a lot at once usually means the site blocked us or changed format. Name the library to accept a real drop.
const checked = libraries.filter(l => l.source).flatMap(({ id }) => {
  const before = previous.filter(r => r.library === id), after = rows.filter(r => r.library === id), lost = only.length ? [] : losses(before, after);
  if (!lost.length) return after;
  console.error(`${id.padEnd(20)} FAILED, kept ${before.length} existing: lost too many at once (${lost.join(", ")}). To accept: npm run harvest -- ${id}`);
  process.exitCode = 1;
  return before;
});
writeFileSync(new URL("data/components.jsonl", root), checked.map(r => JSON.stringify(r)).join("\n") + "\n");
console.log(`\n${checked.length} components. Now run: npm run build`);
