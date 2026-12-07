'use strict';

const OIL_TYPES = ['G95', 'G91', 'E20', 'G95 Premium'];
const TYPE_CLASS = { G95: 't-g95', G91: 't-g91', E20: 't-e20', 'G95 Premium': 't-prem' };
const typeClass = (t) => TYPE_CLASS[t] || 't-other';
const KEYS = {
  setup: 'fl.setup', rows: 'fl.rows', pending: 'fl.pending', mRange: 'fl.mRange',
  demo: 'fl.demoRows', ptt: 'fl.ptt', loan: 'fl.loan', car: 'fl.car', hero: 'fl.hero', odo: 'fl.odo', carName: 'fl.carName',
  synced: 'fl.synced',
};
const PAGE_SIZE = 20;

// ข้อมูลตัวอย่าง (ใช้ตอนยังไม่ได้เชื่อม Sheet)
const DEMO_ROWS = [
  ['2024-09-28', 'G95', 35.25, 1180, 45], ['2024-10-09', 'G95', 35.65, 820, 260],
  ['2024-10-19', 'E20', 33.39, 830, 620], ['2024-10-27', 'E20', 33.69, 750, 881],
  ['2024-11-10', 'G95', 49.89, 1000, 1109], ['2024-11-23', 'G95', 35.95, 890, 1397],
  ['2024-11-30', 'G95', 36.35, 1010, 1855], ['2024-12-13', 'G95', 36.20, 825, 2166],
  ['2024-12-15', 'G95', 36.43, 1000, 2599], ['2024-12-30', 'G95', 36.42, 950, 3026],
  ['2025-01-10', 'G95', 36.16, 1020, 3501], ['2025-01-22', 'E20', 33.54, 900, 3904],
  ['2025-02-01', 'G95', 35.96, 1000, 4363], ['2025-02-06', 'E20', 33.40, 730, 4729],
  ['2025-02-08', 'E20', 33.40, 1000, 5222], ['2025-02-14', 'G95', 35.40, 950, 5706],
  ['2025-02-23', 'E20', 33.61, 850, 6153], ['2025-03-15', 'G95', 34.70, 940, 6513],
  ['2025-03-19', 'G95', 34.80, 950, 6930], ['2025-03-30', 'G95', 34.37, 940, 7366],
  ['2025-04-04', 'G95', 33.86, 920, 7809], ['2025-04-11', 'G95', 33.20, 860, 8160],
].map(([date, type, oilPrice, price, mileage]) => ({ date, type, oilPrice, price, mileage, liters: null }));

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  },
  del(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } },
};

const state = {
  setup: store.get(KEYS.setup, null),
  rows: [],
  pending: store.get(KEYS.pending, []),
  range: '365', // ค่าเริ่มต้นของกราฟ = 1 ปี
  mRange: ['6', '12', 'all'].includes(store.get(KEYS.mRange, '12')) ? store.get(KEYS.mRange, '12') : '12',
  loan: store.get(KEYS.loan, null),
  car: store.get(KEYS.car, null), // { expenses, settings } จากชีต Expenses / Car settings
  carError: null,
  hero: store.get(KEYS.hero, 0),  // ตัวเลขใหญ่หน้าแรก: 0 ระยะที่เหลือ, 1 กม./ล., 2 ฿/กม.
  year: null,
  loanError: null,
  shown: PAGE_SIZE,
  loading: false,
  animate: true, // เล่น animation กราฟในการ render ครั้งถัดไป
};
state.rows = state.setup ? store.get(KEYS.rows, []) : store.get(KEYS.demo, DEMO_ROWS);
if (!state.setup) { state.car = demoCar(); state.loan = demoLoan(); }
// v4 (#88 · 5 ธ.ค. 2026) ข้อมูลรถ/ผ่อนตัวอย่าง ใช้เฉพาะตอนยังไม่เชื่อม Google Sheet
function demoIso(days) { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function demoCar() {
  return {
    settings: { taxDue: demoIso(42), insuranceDue: demoIso(42), actDue: demoIso(42), serviceInterval: 10000, serviceMonths: 6 },
    expenses: [
      { row: 2, date: demoIso(-11), category: 'Service', amount: 2850, mileage: null, note: '' },
      { row: 3, date: demoIso(-17), category: 'Wash', amount: 180, mileage: null, note: '' },
      { row: 4, date: demoIso(-25), category: 'Toll', amount: 130, mileage: null, note: '' },
      { row: 5, date: demoIso(-33), category: 'Parking', amount: 60, mileage: null, note: '' },
      { row: 6, date: demoIso(40), category: 'Repair', amount: 5600, mileage: null, note: 'เปลี่ยนยางหน้า' },
    ],
  };
}
function demoLoan() {
  const now = new Date();
  const rows = [{ ym: '', amount: 120000, paid: true }];
  for (let k = -18; k < 42; k++) {
    const d = new Date(now.getFullYear(), now.getMonth() + k, 1);
    rows.push({ ym: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, amount: 9870, paid: k < 0 || (k === 0 && now.getDate() > 8) });
  }
  rows[0].ym = rows[1].ym;
  return { rows, dueDay: 8 };
}

/* ---------- utils ---------- */
const num = (s) => {
  const n = parseFloat(String(s ?? '').replace(/[,\s฿]/g, ''));
  return Number.isFinite(n) ? n : NaN;
};
const locale = () => (LANG === 'th' ? 'th-TH' : 'en-US');
const fmt = (n, d = 2) => Number.isFinite(n) ? n.toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
const fmtInt = (n) => Number.isFinite(n) ? Math.round(n).toLocaleString(locale()) : '–';
const mon = (d) => MONTHS[LANG][d.getMonth()];
const yearOf = (d, short = true) => {
  const y = LANG === 'th' ? d.getFullYear() + 543 : d.getFullYear();
  return short ? String(y).slice(-2) : String(y);
};
const fmtMonth = (d) => `${mon(d)} ${yearOf(d)}`;
const fmtMonthLong = (d) => `${mon(d)} ${yearOf(d, false)}`;
const fmtDate = (d) => d ? `${d.getDate()} ${mon(d)} ${yearOf(d)}` : '–';
// สูตรคำนวณย้ายไปอยู่ใน core.js (ใช้ร่วมกับ Hub) ฟังก์ชันด้านล่างส่งต่อไปที่ FuelCore
function parseDate(s) { return FuelCore.parseDate(s); }
const isoToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// ใส่ข้อความถ้ามี element (บางส่วนถูกตัดออกตอนเปลี่ยนเป็นแท็บ)
const setText = (sel, v) => { const el = $(sel); if (el) el.textContent = v; };

function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, ms);
}

/* ---------- data ---------- */
// รวมแถวจาก Sheet + แถวที่ยังรอส่ง แล้วคำนวณอัตรากินน้ำมันแบบเดียวกับสูตรใน Sheet:
// rate(n) = (Mileage(n+1) - Mileage(n)) / Liters(n+1)
function entries() { return FuelCore.entries(state.rows, state.setup ? state.pending : []); }

/* ---------- API (Google Apps Script) ---------- */
function apiGet(action) { return FuelCore.apiGet(state.setup, action); }

