import {
  BUSINESS_DATE, PREV_DATE, PREV2_DATE, FLOOR_NAMES, LEVELS, LEVEL_META, FIELDS, REQUIRED,
  FALSE_ALARM_REASONS, FIXTURES, BLUETOOTH_PRESETS, createDemo, bedCode, bedById, levelMeta,
  sortedBeds, openEvents, activeAlerts, offlineDevices, activePublicAlerts, role, oppositeShift,
  nowClock, roundStatus, currentRecords, todayCountLogs, completion, vitalAnomaly, bedTrends,
  vitalsSeries, totals, parseUtterance, validateEntry, checkOffRound, saveBatch, triggerDemoAlert,
  simulateCrossFloor, valueText, rememberAlias, draftHandoff, auditHash, publishHandoff,
  receiveHandoff, speechText, buildAuditCsv, monthDay, verifyChain,
  planRound, buildDisclosurePackage, verifyMerkleProof, recordLeafHash, cusumTrend,
  mergeStates, checkConvergence, replicasConverged
} from './domain.js';

// v3：业务日期改为按本机日历推导，旧版（写死 2026-12-04）的本地数据不再兼容。
const KEY = 'nuanban-care-demo-v3';
const DRAFT_KEY = KEY + '-draft';
const main = document.querySelector('#main');
const sheet = document.querySelector('#sheet');
const nav = document.querySelector('#navigation');
const toast = document.querySelector('#toast');
const shiftButton = document.querySelector('#shift');
const brandSub = document.querySelector('#brand-sub');
const themeMeta = document.querySelector('#theme-color');
const printSheet = document.querySelector('#print-sheet');

const tabs = { board: '看板', handoff: '交接', history: '历史', settings: '设置' };
const sources = ['护理员观察', '设备自动采集', '本人自述', '他人转述', '待确认'];

const ICONS = {
  board: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/></svg>',
  handoff: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
  history: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>',
  settings: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
  sun: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
  moon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  spark: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
  mark: '<svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true"><rect width="8" height="8" fill="currentColor"/></svg>',
  mic: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="9" y1="21" x2="15" y2="21"/></svg>',
  micSm: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
  check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  checkLg: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  plus: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>',
  play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7 4 20 12 7 20 7 4"/></svg>',
  pause: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
  stop: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5"/></svg>',
  shield: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>',
  radar: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48 0a6 6 0 0 1 0-8.49"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>',
  nfc: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 9a5 5 0 0 1 0 6"/><path d="M12.5 7a8.5 8.5 0 0 1 0 10"/></svg>',
  bluetooth: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6.5 6.5 17.5 17.5 12 23 12 1 17.5 6.5 6.5 17.5"/></svg>',
  bell: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  print: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  download: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  eyeOff: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>',
  flame: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
  users: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  stool: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>',
  urine: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.7 17.7 8.4a8 8 0 1 1-11.4 0Z"/></svg>',
  bp: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
  temp: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/></svg>',
  meal: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h18"/><path d="M4 12a8 8 0 0 0 16 0"/><path d="M9 19.5h6"/><path d="M12 4v4"/><path d="M8.5 5.5 9.5 8"/><path d="M15.5 5.5 14.5 8"/></svg>',
  rounds: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  event: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  emptyHandoff: '<svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1.5"/><path d="M9 12h6"/><path d="M9 16h4"/></svg>'
};

let state = readState();
let route = { tab: 'board', filter: 'all', bed: '' };
let historyBed = '';
let historyDate = '';
let historyMode = 'all'; // all | records | rounds | alerts
let entry = null;
let preview = readDraft();
let activeAlertSheetId = '';
let lastBlockedBanner = null;
let recognizer = null;
let listening = false;
let speech = null;
let speechState = 'idle';
let toastTimer;
let slaTimer;
let lastViewKey = '';

const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const unique = () => globalThis.crypto?.randomUUID?.() ?? 'op-' + Date.now() + '-' + Math.random().toString(36).slice(2);
const button = (action, label, value = '', style = '', id = '') =>
  '<button type="button" class="button ' + style + '"' + (id ? ' id="' + id + '"' : '') +
  ' data-action="' + action + '" data-value="' + e(value) + '">' + label + '</button>';
const option = (value, label, selected) => '<option value="' + e(value) + '"' + (value === selected ? ' selected' : '') + '>' + e(label) + '</option>';
const tag = (label, style = '') => '<span class="tag ' + style + '">' + e(label) + '</span>';
const empty = message => '<p class="empty">' + e(message) + '</p>';
const labelBed = id => bedCode(state, id) + ' 床';
const padCode = code => /^\d$/.test(String(code)) ? '0' + code : String(code);
const today = monthDay(BUSINESS_DATE);
const dateHeading = iso => iso === BUSINESS_DATE ? '今天 · ' + monthDay(iso)
  : iso === PREV_DATE ? '昨天 · ' + monthDay(iso)
    : iso === PREV2_DATE ? '前天 · ' + monthDay(iso)
      : iso;
const dateTime = iso => iso ? new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
}).format(new Date(iso)) : '';
const fmtSec = sec => {
  const s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};

/**
 * 下一轮巡视路线卡：逾期床是硬约束（必须最先去），其余按最近邻 + 2-opt 缩短步行。
 * 数字都是当场算出来的，不是写死的文案。
 */
function roundPlanCard() {
  let plan;
  try {
    plan = planRound(state);
  } catch { return ''; }
  if (!plan.count) return '';
  const verdict = plan.savedMeters > 0
    ? '比按护理等级顺序逐个走省 <b>' + plan.savedMeters + ' 米</b>。'
    : '本层 ' + plan.count + ' 床已是理论最短，无绕路空间。';
  return '<section class="route-card" aria-label="下一轮巡视建议路线">' +
    '<div class="route-head">' +
      '<div>' +
        '<b>下一轮巡视建议 · ' + plan.count + ' 站</b>' +
        '<p>逾期床作为硬约束置顶，其余按最近邻初始化后做 2-opt 消除交叉。' + verdict + '</p>' +
      '</div>' +
      button('open-route', '为什么这样走', '', 'sm secondary') +
    '</div>' +
    wardMap(plan) +
    '<div class="route-foot">' +
      '<div class="route-metric">' +
        '<div><span>全程</span><b>' + plan.totalMeters + '<small>m</small></b></div>' +
        '<div><span>步行</span><b>' + plan.walkMinutes + '<small>min</small></b></div>' +
        '<div><span>逾期置顶</span><b' + (plan.urgentCount ? ' class="inline-danger"' : '') + '>' + plan.urgentCount + '<small>床</small></b></div>' +
      '</div>' +
    '</div>' +
  '</section>';
}

/**
 * 楼层走廊示意图：房间按房号沿走廊排布（奇数在上、偶数在下），
 * 把 planRound 的实际站序画成一条折线。只用已知房号，不虚构平面图。
 */
function wardMap(plan) {
  const rooms = [...new Set(sortedBeds(state).map(bed => Number(bed.room)).filter(Number.isFinite))].sort((a, b) => a - b);
  if (!rooms.length) return '';
  const maxRoom = Math.max(...rooms, 101);
  const W = 600, H = 140, padL = 64, corridorY = 70, roomH = 40, gap = 12, boxW = 78, padR = boxW / 2 + 10;
  const unit = (W - padL - padR) / Math.max(1, maxRoom - 100);
  const rx = room => padL + (room - 100) * unit;
  const alerts = activeAlerts(state);
  const bedsIn = room => sortedBeds(state).filter(bed => Number(bed.room) === room);
  const order = plan.order.map(stop => Number(stop.room));
  const urgentRooms = new Set(plan.order.filter(stop => stop.urgent).map(stop => Number(stop.room)));

  const roomsSvg = rooms.map(room => {
    const top = room % 2 === 1;
    const x = rx(room) - boxW / 2;
    const y = top ? corridorY - gap - roomH : corridorY + gap;
    const beds = bedsIn(room);
    const alarm = beds.some(bed => alerts.some(a => a.bed === bed.id));
    const tone = alarm ? 'is-alarm' : urgentRooms.has(room) ? 'is-due' : '';
    const label = beds.map(bed => bed.code + '床').join(' ');
    return '<g class="wm-room ' + tone + '">' +
      '<rect x="' + x.toFixed(1) + '" y="' + y + '" width="' + boxW.toFixed(1) + '" height="' + roomH + '" rx="3"/>' +
      '<text class="wm-no" x="' + (x + 8).toFixed(1) + '" y="' + (y + 16) + '">' + room + '</text>' +
      '<text class="wm-bed" x="' + (x + 8).toFixed(1) + '" y="' + (y + 32) + '">' + e(label) + '</text>' +
      (alarm ? '<circle class="wm-ping" cx="' + (x + boxW - 9).toFixed(1) + '" cy="' + (y + 10) + '" r="3.2"/>' : '') +
      '<line class="wm-door" x1="' + rx(room).toFixed(1) + '" y1="' + (top ? y + roomH : y) + '" x2="' + rx(room).toFixed(1) + '" y2="' + corridorY + '"/>' +
    '</g>';
  }).join('');

  // 走廊上的实际路径：护士站 → 各站门口，上下错开一点避免折返重叠
  const pts = [[padL - 34, corridorY]];
  order.forEach((room, i) => pts.push([rx(room), corridorY + (i % 2 ? 3 : -3)]));
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const marks = order.map((room, i) =>
    '<g class="wm-stop' + (plan.order[i].urgent ? ' is-urgent' : '') + '">' +
      '<circle cx="' + rx(room).toFixed(1) + '" cy="' + pts[i + 1][1].toFixed(1) + '" r="7.5"/>' +
      '<text x="' + rx(room).toFixed(1) + '" y="' + (pts[i + 1][1] + 3.2).toFixed(1) + '">' + (i + 1) + '</text>' +
    '</g>'
  ).join('');

  return '<figure class="ward-map" aria-label="本层走廊与巡视路径示意">' +
    '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img">' +
      '<line class="wm-corridor" x1="' + (padL - 44) + '" y1="' + corridorY + '" x2="' + (W - 8) + '" y2="' + corridorY + '"/>' +
      '<g class="wm-station"><rect x="6" y="' + (corridorY - 15) + '" width="30" height="30" rx="3"/><text x="21" y="' + (corridorY + 4) + '">站</text></g>' +
      roomsSvg +
      '<path class="wm-path" d="' + path + '"/>' +
      marks +
    '</svg>' +
    '<figcaption><span>1F 走廊示意 · 按房号等距</span><span>单间中心距 4 m</span></figcaption>' +
  '</figure>';
}

/** 预警在台账里的"结果"文案：必须与真实 status 对齐，不能一律叫"处置中"。 */
function alertOutcomeText(alert) {
  if (!alert) return '';
  if (alert.status === 'false_alarm') return '误报（' + (alert.falseReason || '原因待补') + '）';
  if (alert.status === 'resolved') return alert.resolution || '已处置闭环';
  if (alert.status === 'pending') return '待接单（尚未响应）';
  if (alert.status === 'accepted') return '已接单 · 赶往中';
  if (alert.status === 'arrived') return '已到场 · 待处置';
  return alert.resolution || '状态未知';
}

function compactValue(kind, value, bed = null) {
  if (!value) return '待确认';
  if (value.status === '未知' || value.status === '未测') return value.status;
  if (kind === 'bp' && value.systolic != null && value.diastolic != null) return value.systolic + '/' + value.diastolic;
  if (kind === 'temp' && value.celsius != null) return Number(value.celsius).toFixed(1) + '℃';
  if (kind === 'meal') return value.note ? value.status + '·' + value.note.replace('饱', '') : value.status;
  if ((kind === 'stool' || kind === 'urine') && value.count != null) return value.count + ' 次';
  if (kind === 'rounds' && bed?.roundState?.countToday) return (value.status || '正常') + ' · ' + bed.roundState.countToday + '次';
  return valueText(kind, value);
}

function readState() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.beds) && Array.isArray(parsed.devices)) return parsed;
    }
  } catch { /* fall through to fresh demo */ }
  return createDemo();
}

async function change(mutator) {
  const commit = () => {
    const fresh = readState();
    const result = mutator(fresh);
    localStorage.setItem(KEY, JSON.stringify(fresh));
    state = fresh;
    return result;
  };
  return navigator.locks ? navigator.locks.request(KEY, commit) : commit();
}

/** 交接草稿落盘：刷新/切页面不再丢；sourceRevision 变化时自动作废（避免签收旧稿）。 */
function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.sourceRevision === state.revision) return parsed;
    localStorage.removeItem(DRAFT_KEY);
  } catch { /* 忽略损坏草稿 */ }
  return null;
}

function stashDraft(value) {
  preview = value;
  try {
    if (value) localStorage.setItem(DRAFT_KEY, JSON.stringify(value));
    else localStorage.removeItem(DRAFT_KEY);
  } catch { /* 存储不可用时仅保留内存态 */ }
}

function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 4200);
}

function pageHead(title, detail = '', badgeHtml = '') {
  return '<div class="page-head"><div><h1>' + e(title) + '</h1>' +
    (detail ? '<p class="muted">' + e(detail) + '</p>' : '') + '</div>' + badgeHtml + '</div>';
}

function handoffFlags() {
  const latest = state.handoffs.at(-1);
  const pending = Boolean(latest && !latest.receivedAt && state.shift === latest.toShift);
  const stale = Boolean(latest && latest.sourceRevision !== state.revision);
  return { latest, pending, stale };
}

function updateLiveTimers() {
  const open = activeAlerts(state);
  if (!open.length) return;
  document.querySelectorAll('[data-alert-timer]').forEach(el => {
    const alert = state.alerts.find(a => a.id === el.dataset.alertTimer);
    if (!alert) return;
    if (alert.responseSec != null) {
      el.textContent = alert.responseSec + ' 秒到场';
    } else {
      const elapsed = Math.floor((Date.now() - alert.createdAt) / 1000) + 12;
      el.textContent = fmtSec(elapsed);
    }
  });
}

function syncTimerLoop() {
  clearInterval(slaTimer);
  if (activeAlerts(state).length) {
    slaTimer = setInterval(updateLiveTimers, 1000);
  }
}

function render() {
  const isNight = state.shift === '晚班';
  document.documentElement.dataset.font = state.font;
  document.documentElement.dataset.shift = isNight ? 'night' : 'day';
  if (themeMeta) themeMeta.setAttribute('content', isNight ? '#0e1012' : '#f2f0ea');
  if (brandSub) brandSub.textContent = state.floor + ' ' + (FLOOR_NAMES[state.floor] || '') + ' · 无摄像头非视觉';

  shiftButton.innerHTML = (isNight ? ICONS.moon : ICONS.sun) +
    '<span>' + e(state.shift) + '</span><span class="shift-hint">切换</span>';
  shiftButton.setAttribute('aria-label', '当前' + state.shift + '，切换模拟班次');

  const { pending, stale } = handoffFlags();
  const hasAlert = activeAlerts(state).length > 0;
  const navBtn = key =>
    '<button type="button" class="nav-button" data-action="nav" data-value="' + key + '"' +
    (route.tab === key ? ' aria-current="page"' : '') + '>' +
    ICONS[key] + '<span>' + tabs[key] + '</span>' +
    (key === 'handoff' && (pending || stale) ? '<span class="nav-dot" aria-hidden="true"></span>' : '') +
    (key === 'board' && hasAlert ? '<span class="nav-dot is-danger" aria-hidden="true"></span>' : '') +
    '</button>';
  nav.innerHTML = navBtn('board') + navBtn('handoff') +
    '<span class="nav-spacer" aria-hidden="true"></span>' +
    navBtn('history') + navBtn('settings');

  if (route.tab === 'board') main.innerHTML = route.bed ? bedDetail(route.bed) : board();
  else if (route.tab === 'handoff') renderHandoff();
  else if (route.tab === 'history') main.innerHTML = history();
  else main.innerHTML = settings();

  // 只在切换页面时播放入场动画；同页内的状态刷新保持静止，避免每次点击都"闪"一下
  const viewKey = route.tab + '/' + (route.bed || '');
  if (viewKey !== lastViewKey) {
    lastViewKey = viewKey;
    main.classList.remove('is-entering');
    void main.offsetWidth;
    main.classList.add('is-entering');
  }

  updateLiveTimers();
  syncTimerLoop();
}

function ringSvg(done, total) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  const radius = 35;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - pct / 100);
  // 外圈 24 道刻度，对应一个班次 24 项必填记录的量级，读起来像表盘而不是进度动画
  const ticks = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    const r1 = 40, r2 = i % 6 === 0 ? 37 : 38.5;
    return '<line class="hero-ring-ticks" x1="' + (41 + r1 * Math.cos(a)).toFixed(2) + '" y1="' + (41 + r1 * Math.sin(a)).toFixed(2) +
      '" x2="' + (41 + r2 * Math.cos(a)).toFixed(2) + '" y2="' + (41 + r2 * Math.sin(a)).toFixed(2) + '"/>';
  }).join('');
  return '<div class="hero-ring" aria-label="完成率 ' + pct + '%">' +
    '<svg viewBox="0 0 82 82" aria-hidden="true">' + ticks +
    '<circle class="hero-ring-track" cx="41" cy="41" r="' + radius + '"/>' +
    '<circle class="hero-ring-fill" cx="41" cy="41" r="' + radius + '" stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '"/>' +
    '</svg>' +
    '<div class="hero-ring-orb"><b>' + pct + '<small>%</small></b><span>完成率</span></div></div>';
}

