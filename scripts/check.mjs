// Checks every library link, plus a random sample of component pages and free install files per library.
import { libraries, loadComponents } from "./lib.mjs";

const components = loadComponents(), sample = (list, n) => [...list].sort(() => Math.random() - 0.5).slice(0, n);
const jobs = libraries.map(l => [l.id, l.url]);
for (const l of libraries) {
  const own = components.filter(c => c.library === l.id);
  for (const c of sample(own, 3)) jobs.push([c.id, c.url]);
  for (const c of sample(own.filter(c => c.tier === "free" && /^npx .* https:/.test(c.install ?? "")), 3)) jobs.push([`${c.id} (install)`, c.install.split(" ").pop()]);
}
const total = jobs.length, bad = [];
await Promise.all(Array.from({ length: 16 }, async () => {
  for (let j; (j = jobs.shift());) {
    const status = await fetch(j[1], { headers: { "user-agent": "Mozilla/5.0 (compatible; ui-library-catalog)" }, signal: AbortSignal.timeout(15_000) })
      .then(async r => { await r.body?.cancel(); return r.status; }, e => e.name);
    if (status !== 200) bad.push(`${status}  ${j[0]}  ${j[1]}`);
  }
}));
console.log(`${total - bad.length} of ${total} links OK${bad.length ? `\n${bad.join("\n")}` : ""}`);
process.exitCode = bad.length ? 1 : 0;