async function apiPost(entry) {
  const res = await fetch(state.setup.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // text/plain เพื่อเลี่ยง CORS preflight
    body: JSON.stringify({ ...entry, k: state.setup.k }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.rows;
}

// "อัปเดต 5 นาทีที่แล้ว" ข้างปุ่ม Alpha · ระหว่างซิงก์ = "กำลังอัปเดต…"
function renderSynced() {
  const el = $('#syncedAt');
  if (!el) return;
  const at = store.get(KEYS.synced, null);
  const th = (document.documentElement.lang || 'th') !== 'en';
  const m = at ? Math.round((Date.now() - at) / 60000) : null;
  const ago = m == null ? '' : m < 1 ? (th ? 'เมื่อสักครู่' : 'just now') : m < 60 ? (th ? `${m} นาทีที่แล้ว` : `${m} min ago`)
    : m < 1440 ? (th ? `${Math.round(m / 60)} ชม.ที่แล้ว` : `${Math.round(m / 60)} h ago`) : (th ? `${Math.round(m / 1440)} วันที่แล้ว` : `${Math.round(m / 1440)} d ago`);
  el.textContent = !state.setup ? '' : state.loading ? (th ? 'กำลังอัปเดต…' : 'Updating…') : at ? (th ? `อัปเดต${m < 1 ? '' : ' '}${ago}` : `Updated ${ago}`) : '';
}
setInterval(renderSynced, 30000);

async function sync({ quiet = false } = {}) {
  if (!state.setup || state.loading) return;
  state.loading = true;
  renderSynced();
  try {
    // ส่งรายการที่ค้างอยู่ก่อน
    while (state.pending.length) {
      const rows = await apiPost(state.pending[0]);
      state.pending.shift();
      store.set(KEYS.pending, state.pending);
      state.rows = rows;
    }
    // รายการเติมน้ำมัน + ผ่อนรถ + ข้อมูลรถ ยิงพร้อมกัน (เดิมรอรายการเติมก่อนแล้วค่อยยิงอีก 2 ตัว)
    const rowsP = apiGet();
    loadLoan();
    loadCar();
    state.rows = (await rowsP).rows;
    store.set(KEYS.rows, state.rows);
    store.set(KEYS.synced, Date.now());
    if (!quiet) toast(t('t.synced'));
  } catch (err) {
    console.error(err);
    toast(err.message === 'unauthorized' ? t('t.badToken') : !navigator.onLine ? t('t.offline') : t('t.syncFailed'), 3500);
  } finally {
    state.loading = false;
    state.animate = true;
    render();
    renderSynced();
  }
}

/* ---------- render ---------- */
function v4Subs() { $$('.view-head > small').forEach((el) => { el.textContent = carName(); }); }
function render({ keepHistory = false } = {}) {
  const list = entries();
  renderSubs(list);
  renderBanner();
  renderHome(list);
  renderStats(list);
  renderChart(list);
  if (!keepHistory) renderHistory(list, { reset: true });
  renderMonthly(list);
  renderLoan();
  renderCompare(list);
  renderYear(list);
  renderCare(list);
  renderAlerts(list);
  v4Subs();
  state.animate = false;
  setTimeout(syncGliders, 0);
}

function renderBanner() {
  const el = $('#banner');
  if (!state.setup) {
    el.innerHTML = `${esc(t('banner.demo'))} <button data-open="settings">${esc(t('banner.connect'))}</button>`;
    el.hidden = false;
  } else if (state.pending.length) {
    el.innerHTML = `${esc(t('banner.pending', { n: state.pending.length }))} <button id="retryBtn">${esc(t('banner.sendNow'))}</button>`;
    el.hidden = false;
  } else {
    el.hidden = true;
  }
}

// คำอธิบายใต้หัวข้อของแต่ละแท็บ
function renderSubs(list) {
  setText('#historySub', list.length ? `${t('m.fills', { n: list.length })} · ฿${fmtInt(sumBy(list, (r) => r.price))}` : '');
  const e = estimate(list);
  setText('#statsSub', e.kml ? `${t('stat.avg')} ${fmt(e.kml, 1)} ${t('unit.kml.short')}` : '');
  const urgent = reminders(list).filter((r) => r.urgent && r.due).length;
  setText('#carSub', !state.car ? '' : urgent ? t('car.soon', { n: urgent }) : t('car.ok'));
}

/* ---------- ตัวชี้วัด ---------- */
const DAY = FuelCore.DAY;
const yearAgo = FuelCore.yearAgo;

// ช่วงระหว่างการเติมแต่ละครั้ง: ระยะทาง, ลิตรที่ใช้ (= ลิตรที่เติมครั้งถัดไป), ค่าน้ำมันของช่วงนั้น
function segments(list, from = 0) { return FuelCore.segments(list, from); }
const sumBy = FuelCore.sumBy;

// ระยะวิ่งเฉลี่ยต่อวัน (1 ปีล่าสุด)
function kmPerDay(list) { return FuelCore.kmPerDay(list); }

const DEFAULT_TANK = FuelCore.DEFAULT_TANK;
const DEFAULT_CAR_NAME = 'Yaris ATIV Premium';
// ชื่อรถ: เก็บในชีต Car settings (ใช้ได้ทุกเครื่อง) และในเครื่องเป็นค่าสำรอง
const carName = () => state.car?.settings?.carName || store.get(KEYS.carName, '') || DEFAULT_CAR_NAME;
const tankLiters = () => FuelCore.tankLiters(state.car);

// เลขไมล์ที่ผู้ใช้อัปเดตเองล่าสุด (เก็บในเครื่อง + ชีต Car settings) เลือกอันที่ใหม่กว่า
function odoReading() { return FuelCore.odoReading(state.car, store.get(KEYS.odo, null)); }

// ระยะต่อถังที่ขับจริง = ค่ากลางของระยะทางระหว่างการเติม (1 ปีล่าสุด) เพราะเติมเต็มถังทุกครั้ง
// แต่ปกติแวะเติมก่อนน้ำมันหมด จึงสมจริงกว่าความจุถัง × กม./ลิตร (ใช้เป็นค่าสำรองเมื่อข้อมูลน้อย)
function typicalTankKm(list) { return FuelCore.typicalTankKm(list); }

// ระยะที่วิ่งได้อีก = ระยะต่อถังที่ขับจริง − ระยะที่วิ่งไปแล้วหลังเติม
// ระยะที่วิ่งไปแล้ว = จากเลขไมล์ที่อัปเดตไว้ (ถ้ามีหลังเติมครั้งล่าสุด) + ค่าเฉลี่ยต่อวันสำหรับวันที่เหลือ
const coreCtx = () => ({ car: state.car, odoLocal: store.get(KEYS.odo, null), t, fmtDate, fmtInt });
function estimate(list) { return FuelCore.estimate(list, coreCtx()); }

// หน้าแรก: ชื่อรุ่น การ์ดสเปก ตัวเลขใหญ่ (แตะเพื่อสลับ) และการ์ดสรุป
function carTitleHtml(name) {
  // คำสุดท้ายของชื่อที่ยาวกว่า 2 คำ (เช่น Premium) แสดงตัวบางกว่า
  const words = name.trim().split(/\s+/);
  return words.length > 2 ? `${esc(words.slice(0, -1).join(' '))} <span>${esc(words.at(-1))}</span>` : esc(name);
}

// v4 (#88 · 5 ธ.ค. 2026): ไอคอนบนการ์ดตัวเลขใหญ่แบบ mock (ระยะที่วิ่งได้ · กม./ล. · ฿/กม.) [svg, สีพื้น ic-a..d]
const HERO_SVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const HERO_IC = [
  [HERO_SVG('<path d="M4 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14M3 20h12M4 11h10"/><path d="M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/>'), 'b'],
  [HERO_SVG('<path d="M4 15a8 8 0 1 1 16 0"/><path d="M12 15l4-5"/><circle cx="12" cy="15" r="1.4"/>'), 'c'],
  [HERO_SVG('<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.9 2.5 2-1 2-2.5 2c-1.1 0-2-.4-2.5-1.2M12 6v2M12 16v2"/>'), 'a'],
  [HERO_SVG('<path d="M5 16l1.5-5.2A2 2 0 0 1 8.4 9.3h7.2a2 2 0 0 1 1.9 1.5L19 16"/><rect x="3.5" y="15" width="17" height="4.5" rx="1.5"/><circle cx="7.5" cy="17.3" r=".9"/><circle cx="16.5" cy="17.3" r=".9"/>'), 'c'],
  [HERO_SVG('<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>'), 'd'],
];

const V4IC = {
  cal: HERO_SVG('<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
  clock: HERO_SVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  trash: HERO_SVG('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
};
function v4Ring(p, size, w, inner) {
  const r = (size - w) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p || 0));
  return `<span class="v4-ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${w}" class="bg"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${w}" class="fg" stroke-dasharray="${(c * v).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><span class="in">${inner}</span></span>`;
}

function renderHome(list) {
  $('.car-title').textContent = 'Fuel';
  $('#carBrand').textContent = carName();
  const e = estimate(list);
  const avg = e.kml;
  const last = e.last;
  const ago = last ? (e.days <= 0 ? t('ago.today') : t('ago.days', { n: e.days })) : '';
  const lowFuel = e.remaining != null && e.remaining < 30;
  // v4 (#88 · 5 ธ.ค. 2026) การ์ดแบบ mock: อัตรากิน · เดือนนี้ · รถ (เลขไมล์) · ดูแลรถ
  const TH = LANG !== 'en';
  const rates = list.filter((r) => r.rate != null).slice(-8).map((r) => r.rate);
  const lastRate = rates.at(-1);
  const months = monthlyData(list);
  const cur = months.at(-1);
  const past = months.slice(-13, -1).filter((m) => m.count);
  const avgMonth = past.length ? sumBy(past, (m) => m.total) / past.length : null;
  const rem = state.car ? reminders(list).filter((r) => r.leftDays != null || r.big) : [];
  const soon = rem.slice().sort((a, b) => (a.leftDays ?? 9e9) - (b.leftDays ?? 9e9))[0];
  const urgent = rem.filter((r) => r.urgent).length;
  const spark = (pts) => {
    if (pts.length < 2) return '';
    const lo = Math.min(...pts), hi = Math.max(...pts);
    const xy = pts.map((v, k) => [(k / (pts.length - 1)) * 300, 62 - ((v - lo) / (hi - lo || 1)) * 50]);
    const d = xy.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
    return `<svg class="v4-spark" viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${d}L300,70L0,70Z"/><path class="l" d="${d}"/><circle cx="${xy.at(-1)[0]}" cy="${xy.at(-1)[1]}" r="5"/></svg>`;
  };
  const modes = [
    { ic: 0, v: 'b', status: TH ? 'อัตรากิน' : 'Efficiency', pill: lastRate && avg ? (lastRate >= avg ? (TH ? 'ดีกว่าเฉลี่ย' : 'Better') : (TH ? 'ต่ำกว่าเฉลี่ย' : 'Lower')) : '',
      // #95 ข้อ 8 (7 ธ.ค. 2026): ป้าย ดีกว่า/ต่ำกว่าเฉลี่ย พูดถึงค่าล่าสุด → เลขใหญ่ = ค่าล่าสุด · ค่าเฉลี่ยย้ายไปบรรทัดล่าง
      bad: !!(lastRate && avg && lastRate < avg),
      num: lastRate ? fmt(lastRate, 1) : avg ? fmt(avg, 1) : '–', unit: t('unit.kml'), sub: lastRate ? [`${TH ? 'ครั้งล่าสุด' : 'Last fill'}${avg ? ` · ${TH ? 'เฉลี่ย 1 ปี' : '12-mo avg'} ${fmt(avg, 1)}` : ''}`, e.costKm ? `฿${fmt(e.costKm)}/${t('unit.km')}` : ''].filter(Boolean).join(' · ')
        : `${t('hero.year')}${e.costKm ? ` · ฿${fmt(e.costKm)}/${t('unit.km')}` : ''}`, extra: spark(rates), go: 'stats' },
    { ic: 2, v: 'a', status: TH ? 'เดือนนี้' : 'This month', pill: cur ? t('m.fills', { n: cur.count }) : '',
      num: cur ? `฿${fmtInt(cur.total)}` : '฿0', unit: '', sub: avgMonth ? `${TH ? 'เฉลี่ย' : 'Average'} ฿${fmtInt(avgMonth)} ${TH ? 'ต่อเดือน' : 'a month'}` : '',
      bar: avgMonth ? (cur ? cur.total : 0) / avgMonth : null, sub2: avgMonth ? `${Math.round(((cur ? cur.total : 0) / avgMonth) * 100)}% ${TH ? 'ของเดือนปกติ' : 'of a usual month'}` : '', go: 'history' },
    { ic: 3, v: 'c', status: TH ? 'รถ' : 'Car', pill: lowFuel ? t('hero.lowPill') : e.remaining != null ? `${TH ? 'วิ่งได้อีก' : 'Range'} ~${fmtInt(e.remaining)} ${t('unit.km')}` : '', bad: lowFuel,
      num: e.odo ? `${e.reading && e.sinceReading === 0 ? '' : '~'}${fmtInt(e.odo)}` : '–', unit: t('unit.km'), sub: `${TH ? 'เลขไมล์ · แตะเพื่อแก้' : 'Odometer · tap to edit'}${last ? ` · ${TH ? 'เติมล่าสุด' : 'last fill'} ${ago}` : ''}`,
      bar: e.remaining != null && e.range ? Math.max(0, e.remaining / e.range) : null, sub2: e.remaining != null && e.range ? t('hero.fuelLeft', { pct: Math.round(Math.max(0, e.remaining / e.range) * 100) }) : '', go: 'odo' },
    { ic: 4, v: 'd', status: TH ? 'ดูแลรถ' : 'Care', pill: urgent ? `${urgent} ${TH ? 'ใกล้ครบ' : 'due'}` : '', bad: urgent > 0,
      num: soon ? esc(soon.big) : '–', unit: soon ? soon.unit : '', sub: soon ? `${soon.label}${soon.value ? ` · ${soon.value}` : ''}` : (state.setup ? t('care.sub') : t('loan.notConnected')),
      bar: soon && soon.pct != null ? soon.pct : null, sub2: rem.length > 1 ? rem.filter((r) => r !== soon).slice(0, 1).map((r) => `${r.label} ${r.due || ''}`).join('') : '', go: 'car' },
  ];
  $('#heroTrack').innerHTML = modes.map((m, i) => {
    const pct = m.bar != null ? Math.max(0, Math.min(1, m.bar)) : null;
    return `<button type="button" class="hero-slide" data-i="${i}" data-go="${m.go}">
      <span class="hero-top"><span class="c4-ic" style="background:var(--ic-${m.v})">${HERO_IC[m.ic][0]}</span><span class="hero-name">${esc(m.status)}</span>${m.pill ? `<span class="c4-pill${m.bad ? ' bad' : ''}">${esc(m.pill)}</span>` : ''}</span>
      <span class="hero-value"><span class="hero-num">${m.num}</span>${m.unit ? `<span class="hero-unit">${esc(m.unit)}</span>` : ''}</span>
      <span class="hero-sub">${esc(m.sub || '')}</span>
      ${m.extra || ''}
      ${pct != null ? `<span class="c4-seg${m.bad ? ' low' : ''}" aria-hidden="true">${Array.from({ length: 16 }, (_, k) => `<i class="${k < Math.round(pct * 16) ? 'on' : ''}"></i>`).join('')}</span>` : ''}
      ${m.sub2 ? `<span class="hero-sub sub2">${esc(m.sub2)}</span>` : ''}
    </button>`;
  }).join('');
  $('#heroDots').innerHTML = modes.map(() => '<i></i>').join('');
  $$('#heroDots i').forEach((d, i) => d.classList.toggle('on', i === state.hero));
  // การ์ดสเปก: เลขไมล์ (แตะเพื่ออัปเดต) · เติมล่าสุด · ชนิดน้ำมัน
  if (e.odo) {
    const fresh = e.reading && e.sinceReading === 0;
    $('#odoValue').textContent = `${fresh ? '' : '~'}${fmtInt(e.odo)}`;
    $('#odoNote').textContent = e.reading ? t('odo.updated', { ago: e.sinceReading <= 0 ? t('ago.today') : t('ago.days', { n: e.sinceReading }) }) : t('odo.estimated');
  }
  $('#specLast').textContent = last ? ago : '–';
  $('#specType').innerHTML = last ? `<i class="dot ${typeClass(last.type)}"></i>${esc(last.type)}` : '–';
  // การ์ดสรุป: อัตราเฉลี่ย · ราคาน้ำมันชนิดที่ใช้ล่าสุด (PTT วันนี้ ถ้ามี)
  $('#tileAvg').innerHTML = avg ? `${fmt(avg, 1)} <small>${esc(t('unit.kml.short'))}</small>` : '–';
  const type = last ? last.type : OIL_TYPES[0];
  const pp = pttPrice(type);
  const price = pp || lastPriceFor(type);
  $('#tilePriceLabel').textContent = t(pp ? 'tile.priceToday' : 'tile.priceLast', { type });
  $('#tilePrice').innerHTML = price ? `${fmt(price)} <small>฿</small>` : '–';
  // v4 (#88): การ์ด "ราคาวันนี้" แบบ mock (ราคา PTT วันนี้ · ไม่มีใช้ราคาที่จ่ายล่าสุด)
  const pr = OIL_TYPES.map((ty) => [ty, pttPrice(ty), lastPriceFor(ty)]).filter(([, a, b]) => a || b);
  $('#v4Price').innerHTML = pr.length ? `<div class="v4-list v4-price"><div class="v4-ph"><span>${LANG === 'en' ? 'Prices today' : 'ราคาวันนี้'}</span><button type="button" class="v4-del" id="v4PriceSync" aria-label="อัปเดตราคา"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5"/></svg></button></div>${pr.map(([ty, a, b]) => `<div class="v4-pr"><i class="dot ${typeClass(ty)}"></i><b>${esc(ty)}</b><span class="num">${a ? fmt(a) : '–'}</span><small>${b ? `${LANG === 'en' ? 'paid' : 'จ่าย'} ${fmt(b)}` : ''}</small></div>`).join('')}</div>` : '';
}

// ปัดตัวเลขใหญ่ซ้ายขวา: จำหน้าที่ดูล่าสุด · แตะเพื่อไปหน้าถัดไป
const heroTrack = $('#heroTrack');
// ระยะเลื่อนต่อหน้า = ความกว้างของแถบ (หน้า 100% + ช่องว่างเท่ากับ padding สองข้าง)
const heroStep = () => heroTrack.clientWidth;
let heroT;
heroTrack.addEventListener('scroll', () => {
  const i = Math.round(heroTrack.scrollLeft / Math.max(1, heroStep()));
  $$('#heroDots i').forEach((d, k) => d.classList.toggle('on', k === i));
  clearTimeout(heroT);
  heroT = setTimeout(() => { if (state.hero !== i) { state.hero = i; store.set(KEYS.hero, i); } }, 120);
}, { passive: true });
heroTrack.addEventListener('click', (e) => {
  const slide = e.target.closest('.hero-slide');
  if (!slide) return;
  const go = slide.dataset.go;
  if (go === 'odo') $('#odoBtn').click();
  else if (go) switchTab(go);
});
$('#heroDots').addEventListener('click', (e) => {
  const k = $$('#heroDots i').indexOf(e.target.closest('i'));
  if (k >= 0) heroTrack.scrollTo({ left: k * heroStep(), behavior: reduceMotion ? 'auto' : 'smooth' });
});


function inRange(list) {
  const withRate = list.filter((r) => r.rate != null && Number.isFinite(r.rate));
  if (state.range === 'all') return withRate;
  const cutoff = Date.now() - Number(state.range) * 864e5;
  return withRate.filter((r) => r.d && r.d.getTime() >= cutoff);
}

// ค่าเฉลี่ยแบบถ่วงน้ำหนัก = ระยะทางรวม / ลิตรรวม ของช่วงที่เลือก
function average(list, pts) { return FuelCore.average(list, pts); }

function renderStats(list) {
  const pts = inRange(list);
  const avg = average(list, pts);
  $('#statAvg').textContent = avg ? fmt(avg) : '–';
  const withRate = list.filter((r) => r.rate != null);
  const last = withRate[withRate.length - 1];
  $('#statLast').textContent = last ? fmt(last.rate) : '–';
  const seg = segments(list, state.range === 'all' ? 0 : Date.now() - Number(state.range) * DAY);
  $('#statCostKm').textContent = seg.length ? fmt(sumBy(seg, (x) => x.cost) / sumBy(seg, (x) => x.dist)) : '–';
}

function niceStep(v) {
  return v > 40 ? 10 : v > 10 ? 5 : v > 5 ? 2 : 1;
}

function renderChart(list) {
  const el = $('#chart');
  const pts = inRange(list);
  const types = [...new Set(pts.map((p) => p.type))];
  $('#legend').innerHTML = '';
  const W = el.clientWidth || 320, H = el.clientHeight || 240;
  const pad = { l: 34, r: 10, t: 34, b: 26 };
  const avg = average(list, pts);

  $$('#rangeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.range === state.range));

  if (pts.length < 2) {
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><text class="empty" x="${W / 2}" y="${H / 2}" text-anchor="middle">${esc(t('chart.notEnough'))}</text></svg>`;
    return;
  }

  const xs = pts.map((p) => p.mileage), ys = pts.map((p) => p.rate);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yStep = niceStep(Math.max(...ys));
  const yMin = 0, yMax = Math.ceil((Math.max(...ys) * 1.03) / yStep) * yStep;
  const X = (v) => pad.l + ((v - xMin) / (xMax - xMin || 1)) * (W - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);

  let grid = '';
  for (let v = yMin; v <= yMax; v += yStep) {
    grid += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/>`
      + `<text class="axis-label" x="${pad.l - 6}" y="${Y(v) + 4}" text-anchor="end">${+v.toFixed(1)}</text>`;
  }
  const xTicks = Math.min(4, pts.length - 1);
  for (let i = 0; i <= xTicks; i++) {
    const v = xMin + ((xMax - xMin) * i) / xTicks;
    const anchor = i === 0 ? 'start' : i === xTicks ? 'end' : 'middle';
    grid += `<text class="axis-label" x="${X(v)}" y="${H - 6}" text-anchor="${anchor}">${fmtInt(v)}</text>`;
  }

  const anim = state.animate && !reduceMotion;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.mileage).toFixed(1)},${Y(p.rate).toFixed(1)}`).join('');
  const area = `${line}L${X(xMax)},${Y(0)}L${X(xMin)},${Y(0)}Z`;
  const dots = pts.length <= 40
    ? pts.map((p, i) => `<circle class="dot${anim ? ' pop' : ''}${i === pts.length - 1 ? ' last' : ''}" style="--i:${i}" cx="${X(p.mileage)}" cy="${Y(p.rate)}" r="${i === pts.length - 1 ? 4.5 : 3}"/>`).join('') : '';
  const avgLine = avg ? `<line class="avg" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(avg)}" y2="${Y(avg)}"/>` : '';

  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('chart.rate'))}">
      <defs><linearGradient id="rateFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="fill-top-stop"/><stop offset="1" class="fill-bottom-stop"/></linearGradient></defs>
      ${grid}${avgLine}<path class="area${anim ? ' draw' : ''}" d="${area}"/><path class="line" d="${line}"/>${dots}
      <line class="cursor" y1="${pad.t}" y2="${H - pad.b}" visibility="hidden"/>
      <circle class="dot active" r="5" visibility="hidden"/>
    </svg><div class="tooltip" hidden></div>`;

  const svg = $('svg', el), tip = $('.tooltip', el);
  const cursor = $('.cursor', svg), marker = $('.dot.active', svg);
  if (anim) {
    const path = $('.line', svg);
    path.style.setProperty('--len', Math.ceil(path.getTotalLength()));
    path.classList.add('draw');
  }
  const pick = (clientX) => {
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    let best = pts[0];
    for (const p of pts) if (Math.abs(X(p.mileage) - x) < Math.abs(X(best.mileage) - x)) best = p;
    const cx = X(best.mileage), cy = Y(best.rate);
    cursor.setAttribute('x1', cx); cursor.setAttribute('x2', cx); cursor.setAttribute('visibility', 'visible');
    marker.setAttribute('cx', cx); marker.setAttribute('cy', cy); marker.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>${fmt(best.rate)}</b> ${esc(t('unit.kml.short'))} · ${esc(best.type)}<br>${fmtDate(best.d)} · ${fmtInt(best.mileage)} ${esc(t('unit.km'))}`;
    tip.hidden = false;
    const px = (cx / W) * rect.width;
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(Math.max(px, half), rect.width - half)}px`;
  };
  const hide = () => { tip.hidden = true; cursor.setAttribute('visibility', 'hidden'); marker.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointerdown', (e) => pick(e.clientX));
  svg.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') pick(e.clientX); });
  svg.addEventListener('pointerleave', hide);
}

/* ---------- ประวัติ (จัดกลุ่มตามเดือน + โหลดต่อเมื่อเลื่อนถึงท้าย) ---------- */
let historyItems = [];
let historyAll = [];
let historyAvg = null;
const PUMP_PATH = 'M4 3.5A1.5 1.5 0 0 1 5.5 2h8A1.5 1.5 0 0 1 15 3.5V20h.5a1 1 0 1 1 0 2h-12a1 1 0 1 1 0-2H4zM6.5 4.5v5h6v-5zM16.3 5.3a1 1 0 0 1 1.4 0l2.7 2.7c.4.4.6.9.6 1.4V17a2.5 2.5 0 0 1-5 0v-3.5h1.5V17a1 1 0 0 0 2 0v-5.5h-.6A1.6 1.6 0 0 1 17.3 10V8.4l-1-1a1 1 0 0 1 0-1.4z';
const WEEKDAYS = { th: ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };

function monthHeader(r) {
  const k = monthKey(r.d);
  const items = historyAll.filter((x) => x.d && monthKey(x.d) === k);
  return `<li class="h-month" data-k="${k}"><b>${fmtMonthLong(r.d)}</b><span>${esc(t('m.fills', { n: items.length }))} · ฿${fmtInt(sumBy(items, (x) => x.price))}</span></li>`;
}

function historyRow(r, i, enterIdx) {
  const prev = historyAll[historyAll.indexOf(r) + 1]; // ครั้งก่อนหน้า (รายการเรียงใหม่→เก่า)
  const dist = prev ? r.mileage - prev.mileage : null;
  const diff = r.rate != null && historyAvg ? (r.rate - historyAvg) / historyAvg : null;
  const trend = diff == null ? '' : diff >= 0.03 ? 'up' : diff <= -0.03 ? 'down' : 'flat';
  return `
    <li class="fill-item ${typeClass(r.type)}${enterIdx != null ? ' enter' : ''}" data-i="${i}" role="button" tabindex="0"${enterIdx != null ? ` style="--i:${enterIdx}"` : ''}>
      <span class="fi-icon"><svg class="ic" viewBox="0 0 24 24"><path fill-rule="evenodd" d="${PUMP_PATH}"/></svg></span>
      <span class="fi-date"><b>${r.d ? r.d.getDate() : '–'}</b><small>${r.d ? WEEKDAYS[LANG][r.d.getDay()] : ''}</small></span>
      <span class="fi-main">
        <span class="fi-top"><span class="badge ${typeClass(r.type)}" style="margin:0">${esc(r.type)}</span>${r.pending ? `<span class="badge pending">${esc(t('pending'))}</span>` : ''}<b class="fi-amount">฿${fmtInt(r.price)}</b></span>
        <span class="fi-chips">
          <span>${fmt(r.liters, 1)} ${esc(t('unit.l'))}</span>
          ${dist != null ? `<span>+${fmtInt(dist)} ${esc(t('unit.km'))}</span>` : ''}
          <span class="rate ${trend}">${r.rate != null ? `${trend === 'up' ? '▲' : trend === 'down' ? '▼' : '•'} ${fmt(r.rate, 1)} ${esc(t('unit.kml.short'))}` : esc(t('history.waitNext'))}</span>
        </span>
      </span>
    </li>`;
}

// แสดงหลายรายการ พร้อมหัวเดือนเมื่อเดือนเปลี่ยน
function historyHtml(items, startIdx, animate) {
  let html = '';
  items.forEach((r, j) => {
    const i = startIdx + j;
    const before = historyAll[i - 1];
    if (r.d && (!before || !before.d || monthKey(before.d) !== monthKey(r.d))) html += monthHeader(r);
    html += historyRow(r, i, animate && j < 14 ? j : null);
  });
  return html;
}

function renderHistory(list, { reset = false } = {}) {
  if (!reset) return;
  historyAll = [...list].reverse();
  const rated = list.filter((r) => r.rate != null && r.d && r.d.getTime() >= yearAgo());
  historyAvg = rated.length ? sumBy(rated, (r) => r.rate) / rated.length : null;
  historyItems = historyAll;
  renderHistorySummary(list);
  // การ์ดของแต่ละรอบเดือน (ใหม่ → เก่า) แยกตามปี แสดงเฉพาะรอบที่มีการเติม และรอบปัจจุบัน
  const nowK = cycleKey(new Date());
  historyMonths = monthlyData(list).reverse().filter((m) => m.count || m.k === nowK);
  const years = [...new Set(historyMonths.map((m) => m.d.getFullYear()))];
  if (!years.includes(historyYear)) historyYear = years[0] ?? null;
  const yLabel = (y) => (LANG === 'th' ? y + 543 : y);
  $('#historyYears').innerHTML = years.map((y) => `<button type="button" data-year="${y}" class="${y === historyYear ? 'active' : ''}">${yLabel(y)}</button>`).join('');
  $('#historyYears').hidden = years.length < 2;
  historyShown = CYCLES_FIRST;
  renderCycleCards(state.animate && !reduceMotion);
  renderFillList();
}

// v4 (#88): รายการเติมน้ำมันแบบ mock = การ์ดเดียว แถวละครั้ง (ไอคอน · ชนิด · วันที่ · ลิตร · กม./ล. · ราคา) · แตะ = ดูรายละเอียด
let fillShown = 30;
function renderFillList() {
  const el = $('#v4Fills');
  if (!el) return;
  const rows = historyAll.slice(0, fillShown);
  el.innerHTML = rows.length ? `<div class="v4-list">${rows.map((r, i) => `<button type="button" class="v4-li" data-fi="${i}">
      <span class="c4-ic ${typeClass(r.type)}"><svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${PUMP_PATH}"/></svg></span>
      <span class="t"><b>${esc(r.type)}${r.pending ? ` · ${esc(t('pending'))}` : ''}</b><small>${r.d ? fmtDate(r.d) : '–'} · ${fmt(r.liters, 1)} ${esc(t('unit.l'))}${r.rate != null ? ` · ${fmt(r.rate, 1)} ${esc(t('unit.kml.short'))}` : ''}</small></span>
      <span class="v">฿${fmtInt(r.price)}</span><span class="v4-del" role="button" tabindex="0" data-fdel="${i}" aria-label="ลบ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg></span></button>`).join('')}</div>
    ${historyAll.length > fillShown ? `<button type="button" class="v4-more" id="v4FillMore">${LANG === 'en' ? 'Show more' : 'ดูเพิ่ม'}</button>` : ''}`
    : `<p class="empty-state">${esc(t('history.empty'))}</p>`;
}
document.addEventListener('click', (e) => {
  const del = e.target.closest('#v4Fills [data-fdel]');
  if (del) { openDetail(historyAll[+del.dataset.fdel]); setTimeout(() => $('#deleteBtn').click(), 60); return; }
  const li = e.target.closest('#v4Fills [data-fi]');
  if (li) { openDetail(historyAll[+li.dataset.fi]); return; }
  if (e.target.closest('#v4PriceSync')) { e.target.closest('#v4PriceSync').classList.add('spin'); ptt = null; loadPtt().finally(() => render({ keepHistory: true })); return; }
  if (e.target.closest('#v4FillMore')) { fillShown += 30; renderFillList(); }
});

// ทีละ 3 รอบ: เลื่อนลงจนสุดแล้วค่อยโหลดรอบถัดไป
const CYCLES_FIRST = 3;
let historyMonths = [];
let historyYear = null;
let historyShown = CYCLES_FIRST;
const yearCycles = () => historyMonths.filter((m) => m.d.getFullYear() === historyYear);

function cycleCard(m, i, anim, top, nowK) {
  return `
    <li class="cycle-card${anim ? ' enter' : ''}" style="--i:${i}">
      <button type="button" data-k="${m.k}"${m.count ? '' : ' disabled'}>
        <span class="cc-main">
          <b>${esc(cycleName(m.k))}${m.k === nowK ? `<em>${esc(t('m.thisMonth'))}</em>` : ''}</b>
          <small>${esc(cycleRange(m.k))} · ${esc(t('m.fills', { n: m.count }))}${m.dist && m.liters ? ` · ${fmt(m.dist / m.liters, 1)} ${esc(t('unit.kml.short'))}` : ''}</small>
        </span>
        <span class="cc-amt">฿${fmtInt(m.total)}</span>
        <svg class="cc-chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>
        <span class="cc-bar"><i style="width:${(m.total / top) * 100}%"></i></span>
      </button>
    </li>`;
}

function renderCycleCards(anim, from = 0) {
  const all = yearCycles();
  const top = Math.max(1, ...historyMonths.map((m) => m.total));
  const nowK = cycleKey(new Date());
  const html = all.slice(from, historyShown).map((m, i) => cycleCard(m, i, anim, top, nowK)).join('');
  if (from) $('#history').insertAdjacentHTML('beforeend', html);
  else $('#history').innerHTML = html || `<li class="empty-state">${esc(t('history.empty'))}</li>`;
  $('#loadMore').hidden = historyShown >= all.length;
}

let loadingCycles = false;
function loadMoreCycles() {
  if (loadingCycles || historyShown >= yearCycles().length || currentTab !== 'history') return;
  loadingCycles = true;
  setTimeout(() => {
    const from = historyShown;
    historyShown += CYCLES_FIRST;
    renderCycleCards(!reduceMotion, from);
    loadingCycles = false;
  }, 450);
}
// โหลดเพิ่มเมื่อผู้ใช้เลื่อนลงจนสุดเท่านั้น (ไม่โหลดเองตอนเปิดหน้า)
$('#homeScroll').addEventListener('scroll', (e) => {
  const sc = e.currentTarget;
  if (currentTab === 'history' && !$('#loadMore').hidden && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 24) loadMoreCycles();
}, { passive: true });
$('#loadMore').addEventListener('click', loadMoreCycles);
$('#historyYears').addEventListener('click', (e) => {
  const b = e.target.closest('[data-year]');
  if (!b || +b.dataset.year === historyYear) return;
  historyYear = +b.dataset.year;
  $$('#historyYears button').forEach((x) => x.classList.toggle('active', x === b));
  historyShown = CYCLES_FIRST;
  renderCycleCards(!reduceMotion);
});

// หน้ารายการเติมน้ำมันของรอบเดือน
let monthItems = [];
function openMonth(k) {
  monthItems = historyAll.filter((r) => r.d && cycleKey(r.d) === k);
  $('#monthTitle').textContent = cycleName(k);
  $('#monthRange').textContent = cycleRange(k);
  const seg = segments(entries()).filter((x) => cycleKey(x.from.d) === k);
  const kml = seg.length ? sumBy(seg, (x) => x.dist) / sumBy(seg, (x) => x.liters) : null;
  $('#monthSum').innerHTML = `
    <div class="hs-stats">
      <div><span>${esc(t('hs.total'))}</span><b>฿${fmtInt(sumBy(monthItems, (r) => r.price))}</b></div>
      <div><span>${esc(t('unit.liters'))}</span><b>${fmt(sumBy(monthItems, (r) => r.liters), 1)}</b></div>
      <div><span>${esc(t('unit.kml.short'))}</span><b>${kml ? fmt(kml, 1) : '–'}</b></div>
    </div>`;
  $('#monthList').innerHTML = monthItems.map((r, i) => historyRow(r, i, reduceMotion ? null : Math.min(i, 13))).join('')
    || `<li class="empty-state">${esc(t('history.empty'))}</li>`;
  open('monthSheet');
}
$('#history').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-k]');
  if (b) openMonth(+b.dataset.k);
});
$('#monthList').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-i]');
  if (li) openDetail(monthItems[+li.dataset.i]);
});

// สรุปด้านบนหน้าประวัติ + กราฟเส้นเล็ก (อัตรากินน้ำมัน 20 ครั้งล่าสุด)
function renderHistorySummary(list) {
  const el = $('#historySummary');
  if (!el) return;
  const pts = list.filter((r) => r.rate != null).slice(-20);
  let spark = '';
  if (pts.length >= 3) {
    const ys = pts.map((p) => p.rate), lo = Math.min(...ys), hi = Math.max(...ys);
    const X = (i) => (i / (pts.length - 1)) * 100, Y = (v) => 34 - ((v - lo) / (hi - lo || 1)) * 30;
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.rate).toFixed(1)}`).join('');
    spark = `<div class="spark-wrap"><svg class="spark" viewBox="0 0 100 38" preserveAspectRatio="none"><defs><linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="fill-top-stop"/><stop offset="1" class="fill-bottom-stop"/></linearGradient></defs><path d="${d}L100,38L0,38Z" class="spark-area"/><path d="${d}" class="spark-line"/></svg>`
      + `<i class="spark-end" style="top:${(Y(pts.at(-1).rate) / 38) * 100}%"></i><i class="spark-sel" hidden></i><div class="tooltip spark-tip" hidden></div></div>`
      + `<div class="spark-x"><span>${fmtDate(pts[0].d)}</span><span>${fmt(pts.at(-1).rate, 1)} ${esc(t('unit.kml.short'))}</span></div>`;
  }
  el.innerHTML = `
    <div class="hs-stats">
      <div><span>${esc(t('yr.fills'))}</span><b>${list.length}</b></div>
      <div><span>${esc(t('unit.liters'))}</span><b>${fmtInt(sumBy(list, (r) => r.liters))}</b></div>
      <div><span>${esc(t('hs.total'))}</span><b>฿${fmtInt(sumBy(list, (r) => r.price))}</b></div>
    </div>
    ${spark ? `<div class="hs-spark"><span>${esc(t('hs.trend'))}</span>${spark}</div>` : ''}`;

  // แตะ/ลากบนกราฟเพื่อดูค่าแต่ละครั้ง (เหมือนกราฟหน้าสถิติ)
  const wrap = $('.spark-wrap', el);
  if (!wrap) return;
  const svg = $('.spark', wrap), tip = $('.spark-tip', wrap), sel = $('.spark-sel', wrap);
  const ys = pts.map((p) => p.rate), lo = Math.min(...ys), hi = Math.max(...ys);
  const pick = (clientX) => {
    const r = svg.getBoundingClientRect();
    const i = Math.round(Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * (pts.length - 1));
    const p = pts[i];
    const x = r.left - wrap.getBoundingClientRect().left + (i / (pts.length - 1)) * r.width;
    const y = svg.offsetTop + ((34 - ((p.rate - lo) / (hi - lo || 1)) * 30) / 38) * r.height;
    sel.style.left = `${x}px`; sel.style.top = `${y}px`; sel.hidden = false;
    tip.innerHTML = `<b>${fmt(p.rate, 1)}</b> ${esc(t('unit.kml.short'))} · ${esc(p.type)}<br>${fmtDate(p.d)}`;
    tip.hidden = false;
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(Math.max(x, half), wrap.clientWidth - half)}px`;
  };
  wrap.addEventListener('pointerdown', (e) => pick(e.clientX));
  wrap.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') pick(e.clientX); });
  wrap.addEventListener('pointerleave', () => { tip.hidden = true; sel.hidden = true; });
}


/* ---------- สรุปรายเดือน ---------- */
const monthKey = (d) => d.getFullYear() * 12 + d.getMonth();
// รอบเดือนตัดวันที่ 25: วันที่ 25 ขึ้นไปนับเป็นรอบของเดือนถัดไป (เช่น 25 ต.ค. – 24 พ.ย. = รอบ พ.ย.)
const CYCLE_DAY = 25;
const cycleKey = (d) => monthKey(d) + (d.getDate() >= CYCLE_DAY ? 1 : 0);
const cycleName = (k) => t('cycle.name', { m: fmtMonthLong(keyToDate(k)) });
const cycleShort = (k) => t('cycle.name', { m: fmtMonth(keyToDate(k)) });
function cycleRange(k) {
  const d = keyToDate(k);
  const start = new Date(d.getFullYear(), d.getMonth() - 1, CYCLE_DAY);
  const end = new Date(d.getFullYear(), d.getMonth(), CYCLE_DAY - 1);
  return `${start.getDate()} ${mon(start)} – ${end.getDate()} ${mon(end)} ${yearOf(end)}`;
}
const keyToDate = (k) => new Date(Math.floor(k / 12), k % 12, 1);

function monthlyData(list) {
  const map = new Map();
  for (const r of list) {
    if (!r.d) continue;
    const k = cycleKey(r.d);
    const m = map.get(k) || { k, total: 0, count: 0, liters: 0, dist: 0 };
    m.total += r.price; m.count += 1; m.liters += r.liters;
    map.set(k, m);
  }
  // ระยะทางของเดือน = ช่วงที่เริ่มในเดือนนั้น
  for (const sg of segments(list)) {
    const m = map.get(cycleKey(sg.from.d));
    if (m) m.dist += sg.dist;
  }
  const nowK = cycleKey(new Date());
  const keys = [...map.keys()];
  if (!keys.length) return [];
  const months = [];
  // เติมเดือนที่ไม่ได้เติมน้ำมันเป็น 0 เพื่อให้กราฟต่อเนื่อง
  for (let k = Math.min(...keys); k <= Math.max(nowK, ...keys); k++) {
    months.push({ ...(map.get(k) || { k, total: 0, count: 0, liters: 0, dist: 0 }), d: keyToDate(k) });
  }
  return months;
}

function moneyStep(max) {
  for (const s of [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000]) if (max / s <= 5) return s;
  return 50000;
}

function renderMonthly(list) {
  const months = monthlyData(list);
  const now = new Date(), nowK = cycleKey(now);
  const cur = months.find((m) => m.k === nowK);
  const max = months.reduce((a, m) => (m.total > (a?.total ?? 0) ? m : a), null);
  const yearMonths = months.filter((m) => m.d.getFullYear() === keyToDate(nowK).getFullYear() && m.k <= nowK);
  const yearTotal = yearMonths.reduce((s, m) => s + m.total, 0);
  // เฉลี่ยต่อเดือนของปีนี้ = ยอดรวมตั้งแต่ ม.ค. ÷ จำนวนเดือนที่ผ่านมา (รวมเดือนนี้)
  const avg = yearTotal / (keyToDate(nowK).getMonth() + 1);

  $('#mMax').textContent = max ? fmtInt(max.total) : '–';
  $('#mMaxLabel').textContent = max ? `${t('unit.baht')} · ${cycleShort(max.k)}` : t('unit.baht');
  $('#mNow').textContent = fmtInt(cur ? cur.total : 0);
  $('#mNowLabel').textContent = `${t('unit.baht')} · ${cycleShort(nowK)}`;
  $('#mAvg').textContent = yearTotal ? fmtInt(avg) : '–';
  $$('#mRangeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.range === state.mRange));

  let shown = months;
  if (state.mRange !== 'all') shown = months.filter((m) => m.k > nowK - Number(state.mRange) && m.k <= nowK);
  renderMonthlyChart(shown, max);

  const withData = [...months].reverse().filter((m) => m.count || m.k === nowK);
  const top = Math.max(1, ...withData.map((m) => m.total));
  const anim = state.animate && !reduceMotion;
  $('#mList').innerHTML = withData.map((m, i) => `
    <li class="m-row${anim && i < 12 ? ' enter' : ''}" data-k="${m.k}"${anim && i < 12 ? ` style="--i:${i}"` : ''} role="button" tabindex="0">
      <div class="h-main">${esc(cycleName(m.k))}${m.k === nowK ? `<span class="badge">${esc(t('m.thisMonth'))}</span>` : ''}${max && m.k === max.k ? `<span class="badge t-prem">${esc(t('m.highest'))}</span>` : ''}</div>
      <div class="h-rate">฿${fmtInt(m.total)}</div>
      <div class="h-sub">${esc(cycleRange(m.k))} · ${esc(t('m.fills', { n: m.count }))}${m.dist ? ` · ~${fmtInt(m.dist)} ${esc(t('unit.km'))}` : ''}</div>
      <div class="h-sub" style="text-align:right">${m.dist ? `฿${fmt(m.total / m.dist)}/${esc(t('unit.km'))}` : ''}</div>
      <div class="bar-mini"><i style="width:${(m.total / top) * 100}%"></i></div>
    </li>`).join('') || `<li><div class="h-sub">${esc(t('chart.empty'))}</div></li>`;
}

function renderMonthlyChart(months, maxMonth) {
  const el = $('#mChart');
  const W = el.clientWidth || 320, H = el.clientHeight || 240;
  const pad = { l: 42, r: 6, t: 34, b: 26 };
  if (!months.length || months.every((m) => !m.total)) {
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><text class="empty" x="${W / 2}" y="${H / 2}" text-anchor="middle">${esc(t('chart.empty'))}</text></svg>`;
    return;
  }
  const peak = Math.max(...months.map((m) => m.total), 1);
  const step = moneyStep(peak);
  const yMax = Math.ceil((peak * 1.05) / step) * step;
  const Y = (v) => pad.t + (1 - v / yMax) * (H - pad.t - pad.b);
  const slot = (W - pad.l - pad.r) / months.length;
  const bw = Math.max(3, Math.min(28, slot * 0.62));
  const nowK = cycleKey(new Date());

  let grid = '';
  for (let v = 0; v <= yMax; v += step) {
    grid += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/>`
      + `<text class="axis-label" x="${pad.l - 6}" y="${Y(v) + 4}" text-anchor="end">${v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v}</text>`;
  }
  const every = Math.ceil(months.length / 6);
  const anim = state.animate && !reduceMotion;
  const bars = months.map((m, i) => {
    const x = pad.l + slot * i + (slot - bw) / 2;
    const h = Math.max(m.total ? 2 : 0, Y(0) - Y(m.total));
    const cls = ['bar', m.k === nowK && 'now', maxMonth && m.k === maxMonth.k && 'max', anim && 'grow'].filter(Boolean).join(' ');
    const label = (months.length - 1 - i) % every === 0
      ? `<text class="axis-label" x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${mon(m.d)}${m.d.getMonth() === 0 || i === 0 ? yearOf(m.d) : ''}</text>` : '';
    return `<rect class="${cls}" data-i="${i}" x="${x}" y="${Y(0) - h}" width="${bw}" height="${h}" rx="${Math.min(4, bw / 3)}" style="--i:${i}"/>${label}`;
  }).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('m.chart'))}">${grid}${bars}</svg><div class="tooltip" hidden></div>`;

  const svg = $('svg', el), tip = $('.tooltip', el);
  const pick = (clientX) => {
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const i = Math.min(months.length - 1, Math.max(0, Math.floor((x - pad.l) / slot)));
    const m = months[i];
    $$('.bar', svg).forEach((b) => b.classList.toggle('sel', +b.dataset.i === i));
    tip.innerHTML = `<b>฿${fmtInt(m.total)}</b><br>${esc(cycleName(m.k))} · ${esc(t('m.fills', { n: m.count }))}`;
    tip.hidden = false;
    const px = ((pad.l + slot * (i + 0.5)) / W) * rect.width, half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(Math.max(px, half), rect.width - half)}px`;
  };
  svg.addEventListener('pointerdown', (e) => pick(e.clientX));
  svg.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') pick(e.clientX); });
  svg.addEventListener('pointerleave', () => { tip.hidden = true; $$('.bar', svg).forEach((b) => b.classList.remove('sel')); });
}

// แตะเดือนในสรุปรายเดือน → เปิดรายการของรอบนั้น
function goToMonth(k) {
  if (historyAll.some((r) => r.d && cycleKey(r.d) === k)) openMonth(k);
}
$('#mList').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-k]');
  if (li) goToMonth(+li.dataset.k);
});

/* ---------- ผ่อนรถ ---------- */
async function loadLoan() {
  if (!state.setup) return;
  try {
    const data = await apiGet('loan');
    if (!Array.isArray(data.rows) || !data.dueDay) throw new Error('needUpdate');
    state.loan = data;
    state.loanError = null;
    store.set(KEYS.loan, data);
  } catch (err) {
    console.error(err);
    // Apps Script รุ่นเก่าไม่รู้จัก action=loan จะส่งรายการเติมน้ำมันกลับมาแทน
    state.loanError = err.message === 'needUpdate' || err.message === 'no loan sheet' ? 'needUpdate' : 'failed';
  }
  if (currentTab === 'car') state.animate = true;
  renderLoan();
  state.animate = false;
}

function renderLoan() {
  const body = $('#loanBody');
  setText('#mLoan', '');
  if (!state.setup && !state.loan) { body.innerHTML = `<p class="empty-state">${esc(t('loan.notConnected'))}</p>`; return; }
  if (!state.loan) {
    body.innerHTML = `<p class="empty-state">${esc(state.loanError === 'needUpdate' ? t('loan.needUpdate') : t('loan.loading'))}</p>`;
    return;
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const { all, installment, rows, paid, total, paidAmt, down, pct, next, lastRow, dueDay, dueDate, days } = FuelCore.loanStatus(state.loan, today);
  const nowK = monthKey(new Date());
  const anim = state.animate && !reduceMotion;
  const yLabel = (y) => (LANG === 'th' ? y + 543 : y);

  setText('#mLoan', next
    ? t('menu.loan', { paid: paid.length, total: rows.length, date: fmtDate(dueDate) })
    : t('loan.done'));

  const years = new Map();
  rows.forEach((r) => {
    const y = r.d.getFullYear();
    if (!years.has(y)) years.set(y, []);
    years.get(y).push(r);
  });
  let ci = 0;
  const schedule = [...years].map(([y, list]) => `
    <div class="ln-year">
      <span class="ln-year-label">${yLabel(y)}</span>
      <div class="ln-dots">${list.map((r) => {
        const cls = [r.paid ? 'paid' : '', r.down ? 'down' : '', monthKey(r.d) === nowK ? 'now' : '', anim ? 'enter' : ''].filter(Boolean).join(' ');
        return `<span class="ln-dot ${cls}" style="--i:${ci++}" title="${fmtMonth(r.d)}"><i>${r.paid ? '✓' : ''}</i><small>${r.down ? esc(t('loan.down')) : mon(r.d)}</small></span>`;
      }).join('')}</div>
    </div>`).join('');

  const TH = LANG !== 'en';
  const ni = next ? rows.indexOf(next) : rows.length - 1;
  const show = state.loanAll ? rows : rows.slice(Math.max(0, ni - 2), ni + 3);
  body.innerHTML = `
    <section class="v4-card v4-center">
      ${v4Ring(pct, 150, 14, `<small>${TH ? 'งวดที่' : 'Paid'}</small><b class="big">${paid.length}<em>/${rows.length}</em></b>`)}
      <div class="v4-facts">
        <div><small>${esc(t('loan.paidAmount'))}</small><b>฿${fmtInt(paidAmt)}</b></div>
        <div><small>${esc(t('loan.remaining'))}</small><b>฿${fmtInt(total - paidAmt)}</b></div>
        <div><small>${esc(t('loan.monthly'))}</small><b>฿${fmtInt(installment || 0)}</b></div>
        ${down ? `<div><small>${esc(t('loan.downAmount'))}</small><b>฿${fmtInt(down)}</b></div>` : ''}
      </div>
    </section>
    <section class="v4-card">${next
      ? `<div class="v4-li flat"><span class="c4-ic warn">${V4IC.clock}</span><span class="t"><b>${esc(t('loan.next'))} · ${esc(days <= 0 ? t('loan.dueToday') : t('loan.dueIn', { n: days }))}</b><small>${fmtDate(dueDate)}${lastRow ? ` · ${esc(t('loan.finish', { m: fmtMonth(lastRow.d) }))}` : ''}</small></span></div>`
      : `<b>${esc(t('loan.done'))}</b>`}</section>
    <div class="v4-list">${show.map((r) => {
      const n = rows.indexOf(r) + 1;
      const st = r.paid ? (TH ? 'จ่ายแล้ว' : 'Paid') : r === next ? (days <= 0 ? t('loan.dueToday') : t('loan.dueIn', { n: days })) : '';
      return `<div class="v4-li"><span class="c4-ic num ${r.paid ? '' : 'blue'}">${n}</span><span class="t"><b>${fmtMonthLong(r.d)}</b></span><span class="v">฿${fmtInt(r.amount)}<small>${esc(st)}</small></span></div>`;
    }).join('')}
      <button type="button" class="v4-link pad" data-loan-all>${state.loanAll ? (TH ? 'ย่อ' : 'Show less') : (TH ? 'ดูตารางผ่อนทุกงวด' : 'See every instalment')}</button></div>
    <p class="loan-note">${esc(t('loan.autoNote'))}</p>`;
  if (anim) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $$('[data-p]', body).forEach((el) => el.style.setProperty('--p', el.dataset.p));
    }));
  }
}

/* ---------- 2. เทียบชนิดน้ำมัน ---------- */
function renderCompare(list) {
  const seg = segments(list);
  const types = OIL_TYPES.map((ty) => {
    const xs = seg.filter((x) => x.type === ty);
    if (xs.length < 2) return null;
    const dist = sumBy(xs, (x) => x.dist), liters = sumBy(xs, (x) => x.liters), cost = sumBy(xs, (x) => x.cost);
    return { ty, n: xs.length, kml: dist / liters, perL: cost / liters, perKm: cost / dist };
  }).filter(Boolean);
  const el = $('#typeCompare');
  if (!types.length) { el.innerHTML = `<p class="hint">${esc(t('chart.notEnough'))}</p>`; return; }
  const best = types.reduce((a, b) => (b.perKm < a.perKm ? b : a));
  const worst = Math.max(...types.map((x) => x.perKm));
  el.innerHTML = types.map((x) => `<div class="v4-li"><span class="t"><b>${esc(x.ty)}${x === best && types.length > 1 ? ` <span class="c4-pill">${esc(t('cmp.best'))}</span>` : ''}</b><small>${esc(t('cmp.n', { n: x.n }))} · ${fmt(x.kml, 1)} ${esc(t('unit.kml.short'))} · ฿${fmt(x.perL)}/${esc(t('unit.l'))}</small></span><span class="v">฿${fmt(x.perKm)}<small>${LANG === 'en' ? 'per km' : 'ต่อ กม.'}</small></span></div>`).join('');
  if (false) el.innerHTML = types.map((x) => `
    <div class="cmp-row ${typeClass(x.ty)}">
      <div class="cmp-head"><span class="badge ${typeClass(x.ty)}" style="margin:0">${esc(x.ty)}</span>
        ${x === best && types.length > 1 ? `<span class="cmp-best">${esc(t('cmp.best'))}</span>` : ''}
        <b>฿${fmt(x.perKm)}<small>/${esc(t('unit.km'))}</small></b></div>
      <div class="cmp-bar"><i style="width:${(x.perKm / worst) * 100}%"></i></div>
      <div class="h-sub">${fmt(x.kml)} ${esc(t('unit.kml'))} · ฿${fmt(x.perL)}/${esc(t('unit.l'))} · ${esc(t('cmp.n', { n: x.n }))}</div>
    </div>`).join('');
}

/* ---------- 4. สรุปรายปี (แบบ Year in review) ---------- */

function renderYear(list) {
  const years = [...new Set(list.filter((r) => r.d).map((r) => r.d.getFullYear()))].sort((a, b) => b - a);
  const seg = $('#yearSeg');
  if (!years.length) {
    seg.innerHTML = '';
    $('#yearBody').innerHTML = `<p class="empty-state">${esc(t('chart.empty'))}</p>`;
    setText('#mYear', '');
    return;
  }
  if (!years.includes(state.year)) state.year = years[0];
  const yLabel = (y) => (LANG === 'th' ? y + 543 : y);
  seg.innerHTML = years.slice(0, 5).map((y) => `<button type="button" data-year="${y}" class="${y === state.year ? 'active' : ''}">${yLabel(y)}</button>`).join('');
  const y = state.year;
  const inYear = list.filter((r) => r.d && r.d.getFullYear() === y);
  const before = list.filter((r) => r.d && r.d.getFullYear() < y);
  const startKm = before.length ? before[before.length - 1].mileage : inYear[0].mileage;
  const dist = inYear[inYear.length - 1].mileage - startKm;
  const fuel = sumBy(inYear, (r) => r.price);
  const liters = sumBy(inYear, (r) => r.liters);
  const segs = segments(list).filter((x) => x.from.d.getFullYear() === y);
  const kml = segs.length ? sumBy(segs, (x) => x.dist) / sumBy(segs, (x) => x.liters) : null;
  const costKm = dist > 0 ? fuel / dist : null;
  const other = (state.car?.expenses || []).filter((x) => x.date.startsWith(String(y))).reduce((acc, x) => acc + x.amount, 0);
  const byMonth = Array.from({ length: 12 }, (_, m) => sumBy(inYear.filter((r) => r.d.getMonth() === m), (r) => r.price));
  const topM = byMonth.indexOf(Math.max(...byMonth));
  const typeCount = {};
  inYear.forEach((r) => { typeCount[r.type] = (typeCount[r.type] || 0) + 1; });
  const mix = Object.entries(typeCount).sort((a, b) => b[1] - a[1]);
  const anim = state.animate && !reduceMotion;
  const tank = tankLiters();
  const tanks = liters / tank;

  // เลขไมล์แบบหน้าปัด: แต่ละหลักเป็นแถบ 0–9 ที่หมุนไปยังตัวเลขจริง
  const odoDigits = String(Math.max(0, Math.round(dist))).padStart(6, '0').split('');
  const firstReal = odoDigits.findIndex((c) => c !== '0');
  const odometer = `<div class="odo-meter">${odoDigits.map((c, i) => `
      <span class="odo-digit${i < firstReal || firstReal < 0 ? ' lead' : ''}${i === odoDigits.length - 1 ? ' last' : ''}">
        <span class="odo-strip" style="--d:${anim ? 0 : c};--i:${i}" data-d="${c}">${'0123456789'.split('').map((n) => `<b>${n}</b>`).join('')}</span>
      </span>`).join('')}<span class="odo-unit">${esc(t('unit.km'))}</span></div>`;
  // หยดน้ำมันเติมตามจำนวนถัง (เศษของถังสุดท้าย)
  const dropFill = 100 - Math.min(100, ((tanks % 1) || 1) * 100);
  const drop = `<svg class="yr-drop" viewBox="0 0 40 52"><defs><clipPath id="dropClip"><path d="M20 2C12 14 4 24 4 33a16 16 0 0 0 32 0C36 24 28 14 20 2z"/></clipPath></defs>
      <path class="drop-bg" d="M20 2C12 14 4 24 4 33a16 16 0 0 0 32 0C36 24 28 14 20 2z"/>
      <rect class="drop-fill" clip-path="url(#dropClip)" x="0" y="${(dropFill / 100) * 52}" width="40" height="52"/></svg>`;
  // หน้าปัดอัตรากินน้ำมัน (0–25 กม./ล.)
  const g = Math.min(1, (kml || 0) / 25), ang = Math.PI * (1 - g);
  const gauge = `<svg class="yr-gauge" viewBox="0 0 120 70"><path class="g-track" d="M10 62a50 50 0 0 1 100 0"/>
      <path class="g-bar" d="M10 62a50 50 0 0 1 100 0" pathLength="100" stroke-dasharray="${(g * 100).toFixed(1)} 100"/>
      <line class="g-needle" x1="60" y1="62" x2="${(60 + 40 * Math.cos(ang)).toFixed(1)}" y2="${(62 - 40 * Math.sin(ang)).toFixed(1)}"/><circle class="g-hub" cx="60" cy="62" r="5"/></svg>`;
  const maxM = Math.max(1, ...byMonth);
  const bars = `<div class="yr-bars">${byMonth.map((v, m) => `<i class="${m === topM && v ? 'top' : ''}" style="--h:${Math.max(v ? 6 : 2, (v / maxM) * 100)}%;--i:${m}" title="${MONTHS[LANG][m]}"></i>`).join('')}</div>`;
  const mixBar = `<div class="yr-mix">${mix.map(([ty, n]) => `<i class="${typeClass(ty)}" style="flex:${n}"></i>`).join('')}</div>
    <div class="yr-mix-legend">${mix.map(([ty, n]) => `<span class="${typeClass(ty)}">${esc(ty)} ${Math.round((n / inYear.length) * 100)}%</span>`).join('')}</div>`;

  $('#yearBody').innerHTML = `
    <div class="yr-hero${anim ? ' enter' : ''}">
      <span class="yr-kicker">${esc(t('yr.kicker', { car: carName() }))}</span>
      <b class="yr-year">${yLabel(y)}</b>
    </div>
    <div class="bento${anim ? ' animate' : ''}">
      <section class="b-tile b-wide b-odo" style="--i:0">
        <span class="b-label">${esc(t('yr.distance'))}</span>
        ${odometer}
        <span class="b-note">${fmtInt(startKm)} → ${fmtInt(inYear[inYear.length - 1].mileage)} ${esc(t('unit.km'))}</span>
      </section>
      <section class="b-tile" style="--i:1">
        <span class="b-label">${esc(t('yr.fills'))}</span>
        <b class="b-big">${inYear.length}<small> ${esc(t('yr.times'))}</small></b>
        <span class="b-note">${esc(t('yr.everyDays', { n: fmt(inYear.length > 1 ? (inYear[inYear.length - 1].d - inYear[0].d) / DAY / (inYear.length - 1) : 0, 0) }))}</span>
      </section>
      <section class="b-tile b-drop" style="--i:2">
        <span class="b-label">${esc(t('yr.liters'))}</span>
        <b class="b-big">${fmt(liters, 0)}<small> ${esc(t('unit.liters'))}</small></b>
        <span class="b-note">${esc(t('yr.tanks', { n: fmt(tanks, 1), l: tank }))}</span>
        ${drop}
      </section>
      <section class="b-tile b-wide" style="--i:3">
        <div class="b-row"><span class="b-label">${esc(t('yr.fuel'))}</span><span class="b-label">${esc(t('yr.topMonth'))} · ${byMonth[topM] ? `${MONTHS[LANG][topM]} ฿${fmtInt(byMonth[topM])}` : '–'}</span></div>
        <b class="b-big">฿${fmtInt(fuel)}</b>
        ${bars}
        <div class="yr-bars-x">${MONTHS[LANG].map((m) => `<span>${m.slice(0, LANG === 'th' ? 2 : 1)}</span>`).join('')}</div>
      </section>
      <section class="b-tile b-gauge" style="--i:4">
        <span class="b-label">${esc(t('yr.kml'))}</span>
        ${gauge}
        <b class="b-mid">${kml ? fmt(kml, 1) : '–'}<small> ${esc(t('unit.kml.short'))}</small></b>
      </section>
      <section class="b-tile" style="--i:5">
        <span class="b-label">${esc(t('yr.costKm'))}</span>
        <b class="b-big">${costKm ? `฿${fmt(costKm)}` : '–'}</b>
        <span class="b-note">${esc(t('yr.perKmAll', { n: dist ? fmt((fuel + other) / dist) : '–' }))}</span>
      </section>
      <section class="b-tile b-wide" style="--i:6">
        <span class="b-label">${esc(t('yr.favType'))}</span>
        ${mixBar}
      </section>
      <section class="b-tile b-wide b-total" style="--i:7">
        <div class="b-row"><span class="b-label">${esc(t('yr.total'))}</span><span class="b-label">${esc(t('yr.other'))} ฿${fmtInt(other)}</span></div>
        <b class="b-big">฿${fmtInt(fuel + other)}</b>
        <span class="b-note">${esc(t('yr.perMonth', { n: fmtInt((fuel + other) / (y === new Date().getFullYear() ? new Date().getMonth() + 1 : 12)) }))}</span>
      </section>
    </div>`;
  if (anim) {
    const roll = () => $$('.odo-strip', $('#yearBody')).forEach((el) => el.style.setProperty('--d', el.dataset.d));
    // ถ้าหน้าไม่ได้แสดงอยู่ requestAnimationFrame จะไม่ทำงาน จึงใส่ค่าจริงทันที
    if (document.visibilityState === 'hidden') roll();
    else requestAnimationFrame(() => requestAnimationFrame(roll));
  }
  const cy = new Date().getFullYear();
  const cur = list.filter((r) => r.d && r.d.getFullYear() === cy);
  setText('#mYear', cur.length ? t('menu.year', { y: yLabel(cy), n: fmtInt(sumBy(cur, (r) => r.price)) }) : '');
}
$('#yearSeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-year]');
  if (!b) return;
  state.year = +b.dataset.year;
  state.animate = true; renderYear(entries()); state.animate = false;
});

/* ---------- 6–8. ดูแลรถ: เช็กระยะ, ภาษี/ประกัน/พ.ร.บ., ค่าใช้จ่ายอื่น ---------- */
const ICON = {"wrench": "M21.7 6.3a1 1 0 0 0-1.6-.3l-2.7 2.7-2.1-.5-.5-2.1 2.7-2.7a1 1 0 0 0-.3-1.6 6 6 0 0 0-7.9 7.6L2.6 16.1a2.5 2.5 0 0 0 3.5 3.5l6.7-6.7a6 6 0 0 0 7.6-7.9z", "doc": "M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM13 3.5V8h4.5zM8 12v1.5h8V12zM8 16v1.5h6V16z", "shield": "M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z", "idcard": "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM7 8v2h10V8zM7 12v2h10v-2zM7 16v2h6v-2z", "gear": "M19.90 12.00 L22.15 12.96 L21.75 15.00 L19.30 15.02 L18.57 16.39 L17.59 17.59 L18.50 19.86 L16.77 21.01 L15.02 19.30 L13.54 19.75 L12.00 19.90 L11.04 22.15 L9.00 21.75 L8.98 19.30 L7.61 18.57 L6.41 17.59 L4.14 18.50 L2.99 16.77 L4.70 15.02 L4.25 13.54 L4.10 12.00 L1.85 11.04 L2.25 9.00 L4.70 8.98 L5.43 7.61 L6.41 6.41 L5.50 4.14 L7.23 2.99 L8.98 4.70 L10.46 4.25 L12.00 4.10 L12.96 1.85 L15.00 2.25 L15.02 4.70 L16.39 5.43 L17.59 6.41 L19.86 5.50 L21.01 7.23 L19.30 8.98 L19.75 10.46Z M15.2 12 a3.2 3.2 0 1 0 -6.4 0 a3.2 3.2 0 1 0 6.4 0z", "drop": "M12 2.5c-3.5 5-7 8.8-7 12.5a7 7 0 0 0 14 0c0-3.7-3.5-7.5-7-12.5z", "toll": "M3 21V8a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v13zM10 9.5h11.5v3H10zM2 21h8v1.5H2z", "parking": "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 7v10h2.2v-3.4h2.3a3.3 3.3 0 0 0 0-6.6zM11.2 9h2.1a1.3 1.3 0 0 1 0 2.6h-2.1z", "dots": "M5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM19 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z", "fuel": "M4 3.5A1.5 1.5 0 0 1 5.5 2h8A1.5 1.5 0 0 1 15 3.5V20h.5a1 1 0 1 1 0 2h-12a1 1 0 1 1 0-2H4zM6.5 4.5v5h6v-5zM16.3 5.3a1 1 0 0 1 1.4 0l2.7 2.7c.4.4.6.9.6 1.4V17a2.5 2.5 0 0 1-5 0v-3.5h1.5V17a1 1 0 0 0 2 0v-5.5h-.6A1.6 1.6 0 0 1 17.3 10V8.4l-1-1a1 1 0 0 1 0-1.4z", "plus": "M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z"};
const svgIc = (k) => `<svg class="ic" viewBox="0 0 24 24"><path fill-rule="evenodd" d="${ICON[k]}"/></svg>`;
const EXP_CATS = ['Service', 'Repair', 'Wash', 'Toll', 'Parking', 'Other'];
const CAT_STYLE = {
  // สีหมวดไล่จากสีเข้มไปพาสเทลของชุดสีที่เลือก (น้ำมันใช้สีเข้มสุด)
  Service: ['wrench', 'color-mix(in srgb, var(--accent) 78%, var(--pastel))'], Repair: ['gear', 'color-mix(in srgb, var(--accent) 60%, var(--pastel))'],
  Wash: ['drop', 'color-mix(in srgb, var(--accent) 44%, var(--pastel))'], Toll: ['toll', 'color-mix(in srgb, var(--accent) 30%, var(--pastel))'],
  Parking: ['parking', 'color-mix(in srgb, var(--accent) 16%, var(--pastel))'], Other: ['dots', 'var(--pastel)'],
};
const REM_STYLE = { service: ['wrench', '#ff9f0a'], taxDue: ['doc', '#0a84ff'], insuranceDue: ['shield', '#30d158'], actDue: ['idcard', '#bf5af2'] };
const { RENEWALS, DEFAULT_INTERVAL, DEFAULT_MONTHS } = FuelCore;
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function loadCar() {
  if (!state.setup) return;
  try {
    const data = await apiGet('car');
    if (!data.car) throw new Error('needUpdate');
    state.car = { expenses: data.expenses, settings: data.settings };
    state.carError = null;
    store.set(KEYS.car, state.car);
  } catch (err) {
    console.error(err);
    state.carError = err.message === 'needUpdate' ? 'needUpdate' : 'failed';
  }
  const list = entries();
  renderCare(list);
  renderAlerts(list);
  renderYear(list);
}

async function carPost(body) {
  const res = await fetch(state.setup.url, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...body, k: state.setup.k }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  state.car = { expenses: data.expenses, settings: data.settings };
  store.set(KEYS.car, state.car);
}

// สถานะการแจ้งเตือนทั้งหมด (ใช้ทั้งหน้าดูแลรถและหน้าแรก)
function reminders(list) { return FuelCore.reminders(list, coreCtx()); }

function renderCare(list) {
  const body = $('#careBody');
  if (!state.setup && !state.car) { body.innerHTML = `<p class="empty-state">${esc(t('loan.notConnected'))}</p>`; $('#expBody').innerHTML = body.innerHTML; setText('#mCare', ''); return; }
  if (!state.car) {
    body.innerHTML = `<p class="empty-state">${esc(state.carError === 'needUpdate' ? t('care.needUpdate') : t('loan.loading'))}</p>`;
    $('#expBody').innerHTML = body.innerHTML;
    setText('#mCare', state.carError === 'needUpdate' ? t('care.needUpdateShort') : '');
    return;
  }
  const rem = reminders(list);
  const urgent = rem.filter((r) => r.urgent);
  const firstDue = rem.find((r) => r.due);
  setText('#mCare', urgent.length ? urgent.map((r) => `${r.label} ${r.due}`).join(' · ')
    : firstDue ? `${firstDue.label} ${firstDue.due}` : t('care.sub'));

  const y = new Date().getFullYear();
  const exps = [...state.car.expenses].sort((a, b) => (a.date < b.date ? 1 : -1));
  const yearExp = exps.filter((x) => x.date.startsWith(String(y)));
  const fuelYear = sumBy(list.filter((r) => r.d && r.d.getFullYear() === y), (r) => r.price);
  const parts = [['__fuel', fuelYear, 'var(--accent)'], ...EXP_CATS.map((c) => [c, sumBy(yearExp.filter((x) => x.category === c), (x) => x.amount), CAT_STYLE[c][1]])].filter(([, v]) => v > 0);
  const grand = sumBy(parts, ([, v]) => v);
  const anim = state.animate && !reduceMotion;

  const svc = rem.find((r) => r.key === 'service');
  const others = rem.filter((r) => r.key !== 'service');
  const svcPct = Math.max(0, Math.min(1, svc.pct || 0));
  const row = (r) => {
    const [ik, color] = REM_STYLE[r.key] || ['doc', '#8e8e93'];
    return `
      <div class="lc-row${r.urgent ? ' urgent' : ''}" style="--c:${color}">
        <span class="lc-ic">${svgIc(ik)}</span>
        <span class="lc-text"><b>${esc(r.label)}</b><small>${esc(r.big != null ? r.value : t('rem.notSet'))}</small></span>
        ${r.renew ? `<button class="lc-renew" data-renew="${r.key}">${esc(t('rem.renewed'))}</button>` : ''}
        ${r.big != null ? `<span class="lc-due">${r.overdue ? '−' : ''}${esc(r.big)}<small> ${esc(r.unit)}</small></span>` : ''}
      </div>`;
  };

  const TH = LANG !== 'en';
  const today0 = new Date(); today0.setHours(0, 0, 0, 0);
  const upcoming = exps.filter((x) => { const d = parseDate(x.date); return d && d > today0; }).reverse();
  const remRow = (r) => {
    const [ik] = REM_STYLE[r.key] || ['doc'];
    const p = r.pct != null ? Math.max(0, Math.min(1, r.pct)) : null;
    return `<div class="v4-li">
      <span class="c4-ic ${r.urgent ? 'warn' : ''}">${svgIc(ik)}</span>
      <span class="t"><b>${esc(r.label)}</b><small>${esc(r.big != null ? r.value : t('rem.notSet'))}</small>${p != null ? `<span class="v4-trk"><i style="width:${(p * 100).toFixed(1)}%"></i></span>` : ''}</span>
      ${r.renew ? `<button class="v4-mini" data-renew="${r.key}">${esc(t('rem.renewed'))}</button>` : ''}
      ${r.big != null ? `<span class="c4-pill ${r.urgent ? 'bad' : ''}">${r.overdue ? '−' : ''}${esc(r.big)} ${esc(r.unit)}</span>` : ''}
    </div>`;
  };
  const fuelShare = grand ? fuelYear / grand : 0;
  body.innerHTML = `
    <section class="v4-card">
      <div class="v4-hrow"><b>${TH ? 'การแจ้งเตือน' : 'Reminders'}</b><button class="v4-link" data-open="careSettings">${esc(t('rem.edit'))}</button></div>
      ${rem.map(remRow).join('')}
    </section>
    <section class="v4-card">
      <b class="v4-h">${esc(t('care.costYear', { y: LANG === 'th' ? y + 543 : y }))}</b>
      <div class="v4-ringrow">${v4Ring(fuelShare, 96, 11, `<b>฿${grand >= 1000 ? `${fmt(grand / 1000, 1)}k` : fmtInt(grand)}</b><small>${TH ? 'ทั้งปี' : 'this year'}</small>`)}
        <div class="v4-lg">${parts.map(([k, v, c]) => `<div><i style="background:${c}"></i><span>${esc(k === '__fuel' ? t('care.fuel') : t(`cat.${k}`))}</span><b>฿${fmtInt(v)}</b></div>`).join('') || `<small>${esc(t('care.empty'))}</small>`}</div></div>
    </section>
    ${upcoming.length ? `<section class="v4-card"><b class="v4-h">${TH ? 'นัดล่วงหน้า' : 'Coming up'}</b>
      ${upcoming.map((x) => { const d = parseDate(x.date); return `<div class="v4-li"><span class="c4-ic blue">${V4IC.cal}</span><span class="t"><b>${esc(x.note || t(`cat.${x.category}`))}</b><small>${d ? fmtDate(d) : ''} · ${TH ? 'ประมาณ' : 'about'} ฿${fmtInt(x.amount)}</small></span></div>`; }).join('')}</section>` : ''}
`;
  $('#expBody').innerHTML = exps.length ? `<div class="v4-list">${exps.map((x) => {
      const [ik] = CAT_STYLE[x.category] || CAT_STYLE.Other;
      const d = parseDate(x.date);
      const up = d && d > today0;
      return `<div class="v4-li"><span class="c4-ic blue">${svgIc(ik)}</span>
        <span class="t"><b>${esc(x.note || t(`cat.${x.category}`))}</b><small>${d ? fmtDate(d) : '–'}${x.note ? ` · ${esc(t(`cat.${x.category}`))}` : ''}${x.mileage ? ` · ${fmtInt(x.mileage)} ${esc(t('unit.km'))}` : ''}${up ? ` · ${esc(t('care.upcoming'))}` : ''}</small></span>
        <span class="v">฿${fmtInt(x.amount)}</span>
        <button type="button" class="v4-del" data-exp="${x.row}" aria-label="${esc(t('exp.delete') || 'ลบ')}">${V4IC.trash}</button></div>`;
    }).join('')}</div>` : `<p class="empty-state">${esc(t('care.empty'))}</p>`;
}

async function onCareClick(e) {
  const renew = e.target.closest('[data-renew]');
  if (renew && !state.setup) { toast(t('t.notConnected')); return; }
  if (renew) {
    const k = renew.dataset.renew;
    const d = parseDate(state.car.settings[k]);
    if (!d) return;
    const next = new Date(d.getFullYear() + 1, d.getMonth(), d.getDate());
    try { await carPost({ action: 'setSettings', settings: { [k]: toIso(next) } }); toast(t('t.saved')); }
    catch { toast(t('t.syncFailed')); }
    render({ keepHistory: true });
    return;
  }
  const li = e.target.closest('[data-exp]');
  if (!li) return;
  if (!state.setup) { toast(t('t.notConnected')); return; }
  const x = state.car.expenses.find((ex) => ex.row === +li.dataset.exp);
  if (!x || !confirm(t('exp.confirmDelete', { cat: t(`cat.${x.category}`), amount: fmtInt(x.amount) }))) return;
  try { await carPost({ action: 'deleteExpense', row: x.row, amount: x.amount }); toast(t('t.deletedSheet')); }
  catch (err) { toast(err.message === 'mismatch' ? t('t.changed') : t('t.deleteFailed')); loadCar(); }
  render({ keepHistory: true });
}
$('#careBody').addEventListener('click', onCareClick);
$('#loanBody').addEventListener('click', (e) => { if (e.target.closest('[data-loan-all]')) { state.loanAll = !state.loanAll; renderLoan(); } });
$('#expBody').addEventListener('click', onCareClick);

// ฟอร์มค่าใช้จ่ายอื่น
const expForm = $('#expForm');
let expCat = 'Service';
function initExpenseForm() {
  expForm.reset();
  expForm.date.value = isoToday();
  const e = estimate(entries());
  expForm.mileage.placeholder = e.odo ? fmtInt(e.odo) : '';
  $('#catChips').innerHTML = EXP_CATS.map((c) => `<button type="button" class="type-pill chip" data-cat="${c}" style="--t:${CAT_STYLE[c][1]}"><i></i>${esc(t(`cat.${c}`))}</button>`).join('');
  fitAmount(expForm.amount);
  setExpCat('Service');
  setTimeout(() => expForm.amount.focus(), 450);
}
function setExpCat(c) {
  expCat = c;
  $$('#catChips .chip').forEach((b) => b.classList.toggle('active', b.dataset.cat === c));
  $('#expMileageHint').textContent = c === 'Service' ? t('exp.mileageService') : t('exp.mileageOptional');
  updateExpForm();
}
function updateExpForm() {
  const amount = num(expForm.amount.value), km = num(expForm.mileage.value);
  $('#expSaveBtn').disabled = !(expForm.date.value && Number.isFinite(amount) && amount >= 0 && (!expForm.mileage.value || km > 0));
}
$('#catChips').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) setExpCat(b.dataset.cat); });
expForm.addEventListener('input', (e) => { if (e.target.name === 'amount') fitAmount(e.target); updateExpForm(); });
expForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.setup) { toast(t('t.notConnected')); return; }
  const km = num(expForm.mileage.value);
  const body = { action: 'addExpense', date: expForm.date.value, category: expCat, amount: num(expForm.amount.value),
    mileage: Number.isFinite(km) ? km : null, note: expForm.note.value.trim() };
  closeTop();
  toast(t('t.saving'));
  try { await carPost(body); toast(t('t.saved')); }
  catch (err) { console.error(err); toast(t('t.syncFailed'), 3500); }
  state.animate = currentTab === 'car';
  render({ keepHistory: true });
});

// ฟอร์มตั้งค่าการแจ้งเตือน
const remForm = $('#remForm');
function initRemForm() {
  const st = state.car?.settings || {};
  remForm.serviceInterval.value = st.serviceInterval || DEFAULT_INTERVAL;
  remForm.tankL.value = st.tankL || DEFAULT_TANK;
  remForm.serviceMonths.value = st.serviceMonths || DEFAULT_MONTHS;
  remForm.lastServiceDate.value = st.lastServiceDate || '';
  remForm.lastServiceKm.value = st.lastServiceKm || '';
  for (const [k] of RENEWALS) remForm[k].value = st[k] || '';
}
remForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.setup) { toast(t('t.notConnected')); return; }
  const lastKm = num(remForm.lastServiceKm.value);
  const settings = {
    serviceInterval: String(num(remForm.serviceInterval.value) || DEFAULT_INTERVAL),
    tankL: String(num(remForm.tankL.value) || DEFAULT_TANK),
    serviceMonths: String(num(remForm.serviceMonths.value) || DEFAULT_MONTHS),
    lastServiceDate: remForm.lastServiceDate.value || '',
    lastServiceKm: Number.isFinite(lastKm) ? String(lastKm) : '',
  };
  for (const [k] of RENEWALS) settings[k] = remForm[k].value || '';
  closeTop();
  try { await carPost({ action: 'setSettings', settings }); toast(t('t.saved')); }
  catch (err) { console.error(err); toast(t('t.syncFailed'), 3500); }
  render({ keepHistory: true });
});

/* ---------- 5. การแจ้งเตือนบนหน้าแรก ---------- */
function renderAlerts(list) {
  const items = [];
  const rated = list.filter((r) => r.rate != null);
  const lastRated = rated[rated.length - 1];
  if (lastRated && lastRated.low) {
    const base = sumBy(rated, (r) => r.rate) / rated.length;
    items.push({ ic: null, text: t('alert.low', { pct: Math.round((1 - lastRated.rate / base) * 100) }), open: 'economy' });
  }
  for (const r of reminders(list)) if (r.urgent && r.due) items.push({ ic: (REM_STYLE[r.key] || ['doc'])[0], text: `${r.label} · ${r.due}`, open: 'care' });
  // v4 (#88): การ์ดเดียวแบบ mock "มี N เรื่องใกล้ครบ" · แตะ = ไปหน้าเรื่องแรก
  const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
  $('#alerts').innerHTML = items.length ? `<button class="alert v4-alert" data-open="${items[0].open}"><span class="c4-ic warn">${BELL}</span><span class="t"><b>${items.length > 1 ? esc(LANG === 'en' ? `${items.length} things due soon` : `มี ${items.length} เรื่องใกล้ครบ`) : esc(items[0].text)}</b>${items.length > 1 ? `<small>${esc(items.map((x) => x.text).join(' · '))}</small>` : ''}</span><svg class="chev4" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>` : '';
}


/* ---------- อัปเดตเลขไมล์ด่วน ---------- */
function initOdo() {
  const list = entries();
  const e = estimate(list);
  const inp = $('#odoInput');
  inp.value = '';
  inp.placeholder = e.odo ? String(Math.round(e.odo)) : '';
  $('#odoHint').textContent = e.last ? t('odo.hint', { km: fmtInt(e.last.mileage), date: fmtDate(e.last.d) }) : '';
  $('#odoHint').className = 'hint';
  $('#odoSave').disabled = true;
  setTimeout(() => inp.focus(), 350);
}
$('#odoInput').addEventListener('input', () => {
  const km = num($('#odoInput').value);
  const last = entries().at(-1);
  const ok = km > 0 && (!last || km >= last.mileage);
  $('#odoSave').disabled = !ok;
  if (km > 0 && last && km < last.mileage) {
    $('#odoHint').textContent = t('odo.tooLow', { km: fmtInt(last.mileage) });
    $('#odoHint').className = 'hint bad';
  } else if (last) {
    $('#odoHint').textContent = t('odo.hint', { km: fmtInt(last.mileage), date: fmtDate(last.d) });
    $('#odoHint').className = 'hint';
  }
});
$('#odoForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const km = num($('#odoInput').value);
  if (!(km > 0)) return;
  const reading = { km, date: isoToday() };
  store.set(KEYS.odo, reading);
  closeTop();
  render({ keepHistory: true });
  toast(t('odo.saved'));
  // เก็บลงชีตด้วย (ถ้า Apps Script รองรับ) เพื่อให้ใช้ได้ทุกเครื่อง
  if (state.setup && state.car) {
    try { await carPost({ action: 'setSettings', settings: { odoKm: String(km), odoDate: reading.date } }); }
    catch (err) { console.error(err); }
  }
});
$('#odoBtn').addEventListener('click', () => open('odoSheet'));

/* ---------- หน้าซ้อน (stack): หน้าย่อย / ฟอร์ม / ตั้งค่า ---------- */
const stack = [];
const isOpen = (id) => stack.some((sh) => sh.id === id);
const topSheet = () => stack[stack.length - 1] || null;

// หน้าที่ต้อง render ใหม่ตอนเปิด (ให้กราฟได้ขนาดจริงและเล่น animation)
const ON_OPEN = {
  form: () => initForm(),
  settings: () => initSettings(),
  prices: () => renderPrices(),
  monthSheet: () => {},
  expenseForm: () => initExpenseForm(),
  careSettings: () => initRemForm(),
  odoSheet: () => initOdo(),
};

// หน้าเดิมที่ตอนนี้อยู่ในแท็บ (ลิงก์ data-open เก่า เช่นจากแถบเตือน)
const TAB_OF = { economy: 'stats', historyPage: 'history', monthly: 'stats', yearPage: 'stats', care: 'car', loan: 'car' };

/* ---------- แท็บย่อยด้านบนของแต่ละหน้า ---------- */
function showPane(bar, name) {
  $$('button', bar).forEach((b) => b.classList.toggle('active', b.dataset.pane === name));
  const view = bar.closest('.view');
  $$(':scope > .pane', view).forEach((p) => {
    const on = p.dataset.pane === name;
    if (on && p.hidden) { p.hidden = false; p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); }
    else if (!on) p.hidden = true;
  });
  syncGliders();
  // กราฟต้องวาดตอนมองเห็นจึงได้ขนาดจริง
  state.animate = true;
  if (name === 'rate') { const l = entries(); renderStats(l); renderChart(l); renderCompare(l); }
  if (name === 'monthly') renderMonthly(entries());
  if (name === 'yearly') renderYear(entries());
  if (name === 'loan') renderLoan();
  state.animate = false;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.subtabs [data-pane]');
  if (b) showPane(b.closest('.subtabs'), b.dataset.pane);
});

/* ---------- ตัวเลือกที่เลื่อนได้ (แบบเดียวกับแถบเมนู) ---------- */
function syncGliders() {
  $$('.glide').forEach((c) => {
    let g = $(':scope > .seg-glider', c);
    if (!g) { g = document.createElement('i'); g.className = 'seg-glider'; g.setAttribute('aria-hidden', 'true'); c.prepend(g); }
    const b = $(':scope > button.active', c);
    if (!b || !c.offsetWidth) { g.style.opacity = b ? g.style.opacity : '0'; return; }
    const first = !g.dataset.placed;
    if (first) g.style.transition = 'none';
    g.style.opacity = '1';
    g.style.width = `${b.offsetWidth}px`;
    g.style.transform = `translateX(${b.offsetLeft}px)`;
    if (first) { void g.offsetWidth; g.style.transition = ''; g.dataset.placed = '1'; }
  });
}
// หลังกดตัวเลือกใด ๆ ให้แถบเลื่อนตาม (ปุ่ม active ถูกเปลี่ยนโดยโค้ดของแต่ละส่วน)
document.addEventListener('click', () => setTimeout(syncGliders, 0));
let segDrag = null;
document.addEventListener('pointerdown', (e) => {
  const c = e.target.closest('.glide');
  if (!c) return;
  segDrag = { c, x: e.clientX, id: e.pointerId, started: false };
});
document.addEventListener('pointermove', (e) => {
  if (!segDrag || e.pointerId !== segDrag.id) return;
  const { c } = segDrag;
  if (!segDrag.started) {
    if (Math.abs(e.clientX - segDrag.x) < 6) return;
    segDrag.started = true;
    c.classList.add('dragging');
  }
  const g = $(':scope > .seg-glider', c);
  if (!g) return;
  const rect = c.getBoundingClientRect();
  const w = g.offsetWidth;
  g.style.transform = `translateX(${Math.max(3, Math.min(rect.width - w - 3, e.clientX - rect.left - w / 2))}px)`;
  const btns = $$(':scope > button', c);
  const over = btns.reduce((best, b) => {
    const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - e.clientX);
    return !best || d < best.d ? { b, d } : best;
  }, null);
  btns.forEach((b) => b.classList.toggle('over', b === over.b));
});
const endSegDrag = () => {
  if (!segDrag) return;
  const { c, started } = segDrag;
  segDrag = null;
  if (!started) return;
  c.classList.remove('dragging');
  const over = $(':scope > button.over', c);
  $$(':scope > button', c).forEach((b) => b.classList.remove('over'));
  // กันไม่ให้ click ที่ตามมาหลังลากไปกดปุ่มที่นิ้วเริ่มแตะ
  c.dataset.dragged = '1';
  setTimeout(() => { delete c.dataset.dragged; }, 50);
  if (over && !over.classList.contains('active')) over.click();
  else syncGliders();
};
document.addEventListener('pointerup', endSegDrag);
document.addEventListener('pointercancel', endSegDrag);
document.addEventListener('click', (e) => {
  const c = e.target.closest('.glide');
  if (c && c.dataset.dragged && e.isTrusted) { e.stopPropagation(); e.preventDefault(); }
}, true);

/* ---------- แท็บ ---------- */
let currentTab = 'home';
const TABS = ['home', 'history', 'stats', 'car'];
const TAB_RENDER = {
  history: () => renderHistory(entries(), { reset: true }),
  stats: () => { const bar = $('.subtabs[data-sub="stats"]'); showPane(bar, $('button.active', bar).dataset.pane); },
  car: () => { renderCare(entries()); const bar = $('.subtabs[data-sub="car"]'); showPane(bar, $('button.active', bar).dataset.pane); },
};
function switchTab(id) {
  const scroller = $('#homeScroll');
  if (id === currentTab) { scroller.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
  const dir = TABS.indexOf(id) > TABS.indexOf(currentTab) ? 1 : -1;
  currentTab = id;
  $$('.view').forEach((v) => { v.hidden = v.id !== `view-${id}`; });
  $$('#tabs [data-tab]').forEach((b) => {
    const on = b.dataset.tab === id;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  placeGlider();
  scroller.scrollTop = 0;
  const view = $(`#view-${id}`);
  view.style.setProperty('--dir', dir);
  view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
  state.animate = true;
  TAB_RENDER[id]?.();
  state.animate = false;
  syncGliders();
}
// แถบไฮไลท์แบบหยดกระจก: เลื่อนไปที่แท็บที่เลือก ลากด้วยนิ้วได้ ปล่อยแล้วไปแท็บที่อยู่ใต้นิ้ว
const tabsEl = $('#tabs');
const glider = $('#tabGlider');
function placeGlider() {
  const b = $('#tabs button.active');
  if (!b) return;
  glider.style.width = `${b.offsetWidth}px`;
  glider.style.transform = `translateX(${b.offsetLeft}px)`;
}
let navDrag = null;
let navDragged = false;
tabsEl.addEventListener('pointerdown', (e) => {
  navDragged = false;
  navDrag = { x: e.clientX, id: e.pointerId, started: false };
});
tabsEl.addEventListener('pointermove', (e) => {
  if (!navDrag || e.pointerId !== navDrag.id) return;
  if (!navDrag.started) {
    if (Math.abs(e.clientX - navDrag.x) < 6) return;
    navDrag.started = true;
    navDragged = true;
    try { tabsEl.setPointerCapture(e.pointerId); } catch { /* pointer ไม่อยู่แล้ว */ }
    tabsEl.classList.add('dragging');
  }
  const rect = tabsEl.getBoundingClientRect();
  const w = glider.offsetWidth;
  const x = Math.max(5, Math.min(rect.width - w - 5, e.clientX - rect.left - w / 2));
  glider.style.transform = `translateX(${x}px)`;
  const over = $$('#tabs [data-tab]').reduce((best, b) => {
    const c = b.getBoundingClientRect(), d = Math.abs(c.left + c.width / 2 - e.clientX);
    return !best || d < best.d ? { b, d } : best;
  }, null);
  $$('#tabs [data-tab]').forEach((b) => b.classList.toggle('over', b === over.b));
});
const endNavDrag = (e) => {
  if (!navDrag) return;
  const started = navDrag.started;
  navDrag = null;
  if (!started) return;
  tabsEl.classList.remove('dragging');
  const over = $('#tabs .over');
  $$('#tabs [data-tab]').forEach((b) => b.classList.remove('over'));
  if (over && over.dataset.tab !== currentTab) switchTab(over.dataset.tab);
  else placeGlider();
};
tabsEl.addEventListener('pointerup', endNavDrag);
tabsEl.addEventListener('pointercancel', endNavDrag);
tabsEl.addEventListener('click', (e) => {
  if (navDragged) { navDragged = false; return; }
  const b = e.target.closest('[data-tab]');
  if (b) switchTab(b.dataset.tab);
});

