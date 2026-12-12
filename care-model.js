import {
  parseUtterance,
  valueText,
  validateEntry,
  requiresReview,
  auditDigest,
  verifyChain,
  numberOf,
} from './domain.js';

export const team = ['周晓梅', '李秀兰', '陈雨晴', '刘建国', '赵敏'];
export const shift = (i) => (i === 4 ? '护理主管' : i < 2 ? '日班' : '晚班');
export const area = (i) => i % 2;
export const partner = (i) => (i + 2) % 4;
export const profileData = [
  [
    7,
    '王玉兰',
    78,
    102,
    '三级',
    '喜欢听豫剧，下午常在窗边晒太阳。',
    '请叫我王阿姨，跟我说话慢一点。',
    '女儿 · 周日视频',
  ],
  [
    8,
    '李国强',
    75,
    103,
    '二级',
    '喜欢饭后散步，常和老朋友约在花园。',
    '喜欢自己安排散步时间。',
    '儿子 · 周末来访',
  ],
  [9, '许秀英', 86, 101, '四级', '喜欢听家乡的老歌。', '表达困难，交流时请留出等待时间。', '女儿 · 电话联系'],
  [
    3,
    '张建华',
    73,
    105,
    '一级',
    '喜欢在大厅看电视和下象棋。',
    '参加活动前先问问我的想法。',
    '儿子 · 每周探望',
  ],
  [
    1,
    '赵桂芬',
    76,
    106,
    '二级',
    '喜欢养花，熟悉院子里的每一种花。',
    '喜欢上午参加园艺活动。',
    '女儿 · 周五来访',
  ],
  [2, '孙德旺', 81, 106, '二级', '喜欢下棋，习惯午后小憩。', '常去大厅找棋友。', '儿子 · 周末来访'],
  [4, '刘淑珍', 85, 107, '三级', '爱听戏，喜欢和大家一起聊天。', '说话时请面向我。', '儿子 · 周日来访'],
  [5, '郭文秀', 79, 107, '二级', '喜欢做手工，常送给邻居。', '喜欢吃小米粥。', '女儿 · 每晚电话'],
  [6, '陈志远', 82, 108, '二级', '退休教师，爱读报。', '休息时喜欢安静。', '儿子 · 每周探望'],
  [10, '马庆林', 80, 109, '一级', '爱好书法，喜欢看字帖。', '偏好小组活动。', '女儿 · 周日来访'],
  [11, '吴芳', 77, 110, '一级', '喜欢和家人视频。', '视频前希望有人帮忙调好音量。', '女儿 · 晚间视频'],
  [12, '郑福海', 83, 110, '三级', '喜欢独自听广播。', '喜欢提前知道当天的安排。', '儿子 · 周六来访'],
];
export const kinds = {
  meal: '饮食',
  water: '饮水',
  sleep: '睡眠',
  walk: '活动',
  bp: '血压',
  temp: '体温',
  stool: '排便',
  urine: '排尿',
  clean: '清洁',
  mood: '心情',
  rounds: '巡视',
  note: '随记',
  event: '待核实',
  result: '跟进结果',
};
export const metric = ['meal', 'water', 'sleep', 'walk'];
export const uid = () =>
  globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
export const pad = (n) => String(n).padStart(2, '0');
export const clock = (t = new Date()) => pad(t.getHours()) + ':' + pad(t.getMinutes());
export function day(offset = 0, t = new Date()) {
  const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + offset);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
