import { ALL_SKILLS, POPULAR_SKILLS, SKILL_ALIASES, SKILL_CATALOG } from "./skills-catalog";

const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^\p{L}\p{N}+#]+/gu, "");
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);
const ORDER = new Map(ALL_SKILLS.map((n, i) => [n, i]));

/** What to offer before anything is typed: the top skills of the chosen categories taken in turns, else the most popular ones. */
export function starterSkills(categoryNames: string[], n = 40) {
  const lists = categoryNames.map((c) => SKILL_CATALOG[c]).filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; lists.some((l) => i < l.length) && out.size < n; i++) for (const l of lists) if (l[i]) out.add(l[i]);
  for (const s of POPULAR_SKILLS) out.add(s);
  return [...out].slice(0, n);
}

/** Lower is better; null = no match. Exact name or other spelling, then names starting with the text, then a word starting with it, then anywhere. */
function score(name: string, q: string, qWords: string[]) {
  const n = norm(name), aliases = (SKILL_ALIASES[name] ?? []).map(norm);
  if (n === q) return 0;
  if (aliases.includes(q)) return 1;
  if (n.startsWith(q)) return 2;
  const w = words(name);
  if (qWords.length && qWords.every((x) => w.some((y) => y.startsWith(x)))) return 3;
  if (q.length >= 3 && aliases.some((a) => a.startsWith(q))) return 4;
  return q.length >= 2 && n.includes(q) ? 5 : null;
}

/** Best matches first. The site's own list comes before skills members typed in themselves; chosen categories come first among equals. */
export function searchSkills(query: string, extra: string[] = [], categoryNames: string[] = [], n = 20) {
  const q = norm(query);
  if (!q) return starterSkills(categoryNames, n);
  const qWords = words(query);
  const mine = new Set(categoryNames.flatMap((c) => SKILL_CATALOG[c] ?? []));
  const found: { name: string; key: number[] }[] = [];
  const seen = new Set<string>();
  for (const name of [...ALL_SKILLS, ...extra]) {
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const s = score(name, q, qWords), order = ORDER.get(name);
    if (s != null) found.push({ name, key: [order == null ? 1 : 0, s, mine.has(name) ? 0 : 1, order ?? 0] });
  }
  found.sort((a, b) => a.key.map((k, i) => k - b.key[i]).find((d) => d) ?? a.name.localeCompare(b.name));
  return found.slice(0, n).map((f) => f.name);
}