function guardStrip() {
  const onlineCount = state.devices.filter(d => d.online).length;
  const totalCount = state.devices.length;
  const allOnline = onlineCount === totalCount;
  const hall = state.publicZones.find(z => z.id === 'hall-1f');
  const hallAlert = hall && hall.sitMinutes >= hall.threshold && !hall.reminded;

  return '<section class="guard-card" aria-label="非视觉感知与防串层守护">' +
    '<div class="guard-top">' +
      '<div class="guard-title">' +
        '<span class="guard-icon">' + ICONS.radar + '</span>' +
        '<div>' +
          '<div class="guard-heading">' +
            '<b>非视觉感知在线</b>' +
            '<span class="tag ' + (allOnline ? 'ok' : 'danger') + '">' + ICONS.eyeOff + ' 无摄像头 · ' + onlineCount + '/' + totalCount + '</span>' +
          '</div>' +
          '<p class="guard-sub">' + e(state.floor) + ' 网关硬绑定 · 雷达 / 睡眠垫 / 门磁脱敏</p>' +
        '</div>' +
      '</div>' +
      '<button type="button" class="shield-pill" data-action="open-cross-floor">' +
        ICONS.shield + '<span>防串层已拦 <b class="num">' + state.crossFloorLogs.length + '</b></span>' +
      '</button>' +
    '</div>' +
    (hall
      ? '<div class="pub-row' + (hallAlert ? ' is-warn' : '') + '">' +
          '<div class="pub-left">' +
            ICONS.users +
            '<span><b>公区 · ' + e(hall.name) + '</b>（' + hall.occupants + ' 人）</span>' +
            (hallAlert
              ? '<span class="pub-msg">' + e(labelBed(hall.bed)) + ' 已久坐 <b class="num">' + hall.sitMinutes + '</b> 分钟</span>'
              : '<span class="pub-msg is-ok">' + e(labelBed(hall.bed)) + ' 久坐已提醒（' + e(hall.remindedAt || '已处理') + '）</span>') +
          '</div>' +
          (hallAlert
            ? button('remind-zone', ICONS.check + '已提醒活动', hall.id, 'sm secondary')
            : button('reset-zone', '复原久坐', hall.id, 'sm ghost')) +
        '</div>'
      : '') +
    '<div class="guard-devices" aria-label="设备在线状态">' +
      state.devices.map(dev => {
        const kind = /网关/.test(dev.name) ? '网关' : /睡眠/.test(dev.name) ? (/门磁/.test(dev.name) ? '垫+门磁' : '睡眠垫') : /雷达/.test(dev.name) ? '雷达' : '传感';
        return '<span class="gd' + (dev.online ? '' : ' is-off') + '" title="' + e(dev.name) + '">' +
          '<i class="status-dot is-' + (dev.online ? 'ok' : 'danger') + '"></i>' +
          '<b>' + e(String(dev.room).replace(/^1F\s*/, '')) + '</b><small>' + kind + '</small>' +
        '</span>';
      }).join('') +
    '</div>' +
    '<div class="demo-bar">' +
      '<span class="demo-label">场景模拟</span>' +
      '<button type="button" class="demo-pill is-danger" data-action="sim-alert" data-value="bathroom"><span class="sample-dot danger"></span>滞留预警</button>' +
      '<button type="button" class="demo-pill is-warn" data-action="sim-alert" data-value="call"><span class="sample-dot warn"></span>床头呼叫</button>' +
      '<button type="button" class="demo-pill is-ok" data-action="sim-cross"><span class="sample-dot ok"></span>跨层拦截</button>' +
    '</div>' +
  '</section>';
}

function board() {
  const beds = sortedBeds(state);
  const count = totals(state);
  const events = count.events;
  const alerts = count.alerts;
  const offlines = offlineDevices(state);
  const { latest, pending, stale } = handoffFlags();
  const pct = count.total ? Math.round((count.done / count.total) * 100) : 0;

  const missingBedCount = beds.filter(bed => completion(state, bed.id).missing.length).length;
  const dueRoundCount = count.dueRounds.length;
  const alertBedCount = beds.filter(bed =>
    events.some(record => record.bed === bed.id) || alerts.some(a => a.bed === bed.id)
  ).length;
  const priorityMissing = beds.find(bed => completion(state, bed.id).missing.length > 0);

  let hintText = '本班 ' + count.total + ' 项护理记录已全部齐全，设备感知平稳';
  if (alerts.length) hintText = '收到 ' + alerts.length + ' 条实时非视觉预警，请优先响应 ' + labelBed(alerts[0].bed);
  else if (offlines.length) hintText = offlines[0].room + ' 房设备离线，已自动切换人工 30 分钟高频巡视兜底';
  else if (events.length) hintText = '有 ' + events.length + ' 项不适待跟进，建议优先核实 ' + labelBed(events[0].bed);
  else if (pending) hintText = latest.fromShift + '交接单已发布，可前往「交接」确认接班';
  else if (count.overdueRounds.length) hintText = labelBed(count.overdueRounds[0].id) + ' 本轮巡视已逾期，照护录入可顺带核销';
  else if (count.missing.length) hintText = '还差 ' + count.missing.length + ' 项完成本班记录，建议先关注 ' + labelBed(priorityMissing.id);

  const shiftWindow = state.shift === '晚班' ? '晚班 18:00–08:00' : '日班 08:00–18:00';
  const filters = [
    ['all', '全部床位', beds.length, ''],
    ['rounds', '待巡视', dueRoundCount, dueRoundCount ? 'is-warn' : ''],
    ['missing', '待补录', missingBedCount, ''],
    ['events', '预警/跟进', alertBedCount, alertBedCount ? 'is-alert' : '']
  ];
  const selected = beds.filter(bed =>
    route.filter === 'all' ||
    (route.filter === 'rounds' && ['overdue', 'window'].includes(roundStatus(state, bed).status)) ||
    (route.filter === 'missing' && completion(state, bed.id).missing.length) ||
    (route.filter === 'events' && (events.some(r => r.bed === bed.id) || alerts.some(a => a.bed === bed.id)))
  );

  const activeAlertBanners = alerts.map(alert => {
    const statusText = alert.status === 'pending' ? '待接单' : alert.status === 'accepted' ? '已接单 · 赶往中' : '已到场 · 待处置';
    const isDanger = alert.severity === 'danger';
    return '<div class="live-alert ' + (isDanger ? 'is-danger' : 'is-warn') + '">' +
      '<div class="live-alert-main">' +
        '<div class="live-alert-top">' +
          '<span class="pulse-dot' + (isDanger ? '' : ' warn') + '"></span>' +
          '<b>' + e(labelBed(alert.bed)) + '（' + e(alert.room) + '房）· ' + e(alert.kind) + '</b>' +
          '<span class="tag ' + (isDanger ? 'danger' : 'warning') + '">' + e(statusText) + ' · <span class="num" data-alert-timer="' + e(alert.id) + '">00:12</span></span>' +
        '</div>' +
        '<p class="live-alert-desc">' + e(alert.summary) + '</p>' +
        '<div class="live-alert-meta">' + ICONS.shield + ' ' + e(alert.gateway) + ' 硬绑定 · ' + e(alert.sensor) + '</div>' +
      '</div>' +
      '<div class="live-alert-cta">' +
        button('open-alert', alert.status === 'pending' ? '立即接单 / 时间轴' : '继续处置', alert.id, (isDanger ? 'danger' : 'primary') + ' sm') +
      '</div>' +
    '</div>';
  }).join('');

  const blockedBanner = lastBlockedBanner
    ? '<div class="notice notice-row blocked-banner">' +
        '<div class="notice-inline">' + ICONS.shield +
          '<span>已拦截 <b>' + e(lastBlockedBanner.sourceFloor + '-' + lastBlockedBanner.room + ' 房') + '</b> 呼叫（精准送达 ' + e(lastBlockedBanner.routedTo) + '），' + e(state.floor) + ' 零误响</span>' +
        '</div>' +
        '<div class="button-row">' +
          button('open-cross-floor', '路由详情', '', 'sm secondary') +
          button('dismiss-blocked', '知道了', '', 'sm ghost') +
        '</div>' +
      '</div>'
    : '';

  const offlineBanner = offlines.length
    ? '<div class="notice warning notice-row">' +
        '<span class="notice-inline"><span class="pulse-dot warn"></span>' +
        '<span><b>' + e(offlines[0].room) + ' 房设备离线</b> · 已自动切回人工 30 分钟高频巡视兜底</span></span>' +
        button('nav', '去运维', 'settings', 'sm secondary') +
      '</div>'
    : '';

  return '<section class="hero" aria-label="今日护理总览">' +
    '<div class="hero-top">' +
      '<div>' +
        '<div class="hero-meta"><span class="hero-eyebrow">' + today + ' · ' + shiftWindow + '</span>' + tag('模拟数据', 'subtle') + '</div>' +
        '<h1>今日护理看板</h1>' +
        '<p class="hero-hint">' + ICONS.mark + '<span>' + e(hintText) + '</span></p>' +
      '</div>' +
      ringSvg(count.done, count.total) +
    '</div>' +
    '<div class="progress" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
    '<div class="stats">' +
      '<button class="stat stat-done" type="button" data-action="filter" data-value="all" aria-pressed="' + (route.filter === 'all') + '"><b>' + count.done + '/' + count.total + '</b><span>今日已记录</span></button>' +
      '<button class="stat stat-missing" type="button" data-action="filter" data-value="missing" aria-pressed="' + (route.filter === 'missing') + '"><b>' + count.missing.length + '</b><span>待补录项</span></button>' +
      '<button class="stat stat-events' + (count.attentionCount ? '' : ' is-clear') + '" type="button" data-action="filter" data-value="events" aria-pressed="' + (route.filter === 'events') + '"><b>' + (count.attentionCount ? '<span class="pulse-dot" aria-hidden="true"></span>' : '') + count.attentionCount + '</b><span>预警 / 跟进</span></button>' +
    '</div>' +
    '</section>' +
    '<div class="board-banners">' +
      activeAlertBanners +
      blockedBanner +
      offlineBanner +
      ((pending || stale)
        ? '<div class="notice notice-row' + (stale ? ' warning' : '') + '">' +
            '<span class="notice-inline"><span class="pulse-dot warn" aria-hidden="true"></span>' +
            (stale ? '交接来源已更新，请' + e(latest.fromShift) + '重新生成并发布' : '有一张' + e(latest.fromShift) + '交接单待接收') + '</span>' +
            button('nav', '查看交接', 'handoff', 'primary sm') +
          '</div>'
        : '') +
    '</div>' +
    '<div class="board-duo">' + guardStrip() + roundPlanCard() + '</div>' +
    '<div class="section-title">' +
      '<h2>床位记录</h2>' +
      '<span class="saved-pill">' + ICONS.nfc + ' 照护即打卡 · 已省 <b class="num">' + count.savedTrips + '</b> 次折返</span>' +
    '</div>' +
    '<div class="filter-row">' +
      filters.map(([key, label, num, extra]) =>
        '<button type="button" class="filter ' + extra + '" data-action="filter" data-value="' + key + '" aria-pressed="' + (route.filter === key) + '">' +
        e(label) + '<span class="filter-count">' + num + '</span></button>').join('') +
    '</div>' +
    '<div class="beds">' + (selected.map(bedCard).join('') || '<div class="surface" style="grid-column:1/-1">' + empty('当前筛选下没有床位。') + '</div>') + '</div>';
}

function bedCard(bed) {
  const stats = completion(state, bed.id);
  const events = openEvents(state).filter(record => record.bed === bed.id);
  const alerts = activeAlerts(state).filter(a => a.bed === bed.id);
  const meta = levelMeta(bed.level);
  const rs = roundStatus(state, bed);
  const hasFlag = events.length > 0 || alerts.length > 0;
  const badgeTone = hasFlag || rs.status === 'overdue' ? 'is-danger' : stats.missing.length ? 'is-warn' : 'is-ok';
  const ratioTone = stats.done === REQUIRED.length ? 'is-ok' : stats.done <= 1 ? 'is-zero' : '';

  const sensorTone = rs.offline ? 'danger' : (bed.sensor?.tone || 'ok');
  const sensorText = rs.offline
    ? '雷达离线 · 人工兜底中'
    : (bed.sensor?.state || '监测中') + (bed.sensor?.hr ? ' · ' + bed.sensor.hr + '次/分' : '');

  const riskChips = (bed.tags || []).slice(0, 2).map(t => '<span class="risk-chip">' + e(t) + '</span>').join('');

  const tiles = REQUIRED.map(kind => {
    const rec = stats.current.get(kind);
    const isMissing = stats.missing.includes(kind);
    if (isMissing) {
      const hint = rec && ['未测', '未知'].includes(rec.value.status) ? FIELDS[kind] + '·' + rec.value.status : FIELDS[kind];
      return '<button type="button" class="vital-tile is-missing" data-action="entry-kind" data-value="' + e(bed.id + ':' + kind) + '" aria-label="补录 ' + e(labelBed(bed.id) + FIELDS[kind]) + '">' +
        '<span class="vital-add-label">' + ICONS.plus + e(hint) + '</span></button>';
    }
    const anomaly = vitalAnomaly(kind, rec.value, bed);
    const isDevice = rec.source === '设备自动采集';
    const extraCls = anomaly ? (anomaly.tone === 'danger' ? ' is-abnormal-danger' : ' is-abnormal-warn') : '';
    const arrow = anomaly ? (anomaly.short.includes('↑') ? ' ↑' : anomaly.short.includes('↓') ? ' ↓' : ' !') : '';
    return '<button type="button" class="vital-tile is-' + kind + extraCls + '" data-action="record" data-value="' + e(rec.id) + '" aria-label="' + e(labelBed(bed.id) + ' ' + FIELDS[kind] + ' ' + valueText(kind, rec.value)) + '">' +
      '<span class="vital-icon">' + ICONS[kind] + '</span>' +
      '<span class="vital-copy">' +
        '<span class="vital-label">' + FIELDS[kind] + (isDevice ? ' · 蓝牙' : '') + '</span>' +
        '<span class="vital-val">' + e(compactValue(kind, rec.value, bed) + arrow) + '</span>' +
      '</span></button>';
  }).join('');

  return '<article class="card' + (hasFlag ? ' flagged' : '') + '" aria-label="' + e(labelBed(bed.id)) + '">' +
    '<button type="button" class="bed-head" data-action="bed" data-value="' + e(bed.id) + '" aria-label="查看 ' + e(labelBed(bed.id)) + ' 详情">' +
      '<span class="bed-ident">' +
        '<span class="bed-badge ' + badgeTone + '">' + e(padCode(bed.code)) + '</span>' +
        '<span class="bed-title-wrap">' +
          '<span class="bed-title-row">' +
            '<span class="bed-number">' + e(labelBed(bed.id)) + '</span>' +
            (bed.room ? '<span class="room-code">' + e(bed.room) + '房</span>' : '') +
            tag(meta.label, meta.tone) +
          '</span>' +
          '<span class="risk-row">' +
            riskChips +
            '<span class="cycle-hint">每 ' + rs.interval + ' 分/次</span>' +
          '</span>' +
        '</span>' +
      '</span>' +
      '<span class="bed-right">' +
        '<span class="bed-ratio ' + ratioTone + '">' + stats.done + '/' + REQUIRED.length + '</span>' +
        '<span class="bed-arrow">' + ICONS.chevron + '</span>' +
      '</span>' +
    '</button>' +
    '<div class="presence-strip">' +
      '<span class="presence-live">' +
        '<span class="status-dot is-' + sensorTone + '" aria-hidden="true"></span>' +
        '<span class="presence-text">' + e(sensorText) + '</span>' +
      '</span>' +
      '<button type="button" class="round-chip is-' + rs.tone + '" data-action="quick-round" data-value="' + e(bed.id) + '" title="点击 NFC / 照护顺手打卡">' +
        (rs.status === 'fresh' ? ICONS.check : ICONS.nfc) +
        '<span>' + e(rs.label) + '</span>' +
      '</button>' +
    '</div>' +
    (alerts.length
      ? '<button type="button" class="bed-alert-strip" data-action="open-alert" data-value="' + e(alerts[0].id) + '">' +
          '<span class="bed-alert-text"><span class="pulse-dot"></span><span>' + e(alerts[0].kind + ' · 点击查看非视觉时间轴') + '</span></span>' +
          ICONS.chevron + '</button>'
      : events.length
        ? '<button type="button" class="bed-alert-strip" data-action="record" data-value="' + e(events[0].id) + '">' +
            '<span class="bed-alert-text">' + ICONS.event + '<span>' + e(events[0].value.note + ' · ' + events[0].value.followUp) + '</span></span>' +
            ICONS.chevron + '</button>'
        : '') +
    '<div class="vital-grid vital-grid-6">' + tiles + '</div>' +
    '</article>';
}

function trendSvg(series) {
  const bpPts = series.map((d, i) => d.bp ? { i, s: d.bp.systolic, d: d.bp.diastolic, label: d.label } : null).filter(Boolean);
  if (bpPts.length < 2) return '';
  const w = 320, h = 92, padX = 34, padY = 18;
  const xs = i => padX + (i / 2) * (w - padX * 2);
  const ys = v => padY + ((170 - Math.min(170, Math.max(60, v))) / 110) * (h - padY * 2);
  const sysPath = bpPts.map((p, idx) => (idx ? 'L' : 'M') + xs(p.i).toFixed(1) + ' ' + ys(p.s).toFixed(1)).join(' ');
  const diaPath = bpPts.map((p, idx) => (idx ? 'L' : 'M') + xs(p.i).toFixed(1) + ' ' + ys(p.d).toFixed(1)).join(' ');
  const warnY = ys(140).toFixed(1);

  return '<div class="spark-wrap">' +
    '<div class="spark-head"><span>近 3 日血压趋势（mmHg）</span><span class="muted">虚线为 140 警戒线</span></div>' +
    '<svg viewBox="0 0 ' + w + ' ' + h + '" class="spark-svg" aria-label="近3日血压趋势图">' +
      '<line x1="' + padX + '" y1="' + warnY + '" x2="' + (w - padX) + '" y2="' + warnY + '" class="spark-limit"/>' +
      '<path d="' + sysPath + '" class="spark-line is-sys"/>' +
      '<path d="' + diaPath + '" class="spark-line is-dia"/>' +
      bpPts.map(p =>
        '<circle cx="' + xs(p.i).toFixed(1) + '" cy="' + ys(p.s).toFixed(1) + '" r="4" class="spark-dot ' + (p.s >= 140 ? 'is-hot' : 'is-sys') + '"/>' +
        '<text x="' + xs(p.i).toFixed(1) + '" y="' + (ys(p.s) - 7).toFixed(1) + '" text-anchor="middle" class="spark-val">' + p.s + '/' + p.d + '</text>'
      ).join('') +
      series.map((d, i) =>
        '<text x="' + xs(i).toFixed(1) + '" y="' + (h - 2) + '" text-anchor="middle" class="spark-axis">' + d.label + '</text>'
      ).join('') +
    '</svg>' +
  '</div>';
}

