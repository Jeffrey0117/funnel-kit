// 最小範例：node example.js
const createAnalytics = require('./index');

const a = createAnalytics({ dbPath: './demo-analytics.db' });

// 埋點（第 3 參數 meta 選填）
a.track('visit', 'v_1', { src: 'google' });
a.track('visit', 'v_2', { src: 'dcard' });
a.track('visit', 'v_3', { src: 'dcard' });
a.track('register', 'u_1');
a.track('subscribe', 'u_1', { plan: 'pro' });

// 漏斗 + 各關轉換率
console.log('漏斗:', a.funnel([
  { key: 'visit', label: '訪客', event: 'visit' },
  { key: 'register', label: '註冊', event: 'register' },
  { key: 'subscribe', label: '訂閱', event: 'subscribe' },
], { days: 30 }));

// 來源排行
console.log('來源:', a.topMeta('src', { event: 'visit', days: 30 }));

// 各事件統計
console.log('統計:', a.stats({ days: 30 }));