export const initialTask = (bed, title, date, time, owner, ref = '') => ({
  id: uid(),
  bed,
  title,
  date,
  time,
  owner,
  ref,
  by: owner,
  created: Date.now(),
  log: [],
});
export function initial() {
  const people = profileData.map(([bed, name, age, room, level, like, habit, contact], photo) => ({
    id: String(bed),
    code: String(bed),
    active: true,
    name,
    age,
    room,
    level,
    like,
    habit,
    contact,
    photo,
    group: Math.floor(photo / 6),
  }));
  const records = [],
    tasks = [];
  for (const p of people) {
    for (let i = 29; i >= 0; i--) {
      const x = (i * 7 + p.photo * 3) % 11;
      const put = (time, kind, text, n = 0, quote = text) => {
        const id = 's' + records.length;
        records.push({
          id,
          bed: p.id,
          kind,
          text,
          n,
          quote,
          date: day(-i),
          time,
          by: p.group,
          created: Date.parse(day(-i) + 'T' + time),
          source: '示例记录',
          versions: [],
        });
        return id;
      };
      put('06:50', 'sleep', '夜间睡眠', 440 + x * 5 - 10 * (x % 3));
      put('07:50', 'water', '温水', 200);
      const meal = put(
        '08:10',
        'meal',
        p.id === '7' && i < 2 ? '早餐 · 半碗粥' : '早餐 · 大部分',
        1,
        p.id === '7' && i === 0 ? '早餐吃了半碗粥，想晚点再吃。' : '早餐已记录',
      );
      if (p.id === '7' && !i) tasks.push(initialTask('7', '询问早餐情况', day(), '10:00', 0, meal));
      if (p.id === '3' && !i) tasks.push(initialTask('3', '陪同散步', day(), '10:30', 0));
      if (p.id === '11' && !i) tasks.push(initialTask('11', '确认家属视频时间', day(), '17:00', 1));
      if (p.id !== '9') put('09:00', 'walk', p.id === '3' ? '大厅活动' : '花园散步', 15 + 5 * (x % 4));
      put(
        '09:' + pad(20 - p.photo - (p.photo > 0 ? 4 : 0)),
        'water',
        p.photo % 2 ? '饮水' : '温水',
        150 + 25 * (p.photo % 4),
      );
      if (!i && p.id === '8') put('09:24', 'walk', '花园散步', 20);
      if (!i && p.id === '9') put('09:16', 'rounds', '已巡视');
      if (!i && p.id === '3') put('09:15', 'mood', '与棋友聊天，心情愉快');
      if (!i) continue;
      put('11:45', 'meal', '午餐 · 大部分', 1);
      put('13:20', 'water', '温水', 200 + 25 * x);
      put('15:10', 'water', '温水', 150 + 25 * (x % 3));
      put('17:20', 'meal', p.id === '7' && i <= 2 ? '晚餐 · 一半' : '晚餐 · 大部分', 1);
    }
  }
  return { people, records, tasks, handoffs: [], revision: 0 };
}
export function describe(r) {
  if (r.kind === 'water') return (r.text ? r.text + ' · ' : '') + r.n + ' ml';
  if (['walk', 'sleep'].includes(r.kind)) return (r.text ? r.text + ' · ' : '') + duration(r.n);
  return r.text;
}
export const duration = (n) =>
  n < 60 ? n + ' 分钟' : Math.floor(n / 60) + '小时' + (n % 60 ? (n % 60) + '分' : '');
export const sortRecords = (a, b) =>
  (b.date + b.time).localeCompare(a.date + a.time) || b.created - a.created;
