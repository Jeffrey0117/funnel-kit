// ============================================================================
// funnel-kit — 極簡第一方轉換漏斗分析
// ----------------------------------------------------------------------------
// 零外部依賴（只用 better-sqlite3）、零耦合：自己開一個 SQLite 檔，
// 通用的 track / funnel / stats / topMeta / timeseries 介面。任何 Node 專案都能丟。
//
// 為什麼不用 Google Analytics / Umami：
//   - 第一方、資料 100% 在你手上，不外送、不會被平台封（成人/敏感站的痛點）
//   - 直接看「你的轉換漏斗卡在哪一關」，不是籠統的 pageview
//   - 零基建：一個檔 + 一個 .db，不用 Postgres、不用另外部署 app
//
// 用法：
//   const createAnalytics = require('funnel-kit');
//   const analytics = createAnalytics({ dataDir: './data' });   // 或 { dbPath: './x.db' }
//
//   analytics.track('visit', visitorId, { src: 'google' });     // 埋點
//   analytics.track('register', userId);
//   analytics.track('subscribe', userId, { plan: 'pro' });
//
//   analytics.funnel([                                          // 漏斗 + 各關轉換率
//     { key: 'visit',     label: '訪客',   event: 'visit' },
//     { key: 'register',  label: '註冊',   event: 'register' },
//     { key: 'subscribe', label: '訂閱',   event: 'subscribe' },
//   ], { days: 30 });
//
//   analytics.topMeta('src', { event: 'visit', days: 30 });     // 來源排行
// ============================================================================
const path = require('path');
const Database = require('better-sqlite3');

module.exports = function createAnalytics(opts = {}) {
  const dbPath = opts.dbPath || path.join(opts.dataDir || '.', 'analytics.db');
  const db = new Database(dbPath);
  try { db.pragma('journal_mode = WAL'); } catch (e) {}

  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event TEXT NOT NULL,
      actor TEXT,            -- userId 或 visitorId；去重用。匿名(無 actor)則每筆算一次(pageview)
      meta TEXT,             -- 選填 JSON
      ts TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_events_event_ts ON events(event, ts);
    CREATE INDEX IF NOT EXISTS idx_events_ts ON events(ts);
  `);

  const insert = db.prepare('INSERT INTO events (event, actor, meta, ts) VALUES (?, ?, ?, ?)');
  const uniqStmt = db.prepare('SELECT COUNT(DISTINCT COALESCE(actor, CAST(id AS TEXT))) AS n FROM events WHERE event = ? AND ts >= ?');

  const sinceIso = (o = {}) => {
    if (o.since) return o.since;
    if (o.days) return new Date(Date.now() - o.days * 86400000).toISOString();
    return '1970-01-01T00:00:00.000Z';
  };

  // 記一筆事件。永不 throw（分析不能拖垮主流程）。
  function track(event, actor, meta) {
    try {
      insert.run(String(event), actor ? String(actor) : null, meta ? JSON.stringify(meta) : null, new Date().toISOString());
    } catch (e) { /* swallow */ }
  }

  // 漏斗：每一關的不重複人數 + 相對上一關的轉換率。
  function funnel(steps, o = {}) {
    const since = sinceIso(o);
    let prev = null;
    return steps.map((s) => {
      const n = uniqStmt.get(s.event, since).n;
      const rate = prev == null ? null : (prev > 0 ? +(n / prev * 100).toFixed(1) : 0);
      prev = n;
      return { key: s.key, label: s.label, event: s.event, count: n, rateFromPrev: rate };
    });
  }

  // 各事件的總次數 + 不重複人數。
  function stats(o = {}) {
    const since = sinceIso(o);
    return db.prepare(
      'SELECT event, COUNT(*) AS total, COUNT(DISTINCT COALESCE(actor, CAST(id AS TEXT))) AS uniq FROM events WHERE ts >= ? GROUP BY event ORDER BY total DESC'
    ).all(since);
  }

  // 依 meta 內某欄位彙總排行（例如來源 src、來源網域 refHost）。回傳 [{key,total,uniq}]。
  function topMeta(field, o = {}) {
    const since = sinceIso(o);
    const limit = o.limit || 12;
    const hasEvent = !!o.event;
    const where = hasEvent ? 'event = ? AND ts >= ?' : 'ts >= ?';
    const sql =
      "SELECT COALESCE(json_extract(meta, '$.' || ?), '(unknown)') AS key, " +
      "COUNT(*) AS total, COUNT(DISTINCT COALESCE(actor, CAST(id AS TEXT))) AS uniq " +
      `FROM events WHERE ${where} GROUP BY key ORDER BY total DESC LIMIT ?`;
    const params = hasEvent ? [field, o.event, since, limit] : [field, since, limit];
    try { return db.prepare(sql).all(...params); } catch (e) { return []; }
  }

  // 單一事件的每日趨勢（近 N 天，回傳 [{day, count}]）。
  function timeseries(event, days = 14) {
    const since = new Date(Date.now() - days * 86400000).toISOString();
    return db.prepare(
      "SELECT substr(ts,1,10) AS day, COUNT(*) AS count FROM events WHERE event = ? AND ts >= ? GROUP BY day ORDER BY day"
    ).all(event, since);
  }

  return { track, funnel, stats, topMeta, timeseries, db };
};
