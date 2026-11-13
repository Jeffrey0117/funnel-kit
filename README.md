<p align="center">
  <img src="logo.svg" width="96" height="96" alt="funnel-kit logo">
</p>

# funnel-kit 📊

**極簡第一方轉換漏斗分析。** 一個檔、一個 SQLite、零依賴（只用 `better-sqlite3`）。
看「你的漏斗卡在哪一關」＋「訪客從哪來」，資料 100% 在你手上。

> 不用 Google Analytics（會被封、把敏感資料送 Google）、不用 Umami（要 Postgres＋部署一整個 app）。
> 一個 `require` 就開始收資料。適合任何 Node 專案，尤其自架／隱私敏感／成人站。

## 安裝（擇一）

```bash
# A. npm（從 GitHub）
npm i github:Jeffrey0117/funnel-kit

# B. shadcn 式：直接複製 index.js 進你的專案
```

只需要 `better-sqlite3`（多數 Node 專案已經有）：

```bash
npm i better-sqlite3
```

## 三步驟接上

```js
const createAnalytics = require('funnel-kit');           // 1. 建立（自己開一個 analytics.db）
const analytics = createAnalytics({ dataDir: './data' }); //    或 { dbPath: './my.db' }

analytics.track('visit', visitorId, { src: 'google' });   // 2. 在關鍵路徑埋點
analytics.track('register', userId);
analytics.track('subscribe', userId, { plan: 'pro' });

analytics.funnel([                                        // 3. 讀漏斗
  { key: 'visit',     label: '訪客', event: 'visit' },
  { key: 'register',  label: '註冊', event: 'register' },
  { key: 'subscribe', label: '訂閱', event: 'subscribe' },
], { days: 30 });
```

## API

`createAnalytics(opts)` → `{ track, funnel, stats, topMeta, timeseries, db }`

| 方法 | 說明 |
|---|---|
| `track(event, actor?, meta?)` | 記一筆事件。`actor`=去重用的 id（userId／visitorId，可空）。`meta`=選填物件。**永不 throw**。 |
| `funnel(steps, {days\|since})` | 漏斗：每一關的不重複人數 + 相對上一關轉換率 `rateFromPrev`。 |
| `stats({days\|since})` | 各事件的總次數 `total` + 不重複人數 `uniq`。 |
| `topMeta(field, {event?, days?, limit?})` | 依 `meta` 內某欄位彙總排行（如來源 `src`）。回傳 `[{key,total,uniq}]`。 |
| `timeseries(event, days)` | 單一事件的每日趨勢 `[{day,count}]`。 |
| `db` | 底層 better-sqlite3 連線（要自訂查詢時用）。 |

**去重規則**：有 `actor` → 算不重複的人；沒有 `actor`（匿名）→ 每筆算一次（pageview）。
漏斗頂端建議用匿名訪客 cookie 當 `actor`，後續步驟用登入後的 userId。

## 範例

```bash
npm run example
```

## 心法

- **埋點只埋「會影響決策」的關卡**：訪客 → 註冊 → 觀看 → 撞付費牆 → 訂閱。看到哪一關掉最多，就去優化那關。
- **來源**：在頂端事件的 `meta` 放 `src`／`refHost`，用 `topMeta('src')` 看人從哪來，決定行銷打哪。
- **不用一開始就上重工具**：這個能回答 80% 的問題；等真的需要地區地圖／即時在線，再疊 Umami（兩者不衝突）。

## License

MIT © Jeffrey0117