function bedDetail(id) {
  const bed = bedById(state, id);
  if (!bed) return '<div class="back-bar">' + button('nav', ICONS.back + '返回看板', 'board', 'sm') + '</div><div class="surface">' + empty('床位已停用。') + '</div>';
  const stats = completion(state, id);
  const events = openEvents(state).filter(item => item.bed === id);
  const alerts = activeAlerts(state).filter(item => item.bed === id);
  const meta = levelMeta(bed.level);
  const rs = roundStatus(state, bed);
  const trends = bedTrends(state, id);
  const series = vitalsSeries(state, id);
  const bedRounds = state.roundLogs.filter(log => log.bed === id).slice(0, 4);
  const pct = Math.round((stats.done / REQUIRED.length) * 100);

  return '<div class="back-bar">' + button('nav', ICONS.back + '返回看板', 'board', 'sm') + '</div>' +
    '<div class="stack detail-grid">' +
      '<section class="glass detail-hero">' +
        '<div class="line">' +
          '<div class="bed-ident">' +
            '<span class="bed-badge ' + (events.length || alerts.length || rs.status === 'overdue' ? 'is-danger' : stats.missing.length ? 'is-warn' : 'is-ok') + '">' + e(padCode(bed.code)) + '</span>' +
            '<div>' +
              '<div class="bed-title-row"><h1>' + e(labelBed(id)) + '</h1>' +
                (bed.room ? tag(bed.room + ' 房', 'subtle') : '') +
                tag(meta.label + ' · ' + rs.interval + '分/次', meta.tone) +
              '</div>' +
              '<p class="muted" style="margin-top:.2rem">' + e(bed.conditions || '基础情况平稳') + '</p>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="risk-row">' +
          (bed.tags || []).map(t => tag(t, 'subtle')).join('') +
          (bed.baseline ? tag('基线 ' + bed.baseline.systolic + '/' + bed.baseline.diastolic + ' · ' + bed.baseline.celsius + '℃', 'subtle') : '') +
        '</div>' +
        '<div class="progress" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
        '<div class="button-row">' +
          button('entry-bed', ICONS.micSm + '语音录入', id, 'primary') +
          button('quick-round', ICONS.nfc + '顺手打卡核销', id, 'secondary') +
          button('history-bed', '本床历史', id, 'ghost') +
        '</div>' +
      '</section>' +

      '<section class="surface stack" style="gap:.65rem">' +
        '<div class="line">' +
          '<span class="notice-inline">' + ICONS.radar + '<b>非视觉实时感知</b></span>' +
          tag(rs.offline ? '设备离线 · 人工兜底' : '无摄像头 · 在线', rs.offline ? 'danger' : 'ok') +
        '</div>' +
        '<div class="sensor-kpis">' +
          '<div class="sensor-kpi"><span>当前状态</span><b>' + e(rs.offline ? '已转人工巡视' : (bed.sensor?.state || '正常')) + '</b></div>' +
          '<div class="sensor-kpi"><span>非接触心率</span><b class="num">' + (bed.sensor?.hr && !rs.offline ? bed.sensor.hr + ' 次/分' : '离床/待测') + '</b></div>' +
          '<div class="sensor-kpi"><span>呼吸频率</span><b class="num">' + (bed.sensor?.rr && !rs.offline ? bed.sensor.rr + ' 次/分' : '离床/待测') + '</b></div>' +
        '</div>' +
        '<p class="muted" style="font-size:.78rem">设备：' + e(bed.sensor?.type || '毫米波雷达') + ' · 消防疏散：' + e(meta.evac) + '</p>' +
      '</section>' +

      alerts.map(alert =>
        '<div class="notice danger notice-row"><div>' +
          '<div class="notice-inline"><span class="pulse-dot"></span><b>' + e(alert.kind) + '</b></div>' +
          '<p style="margin-top:.2rem">' + e(alert.summary) + '</p>' +
        '</div>' + button('open-alert', '处置 / 时间轴', alert.id, 'danger sm') + '</div>'
      ).join('') +

      events.map(record =>
        '<div class="notice danger notice-row"><div>' +
          '<div class="notice-inline">' + ICONS.event + '<b>' + e(record.value.followUp) + '</b></div>' +
          '<p style="margin-top:.2rem">' + e(record.value.note) + '</p>' +
        '</div>' + button('record', '查看不适记录', record.id, 'danger sm') + '</div>'
      ).join('') +

      (trends.length || trendSvg(series)
        ? '<section class="surface stack" style="gap:.65rem">' +
            '<div class="line"><h2>健康趋势与提醒</h2>' + tag('规则 + CUSUM · 仅作辅助参考', 'subtle') + '</div>' +
            trendSvg(series) +
            trends.map(h =>
              '<div class="trend-line is-' + h.tone + '">' + ICONS.spark + '<span>' + e(h.text) + '</span></div>'
            ).join('') +
          '</section>'
        : '') +

      '<section class="surface">' +
        '<div class="line" style="margin-bottom:.5rem"><h2>今日六维护理记录</h2><span class="muted num">' + stats.done + '/' + REQUIRED.length + '</span></div>' +
        REQUIRED.map(kind => {
          const record = stats.current.get(kind);
          const isMissing = stats.missing.includes(kind);
          const anomaly = record ? vitalAnomaly(kind, record.value, bed) : null;
          const logs = (kind === 'stool' || kind === 'urine') ? todayCountLogs(state, id, kind) : [];
          return '<div class="line detail-row">' +
            '<div class="row-lead">' +
              '<span class="kind-pill-icon is-' + kind + '">' + ICONS[kind] + '</span>' +
              '<div class="row-body">' +
                '<div class="history-badges">' +
                  '<span class="muted">' + FIELDS[kind] + (record?.period ? ' · ' + e(record.period) : '') + '</span>' +
                  (record?.source === '设备自动采集' ? tag('蓝牙回填', 'ok') : '') +
                  (anomaly ? tag(anomaly.short, anomaly.tone) : '') +
                  (logs.length > 1 ? tag('今日 ' + logs.length + ' 笔累计', 'subtle') : '') +
                '</div>' +
                '<span class="row-val">' + (record ? e(valueText(kind, record.value)) : '待补录') + '</span>' +
              '</div>' +
            '</div>' +
            (isMissing
              ? button('entry-kind', ICONS.plus + '补录', id + ':' + kind, 'secondary sm')
              : button('record', '详情', record.id, 'sm')) +
            '</div>';
        }).join('') +
      '</section>' +

      '<section class="surface stack" style="gap:.45rem">' +
        '<div class="line"><h2>弹性巡视核销记录</h2>' + tag(rs.label, rs.tone) + '</div>' +
        (bedRounds.length
          ? bedRounds.map(log =>
              '<div class="detail-row line">' +
                '<div><b>' + e(log.time + ' · ' + log.reason) + '</b><p class="muted">' + e(log.via + ' · ' + log.by) + '</p></div>' +
                (log.savedTrip ? tag('省 1 次折返', 'ok') : tag('常规', 'subtle')) +
              '</div>'
            ).join('')
          : '<p class="muted">今日暂无核销记录。</p>') +
      '</section>' +
    '</div>';
}

function history() {
  const modeBtns = [
    ['all', '全部动态'],
    ['records', '护理记录'],
    ['rounds', '巡视核销'],
    ['alerts', '预警处置']
  ];

  let bodyHtml = '';
  if (historyMode === 'rounds') {
    const list = state.roundLogs.filter(l => !historyBed || l.bed === historyBed);
    bodyHtml = list.length
      ? '<section class="surface history-list">' + list.map(l =>
          '<div class="history-row line">' +
            '<div class="row-lead">' +
              '<span class="kind-pill-icon is-rounds">' + ICONS.nfc + '</span>' +
              '<div class="row-body">' +
                '<div class="history-badges"><b>' + e(labelBed(l.bed)) + ' · ' + e(l.reason) + '</b>' +
                  (l.savedTrip ? tag('照护即打卡', 'ok') : tag('常规巡视', 'subtle')) +
                '</div>' +
                '<span class="muted">' + e([l.time, l.via, l.by].join(' · ')) + '</span>' +
              '</div>' +
            '</div>' +
          '</div>'
        ).join('') + '</section>'
      : '<div class="surface">' + empty('暂无巡视核销记录。') + '</div>';
  } else if (historyMode === 'alerts') {
    const list = state.alerts.filter(a => !historyBed || a.bed === historyBed);
    bodyHtml = list.length
      ? '<section class="surface history-list">' + list.map(a =>
          '<div class="history-row line">' +
            '<div class="row-lead">' +
              '<span class="kind-pill-icon is-event">' + ICONS.radar + '</span>' +
              '<div class="row-body">' +
                '<div class="history-badges"><b>' + e(labelBed(a.bed) + ' · ' + a.kind) + '</b>' +
                  (a.status === 'resolved' ? tag('已处置', 'ok') : a.status === 'false_alarm' ? tag('误报 · ' + a.falseReason, 'warning') : tag('进行中', 'danger')) +
                '</div>' +
                '<span class="muted">' + e(a.createdClock + (a.responseSec != null ? ' · ' + a.responseSec + '秒到场' : '') + (a.resolution ? ' · ' + a.resolution : '')) + '</span>' +
              '</div>' +
            '</div>' +
            button('open-alert', '时间轴', a.id, 'sm') +
          '</div>'
        ).join('') + '</section>'
      : '<div class="surface">' + empty('暂无非视觉预警记录，可在看板点「滞留预警 / 床头呼叫」模拟体验。') + '</div>';
  } else {
    const records = state.records.filter(record =>
      (!historyBed || record.bed === historyBed) &&
      (!historyDate || record.date === historyDate)
    ).toSorted((a, b) => b.date.localeCompare(a.date) || (b.revisedAt ?? b.timestamp).localeCompare(a.revisedAt ?? a.timestamp));

    const byDate = new Map();
    for (const rec of records) {
      if (!byDate.has(rec.date)) byDate.set(rec.date, []);
      byDate.get(rec.date).push(rec);
    }

    bodyHtml = Array.from(byDate.entries()).map(([date, list]) =>
      '<div class="stack" style="gap:.45rem">' +
        '<div class="date-divider"><span>' + e(dateHeading(date)) + '</span><span class="tag subtle">' + list.length + ' 条</span></div>' +
        '<section class="surface history-list">' +
          list.map(record => {
            const isEvent = record.kind === 'event';
            const anomaly = !isEvent ? vitalAnomaly(record.kind, record.value, bedById(state, record.bed)) : null;
            const evBadge = isEvent
              ? tag(record.value.followUp, record.value.followUp === '已关闭' ? 'ok' : 'danger')
              : anomaly ? tag(anomaly.short, anomaly.tone) : '';
            return '<div class="history-row line">' +
              '<div class="row-lead">' +
                '<span class="kind-pill-icon is-' + record.kind + '">' + ICONS[record.kind] + '</span>' +
                '<div class="row-body">' +
                  '<div class="history-badges"><b>' + e(labelBed(record.bed)) + ' · ' + FIELDS[record.kind] + '</b>' +
                    (record.source === '设备自动采集' ? tag('蓝牙', 'ok') : '') +
                    (record.version > 1 ? tag('v' + record.version + ' 已更正', 'warning') : '') +
                    evBadge +
                  '</div>' +
                  '<span class="row-val">' + e(valueText(record.kind, record.value)) + '</span>' +
                  '<span class="muted">' + e([record.period, record.source, record.by].filter(Boolean).join(' · ')) + '</span>' +
                '</div>' +
              '</div>' +
              button('record', '详情', record.id, 'sm') +
            '</div>';
          }).join('') +
        '</section>' +
      '</div>'
    ).join('') || '<div class="surface">' + empty('没有符合筛选条件的记录。') + '</div>';
  }

  return pageHead('历史与审计', '版本留痕、原话溯源、巡视核销与预警时间轴',
    button('export-csv', ICONS.download + '导出 CSV', '', 'secondary sm')) +
    '<div class="stack">' +
      '<div class="filter-row" style="margin-bottom:0">' +
        modeBtns.map(([k, lbl]) =>
          '<button type="button" class="filter" data-action="history-mode" data-value="' + k + '" aria-pressed="' + (historyMode === k) + '">' + e(lbl) + '</button>'
        ).join('') +
      '</div>' +
      '<div class="surface field-grid">' +
        '<label>床位<select id="history-bed">' + option('', '所有床位', historyBed) +
          state.beds.map(bed => option(bed.id, labelBed(bed.id) + (bed.room ? '（' + bed.room + '房）' : ''), historyBed)).join('') + '</select></label>' +
        '<label>发生日期<select id="history-date">' + option('', '近 7 天', historyDate) +
          [BUSINESS_DATE, PREV_DATE, PREV2_DATE].map(date => option(date, dateHeading(date), historyDate)).join('') + '</select></label>' +
      '</div>' +
      bodyHtml +
    '</div>';
}

