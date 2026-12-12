// Скриншоты первых экранов прототипов (1280×800) → previews/<repo>.jpg (~640×400).
// Переснимает только если изменился updated (pushed_at) или файла нет; неудачные пробует снова при следующем запуске.
import { readFile, writeFile, mkdir, unlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import { chromium } from "playwright";

const readJson = async (p, d) => (existsSync(p) ? JSON.parse(await readFile(p, "utf8")) : d);
const data = await readJson("data/repos.json", { repos: [] });
const cache = await readJson("data/screenshots.json", {});
const force = process.env.FORCE_SCREENSHOTS === "1";
await mkdir("previews", { recursive: true });

const targets = data.repos.filter((r) => r.protoUrl);
const todo = targets.filter((r) => force || !existsSync("previews/" + r.name + ".jpg") || !cache[r.name] || cache[r.name].updated !== r.updated);
console.log("Прототипов: " + targets.length + ", снимаем: " + todo.length);

let browser = null;
if (todo.length) browser = await chromium.launch();
const failed = [];

for (const r of todo) {
  const file = "previews/" + r.name + ".jpg";
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 0.5 });
  try {
    const resp = await page.goto(r.protoUrl, { waitUntil: "load", timeout: 45000 });
    if (!resp || resp.status() >= 400) throw new Error("HTTP " + (resp ? resp.status() : "нет ответа"));
    try { await page.waitForLoadState("networkidle", { timeout: 10000 }); } catch {}
    await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
    await page.waitForTimeout(2500);
    await page.screenshot({ path: file, type: "jpeg", quality: 78 });
    cache[r.name] = { updated: r.updated, ok: true };
    console.log("ok  " + r.name);
  } catch (e) {
    failed.push(r.name);
    cache[r.name] = { updated: r.updated, ok: false, error: String(e.message || e).slice(0, 120) };
    console.log("err " + r.name + ": " + String(e.message || e).split("\n")[0]);
  } finally {
    await page.close();
  }
}
if (browser) await browser.close();

// убрать превью и записи кэша для репозиториев, которых больше нет в списке
const live = new Set(data.repos.map((r) => r.name));
for (const name of Object.keys(cache)) {
  if (!live.has(name)) {
    delete cache[name];
    if (existsSync("previews/" + name + ".jpg")) await unlink("previews/" + name + ".jpg");
  }
}
for (const r of data.repos) {
  const file = "previews/" + r.name + ".jpg";
  if (!r.protoUrl && existsSync(file)) await unlink(file);
  r.preview = r.protoUrl && existsSync(file) ? file : null;
}

await writeFile("data/repos.json", JSON.stringify(data, null, 2) + "\n");
await writeFile("data/screenshots.json", JSON.stringify(cache, null, 2) + "\n");
const withPrev = data.repos.filter((r) => r.preview).length;
console.log("С превью: " + withPrev + " из " + targets.length + (failed.length ? "; не удалось: " + failed.join(", ") : ""));