const usesBackdrop = (sheet) => sheet.classList.contains('sheet-bottom') || sheet.classList.contains('fill-sheet');

function open(id) {
  if (TAB_OF[id]) { closeSheets(); switchTab(TAB_OF[id]); return; }
  const sheet = $(`#${id}`);
  if (!sheet || isOpen(id)) return;
  const below = topSheet();
  sheet.scrollTop = 0;
  sheet.classList.remove('closing', 'covered', 'uncovered');
  sheet.hidden = false;
  sheet.style.zIndex = 10 + stack.length * 2;
  ON_OPEN[id]?.();
  syncGliders();
  sheet.classList.add('opening');
  if (sheet.classList.contains('sheet-push')) {
    const el = below || $('.shell');
    el.style.transform = ''; el.style.opacity = ''; delete el.dataset.inline;
    el.classList.remove('unpushed', 'uncovered');
    el.classList.add(below ? 'covered' : 'pushed');
  }
  if (usesBackdrop(sheet)) {
    const bd = $('#backdrop');
    clearTimeout(bd.hideT);
    bd.style.zIndex = 9 + stack.length * 2;
    bd.classList.remove('closing');
    bd.hidden = false;
  }
  stack.push(sheet);
}

function closeTop({ instant = false } = {}) {
  const sheet = stack.pop();
  if (!sheet) return;
  document.activeElement?.blur?.();
  const below = topSheet();
  if (instant) {
    // ปิดหลังจากปัดย้อนกลับ/ปัดลง: animation ทำไปแล้วด้วยนิ้ว
    if (usesBackdrop(sheet)) {
      const bd = $('#backdrop');
      clearTimeout(bd.hideT);
      bd.classList.add('closing');
      bd.hideT = setTimeout(() => { bd.hidden = true; bd.classList.remove('closing'); bd.style.opacity = ''; }, 250);
    }
    sheet.hidden = true;
    sheet.style.transform = '';
    sheet.classList.remove('opening', 'closing');
    const el = below || $('.shell');
    el.classList.remove('covered', 'pushed', 'uncovered', 'unpushed');
    delete el.dataset.inline;
    return;
  }
  if (sheet.classList.contains('sheet-push')) {
    const el = below || $('.shell');
    if (el.dataset.inline) {
      // หน้าด้านหลังถูกจัดตำแหน่งด้วย inline style (หลังปัดไม่สุด) → เลื่อนกลับด้วย transition
      el.style.transition = 'transform .32s ease-in, opacity .32s ease-in';
      el.style.transform = '';
      el.style.opacity = '';
      setTimeout(() => { el.style.transition = ''; delete el.dataset.inline; }, 340);
    } else if (el.classList.contains('covered') || el.classList.contains('pushed')) {
      el.classList.remove('covered', 'pushed');
      el.classList.add(below ? 'uncovered' : 'unpushed');
      setTimeout(() => el.classList.remove('uncovered', 'unpushed'), 330);
    }
  }
  if (usesBackdrop(sheet)) {
    const bd = $('#backdrop');
    bd.classList.add('closing');
    clearTimeout(bd.hideT);
    bd.hideT = setTimeout(() => { bd.hidden = true; bd.classList.remove('closing'); }, 250);
  }
  sheet.classList.remove('opening');
  sheet.classList.add('closing');
  const done = () => { sheet.hidden = true; sheet.classList.remove('closing'); sheet.style.transform = ''; };
  if (reduceMotion) done(); else setTimeout(done, 320);
}

