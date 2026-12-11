// 业务日期由本地时钟推导（不再硬编码），种子数据随之锚定到"今天"。
// 护理业务的"一天"以班次划分，业务日与实时时刻必须分离：日期来自日历，
// 时刻来自 Clock（见 nowClock），两者不再混用同一个常量。
const pad2 = value => String(value).padStart(2, '0');
const isoDate = date => date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
const daysAgo = (days, from = new Date()) => {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  date.setDate(date.getDate() - days);
  return isoDate(date);
};

export const BUSINESS_DATE = daysAgo(0);
export const PREV_DATE = daysAgo(1);
export const PREV2_DATE = daysAgo(2);

/** 把 ISO 日期渲染为「12 月 11 日」，供界面与选项复用。 */
export const monthDay = iso => {
  const [, month, day] = String(iso).split('-');
  return Number(month) + ' 月 ' + Number(day) + ' 日';
};
export const FLOORS = ['1F', '2F', '3F'];
export const FLOOR_NAMES = { '1F': '一楼护理区', '2F': '二楼失智专区', '3F': '三楼养护区' };

export const LEVELS = ['四级', '三级', '二级', '一级'];
export const LEVEL_META = {
  四级: { label: '四级护理', short: '四级', desc: '卧床照护', intervalMin: 60, windowMin: 15, tone: 'danger', evac: '需 2 人担架转移' },
  三级: { label: '三级护理', short: '三级', desc: '高频巡视', intervalMin: 45, windowMin: 15, tone: 'warning', evac: '需 1 人轮椅协助' },
  二级: { label: '二级护理', short: '二级', desc: '协助照护', intervalMin: 90, windowMin: 20, tone: '', evac: '需 1 人搀扶引导' },
  一级: { label: '一级护理', short: '一级', desc: '轻度自理', intervalMin: 120, windowMin: 20, tone: 'ok', evac: '语音引导有序撤离' }
};

export const FIELDS = {
  bp: '血压',
  temp: '体温',
  stool: '大便',
  urine: '小便',
  meal: '饮食',
  rounds: '巡视',
  event: '不适记录'
};
export const REQUIRED = ['bp', 'temp', 'stool', 'urine', 'meal', 'rounds'];

export const FALSE_ALARM_REASONS = [
  '夜间翻身 / 坐起',
  '护理员查房在场',
  '家属探视活动',
  '窗帘 / 环境微动'
];

export const FIXTURES = {
  routine: '7床今天大便两次，小便正常，早上血压136/82，体温36.6度，早饭吃得正常，巡视正常',
  abnormal: '7床刚才测血压152/94，体温37.8度，早饭只吃了半碗',
  increment: '7床下午又大便了一次',
  correct: '刚才是9床，大便改成一次',
  alias: '窗边床巡视正常',
  urine: '今天小便三次，正常',
  temp: '刚才测体温36.7度',
  meal: '午饭吃得正常，八成饱',
  event: '9床刚才说头晕，情况我还没有核实'
};

export const BLUETOOTH_PRESETS = {
  normal: { systolic: 126, diastolic: 78, celsius: 36.5, label: '正常读数' },
  high: { systolic: 152, diastolic: 94, celsius: 37.8, label: '偏高演示' }
};

