// 同步自后端仓库 banyanbaum-Backend- 的 lib/（爬虫直写版）。改表结构时两边必须同步改。
import { ensureSchema } from "./schema.js";

function dateMinusDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** 从 daily.json payload 里剥掉 items，得到只剩结构的骨架（给 crawl_runs 存）。 */
export function buildSkeleton(payload) {
  return (payload.sections || []).map((sec) => ({
    id: sec.id,
    name: sec.name,
    categories: (sec.categories || []).map((cat) => ({
      name: cat.name,
      subcategories: (cat.subcategories || []).map((sub) => ({
        name: sub.name,
        target: typeof sub.target === "number" ? sub.target : (sub.items || []).length,
        count: typeof sub.count === "number" ? sub.count : (sub.items || []).length,
        short: !!sub.short,
        note: sub.note || "",
      })),
    })),
  }));
}

/**
 * 把一份 daily.json payload 导入库：写 craw_runs 骨架 + 全部文章（含全文），
 * 同一天重复导入是覆盖式幂等的（先删当天旧文章再插入）。
 * 顺手清理发表日期超过 30 天的文章和批次，与前端“只收近一个月”口径一致。
 * 返回 { date, inserted, cutoff }。
 */
export async function importDailyPayload(client, payload) {
  if (!payload || !/^\d{4}-\d{2}-\d{2}$/.test(payload.date || "")) {
    throw new Error("payload.date 缺失或不是 YYYY-MM-DD，拒绝导入");
  }
  if (!Array.isArray(payload.sections)) {
    throw new Error("payload.sections 缺失或不是数组，拒绝导入");
  }
  await ensureSchema(client);

  const crawlDate = payload.date;
  const generatedAt = payload.generatedAt || "";
  const timezone = payload.timezone || "Asia/Shanghai";
  const skeleton = buildSkeleton(payload);
  const totals = payload.totals || { items: 0 };
  const cutoff = dateMinusDays(crawlDate, 30);

  const stmts = [];
  stmts.push({
    sql: `INSERT INTO crawl_runs (date, generated_at, timezone, totals_json, sections_json, log_json, weekly_json, archive_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(date) DO UPDATE SET
            generated_at=excluded.generated_at,
            timezone=excluded.timezone,
            totals_json=excluded.totals_json,
            sections_json=excluded.sections_json,
            log_json=excluded.log_json,
            weekly_json=excluded.weekly_json,
            archive_json=excluded.archive_json`,
    args: [
      crawlDate,
      generatedAt,
      timezone,
      JSON.stringify(totals),
      JSON.stringify(skeleton),
      payload.log ? JSON.stringify(payload.log) : null,
      payload.weekly ? JSON.stringify(payload.weekly) : null,
      JSON.stringify(Array.isArray(payload.archive) ? payload.archive : []),
    ],
  });
  stmts.push({ sql: "DELETE FROM articles WHERE crawl_date = ?", args: [crawlDate] });

  let inserted = 0;
  for (const sec of payload.sections) {
    for (const cat of sec.categories || []) {
      for (const sub of cat.subcategories || []) {
        let order = 0;
        for (const it of sub.items || []) {
          if (!it || !it.id || !it.sourceUrl) continue;
          stmts.push({
            sql: `INSERT INTO articles (
                    id, title, summary, original, excerpt_only, truncated,
                    source_name, source_url, image_url, palette_json,
                    published_at, date_known, age_days, stale,
                    section_id, section_name, category_name, subcategory_name,
                    crawl_date, sort_order, fetched_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                  ON CONFLICT(id) DO UPDATE SET
                    title=excluded.title, summary=excluded.summary,
                    original=excluded.original, excerpt_only=excluded.excerpt_only,
                    truncated=excluded.truncated, source_name=excluded.source_name,
                    source_url=excluded.source_url, image_url=excluded.image_url,
                    palette_json=excluded.palette_json, published_at=excluded.published_at,
                    date_known=excluded.date_known, age_days=excluded.age_days,
                    stale=excluded.stale, section_id=excluded.section_id,
                    section_name=excluded.section_name, category_name=excluded.category_name,
                    subcategory_name=excluded.subcategory_name, crawl_date=excluded.crawl_date,
                    sort_order=excluded.sort_order, fetched_at=excluded.fetched_at`,
            args: [
              it.id,
              it.title || "",
              it.summary || "",
              it.original || "",
              it.excerptOnly ? 1 : 0,
              it.truncated ? 1 : 0,
              it.sourceName || "",
              it.sourceUrl || "",
              it.imageUrl || "",
              JSON.stringify(Array.isArray(it.palette) ? it.palette : []),
              it.publishedAt || "",
              it.dateKnown === false ? 0 : 1,
              it.ageDays == null ? null : Number(it.ageDays),
              it.stale ? 1 : 0,
              sec.id || "",
              sec.name || "",
              cat.name || "",
              sub.name || "",
              crawlDate,
              order++,
              generatedAt,
            ],
          });
          inserted++;
        }
      }
    }
  }

  // 30 天滚动清理：已发表日期明确且超期的清掉，日期未知的本批新数据保留。
  stmts.push({
    sql: `DELETE FROM articles
          WHERE date_known = 1 AND published_at != '' AND published_at < ?`, args: [cutoff] });
  stmts.push({ sql: "DELETE FROM crawl_runs WHERE date < ?", args: [cutoff] });

  await client.batch(stmts, "write");
  return { date: crawlDate, inserted, cutoff };
}
