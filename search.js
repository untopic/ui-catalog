// Shared by index.html (plain script, so it works from file://) and the Node scripts.
globalThis.CatalogSearch = (() => {
  const SYNONYMS = [
    ["modal", "dialog", "popup"], ["dropdown", "menu"], ["toast", "sonner", "snackbar", "notification"],
    ["loader", "loading", "spinner", "thinking"], ["marquee", "ticker"], ["typewriter", "typing"],
    ["webgl", "shader", "webgpu"], ["accordion", "collapsible", "disclosure"], ["drawer", "sheet"],
    ["autocomplete", "combobox"], ["navbar", "navigation", "nav", "header"], ["tooltip", "hint"],
    ["chart", "graph"], ["datepicker", "calendar"], ["toggle", "switch"], ["carousel", "slider", "slideshow"],
    ["upload", "dropzone"], ["chat", "conversation"], ["counter", "odometer"], ["scramble", "decrypt"],
  ];
  const STOP = new Set(["a", "an", "the", "for", "with", "of", "to", "in", "on", "and", "or", "component", "components", "effect", "effects", "i", "need", "that", "my"]);
  const norm = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const stem = w => (w.length > 4 ? w.replace(/(ies)$/, "y").replace(/([^s])s$/, "$1") : w);
  const words = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean).map(stem);
  const expand = w => [...new Set([w, ...SYNONYMS.filter(g => g.includes(w)).flat()])];
  const has = (list, w) => list.includes(w) ? 1 : w.length > 2 && list.some(x => x.startsWith(w)) ? 0.6 : 0;

  // Frameworks a library supports, or one of its components when id is given. "componentFrameworks" in libraries.json
  // maps id patterns to frameworks, first match wins, for libraries whose components do not all support the same ones.
  const FRAMEWORKS = { react: "React", vue: "Vue", svelte: "Svelte", solid: "Solid", angular: "Angular", "web-components": "Web Components", "react-native": "React Native", swiftui: "SwiftUI", webflow: "Webflow", html: "No framework" };
  function frameworks({ stack, componentFrameworks = {} }, id) {
    const rule = id && Object.entries(componentFrameworks).find(([pattern]) => new RegExp(pattern).test(id));
    return rule ? rule[1] : Object.keys(FRAMEWORKS).filter(f => stack.includes(f) || (f === "html" && stack.includes("javascript")));
  }

  // items need: title, description, keywords (string), frameworks (list). Returns items ordered by relevance.
  function search(items, query, { category, library, framework, motion, free, limit = Infinity, perLibrary = Infinity } = {}) {
    const all = words(query), terms = all.filter(w => !STOP.has(w));
    const q = (terms.length ? terms : all);
    const phrase = q.join(" ");
    const scored = [];
    for (const it of items) {
      if (category && it.category !== category) continue;
      if (library && it.library !== library) continue;
      if (framework && !it.frameworks.includes(framework)) continue;
      if (motion !== undefined && !!it.motion !== motion) continue; // true: only motion, false: only static
      if (free && it.tier !== "free") continue;
      const ix = it._ix ??= { t: words(it.title), k: words(it.keywords), d: words(it.description) };
      let score = 0, hit = 0;
      for (const w of q) {
        let best = 0;
        for (const e of expand(w)) {
          const s = Math.max(8 * has(ix.t, e), 4 * has(ix.k, e), 3 * has(ix.d, e)) * (e === w ? 1 : 0.7);
          if (s > best) best = s;
        }
        if (best) hit++;
        score += best;
      }
      if (q.length && !hit) continue;
      if (q.length) {
        score *= (hit / q.length) ** 2;
        if (ix.t.join(" ") === phrase) score += 8;
      }
      if (it.type === "example" || it.type === "variant") score *= 0.6;
      scored.push([score, it, hit]);
    }
    const full = scored.some(s => s[2] === q.length);
    const seen = {}, out = [];
    for (const [, it, hit] of scored.sort((a, b) => b[0] - a[0] || (q.length ? a[1].title.length - b[1].title.length : 0))) {
      if (full && hit < q.length) continue; // partial matches only when nothing matches every word
      const lib = it.library;
      if (lib && (seen[lib] = (seen[lib] || 0) + 1) > perLibrary) continue;
      out.push(it);
      if (out.length >= limit) break;
    }
    return out;
  }
  return { search, frameworks, FRAMEWORKS };
})();
