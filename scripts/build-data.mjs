// Собирает data/repos.json из публичных репозиториев bilarius1-tech + overrides.json.
// Закрытые репозитории не попадают никуда: берём только public и дополнительно отбрасываем private.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";

const OWNER = "bilarius1-tech";
const SELF = OWNER + ".github.io";

const headers = { Accept: "application/vnd.github+json", "User-Agent": "vaybik-showcase" };
if (process.env.GITHUB_TOKEN) headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;

async function fetchAll() {
  const out = [];
  for (let page = 1; page < 20; page++) {
    const res = await fetch("https://api.github.com/users/" + OWNER + "/repos?type=owner&per_page=100&page=" + page, { headers });
    if (!res.ok) throw new Error("GitHub API " + res.status + ": " + (await res.text()).slice(0, 200));
    const batch = await res.json();
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

const readJson = async (p, d) => (existsSync(p) ? JSON.parse(await readFile(p, "utf8")) : d);

const all = await fetchAll();
const overrides = (await readJson("overrides.json", { repos: {} })).repos || {};
const prev = await readJson("data/repos.json", { repos: [] });
const prevByName = new Map((prev.repos || []).map((r) => [r.name, r]));

const repos = all
  .filter((r) => r.private === false && r.visibility !== "private")
  .filter((r) => !r.fork && !r.archived && r.name !== SELF)
  .map((r) => {
    const o = overrides[r.name] || {};
    const proto = r.has_pages ? (r.homepage && /^https?:\/\//.test(r.homepage) ? r.homepage : "https://" + SELF + "/" + r.name + "/") : null;
    const old = prevByName.get(r.name);
    const preview = proto && old && old.preview && existsSync(old.preview) ? old.preview : null;
    return {
      name: r.name,
      title: o.title || r.name,
      description: o.description ?? r.description ?? "",
      tags: Array.isArray(o.tags) ? o.tags : [],
      hidden: o.hidden === true,
      pin: o.pin === true,
      order: typeof o.order === "number" ? o.order : null,
      updated: r.pushed_at || r.updated_at,
      repoUrl: r.html_url,
      protoUrl: proto,
      preview,
    };
  })
  .filter((r) => !r.hidden)
  .sort((a, b) => {
    if (a.pin !== b.pin) return a.pin ? -1 : 1;
    if (a.pin && b.pin) {
      const ao = a.order ?? 1e9, bo = b.order ?? 1e9;
      if (ao !== bo) return ao - bo;
    }
    return String(b.updated).localeCompare(String(a.updated));
  });

await mkdir("data", { recursive: true });
// время генерации меняем, только если изменился сам список — чтобы не было пустых коммитов каждый день
const same = JSON.stringify(prev.repos || []) === JSON.stringify(repos);
const generatedAt = same && prev.generatedAt ? prev.generatedAt : new Date().toISOString();
await writeFile("data/repos.json", JSON.stringify({ generatedAt, repos }, null, 2) + "\n");
console.log("Репозиториев в списке API: " + all.length + ", карточек: " + repos.length + ", с прототипом: " + repos.filter((r) => r.protoUrl).length);