export function values(rows, kind) {
  const selected = rows.filter((r) => r.kind === kind);
  return selected.length ? selected.reduce((n, r) => n + (kind === 'meal' ? 1 : r.n), 0) : null;
}
export function series(rows, kind, count = 7) {
  const days = Array.from({ length: count }, (_, i) => day(i - count + 1));
  return days.map((date) =>
    values(
      rows.filter((r) => r.date === date),
      kind,
    ),
  );
}
export function analyze(rows) {
  const today = rows.filter((r) => r.date === day());
  const findings = [];
  const recent = rows.filter((r) => r.date >= day(-6));
  const meals = recent.filter((r) => r.kind === 'meal' && /半碗|一半|少量|未进食|偏少/.test(r.text));
  if (meals.length)
    findings.push({
      title: '进食记录',
      text: '近 7 天有 ' + meals.length + ' 条进食记录提到半碗、一半或偏少。可回看原话，确认是否有后续需求。',
      rows: meals,
    });
  const pending = today.filter((r) => r.kind === 'event');
  if (pending.length)
    findings.push({
      title: '待核实的记录',
      text: '今天有 ' + pending.length + ' 条记录含需核对的表述，请结合跟进结果查看。',
      rows: pending,
    });
  for (const [kind, unit] of [
    ['water', 'ml'],
    ['walk', '分钟'],
    ['sleep', '分钟'],
  ]) {
    const samples = series(rows, kind, 7).slice(0, 6);
    if (samples.includes(null)) continue;
    const avg = (v) => Math.round(v.reduce((a, b) => a + b) / 3);
    const first = avg(samples.slice(0, 3)),
      last = avg(samples.slice(-3));
    const source = recent.filter((r) => r.kind === kind && r.date !== day());
    findings.push({
      title: kinds[kind] + ' · 日均记录',
      text:
        '过去 6 个完整自然日，前 3 天日均 ' + first + ' ' + unit + '，后 3 天 ' + last + ' ' + unit + '。',
      rows: source,
    });
  }
  return findings;
}
export function parseCare(db, bed, quote) {
  const names = db.people.filter((p) => quote.includes(p.name));
  if (names.some((p) => p.id !== bed)) throw Error('姓名与所选长辈不一致，请核对后再提交。');
  const result = parseUtterance(
    quote,
    { beds: db.people, records: [], floor: '1F', aliases: [], shift: '日班' },
    { bed },
  );
  if (result.bed !== bed) throw Error('请核对床号，一次只记录一位长辈。');
  const entries = result.entries
    .filter((r) => !validateEntry(r))
    .map((r) => ({ kind: r.kind, text: [r.period, valueText(r.kind, r.value)].filter(Boolean).join(' · ') }));
  const add = (kind, text, n) => entries.push({ kind, text, n });
  for (const part of quote.split(/[，,。；、\n]/)) {
    if (/未喝|没喝|没有喝|没散步|未活动|没睡/.test(part)) continue;
    const water = part.match(/([零一两二三四五六七八九十百千\d]+)\s*(?:毫升|ml)/i);
    if (water && /水|喝|饮/.test(part)) add('water', '饮水', numberOf(water[1]));
    const minutes = part.match(/([零一两二三四五六七八九十百千\d]+)\s*分钟?/);
    const hours = part.match(/([零一两二三四五六七八九十百千\d]+)\s*小时/);
    const n = (hours ? numberOf(hours[1]) * 60 : 0) + (minutes ? numberOf(minutes[1]) : 0);
    if (n && /散步|活动|步行|睡|午休/.test(part))
      add(/睡|午休/.test(part) ? 'sleep' : 'walk', part.match(/散步|步行|活动|午休|睡眠/)?.[0] || '睡眠', n);
    if (/心情|开心|愉快|高兴/.test(part)) add('mood', part.trim());
  }
  if (!entries.length || result.entries.some((r) => validateEntry(r))) add('note', quote);
  const follow = /再问|再来|跟进|记得|交给|提醒|晚点|稍后/.test(quote) && !/不用|已经|无需|不必/.test(quote);
  return {
    entries,
    review: requiresReview(quote),
    date: result.date,
    task: follow
      ? quote
          .split(/[，,。；]/)
          .filter((s) => /再问|再来|跟进|记得|交给|提醒|晚点|稍后/.test(s))
          .at(-1)
      : '',
  };
}
export function buildHandoff(db, who, notes) {
  const end = db.handoffs.filter((h) => h.author === team[who]).at(-1)?.publishedAt || 0;
  const items = {
    tasks: db.tasks.filter((t) => !t.done && t.owner === who).map((t) => ({ ...t, log: [...t.log] })),
    records: db.records
      .filter(
        (r) =>
          (r.editor ?? r.by) === who &&
          (end
            ? (r.source !== '示例记录' || r.revised) && (r.revised || r.created) > end
            : r.date === day() || r.source !== '示例记录' || r.revised),
      )
      .map((r) => ({ id: r.id, bed: r.bed, text: describe(r), kind: r.kind, version: r.versions.length })),
  };
  const h = {
    version: db.handoffs.length + 1,
    sourceRevision: db.revision,
    fromShift: shift(who),
    toShift: shift(partner(who)),
    author: team[who],
    to: partner(who),
    notes,
    items,
    publishedAt: Date.now(),
    prevHash: db.handoffs.at(-1)?.hashFull || '',
  };
  h.hashFull = auditDigest(h);
  return h;
}
export function accept(db, who) {
  const h = db.handoffs.find((h) => h.to === who && !h.receivedAt);
  if (!h || h.toShift !== shift(who) || h.author !== team[partner(who)] || verifyChain(db.handoffs).length)
    throw Error('未找到可核验的交接单。');
  for (const item of h.items.tasks) {
    const t = db.tasks.find((t) => t.id === item.id);
    if (!t || t.done || t.owner !== item.owner) throw Error('任务有变化，请重新核对。');
    t.owner = who;
    t.log.push({ at: Date.now(), by: who, text: '接班认领' });
  }
  h.receivedAt = Date.now();
  h.receiver = team[who];
}