function closeSheets() { while (stack.length) closeTop(); }

// ราคาน้ำมัน PTT วันนี้
async function renderPrices() {
  const list = $('#pricesList');
  if (!state.setup) { $('#pricesDate').textContent = t('loan.notConnected'); list.innerHTML = ''; return; }
  if (!ptt) { $('#pricesDate').textContent = t('form.pttLoading'); list.innerHTML = ''; }
  await loadPtt();
  if (!ptt || !ptt.prices) { $('#pricesDate').textContent = t('prices.unavailable'); return; }
  $('#pricesDate').textContent = t('prices.effective', { date: fmtDate(parseDate(ptt.date)) });
  list.innerHTML = OIL_TYPES.filter((ty) => ptt.prices[ty]).map((ty) => `
    <div class="row"><span><span class="badge ${typeClass(ty)}" style="margin:0">${esc(ty)}</span></span><span>฿${fmt(ptt.prices[ty])}</span></div>`).join('');
}

// แตะรถ → รถวิ่งออก แล้วฟอร์มเลื่อนขึ้นมา
function startFill() {
  if (!stack.length) open('form');
}
$('#plusBtn').addEventListener('click', startFill);
$('#qPrice').addEventListener('click', () => open('prices'));
// สลับระหว่างแผ่นเติมน้ำมัน / ค่าใช้จ่ายอื่น
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-switch]');
  if (!b) return;
  closeTop();
  open(b.dataset.switch);
});