export function createDemo() {
  let index = 0;
  const records = [];
  const push = (bed, kind, value, date = BUSINESS_DATE, extra = {}) => {
    records.push({
      id: 'seed-' + (++index),
      batch: extra.batch ?? ('seed-' + bed + '-' + date + '-' + kind),
      bed,
      kind,
      value,
      date,
      period: extra.period ?? '早上',
      source: extra.source ?? '护理员观察',
      input: extra.input ?? '模拟种子',
      by: extra.by ?? '日班护理员',
      version: 1,
      prior: [],
      timestamp: extra.timestamp ?? (date + 'T08:40:00+08:00'),
      shift: extra.shift ?? '日班',
      quote: extra.quote ?? '',
      evidence: extra.evidence ?? ''
    });
  };

  // Multi-day baseline history for sparkline trends
  push('9', 'bp', { systolic: 130, diastolic: 80 }, PREV2_DATE, { timestamp: PREV2_DATE + 'T08:30:00+08:00' });
  push('9', 'temp', { celsius: 36.5 }, PREV2_DATE, { timestamp: PREV2_DATE + 'T08:30:00+08:00' });
  push('9', 'bp', { systolic: 134, diastolic: 82 }, PREV_DATE, { timestamp: PREV_DATE + 'T08:35:00+08:00' });
  push('9', 'temp', { celsius: 36.7 }, PREV_DATE, { timestamp: PREV_DATE + 'T08:35:00+08:00' });
  push('9', 'rounds', { status: '正常' }, PREV_DATE, { timestamp: PREV_DATE + 'T21:10:00+08:00', shift: '晚班', by: '晚班护理员' });
  push('9', 'stool', { count: 0, status: '正常' }, PREV_DATE, { timestamp: PREV_DATE + 'T17:20:00+08:00' });

  push('7', 'bp', { systolic: 128, diastolic: 78 }, PREV2_DATE, { timestamp: PREV2_DATE + 'T08:25:00+08:00' });
  push('7', 'temp', { celsius: 36.4 }, PREV2_DATE, { timestamp: PREV2_DATE + 'T08:25:00+08:00' });
  push('7', 'bp', { systolic: 132, diastolic: 81 }, PREV_DATE, { timestamp: PREV_DATE + 'T08:28:00+08:00' });
  push('7', 'temp', { celsius: 36.5 }, PREV_DATE, { timestamp: PREV_DATE + 'T08:28:00+08:00' });

  push('8', 'bp', { systolic: 122, diastolic: 76 }, PREV2_DATE, { timestamp: PREV2_DATE + 'T08:40:00+08:00' });
  push('8', 'bp', { systolic: 125, diastolic: 77 }, PREV_DATE, { timestamp: PREV_DATE + 'T08:42:00+08:00' });
  push('8', 'temp', { celsius: 36.4 }, PREV_DATE, { timestamp: PREV_DATE + 'T08:42:00+08:00' });

  push('3', 'bp', { systolic: 118, diastolic: 74 }, PREV2_DATE, { timestamp: PREV2_DATE + 'T08:50:00+08:00' });
  push('3', 'bp', { systolic: 120, diastolic: 75 }, PREV_DATE, { timestamp: PREV_DATE + 'T08:52:00+08:00' });
  push('3', 'temp', { celsius: 36.3 }, PREV_DATE, { timestamp: PREV_DATE + 'T08:52:00+08:00' });

  // Today's seeded records (15/24 done: 9床 1/6, 7床 4/6, 8床 4/6, 3床 6/6)
  push('9', 'meal', { status: '偏少', note: '半碗流食' }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:15:00+08:00' });

  push('7', 'stool', { count: 1, status: '正常', delta: 1 }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:20:00+08:00' });
  push('7', 'urine', { status: '正常' }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:20:00+08:00' });
  push('7', 'meal', { status: '正常', note: '八成饱' }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:22:00+08:00' });
  push('7', 'rounds', { status: '正常' }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:56:00+08:00' });

  push('8', 'bp', { systolic: 124, diastolic: 76 }, BUSINESS_DATE, { period: '早上', source: '设备自动采集', input: '蓝牙血压计', timestamp: BUSINESS_DATE + 'T08:30:00+08:00' });
  push('8', 'temp', { celsius: 36.5 }, BUSINESS_DATE, { period: '早上', source: '设备自动采集', input: '蓝牙额温枪', timestamp: BUSINESS_DATE + 'T08:31:00+08:00' });
  push('8', 'stool', { count: 1, status: '正常', delta: 1 }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:35:00+08:00' });
  push('8', 'rounds', { status: '正常' }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:48:00+08:00' });

  push('3', 'bp', { systolic: 118, diastolic: 74 }, BUSINESS_DATE, { period: '早上', source: '设备自动采集', input: '蓝牙血压计', timestamp: BUSINESS_DATE + 'T08:40:00+08:00' });
  push('3', 'temp', { celsius: 36.3 }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:40:00+08:00' });
  push('3', 'stool', { count: 1, status: '正常', delta: 1 }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:42:00+08:00' });
  push('3', 'urine', { status: '正常' }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:42:00+08:00' });
  push('3', 'meal', { status: '正常', note: '正常进食' }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:45:00+08:00' });
  push('3', 'rounds', { status: '正常' }, BUSINESS_DATE, { period: '早上', timestamp: BUSINESS_DATE + 'T08:35:00+08:00' });

  return {
    floor: '1F',
    beds: [
      {
        id: '9', code: '9', room: '101', floor: '1F', level: '四级', active: true,
        tags: ['卧床', '认知障碍'],
        conditions: '脑梗后遗症 · 表达困难，需结合非视觉时间轴核查',
        baseline: { systolic: 132, diastolic: 80, celsius: 36.5 },
        sensor: { type: '60GHz 毫米波雷达 + 睡眠垫', state: '在床静卧', tone: 'ok', hr: 72, rr: 16 },
        roundState: { elapsedMin: 68, lastAt: '08:22', lastReason: '翻身护理顺带核销', via: 'NFC 门牌贴', countToday: 2, savedTrips: 1 }
      },
      {
        id: '7', code: '7', room: '102', floor: '1F', level: '三级', active: true,
        tags: ['高血压', '跌倒高危'],
        conditions: '原发性高血压 · 早服降压药，夜间起身需留意',
        baseline: { systolic: 132, diastolic: 82, celsius: 36.4 },
        sensor: { type: '60GHz 毫米波雷达 + 睡眠垫', state: '在床活动', tone: 'ok', hr: 78, rr: 17 },
        roundState: { elapsedMin: 34, lastAt: '08:56', lastReason: '晨间常规巡视', via: 'NFC 门牌贴', countToday: 3, savedTrips: 1 }
      },
      {
        id: '8', code: '8', room: '103', floor: '1F', level: '二级', active: true,
        tags: ['糖尿病'],
        conditions: '2 型糖尿病 · 控糖饮食，留意餐量与排尿变化',
        baseline: { systolic: 124, diastolic: 76, celsius: 36.5 },
        sensor: { type: '压电睡眠垫 + 门磁', state: '在床休息', tone: 'ok', hr: 70, rr: 15 },
        roundState: { elapsedMin: 42, lastAt: '08:48', lastReason: '蓝牙测压顺带核销', via: '照护行为自动核销', countToday: 2, savedTrips: 1 }
      },
      {
        id: '3', code: '3', room: '105', floor: '1F', level: '一级', active: true,
        tags: ['公区活动'],
        conditions: '基础状况平稳 · 喜在一楼大厅休息看电视',
        baseline: { systolic: 118, diastolic: 74, celsius: 36.3 },
        sensor: { type: '门磁 + 公区存在雷达', state: '一楼大厅 · 久坐 92 分', tone: 'warn', hr: null, rr: null },
        roundState: { elapsedMin: 55, lastAt: '08:35', lastReason: '大厅晨间问候核销', via: '蓝牙信标在场', countToday: 1, savedTrips: 0 }
      }
    ],
    publicZones: [
      { id: 'hall-1f', floor: '1F', name: '一楼大厅', occupants: 2, bed: '3', sitMinutes: 92, threshold: 90, reminded: false, remindedAt: '', note: '存在雷达监测持续静坐，无摄像头' },
      { id: 'corridor-1f', floor: '1F', name: '一楼走廊', occupants: 0, bed: '', sitMinutes: 0, threshold: 30, reminded: false, remindedAt: '', note: '通行正常' }
    ],
    alerts: [],
    crossFloorLogs: [
      { id: 'cf-1', time: '08:14', sourceFloor: '3F', room: '302', bedCode: '12', kind: '床头常规呼叫', routedTo: '3F 值班手表（张护工）', gateway: 'GW-3F-01', reason: '房间节点硬绑定 3F 网关，已拦截穿楼板信号' },
      { id: 'cf-2', time: '06:42', sourceFloor: '2F', room: '205', bedCode: '5', kind: '门磁离房提醒', routedTo: '2F 失智专区主机', gateway: 'GW-2F-01', reason: '楼层物理隔离策略生效，1F 零误响' }
    ],
    falseAlarmStats: { totalTagged: 3, suppressedRate: 91 },
    devices: [
      { id: 'dev-9r', bed: '9', room: '101', name: '60GHz 毫米波雷达（跌倒/滞留）', power: '独立强弱电隔离', battery: 100, online: true, cert: '阻燃 · 无影像' },
      { id: 'dev-9m', bed: '9', room: '101', name: '压电睡眠监测垫（心率/呼吸）', power: '低压 5V 供电', battery: 100, online: true, cert: '非接触' },
      { id: 'dev-7r', bed: '7', room: '102', name: '60GHz 毫米波雷达 + 防水拉绳', power: '独立电源 + 备电', battery: 96, online: true, cert: 'IP65 · 无影像' },
      { id: 'dev-8m', bed: '8', room: '103', name: '压电睡眠垫 + 房门磁', power: '低功耗无线', battery: 82, online: true, cert: '消防合规' },
      { id: 'dev-3z', bed: '3', room: '大厅', name: '公区毫米波存在雷达', power: 'PoE 阻燃布线', battery: 100, online: true, cert: '点云脱敏' },
      { id: 'dev-gw', bed: '', room: '1F 护士站', name: 'GW-1F-01 防串层楼层网关', power: 'UPS 双路备电', battery: 100, online: true, cert: '硬绑定隔离' }
    ],
    roundLogs: [
      { id: 'rl-1', bed: '7', time: '08:56', by: '日班护理员', reason: '晨间常规巡视', via: 'NFC 门牌贴', savedTrip: false },
      { id: 'rl-2', bed: '8', time: '08:48', by: '日班护理员', reason: '蓝牙测压顺带核销', via: '照护行为自动核销', savedTrip: true },
      { id: 'rl-3', bed: '9', time: '08:22', by: '日班护理员', reason: '翻身护理顺带核销', via: 'NFC 门牌贴', savedTrip: true }
    ],
    records,
    aliases: [
      { alias: '窗边床', bed: '9', by: '日班护理员' },
      { alias: '窗边床', bed: '9', by: '晚班护理员' }
    ],
    shift: '日班',
    handoffs: [],
    font: '',
    revision: 0,
    // 离线协同元数据：设备标识 + Lamport 逻辑时钟（见 mergeStates）
    deviceId: 'dev-' + Math.random().toString(36).slice(2, 8),
    clock: 0
  };
}

export const bedCode = (state, id) => state.beds.find(bed => bed.id === id)?.code ?? '未知';
export const bedById = (state, id) => state.beds.find(bed => bed.id === id);
export const levelMeta = level => LEVEL_META[level] ?? LEVEL_META['二级'];
export const role = state => state.shift + '护理员';
export const oppositeShift = shift => shift === '日班' ? '晚班' : '日班';

export function nowClock(shift) {
  const formatted = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false
  }).format(new Date());
  return formatted || (shift === '晚班' ? '02:35' : '09:30');
}

export function roundStatus(state, bed) {
  const meta = levelMeta(bed.level);
  const offline = state.devices.some(dev => dev.bed === bed.id && !dev.online);
  const interval = offline ? Math.min(30, meta.intervalMin) : meta.intervalMin;
  const elapsed = bed.roundState?.elapsedMin ?? 0;
  const remaining = interval - elapsed;
  if (offline && remaining <= 0) {
    return { status: 'overdue', remaining, interval, offline, label: '离线兜底 · 逾期 ' + Math.abs(remaining) + ' 分', tone: 'danger' };
  }
  if (remaining <= 0) {
    return { status: 'overdue', remaining, interval, offline, label: '巡视逾期 ' + Math.abs(remaining) + ' 分', tone: 'danger' };
  }
  if (remaining <= meta.windowMin) {
    return { status: 'window', remaining, interval, offline, label: '弹性窗 · 剩 ' + remaining + ' 分', tone: 'warning' };
  }
  if (elapsed === 0) {
    return { status: 'fresh', remaining, interval, offline, label: '已核销 · ' + remaining + ' 分后再巡', tone: 'ok' };
  }
  return { status: 'ok', remaining, interval, offline, label: (offline ? '人工兜底 · ' : '下次巡视 ') + remaining + ' 分后', tone: offline ? 'warning' : 'subtle' };
}

export const sortedBeds = state => state.beds.filter(bed => bed.active).toSorted(
  (a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || Number(a.code) - Number(b.code)
);

export const openEvents = state => state.records.filter(record => record.kind === 'event' && record.value.followUp !== '已关闭');
export const activeAlerts = state => state.alerts.filter(alert => alert.status !== 'resolved' && alert.status !== 'false_alarm');
export const offlineDevices = state => state.devices.filter(dev => !dev.online);
export const activePublicAlerts = state => state.publicZones.filter(zone => zone.sitMinutes >= zone.threshold && !zone.reminded);

export function currentRecords(state, id, date = BUSINESS_DATE) {
  const current = new Map();
  for (const record of state.records) {
    // supersededBy 标记的旧值不参与"当前值"计算，历史仍完整保留在 records 中可溯源。
    if (record.bed === id && record.date === date && REQUIRED.includes(record.kind) && !record.supersededBy) current.set(record.kind, record);
  }
  return current;
}

export function todayCountLogs(state, bedId, kind, date = BUSINESS_DATE) {
  return state.records.filter(record => record.bed === bedId && record.date === date && record.kind === kind && record.value.count != null);
}

export function completion(state, id) {
  const current = currentRecords(state, id);
  const missing = REQUIRED.filter(kind => !current.has(kind) || current.get(kind).value.status === '未知' || current.get(kind).value.status === '未测');
  return { current, missing, done: REQUIRED.length - missing.length };
}

export function vitalAnomaly(kind, value, bed = null) {
  if (!value || ['未知', '未测'].includes(value.status)) return null;
  if (kind === 'bp' && value.systolic != null && value.diastolic != null) {
    const { systolic: s, diastolic: d } = value;
    const baseText = bed?.baseline ? '（基线 ' + bed.baseline.systolic + '/' + bed.baseline.diastolic + '）' : '';
    if (s >= 160 || d >= 100) return { tone: 'danger', short: '偏高 ↑↑', text: '血压显著偏高' + baseText + '，建议立即复测并通知医生' };
    if (s >= 140 || d >= 90) return { tone: 'danger', short: '偏高 ↑', text: '血压高于阈值' + baseText + '，建议 15 分钟后复测' };
    if (s < 90 || d < 60) return { tone: 'danger', short: '偏低 ↓', text: '血压偏低' + baseText + '，请核实头晕乏力' };
  }
  if (kind === 'temp' && value.celsius != null) {
    const c = Number(value.celsius);
    if (c >= 38.0) return { tone: 'danger', short: '发热 ↑↑', text: '体温 ≥ 38.0℃，建议立即核实并按院内流程处理' };
    if (c >= 37.5) return { tone: 'warning', short: '低热 ↑', text: '体温偏高（≥ 37.5℃），建议复测并加强补水观察' };
    if (c < 35.5) return { tone: 'warning', short: '偏低 ↓', text: '体温偏低（< 35.5℃），请注意保暖并复测' };
  }
  if (kind === 'meal') {
    if (value.status === '拒食') return { tone: 'danger', short: '拒食 !', text: '老人拒食，建议排查吞咽/口腔或情绪异常' };
    if (value.status === '偏少') return { tone: 'warning', short: '偏少 ↓', text: '进食偏少，建议持续跟踪下一餐与饮水' };
  }
  if (value.status === '有异常') return { tone: 'danger', short: '异常 !', text: '标记为有异常，请人工核实跟进' };
  return null;
}

export function bedTrends(state, bedId) {
  const bed = bedById(state, bedId);
  if (!bed) return [];
  const hints = [];
  const series3 = vitalsSeries(state, bedId);
  const todayMap = currentRecords(state, bedId, BUSINESS_DATE);
  const yestMap = currentRecords(state, bedId, PREV_DATE);

  const bpNow = todayMap.get('bp')?.value;
  const bpPrev = yestMap.get('bp')?.value;
  if (bpNow?.systolic != null && bpPrev?.systolic != null) {
    const diffS = bpNow.systolic - bpPrev.systolic;
    const diffD = bpNow.diastolic - bpPrev.diastolic;
    if (diffS >= 12 || diffD >= 8) {
      hints.push({ tone: 'danger', text: '今日血压较昨日上升 +' + diffS + '/+' + diffD + ' mmHg，建议 15 分钟后复测' });
    }
  }
  const tempNow = todayMap.get('temp')?.value;
  const tempPrev = yestMap.get('temp')?.value;
  if (tempNow?.celsius != null && tempNow.celsius >= 37.5) {
    const diff = tempPrev?.celsius != null ? '（较昨日 +' + (tempNow.celsius - tempPrev.celsius).toFixed(1) + '℃）' : '';
    hints.push({ tone: tempNow.celsius >= 38 ? 'danger' : 'warning', text: '今日体温 ' + tempNow.celsius.toFixed(1) + '℃' + diff + '，需持续监测' });
  }
  const stoolToday = todayMap.get('stool')?.value;
  const stoolYest = yestMap.get('stool')?.value;
  if ((!stoolToday || stoolToday.count === 0) && stoolYest?.count === 0) {
    hints.push({ tone: 'warning', text: '连续 2 日未见排便记录，建议留意腹胀与饮水' });
  }
  const mealNow = todayMap.get('meal')?.value;
  if (mealNow && ['偏少', '拒食'].includes(mealNow.status)) {
    hints.push({ tone: mealNow.status === '拒食' ? 'danger' : 'warning', text: '今日饮食' + mealNow.status + (mealNow.note ? '（' + mealNow.note + '）' : '') + '，交接时提醒下班次关注' });
  }
  if (bed.tags?.includes('认知障碍')) {
    hints.push({ tone: 'subtle', text: '认知障碍无法清晰自述，异常排查优先回溯非视觉状态时间轴' });
  }

  // CUSUM 变化点检测：只看"今天 vs 昨天"会漏掉缓慢漂移，把 3 日序列做累积和检验。
  const systolicSeries = series3.map(item => item.bp?.systolic).filter(value => value != null);
  const drift = cusumTrend(systolicSeries, { minSigma: 2.5 });
  if (drift.flagged && drift.direction === 'up' && !hints.some(hint => /较昨日上升/.test(hint.text))) {
    hints.push({
      tone: 'warning',
      text: '血压呈持续性上行漂移（CUSUM S⁺=' + drift.cusumPos.toFixed(1) + '，阈值 ' + drift.h + '，均值偏移 +' + drift.delta.toFixed(1) + ' mmHg），建议纳入交接重点'
    });
  }
  return hints;
}

export function vitalsSeries(state, bedId) {
  const dates = [PREV2_DATE, PREV_DATE, BUSINESS_DATE];
  return dates.map(date => {
    const map = currentRecords(state, bedId, date);
    return {
      date,
      label: date === BUSINESS_DATE ? '今日' : date === PREV_DATE ? '昨日' : date.slice(5).replace('-', '/'),
      bp: map.get('bp')?.value?.systolic != null ? map.get('bp').value : null,
      temp: map.get('temp')?.value?.celsius != null ? map.get('temp').value.celsius : null
    };
  });
}

export function totals(state) {
  const beds = sortedBeds(state);
  const missing = beds.flatMap(bed => completion(state, bed.id).missing.map(kind => ({ bed: bed.id, kind })));
  const dueRounds = beds.filter(bed => ['overdue', 'window'].includes(roundStatus(state, bed).status));
  const overdueRounds = beds.filter(bed => roundStatus(state, bed).status === 'overdue');
  const events = openEvents(state);
  const alerts = activeAlerts(state);
  const savedTrips = state.roundLogs.filter(log => log.savedTrip).length;
  return {
    done: beds.length * REQUIRED.length - missing.length,
    total: beds.length * REQUIRED.length,
    missing,
    events,
    alerts,
    dueRounds,
    overdueRounds,
    savedTrips,
    attentionCount: events.length + alerts.length
  };
}

const NUM = '[0-9零〇一二两三四五六七八九十百千]+';
const DIGITS = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const UNITS = { 十: 10, 百: 100, 千: 1000 };

export function numberOf(raw) {
  if (/^\d+$/.test(raw)) return Number(raw);
  if (Array.from(raw).every(c => c in DIGITS)) return Number(Array.from(raw, c => DIGITS[c]).join(''));
  let value = 0;
  let digit = null;
  for (const char of raw) {
    if (char in DIGITS) digit = DIGITS[char];
    else if (char in UNITS) {
      value += (digit ?? 1) * UNITS[char];
      digit = null;
    } else return NaN;
  }
  return value + (digit ?? 0);
}

function parseCelsius(part) {
  const dec = /(\d{2}(?:\.\d{1,2})?)\s*(?:度|℃|°C|摄氏度)?/i.exec(part);
  if (dec && Number(dec[1]) >= 30 && Number(dec[1]) <= 45) return Math.round(Number(dec[1]) * 10) / 10;
  const cnSplit = new RegExp('(' + NUM + ')\\s*(?:点|度)\\s*([0-9零〇一二三四五六七八九])').exec(part);
  if (cnSplit) {
    const whole = numberOf(cnSplit[1]);
    const frac = numberOf(cnSplit[2]);
    if (whole >= 30 && whole <= 45 && frac >= 0 && frac <= 9) return Number(whole + '.' + frac);
  }
  const cnWhole = new RegExp('(' + NUM + ')\\s*(?:度|℃)').exec(part);
  if (cnWhole) {
    const whole = numberOf(cnWhole[1]);
    if (whole >= 30 && whole <= 45) return whole;
  }
  return null;
}

export const CONCERNS = /(?:不(?:太|大)?舒服|不适|头晕|胸闷|胸痛|腹痛|肚子疼|头痛|呼吸困难|喘不过气|摔倒|跌倒|坠床|出血|呕吐|意识不清|反应较慢|精神差|发烧|高热|异常)/g;
const cleanAlias = alias => alias.normalize('NFKC').replace(/\s+/g, '').trim();
const careTerms = /(?:大便|排便|小便|排尿|血压|体温|发烧|烧到|饮食|吃饭|早饭|午饭|晚饭|进食|巡视|巡查)/;

export function requiresReview(text) {
  for (const match of text.matchAll(CONCERNS)) {
    const preceding = text.slice(Math.max(0, match.index - 10), match.index);
    if (!/(?:未诉|未见|未发现|没有|否认|无|没(?:有)?说)(?:任何|明显)?$/.test(preceding)) return true;
  }
  return false;
}

export function parseUtterance(input, state, context = {}) {
  const text = input.normalize('NFKC').trim();
  const bedMention = new RegExp('(?:' + '(' + NUM + ')\\s*(?:号\\s*)?(?:床位|床)|(?:床位|床号)\\s*(' + NUM + '))', 'g');
  const codes = [...new Set(Array.from(text.matchAll(bedMention), match => String(numberOf(match[1] ?? match[2]))))];
  const active = sortedBeds(state);
  const matching = state.aliases.filter(alias => alias.by === role(state) && cleanAlias(text).includes(alias.alias) && active.some(bed => bed.id === alias.bed));
  const aliasBeds = [...new Set(matching.map(alias => alias.bed))];
  const issues = [];
  let bed = context.bed ?? '';
  let suggested = '';

  if (codes.length > 1) {
    const correction = new RegExp('(?:不是|说错了)[^。]*?(?:是|改成|改为)\\s*(' + NUM + ')\\s*(?:号\\s*)?床').exec(text);
    if (correction && codes.length === 2) {
      suggested = active.find(item => item.code === String(numberOf(correction[1])))?.id ?? '';
      if (!suggested) issues.push('更正后的床号不存在，请核对。');
      // 口误自纠正必须显式提示确认，否则建议床位不会出现在界面上（等于静默错床）。
      else issues.push('听出口误自纠正，建议床位已调整，请确认后保存。');
    } else issues.push('听到多个床号，请拆成单床录入。');
    bed = '';
  } else if (codes.length === 1) {
    const mentioned = active.find(item => item.code === codes[0]);
    if (!mentioned) {
      issues.push('床号不在当前护理区（' + state.floor + ' 防串层隔离），请核对。');
      bed = '';
    } else if (context.bed && mentioned.id !== context.bed) {
      issues.push('口述床号与入口床位不同，请选择正确的床位。');
      suggested = mentioned.id;
      bed = '';
    } else bed = mentioned.id;
  } else if (aliasBeds.length) {
    bed = '';
    suggested = aliasBeds.length === 1 ? aliasBeds[0] : '';
    issues.push(suggested ? '根据常用称呼找到建议床位，请确认。' : '常用称呼有多个匹配，请选择床位。');
  }

  const markerRe = /(?:大便|排便|小便|排尿|血压|体温|饮食|早饭|午饭|晚饭|吃饭|进食|巡视|巡查)/g;
  const chunks = text.split(/[，,。！？；;\n]+/).flatMap(clause => {
    let period = '';
    const markers = Array.from(clause.matchAll(markerRe));
    const segments = markers.length > 1 ? markers.map((marker, index) =>
      clause.slice(index ? marker.index : 0, markers[index + 1]?.index)) : [clause];
    return segments.map(part => {
      period = /早上|上午|早晨|早饭/.test(part) ? '早上' : /中午|午饭/.test(part) ? '中午' : /下午/.test(part) ? '下午' :
        /晚上|晚间|昨晚|晚饭/.test(part) ? '晚上' : /刚才/.test(part) ? '刚才' : period;
      return { part: part.trim(), period };
    });
  }).filter(chunk => chunk.part);

  const entries = new Map();
  const date = /昨天|昨日|昨晚/.test(text) ? PREV_DATE : BUSINESS_DATE;
  const targetBedId = bed || suggested || context.bed;

  for (const { part, period } of chunks) {
    let kind = ['stool', 'urine', 'bp', 'temp', 'meal', 'rounds'].find((_, index) => [
      /大便|排便|拉了/,
      /小便|排尿|尿了/,
      /血压|高压|低压|收缩压|舒张压/,
      /体温|℃|°C|摄氏度|(?:3[5-9]|4[0-2])(?:\.\d)?\s*度/,
      /饮食|吃饭|吃得|早饭|午饭|晚饭|进食|半碗|流食|拒食|胃口/,
      /巡视|巡查/
    ][index].test(part));
    if (!kind && chunks.length === 1 && context.kind) kind = context.kind;
    if (!kind || kind === 'event') continue;

    let value = {};
    if (/未测|没测|未量|没量/.test(part)) value = { status: '未测' };
    else if (/未知|不清楚|不确定|没看到/.test(part)) value = { status: '未知' };
    else if (kind === 'bp') {
      const pair = new RegExp('(' + NUM + ')\\s*(?:[/、]|比|对|和|杠|-|\\s)\\s*(' + NUM + ')').exec(part);
      if (pair) value = { systolic: numberOf(pair[1]), diastolic: numberOf(pair[2]) };
      else {
        const high = new RegExp('(?:收缩压|高压)\\s*(' + NUM + ')').exec(part);
        const low = new RegExp('(?:舒张压|低压)\\s*(' + NUM + ')').exec(part);
        if (high || low) value = { systolic: high ? numberOf(high[1]) : null, diastolic: low ? numberOf(low[1]) : null };
      }
    } else if (kind === 'temp') {
      const c = parseCelsius(part);
      if (c != null) value = { celsius: c };
    } else if (kind === 'meal') {
      if (/拒食|不吃|没吃|未进食/.test(part)) value = { status: '拒食' };
      else if (/偏少|少|半碗|几口|一半|胃口差/.test(part)) value = { status: '偏少' };
      else if (/正常|不错|良好|全吃|八成|吃完/.test(part)) value = { status: '正常' };
      else if (/异常/.test(part)) value = { status: '有异常' };
      const noteMatch = /(半碗|几口|八成饱?|全吃完?|流食|稀饭|一半)/.exec(part);
      if (noteMatch) value.note = noteMatch[1];
    } else if (kind === 'stool' || kind === 'urine') {
      const countMatch = new RegExp('(' + NUM + ')\\s*(?:次|回)').exec(part);
      const isIncremental = /(?:又|新增|再(?:拉|尿|排|大便|小便))/.test(part);
      if (countMatch) {
        const n = numberOf(countMatch[1]);
        if (isIncremental && !context.correction && targetBedId) {
          const prev = currentRecords(state, targetBedId, date).get(kind)?.value?.count ?? 0;
          value.count = prev + n;
          value.delta = n;
          value.baseCount = prev;
        } else {
          value.count = n;
        }
      } else if (/没有|未排|没拉|没尿/.test(part)) {
        value.count = 0;
      }
      if (/正常|无异常/.test(part)) value.status = '正常';
      else if (/异常|稀便|便秘|血尿/.test(part)) value.status = '有异常';
      else if (value.delta != null) value.status = '正常';
    } else if (/正常|无异常/.test(part)) value = { status: '正常' };
    else if (/异常/.test(part)) value = { status: '有异常' };
    else if (/已巡|完成/.test(part)) value = { status: '已巡视' };

    const previous = entries.get(kind);
    if (previous && JSON.stringify(previous.value) !== JSON.stringify(value)) {
      issues.push('同一句里有不同的' + FIELDS[kind] + '内容，请核对。');
      value = {};
    }
    entries.set(kind, { kind, value, period, evidence: part });
  }

  // 跨分句补数：ASR 常在"血压/体温"后自动加逗号，数值落到下一分句，
  // 例如「量了血压，一百四十比九十」。此时关键词分句解析出的 value 为空，
  // 回到整句里再取一次，避免生成空记录（空记录会被 validateEntry 拦下，但报错不友好）。
  const refill = (kind, extract) => {
    const entry = entries.get(kind);
    if (!entry || Object.keys(entry.value).length) return;
    const filled = extract(text);
    if (filled && Object.keys(filled).length) entry.value = filled;
  };
  refill('bp', source => {
    const pair = new RegExp('(' + NUM + ')\\s*(?:[/、]|比|对|和|杠|-)\\s*(' + NUM + ')').exec(source);
    if (!pair) return null;
    const systolic = numberOf(pair[1]);
    const diastolic = numberOf(pair[2]);
    return systolic > 0 && diastolic > 0 ? { systolic, diastolic } : null;
  });
  refill('temp', source => {
    const celsius = parseCelsius(source);
    return celsius != null ? { celsius } : null;
  });

  const targetBed = targetBedId ? bedById(state, targetBedId) : null;
  const anomalyHits = [];
  for (const item of entries.values()) {
    const a = vitalAnomaly(item.kind, item.value, targetBed);
    if (a && a.tone === 'danger') anomalyHits.push(FIELDS[item.kind] + ' ' + valueText(item.kind, item.value) + '（' + a.short + '）');
  }

  const needsReview = requiresReview(text);
  if (needsReview) {
    const eventPart = text.split(/[，,。！？；;\n]+/).find(part => requiresReview(part)) ?? text;
    const source = /(?:说|自述|表示|反映)/.test(eventPart) ? '本人自述' : '待确认';
    entries.set('event', {
      kind: 'event',
      value: {
        note: eventPart.replace(bedMention, '').replace(/^(?:刚才)?(?:说|自述|表示|反映)/, '').trim(),
        followUp: '待现场核实'
      },
      period: /刚才/.test(eventPart) ? '刚才' : '',
      evidence: eventPart,
      source
    });
  } else if (anomalyHits.length && !context.correction) {
    issues.push('检测到超阈值体征：' + anomalyHits.join('、') + '，保存前请核对，可一键转待跟进。');
  }

  if (!entries.size && !context.correction && !careTerms.test(text)) {
    issues.push('未找到记录项，可手动添加或使用蓝牙模拟回填。');
  }

  return {
    bed,
    suggested,
    entries: Array.from(entries.values()),
    issues,
    date,
    needsReview,
    bedAmbiguous: codes.length > 1 && !suggested,
    text
  };
}

export function valueText(kind, value) {
  if (!value) return '待确认';
  if (kind === 'event') return value.note || '未填写';
  if (value.status === '未知' || value.status === '未测') return value.status;
  if (kind === 'bp') return value.systolic != null && value.diastolic != null ? value.systolic + '/' + value.diastolic + ' mmHg' : '待确认';
  if (kind === 'temp') return value.celsius != null ? Number(value.celsius).toFixed(1) + ' ℃' : '待确认';
  if (kind === 'meal') return value.status ? value.status + (value.note ? ' · ' + value.note : '') : '待确认';
  if (kind === 'stool' || kind === 'urine') {
    if (value.count != null) {
      const inc = value.delta != null && value.baseCount != null ? '（+' + value.delta + '）' : '';
      return value.count + ' 次' + inc + (value.status ? ' · ' + value.status : '');
    }
    return value.status || '待确认';
  }
  return value.status || '待确认';
}

export function validateEntry(entry) {
  const { kind, value } = entry;
  const issue = '请核对' + (FIELDS[kind] ?? '记录') + '字段。';
  if (!Object.hasOwn(FIELDS, kind)) return issue;
  if (kind === 'event') {
    if (!String(value.note ?? '').trim() || !['待现场核实', '待跟进'].includes(value.followUp) ||
      !['本人自述', '护理员观察', '他人转述', '设备自动采集', '待确认'].includes(entry.source ?? '')) {
      return '请填写并复核不适内容、来源和跟进状态。';
    }
    return '';
  }
  if (['未知', '未测'].includes(value.status)) return '';
  if (kind === 'bp') {
    if (![value.systolic, value.diastolic].every(n => Number.isInteger(n) && n > 0 && n <= 300)) {
      return '请核对血压的两个数字（1–300），或选择未测。';
    }
  } else if (kind === 'temp') {
    if (value.celsius == null || Number.isNaN(Number(value.celsius)) || Number(value.celsius) < 33 || Number(value.celsius) > 43) {
      return '请核对体温（33.0–43.0 ℃），或选择未测。';
    }
  } else if (kind === 'meal') {
    if (!['正常', '偏少', '拒食', '有异常'].includes(value.status)) return '请选择饮食状态。';
  } else if (kind === 'rounds') {
    if (!['正常', '已巡视', '有异常'].includes(value.status)) return issue;
  } else if ((value.count != null && (!Number.isInteger(value.count) || value.count < 0 || value.count > 99)) ||
    (value.count == null && !['正常', '有异常'].includes(value.status))) {
    return issue;
  }
  return '';
}

export function checkOffRound(state, bedId, { reason = '顺手照护核销', via = '照护行为自动核销', savedTrip = true, recordRound = true } = {}) {
  const bed = bedById(state, bedId);
  if (!bed) return null;
  const prevElapsed = bed.roundState?.elapsedMin ?? 0;
  const clock = nowClock(state.shift);
  const stamp = tick(state);
  bed.roundState = {
    elapsedMin: 0,
    lastAt: clock,
    lastReason: reason,
    via,
    countToday: (bed.roundState?.countToday ?? 0) + 1,
    savedTrips: (bed.roundState?.savedTrips ?? 0) + (savedTrip ? 1 : 0),
    lamport: stamp,
    origin: state.deviceId,
    prevElapsed
  };
  state.roundLogs.unshift({
    id: 'rl-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    bed: bedId,
    time: clock,
    by: role(state),
    reason,
    via,
    savedTrip,
    prevElapsed,
    lamport: stamp,
    origin: state.deviceId
  });
  if (recordRound) {
    const existing = currentRecords(state, bedId, BUSINESS_DATE).get('rounds');
    if (!existing) {
      state.records.push({
        id: 'auto-round-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        batch: 'round-' + bedId + '-' + Date.now(),
        bed: bedId,
        kind: 'rounds',
        value: { status: '已巡视' },
        date: BUSINESS_DATE,
        period: state.shift === '晚班' ? '晚上' : '刚才',
        source: '护理员观察',
        input: via,
        by: role(state),
        version: 1,
        prior: [],
        timestamp: new Date().toISOString(),
        shift: state.shift,
        quote: reason
      });
    }
  }
  return { clock, interval: roundStatus(state, bed).interval, savedTrip, reason };
}

export function saveBatch(state, draft) {
  if (!sortedBeds(state).some(bed => bed.id === draft.bed)) throw new Error('请确认有效床位。');
  if (!draft.entries.length || !draft.date || !draft.id) throw new Error('请至少填写一项记录。');
  if (new Set(draft.entries.map(entry => entry.kind)).size !== draft.entries.length) throw new Error('请仅保留同类事项的一条记录。');
  const anomalies = draft.entries.find(entry => entry.kind === 'event');
  if ((draft.needsReview || draft.entries.some(entry => entry.value.status === '有异常') || requiresReview(draft.quote ?? '')) && !anomalies) {
    throw new Error('请保留并人工核对不适记录。');
  }
  if (anomalies && !draft.reviewed) throw new Error('请先人工核对不适记录。');
  // 超标体征同样属于高风险输入，补上人工核对门控（此前只挡了不适记录）。
  const reviewBed = state.beds.find(bed => bed.id === draft.bed) || null;
  const abnormalVitals = draft.entries.some(entry => entry.kind !== 'event' && vitalAnomaly(entry.kind, entry.value, reviewBed));
  if (abnormalVitals && !draft.reviewed) throw new Error('检测到超标体征，请先勾选人工核对后再提交。');
  for (const entry of draft.entries) {
    const issue = validateEntry(entry);
    if (issue) throw new Error(issue);
  }

  if (draft.correction) {
    const target = state.records.filter(record => record.batch === draft.correction.batch);
    const alreadySaved = target.length && target.every(record => record.lastOperation === draft.id);
    if (alreadySaved) return { batch: draft.correction.batch, autoRound: null };
    if (!target.length || target.length !== Object.keys(draft.correction.versions).length || target.some(record => record.version !== draft.correction.versions[record.id])) {
      throw new Error('记录已变化，请重新打开再更正。');
    }
    const destination = currentRecords(state, draft.bed, draft.date);
    const conflict = target.some(record => record.bed !== draft.bed && record.kind !== 'event' && destination.has(record.kind) &&
      destination.get(record.kind).batch !== record.batch);
    if (conflict && !draft.replaceConflict) throw new Error('目标床已有同日记录。请核对并确认以本次更正作为最新记录。');
    const updated = target.map(record => {
      const entry = draft.entries.find(item => item.kind === record.kind);
      if (!entry) throw new Error('更正时需保留原有记录项。');
      const { prior, ...before } = record;
      return {
        ...record, ...entry, bed: draft.bed, date: draft.date, version: record.version + 1,
        period: entry.period, prior: [...prior, before], lastOperation: draft.id,
        revisedAt: new Date().toISOString(), revisedBy: role(state), correctionQuote: draft.quote,
        value: record.kind === 'event' ? { ...entry.value, closeNote: undefined } : entry.value
      };
    });
    const extra = draft.entries.filter(entry => !target.some(record => record.kind === entry.kind));
    if (extra.some(entry => entry.kind !== 'event')) throw new Error('请另外提交新增的日常记录。');
    const followUps = extra.map(entry => ({
      ...entry, id: draft.id + '-event', bed: draft.bed, version: 1, prior: [], batch: draft.correction.batch,
      date: draft.date, quote: draft.quote, input: draft.input, by: role(state),
      shift: state.shift, timestamp: new Date().toISOString(), lastOperation: draft.id
    }));
    const unaffected = state.records.filter(record => record.batch !== draft.correction.batch);
    state.records = [...unaffected, ...updated, ...followUps];
    state.revision++;
    return { batch: draft.correction.batch, autoRound: null };
  }

  if (state.records.some(record => record.batch === draft.id)) return { batch: draft.id, autoRound: null };
  const stamp = tick(state);
  const additions = draft.entries.map(entry => ({
    ...entry,
    id: draft.id + '-' + entry.kind,
    bed: draft.bed,
    version: 1,
    prior: [],
    batch: draft.id,
    date: draft.date,
    quote: draft.quote,
    input: entry.input || draft.input,
    by: role(state),
    source: entry.source || draft.source || '护理员观察',
    shift: state.shift,
    timestamp: new Date().toISOString(),
    lamport: stamp,
    origin: state.deviceId
  }));
  state.records.push(...additions);

  // 同日同床同项只认最新一条：旧记录打上 supersededBy 标记（不删除，保留完整追溯链）。
  for (const addition of additions) {
    if (!REQUIRED.includes(addition.kind)) continue;
    for (const record of state.records) {
      if (record === addition || record.id === addition.id) continue;
      if (record.bed !== addition.bed || record.date !== addition.date) continue;
      if (record.kind !== addition.kind || record.supersededBy) continue;
      record.supersededBy = addition.id;
      record.supersededAt = new Date().toISOString();
    }
  }

  // Flexible round auto check-off ("照护即打卡") when recording today's care
  let autoRound = null;
  if (draft.date === BUSINESS_DATE && draft.autoCheckRound !== false) {
    const hasExplicitRound = draft.entries.some(e => e.kind === 'rounds');
    const isBt = draft.entries.some(e => e.source === '设备自动采集');
    const reason = isBt ? '蓝牙体征测量顺带核销' : hasExplicitRound ? '语音巡视录入核销' : '照护记录顺带核销';
    const via = isBt ? '蓝牙读数自动核销' : '照护行为自动核销';
    autoRound = checkOffRound(state, draft.bed, {
      reason,
      via,
      savedTrip: !hasExplicitRound || draft.entries.length > 1,
      recordRound: !hasExplicitRound
    });
  }

  state.revision++;
  return { batch: draft.id, autoRound };
}

export function triggerDemoAlert(state, type) {
  if (type === 'bathroom') {
    const existing = state.alerts.find(a => a.code === 'demo-bathroom' && a.status !== 'resolved' && a.status !== 'false_alarm');
    if (existing) return existing;
    const isNight = state.shift === '晚班';
    const alert = {
      id: 'alt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      code: 'demo-bathroom',
      bed: '9',
      room: '101',
      floor: '1F',
      gateway: 'GW-1F-01',
      severity: 'danger',
      kind: '卫生间滞留预警',
      sensor: '60GHz 毫米波雷达（无影像）',
      summary: '持续静止 20 分钟 · 未检出跌倒姿态 · 老人有认知障碍无法清晰自述',
      intent: '安全核查',
      status: 'pending', // pending | accepted | arrived | resolved | false_alarm
      createdAt: Date.now(),
      createdClock: isNight ? '02:33' : nowClock(state.shift),
      acceptedAt: '',
      arrivedAt: '',
      responseSec: null,
      escalateSec: 60,
      comfortSent: false,
      resolution: '',
      falseReason: '',
      timeline: isNight
        ? [
            { time: '02:11', source: '压电睡眠垫', text: '监测到离床，起身前心率 74 次/分' },
            { time: '02:13', source: '卫生间门磁', text: '进入独立卫生间，室内微动正常' },
            { time: '02:23', source: '毫米波雷达', text: '静坐超 10 分钟（一级观察，未打扰报警）' },
            { time: '02:33', source: '多信号融合', text: '离床未归 + 滞留满 20 分钟，升级推送 1F 主责护理员' }
          ]
        : [
            { time: '09:08', source: '压电睡眠垫', text: '监测到离床，起身前心率 74 次/分' },
            { time: '09:10', source: '卫生间门磁', text: '进入独立卫生间，室内微动正常' },
            { time: '09:20', source: '毫米波雷达', text: '静坐超 10 分钟（一级观察，抑制单点误报）' },
            { time: '09:30', source: '多信号融合', text: '离床未归 + 滞留满 20 分钟，升级推送 1F 主责护理员' }
          ]
    };
    state.alerts.unshift(alert);
    const bed = bedById(state, '9');
    if (bed) bed.sensor = { ...bed.sensor, state: '卫生间 · 滞留 20 分', tone: 'danger' };
    state.revision++;
    return alert;
  }

  if (type === 'call') {
    const existing = state.alerts.find(a => a.code === 'demo-call' && a.status !== 'resolved' && a.status !== 'false_alarm');
    if (existing) return existing;
    const alert = {
      id: 'alt-' + Date.now(),
      code: 'demo-call',
      bed: '7',
      room: '102',
      floor: '1F',
      gateway: 'GW-1F-01',
      severity: 'warning',
      kind: '床头一键呼叫',
      sensor: '102 房硬绑定呼叫器（无语言意图键）',
      summary: '老人按下「协助如厕」图标键 · 表达不便已自动转译意图',
      intent: '协助如厕',
      status: 'pending',
      createdAt: Date.now(),
      createdClock: nowClock(state.shift),
      acceptedAt: '',
      arrivedAt: '',
      responseSec: null,
      escalateSec: 60,
      comfortSent: false,
      resolution: '',
      falseReason: '',
      timeline: [
        { time: nowClock(state.shift), source: '102 房呼叫面板', text: '按下「如厕协助」快捷图标键' },
        { time: nowClock(state.shift), source: 'GW-1F-01 网关', text: 'MAC+房号校验通过，精准路由至 1F 当班护理员' }
      ]
    };
    state.alerts.unshift(alert);
    const bed = bedById(state, '7');
    if (bed) bed.sensor = { ...bed.sensor, state: '床头呼叫 · 如厕协助', tone: 'warn' };
    state.revision++;
    return alert;
  }

  return null;
}

export function simulateCrossFloor(state) {
  const pool = [
    { sourceFloor: '3F', room: '302', bedCode: '12', kind: '床头紧急呼叫', routedTo: '3F 值班手表（张护工）', gateway: 'GW-3F-01' },
    { sourceFloor: '3F', room: '308', bedCode: '18', kind: '卫生间拉绳呼叫', routedTo: '3F 主责护理员（李护工）', gateway: 'GW-3F-01' },
    { sourceFloor: '2F', room: '203', bedCode: '4', kind: '夜间离床超时', routedTo: '2F 失智专区终端', gateway: 'GW-2F-01' }
  ];
  const pick = pool[state.crossFloorLogs.length % pool.length];
  const entry = {
    // id 必须真正唯一：同一毫秒内可能连续生成多条，纯 Date.now() 会撞 id，
    // 撞 id 后两条不同内容会被合并逻辑当成"同一条的冲突版本"，导致两端取到不同结果。
    id: 'cf-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    time: nowClock(state.shift),
    ...pick,
    reason: '房间节点硬绑定 ' + pick.sourceFloor + ' 网关，1F 本机静默拦截零误响',
    lamport: tick(state),
    origin: state.deviceId
  };
  state.crossFloorLogs.unshift(entry);
  return entry;
}

export function rememberAlias(state, name, bed) {
  const alias = cleanAlias(name);
  if (!alias || alias.length > 24 || /[0-9]/.test(alias) || new RegExp(NUM + '\\s*(?:号)?床').test(alias) ||
    /^(?:床|号床|床位|这床|那床)$/.test(alias)) {
    throw new Error('请输入明确的非数字称呼，例如「窗边床」。');
  }
  if (!sortedBeds(state).some(item => item.id === bed)) throw new Error('请确认有效床位。');
  const by = role(state);
  state.aliases = state.aliases.filter(entry => entry.alias !== alias || entry.by !== by);
  state.aliases.push({ alias, bed, by });
}

export function summaryItems(state) {
  const counts = totals(state);
  const followUps = counts.events.map(record => ({
    bed: record.bed,
    ref: record.id,
    version: record.version,
    text: '「' + record.value.note + '」 · ' + record.source + ' · ' + record.value.followUp
  }));

  // Surface abnormal vital signs in today's records too
  const abnormalVitals = [];
  for (const bed of sortedBeds(state)) {
    const map = currentRecords(state, bed.id, BUSINESS_DATE);
    for (const kind of ['bp', 'temp', 'meal']) {
      const rec = map.get(kind);
      if (!rec) continue;
      const a = vitalAnomaly(kind, rec.value, bed);
      if (a) {
        abnormalVitals.push({
          bed: bed.id,
          ref: rec.id,
          version: rec.version,
          tone: a.tone,
          text: FIELDS[kind] + ' ' + valueText(kind, rec.value) + ' · ' + a.short
        });
      }
    }
  }

  const missing = counts.missing.map(item => {
    const recorded = currentRecords(state, item.bed).get(item.kind);
    const reason = recorded && ['未测', '未知'].includes(recorded.value.status) ? ' · ' + recorded.value.status : '';
    return { bed: item.bed, text: '缺' + FIELDS[item.kind] + reason };
  });

  const recorded = state.records.filter(record => record.date === BUSINESS_DATE &&
    record.kind !== 'event' && (record.input !== '模拟种子' || record.version > 1));
  const keyRecords = recorded.filter(record => currentRecords(state, record.bed).get(record.kind)?.id === record.id).map(record => ({
    bed: record.bed,
    ref: record.id,
    version: record.version,
    text: [
      record.period,
      FIELDS[record.kind],
      valueText(record.kind, record.value),
      record.source === '设备自动采集' ? '设备回填' : '',
      record.version > 1 ? '已更正' : ''
    ].filter(Boolean).join(' · ')
  }));

  const handledAlerts = state.alerts.filter(a => a.status === 'resolved' || a.status === 'false_alarm');
  const openAlertList = activeAlerts(state);
  const respList = state.alerts.map(a => a.responseSec).filter(n => n != null);
  const avgRespSec = respList.length ? Math.round(respList.reduce((a, b) => a + b, 0) / respList.length) : 42;

  return {
    followUps,
    abnormalVitals,
    missing,
    keyRecords,
    guardStats: {
      openAlerts: openAlertList.length,
      resolvedAlerts: handledAlerts.filter(a => a.status === 'resolved').length,
      falseAlarms: handledAlerts.filter(a => a.status === 'false_alarm').length,
      crossFloorBlocked: state.crossFloorLogs.length,
      roundChecks: state.roundLogs.length,
      savedTrips: counts.savedTrips,
      avgRespSec,
      offlineCount: offlineDevices(state).length
    }
  };
}

export function draftHandoff(state) {
  const last = state.handoffs.at(-1);
  return {
    version: (last?.version ?? 0) + 1,
    sourceRevision: state.revision,
    fromShift: state.shift,
    toShift: oppositeShift(state.shift),
    floor: state.floor,
    notes: last?.notes ?? '',
    items: summaryItems(state)
  };
}

// ---------------------------------------------------------------------------
// 举证链：SHA-256（纯 JS、同步、零依赖）替代原 FNV-1a 32 位校验码。
// FNV-1a 只有 32 位、可构造碰撞，不能作为纠纷举证依据；SHA-256 为 256 位。
// 单张交接单 hashFull = SHA256(业务字段 | 上一张 hashFull)，构成哈希链，
// 任一条被改动都会让自该条起的全部校验失败（见 verifyChain）。
// ---------------------------------------------------------------------------
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

export function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input ?? ''));
  const length = bytes.length;
  const padded = new Uint8Array((((length + 8) >> 6) + 1) << 6);
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, (length * 8) >>> 0, false);
  view.setUint32(padded.length - 8, Math.floor(length / 536870912), false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15];
      const y = w[i - 2];
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map(value => (value >>> 0).toString(16).padStart(8, '0'))
    .join('');
}

/** 确定性序列化：键排序 + 无空白，保证同一对象在任何环境产出同一字符串。 */
function canonical(value) {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
}

/**
 * 交接单正文的规范化摘要输入。
 * 关键：必须覆盖 items（六维汇总）与 notes，否则改动记录内容不会破坏摘要，
 * 举证链就形同虚设。字段与顺序在此固定，任何变更都会破坏历史单据的可复算性。
 */
function handoffPayload(handoff) {
  return [
    'v1',
    handoff.floor || '1F',
    handoff.version,
    handoff.sourceRevision,
    handoff.fromShift || '',
    handoff.toShift || '',
    handoff.author || '',
    handoff.publishedAt || 'draft',
    canonical(handoff.items ?? null),
    canonical(handoff.notes ?? ''),
    handoff.prevHash || 'GENESIS'
  ].join('|');
}

/** 完整 64 位十六进制摘要；prevHash 为空表示链首。 */
export function auditDigest(handoff, prevHash = handoff?.prevHash ?? '') {
  return sha256Hex(handoffPayload({ ...handoff, prevHash }));
}

/** 界面展示用短码：NB-<前 8 位>-V<版本>，与旧版格式兼容。 */
export function auditHash(handoff, prevHash = handoff?.prevHash ?? '') {
  return 'NB-' + auditDigest(handoff, prevHash).slice(0, 8).toUpperCase() + '-V' + handoff.version;
}

/** 全链校验：返回问题列表，空数组表示链完整。 */
export function verifyChain(handoffs = []) {
  const problems = [];
  let expectedPrev = '';
  for (const handoff of handoffs) {
    if ((handoff.prevHash || '') !== expectedPrev) {
      problems.push({ version: handoff.version, reason: 'prevHash 与上一张不一致（链被截断或插入）' });
    }
    const digest = auditDigest(handoff, handoff.prevHash || '');
    if (digest !== handoff.hashFull) {
      problems.push({ version: handoff.version, reason: '正文摘要不匹配（内容被改动）' });
    }
    expectedPrev = digest;
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Merkle 选择性披露：证明"某一条记录确实在册且未被改动"，
// 而不必公开其他老人的任何数据。家属/监管/保险只需一个根哈希 + 一条路径。
// ---------------------------------------------------------------------------

/** 叶子哈希：只覆盖"对外需要被验证"的字段，字段集一旦固定就不能再改。 */
export function recordLeafHash(record) {
  return sha256Hex(canonical({
    id: record.id,
    bed: record.bed,
    kind: record.kind,
    date: record.date,
    version: record.version ?? 1,
    value: record.value ?? null,
    by: record.by ?? '',
    timestamp: record.timestamp ?? ''
  }));
}

function merkleParent(left, right) {
  return sha256Hex(left + right);
}

/** 构建 Merkle 树；叶子为奇数时复制末节点（标准做法：不引入可伪造的空节点）。 */
export function buildMerkleTree(leaves) {
  if (!Array.isArray(leaves) || !leaves.length) return { root: '', levels: [], count: 0 };
  const levels = [leaves.slice()];
  while (levels.at(-1).length > 1) {
    const current = levels.at(-1);
    const next = [];
    for (let index = 0; index < current.length; index += 2) {
      const left = current[index];
      const right = current[index + 1] ?? current[index];
      next.push(merkleParent(left, right));
    }
    levels.push(next);
  }
  return { root: levels.at(-1)[0], levels, count: leaves.length };
}

/** 生成第 index 个叶子的 Merkle 证明（兄弟路径）。 */
export function merkleProof(leaves, index) {
  if (!Array.isArray(leaves) || index < 0 || index >= leaves.length) throw new Error('叶子下标越界');
  const tree = buildMerkleTree(leaves);
  const path = [];
  let cursor = index;
  for (let level = 0; level < tree.levels.length - 1; level++) {
    const nodes = tree.levels[level];
    const siblingIndex = cursor ^ 1;
    const sibling = nodes[siblingIndex] ?? nodes[cursor];
    path.push({ hash: sibling, position: siblingIndex < cursor ? 'left' : 'right' });
    cursor = cursor >> 1;
  }
  return { leaf: leaves[index], index, path, root: tree.root, count: leaves.length };
}

/** 只凭 叶子哈希 + 兄弟路径 + 根哈希 就能验证，无需任何其他记录。 */
export function verifyMerkleProof(leafHash, path, root) {
  let cursor = leafHash;
  for (const step of path || []) {
    cursor = step.position === 'left' ? merkleParent(step.hash, cursor) : merkleParent(cursor, step.hash);
  }
  return cursor === root;
}

/** 为某床某业务日生成可交付的举证包（根哈希 + 该记录证明）。 */
export function buildDisclosurePackage(state, recordId) {
  const records = state.records.filter(record => record.date === BUSINESS_DATE);
  const index = records.findIndex(record => record.id === recordId);
  if (index < 0) throw new Error('记录不存在或不属于当前业务日');
  const leaves = records.map(recordLeafHash);
  const proof = merkleProof(leaves, index);
  const record = records[index];
  return {
    businessDate: BUSINESS_DATE,
    floor: state.floor,
    root: proof.root,
    leafCount: proof.count,
    record: {
      id: record.id, bed: record.bed, kind: record.kind, date: record.date,
      value: record.value, by: record.by, timestamp: record.timestamp, version: record.version ?? 1
    },
    leafHash: proof.leaf,
    path: proof.path,
    verified: verifyMerkleProof(proof.leaf, proof.path, proof.root)
  };
}

// ---------------------------------------------------------------------------
// CUSUM 变化点检测：捕捉"每天只涨一点"的缓慢漂移（单点阈值法必漏）
// ---------------------------------------------------------------------------
/**
 * 默认 h=2：院内日均只采 1 次体征，3 天序列的累积和天然偏小；
 * h=4（长序列惯例）在短序列上永远打不响，等于没做检测。
 * 引用类场景可按需传更大的 h 来压低误报。
 */
export function cusumTrend(values, { k = 0.5, h = 2, minSigma = 2 } = {}) {
  const series = (values || []).filter(value => Number.isFinite(value));
  if (series.length < 3) {
    return { usable: false, flagged: false, direction: 'flat', cusumPos: 0, cusumNeg: 0, delta: 0, baseline: 0, h, points: series.length };
  }
  const baselineCount = Math.max(2, Math.floor(series.length / 2));
  const baselineSlice = series.slice(0, baselineCount);
  const baseline = baselineSlice.reduce((sum, value) => sum + value, 0) / baselineSlice.length;
  const variance = baselineSlice.reduce((sum, value) => sum + (value - baseline) ** 2, 0) / baselineSlice.length;
  const sigma = Math.max(Math.sqrt(variance), minSigma);

  let pos = 0;
  let neg = 0;
  for (const value of series.slice(1)) {
    const z = (value - baseline) / sigma;
    pos = Math.max(0, pos + z - k);
    neg = Math.max(0, neg - z - k);
  }
  const delta = series.at(-1) - baseline;
  const flagged = pos > h || neg > h;
  return {
    usable: true,
    flagged,
    direction: pos > h ? 'up' : neg > h ? 'down' : 'flat',
    cusumPos: Number(pos.toFixed(2)),
    cusumNeg: Number(neg.toFixed(2)),
    delta: Number(delta.toFixed(2)),
    baseline: Number(baseline.toFixed(2)),
    h,
    points: series.length
  };
}

// ---------------------------------------------------------------------------
// 巡视路径优化：逾期床必须先去（硬约束），其余按最近邻 + 2-opt 缩短走路
// ---------------------------------------------------------------------------
const ROOM_SPACING_M = 4;      // 相邻房间中心距（米）
const NURSE_STATION_ROOM = 100; // 护士站虚拟房间号
const WALK_SPEED_M_PER_MIN = 55;

function roomDistance(roomA, roomB) {
  const toNumber = room => {
    const digits = String(room ?? '').replace(/\D/g, '');
    return digits ? Number(digits.slice(-2)) : NURSE_STATION_ROOM;
  };
  return Math.abs(toNumber(roomA) - toNumber(roomB)) * ROOM_SPACING_M;
}

function tourDistance(rooms) {
  let total = 0;
  for (let index = 1; index < rooms.length; index++) total += roomDistance(rooms[index - 1], rooms[index]);
  return total;
}

function nearestNeighbour(rooms, startRoom) {
  const pending = rooms.slice();
  const order = [];
  let cursor = startRoom;
  while (pending.length) {
    let bestIndex = 0;
    let bestDistance = Infinity;
    pending.forEach((room, index) => {
      const distance = roomDistance(cursor, room);
      if (distance < bestDistance) { bestDistance = distance; bestIndex = index; }
    });
    const [next] = pending.splice(bestIndex, 1);
    order.push(next);
    cursor = next;
  }
  return order;
}

function twoOpt(rooms, startRoom) {
  let best = rooms.slice();
  let improved = true;
  let guard = 0;
  while (improved && guard++ < 50) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 2; j <= best.length; j++) {
        const candidate = best.slice(0, i + 1).concat(best.slice(i + 1, j).reverse(), best.slice(j));
        const before = tourDistance([startRoom, ...best]);
        const after = tourDistance([startRoom, ...candidate]);
        if (after < before - 1e-9) { best = candidate; improved = true; }
      }
    }
  }
  return best;
}

/**
 * 生成下一轮巡视建议路线。
 * 规则：overdue（已逾期）为硬约束必须优先；其余按距离最近邻 + 2-opt。
 */
export function planRound(state) {
  const beds = sortedBeds(state);
  const tasks = beds.map(bed => {
    const status = roundStatus(state, bed);
    return { bed, status: status.status, leftMin: status.remaining ?? null };
  });
  const overdue = tasks.filter(task => task.status === 'overdue');
  const rest = tasks.filter(task => task.status !== 'overdue');
  if (!overdue.length && !rest.length) {
    return { order: [], totalMeters: 0, baselineMeters: 0, savedMeters: 0, walkMinutes: 0, urgentCount: 0, count: 0 };
  }

  const urgentRooms = nearestNeighbour(overdue.map(task => task.bed.room), NURSE_STATION_ROOM);
  const lastUrgentRoom = urgentRooms.at(-1) ?? NURSE_STATION_ROOM;
  const restRooms = twoOpt(nearestNeighbour(rest.map(task => task.bed.room), lastUrgentRoom), lastUrgentRoom);
  const plannedRooms = [...urgentRooms, ...restRooms];

  const byRoom = new Map(tasks.map(task => [task.bed.room, task]));
  let cursor = NURSE_STATION_ROOM;
  const order = plannedRooms.map(room => {
    const task = byRoom.get(room);
    const legMeters = roomDistance(cursor, room);
    cursor = room;
    return {
      bedId: task.bed.id,
      code: task.bed.code,
      room: task.bed.room,
      level: task.bed.level,
      status: task.status,
      leftMin: task.leftMin,
      urgent: task.status === 'overdue',
      legMeters: Number(legMeters.toFixed(1))
    };
  });

  const totalMeters = tourDistance([NURSE_STATION_ROOM, ...plannedRooms]);
  const baselineRooms = tasks.map(task => task.bed.room);
  const baselineMeters = tourDistance([NURSE_STATION_ROOM, ...baselineRooms]);

  return {
    order,
    totalMeters: Number(totalMeters.toFixed(1)),
    baselineMeters: Number(baselineMeters.toFixed(1)),
    savedMeters: Number(Math.max(0, baselineMeters - totalMeters).toFixed(1)),
    walkMinutes: Number((totalMeters / WALK_SPEED_M_PER_MIN).toFixed(1)),
    urgentCount: overdue.length,
    count: order.length
  };
}

export function publishHandoff(state, draft) {
  if (draft.fromShift !== state.shift) throw new Error('请使用' + draft.fromShift + '身份发布此交接单。');
  const latest = state.handoffs.at(-1);
  if (draft.sourceRevision !== state.revision || draft.version !== (latest?.version ?? 0) + 1) {
    throw new Error('记录或交接版本已有更新，请重新生成。');
  }
  const publishedAt = new Date().toISOString();
  const record = {
    ...draft,
    items: summaryItems(state),
    publishedAt,
    author: role(state),
    receivedAt: '',
    receiver: ''
  };
  record.prevHash = latest?.hashFull || '';
  record.hashFull = auditDigest(record, record.prevHash);
  record.hash = 'NB-' + record.hashFull.slice(0, 8).toUpperCase() + '-V' + record.version;
  record.hashAlgo = 'sha256';
  record.lamport = tick(state);
  record.origin = state.deviceId;
  state.handoffs.push(record);
}

export function receiveHandoff(state, version) {
  const latest = state.handoffs.at(-1);
  if (!latest || latest.version !== version || latest.sourceRevision !== state.revision) {
    throw new Error('交接内容已变化，请交班人更新。');
  }
  if (state.shift !== latest.toShift) {
    throw new Error('请切换至「' + latest.toShift + '」身份确认接班。');
  }
  if (latest.receivedAt) return;
  latest.receivedAt = new Date().toISOString();
  latest.receiver = role(state);
  latest.receivedLamport = tick(state);
  latest.receivedBy = state.deviceId;
}

export function speechText(state, handoff) {
  const bedNumber = item => Array.from(bedCode(state, item.bed), digit => '零一二三四五六七八九'[Number(digit)] ?? digit).join('');
  const section = (label, list) => label + '。' + (list.length ? list.map(item => bedNumber(item) + '床，' + item.text).join('。') : '无') + '。';
  const g = handoff.items.guardStats;
  const head = `${FLOOR_NAMES[handoff.floor] || '一楼护理区'}，${handoff.fromShift}交${handoff.toShift}，第${handoff.version}版交接摘要。`;
  const guard = g
    ? `非视觉感知运行汇总。本班完成弹性巡视${g.roundChecks}次，其中照护顺带核销节省折返${g.savedTrips}次，网关拦截跨层呼叫${g.crossFloorBlocked}次。`
    : '';
  return (
    head +
    section('待跟进不适', handoff.items.followUps) +
    (handoff.items.abnormalVitals?.length ? section('体征预警', handoff.items.abnormalVitals) : '') +
    guard +
    section('待补录', handoff.items.missing) +
    section('本班新增或更正记录', handoff.items.keyRecords) +
    (handoff.notes ? '交接备注。' + handoff.notes : '')
  )
    .replace(/(\d+)\/(\d+)\s*mmHg/g, '$1，$2 毫米汞柱')
    .replace(/℃/g, '摄氏度')
    .replace(/[↑↓!]/g, '')
    .replaceAll('·', '，');
}

export function buildAuditCsv(state) {
  const header = ['楼层', '房号', '床号', '护理等级', '风险标签', '血压(mmHg)', '体温(℃)', '大便', '小便', '饮食', '巡视', '今日巡视次数', '顺手核销节省', '未闭环不适'];
  const esc = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
  const rows = sortedBeds(state).map(bed => {
    const map = currentRecords(state, bed.id, BUSINESS_DATE);
    const ev = openEvents(state).filter(r => r.bed === bed.id).map(r => r.value.note).join('; ');
    return [
      bed.floor || state.floor,
      bed.room || '-',
      bed.code + '床',
      bed.level,
      (bed.tags || []).join('/'),
      map.get('bp') ? valueText('bp', map.get('bp').value) : '缺项',
      map.get('temp') ? valueText('temp', map.get('temp').value) : '缺项',
      map.get('stool') ? valueText('stool', map.get('stool').value) : '缺项',
      map.get('urine') ? valueText('urine', map.get('urine').value) : '缺项',
      map.get('meal') ? valueText('meal', map.get('meal').value) : '缺项',
      map.get('rounds') ? valueText('rounds', map.get('rounds').value) : '缺项',
      bed.roundState?.countToday ?? 0,
      bed.roundState?.savedTrips ?? 0,
      ev || '无'
    ].map(esc).join(',');
  });
  return '\uFEFF' + [header.map(esc).join(','), ...rows].join('\r\n');
}

// ---------------------------------------------------------------------------
// CRDT 离线协同（state-based / 可收敛副本）
//
// 护理站 WiFi 常年不稳，两个终端完全可能各自离线录入、随后再联网。
// 这里不做"服务器说了算"，而是让两副本按确定性规则合并成同一结果：
//   · 记录 / 日志 / 告警：按 id 归并，同 id 用 (lamport, origin, 规范JSON) 定序
//   · 预警状态：按业务单调性取"更靠后"的状态（pending < accepted < arrived < 处置）
//   · supersededBy / reminded 等标记：只增不减（grow-only）
//   · 标量（班次/字号）：确定性仲裁（两端取同一个值），由业务流程避免并发切班
// 合并函数必须幂等、可交换、可结合 —— 否则两副本永远收敛不到同一状态。
// ---------------------------------------------------------------------------

/** Lamport 逻辑时钟：每次本地写操作递增，用于跨副本定序。 */
export function tick(state) {
  state.clock = (Number(state.clock) || 0) + 1;
  return state.clock;
}

/** 总序比较：必须确定，否则两端会各自选出不同的"赢家"。 */
function compareVersion(a, b) {
  const la = Number(a?.lamport) || 0;
  const lb = Number(b?.lamport) || 0;
  if (la !== lb) return la < lb ? -1 : 1;
  const oa = String(a?.origin ?? '');
  const ob = String(b?.origin ?? '');
  if (oa !== ob) return oa < ob ? -1 : 1;
  const ja = canonical(a);
  const jb = canonical(b);
  if (ja === jb) return 0;
  return ja < jb ? -1 : 1;
}

const pickLatest = (a, b) => (compareVersion(a, b) >= 0 ? a : b);
const pickCanonicalMax = (a, b) => (canonical(a) < canonical(b) ? b : a);

function sortById(list) {
  return list.slice().sort((x, y) => {
    const a = String(x.id ?? '');
    const b = String(y.id ?? '');
    if (a === b) return 0;
    return a < b ? -1 : 1;
  });
}

function mergeRecords(listA, listB) {
  const map = new Map();
  // 同一侧也可能出现重复 id（历史脏数据 / 旧版本 id 生成有碰撞），
  // 先用同一套定序规则归一，保证"单侧重复"在两端合并时也收敛。
  for (const record of listA) {
    const existing = map.get(record.id);
    map.set(record.id, existing ? { ...pickLatest(existing, record) } : record);
  }
  for (const record of listB) {
    const existing = map.get(record.id);
    if (!existing) { map.set(record.id, record); continue; }
    const winner = { ...pickLatest(existing, record) };
    const marks = [existing.supersededBy, record.supersededBy].filter(Boolean).sort();
    if (marks.length) {
      winner.supersededBy = marks.at(-1);
      // 时间戳也必须确定性取值：否则两端各自保留自己的本地时间，永远收敛不了
      winner.supersededAt = [existing.supersededAt, record.supersededAt].filter(Boolean).sort().at(-1) || '';
    }
    map.set(record.id, winner);
  }
  return sortById([...map.values()]);
}

const ALERT_RANK = { pending: 0, accepted: 1, arrived: 2, resolved: 3, false_alarm: 3 };

function mergeAlerts(listA, listB) {
  const map = new Map();
  for (const alert of listA) map.set(alert.id, alert);
  for (const alert of listB) {
    const existing = map.get(alert.id);
    if (!existing) { map.set(alert.id, alert); continue; }
    const ra = ALERT_RANK[existing.status] ?? -1;
    const rb = ALERT_RANK[alert.status] ?? -1;
    const winner = ra !== rb ? (ra > rb ? existing : alert) : pickLatest(existing, alert);
    const timeline = new Map();
    for (const step of [...(existing.timeline || []), ...(alert.timeline || [])]) {
      timeline.set(String(step.time) + '|' + String(step.text), step);
    }
    map.set(alert.id, { ...winner, timeline: [...timeline.values()] });
  }
  return sortById([...map.values()]);
}

function mergeBeds(listA, listB) {
  const map = new Map(listA.map(bed => [bed.id, bed]));
  for (const bed of listB) {
    const existing = map.get(bed.id);
    if (!existing) { map.set(bed.id, bed); continue; }
    const a = Number(existing.roundState?.lamport) || 0;
    const b = Number(bed.roundState?.lamport) || 0;
    map.set(bed.id, a !== b ? (a > b ? existing : bed) : pickCanonicalMax(existing, bed));
  }
  return sortById([...map.values()]);
}

function mergeHandoffs(listA, listB) {
  const map = new Map(listA.map(handoff => [handoff.version, handoff]));
  for (const handoff of listB) {
    const existing = map.get(handoff.version);
    if (!existing) { map.set(handoff.version, handoff); continue; }
    const merged = { ...existing };
    const a = Number(existing.receivedLamport) || 0;
    const b = Number(handoff.receivedLamport) || 0;
    const signed = a !== b ? (a > b ? existing : handoff) : null;
    if (signed) {
      merged.receivedAt = signed.receivedAt;
      merged.receiver = signed.receiver;
      merged.receivedLamport = signed.receivedLamport;
      merged.receivedBy = signed.receivedBy;
    }
    if (existing.hashFull !== handoff.hashFull) {
      merged.hashFull = canonical(existing.hashFull) < canonical(handoff.hashFull) ? handoff.hashFull : existing.hashFull;
      merged.conflict = 'hash-mismatch';
    }
    map.set(handoff.version, merged);
  }
  return [...map.values()].sort((x, y) => x.version - y.version);
}

function mergeAliases(listA, listB) {
  const map = new Map();
  for (const alias of [...listA, ...listB]) map.set(alias.alias + '|' + alias.by, alias);
  return [...map.values()].sort((x, y) => ((x.alias + x.by) < (y.alias + y.by) ? -1 : 1));
}

/**
 * 合并后归一化"当前值"：同一床同一日同一项若出现多个版本（典型是两端各自离线录入），
 * 保留定序最大者，其余打 supersededBy。否则 currentRecords 只能靠数组顺序猜，
 * 语义上不可接受。
 */
function normalizeSupersedes(records) {
  const groups = new Map();
  for (const record of records) {
    if (!REQUIRED.includes(record.kind)) continue;
    const key = record.bed + '|' + record.date + '|' + record.kind;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const winner = list.reduce((best, item) => (compareVersion(item, best) > 0 ? item : best));
    for (const item of list) {
      if (item.id === winner.id) continue;
      item.supersededBy = item.supersededBy || winner.id;
      item.supersededAt = item.supersededAt || winner.timestamp || '';
    }
  }
  return records;
}

/** 合并两个离线副本：幂等 / 交换 / 结合，任意合并顺序都收敛到同一状态。 */
export function mergeStates(a, b) {
  const merged = JSON.parse(JSON.stringify(a));
  merged.clock = Math.max(Number(a.clock) || 0, Number(b.clock) || 0);
  merged.revision = Math.max(Number(a.revision) || 0, Number(b.revision) || 0);
  merged.records = normalizeSupersedes(mergeRecords(a.records || [], b.records || []));
  merged.alerts = mergeAlerts(a.alerts || [], b.alerts || []);
  merged.beds = mergeBeds(a.beds || [], b.beds || []);
  merged.handoffs = mergeHandoffs(a.handoffs || [], b.handoffs || []);
  merged.roundLogs = sortById(mergeRecords(a.roundLogs || [], b.roundLogs || []));
  merged.crossFloorLogs = sortById(mergeRecords(a.crossFloorLogs || [], b.crossFloorLogs || []));
  merged.devices = sortById((() => {
    const map = new Map((a.devices || []).map(device => [device.id, device]));
    for (const device of b.devices || []) {
      const existing = map.get(device.id);
      map.set(device.id, existing ? pickCanonicalMax(existing, device) : device);
    }
    return [...map.values()];
  })());
  merged.publicZones = (() => {
    const map = new Map((a.publicZones || []).map(zone => [zone.id, zone]));
    for (const zone of b.publicZones || []) {
      const existing = map.get(zone.id);
      if (!existing) { map.set(zone.id, zone); continue; }
      const winner = pickCanonicalMax(existing, zone);
      const reminded = Boolean(existing.reminded || zone.reminded);
      map.set(zone.id, { ...winner, reminded, remindedAt: reminded ? (existing.remindedAt || zone.remindedAt || '') : '' });
    }
    return sortById([...map.values()]);
  })();
  merged.aliases = mergeAliases(a.aliases || [], b.aliases || []);
  merged.falseAlarmStats = pickCanonicalMax(a.falseAlarmStats, b.falseAlarmStats);
  merged.floor = String(a.floor ?? '') === String(b.floor ?? '') ? a.floor : pickCanonicalMax(a.floor, b.floor);
  merged.shift = pickCanonicalMax(a.shift, b.shift);
  merged.font = pickCanonicalMax(a.font ?? '', b.font ?? '');
  return merged;
}

/**
 * 两副本是否已收敛到同一状态。
 * 比较时剔除 deviceId —— 它是"这台设备是谁"的本地身份，不属于共享状态；
 * 若把它算进一致性，两个节点永远不可能"相等"。
 */
export function replicasConverged(a, b) {
  const strip = state => canonical({ ...state, deviceId: null });
  return strip(a) === strip(b);
}

/** 收敛性自检：同一对副本按两种顺序合并，结果必须一致。 */
export function checkConvergence(a, b) {
  const ab = mergeStates(a, b);
  const ba = mergeStates(b, a);
  const aa = mergeStates(a, a);
  return {
    commutative: replicasConverged(ab, ba),
    idempotent: replicasConverged(mergeStates(aa, aa), aa),
    left: ab,
    right: ba
  };
}
