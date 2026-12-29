#!/usr/bin/env node
// Usage: node scripts/search.mjs "<what you need>" [options]    Run with --help for the options.
import { parseArgs } from "node:util";
import { libraries, loadComponents, withKeywords, search, frameworks, FRAMEWORKS, COMPONENT_CATEGORIES } from "./lib.mjs";

const HELP = `Search the UI library catalog.

  node scripts/search.mjs "text reveal on scroll" --free
  node scripts/search.mjs "react aria" --libraries

Without a copy of the repository, replace "node scripts/search.mjs" with "npx -y github:untopic/ui-catalog".

Options
  --library <id>      only this library (ids: --libraries with no query)
  --category <id>     ${Object.keys(COMPONENT_CATEGORIES).join(", ")}
  --framework <id>    ${Object.keys(FRAMEWORKS).join(", ")} (html means no framework needed)
  --motion            only components that move (judged from their packages and text)
  --static            only components that do not
  --free              only items confirmed free
  --limit <n>         results to show (default 12)
  --all               do not cap results at 3 per library
  --libraries         search libraries instead of components
  --json              machine-readable output`;

const fail = m => { console.error(m); process.exit(2); };
let args;
try {
  args = parseArgs({ allowPositionals: true, options: { library: { type: "string" }, category: { type: "string" }, framework: { type: "string" }, limit: { type: "string", default: "12" },
    free: { type: "boolean" }, motion: { type: "boolean" }, static: { type: "boolean" }, all: { type: "boolean" }, libraries: { type: "boolean" }, json: { type: "boolean" }, help: { type: "boolean" } } });
} catch (e) { fail(`${e.message}\n\n${HELP}`); }
const { values: o, positionals } = args, query = positionals.join(" "), limit = Number(o.limit);
if (o.help || (!query && !o.libraries && !o.library && !o.category && !o.framework)) { console.log(HELP); process.exit(0); }
if (!Number.isInteger(limit) || limit < 1) fail("--limit must be a positive whole number");
if (o.library && !libraries.some(l => l.id === o.library)) fail(`Unknown library "${o.library}". Ids: ${libraries.map(l => l.id).join(", ")}`);
if (o.category && !COMPONENT_CATEGORIES[o.category]) fail(`Unknown category "${o.category}". Ids: ${Object.keys(COMPONENT_CATEGORIES).join(", ")}`);
if (o.motion && o.static) fail("Use --motion or --static, not both");
if (o.framework && !FRAMEWORKS[o.framework]) fail(`Unknown framework "${o.framework}". Ids: ${Object.keys(FRAMEWORKS).join(", ")}`);

if (o.libraries) {
  const items = libraries.map(l => ({ ...l, title: l.name, frameworks: frameworks(l), keywords: [...l.tags, ...l.stack, l.bestFor, l.category].join(" ") }));
  const hits = search(items, query, { framework: o.framework, limit: query ? limit : Infinity });
  if (o.json) console.log(JSON.stringify(hits.map(({ title, keywords, _ix, source, componentFrameworks, ...l }) => l), null, 2));
  else for (const l of hits) console.log(`${l.name}  [${l.id}]  ${l.pricing}\n  ${l.description}\n  Best for: ${l.bestFor}\n  ${l.url}\n`);
  if (!hits.length) console.error("No matching library.");
} else {
  const hits = search(withKeywords(loadComponents()), query, { ...o, motion: o.motion ? true : o.static ? false : undefined, limit, perLibrary: o.all || o.library ? Infinity : 3 });
  if (o.json) console.log(JSON.stringify(hits.map(({ keywords, _ix, ...c }) => c), null, 2));
  else for (const c of hits) console.log(`${c.title}  [${c.id}]  ${c.tier}, ${c.category}\n  ${c.description}\n  ${c.url}${c.install ? `\n  ${c.install}${c.tier === "pro" ? "   (needs a paid licence)" : ""}` : ""}\n`);
  if (!hits.length) console.error("No match. Try fewer or broader words, or drop a filter.");
}
