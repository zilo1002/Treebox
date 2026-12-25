// 爬虫直写 Turso：抓完当天 daily.json 后直接导入后端数据库。
// 没配 TURSO_DATABASE_URL 时跳过（exit 0），靠后端仓库每天 06:40/07:00 定时同步 + 静态文件兜底。
// 配好密钥（Banyanbaum 仓库 Actions Secrets，值只填一次、永不写进代码）后这一步就是主通道。
import { readFile } from "node:fs/promises";
import { createClient } from "@libsql/client";
import { importDailyPayload } from "./importDaily.js";

const source = process.argv[2] || "public/data/daily.json";

async function loadPayload(src) {
  if (/^https?:\/\//i.test(src)) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`下载 daily.json 失败：HTTP ${res.status}`);
    return res.json();
  }
  const text = await readFile(src, "utf8");
  return JSON.parse(text);
}

try {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    console.log(JSON.stringify({ ok: false, skipped: true, step: "import:daily", reason: "database_not_configured", message: "未配置 TURSO_DATABASE_URL，跳过直写（后端定时同步兜底）" }));
  } else {
    const payload = await loadPayload(source);
    const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });
    const result = await importDailyPayload(db, payload);
    console.log(JSON.stringify({
      ok: true,
      step: "import:daily",
      source,
      date: result.date,
      inserted: result.inserted,
      cutoff: result.cutoff,
      totalsItems: payload.totals?.items ?? null,
    }));
  }
} catch (err) {
  console.error(JSON.stringify({ ok: false, step: "import:daily", error: err?.code || err?.message || String(err) }));
  process.exitCode = 1;
}