/* ---------- form ---------- */
const form = $('#entryForm');
let selectedType = null;

function lastEntry() { const l = entries(); return l[l.length - 1]; }
function lastPriceFor(type) {
  const l = entries().filter((r) => r.type === type);
  return l.length ? l[l.length - 1].oilPrice : null;
}

// ราคา PTT วันนี้ (แคชไว้ในเครื่อง 1 ชั่วโมง)
let ptt = store.get(KEYS.ptt, null);
async function loadPtt() {
  if (!state.setup) return null;
  if (ptt && Date.now() - ptt.at < 3600e3) return ptt;
  try {
    const data = await apiGet('price');
    if (!data.prices) return null;
    ptt = { ...data, at: Date.now() };
    store.set(KEYS.ptt, ptt);
    renderHome(entries());
    return ptt;
  } catch (err) {
    console.error(err);
    return null;
  }
}
const pttPrice = (type) => ptt && ptt.prices && ptt.prices[type];

function initForm() {
  form.reset();
  const last = lastEntry();
  form.date.value = isoToday();
  selectedType = last ? last.type : OIL_TYPES[0];
  $('#typeChips').innerHTML = OIL_TYPES.map((ty) => `<button type="button" class="type-pill ${typeClass(ty)}" role="radio" data-type="${esc(ty)}"><i></i>${esc(ty)}</button>`).join('');
  setType(selectedType);
  if (state.setup && !(ptt && Date.now() - ptt.at < 3600e3)) {
    $('#priceHint').textContent = t('form.pttLoading');
    loadPtt().then(() => { if (topSheet()?.id === 'form') setType(selectedType); });
  }
  fitAmount();
  setTimeout(() => form.price.focus(), 450);
}