function settings() {
  const own = state.aliases.filter(alias => alias.by === role(state));
  const fontOpts = [['', '常规', '16px'], ['large', '大字', '18px'], ['extra', '特大', '20px']];
  const onlineCount = state.devices.filter(d => d.online).length;
  const evacList = sortedBeds(state);

  return pageHead('设置与运维', '适老化字号、防串层网关、非视觉设备与合规留痕') +
    '<div class="stack settings-grid">' +
      '<section class="surface stack">' +
        '<div><h2>适老化字号调节</h2><p class="muted" style="margin-top:.15rem">支持一线护理员按阅读习惯即时放大</p></div>' +
        '<div class="segmented" role="group" aria-label="字号大小">' +
          fontOpts.map(([val, label, px]) =>
            '<button type="button" class="seg-btn" data-action="font" data-value="' + val + '" aria-pressed="' + (state.font === val) + '">' +
            '<span>' + label + '</span><small>' + px + '</small></button>').join('') +
        '</div>' +
      '</section>' +

      '<section class="surface stack">' +
        '<div class="line">' +
          '<div><h2>楼层网关与防串层路由</h2><p class="muted" style="margin-top:.12rem">固定房间节点硬绑定网关，彻底杜绝跨层错报</p></div>' +
          tag('GW-1F-01 在线', 'ok') +
        '</div>' +
        '<div class="notice notice-row">' +
          '<span class="notice-inline">' + ICONS.shield + '<span>当前绑定 <b>' + e(state.floor + ' ' + FLOOR_NAMES[state.floor]) + '</b> · 已拦截 <b>' + state.crossFloorLogs.length + '</b> 次跨层信号</span></span>' +
          button('open-cross-floor', '查看隔离日志', '', 'sm secondary') +
        '</div>' +
      '</section>' +

      '<section class="surface stack">' +
        '<div class="line">' +
          '<div><h2>非视觉设备健康与离线兜底</h2><p class="muted" style="margin-top:.12rem">任意设备离线时，自动切回人工 30 分钟高频巡视提醒</p></div>' +
          tag(onlineCount + '/' + state.devices.length + ' 在线', onlineCount === state.devices.length ? 'ok' : 'danger') +
        '</div>' +
        '<div>' +
          state.devices.map(dev =>
            '<div class="line detail-row">' +
              '<div class="row-body">' +
                '<div class="history-badges">' +
                  '<span class="status-dot is-' + (dev.online ? 'ok' : 'danger') + '"></span>' +
                  '<b>' + e(dev.room + (dev.bed ? ' · ' + labelBed(dev.bed) : '')) + '</b>' +
                  tag(dev.cert, 'subtle') +
                '</div>' +
                '<span class="muted">' + e(dev.name + ' · ' + dev.power + ' · 电量 ' + dev.battery + '%') + '</span>' +
              '</div>' +
              (dev.bed
                ? button('toggle-device', dev.online ? '模拟离线' : '恢复在线', dev.id, (dev.online ? 'ghost' : 'primary') + ' sm')
                : tag('UPS 备电', 'ok')) +
            '</div>'
          ).join('') +
        '</div>' +
      '</section>' +

      '<details class="collapse-card">' +
        '<summary><span class="notice-inline">' + ICONS.flame + '<span>消防应急疏散优先名单（' + evacList.length + ' 床）</span></span><span class="collapse-chevron">' + ICONS.chevron + '</span></summary>' +
        '<div class="stack" style="gap:.2rem;padding-top:.2rem">' +
          '<p class="muted" style="margin-bottom:.35rem">按失能/卧床等级自动排序，突发火情时优先转移四级与认知障碍老人。</p>' +
          evacList.map((bed, idx) => {
            const m = levelMeta(bed.level);
            return '<div class="detail-row line">' +
              '<div><b>P' + (idx + 1) + ' · ' + e(bed.room + '房 ' + labelBed(bed.id)) + '</b> ' + tag(m.label, m.tone) +
              '<p class="muted">' + e((bed.tags || []).join(' / ') || '常规') + ' · ' + e(m.evac) + '</p></div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</details>' +

      '<section class="surface stack">' +
        '<div class="line"><h2>床位与一～四级护理配置</h2>' + button('add-bed', ICONS.plus + '新增床位', '', 'secondary sm') + '</div>' +
        '<div>' +
          state.beds.toSorted((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || Number(a.code) - Number(b.code)).map(bed => {
            const m = levelMeta(bed.level);
            return '<div class="line detail-row">' +
              '<div class="bed-ident">' +
                '<span class="bed-badge ' + (bed.active ? (m.tone === 'danger' ? 'is-danger' : m.tone === 'warning' ? 'is-warn' : 'is-ok') : '') + '" style="width:38px;height:38px;font-size:.96rem;border-radius:12px;' + (bed.active ? '' : 'background:var(--line);color:var(--muted);') + '">' + e(padCode(bed.code)) + '</span>' +
                '<div class="row-body">' +
                  '<div class="bed-title-row"><b>' + e(labelBed(bed.id)) + '</b>' +
                    (bed.room ? '<span class="room-code">' + e(bed.room) + '房</span>' : '') +
                    tag(m.label + ' · ' + m.intervalMin + '分', m.tone) +
                    (bed.active ? '' : tag('已停用', 'subtle')) +
                  '</div>' +
                  '<span class="muted" style="font-size:.76rem">' + e((bed.tags || []).join(' · ') || m.desc) + '</span>' +
                '</div>' +
              '</div>' +
              button('edit-bed', '管理', bed.id, 'sm') +
            '</div>';
          }).join('') +
        '</div>' +
      '</section>' +

      '<section class="surface stack">' +
        '<div class="line"><h2>我的常用称呼</h2>' + button('add-alias', ICONS.plus + '新增称呼', '', 'secondary sm') + '</div>' +
        (own.length
          ? '<div class="alias-list">' + own.map(alias =>
              '<span class="alias-chip"><span>' + e(alias.alias) + '</span><span class="muted">→ ' + e(labelBed(alias.bed)) + '</span>' +
              '<button type="button" class="alias-remove" data-action="remove-alias" data-value="' + e(alias.alias) + '" aria-label="移除 ' + e(alias.alias) + '">×</button></span>'
            ).join('') + '</div>'
          : '<p class="muted">暂无已确认的常用称呼。例如可记住「窗边床 → 9 床」，下次语音优先建议。</p>') +
      '</section>' +

      '<section class="surface stack">' +
        '<div class="line"><h2>隐私与合规承诺</h2>' + tag('民政 · 消防 · 保险', 'ok') + '</div>' +
        '<div class="compliance-grid">' +
          '<div class="comp-item"><b>零摄像头采集</b><span>仅留存毫米波点云状态与体征数值，严守卧室/卫生间隐私红线</span></div>' +
          '<div class="comp-item"><b>语音即转即毁</b><span>口述确认后仅保存结构化文本、原话摘录与版本哈希</span></div>' +
          '<div class="comp-item"><b>消防独立供电</b><span>无线低功耗/强弱电隔离，不破坏防火分区，离线自动人工兜底</span></div>' +
          '<div class="comp-item"><b>保险举证审计</b><span>完整记录告警→接单→到场秒数→处置→双签，支持 PDF 导出</span></div>' +
        '</div>' +
        '<p class="muted" style="font-size:.78rem">安全声明：AI 仅作辅助护理记录、趋势提示与异常预警，不替代执业医师医疗诊断。</p>' +
      '</section>' +

      '<section class="surface stack">' +
        '<h2>演示环境</h2>' +
        '<p class="muted">予安智伴 · JS2026-0084。所有业务与设备数据均为本地模拟数据，右上角可随时切换日/晚班演示双向交接。</p>' +
        '<div class="button-row">' +
          button('open-audit', ICONS.print + '预览审计台账', '', 'secondary') +
          button('reset', '重置模拟数据', '', 'danger') +
        '</div>' +
        '<div class="button-row">' + button('open-crdt', ICONS.users + '双终端离线协同演示（CRDT）', '', 'secondary full') + '</div>' +
        '<p class="muted" style="font-size:.76rem">模拟两台设备各自离线录入、随后联网合并：记录一条不丢、冲突按确定规则收敛，两个合并顺序结果必须完全一致。</p>' +
        '<div class="button-row">' + button('open-asr', ICONS.mic + '端侧语音前端（VAD 自动断句，纯本地）', '', 'secondary full') + '</div>' +
        '<p class="muted" style="font-size:.76rem">语音在浏览器内完成分帧、能量/零交叉分析与自动断句，音频不发出任何网络请求；可现场打开开发者工具 Network 面板核对。</p>' +
        '<div class="button-row" style="display:grid;grid-template-columns:1fr 1fr">' +
          button('open-roadshow', '打开路演全景介绍页', '', 'secondary') +
          button('open-showcase', '打开 16:9 录屏舞台', '', 'secondary') +
        '</div>' +
      '</section>' +
    '</div>';
}

function renderHandoff() {
  const latest = state.handoffs.at(-1);
  const current = preview || latest;
  const stale = Boolean(current && current.sourceRevision !== state.revision);
  const statusLabel = preview ? '草稿' : latest?.receivedAt ? '已双签交接' : '待' + (latest?.toShift || '下班') + '接收';
  const statusTone = preview ? '' : latest?.receivedAt ? 'ok' : 'warning';
  const nextShift = oppositeShift(state.shift);

  if (!current) {
    main.innerHTML = pageHead('双向交接班', '支持 日班 ↔ 晚班 双向自动汇总与双签留痕') +
      '<section class="surface empty-card">' +
        '<div class="empty-illus">' + ICONS.emptyHandoff + '</div>' +
        '<div><h2>暂无已生成的交接单</h2><p class="muted" style="margin-top:.3rem">当前为「' + e(state.shift) + '」视角，可一键汇总不适跟进、体征预警、非视觉告警与弹性巡视成果交接给「' + e(nextShift) + '」。</p></div>' +
        '<div class="step-pills">' +
          tag('1. 异常与预警置顶', 'danger') + tag('2. 语音播报摘要', '') + tag('3. 双签审计导出', 'ok') +
        '</div>' +
        '<div class="button-row" style="justify-content:center">' +
          button('generate', ICONS.spark + '生成' + state.shift + '→' + nextShift + '交接', '', 'primary') +
          button('open-audit', ICONS.print + '预览今日台账', '', 'secondary') +
        '</div>' +
      '</section>';
    return;
  }

  const followCount = current.items.followUps.length;
  const abCount = current.items.abnormalVitals?.length ?? 0;
  const missingCount = current.items.missing.length;
  const keyCount = current.items.keyRecords.length;
  const g = current.items.guardStats;

  const missingByBed = new Map();
  for (const item of current.items.missing) {
    if (!missingByBed.has(item.bed)) missingByBed.set(item.bed, []);
    missingByBed.get(item.bed).push(item.text.replace(/^缺/, ''));
  }

  const audioTitle = speechState === 'playing' ? '正在语音播报交接摘要…' : speechState === 'paused' ? '播报已暂停 · 点击继续' : '一键语音播报交接摘要';
  const audioIcon = speechState === 'playing' ? ICONS.pause : ICONS.play;
  const audioLabel = speechState === 'playing' ? '暂停播报' : speechState === 'paused' ? '继续播报' : '开始语音播报';
  const dirLabel = (current.fromShift || '日班') + ' → ' + (current.toShift || '晚班');

  main.innerHTML =
    pageHead('双向交接班', dirLabel + ' · ' + (FLOOR_NAMES[current.floor || state.floor] || '一楼护理区'),
      tag('第 ' + current.version + ' 版 · ' + statusLabel, statusTone)) +
    '<div class="stack handoff-grid">' +
      (!preview
        ? '<div class="button-row" style="display:grid;grid-template-columns:1.5fr 1fr">' +
            button('generate', ICONS.spark + '生成新版（' + state.shift + '→' + nextShift + '）', '', 'primary') +
            button('open-audit', ICONS.print + '审计台账', '', 'secondary') +
          '</div>'
        : '') +
      (stale ? '<div class="notice warning"><div class="notice-inline">' + ICONS.event + '<b>交接来源已更新</b></div><p>护理记录或预警状态有变动，请重新生成新版交接单再双签。</p></div>' : '') +

      '<section class="surface stack">' +
        '<div class="ai-brief">' +
          '<span class="ai-brief-orb ai-orb">' + ICONS.spark + '</span>' +
          '<div><b>本班重点已自动归类</b><p class="muted" style="margin-top:.12rem">' +
            followCount + ' 项不适待跟进，' + abCount + ' 项体征预警，' + missingCount + ' 项待补录，' + keyCount + ' 项新增/更正。</p></div>' +
        '</div>' +
        '<div class="handoff-kpis">' +
          '<div class="handoff-kpi k-danger"><b>' + (followCount + abCount) + '</b><span>异常 / 跟进</span></div>' +
          '<div class="handoff-kpi k-warn"><b>' + missingCount + '</b><span>待补录</span></div>' +
          '<div class="handoff-kpi k-ok"><b>' + keyCount + '</b><span>本班记录</span></div>' +
        '</div>' +
        (g
          ? '<div class="guard-mini-grid">' +
              '<div class="gm-cell"><b class="num">' + g.roundChecks + '</b><span>弹性巡视</span></div>' +
              '<div class="gm-cell is-ok"><b class="num">' + g.savedTrips + '</b><span>省折返次</span></div>' +
              '<div class="gm-cell"><b class="num">' + g.avgRespSec + 's</b><span>平均响应</span></div>' +
              '<div class="gm-cell"><b class="num">' + g.crossFloorBlocked + '</b><span>拦截串层</span></div>' +
            '</div>'
          : '') +
        '<div class="audio-bar' + (speechState === 'playing' ? ' is-playing' : '') + '">' +
          '<button type="button" class="audio-btn" data-action="toggle-speech" aria-label="' + audioLabel + '">' + audioIcon + '</button>' +
          '<div class="audio-mid">' +
            '<span class="audio-title">' + audioTitle + '</span>' +
            '<div class="audio-waves" aria-hidden="true">' + '<span></span>'.repeat(16) + '</div>' +
          '</div>' +
          (speechState !== 'idle' ? '<button type="button" class="audio-btn stop" data-action="stop-speech" aria-label="停止播报">' + ICONS.stop + '</button>' : '') +
        '</div>' +
      '</section>' +

      '<section class="glass group-card' + (followCount ? ' is-danger' : '') + '">' +
        '<div class="group-title"><span>' + (followCount ? '<span class="pulse-dot" aria-hidden="true" style="margin-right:.35rem"></span>' : '') +
          '待跟进不适（' + followCount + '）</span>' + (followCount ? tag('置顶必核', 'danger') : tag('无异常', 'ok')) + '</div>' +
        (followCount
          ? current.items.followUps.map(item =>
              '<div class="summary-row line"><div><b>' + e(labelBed(item.bed)) + '</b><p>' + e(item.text) + '</p></div>' +
              (item.ref ? button('record', '来源', item.ref + ':' + item.version, 'danger sm') : '') + '</div>').join('')
          : '<p class="muted">本班暂无未闭环的不适记录。</p>') +
      '</section>' +

      (abCount
        ? '<section class="glass group-card is-warn">' +
            '<div class="group-title"><span>体征超标 / 饮食关注（' + abCount + '）</span>' + tag('复测提醒', 'warning') + '</div>' +
            current.items.abnormalVitals.map(item =>
              '<div class="summary-row line"><div><b>' + e(labelBed(item.bed)) + '</b><p>' + e(item.text) + '</p></div>' +
              (item.ref ? button('record', '核对', item.ref + ':' + item.version, 'sm') : '') + '</div>'
            ).join('') +
          '</section>'
        : '') +

      '<section class="glass group-card' + (missingCount ? ' is-warn' : '') + (abCount ? ' span-full' : '') + '">' +
        '<div class="group-title"><span>待补录（' + missingCount + '）</span>' +
          (missingCount ? '<span class="muted">涉及 ' + missingByBed.size + ' 张床</span>' : tag('全部齐全', 'ok')) + '</div>' +
        (missingCount
          ? '<div class="missing-pill-list">' + Array.from(missingByBed.entries()).map(([bedId, list]) =>
              '<span class="missing-chip"><b>' + e(labelBed(bedId)) + '</b><span>缺 ' + e(list.join('、')) + '</span></span>'
            ).join('') + '</div>'
          : '<p class="muted">所有启用床位今日六项必填均已记录。</p>') +
      '</section>' +

      '<details class="collapse-card"' + (keyCount > 0 && followCount === 0 && abCount === 0 ? ' open' : '') + '>' +
        '<summary><span>本班新增 / 更正记录（' + keyCount + '）</span><span class="collapse-chevron">' + ICONS.chevron + '</span></summary>' +
        (keyCount
          ? current.items.keyRecords.map(item =>
              '<div class="summary-row line"><div><b>' + e(labelBed(item.bed)) + '</b><p>' + e(item.text) + '</p></div>' +
              (item.ref ? button('record', '来源', item.ref + ':' + item.version, 'sm') : '') + '</div>').join('')
          : '<p class="muted summary-row">本班暂无新增或更正的常规记录。</p>') +
      '</details>' +

      '<section class="surface stack">' +
        (preview
          ? '<label>交接备注<textarea id="handoff-notes" maxlength="300" placeholder="补充需要' + e(preview.toShift) + '重点留意的事项（如夜间起身、复测血压）">' + e(preview.notes) + '</textarea></label>' +
            '<div class="button-row">' +
              button('publish', '确认发布（' + preview.fromShift + ' → ' + preview.toShift + '）', '', 'primary full') +
              button('generate', '重新生成草稿', '', 'ghost full') +
            '</div>'
          : (current.notes ? '<div><h3>交接备注</h3><p style="margin-top:.25rem">' + e(current.notes) + '</p></div>' : '') +
            '<div class="line"><span class="muted">交班人：' + e(current.author) + ' · ' + e(dateTime(current.publishedAt)) + '</span>' +
              tag(current.hash || auditHash(current), 'subtle') + '</div>' +
            (current.receivedAt
              ? '<div class="notice"><div class="notice-inline">' + ICONS.check + '<b>已双签交接</b></div><p>接班人：' + e(current.receiver) + ' · ' + e(dateTime(current.receivedAt)) + '</p></div>'
              : (state.shift === current.toShift && !stale
                  ? button('receive', ICONS.check + '确认接班（' + current.toShift + '签收）', current.version, 'primary full')
                  : '<p class="muted">' + (stale ? '等待更新交接单后再签收。' : '已发布，点击右上角切至「' + e(current.toShift) + '」即可模拟接班签收。') + '</p>')) +
            '<p class="muted" style="font-size:.75rem">' + ICONS.eyeOff + ' 全屋无摄像头 · AI 摘要仅作交接辅助，不替代医疗诊断</p>') +
      '</section>' +
    '</div>';
}

function displaySheet(content) {
  sheet.innerHTML = content;
  if (!sheet.open) sheet.showModal();
  updateLiveTimers();
}

function frame(title, content, { badge = '', orb = false, extraClass = '', padEnd = false } = {}) {
  return '<div class="sheet-handle" aria-hidden="true"></div>' +
    '<div class="sheet-form ' + extraClass + (padEnd ? ' sheet-pad-end' : '') + '">' +
      '<div class="sheet-title">' +
        '<div class="sheet-title-left">' +
          (orb ? '<span class="sheet-mini-orb ai-orb">' + ICONS.spark + '</span>' : '') +
          '<h2 id="sheet-title">' + e(title) + '</h2>' + badge +
        '</div>' +
        '<button type="button" class="icon-button" aria-label="关闭" data-action="close">×</button>' +
      '</div>' +
      content +
    '</div>';
}

function bedOptions(selected) {
  return option('', '请选择床位', selected) + sortedBeds(state).map(bed =>
    option(bed.id, labelBed(bed.id) + (bed.room ? '（' + bed.room + '房 · ' + bed.level + '）' : ''), selected)
  ).join('');
}

function openEntry(bed = '', kind = '', batch = '', auto = false) {
  activeAlertSheetId = '';
  const records = batch ? state.records.filter(record => record.batch === batch) : [];
  if (batch && !records.length) throw new Error('未找到记录批次。');
  const record = records[0];
  entry = {
    id: unique(),
    bed: record?.bed ?? bed,
    date: record?.date ?? BUSINESS_DATE,
    quote: '',
    input: '文字输入',
    entries: records.map(prior => ({
      kind: prior.kind,
      value: { ...prior.value, ...(prior.kind === 'event' && prior.value.followUp === '已关闭' ? { followUp: '待现场核实' } : {}) },
      period: prior.period,
      source: prior.source,
      evidence: prior.evidence,
      input: prior.input
    })),
    reviewed: false,
    needsReview: false,
    autoCheckRound: true,
    baseBed: record?.bed ?? bed,
    baseKind: kind,
    correction: record ? { batch, versions: Object.fromEntries(records.map(item => [item.id, item.version])) } : null,
    issues: [],
    editing: [],
    original: records,
    suggested: '',
    dirty: false,
    replaceConflict: false,
    source: record?.source ?? '护理员观察',
    speechStatus: '',
    ambiguous: false
  };
  if (kind && kind !== 'event') addField(kind);
  drawEntry();
  if (auto) startRecognition();
}

function addField(kind) {
  if (!entry.entries.some(field => field.kind === kind)) {
    entry.entries.push({
      kind,
      value: kind === 'event' ? { note: '', followUp: '待现场核实' } : {},
      period: '',
      source: kind === 'event' ? '待确认' : entry.source
    });
  }
}

function inputField(field) {
  const v = field.value;
  const attr = name => ' data-kind="' + field.kind + '" data-field="' + name + '"';
  const numeric = (name, label, extra = 'min="0" max="300" step="1"') =>
    '<label>' + label + '<input type="number" inputmode="decimal" ' + extra + attr(name) + ' value="' + e(v[name]) + '"></label>';
  const select = (name, label, choices, current) => '<label>' + label + '<select' + attr(name) + '>' +
    choices.map(choice => option(choice, choice || '请选择', current ?? '')).join('') + '</select></label>';
  let inner = '';
  if (field.kind === 'event') {
    inner = '<label>不适原话或观察<textarea maxlength="300"' + attr('note') + ' placeholder="请如实记录老人自述或现场观察">' + e(v.note) + '</textarea></label>' +
      '<div class="field-grid">' + select('source', '来源', sources, field.source) +
      select('followUp', '跟进状态', ['待现场核实', '待跟进'], v.followUp) + '</div>';
  } else {
    if (field.kind === 'bp') inner = '<div class="field-grid">' + numeric('systolic', '收缩压（高压）') + numeric('diastolic', '舒张压（低压）') + '</div>';
    if (field.kind === 'temp') inner = numeric('celsius', '体温（℃）', 'min="33" max="43" step="0.1" placeholder="如 36.6"');
    if (field.kind === 'urine' || field.kind === 'stool') inner = numeric('count', '次数（今日累计）', 'min="0" max="99" step="1"');
    if (field.kind === 'meal') inner = '<label>进食备注（可选）<input type="text" maxlength="20"' + attr('note') + ' value="' + e(v.note) + '" placeholder="如 八成饱 / 半碗流食"></label>';
    const labels = {
      bp: ['', '未测', '未知'],
      temp: ['', '未测', '未知'],
      meal: ['', '正常', '偏少', '拒食', '有异常', '未知'],
      rounds: ['', '正常', '已巡视', '有异常', '未知'],
      stool: ['', '正常', '有异常', '未知'],
      urine: ['', '正常', '有异常', '未知']
    };
    inner += '<div class="field-grid">' + select('status', '记录状态', labels[field.kind], v.status) +
      select('period', '发生时段', ['', '早上', '中午', '下午', '晚上', '刚才'], field.period) + '</div>';
  }
  const requiredEvent = field.kind === 'event' && (entry.needsReview || entry.correction);
  return '<section class="field-card' + (field.kind === 'event' ? ' is-event' : '') + '">' +
    '<div class="line">' +
      '<span class="parsed-badge is-' + field.kind + '" style="' + (field.kind === 'event' ? 'background:var(--danger-bg);color:var(--danger-text);' : '') + '">' +
        ICONS[field.kind] + FIELDS[field.kind] + '</span>' +
      (entry.correction || requiredEvent ? '' : button('remove-field', '移除', field.kind, 'ghost sm')) +
    '</div>' + inner +
    (field.evidence ? '<p class="parsed-evidence">原话片段：“' + e(field.evidence) + '”</p>' : '') +
    '</section>';
}

function drawEntry() {
  const sample = entry.correction ? 'correct' : entry.baseKind && FIXTURES[entry.baseKind] ? entry.baseKind : 'routine';
  const activeBeds = sortedBeds(state);
  const targetBed = entry.bed ? bedById(state, entry.bed) : null;
  const compact = !listening && !entry.dirty && Boolean(entry.quote && entry.entries.length);

  const orbInner = listening
    ? '<span class="orb-waves" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></span>'
    : ICONS.mic;
  const bubbleText = listening
    ? (entry.speechStatus || '我在听，请说出床位和护理情况…')
    : (entry.speechStatus || '点击麦克风开始说话，或载入示例 / 蓝牙读数');

  const voiceStage =
    '<div class="voice-stage' + (listening ? ' is-listening' : '') + '">' +
      '<div class="orb-stage">' +
        '<span class="orb-pulse" aria-hidden="true"></span>' +
        '<span class="orb-pulse delay" aria-hidden="true"></span>' +
        '<button type="button" class="voice-orb-btn ai-orb" data-action="recording" aria-label="' + (listening ? '停止录音' : '开始录音') + '">' +
          orbInner +
        '</button>' +
      '</div>' +
      '<p class="ai-bubble" id="entry-status" role="status">' + e(bubbleText) + '</p>' +
      '<span class="muted" style="font-size:.76rem">' + (listening ? '再点一次停止录音并自动解析' : '转写确认后原音频自动销毁 · 仅留脱敏记录') + '</span>' +
      '<div class="sample-strip">' +
        '<button type="button" class="sample-chip" data-action="sample" data-value="' + sample + '"><span class="sample-dot ok"></span>' + (entry.correction ? '示例：更正床位' : '示例：六项全录') + '</button>' +
        (!entry.correction && !entry.baseKind
          ? '<button type="button" class="sample-chip" data-action="sample" data-value="abnormal"><span class="sample-dot danger"></span>示例：体征偏高</button>' +
            '<button type="button" class="sample-chip" data-action="sample" data-value="increment"><span class="sample-dot ok"></span>示例：排便+1累计</button>' +
            '<button type="button" class="sample-chip" data-action="sample" data-value="event"><span class="sample-dot danger"></span>示例：不适自述</button>' +
            '<button type="button" class="sample-chip" data-action="sample" data-value="alias"><span class="sample-dot warn"></span>示例：窗边床</button>'
          : '') +
      '</div>' +
      (!entry.correction
        ? '<div class="bt-strip">' +
            '<span class="bt-label">' + ICONS.bluetooth + ' 蓝牙体征仪回填</span>' +
            '<div class="bt-btns">' +
              '<button type="button" class="bt-chip" data-action="bt-fill" data-value="normal">正常读数</button>' +
              '<button type="button" class="bt-chip is-warn" data-action="bt-fill" data-value="high">偏高演示</button>' +
            '</div>' +
          '</div>'
        : '') +
      '<div class="voice-input-wrap">' +
        '<label>原话或转写<textarea id="transcript" maxlength="600" placeholder="例：7床大便两次，血压136/82，体温36.6度，早饭正常，巡视正常">' + e(entry.quote) + '</textarea></label>' +
        button('parse', ICONS.spark + (entry.correction ? '解析纠正内容' : '解析为结构化记录'), '', (entry.dirty ? 'primary' : 'secondary') + ' full', 'parse-btn') +
      '</div>' +
    '</div>';

  const anomalyItems = [];
  const fieldsHtml = entry.entries.map(field => {
    if (field.kind === 'event' || entry.editing.includes(field.kind) || validateEntry(field)) return inputField(field);
    const anomaly = vitalAnomaly(field.kind, field.value, targetBed);
    if (anomaly) anomalyItems.push({ kind: field.kind, value: field.value, anomaly });
    const incHint = field.value.delta != null && field.value.baseCount != null
      ? '原 ' + field.value.baseCount + ' 次 → 本次 +' + field.value.delta + ' 自动累计'
      : '';
    return '<article class="parsed-card' + (anomaly ? ' is-' + anomaly.tone : '') + '">' +
      '<div class="parsed-top">' +
        '<span class="parsed-badge is-' + field.kind + '">' + ICONS[field.kind] + FIELDS[field.kind] + '</span>' +
        '<button type="button" class="edit-mini" data-action="edit-field" data-value="' + field.kind + '">修改</button>' +
      '</div>' +
      '<div class="parsed-val">' + e(valueText(field.kind, field.value)) + '</div>' +
      '<div class="parsed-meta">' +
        e(field.source === '设备自动采集' ? '蓝牙设备自动回填' : (field.period || '今日记录')) +
        (anomaly ? ' · <strong class="inline-' + anomaly.tone + '">' + e(anomaly.short) + '</strong>' : '') +
      '</div>' +
      (incHint ? '<div class="parsed-inc">' + e(incHint) + '</div>' : '') +
      (field.evidence ? '<div class="parsed-evidence">“' + e(field.evidence) + '”</div>' : '') +
      '</article>';
  }).join('');

  // 复核门控覆盖两类高风险输入：不适自述(event) 与 超标体征 —— 后者此前漏了门控。
  const showReview = entry.entries.some(field => field.kind === 'event') || anomalyItems.length > 0;
  const canPromoteAnomaly = !entry.correction && !entry.entries.some(field => field.kind === 'event') && anomalyItems.length > 0;
  const canAdd = !entry.correction;
  const remainingKinds = Object.keys(FIELDS).filter(kind => !entry.entries.some(field => field.kind === kind));
  const known = state.records.filter(record => record.bed === entry.bed && record.date === entry.date && record.batch !== entry.correction?.batch);
  const duplicate = entry.correction && entry.bed !== entry.original[0]?.bed &&
    known.some(record => entry.entries.some(field => field.kind === record.kind && field.kind !== 'event'));

  const title = entry.correction ? '更正已保存记录' : compact ? '已提取 ' + entry.entries.length + ' 项记录' : '语音 / 蓝牙护理记录';
  const titleBadge = listening ? tag('实时听写中', 'ok') : compact ? tag('已解析', '') : entry.correction ? tag('更正模式', 'warning') : '';

  const before = entry.correction ? '<div class="notice"><b>原记录 · ' + e(labelBed(entry.original[0].bed)) +
    '</b><p>' + e(entry.original.map(record => FIELDS[record.kind] + ' ' + valueText(record.kind, record.value)).join('，')) + '</p></div>' : '';

  const bedPicker =
    '<div class="stack" style="gap:.4rem">' +
      '<span class="label-title">确认床位' + (entry.bed ? ' · 已选 ' + e(labelBed(entry.bed)) + (targetBed ? '（' + targetBed.level + '）' : '') : '（必选）') + '</span>' +
      (entry.suggested ? button('select-suggestion', ICONS.spark + '采纳建议：' + e(labelBed(entry.suggested)), entry.suggested, 'primary sm') : '') +
      '<div class="bed-picker-grid" role="group" aria-label="确认床位">' +
        activeBeds.map(bed => {
          const picked = entry.bed === bed.id;
          return '<button type="button" class="bed-pick" data-action="pick-bed" data-value="' + e(bed.id) + '" aria-pressed="' + picked + '">' +
            e(bed.code) + '床' + (picked ? ' ' + ICONS.check : '') + '</button>';
        }).join('') +
      '</div>' +
    '</div>';

  const meta =
    '<label>发生日期<select id="entry-date">' +
      option(BUSINESS_DATE, dateHeading(BUSINESS_DATE), entry.date) +
      option(PREV_DATE, dateHeading(PREV_DATE), entry.date) +
    '</select></label>' +
    (entry.entries.some(field => field.kind !== 'event')
      ? '<label>日常记录来源<select id="entry-source">' + sources.map(source => option(source, source, entry.source)).join('') + '</select></label>'
      : '');

  displaySheet(frame(title,
    before +
    (compact
      ? '<details class="sheet-details"><summary><span class="quote-preview">来源：“' + e(entry.quote) + '”</span><span>重录 / 修改 ▾</span></summary><div class="stack">' + voiceStage + '</div></details>'
      : voiceStage) +
    entry.issues.map(issue => '<div class="notice warning"><div class="notice-inline">' + ICONS.event + '<span>' + e(issue) + '</span></div></div>').join('') +
    bedPicker +
    (canPromoteAnomaly
      ? '<div class="notice danger notice-row">' +
          '<div style="flex:1;min-width:0"><b>体征超标提醒</b><p style="font-size:.8rem">' + e(anomalyItems.map(a => a.anomaly.text).join('；')) + '</p></div>' +
          button('promote-anomaly', '转为待跟进', '', 'danger sm') +
        '</div>'
      : '') +
    (duplicate ? '<label class="notice warning check"><input type="checkbox" id="replace-conflict"' + (entry.replaceConflict ? ' checked' : '') +
      '>已核对目标床的同日记录，以本次更正作为最新记录</label>' : '') +
    (showReview ? '<div class="notice danger"><div class="notice-inline">' + ICONS.event + '<b>AI 不替代诊断 · 请人工核实后提交</b></div>' +
      '<label class="check"><input type="checkbox" id="entry-reviewed"' + (entry.reviewed ? ' checked' : '') + '>我已核对床位、来源与表述</label></div>' : '') +
    (fieldsHtml ? '<div class="fields-grid">' + fieldsHtml + '</div>' : '') +
    (canAdd && remainingKinds.length
      ? '<div class="stack" style="gap:.38rem"><span class="label-title">手动添加事项</span><div class="add-chips">' +
          remainingKinds.map(kind => '<button type="button" class="add-chip" data-action="add-field" data-value="' + kind + '">' + ICONS.plus + FIELDS[kind] + '</button>').join('') +
        '</div></div>'
      : '') +
    (!entry.correction && entry.date === BUSINESS_DATE && entry.entries.length
      ? '<label class="notice check" style="font-size:.83rem"><input type="checkbox" id="auto-check-round"' + (entry.autoCheckRound ? ' checked' : '') +
          '><span><b>照护即打卡</b>：保存后自动顺带核销本轮巡视，免整点重复打卡</span></label>'
      : '') +
    '<details class="sheet-details"><summary><span>' + e(dateHeading(entry.date)) + ' · ' + e(entry.source) + '</span><span>调整日期/来源 ▾</span></summary><div class="field-grid">' + meta + '</div></details>' +
    '<div class="sheet-footer">' +
      '<p class="notice danger" id="entry-error" role="alert" hidden></p>' +
      '<div class="button-row">' +
        button('close', '取消', '', 'ghost') +
        button('save-entry', (entry.correction ? '确认更正' : '确认保存') + (entry.entries.length ? '（' + entry.entries.length + ' 项）' : ''), '', 'primary') +
      '</div>' +
    '</div>',
    { badge: titleBadge, orb: true, extraClass: listening ? 'sheet-listening' : '' }
  ));

  if (listening) {
    sheet.querySelectorAll('button, input, select, textarea').forEach(control => {
      control.disabled = !['recording', 'close'].includes(control.dataset.action);
    });
  }
}

function applyTranscript(source, redraw = true) {
  if (!entry) return;
  if (!entry.quote.trim()) throw new Error('请先说出或输入记录内容。');
  const parsed = parseUtterance(entry.quote, state, { bed: entry.baseBed, kind: entry.baseKind, correction: entry.correction });
  if (!entry.correction || /今天|今日|昨天|昨日|昨晚/.test(entry.quote)) entry.date = parsed.date;
  entry.issues = parsed.issues;
  entry.suggested = parsed.suggested;
  entry.ambiguous = parsed.bedAmbiguous;
  entry.bed = parsed.bed;
  entry.dirty = false;
  entry.input = source;
  entry.source = '护理员观察';
  entry.reviewed = false;
  entry.needsReview = parsed.needsReview;
  entry.editing = [];
  if (entry.correction) {
    if (parsed.suggested && /(?:刚才|改成|改为|说错|不是)/.test(entry.quote)) {
      entry.bed = parsed.suggested;
      entry.suggested = '';
      entry.issues = entry.issues.filter(issue => !issue.startsWith('口述床号'));
    }
    for (const field of parsed.entries) {
      const index = entry.entries.findIndex(item => item.kind === field.kind);
      if (index !== -1) entry.entries[index] = { ...entry.entries[index], ...field, period: field.period && field.period !== '刚才' ? field.period : entry.entries[index].period };
      else if (field.kind === 'event') entry.entries.push(field);
      else entry.issues.push('这批记录没有' + FIELDS[field.kind] + '。请单独录入。');
    }
  } else {
    entry.entries = parsed.entries;
    if (entry.baseKind && !entry.entries.some(field => field.kind === entry.baseKind)) addField(entry.baseKind);
  }
  if (redraw) drawEntry();
}

function showQuickRound(bedId) {
  activeAlertSheetId = '';
  const bed = bedById(state, bedId);
  if (!bed) return;
  const rs = roundStatus(state, bed);
  const reasons = [
    'NFC 门牌碰一碰 · 常规巡视',
    '顺路协助翻身 / 换尿垫',
    '送水 / 协助进食顺带核销',
    '夜间听诊 / 盖被核查'
  ];
  displaySheet(frame('照护即打卡 · ' + labelBed(bedId),
    '<div class="notice' + (rs.tone === 'danger' ? ' danger' : rs.tone === 'warning' ? ' warning' : '') + '">' +
      '<div class="notice-inline">' + ICONS.nfc + '<b>' + e(rs.label) + '</b></div>' +
      '<p>无需苦等整点！只要因照护实际到床，即可弹性核销本轮巡视并重置 ' + rs.interval + ' 分钟倒计时，彻底解决“刚去过却打不了卡”。</p>' +
    '</div>' +
    '<div class="stack" style="gap:.45rem">' +
      '<span class="label-title">选择本次到场原因（一键核销）</span>' +
      reasons.map((r, idx) =>
        '<button type="button" class="reason-btn" data-action="commit-round" data-value="' + e(bedId + '|' + r + '|' + (idx > 0 ? '1' : '0')) + '">' +
          '<span>' + e(r) + '</span>' +
          tag(idx > 0 ? '顺带省折返' : 'NFC 核销', idx > 0 ? 'ok' : 'subtle') +
        '</button>'
      ).join('') +
    '</div>' +
    '<p class="muted" style="font-size:.76rem">上次核销：' + e((bed.roundState?.lastAt || '--') + ' · ' + (bed.roundState?.lastReason || '常规')) + '</p>',
    { badge: tag(bed.level + '护理', levelMeta(bed.level).tone), padEnd: true }
  ));
}

function showAlertSheet(alertId) {
  const alert = state.alerts.find(a => a.id === alertId);
  if (!alert) throw new Error('未找到该预警记录。');
  activeAlertSheetId = alertId;
  const bed = bedById(state, alert.bed);
  const isDanger = alert.severity === 'danger';
  const isDone = alert.status === 'resolved' || alert.status === 'false_alarm';
  const intents = ['协助如厕', '需要饮水', '协助翻身', '身体不适'];

  const statusTag = alert.status === 'pending'
    ? tag('待接单', 'danger')
    : alert.status === 'accepted'
      ? tag('已接单 · 赶往中', 'warning')
      : alert.status === 'arrived'
        ? tag('已到场 · ' + alert.responseSec + 's', 'ok')
        : alert.status === 'false_alarm'
          ? tag('已标误报', 'warning')
          : tag('已处置闭环', 'ok');

  displaySheet(frame(labelBed(alert.bed) + ' · ' + alert.kind,
    '<div class="alert-hero ' + (isDanger ? 'is-danger' : 'is-warn') + '">' +
      '<div class="line">' +
        '<span class="notice-inline">' + ICONS.radar + '<b>' + e(alert.floor + '-' + alert.room + ' 房') + ' · ' + e(bed?.level || '') + '护理</b></span>' +
        '<span class="sla-clock num" data-alert-timer="' + e(alert.id) + '">' + (alert.responseSec != null ? alert.responseSec + ' 秒到场' : '00:12') + '</span>' +
      '</div>' +
      '<p style="margin-top:.3rem">' + e(alert.summary) + '</p>' +
      '<div class="risk-row" style="margin-top:.45rem">' +
        tag('无摄像头 · 纯非视觉', 'ok') +
        tag(alert.gateway + ' 硬绑定 · 防串层', 'subtle') +
        (bed?.tags || []).map(t => tag(t, 'subtle')).join('') +
      '</div>' +
    '</div>' +

    (alert.code === 'demo-call'
      ? '<div class="stack" style="gap:.4rem">' +
          '<span class="label-title">表达困难老人 · 快捷意图识别</span>' +
          '<div class="intent-grid">' +
            intents.map(it =>
              '<span class="intent-pill' + (it === alert.intent ? ' is-active' : '') + '">' + e(it) + '</span>'
            ).join('') +
          '</div>' +
        '</div>'
      : '') +

    (alert.comfortSent
      ? '<div class="notice"><div class="notice-inline">' + ICONS.bell + '<b>已向房间发送安抚反馈</b></div><p>床头/卫生间绿灯已亮并播报：“护理员正在赶来，请扶稳勿急”</p></div>'
      : '') +

    '<section class="timeline-card">' +
      '<div class="line" style="margin-bottom:.55rem">' +
        '<h3>无摄像头客观事件时间轴</h3>' +
        '<span class="muted" style="font-size:.74rem">解决认知障碍无法自述</span>' +
      '</div>' +
      '<ol class="obj-timeline">' +
        alert.timeline.map(step =>
          '<li>' +
            '<span class="tl-dot" aria-hidden="true"></span>' +
            '<div class="tl-body">' +
              '<div class="tl-top"><b class="num">' + e(step.time) + '</b><span class="tl-src">' + e(step.source) + '</span></div>' +
              '<p>' + e(step.text) + '</p>' +
            '</div>' +
          '</li>'
        ).join('') +
      '</ol>' +
      '<p class="muted" style="font-size:.73rem;margin-top:.45rem">' + ICONS.eyeOff + ' 仅采集毫米波点云坐标与微动状态，全程零影像留存</p>' +
    '</section>' +

    (!isDone
      ? (alert.status === 'pending'
          ? '<div class="stack" style="gap:.5rem">' +
              button('alert-accept', ICONS.check + '接单 · 我这就去（同步床头安抚）', alert.id, 'primary full') +
              '<p class="muted" style="text-align:center;font-size:.76rem">超时 60 秒未接单将升级至 1F 同层替补 → 护士站，绝不乱串其他楼层</p>' +
            '</div>'
          : alert.status === 'accepted'
            ? button('alert-arrive', ICONS.nfc + '确认到场（同步顺带核销本轮巡视）', alert.id, 'primary full')
            : '<div class="stack" style="gap:.65rem">' +
                '<label>现场核实与处置结果<textarea id="alert-note" maxlength="300" placeholder="例：已协助老人安全返回床铺，意识清楚，无跌倒外伤">已协助老人安全返回床铺，意识清楚，血压复测平稳</textarea></label>' +
                '<label class="check" style="font-size:.84rem"><input type="checkbox" id="alert-to-event" checked>同步写入待跟进不适记录（交接班置顶提醒）</label>' +
                button('alert-resolve', ICONS.check + '完成处置并归档审计链', alert.id, 'primary full') +
              '</div>') +
        '<div class="false-box">' +
          '<div class="line"><span class="label-title">若现场确认为误报 · 一键标记反哺降误报</span><span class="muted" style="font-size:.74rem">当前抑制率 <b class="num">' + state.falseAlarmStats.suppressedRate + '%</b></span></div>' +
          '<div class="add-chips">' +
            FALSE_ALARM_REASONS.map(r =>
              '<button type="button" class="add-chip" data-action="alert-false" data-value="' + e(alert.id + '|' + r) + '">' + e(r) + '</button>'
            ).join('') +
          '</div>' +
        '</div>'
      : '<div class="notice' + (alert.status === 'false_alarm' ? ' warning' : '') + '">' +
          '<b>' + (alert.status === 'false_alarm' ? '已标记为误报：' + e(alert.falseReason) : '已处置闭环：' + e(alert.resolution)) + '</b>' +
          '<p>' + (alert.status === 'false_alarm' ? '已反馈至该房间雷达阈值策略，减少后续打扰。' : '完整时间轴与响应时长已记入民政/保险审计链。') + '</p>' +
        '</div>'),
    { badge: statusTag, padEnd: true }
  ));
}

function showCrossFloorSheet() {
  activeAlertSheetId = '';
  displaySheet(frame('防串层楼层硬绑定路由',
    '<div class="route-diagram">' +
      '<div class="rd-node"><b>房间固定节点</b><span>MAC + 房号硬绑定</span></div>' +
      '<span class="rd-arrow" aria-hidden="true">→</span>' +
      '<div class="rd-node is-accent"><b>楼层专属网关</b><span>1F/2F/3F 物理隔离</span></div>' +
      '<span class="rd-arrow" aria-hidden="true">→</span>' +
      '<div class="rd-node"><b>当班主责终端</b><span>超时仅同层升级</span></div>' +
    '</div>' +
    '<p class="muted" style="font-size:.82rem">解决传统手环“三楼老人呼叫传到四楼手表”导致设备闲置的顽疾：信号不再跨楼板盲广播，由楼层网关精确校验后定向推送。</p>' +
    button('sim-cross-modal', ICONS.shield + '模拟一条跨层呼叫（测试拦截）', '', 'secondary full') +
    '<div class="stack" style="gap:.45rem">' +
      '<div class="line"><span class="label-title">近期已静默拦截的跨层信号</span>' + tag('累计 ' + state.crossFloorLogs.length + ' 次 · 0 误响', 'ok') + '</div>' +
      '<div class="kv-list">' +
        state.crossFloorLogs.slice(0, 6).map(item =>
          '<div class="cf-row">' +
            '<div class="line"><b>' + e(item.sourceFloor + '-' + item.room + ' 房 · ' + item.kind) + '</b><span class="muted num">' + e(item.time) + '</span></div>' +
            '<p class="muted" style="font-size:.78rem">精准送达：' + e(item.routedTo) + '（' + e(item.gateway) + '）</p>' +
          '</div>'
        ).join('') +
      '</div>' +
    '</div>',
    { badge: tag('1F 隔离生效', 'ok'), padEnd: true }
  ));
}

/** 路线详情：把"为什么这样走"摊开，算法可解释比结果好看更重要。 */
function showRouteSheet() {
  activeAlertSheetId = '';
  const plan = planRound(state);
  const rows = plan.order.map((stop, index) =>
    '<div class="kv-row">' +
      '<span class="num">' + (index + 1) + '</span>' +
      '<b>' + e(stop.code) + ' 床 · ' + e(stop.room) + ' 房</b>' +
      '<span class="muted">' + e(stop.level) + '</span>' +
      tag(stop.urgent ? '逾期优先' : stop.status === 'window' ? '弹性窗' : '常规', stop.urgent ? 'danger' : 'subtle') +
      '<span class="muted num">+' + stop.legMeters + ' m</span>' +
    '</div>'
  ).join('');
  displaySheet(frame('下一轮巡视路线 · 为什么这样走',
    '<div class="stats">' +
      '<div class="stat"><b>' + plan.totalMeters + '</b><span>优化后米数</span></div>' +
      '<div class="stat"><b>' + plan.baselineMeters + '</b><span>等级顺序米数</span></div>' +
      '<div class="stat stat-done"><b>' + plan.savedMeters + '</b><span>省下米数</span></div>' +
    '</div>' +
    '<p class="muted" style="font-size:.82rem">' +
      '规则：逾期床是<b>硬约束</b>必须最先覆盖；其余站点用<b>最近邻</b>初始化，再做 <b>2-opt</b> 局部翻转消除交叉路径。' +
      '相邻房间按中心距 4 米、步行速度 55 米/分估算。' +
    '</p>' +
    '<div class="stack" style="gap:.4rem">' + rows + '</div>' +
    '<p class="muted" style="font-size:.78rem">护士站（虚拟房号 100）出发，预计步行 ' + plan.walkMinutes + ' 分钟；不含每站照护操作时间。</p>' +
    scalingBlock(),
    { badge: tag(plan.urgentCount + ' 张逾期', plan.urgentCount ? 'danger' : 'ok'), padEnd: true }
  ));
}

/**
 * 规模化测算：4 床没有绕路空间，看不出 2-opt 的价值。
 * 这里用一组合成的 8 床布局现场跑同一套算法，明确标注"模拟"。
 */
function scalingBlock() {
  const levels = ['四级', '三级', '二级', '一级'];
  const beds = Array.from({ length: 8 }, (_, index) => ({
    id: 'sim' + index,
    code: String(index + 1),
    room: String(110 + index * 2),   // 隔一间取一间，人为制造绕路
    floor: '1F',
    level: levels[index % levels.length],
    active: true,
    roundState: { elapsedMin: index % 3 === 0 ? 120 : 10, lastAt: '08:00', countToday: 1, savedTrips: 0 }
  }));
  let simulated;
  try {
    simulated = planRound({ floor: '1F', beds, devices: [], records: [] });
  } catch { return ''; }
  const pct = simulated.baselineMeters ? Math.round((simulated.savedMeters / simulated.baselineMeters) * 100) : 0;
  return '<div class="notice" style="margin-top:.5rem">' +
    '<b>规模化测算（模拟 8 床 · 房间隔一间取一间）</b>' +
    '<p style="font-size:.78rem;margin:.25rem 0 0">' +
      '按护理等级顺序逐个走 <b>' + simulated.baselineMeters + ' 米</b> → 2-opt 优化后 <b>' + simulated.totalMeters + ' 米</b>，' +
      '省 <b>' + simulated.savedMeters + ' 米（' + pct + '%）</b>。床位数越多、房号越分散，收益越大。' +
    '</p>' +
  '</div>';
}

/**
 * 双终端离线协同演示：
 * 两台设备从同一基线各自离线操作（含一处刻意冲突），然后联网双向合并，
 * 现场比较 a⊕b 与 b⊕a 是否一致 —— 这就是"收敛"的可视化证明。
 */
function runCrdtDemo() {
  const clone = value => JSON.parse(JSON.stringify(value));
  const a = clone(state);
  const b = clone(state);
  a.deviceId = 'A-前台终端';
  b.deviceId = 'B-值班平板';

  const draftOf = (id, bed, kind, value, note) => ({
    id, bed, date: BUSINESS_DATE,
    entries: [{ kind, value, source: '护理员观察', period: '下午' }],
    quote: note, input: note, reviewed: true, autoCheckRound: false
  });

  saveBatch(a, draftOf('crdt-a-1', '9', 'temp', { celsius: 37.4 }, 'A 端离线：9 床体温 37.4'));
  checkOffRound(a, '9', { reason: 'A 端离线核销', via: '离线缓存' });
  saveBatch(b, draftOf('crdt-b-1', '8', 'bp', { systolic: 126, diastolic: 78 }, 'B 端离线：8 床血压 126/78'));
  checkOffRound(b, '8', { reason: 'B 端离线核销', via: '离线缓存' });
  saveBatch(b, draftOf('crdt-b-2', '9', 'temp', { celsius: 36.9 }, 'B 端离线：9 床体温 36.9'));

  const check = checkConvergence(a, b);
  const merged = check.left;
  const temp9 = currentRecords(merged, '9').get('temp');
  return { a, b, check, merged, temp9 };
}

function showCrdtSheet() {
  activeAlertSheetId = '';
  let demo;
  try { demo = runCrdtDemo(); } catch (error) {
    displaySheet(frame('双终端离线协同', '<p class="muted">演示失败：' + e(error.message) + '</p>'));
    return;
  }
  const { a, b, check, temp9 } = demo;
  const addedA = a.records.length - state.records.length;
  const addedB = b.records.length - state.records.length;
  const convergent = check.commutative && check.idempotent;
  const rows =
    '<div class="kv-list">' +
      '<div class="kv-row"><span class="muted">A 端离线新增</span><b>' + addedA + ' 条记录 · ' + (a.roundLogs.length - state.roundLogs.length) + ' 次核销</b></div>' +
      '<div class="kv-row"><span class="muted">B 端离线新增</span><b>' + addedB + ' 条记录 · ' + (b.roundLogs.length - state.roundLogs.length) + ' 次核销</b></div>' +
      '<div class="kv-row"><span class="muted">合并后总记录</span><b>' + demo.merged.records.length + ' 条（基线 ' + state.records.length + '）</b></div>' +
      '<div class="kv-row"><span class="muted">a⊕b 与 b⊕a</span>' + tag(convergent ? '逐字节一致' : '不一致！', convergent ? 'ok' : 'danger') + '</div>' +
      '<div class="kv-row"><span class="muted">幂等（重传同一副本）</span>' + tag(check.idempotent ? '状态不变' : '发生变化', check.idempotent ? 'ok' : 'danger') + '</div>' +
      '<div class="kv-row"><span class="muted">9 床体温最终值</span><b>' + (temp9 ? Number(temp9.value.celsius).toFixed(1) + ' ℃' : '—') + '（' + e(temp9?.origin || '—') + '）</b></div>' +
    '</div>' +
    '<div class="notice' + (convergent ? '' : ' danger') + '">' +
      '<b>' + (convergent ? '收敛证明：两种合并顺序结果完全相同' : '收敛失败：请检查合并规则') + '</b>' +
      '<p style="font-size:.78rem;margin:.25rem 0 0">' +
        '两端同时录了 9 床体温（37.4 与 36.9）。合并按 <b>(Lamport 时钟, 设备标识)</b> 定序，' +
        '落败的那条不会消失，而是保留在记录里并可被追溯 —— 这正是"不丢数据"的含义。' +
      '</p>' +
    '</div>' +
    '<p class="muted" style="font-size:.76rem">合并满足幂等 / 交换 / 结合三条性质，因此断网重连、重复上传、乱序同步，都不会让两端出现分歧状态。</p>';
  displaySheet(frame('双终端离线协同（CRDT）',
    rows +
    '<div class="button-row">' + button('rerun-crdt', '再跑一次', '', 'secondary full') + '</div>',
    { badge: tag(convergent ? '已收敛' : '未收敛', convergent ? 'ok' : 'danger'), padEnd: true }
  ));
}

/**
 * 选择性披露举证包：只给"一条记录 + 兄弟路径 + 根哈希"，
 * 第三方可验证该记录在册且未被改动，但看不到其他老人的任何数据。
 */
function showDisclosureSheet() {
  activeAlertSheetId = '';
  const records = state.records.filter(record => record.date === BUSINESS_DATE && record.kind !== 'event');
  const latest = records.at(-1);
  if (!latest) {
    displaySheet(frame('选择性披露举证包', '<p class="muted">当前业务日暂无可披露的记录。</p>'));
    return;
  }
  const pkg = buildDisclosurePackage(state, latest.id);
  const json = JSON.stringify(pkg, null, 2);
  displaySheet(frame('选择性披露举证包 · Merkle Proof',
    '<p class="muted" style="font-size:.82rem">' +
      '把这份 JSON 交给家属、监管或保险：他们只需重算兄弟路径，就能确认「' +
      e(labelBed(pkg.record.bed)) + ' 的' + e(FIELDS[pkg.record.kind] || pkg.record.kind) +
      '记录确实在册且未被改动」，而<b>看不到另外 ' + (pkg.leafCount - 1) + ' 条记录的任何内容</b>。' +
    '</p>' +
    '<div class="kv-list">' +
      '<div class="kv-row"><span class="muted">业务日</span><b>' + e(pkg.businessDate) + '</b></div>' +
      '<div class="kv-row"><span class="muted">当日记录数</span><b>' + pkg.leafCount + '</b></div>' +
      '<div class="kv-row"><span class="muted">Merkle 根</span><b class="num" style="font-size:.72rem;word-break:break-all">' + pkg.root.slice(0, 32) + '…</b></div>' +
      '<div class="kv-row"><span class="muted">证明路径长度</span><b>' + pkg.path.length + ' 层（log₂ 量级）</b></div>' +
      '<div class="kv-row"><span class="muted">自检结果</span>' + tag(pkg.verified ? '验证通过' : '验证失败', pkg.verified ? 'ok' : 'danger') + '</div>' +
    '</div>' +
    '<pre id="disclosure-json" style="font-size:.66rem;max-height:34vh;overflow:auto;background:rgba(0,0,0,.28);padding:.6rem;border-radius:.6rem;white-space:pre-wrap;word-break:break-all">' + e(json) + '</pre>' +
    '<div class="button-row">' + button('copy-disclosure', '复制举证包', '', 'primary full') + '</div>' +
    '<label><span class="label-title">第三方验真：粘贴任意举证包 JSON</span>' +
      '<textarea id="disclosure-input" rows="4" placeholder="粘贴上面的 JSON（或恶意篡改后的版本），点下面按钮验证"></textarea>' +
    '</label>' +
    button('verify-disclosure', '独立验真（不依赖本机记录）', '', 'secondary full'),
    { badge: tag('零知识式披露', 'ok'), padEnd: true }
  ));
}

function buildAuditHtml(handoff) {
  const counts = totals(state);
  const g = handoff?.items?.guardStats ?? summaryItems(state).guardStats;
  const rows = sortedBeds(state).map(bed => {
    const map = currentRecords(state, bed.id, BUSINESS_DATE);
    const cell = k => {
      const r = map.get(k);
      if (!r) return '<span class="muted">缺</span>';
      const a = vitalAnomaly(k, r.value, bed);
      return '<span class="' + (a ? 'audit-hot' : '') + '">' + e(compactValue(k, r.value, bed)) + (a ? '!' : '') + '</span>';
    };
    return '<tr>' +
      '<td><b>' + e(bed.room) + '</b> / ' + e(bed.code) + '床</td>' +
      '<td>' + e(bed.level) + '</td>' +
      '<td>' + cell('bp') + '</td>' +
      '<td>' + cell('temp') + '</td>' +
      '<td>' + cell('stool') + '</td>' +
      '<td>' + cell('urine') + '</td>' +
      '<td>' + cell('meal') + '</td>' +
      '<td>' + (bed.roundState?.countToday ?? 0) + '次</td>' +
    '</tr>';
  }).join('');

  const events = state.records.filter(r => r.kind === 'event');
  const hash = handoff?.hash || auditHash({ floor: state.floor, version: handoff?.version || 0, sourceRevision: state.revision });

  return '<div class="audit-paper">' +
    '<div class="audit-head">' +
      '<div>' +
        '<h3>暖伴 · 养老机构护理交接与安全审计单</h3>' +
        '<p>' + e(state.floor + ' ' + FLOOR_NAMES[state.floor]) + ' · 业务日期 ' + BUSINESS_DATE + ' · ' + e(handoff ? handoff.fromShift + ' → ' + handoff.toShift : state.shift + '实时快照') + '</p>' +
      '</div>' +
      '<div class="audit-hash"><b>校验码</b><span class="num">' + e(hash) + '</span></div>' +
    '</div>' +
    '<div class="audit-claim">合规声明：全屋无摄像头，仅采集非视觉脱敏状态；语音原音频转写确认后销毁；AI 仅作辅助记录与预警，不替代医疗诊断。</div>' +
    '<div class="audit-kpis">' +
      '<div><b class="num">' + counts.done + '/' + counts.total + '</b><span>六维记录完成</span></div>' +
      '<div><b class="num">' + g.roundChecks + ' 次</b><span>弹性巡视核销</span></div>' +
      '<div><b class="num">' + g.savedTrips + ' 次</b><span>顺手省折返</span></div>' +
      '<div><b class="num">' + g.avgRespSec + ' 秒</b><span>平均预警响应</span></div>' +
      '<div><b class="num">' + g.crossFloorBlocked + ' 次</b><span>防串层拦截</span></div>' +
    '</div>' +
    '<div class="audit-table-wrap"><table class="audit-table">' +
      '<thead><tr><th>房/床</th><th>等级</th><th>血压</th><th>体温</th><th>大便</th><th>小便</th><th>饮食</th><th>巡视</th></tr></thead>' +
      '<tbody>' + rows + '</tbody>' +
    '</table></div>' +
    (events.length
      ? '<div class="audit-sec"><h4>不适与重点跟进溯源</h4>' +
          events.map(ev => '<p>• <b>' + e(labelBed(ev.bed)) + '</b>（v' + ev.version + ' · ' + e(ev.value.followUp) + '）：' + e(ev.value.note) + (ev.value.closeNote ? ' → 处置：' + e(ev.value.closeNote) : '') + '</p>').join('') +
        '</div>'
      : '') +
    (state.alerts.length
      ? '<div class="audit-sec"><h4>非视觉预警响应 SLA 记录</h4>' +
          state.alerts.map(a => '<p>• <b>' + e(a.createdClock + ' ' + labelBed(a.bed) + ' ' + a.kind) + '</b>：' + (a.responseSec != null ? a.responseSec + '秒到场，' : '') + e(alertOutcomeText(a)) + '</p>').join('') +
        '</div>'
      : '') +
    '<div class="audit-sign">' +
      '<span>交班人签章：<b>' + e(handoff?.author || role(state)) + '</b> ' + e(handoff?.publishedAt ? dateTime(handoff.publishedAt) : '（待发布）') + '</span>' +
      '<span>接班人签章：<b>' + e(handoff?.receiver || '待签收') + '</b> ' + e(handoff?.receivedAt ? dateTime(handoff.receivedAt) : '') + '</span>' +
    '</div>' +
  '</div>';
}

function showAuditReport() {
  activeAlertSheetId = '';
  // 无草稿、无已发布交接单时（例如刚重置过），用当前数据合成一份"未发布预览"，
  // 否则 buildAuditHtml(null) 会抛错，按钮点了没反应。
  const published = state.handoffs.at(-1) || null;
  const latest = preview || published || {
    ...draftHandoff(state),
    version: 0,
    publishedAt: '',
    author: role(state),
    receivedAt: '',
    receiver: '',
    hash: '',
    hashFull: '',
    preview: true
  };
  const html = buildAuditHtml(latest);
  printSheet.innerHTML = html;
  displaySheet(frame('民政 / 保险举证级审计台账',
    html +
    '<div class="button-row" style="display:grid;grid-template-columns:1fr 1fr">' +
      button('print-audit', ICONS.print + '打印 / 存为 PDF', '', 'primary') +
      button('export-csv', ICONS.download + '导出 CSV 表格', '', 'secondary') +
    '</div>' +
    '<div class="button-row">' + button('open-disclosure', ICONS.shield + '生成选择性披露证明（Merkle Proof）', '', 'secondary full') + '</div>' +
    '<p class="muted" style="font-size:.74rem">举证链保证「整本台账未被改动」；Merkle 证明保证「只披露一条、其余零泄露」——两者互补。</p>',
    { badge: tag(latest.preview ? '未发布预览' : '可追溯留痕', latest.preview ? 'subtle' : 'ok'), padEnd: true }
  ));
}

const SpeechRecognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
const speechErrors = {
  'not-allowed': '麦克风权限未开启，可输入文字或点示例。',
  'service-not-allowed': '设备语音服务不可用，可输入文字或点示例。',
  'audio-capture': '没有可用的麦克风，可输入文字或点示例。',
  'no-speech': '没听清内容，请点麦克风重录或输入文字。',
  network: '语音服务网络异常，可重录或点示例。'
};

function startRecognition() {
  if (listening || !entry) return;
  if (!SpeechRecognition || !globalThis.isSecureContext) {
    entry.speechStatus = '当前浏览器无法直接录音，可点下方示例或蓝牙回填。';
    drawEntry();
    return;
  }
  cancelSpeech();
  const selected = entry;
  const session = new SpeechRecognition();
  session.lang = 'zh-CN';
  session.continuous = false;
  session.interimResults = true;
  session.maxAlternatives = 1;
  let finalText = '';
  let partialText = '';
  let error = '';
  recognizer = session;
  listening = true;
  selected.speechStatus = '正在请求麦克风，再点一次可停止…';
  drawEntry();
  session.onstart = () => {
    const status = sheet.querySelector('#entry-status');
    if (recognizer === session && status) status.textContent = '我在听，请说出床位和护理情况…';
  };
  session.onresult = event => {
    if (recognizer !== session) return;
    finalText = '';
    partialText = '';
    for (const result of Array.from(event.results)) {
      if (result.isFinal) finalText += result[0].transcript;
      else partialText += result[0].transcript;
    }
    const area = sheet.querySelector('#transcript');
    if (area) area.value = finalText + partialText;
  };
  session.onerror = event => {
    error = speechErrors[event.error] || '语音识别中断，请重录或点示例。';
  };
  session.onend = () => {
    if (recognizer !== session || entry !== selected) return;
    listening = false;
    recognizer = null;
    entry.speechStatus = error || (finalText ? '转写完成，请核对下方字段。' : '本次没有最终转写，可点麦克风重录或点示例。');
    if (finalText.trim()) {
      entry.quote = finalText.trim();
      applyTranscript('麦克风转写');
    } else {
      if (partialText.trim()) {
        entry.quote = partialText.trim();
        entry.dirty = true;
        entry.input = '麦克风临时转写';
      }
      drawEntry();
    }
  };
  try {
    session.start();
  } catch {
    recognizer = null;
    listening = false;
    selected.speechStatus = '麦克风启动失败，可重试或点示例。';
    drawEntry();
  }
}

function stopRecognition() {
  const session = recognizer;
  if (!session) return;
  const status = sheet.querySelector('#entry-status');
  if (status) status.textContent = '正在完成转写…';
  try { session.stop(); } catch { session.abort(); }
}

function showRecord(value) {
  activeAlertSheetId = '';
  const [id, version] = value.split(':');
  const record = state.records.find(item => item.id === id);
  if (!record) throw new Error('此记录已不可用。');
  const previous = version && String(record.version) !== version;
  const shown = previous ? record.prior.find(item => String(item.version) === version) : record;
  if (!shown) throw new Error('找不到该来源版本。');
  const issue = !previous && shown.kind === 'event' && shown.value.followUp !== '已关闭';
  const anomaly = shown.kind !== 'event' ? vitalAnomaly(shown.kind, shown.value, bedById(state, shown.bed)) : null;

  const rows = [
    ['发生时间', shown.date + (shown.period ? ' ' + shown.period : '')],
    ['记录来源', shown.source + ' · ' + shown.input],
    ['录入人员', shown.by + ' · ' + dateTime(shown.timestamp)],
    shown.quote ? ['录入原话', '“' + shown.quote + '”'] : null,
    shown.correctionQuote ? ['更正原话', '“' + shown.correctionQuote + '”'] : null,
    shown.revisedAt ? ['更正时间', shown.revisedBy + ' · ' + dateTime(shown.revisedAt)] : null,
    shown.value.closeNote ? ['跟进结果', shown.value.closeNote] : null
  ].filter(Boolean);

  displaySheet(frame(labelBed(shown.bed) + ' · ' + FIELDS[shown.kind],
    '<div class="notice' + (shown.kind === 'event' || anomaly?.tone === 'danger' ? ' danger' : anomaly?.tone === 'warning' ? ' warning' : '') + '">' +
      '<b class="num" style="font-size:1.25rem">' + e(valueText(shown.kind, shown.value)) + '</b>' +
      '<p>' + e(shown.kind === 'event' ? shown.value.followUp : anomaly ? anomaly.text : (shown.period || '今日记录')) + '</p>' +
    '</div>' +
    '<dl class="kv-list">' +
      rows.map(([k, v]) => '<div class="kv-row"><dt>' + e(k) + '</dt><dd>' + e(v) + '</dd></div>').join('') +
    '</dl>' +
    (record.prior.length
      ? '<div class="button-row">' +
          record.prior.map(item => button('record', '查看第 ' + item.version + ' 版', id + ':' + item.version, 'sm')).join('') +
          (previous ? button('record', '查看当前版本', id, 'secondary sm') : '') +
        '</div>'
      : '') +
    (issue
      ? '<label>实际跟进结果<textarea maxlength="300" id="follow-note" placeholder="填写复测数值或现场核实结果"></textarea></label>' +
        button('close-follow', ICONS.check + '确认关闭跟进', shown.id, 'primary full')
      : '') +
    (!previous ? button('correct', '更正本批记录', shown.batch, 'secondary full') : ''),
    { badge: tag('第 ' + shown.version + ' 版', previous ? 'warning' : 'subtle'), padEnd: true }
  ));
}

function showAlias(bed = '') {
  activeAlertSheetId = '';
  displaySheet(frame('记住常用称呼',
    '<label>常用称呼<input id="alias-name" maxlength="24" placeholder="例如：窗边床"></label>' +
    '<label>对应床位<select id="alias-bed">' + bedOptions(bed) + '</select></label>' +
    '<p class="muted">下次语音识别到该称呼时，将优先建议对应床位，保存前仍由您确认。</p>' +
    button('save-alias', '确认记住', '', 'primary full'),
    { orb: true, padEnd: true }
  ));
}

function showBedSettings(id = '') {
  activeAlertSheetId = '';
  const bed = bedById(state, id);
  displaySheet(frame(bed ? '管理床位' : '新增床位',
    '<div class="field-grid">' +
      '<label>床号<input id="bed-code" type="number" inputmode="numeric" min="1" max="999" value="' + e(bed?.code) + '"' + (bed ? ' readonly' : '') + '></label>' +
      '<label>房间号<input id="bed-room" maxlength="10" value="' + e(bed?.room ?? '106') + '" placeholder="如 106"></label>' +
    '</div>' +
    '<label>护理等级（自动匹配巡视频次）<select id="level-field">' +
      LEVELS.map(level => {
        const m = LEVEL_META[level];
        return option(level, m.label + ' · ' + m.desc + '（每 ' + m.intervalMin + ' 分钟）', bed?.level ?? '二级');
      }).join('') +
    '</select></label>' +
    '<label>风险标签（空格或逗号分隔）<input id="bed-tags" maxlength="60" value="' + e((bed?.tags || []).join(' ')) + '" placeholder="如 卧床 认知障碍 高血压"></label>' +
    '<label>基础病与照护说明<input id="bed-cond" maxlength="80" value="' + e(bed?.conditions ?? '') + '" placeholder="如 原发性高血压，早服降压药"></label>' +
    '<label class="check"><input type="checkbox" id="bed-active"' + (bed?.active !== false ? ' checked' : '') + '>在 ' + e(state.floor) + ' 看板启用</label>' +
    button('save-bed', '保存床位', id, 'primary full'),
    { padEnd: true }
  ));
}

function showReceipt(batch, correction, autoRound = null) {
  activeAlertSheetId = '';
  const records = state.records.filter(item => item.batch === batch);
  const bed = records[0]?.bed;
  displaySheet(frame(correction ? '更正已保存' : '记录已保存',
    '<div class="receipt-hero">' +
      '<span class="receipt-orb ai-orb">' + ICONS.checkLg + '</span>' +
      '<b>' + e(labelBed(bed)) + ' · 已写入 ' + records.length + ' 项记录</b>' +
    '</div>' +
    '<div class="notice"><p>' +
      e(records.map(record => FIELDS[record.kind] + ' ' + valueText(record.kind, record.value)).join('，')) +
    '</p></div>' +
    (autoRound
      ? '<div class="receipt-round">' +
          ICONS.nfc +
          '<div><b>照护即打卡 · 已顺带核销本轮巡视</b><p>免整点重复打卡，下次巡视 ' + autoRound.interval + ' 分钟后（累计已省 ' + totals(state).savedTrips + ' 次折返）</p></div>' +
        '</div>'
      : '') +
    '<div class="stack" style="gap:.5rem">' +
      button('close', '完成', '', 'primary full') +
      '<div class="button-row" style="justify-content:center">' +
        button('correct', '更正本批记录', batch, 'secondary sm') +
        (correction ? button('add-alias', '记住常用称呼', bed, 'sm') : '') +
      '</div>' +
    '</div>',
    { padEnd: true }
  ));
}

function cancelSpeech() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  speechState = 'idle';
}

function playSummary(handoff) {
  if (!handoff) throw new Error('请先生成交接摘要。');
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    throw new Error('此浏览器无法播报，可阅读交接文字。');
  }
  speechSynthesis.cancel();
  speech = new SpeechSynthesisUtterance(speechText(state, handoff));
  speech.lang = 'zh-CN';
  speech.rate = 0.94;
  const voice = speechSynthesis.getVoices().find(item => /^zh(?:-|_)(?:CN|Hans)/i.test(item.lang));
  if (voice) speech.voice = voice;
  speech.onstart = () => {
    speechState = 'playing';
    if (route.tab === 'handoff') renderHandoff();
    announce('正在播报交接摘要');
  };
  speech.onend = () => {
    speechState = 'idle';
    if (route.tab === 'handoff') renderHandoff();
  };
  speech.onerror = event => {
    speechState = 'idle';
    if (route.tab === 'handoff') renderHandoff();
    if (!['interrupted', 'canceled'].includes(event.error)) announce('语音播报不可用，可查看交接文字。');
  };
  speechSynthesis.speak(speech);
}

const actions = {
  nav(tab) {
    route = { tab, filter: 'all', bed: '' };
    if (tab === 'history') { historyBed = ''; historyDate = ''; historyMode = 'all'; }
    render();
    window.scrollTo(0, 0);
  },
  filter(filter) {
    route = { tab: 'board', filter, bed: '' };
    render();
  },
  'history-mode'(mode) {
    historyMode = mode;
    render();
  },
  bed(id) { route.bed = id; render(); window.scrollTo(0, 0); },
  'history-bed'(id) { historyBed = id; historyMode = 'all'; route.tab = 'history'; render(); window.scrollTo(0, 0); },
  'entry-kind'(value) { const [id, kind] = value.split(':'); openEntry(id, kind); },
  'entry-bed'(id) { openEntry(id, '', '', true); },
  recording() { if (listening) stopRecognition(); else startRecognition(); },
  close() { sheet.close(); },
  sample(key) {
    entry.quote = FIXTURES[key];
    entry.speechStatus = '已载入示例并自动解析。';
    applyTranscript('模拟示例转写');
  },
  'bt-fill'(presetKey) {
    const p = BLUETOOTH_PRESETS[presetKey] || BLUETOOTH_PRESETS.normal;
    if (!entry.bed) entry.bed = entry.baseBed || '7';
    entry.entries = entry.entries.filter(f => f.kind !== 'bp' && f.kind !== 'temp');
    entry.entries.unshift(
      { kind: 'bp', value: { systolic: p.systolic, diastolic: p.diastolic }, period: '刚才', source: '设备自动采集', input: '蓝牙血压计', evidence: 'BLE 血压计自动读数' },
      { kind: 'temp', value: { celsius: p.celsius }, period: '刚才', source: '设备自动采集', input: '蓝牙额温枪', evidence: 'BLE 额温枪自动读数' }
    );
    entry.quote = '蓝牙体征仪自动回填：血压 ' + p.systolic + '/' + p.diastolic + ' mmHg，体温 ' + p.celsius + '℃';
    entry.input = '蓝牙设备回填';
    entry.source = '设备自动采集';
    entry.dirty = false;
    entry.speechStatus = '已从蓝牙体征仪读取（' + p.label + '），请核对保存。';
    entry.issues = [];
    drawEntry();
  },
  'promote-anomaly'() {
    const targetBed = entry.bed ? bedById(state, entry.bed) : null;
    const notes = entry.entries
      .map(f => ({ f, a: vitalAnomaly(f.kind, f.value, targetBed) }))
      .filter(x => x.a)
      .map(x => FIELDS[x.f.kind] + ' ' + valueText(x.f.kind, x.f.value) + '（' + x.a.short + '）');
    if (!entry.entries.some(f => f.kind === 'event')) {
      entry.entries.push({
        kind: 'event',
        value: { note: '体征偏离阈值：' + notes.join('，') + '，建议 15 分钟后复测', followUp: '待现场核实' },
        period: '刚才',
        source: entry.entries.some(f => f.source === '设备自动采集') ? '设备自动采集' : '护理员观察'
      });
    }
    entry.reviewed = false;
    drawEntry();
  },
  parse() { applyTranscript(entry.input); },
  'pick-bed'(id) {
    entry.bed = id;
    entry.suggested = '';
    entry.reviewed = false;
    entry.replaceConflict = false;
    drawEntry();
  },
  'select-suggestion'(id) {
    entry.bed = id;
    entry.suggested = '';
    entry.reviewed = false;
    entry.issues = [];
    drawEntry();
  },
  'add-field'(kind) {
    addField(kind);
    entry.editing.push(kind);
    drawEntry();
    const field = sheet.querySelector('[data-kind="' + kind + '"]');
    if (field) field.focus();
  },
  'edit-field'(kind) {
    if (!entry.editing.includes(kind)) entry.editing.push(kind);
    drawEntry();
    const field = sheet.querySelector('[data-kind="' + kind + '"]');
    if (field) field.focus();
  },
  'remove-field'(kind) {
    entry.entries = entry.entries.filter(field => field.kind !== kind);
    entry.editing = entry.editing.filter(item => item !== kind);
    drawEntry();
  },
  async 'save-entry'() {
    if (listening) return;
    if (entry.dirty) throw new Error('原话已编辑，请先点击「解析为结构化记录」并核对。');
    if (entry.ambiguous) throw new Error('请把多床内容拆分后重新解析。');
    const draft = entry;
    const result = await change(fresh => saveBatch(fresh, draft));
    entry = null;
    render();
    showReceipt(result.batch, Boolean(draft.correction), result.autoRound);
    if (result.autoRound) announce('已保存并顺带核销本轮巡视（免整点重复打卡）');
  },
  'quick-round'(bedId) { showQuickRound(bedId); },
  async 'commit-round'(payload) {
    const [bedId, reason, savedFlag] = payload.split('|');
    const savedTrip = savedFlag === '1';
    const res = await change(fresh => {
      const r = checkOffRound(fresh, bedId, { reason, via: savedTrip ? '照护顺手核销' : 'NFC 门牌贴', savedTrip, recordRound: true });
      fresh.revision++;
      return r;
    });
    sheet.close();
    render();
    announce(labelBed(bedId) + ' 本轮巡视已核销，下次 ' + res.interval + ' 分钟后再巡');
  },
  async 'sim-alert'(type) {
    const created = await change(fresh => triggerDemoAlert(fresh, type));
    render();
    if (created) {
      showAlertSheet(created.id);
      announce('模拟触发：' + labelBed(created.bed) + ' ' + created.kind);
    }
  },
  'open-alert'(id) { showAlertSheet(id); },
  async 'alert-accept'(id) {
    await change(fresh => {
      const a = fresh.alerts.find(item => item.id === id);
      if (!a) return;
      a.status = 'accepted';
      a.acceptedAt = nowClock(fresh.shift);
      a.comfortSent = true;
      a.timeline.push({ time: a.acceptedAt, source: role(fresh), text: '已接单响应，床头同步亮绿灯并播报安抚语音' });
      fresh.revision++;
    });
    render();
    showAlertSheet(id);
    announce('已接单并向房间发送语音安抚');
  },
  async 'alert-arrive'(id) {
    await change(fresh => {
      const a = fresh.alerts.find(item => item.id === id);
      if (!a) return;
      a.status = 'arrived';
      a.arrivedAt = nowClock(fresh.shift);
      a.responseSec = Math.max(18, Math.floor((Date.now() - a.createdAt) / 1000) + 12);
      a.timeline.push({ time: a.arrivedAt, source: 'NFC 门牌贴', text: '护理员到场确认（响应 ' + a.responseSec + ' 秒），自动核销本轮巡视' });
      checkOffRound(fresh, a.bed, { reason: '预警响应顺带核销', via: 'NFC 到场自动核销', savedTrip: true, recordRound: true });
      fresh.revision++;
    });
    render();
    showAlertSheet(id);
    announce('已确认到场，并顺带核销本轮巡视');
  },
  async 'alert-resolve'(id) {
    const note = sheet.querySelector('#alert-note')?.value.trim();
    if (!note) throw new Error('请填写现场核实与处置结果。');
    const toEvent = sheet.querySelector('#alert-to-event')?.checked;
    await change(fresh => {
      const a = fresh.alerts.find(item => item.id === id);
      if (!a) return;
      a.status = 'resolved';
      a.resolution = note;
      a.timeline.push({ time: nowClock(fresh.shift), source: role(fresh), text: '处置完成：' + note });
      const bed = bedById(fresh, a.bed);
      if (bed) bed.sensor = { ...bed.sensor, state: '在床静卧', tone: 'ok' };
      if (toEvent) {
        fresh.records.push({
          id: 'ev-alert-' + Date.now(),
          batch: 'ev-alert-' + Date.now(),
          bed: a.bed,
          kind: 'event',
          value: { note: a.kind + '（' + (a.responseSec ?? 36) + '秒到场）：' + note, followUp: '待跟进' },
          date: BUSINESS_DATE,
          period: '刚才',
          source: '设备自动采集',
          input: '非视觉预警归档',
          by: role(fresh),
          version: 1,
          prior: [],
          timestamp: new Date().toISOString(),
          shift: fresh.shift,
          quote: a.timeline.map(t => t.time + ' ' + t.text).join(' → ')
        });
      }
      fresh.revision++;
    });
    sheet.close();
    render();
    announce('预警已闭环归档至审计链' + (toEvent ? '，并同步写入交接待跟进' : ''));
  },
  async 'alert-false'(payload) {
    const [id, reason] = payload.split('|');
    await change(fresh => {
      const a = fresh.alerts.find(item => item.id === id);
      if (!a) return;
      a.status = 'false_alarm';
      a.falseReason = reason;
      a.timeline.push({ time: nowClock(fresh.shift), source: role(fresh), text: '标记误报（' + reason + '），已反馈调优该房雷达阈值' });
      const bed = bedById(fresh, a.bed);
      if (bed) bed.sensor = { ...bed.sensor, state: '在床静卧', tone: 'ok' };
      fresh.falseAlarmStats.totalTagged++;
      fresh.falseAlarmStats.suppressedRate = Math.min(98, fresh.falseAlarmStats.suppressedRate + 1);
      fresh.revision++;
    });
    sheet.close();
    render();
    announce('已标为误报（' + reason + '），阈值策略已记录优化');
  },
  async 'sim-cross'() {
    const blocked = await change(fresh => simulateCrossFloor(fresh));
    lastBlockedBanner = blocked;
    render();
    announce('防串层生效：已拦截 ' + blocked.sourceFloor + '-' + blocked.room + ' 房呼叫，1F 零误响');
  },
  async 'sim-cross-modal'() {
    const blocked = await change(fresh => simulateCrossFloor(fresh));
    lastBlockedBanner = blocked;
    render();
    showCrossFloorSheet();
    announce('已拦截 ' + blocked.sourceFloor + '-' + blocked.room + ' 房呼叫');
  },
  'dismiss-blocked'() { lastBlockedBanner = null; render(); },
  'open-cross-floor'() { showCrossFloorSheet(); },
  'open-route'() { showRouteSheet(); },
  'open-disclosure'() { showDisclosureSheet(); },
  'open-crdt'() { showCrdtSheet(); },
  'rerun-crdt'() { showCrdtSheet(); },
  'open-asr'() { window.location.href = './asr.html'; },
  'open-roadshow'() { window.location.href = './roadshow.html'; },
  'open-showcase'() { window.location.href = './showcase.html'; },
  'copy-disclosure'() {
    const text = sheet.querySelector('#disclosure-json')?.textContent || '';
    if (!text) return;
    navigator.clipboard?.writeText(text).then(
      () => announce('举证包 JSON 已复制，交给第三方即可独立验真'),
      () => announce('复制失败，请手动选中文本')
    );
  },
  'verify-disclosure'() {
    const raw = sheet.querySelector('#disclosure-input')?.value?.trim();
    if (!raw) { announce('请先粘贴举证包 JSON'); return; }
    try {
      const pkg = JSON.parse(raw);
      const ok = verifyMerkleProof(pkg.leafHash, pkg.path, pkg.root);
      const leafOk = recordLeafHash({
        id: pkg.record?.id, bed: pkg.record?.bed, kind: pkg.record?.kind, date: pkg.record?.date,
        version: pkg.record?.version ?? 1, value: pkg.record?.value,
        by: pkg.record?.by, timestamp: pkg.record?.timestamp
      }) === pkg.leafHash;
      announce(ok && leafOk ? '✅ 证明有效：该记录确实在册且未被改动' : '❌ 验证失败：记录或证明被改动过');
    } catch { announce('举证包不是合法 JSON'); }
  },
  async 'remind-zone'(zoneId) {
    await change(fresh => {
      const z = fresh.publicZones.find(item => item.id === zoneId);
      if (!z) return;
      z.reminded = true;
      z.remindedAt = nowClock(fresh.shift);
      if (z.bed) {
        const bed = bedById(fresh, z.bed);
        if (bed) bed.sensor = { ...bed.sensor, state: '一楼大厅 · 已提醒活动', tone: 'ok' };
        checkOffRound(fresh, z.bed, { reason: '公区久坐关怀顺带核销', via: '蓝牙信标在场', savedTrip: true, recordRound: false });
      }
      fresh.revision++;
    });
    render();
    announce('已记录公区久坐提醒，并顺带核销 3 床巡视');
  },
  async 'reset-zone'(zoneId) {
    await change(fresh => {
      const z = fresh.publicZones.find(item => item.id === zoneId);
      if (!z) return;
      z.reminded = false;
      z.remindedAt = '';
      if (z.bed) {
        const bed = bedById(fresh, z.bed);
        if (bed) bed.sensor = { ...bed.sensor, state: '一楼大厅 · 久坐 92 分', tone: 'warn' };
      }
    });
    render();
  },
  async 'toggle-device'(devId) {
    const toggled = await change(fresh => {
      const d = fresh.devices.find(item => item.id === devId);
      if (!d) return null;
      d.online = !d.online;
      fresh.revision++;
      return d;
    });
    render();
    if (toggled) {
      announce(toggled.online
        ? toggled.room + ' 房设备已恢复在线'
        : toggled.room + ' 房设备离线 · 已自动切回人工 30 分钟高频巡视兜底');
    }
  },
  correct(batch) { openEntry('', '', batch); },
  record(value) { showRecord(value); },
  async 'close-follow'(id) {
    const note = sheet.querySelector('#follow-note').value.trim();
    if (!note) throw new Error('请填写实际跟进结果。');
    await change(fresh => {
      const event = fresh.records.find(record => record.id === id && record.kind === 'event');
      if (!event || event.value.followUp === '已关闭') throw new Error('跟进状态已更新，请重新查看。');
      const { prior, ...before } = event;
      event.prior = [...prior, before];
      event.version++;
      event.value = { ...event.value, followUp: '已关闭', closeNote: note };
      event.revisedAt = new Date().toISOString();
      event.revisedBy = role(fresh);
      fresh.revision++;
    });
    render();
    showRecord(id);
    announce('已记录跟进结果');
  },
  'add-alias'(bed) { showAlias(bed); },
  async 'save-alias'() {
    const name = sheet.querySelector('#alias-name').value;
    const bed = sheet.querySelector('#alias-bed').value;
    await change(fresh => rememberAlias(fresh, name, bed));
    sheet.close();
    render();
    announce('已记住 ' + name.trim() + ' → ' + labelBed(bed));
  },
  async 'remove-alias'(alias) {
    await change(fresh => { fresh.aliases = fresh.aliases.filter(item => item.by !== role(fresh) || item.alias !== alias); });
    render();
    announce('已移除常用称呼');
  },
  generate() {
    const notes = preview?.notes;
    const draft = draftHandoff(state);
    if (notes != null) draft.notes = notes;
    stashDraft(draft);
    render();
  },
  async publish() {
    const target = preview.toShift;
    await change(fresh => publishHandoff(fresh, preview));
    stashDraft(null);
    render();
    announce('交接单已发布，等待「' + target + '」签收');
  },
  async receive(version) {
    await change(fresh => receiveHandoff(fresh, Number(version)));
    render();
    announce('双签接班已确认，未办事项继续保留');
  },
  'open-audit'() { showAuditReport(); },
  'print-audit'() {
    const latest = preview || state.handoffs.at(-1) || null;
    printSheet.innerHTML = buildAuditHtml(latest);
    window.print();
  },
  'export-csv'() {
    const csv = buildAuditCsv(state);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '暖伴护理台账-' + state.floor + '-' + BUSINESS_DATE + '.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('已导出 CSV 护理台账');
  },
  'toggle-speech'() {
    if ('speechSynthesis' in window) {
      if (speechState === 'playing' && speechSynthesis.speaking) {
        speechSynthesis.pause();
        speechState = 'paused';
        renderHandoff();
        announce('已暂停播报');
        return;
      }
      if (speechState === 'paused' && speechSynthesis.paused) {
        speechSynthesis.resume();
        speechState = 'playing';
        renderHandoff();
        announce('继续播报');
        return;
      }
    }
    playSummary(preview || state.handoffs.at(-1));
  },
  'stop-speech'() {
    cancelSpeech();
    if (route.tab === 'handoff') renderHandoff();
    announce('已停止播报');
  },
  async font(value) { await change(fresh => { fresh.font = value; }); render(); },
  'add-bed'() { showBedSettings(); },
  'edit-bed'(id) { showBedSettings(id); },
  async 'save-bed'(id) {
    const rawCode = sheet.querySelector('#bed-code').value;
    const room = sheet.querySelector('#bed-room').value.trim() || '106';
    const level = sheet.querySelector('#level-field').value;
    const tags = sheet.querySelector('#bed-tags').value.split(/[\s,，、/]+/).map(s => s.trim()).filter(Boolean).slice(0, 4);
    const conditions = sheet.querySelector('#bed-cond').value.trim();
    const active = sheet.querySelector('#bed-active').checked;
    if (!/^\d{1,3}$/.test(rawCode) || Number(rawCode) < 1) throw new Error('请输入 1 至 999 的床号。');
    const code = String(Number(rawCode));
    await change(fresh => {
      const bed = fresh.beds.find(item => item.id === id);
      if (bed) {
        bed.room = room;
        bed.level = level;
        bed.tags = tags;
        bed.conditions = conditions;
        bed.active = active;
        if (!active) fresh.aliases = fresh.aliases.filter(alias => alias.bed !== bed.id);
        fresh.revision++;
      } else {
        if (fresh.beds.some(item => item.code === code)) throw new Error('此床号已存在。');
        fresh.beds.push({
          id: unique(), code, room, floor: fresh.floor, level, active, tags,
          conditions: conditions || '新入住床位',
          baseline: { systolic: 125, diastolic: 78, celsius: 36.5 },
          sensor: { type: '非视觉睡眠监测垫', state: '在床静卧', tone: 'ok', hr: 72, rr: 16 },
          roundState: { elapsedMin: 0, lastAt: nowClock(fresh.shift), lastReason: '建档核查', via: '系统初始化', countToday: 0, savedTrips: 0 }
        });
        fresh.revision++;
      }
    });
    sheet.close();
    render();
    announce('床位配置已保存');
  },
  reset() {
    displaySheet(frame('重置模拟数据',
      '<p class="muted">将清除本浏览器的演示记录、预警、巡视核销与交接单，恢复初始 1F 四床演示状态。</p>' +
      '<div class="button-row" style="display:grid;grid-template-columns:1fr 1fr">' +
        button('close', '取消', '', 'ghost') +
        button('confirm-reset', '确认重置', '', 'danger') +
      '</div>',
      { padEnd: true }
    ));
  },
  async 'confirm-reset'() {
    cancelSpeech();
    lastBlockedBanner = null;
    await change(fresh => Object.assign(fresh, createDemo()));
    stashDraft(null);
    sheet.close();
    actions.nav('board');
    announce('已恢复演示起始数据');
  }
};

document.addEventListener('click', async event => {
  const target = event.target.closest('button[data-action]');
  if (!target || target.disabled) return;
  const run = actions[target.dataset.action];
  if (!run) return;
  target.disabled = true;
  try {
    await run(target.dataset.value);
  } catch (error) {
    const box = sheet.querySelector('#entry-error');
    if (entry && box) { box.hidden = false; box.textContent = error.message; }
    else announce(error.message);
  } finally {
    if (target.isConnected && !listening) target.disabled = false;
  }
});

document.addEventListener('input', event => {
  const target = event.target;
  if (target.id === 'handoff-notes' && preview) preview.notes = target.value;
  if (!entry || !sheet.contains(target)) return;
  if (target.id === 'transcript') {
    entry.quote = target.value;
    entry.dirty = true;
    entry.input = '文字编辑';
    const parseBtn = sheet.querySelector('#parse-btn');
    if (parseBtn) { parseBtn.classList.remove('secondary'); parseBtn.classList.add('primary'); }
  }
  const field = entry.entries.find(item => item.kind === target.dataset.kind);
  if (!field) return;
  const key = target.dataset.field;
  const value = target.type === 'number' ? (target.value === '' ? null : Number(target.value)) : target.value;
  if (key === 'source' || key === 'period') field[key] = value;
  else field.value[key] = value;
  if (field.kind === 'event' && entry.reviewed) {
    entry.reviewed = false;
    const box = sheet.querySelector('#entry-reviewed');
    if (box) box.checked = false;
  }
});

document.addEventListener('change', event => {
  const target = event.target;
  if (target.id === 'history-bed') { historyBed = target.value; render(); }
  if (target.id === 'history-date') { historyDate = target.value; render(); }
  if (!entry || !sheet.contains(target)) return;
  if (target.id === 'entry-date') { entry.date = target.value; entry.replaceConflict = false; drawEntry(); }
  if (target.id === 'entry-source') {
    entry.source = target.value;
    entry.entries.filter(field => field.kind !== 'event').forEach(field => { field.source = target.value; });
  }
  if (target.id === 'entry-reviewed') entry.reviewed = target.checked;
  if (target.id === 'replace-conflict') entry.replaceConflict = target.checked;
  if (target.id === 'auto-check-round') entry.autoCheckRound = target.checked;
  if (target.dataset.field === 'status' && target.value === '有异常' && !entry.entries.some(field => field.kind === 'event')) {
    addField('event');
    entry.reviewed = false;
    drawEntry();
  }
});

sheet.addEventListener('close', () => {
  if (recognizer) {
    const session = recognizer;
    recognizer = null;
    listening = false;
    session.abort();
  }
  entry = null;
  activeAlertSheetId = '';
});

document.querySelector('#start-entry').addEventListener('click', () => openEntry(route.bed, '', '', false));

// 键盘快捷键（桌面端）：R 说一条记录，1–4 切换主导航。输入框内或弹层打开时不响应。
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || sheet.open) return;
  if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  const key = event.key.toLowerCase();
  if (key === 'r') { event.preventDefault(); openEntry(route.bed, '', '', false); return; }
  const tab = ['board', 'handoff', 'history', 'settings'][Number(key) - 1];
  if (tab) { event.preventDefault(); actions.nav(tab); }
});

// 顶栏时钟：护理站的第一信息永远是"现在几点"
const clockEl = document.querySelector('#clock');
const tickClock = () => {
  if (!clockEl) return;
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  clockEl.textContent = (now.getMonth() + 1) + '/' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
};
tickClock();
setInterval(tickClock, 15000);
shiftButton.addEventListener('click', async () => {
  try {
    await change(fresh => { fresh.shift = oppositeShift(fresh.shift); });
    if (sheet.open) sheet.close();
    cancelSpeech();
    stashDraft(null);
    route = { tab: route.tab, filter: 'all', bed: '' };
    render();
    window.scrollTo(0, 0);
    announce('已切换至模拟' + state.shift + '（' + (state.shift === '晚班' ? '夜间低亮度模式' : '日间纸面模式') + '）');
  } catch (error) {
    announce(error.message);
  }
});
window.addEventListener('storage', event => {
  if (event.key !== KEY) return;
  state = readState();
  render();
});
if ('speechSynthesis' in window) speechSynthesis.getVoices();
render();
