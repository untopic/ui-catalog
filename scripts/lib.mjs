import { readFileSync } from "node:fs";
import "../search.js";

export const root = new URL("../", import.meta.url);
export const read = p => readFileSync(new URL(p, root), "utf8");
export const libraries = JSON.parse(read("data/libraries.json"));
export const loadComponents = () => read("data/components.jsonl").trim().split("\n").map(JSON.parse);
export const { search, frameworks, FRAMEWORKS } = globalThis.CatalogSearch;

export const LIBRARY_CATEGORIES = {
  "component-library": "Component libraries",
  "ai-components": "AI components",
  "animated-components": "Animated components",
  "motion-effects": "Motion and effects",
  "blocks-templates": "Blocks and templates",
  "design-system-kit": "Design system kits and themes",
  reference: "References",
};

// First match wins, tested on the title first and the description only if no title matches.
export const COMPONENT_CATEGORIES = {
  sound: ["Sound", /\bsounds?\b/],
  "ai-chat": ["AI and chat", /\bai\b|\bchat|prompt|message|reasoning|tool[- ]?call|\bagent|composer|\bllm|thinking|conversation|\bvoice/],
  shaders: ["Backgrounds and shaders", /background|shader|gradient|aurora|\bbeams?\b|particle|dither|noise|\bgrid pattern|dot pattern|webgl|webgpu|\brays?\b|starfield|meteor/],
  charts: ["Charts and data", /chart|\bgraph|sparkline|heatmap|\btable|data[- ]?grid|gauge|\bstats?\b|metric|kanban|gantt|\btree\b|timeline/],
  cursor: ["Cursor and hover", /cursor|hover|magnetic|spotlight|\btilt|\btrail|\blens\b|follow/],
  scroll: ["Scroll", /scroll|parallax|sticky|marquee|velocity|infinite/],
  text: ["Text effects", /\btext|typewriter|typing|typography|headline|heading|scramble|\bwords?\b|letter|number (ticker|flow)|counter|highlight(?!s)|paragraph/],
  loaders: ["Loaders and progress", /load(er|ing)|spinner|skeleton|progress|\borbs?\b/],
  transitions: ["Transitions and reveals", /transition|reveal|morph|\bfade|preloader|\bwipe|\bblur\b|\bflip/],
  buttons: ["Buttons and toggles", /button|toggle|switch|\bcta\b|call[- ]to[- ]action/],
  forms: ["Forms and inputs", /input|form\b|forms\b|field|select|checkbox|radio|slider|picker|calendar|combobox|autocomplete|upload|dropzone|\botp\b|textarea|search|rating|sign[- ]?(in|up)|login|wizard|multistep|stepper|editor|label/],
  overlays: ["Overlays", /dialog|modal|popover|tooltip|drawer|\bsheet|dropdown|context[- ]menu|menubar|\bmenu\b|command|lightbox|preview card/],
  feedback: ["Feedback", /toast|alert|notification|sonner|banner|badge|empty|\bmeter\b|status|snackbar/],
  navigation: ["Navigation", /\bnav|sidebar|\btabs?\b|breadcrumb|pagination|header|footer|\bdock\b|toolbar|\blinks?\b/],
  media: ["Media and galleries", /image|video|gallery|carousel|media|avatar|photo|\bicon|logo|illustration|mockup|\bmap\b|audio|player/],
  sections: ["Page sections", /hero|pricing|testimonial|\bfaq|feature(?!d)|\bteam\b|contact|newsletter|section|landing|dashboard|page\b|bento|waitlist|comparison|integration|content|blog|shell|auth/],
  cards: ["Cards and layout", /card|accordion|collapsible|separator|resizable|layout|\bgrid\b|\blist\b|\bitem\b|container|aspect|panel|stack|divider|border|carousel/],
  themes: ["Themes", /theme/],
  utilities: ["Hooks and utilities", /^use[- A-Z]|hook|provider|direction|utility|\bkbd\b/],
  other: ["Other", /$^/],
};
export function categorize(item) {
  if (item.type === "hook") return "utilities";
  if (item.type === "theme") return "themes";
  for (const text of [item.title, item.hint, item.description]) {
    const t = String(text ?? "").toLowerCase();
    for (const [id, [, re]] of Object.entries(COMPONENT_CATEGORIES)) if (t && re.test(t)) return id;
  }
  return item.fallback ?? "other";
}

// Whether a component moves: it installs an animation package or keyframes, its text says so, or "motion" is set on a library where everything does.
// This is a judgement from that evidence, not a fact from the library.
const MOTION_PACKAGES = /^(motion|framer-motion|gsap|@gsap\/|@?react-spring|animejs|lenis|three|@react-three\/|ogl|lottie|@lottiefiles\/|@paper-design\/shaders|@number-flow\/|@rive-app\/)/;
const MOTION_WORDS = /animat|\bmotion|transitions?\b|\bmorph|parallax|marquee|shimmer|typewriter|\breveals? (on|as|when|while)|particle|\bfad(e|ing)|\bflip|\bspin|\bpuls|\bglow|\bripple|scrambl|wobbl|bounc|\btilt|\bticker|kinetic|confetti|\bbeam|shader|webgl|webgpu|\bgpu\b/i;
export function isMotion({ title, description, type, category, dependencies = [], css, cssVars }, library) {
  if (["theme", "hook", "reference"].includes(type) || category === "sound") return false;
  return !!library.motion || dependencies.some(d => MOTION_PACKAGES.test(d)) || /keyframes|"animate-/.test(JSON.stringify([css, cssVars]))
    || /\breveal/i.test(title) || MOTION_WORDS.test(`${title} ${description}`);
}

// Adds the frameworks and search keywords that come from the component's library.
export function withKeywords(components) {
  const byId = Object.fromEntries(libraries.map(l => [l.id, l]));
  return components.map(c => ({ ...c, frameworks: frameworks(byId[c.library], c.id), keywords: `${COMPONENT_CATEGORIES[c.category][0]} ${byId[c.library].name} ${byId[c.library].stack.join(" ")}` }));
}

// Gives each row "added", the day we first saw it. Rows from before we kept dates have none.
export function addDates(rows, before, today) {
  const old = new Map(before.map(r => [r.id, r]));
  return rows.map(r => {
    const { added } = old.get(r.id) ?? { added: today };
    return added ? { ...r, added } : r;
  });
}

// What a new import of one library lost compared with the last one, as "name before → after". Empty means it looks normal.
export const losses = (before, after) => Object.entries({
  components: () => true,
  previews: r => r.image,
  free: r => r.tier === "free",
  descriptions: r => !/ from [^.]+\.$/.test(r.description),
}).map(([name, has]) => [name, before.filter(has).length, after.filter(has).length])
  .filter(([, was, now]) => was - now > 3 && now < was * 0.7).map(([name, was, now]) => `${name} ${was} → ${now}`);