function setType(type) {
  selectedType = type;
  $$('#typeChips .type-pill').forEach((c) => { const on = c.dataset.type === type; c.classList.toggle('active', on); c.setAttribute('aria-checked', on); });
  const pp = pttPrice(type);
  const p = pp || lastPriceFor(type);
  form.oilPrice.placeholder = p ? fmt(p) : '0.00';
  if (p && !form.oilPrice.dataset.touched) form.oilPrice.value = p.toFixed(2);
  $('#priceHint').textContent = pp ? t('form.pttShort', { date: fmtDate(parseDate(ptt.date)) }) : '';
  updateForm();
}

function readForm() {
  return {
    date: form.date.value,
    type: selectedType,
    mileage: num(form.mileage.value),
    oilPrice: num(form.oilPrice.value),
    price: num(form.price.value),
  };
}

function updateForm() {
  const v = readForm();
  const last = lastEntry();
  const hint = $('#mileageHint');
  hint.className = 'hint';
  if (last) {
    hint.textContent = t('form.prev', { km: fmtInt(last.mileage), date: fmtDate(last.d) });
    if (Number.isFinite(v.mileage) && v.mileage <= last.mileage) {
      hint.textContent = t('form.mustBeHigher', { km: fmtInt(last.mileage) });
      hint.className = 'hint bad';
    }
  } else {
    hint.textContent = '';
  }

  const valid = v.date && v.type && Number.isFinite(v.mileage) && v.mileage >= 0 && (!last || v.mileage > last.mileage)
    && v.oilPrice > 0 && v.price > 0;
  $('#saveBtn').disabled = !valid;

  const liters = v.price / v.oilPrice;
  const okL = Number.isFinite(liters) && liters > 0;
  const dist = last && Number.isFinite(v.mileage) && v.mileage > last.mileage ? v.mileage - last.mileage : null;
  const cell = (val, unit, label) => `<div class="live-cell${val === '–' ? ' dim' : ''}"><b>${val}</b><small>${esc(unit)}</small><span>${esc(label)}</span></div>`;
  $('#preview').innerHTML = cell(okL ? fmt(liters) : '–', t('unit.liters'), t('form.liters'))
    + cell(dist != null ? fmtInt(dist) : '–', t('unit.km'), t('form.distance'))
    + cell(okL && dist != null ? fmt(dist / liters) : '–', t('unit.kml.short'), t('form.rate'));
}