// Only summarize records actually returned by the local query. No medical inference.
export function queryCare(db, ids, question) {
  const q = question.trim();
  const residents = db.people.filter(
    (p) => q.includes(p.name) || new RegExp('(^|\\D)0?' + (p.code ?? p.id) + '床').test(q),
  );
  const dateRange = /昨/.test(q)
    ? [day(-1), day(-1)]
    : /今天|今日/.test(q)
      ? [day(), day()]
      : [/月|30/.test(q) ? day(-29) : day(-6), day()];
  const [start, end] = dateRange;
  const scope = residents.length ? residents.map((p) => p.id) : /[\d]+床/.test(q) ? [] : ids;
  const filters = Object.keys(kinds).filter(
    (k) =>
      q.includes(kinds[k]) ||
      { meal: /饭|进食|餐/, water: /喝水/, walk: /散步|运动/, sleep: /午休|睡觉/ }[k]?.test(q),
  );
  const label =
    (residents.length ? residents.map((r) => r.name).join('、') : '负责区域') +
    ' · ' +
    start.slice(5) +
    (start === end ? '' : ' 至 ' + end.slice(5));
  if (/任务|待办|待跟进/.test(q)) {
    const found = db.tasks.filter(
      (t) => scope.includes(t.bed) && !t.done && (!/今天|今日|昨/.test(q) || t.date === end),
    );
    return {
      label: '未完成任务',
      text: found.length + ' 件待办，其中 ' + found.filter((t) => !t.time).length + ' 件尚未约定时间。',
      tasks: found,
    };
  }
  const broad = residents.length || filters.length || /今天|昨天|昨日|今日|近7天|本周|最近|总结/.test(q);
  const rows = db.records
    .filter(
      (r) =>
        scope.includes(r.bed) &&
        r.date >= start &&
        r.date <= end &&
        (!filters.length || filters.includes(r.kind)) &&
        (broad || r.quote.includes(q) || r.text.includes(q)),
    )
    .sort(sortRecords);
  const facts = [];
  if (rows.length) {
    for (const k of filters.length ? filters : metric) {
      const data = rows.filter((r) => r.kind === k);
      if (!data.length) continue;
      const n = values(data, k);
      const v =
        k === 'water'
          ? n + ' ml'
          : k === 'meal'
            ? n + ' 餐'
            : ['walk', 'sleep'].includes(k)
              ? duration(n)
              : data.length + ' 条';
      facts.push(kinds[k] + '累计记录 ' + v);
    }
  }
  const days = new Set(rows.map((r) => r.date)).size;
  const text = rows.length
    ? '共 ' + rows.length + ' 条，覆盖 ' + days + ' 天。' + (facts.length ? facts.join('，') + '。' : '')
    : '未找到匹配的记录，请尝试姓名、床号或记录类别。';
  return { label, rows, text };
}
