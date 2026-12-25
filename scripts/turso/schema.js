// 同步自后端仓库 banyanbaum-Backend- 的 lib/（爬虫直写版）。改表结构时两边必须同步改。
/**
 * 数据库结构（SQLite / libSQL）。
 *
 * crawl_runs：每天一批爬虫结果的骨架。sections_json 存栏目/大类/子分类结构
 * （含 target/count/short/note），这样来源不足、0 条的子分类也能原样还原，
 * 不会因为库里没有文章就从前端菜单里消失。
 *
 * users/sessions/user_favorites：登录账号、会话和云端收藏。
 * 密码只存 scrypt 哈希，会话只存 token 的 sha256，收藏存前端整卡快照 JSON。
 *
 * articles：每篇文章一行，全文存 original 列。
 * crawl_date 是这批数据抓到的日期（daily.json 的 date），
 * published_at 是文章本身的发表日期，两者不要混用。
 */
export const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS crawl_runs (
     date TEXT PRIMARY KEY,
     generated_at TEXT NOT NULL DEFAULT '',
     timezone TEXT NOT NULL DEFAULT 'Asia/Shanghai',
     totals_json TEXT NOT NULL DEFAULT '{}',
     sections_json TEXT NOT NULL DEFAULT '[]',
     log_json TEXT,
     weekly_json TEXT,
     archive_json TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS articles (
     id TEXT PRIMARY KEY,
     title TEXT NOT NULL DEFAULT '',
     summary TEXT NOT NULL DEFAULT '',
     original TEXT NOT NULL DEFAULT '',
     excerpt_only INTEGER NOT NULL DEFAULT 0,
     truncated INTEGER NOT NULL DEFAULT 0,
     source_name TEXT NOT NULL DEFAULT '',
     source_url TEXT NOT NULL DEFAULT '',
     image_url TEXT NOT NULL DEFAULT '',
     palette_json TEXT NOT NULL DEFAULT '[]',
     published_at TEXT NOT NULL DEFAULT '',
     date_known INTEGER NOT NULL DEFAULT 1,
     age_days INTEGER,
     stale INTEGER NOT NULL DEFAULT 0,
     section_id TEXT NOT NULL DEFAULT '',
     section_name TEXT NOT NULL DEFAULT '',
     category_name TEXT NOT NULL DEFAULT '',
     subcategory_name TEXT NOT NULL DEFAULT '',
     crawl_date TEXT NOT NULL DEFAULT '',
     sort_order INTEGER NOT NULL DEFAULT 0,
     fetched_at TEXT NOT NULL DEFAULT ''
   )`,
  `CREATE INDEX IF NOT EXISTS idx_articles_crawl_section
     ON articles (crawl_date, section_id, category_name, subcategory_name, sort_order)`,
  `CREATE INDEX IF NOT EXISTS idx_articles_published
     ON articles (published_at)`,
  `CREATE INDEX IF NOT EXISTS idx_articles_source_url
     ON articles (source_url)`,
  // 账号与收藏（登录功能）。每日资讯 30 天清理只删 articles/crawl_runs 两张表，
  // 永远不碰下面三张表，所以用户收藏的文章不会因为“只留一个月”被后端删掉。
  `CREATE TABLE IF NOT EXISTS users (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     email TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT ''
   )`,
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     expires_at TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT ''
   )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS user_favorites (
     user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     items_json TEXT NOT NULL DEFAULT '[]',
     categories_json TEXT NOT NULL DEFAULT '[]',
     updated_at TEXT NOT NULL DEFAULT ''
   )`,
];

export async function ensureSchema(client) {
  for (const sql of SCHEMA_STATEMENTS) {
    await client.execute(sql);
  }
  // 旧库（本次改动前建的表）没有 weekly_json / archive_json 列，CREATE TABLE IF NOT EXISTS 不会补列，
  // 这里幂等补列：已存在就忽略 duplicate column 错误，其余错误照常抛。
  for (const col of ["weekly_json", "archive_json"]) {
    try {
      await client.execute(`ALTER TABLE crawl_runs ADD COLUMN ${col} TEXT`);
    } catch (err) {
      if (!/duplicate column/i.test(String(err?.message || err))) throw err;
    }
  }
}

export function isMissingTableError(err) {
  const msg = String(err?.message || err || "");
  return /no such table/i.test(msg);
}