// ช่องยอดเงินตัวใหญ่: ความกว้างตามจำนวนตัวอักษร ให้ ฿ ชิดตัวเลข
function fitAmount(el = form.price) {
  el.style.width = `${Math.max(1, (el.value || el.placeholder).length) + 0.6}ch`;
}
form.addEventListener('input', (e) => {
  if (e.target.name === 'oilPrice') e.target.dataset.touched = '1';
  if (e.target.name === 'price') fitAmount();
  updateForm();
});
$('#typeChips').addEventListener('click', (e) => {
  const chip = e.target.closest('.type-pill');
  if (chip) setType(chip.dataset.type);
});
form.addEventListener('reset', () => { delete form.oilPrice.dataset.touched; });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = readForm();
  const entry = { date: v.date, type: v.type, mileage: v.mileage, oilPrice: v.oilPrice, price: v.price, liters: null };
  closeTop();
  if (!state.setup) {
    state.rows = [...state.rows, entry];
    store.set(KEYS.demo, state.rows);
    state.animate = true;
    render();
    toast(t('t.savedDemo'));
    return;
  }
  state.pending.push(entry);
  store.set(KEYS.pending, state.pending);
  render();
  toast(t('t.saving'));
  await sync({ quiet: true });
  if (!state.pending.length) toast(t('t.saved'));
});

/* ---------- detail / delete ---------- */
let detailItem = null;

function openDetail(item) {
  detailItem = item;
  const rows = [
    [t('detail.date'), fmtDate(item.d)],
    [t('detail.type'), `<span class="badge ${typeClass(item.type)}" style="margin:0">${esc(item.type)}</span>`],
    [t('detail.mileage'), `${fmtInt(item.mileage)} ${esc(t('unit.km'))}`],
    [t('detail.oilPrice'), `฿${fmt(item.oilPrice)}`],
    [t('detail.price'), `฿${fmt(item.price)}`],
    [t('detail.liters'), `${fmt(item.liters)} ${esc(t('unit.liters'))}`],
    [t('detail.rate'), item.rate != null ? `${fmt(item.rate)} ${esc(t('unit.kml'))}` : esc(t('history.waitNext'))],
  ];
  if (item.pending) rows.push([t('detail.status'), `<span class="badge pending" style="margin:0">${esc(t('detail.pendingStatus'))}</span>`]);
  $('#detailBody').innerHTML = rows.map(([k, v]) => `<div class="row"><span>${esc(k)}</span><span>${v}</span></div>`).join('');
  $('#deleteBtn').disabled = false;
  open('detail');
}


$('#deleteBtn').addEventListener('click', async () => {
  const item = detailItem;
  if (!item) return;
  if (!confirm(t('detail.confirm', { date: fmtDate(item.d), km: fmtInt(item.mileage), price: fmtInt(item.price) }))) return;

  // ยังไม่ได้เชื่อม Sheet (โหมดตัวอย่าง) หรือยังรอส่ง → ลบในเครื่องอย่างเดียว
  if (!state.setup || item.pending) {
    if (item.pending) { state.pending.splice(item.src, 1); store.set(KEYS.pending, state.pending); }
    else { state.rows.splice(item.src, 1); store.set(KEYS.demo, state.rows); }
    closeTop(); render(); toast(t('t.deleted'));
    return;
  }
  if (!item.row) {
    toast(t('t.needUpdate'), 4000);
    return;
  }
  const btn = $('#deleteBtn');
  btn.disabled = true;
  btn.textContent = t('detail.deleting');
  try {
    const rows = await apiPost({ action: 'delete', row: item.row, mileage: item.mileage, price: item.price });
    state.rows = rows;
    store.set(KEYS.rows, rows);
    closeTop(); render(); toast(t('t.deletedSheet'));
  } catch (err) {
    console.error(err);
    const changed = err.message === 'mismatch' || err.message === 'not found';
    toast(changed ? t('t.changed') : t('t.deleteFailed'), 3500);
    if (changed) { closeTop(); sync({ quiet: true }); }
  } finally {
    btn.disabled = false;
    btn.textContent = t('detail.delete');
  }
});

