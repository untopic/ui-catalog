import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import "./thumbs.js";
import { libraries, loadComponents, withKeywords, search, losses, addDates, isMotion, LIBRARY_CATEGORIES, COMPONENT_CATEGORIES } from "./scripts/lib.mjs";

const components = loadComponents(), indexed = withKeywords(components);
const cli = (...a) => spawnSync(process.execPath, ["scripts/search.mjs", ...a], { encoding: "utf8", cwd: import.meta.dirname });

test("libraries are complete and unique", () => {
  assert.equal(new Set(libraries.map(l => l.id)).size, libraries.length);
  for (const l of libraries) {
    assert.ok(l.name && l.description && l.bestFor && l.tags.length, l.id);
    assert.ok(URL.canParse(l.url), l.id);
    assert.ok(LIBRARY_CATEGORIES[l.category], l.id);
    assert.ok(["free", "freemium", "paid", "unknown"].includes(l.pricing), l.id);
  }
});

test("components are complete, unique and belong to a library", () => {
  const ids = new Set(libraries.map(l => l.id));
  assert.equal(new Set(components.map(c => c.id)).size, components.length);
  for (const c of components) {
    assert.ok(c.title && c.description && URL.canParse(c.url) && /^https?:/.test(c.url), c.id);
    assert.ok(ids.has(c.library) && COMPONENT_CATEGORIES[c.category], c.id);
    assert.ok(["free", "pro", "unknown"].includes(c.tier), c.id);
    assert.ok(!c.image || c.image.startsWith("https://"), c.id);
    assert.ok(!c.added || /^\d{4}-\d\d-\d\d$/.test(c.added), c.id);
    assert.ok(THUMBS[c.category], `${c.category} has no icon`);
  }
  for (const l of libraries.filter(l => l.source)) assert.ok(components.some(c => c.library === l.id), `${l.id} has a source but no components`);
});

test("an import that loses too much is rejected", () => {
  const rows = Array.from({ length: 20 }, () => ({ tier: "free", image: "https://a.b/c.png", description: "Does a thing." }));
  assert.deepEqual(losses(rows, rows.slice(0, 15)), []);
  assert.equal(losses(rows, rows.slice(0, 5)).length, 4);
  assert.deepEqual(losses(rows, rows.map(r => ({ ...r, tier: "pro" }))), ["free 20 → 0"]);
  assert.deepEqual(losses([], rows), []);
});

test("only new components get today's date", () => {
  const rows = ["a", "b", "c"].map(id => ({ id }));
  assert.deepEqual(addDates(rows, [{ id: "a" }, { id: "b", added: "2026-05-05" }], "2027-01-01").map(r => r.added), [undefined, "2026-05-05", "2027-01-01"]);
});

test("motion is judged from packages, text or the library", () => {
  const is = (x, lib = {}) => isMotion({ title: "Card", description: "A box.", type: "component", category: "cards", ...x }, lib);
  assert.ok(is({ dependencies: ["motion@^12"] }) && is({ description: "Text that fades in." , title: "Fade" }) && is({}, { motion: true }) && is({ cssVars: { theme: { "animate-x": "x 1s" } } }));
  assert.ok(!is({}) && !is({ dependencies: ["lucide-react"] }) && !is({ category: "sound" }, { motion: true }) && !is({ title: "Skeuomorphic switch" }));
});

test("search ranks, filters and falls back", () => {
  assert.match(search(indexed, "kanban")[0].title, /kanban/i);
  assert.ok(search(indexed, "modal").some(c => /dialog/i.test(c.title)), "synonyms");
  assert.ok(search(indexed, "text reveal", { free: true }).every(c => c.tier === "free"));
  assert.ok(search(indexed, "button", { library: "magic-ui" }).every(c => c.library === "magic-ui"));
  for (const framework of ["react", "vue", "svelte", "react-native", "swiftui", "html"]) assert.ok(search(indexed, "", { framework }).every(c => c.frameworks.includes(framework)) && search(indexed, "", { framework }).length, framework);
  assert.deepEqual(indexed.find(c => c.id === "heroui/button-native").frameworks, ["react-native"]);
  assert.deepEqual(indexed.find(c => c.id === "heroui/button").frameworks, ["react"]);
  for (const motion of [true, false]) assert.ok(search(indexed, "button", { motion }).length && search(indexed, "button", { motion }).every(c => !!c.motion === motion));
  assert.ok(search(indexed, "kanban zzzunknown").length > 0, "partial match");
  assert.equal(search(indexed, "zzzunknown").length, 0);
  assert.ok(Math.max(...Object.values(search(indexed, "button", { perLibrary: 3 }).reduce((m, c) => ((m[c.library] = (m[c.library] || 0) + 1), m), {}))) <= 3);
});

test("command line returns JSON and rejects bad input", () => {
  const out = JSON.parse(cli("kanban board", "--json", "--limit", "2").stdout);
  assert.equal(out.length, 2);
  assert.ok(out[0].url && !("_ix" in out[0]));
  assert.equal(JSON.parse(cli("shader", "--libraries", "--json").stdout).some(l => l.id === "vgpu"), true);
  for (const bad of [["x", "--library", "nope"], ["x", "--category", "nope"], ["x", "--framework", "nope"], ["x", "--motion", "--static"], ["x", "--limit", "0"], ["x", "--nope"]]) assert.equal(cli(...bad).status, 2, bad.join(" "));
});