/* ---------- settings ---------- */
function parseSetup(text) {
  const s = text.trim();
  let u;
  try { u = new URL(s); } catch { return null; }
  const k = u.searchParams.get('k');
  if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(u.href) || !k) return null;
  return { url: `${u.origin}${u.pathname}`, k };
}

function renderThemeControls() {
  const theme = loadTheme();
  $$('#themeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.themeMode === theme.mode));
  $('#swatches').innerHTML = Object.entries(ACCENTS).map(([id, a]) => `
    <button type="button" class="swatch${id === theme.accent ? ' active' : ''}" data-accent="${id}" aria-label="${esc(a.name)}"
      style="--sw: ${a.p}; --sw-ring: ${a.deep}; color: ${a.ink}"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></button>`).join('');
  $$('#langSeg button').forEach((b) => b.classList.toggle('active', b.dataset.lang === LANG));
}

$('#themeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-theme-mode]');
  if (!b) return;
  saveTheme({ ...loadTheme(), mode: b.dataset.themeMode });
  renderThemeControls();
  render({ keepHistory: true });
});
$('#swatches').addEventListener('click', (e) => {
  const b = e.target.closest('[data-accent]');
  if (!b) return;
  const id = b.dataset.accent;
  saveTheme({ ...loadTheme(), accent: id });
  renderThemeControls();
  render({ keepHistory: true });
});
$('#langSeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lang]');
  if (!b || b.dataset.lang === LANG) return;
  setLang(b.dataset.lang);
  requestAnimationFrame(placeGlider);
  renderThemeControls();
  renderConnection();
  render();
});

// แก้/เลิกเชื่อมต่อทำที่หน้าตั้งค่าของ Alpha แล้ว ที่นี่แสดงแค่สถานะ
function renderConnection(editing = false) {
  const connected = !!state.setup;
  $('#connCard').hidden = false;
  $('#connActions').hidden = true;
  $('#setupEditor').hidden = true;
  $('#cancelEditBtn').hidden = !connected;
  $('#connTitle').textContent = connected ? t('s.connected') : t('s.notConnected');
  $('#connUrl').textContent = '';
  if (connected) {
    $('#connTitle').textContent = t('s.connected');
    const id = state.setup.url.split('/s/')[1]?.split('/')[0] || '';
    $('#connUrl').textContent = `script.google.com/…/${id.slice(0, 6)}…${id.slice(-4)}/exec`;
  }
  $('#setupInput').value = editing && connected ? `${state.setup.url}?k=${state.setup.k}` : '';
  $('#settingsStatus').textContent = connected ? '' : t('s.notConnected');
  $('#settingsStatus').className = 'hint';
}

const APP_VERSION = '2026.11.09';
function initSettings() {
  renderThemeControls();
  $('#appVersion').textContent = APP_VERSION;
  $('#carNameInput').value = carName();
  renderConnection();
}

$('#carNameInput').addEventListener('change', async (e) => {
  const name = e.target.value.trim() || DEFAULT_CAR_NAME;
  e.target.value = name;
  store.set(KEYS.carName, name);
  if (state.car) state.car.settings = { ...state.car.settings, carName: name };
  renderHome(entries());
  toast(t('t.saved'));
  if (state.setup && state.car) {
    try { await carPost({ action: 'setSettings', settings: { carName: name } }); } catch (err) { console.error(err); }
  }
});

$('#editLinkBtn').addEventListener('click', () => { renderConnection(true); $('#setupInput').focus(); });
$('#cancelEditBtn').addEventListener('click', () => renderConnection());

$('#saveSetupBtn').addEventListener('click', async () => {
  const setup = parseSetup($('#setupInput').value);
  const status = $('#settingsStatus');
  if (!setup) {
    status.textContent = t('s.badFormat');
    status.className = 'hint bad';
    return;
  }
  status.textContent = t('s.testing');
  status.className = 'hint';
  const prev = state.setup;
  state.setup = setup;
  try {
    const { rows } = await apiGet();
    state.rows = rows;
    store.set(KEYS.setup, setup);
    store.set(KEYS.rows, rows);
    closeSheets();
    state.animate = true;
    render();
    loadLoan();
    toast(t('t.connected', { n: rows.length }));
  } catch (err) {
    state.setup = prev;
    status.textContent = err.message === 'unauthorized' ? t('s.badToken') : t('s.failed', { e: err.message });
    status.className = 'hint bad';
  }
});

$('#clearSetupBtn').addEventListener('click', () => {
  if (!confirm(t('s.confirmDisconnect'))) return;
  [KEYS.setup, KEYS.rows, KEYS.pending, KEYS.loan, KEYS.ptt].forEach((k) => store.del(k));
  state.setup = null; state.pending = []; state.loan = demoLoan(); state.car = demoCar(); ptt = null;
  state.rows = store.get(KEYS.demo, DEMO_ROWS);
  closeSheets();
  render();
});

/* ---------- gesture: ดึงลงเพื่อรีเฟรช (หน้าแรก) / ปัดจากขอบซ้ายเพื่อย้อนกลับ ---------- */
const PULL_TRIGGER = 70;
let g = null;

$('#homeScroll').addEventListener('touchstart', (e) => {
  if (stack.length || e.touches.length > 1) return;
  const tc = e.touches[0];
  g = { y: tc.clientY, x: tc.clientX, mode: null, pull: 0, atTop: $('#homeScroll').scrollTop <= 0, inner: $('#homeInner') };
}, { passive: true });

$('#homeScroll').addEventListener('touchmove', (e) => {
  if (!g) return;
  const tc = e.touches[0];
  const dx = tc.clientX - g.x, dy = tc.clientY - g.y;
  if (!g.mode) {
    if (dy > 8 && g.atTop && dy > Math.abs(dx)) { g.mode = 'pull'; g.inner.classList.add('pulling'); }
    else if (Math.abs(dy) > 8 || Math.abs(dx) > 10) g.mode = 'none';
  }
  if (g.mode !== 'pull') return;
  e.preventDefault();
  g.pull = Math.min(130, dy * 0.5);
  g.inner.style.transform = `translateY(${g.pull}px)`;
  const ptrEl = $('#ptr');
  const p = Math.min(1, g.pull / PULL_TRIGGER);
  ptrEl.style.opacity = p;
  ptrEl.style.transform = `translateY(${g.pull * 0.6 - 20}px) scale(${0.6 + p * 0.4})`;
  $('svg', ptrEl).style.transform = `rotate(${g.pull * 4}deg)`;
  ptrEl.classList.toggle('ready', g.pull >= PULL_TRIGGER);
}, { passive: false });

const endPull = () => {
  if (!g) return;
  const cur = g;
  g = null;
  if (cur.mode !== 'pull') return;
  cur.inner.classList.remove('pulling');
  if (cur.pull >= PULL_TRIGGER) refreshFromPull(cur.inner);
  else resetPull(cur.inner);
};
$('#homeScroll').addEventListener('touchend', endPull);
$('#homeScroll').addEventListener('touchcancel', endPull);

// ปัดจากขอบซ้ายเพื่อย้อนกลับ (เหมือนแอป iOS): หน้าบนเลื่อนตามนิ้ว หน้าด้านหลังค่อย ๆ เลื่อนกลับเข้ามา
let edge = null;
const BACK_SHIFT = 22; // หน้าด้านหลังถูกเลื่อนไปทางซ้าย 22% (ตรงกับ animation shell-back)
document.addEventListener('touchstart', (e) => {
  const sheet = topSheet();
  const tc = e.touches[0];
  if (!sheet || !sheet.classList.contains('sheet-push') || tc.clientX > 24) return;
  edge = { sheet, below: stack[stack.length - 2] || $('.shell'), x: tc.clientX, t: performance.now(), dx: 0, started: false };
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!edge) return;
  const { sheet, below } = edge;
  if (!edge.started) {
    // หยุด animation ที่ค้างอยู่ (fill: both) ไม่ให้ทับการเลื่อนด้วยนิ้ว
    edge.started = true;
    sheet.classList.remove('opening');
    below.classList.remove('pushed', 'covered', 'unpushed', 'uncovered');
    for (const el of [sheet, below]) el.style.transition = 'none';
  }
  edge.dx = Math.max(0, e.touches[0].clientX - edge.x);
  const p = Math.min(1, edge.dx / innerWidth);
  sheet.style.transform = `translateX(${edge.dx}px)`;
  sheet.style.boxShadow = '-12px 0 30px rgba(0,0,0,.25)';
  below.style.transform = `translateX(${-BACK_SHIFT * (1 - p)}%)`;
  below.style.opacity = String(0.6 + 0.4 * p);
  e.preventDefault();
}, { passive: false });
document.addEventListener('touchend', () => {
  if (!edge) return;
  const { sheet, below, dx, t: t0, started } = edge;
  edge = null;
  if (!started) return;
  const ease = 'cubic-bezier(.22, 1, .36, 1)';
  for (const el of [sheet, below]) el.style.transition = `transform .3s ${ease}, opacity .3s ${ease}`;
  const commit = dx > innerWidth * 0.33 || dx / Math.max(1, performance.now() - t0) > 0.5;
  if (commit) {
    sheet.style.transform = 'translateX(100%)';
    below.style.transform = 'translateX(0)';
    below.style.opacity = '1';
    setTimeout(() => {
      closeTop({ instant: true });
      for (const el of [sheet, below]) { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; el.style.boxShadow = ''; }
    }, 300);
  } else {
    // ปัดไม่สุด: เด้งกลับ หน้าด้านหลังค้างไว้ที่ตำแหน่งถูกเลื่อน (เก็บเป็น inline style)
    sheet.style.transform = '';
    below.style.transform = `translateX(-${BACK_SHIFT}%)`;
    below.style.opacity = '0.6';
    below.dataset.inline = '1';
    setTimeout(() => { sheet.style.transition = ''; sheet.style.boxShadow = ''; below.style.transition = ''; }, 320);
  }
});

// ปัดลงเพื่อปิดแผ่นด้านล่างและฟอร์ม (เริ่มจากส่วนหัว หรือจากที่ไหนก็ได้ถ้าเนื้อหาอยู่บนสุด)
let down = null;
document.addEventListener('touchstart', (e) => {
  const sheet = topSheet();
  if (!sheet || !usesBackdrop(sheet) || e.touches.length > 1) return;
  if (!sheet.contains(e.target) || e.target.closest('input, textarea, .type-pills, .kind-seg')) return;
  const onHead = e.target.closest('.grabber, .fill-top, .sheet-bottom > h2');
  if (!onHead && sheet.scrollTop > 0) return;
  down = { sheet, y: e.touches[0].clientY, t: performance.now(), dy: 0, started: false };
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!down) return;
  const dy = e.touches[0].clientY - down.y;
  if (!down.started) {
    if (dy < 8) { if (dy < -4) down = null; return; }
    down.started = true;
    down.sheet.classList.remove('opening');
    down.sheet.style.transition = 'none';
  }
  down.dy = Math.max(0, dy);
  down.sheet.style.transform = `translateY(${down.dy}px)`;
  $('#backdrop').style.opacity = String(Math.max(0, 1 - down.dy / 400));
  e.preventDefault();
}, { passive: false });
document.addEventListener('touchend', () => {
  if (!down) return;
  const { sheet, dy, t: t0, started } = down;
  down = null;
  if (!started) return;
  const ease = 'cubic-bezier(.22, 1, .36, 1)';
  sheet.style.transition = `transform .3s ${ease}`;
  if (dy > 120 || dy / Math.max(1, performance.now() - t0) > 0.6) {
    sheet.style.transform = 'translateY(100%)';
    setTimeout(() => { sheet.style.transition = ''; closeTop({ instant: true }); }, 280);
  } else {
    sheet.style.transform = '';
    $('#backdrop').style.opacity = '';
    setTimeout(() => { sheet.style.transition = ''; }, 300);
  }
});

function resetPull(inner) {
  inner.style.transform = '';
  const ptrEl = $('#ptr');
  ptrEl.classList.remove('loading', 'ready');
  ptrEl.style.opacity = '';
  ptrEl.style.transform = '';
  $('svg', ptrEl).style.transform = '';
}

async function refreshFromPull(inner) {
  const ptrEl = $('#ptr');
  inner.style.transform = 'translateY(56px)';
  ptrEl.style.transform = 'translateY(14px) scale(1)';
  ptrEl.style.opacity = 1;
  $('svg', ptrEl).style.transform = '';
  ptrEl.classList.add('loading');
  if (state.setup) await sync();
  else { await wait(600); toast(t('t.notConnected')); }
  resetPull(inner);
}

/* ---------- wiring ---------- */
$('#settingsBtn').addEventListener('click', () => open('settings'));
$('#backdrop').addEventListener('click', () => closeTop());
$('#rangeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  state.range = b.dataset.range;
  state.animate = true;
  render({ keepHistory: true });
});
$('#mRangeSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  state.mRange = b.dataset.range;
  store.set(KEYS.mRange, state.mRange);
  state.animate = true;
  renderMonthly(entries());
  state.animate = false;
});

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) closeTop();
  const opener = e.target.closest('[data-open]');
  if (opener) open(opener.dataset.open);
  if (e.target.closest('#retryBtn')) sync();
});
window.addEventListener('online', () => state.pending.length && sync({ quiet: true }));
let resizeT;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { render({ keepHistory: true }); placeGlider(); heroTrack.scrollLeft = state.hero * heroStep(); }, 150);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.setup) sync({ quiet: true });
});

// ปิดการซูม: บีบนิ้ว และแตะสองครั้ง
['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouchEnd < 300 && !e.target.closest('input, textarea')) e.preventDefault();
  lastTouchEnd = now;
}, { passive: false });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(console.error);
}

applyStaticI18n();
render();
requestAnimationFrame(() => {
  // ตำแหน่งแรกของแถบไฮไลท์ไม่ต้องเลื่อน
  glider.style.transition = 'none';
  placeGlider();
  void glider.offsetWidth;
  glider.style.transition = '';
  heroTrack.scrollLeft = state.hero * heroStep();
});
document.fonts?.ready.then(placeGlider);

// หน้า loading แบบ skeleton: แสดงอย่างน้อยครู่หนึ่ง แล้วจางเข้าหน้าจริง
// ถ้ามีข้อมูลในเครื่องแล้วไม่ต้องรอ Sheet / ถ้ายังไม่มี (เพิ่งเชื่อม) รอซิงก์ครั้งแรก ไม่เกิน 8 วินาที
const SKELETON_MIN = 600;
const skeletonStart = performance.now();
function hideSkeleton() {
  const sk = $('#skeleton');
  if (!sk || sk.classList.contains('done')) return;
  setTimeout(() => {
    sk.classList.add('done');
    setTimeout(() => sk.remove(), 450);
  }, Math.max(0, SKELETON_MIN - (performance.now() - skeletonStart)));
}
// ลิงก์ตรงจาก Hub เช่น /fuel-logger/#car, #loan, #care, #settings, #add (เปิดฟอร์มเติมน้ำมัน)
// #add?price=500 = เปิดฟอร์มเติมน้ำมันพร้อมกรอกราคา (Alpha แกะจากคำสั่ง "เติมน้ำมัน 500")
function openFromHash() {
  const [id, query] = decodeURIComponent(location.hash.slice(1)).split('?');
  if (!id) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (id === 'add') {
    startFill();
    const price = Number(new URLSearchParams(query || '').get('price'));
    const input = $('#form [name="price"]') || document.querySelector('[name="price"]');
    if (price > 0 && input) { input.value = String(price); input.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  else if (TABS.includes(id)) switchTab(id);
  else if (TAB_OF[id] || id === 'settings') {
    open(id);
    // แท็บย่อยที่ชื่อตรงกัน เช่น #loan → แท็บรถ > ผ่อนรถ
    const sub = $(`.subtabs [data-pane="${id}"]`);
    if (sub) showPane(sub.closest('.subtabs'), id);
  }
}
openFromHash();
window.addEventListener('hashchange', openFromHash);

if (state.setup && !state.rows.length) {
  sync({ quiet: true }).finally(hideSkeleton);
  setTimeout(hideSkeleton, 8000);
} else {
  hideSkeleton();
  if (state.setup) sync({ quiet: true });
}
