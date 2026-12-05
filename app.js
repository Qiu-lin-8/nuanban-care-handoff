import {
  BUSINESS_DATE, LEVELS, FIELDS, REQUIRED, FIXTURES, createDemo, bedCode, sortedBeds, openEvents,
  role, completion, totals, parseUtterance, validateEntry, saveBatch, valueText, rememberAlias,
  draftHandoff, publishHandoff, receiveHandoff, speechText
} from './domain.js';

const KEY = 'nuanban-care-demo-v1';
const main = document.querySelector('#main');
const sheet = document.querySelector('#sheet');
const nav = document.querySelector('#navigation');
const toast = document.querySelector('#toast');
const shiftButton = document.querySelector('#shift');
const tabs = { board: '看板', handoff: '交接', history: '历史', settings: '设置' };
const groups = { followUps: '待跟进', missing: '待补录', keyRecords: '本班记录' };
const sources = ['护理员观察', '本人自述', '他人转述', '待确认'];
let state = readState();
let route = { tab: 'board', filter: 'all', bed: '' };
let historyBed = '';
let historyDate = '';
let entry = null;
let preview = null;
let recognizer = null;
let listening = false;
let speech = null;
let toastTimer;

const e = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const unique = () => globalThis.crypto?.randomUUID?.() ?? 'op-' + Date.now() + '-' + Math.random().toString(36).slice(2);
const button = (action, label, value = '', style = '') =>
  '<button type="button" class="button ' + style + '" data-action="' + action + '" data-value="' + e(value) + '">' + label + '</button>';
const option = (value, label, selected) => '<option value="' + e(value) + '"' + (value === selected ? ' selected' : '') + '>' + e(label) + '</option>';
const tag = (label, style = '') => '<span class="tag ' + style + '">' + e(label) + '</span>';
const empty = message => '<p class="empty">' + e(message) + '</p>';
const labelBed = id => bedCode(state, id) + ' 床';
const today = '12 月 4 日';
const dateTime = iso => iso ? new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '';

function readState() {
  const saved = localStorage.getItem(KEY);
  return saved ? JSON.parse(saved) : createDemo();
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

function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 4000);
}

function heading(title, detail = '') {
  return '<div class="section-title"><div><h1>' + e(title) + '</h1>' +
    (detail ? '<p class="muted">' + e(detail) + '</p>' : '') + '</div></div>';
}

function render() {
  document.documentElement.dataset.font = state.font;
  shiftButton.textContent = state.shift + ' · 切换';
  shiftButton.setAttribute('aria-label', '当前' + state.shift + '，切换模拟班次');
  nav.innerHTML = Object.entries(tabs).map(([key, label]) =>
    '<button type="button" class="nav-button" data-action="nav" data-value="' + key + '"' +
    (route.tab === key ? ' aria-current="page"' : '') + '>' + label + '</button>').join('');
  if (route.tab === 'board') main.innerHTML = route.bed ? bedDetail(route.bed) : board();
  else if (route.tab === 'handoff') renderHandoff();
  else if (route.tab === 'history') main.innerHTML = history();
  else main.innerHTML = settings();
}

function board() {
  const count = totals(state);
  const events = count.events;
  const latest = state.handoffs.at(-1);
  const pending = state.shift === '晚班' && latest && !latest.receivedAt;
  const stale = latest && latest.sourceRevision !== state.revision;
  const filters = [['all', '全部'], ['missing', '待补录'], ['events', '待跟进']];
  const selected = sortedBeds(state).filter(bed => route.filter === 'all' ||
    (route.filter === 'missing' && completion(state, bed.id).missing.length) ||
    (route.filter === 'events' && events.some(record => record.bed === bed.id)));
  return '<section class="hero" aria-label="今日护理总览"><div class="hero-top"><div><p class="muted">一楼护理区 · ' + today + '</p><h1>今日护理看板</h1></div>' +
    tag('模拟数据') + '</div><div class="stats">' +
    [['all', count.done + '/' + count.total, '今日已记录'], ['missing', count.missing.length, '待补录项'], ['events', events.length, '待跟进']].map(([key, value, name]) =>
      '<button class="stat" type="button" data-action="filter" data-value="' + key + '"><b>' + value + '</b><span>' + name + '</span></button>').join('') +
    '</div></section>' +
    ((pending || stale) ? '<div class="section-title"><div class="notice' + (stale ? ' warning' : '') + '"><b>' +
      (stale ? '交接来源已更新' : '有一张交接单待接收') + '</b>' + button('nav', '查看交接', 'handoff') + '</div></div>' : '') +
    '<div class="section-title"><h2>床位记录</h2><span class="muted">按护理等级排序</span></div><div class="filter-row">' +
    filters.map(([key, label]) => '<button type="button" class="filter" data-action="filter" data-value="' + key + '" aria-pressed="' + (route.filter === key) + '">' + label + '</button>').join('') +
    '</div><div class="beds">' + (selected.map(bedCard).join('') || empty('当前无此类床位。')) + '</div>';
}

function bedCard(bed) {
  const stats = completion(state, bed.id);
  const events = openEvents(state).filter(record => record.bed === bed.id);
  const level = bed.level + '护理';
  return '<article class="card ' + (events.length ? 'flagged' : '') + '" aria-label="' + e(labelBed(bed.id)) + '"><div class="bed-top"><span class="bed-number">' + e(labelBed(bed.id)) +
    '</span>' + tag(level) + '</div><div class="split"><b>' + stats.done + '/4 已记录</b>' + (events.length ? tag('待跟进 ' + events.length, 'danger') : '') +
    '</div><div class="progress" aria-hidden="true"><i style="width:' + stats.done * 25 + '%"></i></div>' +
    (stats.missing.length ? '<div class="button-row">' + stats.missing.map(kind => button('entry-kind', '缺' + FIELDS[kind], bed.id + ':' + kind, 'secondary compact')).join('') + '</div>'
      : '<p class="muted">今日记录项齐全</p>') +
    button('bed', '查看详情', bed.id) + '</article>';
}

function bedDetail(id) {
  const bed = state.beds.find(item => item.id === id);
  if (!bed) return button('nav', '返回看板', 'board') + empty('床位已停用。');
  const stats = completion(state, id);
  const events = openEvents(state).filter(item => item.bed === id);
  return button('nav', '返回看板', 'board') + heading(labelBed(id), bed.level + '护理 · ' + stats.done + '/4 已记录') +
    '<div class="stack">' + events.map(record => '<div class="notice danger"><b>' + e(record.value.followUp) + '</b><p>' + e(record.value.note) +
      '</p>' + button('record', '查看不适记录', record.id) + '</div>').join('') +
    '<div class="surface">' + REQUIRED.map(kind => {
      const record = stats.current.get(kind);
      return '<div class="line detail-row"><div><b>' + FIELDS[kind] + '</b><p class="muted">' +
        (record ? e(valueText(kind, record.value)) : '待补录') + '</p></div>' +
        (stats.missing.includes(kind) ? button('entry-kind', '补录' + FIELDS[kind], id + ':' + kind, 'secondary') : button('record', '查看记录', record.id)) + '</div>';
    }).join('') + '</div><div class="button-row">' + button('entry-bed', '为本床录入', id, 'primary') + button('history-bed', '本床历史', id) + '</div></div>';
}

function history() {
  const records = state.records.filter(record => (!historyBed || record.bed === historyBed) &&
    (!historyDate || record.date === historyDate)).toSorted((a, b) => b.date.localeCompare(a.date) ||
    (b.revisedAt ?? b.timestamp).localeCompare(a.revisedAt ?? a.timestamp));
  return heading('历史记录', '可按床位和发生日期查询') +
    '<div class="stack"><div class="surface field-grid"><label>床位<select id="history-bed">' + option('', '所有床位', historyBed) +
    state.beds.map(bed => option(bed.id, labelBed(bed.id), historyBed)).join('') + '</select></label>' +
    '<label>发生日期<select id="history-date">' + option('', '近 7 天', historyDate) +
    ['2026-12-04', '2026-12-03'].map(date => option(date, date, historyDate)).join('') + '</select></label></div><div class="surface">' +
    (records.map(record => '<div class="history-row line"><div><b>' + e(labelBed(record.bed)) + ' · ' + FIELDS[record.kind] +
      '</b><p>' + e(valueText(record.kind, record.value)) + '</p><span class="muted">' + e(record.date) + ' ' + e(record.period) +
      (record.version > 1 ? ' · 已更正' : '') + '</span></div>' + button('record', '详情', record.id) + '</div>').join('') || empty('没有符合筛选条件的记录。')) + '</div></div>';
}

function settings() {
  const own = state.aliases.filter(alias => alias.by === role(state));
  return heading('设置', '护理区与演示数据') + '<div class="stack"><section class="surface stack"><h2>字号</h2>' +
    '<div class="button-row">' + [['', '常规'], ['large', '大字'], ['extra', '特大']].map(([value, label]) =>
      button('font', label, value, state.font === value ? 'secondary' : '')).join('') + '</div></section>' +
    '<section class="surface stack"><div class="line"><h2>床位与护理等级</h2>' + button('add-bed', '新增床位') + '</div>' +
    state.beds.toSorted((a,b) => Number(a.code) - Number(b.code)).map(bed => '<div class="line detail-row"><span><b>' +
      e(labelBed(bed.id)) + '</b> · ' + e(bed.level) + '护理' + (bed.active ? '' : ' · 已停用') + '</span>' + button('edit-bed', '管理', bed.id) + '</div>').join('') + '</section>' +
    '<section class="surface stack"><div class="line"><h2>我的常用称呼</h2>' + button('add-alias', '新增称呼') + '</div>' +
    (own.map(alias => '<div class="line"><span>' + e(alias.alias) + ' · ' + e(labelBed(alias.bed)) + '</span>' + button('remove-alias', '移除', alias.alias) + '</div>').join('')
      || '<p class="muted">暂无已确认的常用称呼。</p>') +
    '</section><section class="surface stack"><h2>演示环境</h2><p class="muted">记录保存在此浏览器。评审可在同一部手机切换班次。请只说或输入模拟内容。</p>' +
    button('reset', '重置模拟数据', '', 'danger') + '</section></div>';
}

function renderHandoff() {
  const latest = state.handoffs.at(-1);
  const current = preview || latest;
  const stale = current && current.sourceRevision !== state.revision;
  const label = preview ? '草稿' : latest?.receivedAt ? '已交接' : '待接收';
  const body = heading('交接班', '日班 08:00–18:00 · 晚班 18:00–次日 08:00') +
    '<div class="stack">' + (state.shift === '日班' && !preview ? button('generate', latest ? '生成新版交接' : '生成本班交接', '', 'primary') : '') +
    (current ? '<section class="surface stack"><div class="line"><h2>日班交接单 · 第 ' + current.version + ' 版</h2>' + tag(label) + '</div>' +
    (stale ? '<p class="notice warning">交接来源已更新，请日班重新生成并发布。</p>' : '') +
    Object.entries(groups).map(([key, title]) =>
      '<section><h3>' + title + '（' + current.items[key].length + '）</h3>' +
      (current.items[key].map(item => '<div class="summary-row line"><div><b>' + e(labelBed(item.bed)) + '</b><p>' + e(item.text) + '</p></div>' +
        (item.ref ? button('record', '来源', item.ref + ':' + item.version) : '') + '</div>').join('') || '<p class="muted summary-row">无</p>') + '</section>').join('') +
    (preview ? '<label>交接备注<textarea id="handoff-notes" maxlength="300" placeholder="补充需要下一班了解的事项">' + e(preview.notes) + '</textarea></label>' :
      (current.notes ? '<div><h3>交接备注</h3><p>' + e(current.notes) + '</p></div>' : '')) +
    '<div class="button-row">' + button('speak', '语音播报', '', 'secondary') + button('pause-speech', '暂停或继续') + button('stop-speech', '停止播报') + '</div>' +
    (preview ? '<div class="button-row">' + button('publish', '确认发布', '', 'primary') + button('generate', '重新生成') + '</div>' :
      '<p class="muted">' + e(current.author) + ' · ' + e(dateTime(current.publishedAt)) + '</p>' +
      (current.receivedAt ? '<p class="notice">已交接 · ' + e(current.receiver) + ' · ' + e(dateTime(current.receivedAt)) + '</p>' :
        (state.shift === '晚班' && !stale ? button('receive', '确认接班', current.version, 'primary') : ''))) + '</section>' : empty('暂无已生成的交接单。')) + '</div>';
  main.innerHTML = body;
}

function displaySheet(content) {
  sheet.innerHTML = content;
  if (!sheet.open) sheet.showModal();
}

function frame(title, content) {
  return '<div class="sheet-form"><div class="sheet-title"><h2 id="sheet-title">' + e(title) +
    '</h2><button type="button" class="icon-button" aria-label="关闭" data-action="close">×</button></div>' + content + '</div>';
}

function bedOptions(selected) {
  return option('', '请选择床位', selected) + sortedBeds(state).map(bed => option(bed.id, labelBed(bed.id), selected)).join('');
}

function openEntry(bed = '', kind = '', batch = '', auto = false) {
  const records = batch ? state.records.filter(record => record.batch === batch) : [];
  if (batch && !records.length) throw new Error('未找到记录批次。');
  const record = records[0];
  entry = {
    id: unique(), bed: record?.bed ?? bed, date: record?.date ?? BUSINESS_DATE, quote: '',
    input: '文字输入', entries: records.map(prior => ({
      kind: prior.kind, value: { ...prior.value, ...(prior.kind === 'event' && prior.value.followUp === '已关闭' ? { followUp: '待现场核实' } : {}) },
      period: prior.period, source: prior.source, evidence: prior.evidence
    })), reviewed: false, needsReview: false, baseBed: record?.bed ?? bed, baseKind: kind,
    correction: record ? { batch, versions: Object.fromEntries(records.map(item => [item.id, item.version])) } : null,
    issues: [], editing: [], original: records, suggested: '', dirty: false, replaceConflict: false,
    source: record?.source ?? '护理员观察', speechStatus: '', ambiguous: false
  };
  if (kind && kind !== 'event') addField(kind);
  drawEntry();
  if (auto) startRecognition();
}

function addField(kind) {
  if (!entry.entries.some(field => field.kind === kind)) entry.entries.push({
    kind, value: kind === 'event' ? { note: '', followUp: '待现场核实' } : {}, period: '',
    source: kind === 'event' ? '待确认' : entry.source
  });
}

function inputField(field) {
  const v = field.value;
  const attr = name => ' data-kind="' + field.kind + '" data-field="' + name + '"';
  const numeric = (name, label) => '<label>' + label + '<input type="number" inputmode="numeric" min="0" max="999"' +
    attr(name) + ' value="' + e(v[name]) + '"></label>';
  const select = (name, label, choices, current) => '<label>' + label + '<select' + attr(name) + '>' +
    choices.map(choice => option(choice, choice || '请选择', current ?? '')).join('') + '</select></label>';
  let inner = '';
  if (field.kind === 'event') {
    inner = '<label>不适原话或观察<textarea maxlength="300"' + attr('note') + '>' + e(v.note) + '</textarea></label>' +
      '<div class="field-grid">' + select('source', '来源', sources, field.source) +
      select('followUp', '跟进状态', ['待现场核实', '待跟进'], v.followUp) + '</div>';
  } else {
    if (field.kind === 'bp') inner = '<div class="field-grid">' + numeric('systolic', '收缩压') + numeric('diastolic', '舒张压') + '</div>';
    if (field.kind === 'urine' || field.kind === 'stool') inner = numeric('count', '次数（今日累计）');
    const labels = {
      bp: ['', '未测', '未知'], rounds: ['', '正常', '已巡视', '有异常', '未知'],
      stool: ['', '正常', '有异常', '未知'], urine: ['', '正常', '有异常', '未知']
    };
    inner += '<div class="field-grid">' + select('status', '记录状态', labels[field.kind], v.status) +
      select('period', '发生时段', ['', '早上', '下午', '晚上', '刚才'], field.period) + '</div>';
  }
  const requiredEvent = field.kind === 'event' && (entry.needsReview || entry.correction);
  return '<section class="field-card"><div class="line"><h3>' + FIELDS[field.kind] + '</h3>' +
    (entry.correction || requiredEvent ? '' : button('remove-field', '移除', field.kind)) + '</div>' + inner +
    (field.evidence ? '<p class="muted">原话片段　' + e(field.evidence) + '</p>' : '') + '</section>';
}

function drawEntry() {
  const sample = entry.correction ? 'correct' : entry.baseKind === 'urine' ? 'urine' : entry.baseKind === 'event' ? 'event' : 'routine';
  const controls = '<div class="button-row">' + button('recording', listening ? '停止录音' : '开始录音', '', 'primary') +
    button('sample', '载入示例转写', sample, 'secondary') + '</div>';
  const fields = entry.entries.map(field => {
    if (field.kind === 'event' || entry.editing.includes(field.kind) || validateEntry(field)) return inputField(field);
    return '<section class="field-card line"><div><h3>' + FIELDS[field.kind] + '</h3><p>' +
      e(valueText(field.kind, field.value)) + (field.period ? ' · ' + e(field.period) : '') + '</p></div>' +
      button('edit-field', '修改', field.kind) + '</section>';
  }).join('');
  const showReview = entry.entries.some(field => field.kind === 'event');
  const canAdd = !entry.correction;
  const known = state.records.filter(record => record.bed === entry.bed && record.date === entry.date && record.batch !== entry.correction?.batch);
  const duplicate = entry.correction && entry.bed !== entry.original[0]?.bed &&
    known.some(record => entry.entries.some(field => field.kind === record.kind && field.kind !== 'event'));
  const labels = entry.correction ? '更正已保存记录' : '护理记录';
  const before = entry.correction ? '<div class="notice"><b>原记录 · ' + e(labelBed(entry.original[0].bed)) +
    '</b><p>' + e(entry.original.map(record => FIELDS[record.kind] + ' ' + valueText(record.kind, record.value)).join('，')) + '</p></div>' : '';
  const compact = !listening && !entry.dirty && Boolean(entry.quote && entry.entries.length);
  const transcript = controls +
    '<p class="muted" id="entry-status" role="status">' + e(entry.speechStatus || '仅使用模拟台词。也可在输入框使用手机输入法语音。') + '</p>' +
    '<label>原话或转写<textarea id="transcript" maxlength="600" placeholder="例：7床大便两次，小便正常，早上血压136/82，巡视正常">' + e(entry.quote) + '</textarea></label>' +
    '<div class="button-row">' + button('parse', entry.correction ? '解析纠正内容' : '解析为记录', '', 'secondary') +
    (!entry.correction && !entry.baseKind ? button('sample', '示例：不适自述', 'event') + button('sample', '示例：常用称呼', 'alias') : '') + '</div>';
  const meta = '<label>发生日期<select id="entry-date">' + option(BUSINESS_DATE, '今天 · 12 月 4 日', entry.date) +
    option('2026-12-03', '昨天 · 12 月 3 日', entry.date) + '</select></label>' +
    (entry.entries.some(field => field.kind !== 'event') ? '<label>日常记录来源<select id="entry-source">' +
      sources.map(source => option(source, source, entry.source)).join('') + '</select></label>' : '');
  displaySheet(frame(labels, before +
    (compact ? '<details><summary>查看原话、重录或修改转写</summary><div class="stack">' + transcript + '</div></details>' : transcript) +
    entry.issues.map(issue => '<p class="notice warning">' + e(issue) + '</p>').join('') +
    (entry.suggested ? button('select-suggestion', '确认建议 ' + e(labelBed(entry.suggested)), entry.suggested, 'secondary') : '') +
    '<label>确认床位<select id="entry-bed">' + bedOptions(entry.bed) + '</select></label>' +
    '<details><summary>' + e(entry.date) + ' · ' + e(entry.source) + '</summary><div class="field-grid">' + meta + '</div></details>' +
    (duplicate ? '<label class="notice warning check"><input type="checkbox" id="replace-conflict"' + (entry.replaceConflict ? ' checked' : '') +
      '>已核对目标床的同日记录，以本次更正作为最新记录</label>' : '') +
    (showReview ? '<div class="notice danger"><b>请人工核实并按机构流程处理</b><label class="check"><input type="checkbox" id="entry-reviewed"' +
      (entry.reviewed ? ' checked' : '') + '>我已核对床位、来源与表述</label></div>' : '') +
    '<div class="fields">' + fields + '</div>' +
    (canAdd ? '<label>手动添加事项<select id="entry-add">' + option('', '选择事项', '') +
      Object.keys(FIELDS).filter(kind => !entry.entries.some(field => field.kind === kind)).map(kind => option(kind, FIELDS[kind], '')).join('') + '</select></label>' : '') +
    '<div class="sheet-footer"><p class="notice danger" id="entry-error" role="alert" hidden></p><div class="button-row">' +
    button('save-entry', entry.correction ? '确认更正' : '确认保存', '', 'primary') + button('close', '取消') + '</div></div>'));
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

const SpeechRecognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
const speechErrors = {
  'not-allowed': '麦克风权限未开启，可以输入文字。',
  'service-not-allowed': '设备语音服务不可用，可以输入文字。',
  'audio-capture': '没有可用的麦克风，可以输入文字。',
  'no-speech': '没听清内容，请重录或输入文字。',
  network: '语音服务网络异常，可以重录或输入文字。'
};

function startRecognition() {
  if (listening || !entry) return;
  if (!SpeechRecognition || !globalThis.isSecureContext) {
    entry.speechStatus = '当前浏览器无法直接录音。可点输入框使用手机输入法语音，或手动输入。';
    drawEntry();
    return;
  }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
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
  selected.speechStatus = '正在请求麦克风，可以点击停止。';
  drawEntry();
  session.onstart = () => {
    if (recognizer === session) sheet.querySelector('#entry-status').textContent = '正在听，请说出床位和护理情况。';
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
    error = speechErrors[event.error] || '语音识别中断，请重录或手动输入。';
  };
  session.onend = () => {
    if (recognizer !== session || entry !== selected) return;
    listening = false;
    recognizer = null;
    entry.speechStatus = error || (finalText ? '转写完成，请核对下方字段。' : '本次没有最终转写，可以重录或输入文字。');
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
    selected.speechStatus = '麦克风启动失败，可以重试或输入文字。';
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
  const [id, version] = value.split(':');
  const record = state.records.find(item => item.id === id);
  if (!record) throw new Error('此记录已不可用。');
  const previous = version && String(record.version) !== version;
  const shown = previous ? record.prior.find(item => String(item.version) === version) : record;
  if (!shown) throw new Error('找不到该来源版本。');
  const issue = !previous && shown.kind === 'event' && shown.value.followUp !== '已关闭';
  displaySheet(frame(labelBed(shown.bed) + ' · ' + FIELDS[shown.kind],
    '<div class="notice' + (shown.kind === 'event' ? ' danger' : '') + '"><b>' + e(valueText(shown.kind, shown.value)) + '</b><p>' +
    e(shown.kind === 'event' ? shown.value.followUp : shown.period) + '</p></div><p>发生　' + e(shown.date) + ' ' + e(shown.period) +
    '</p><p>来源　' + e(shown.source) + ' · ' + e(shown.input) + '</p><p>录入　' + e(shown.by) + ' · ' + e(dateTime(shown.timestamp)) + '</p>' +
    (shown.quote ? '<p class="muted">录入原话　' + e(shown.quote) + '</p>' : '') +
    (shown.correctionQuote ? '<p class="muted">更正原话　' + e(shown.correctionQuote) + '</p>' : '') +
    (shown.revisedAt ? '<p>更正　' + e(shown.revisedBy) + ' · ' + e(dateTime(shown.revisedAt)) + '</p>' : '') +
    (record.prior.length ? '<div class="button-row">' + record.prior.map(item => button('record', '查看第 ' + item.version + ' 版', id + ':' + item.version)).join('') +
      (previous ? button('record', '查看当前记录', id) : '') + '</div>' : '') +
    (shown.value.closeNote ? '<p>跟进结果　' + e(shown.value.closeNote) + '</p>' : '') +
    (issue ? '<label>实际跟进结果<textarea maxlength="300" id="follow-note"></textarea></label>' + button('close-follow', '确认关闭跟进', shown.id) : '') +
    (!previous ? button('correct', '更正本批记录', shown.batch, 'secondary') : '')));
}

function showAlias(bed = '') {
  displaySheet(frame('记住常用称呼', '<label>常用称呼<input id="alias-name" maxlength="24" placeholder="例如：窗边床"></label>' +
    '<label>对应床位<select id="alias-bed">' + bedOptions(bed) + '</select></label>' +
    '<p class="muted">下次优先建议该床位，保存前仍由本人确认。</p>' + button('save-alias', '确认记住', '', 'primary')));
}

function showBedSettings(id = '') {
  const bed = state.beds.find(item => item.id === id);
  displaySheet(frame(bed ? '管理床位' : '新增床位', '<label>床号<input id="bed-code" type="number" inputmode="numeric" min="1" max="999" value="' + e(bed?.code) + '"' +
    (bed ? ' readonly' : '') + '></label><label>护理等级<select id="level-field">' + LEVELS.map(level => option(level, level + '护理', bed?.level ?? '中')).join('') +
    '</select></label><label class="check"><input type="checkbox" id="bed-active"' + (bed?.active !== false ? ' checked' : '') +
    '>在本区看板启用</label>' + button('save-bed', '保存床位', id, 'primary')));
}

function showReceipt(batch, correction) {
  const records = state.records.filter(item => item.batch === batch);
  const bed = records[0]?.bed;
  displaySheet(frame(correction ? '更正已保存' : '记录已保存',
    '<div class="notice"><b>' + e(labelBed(bed)) + ' · ' + records.length + ' 项记录</b><p>' +
    e(records.map(record => FIELDS[record.kind] + ' ' + valueText(record.kind, record.value)).join('，')) + '</p></div>' +
    '<div class="button-row">' + button('close', '完成', '', 'primary') + button('correct', '更正本批记录', batch) +
    (correction ? button('add-alias', '记住常用称呼', bed) : '') + '</div>'));
}

function playSummary(handoff) {
  if (!handoff) throw new Error('请先生成交接摘要。');
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) throw new Error('此浏览器无法播报，可阅读交接文字。');
  speechSynthesis.cancel();
  speech = new SpeechSynthesisUtterance(speechText(state, handoff));
  speech.lang = 'zh-CN';
  speech.rate = 0.9;
  const voice = speechSynthesis.getVoices().find(item => /^zh(?:-|_)(?:CN|Hans)/i.test(item.lang));
  if (voice) speech.voice = voice;
  speech.onerror = event => {
    if (!['interrupted', 'canceled'].includes(event.error)) announce('语音播报不可用，可查看交接文字。');
  };
  speech.onstart = () => announce('正在播报交接摘要');
  speechSynthesis.speak(speech);
}

const actions = {
  nav(tab) {
    route = { tab, filter: 'all', bed: '' };
    if (tab === 'history') { historyBed = ''; historyDate = ''; }
    render();
    window.scrollTo(0, 0);
  },
  filter(filter) {
    route = { tab: 'board', filter, bed: '' };
    render();
  },
  bed(id) { route.bed = id; render(); window.scrollTo(0, 0); },
  'history-bed'(id) { historyBed = id; route.tab = 'history'; render(); window.scrollTo(0, 0); },
  'entry-kind'(value) { const [id, kind] = value.split(':'); openEntry(id, kind); },
  'entry-bed'(id) { openEntry(id, '', '', true); },
  recording() { if (listening) stopRecognition(); else startRecognition(); },
  close() { sheet.close(); },
  sample(key) {
    entry.quote = FIXTURES[key];
    entry.speechStatus = '已载入示例文字。';
    applyTranscript('模拟示例转写');
  },
  parse() {
    applyTranscript(entry.input);
  },
  'select-suggestion'(id) {
    entry.bed = id;
    entry.suggested = '';
    entry.reviewed = false;
    entry.issues = [];
    drawEntry();
  },
  'edit-field'(kind) {
    entry.editing.push(kind);
    drawEntry();
    const field = sheet.querySelector('[data-kind="' + kind + '"]');
    if (field) field.focus();
  },
  'remove-field'(kind) {
    entry.entries = entry.entries.filter(field => field.kind !== kind);
    drawEntry();
  },
  async 'save-entry'() {
    if (listening) return;
    if (entry.dirty) throw new Error('原话已编辑，请先解析并核对更新后的字段。');
    if (entry.ambiguous) throw new Error('请把多床内容拆分后重新解析。');
    const draft = entry;
    const batch = await change(fresh => saveBatch(fresh, draft));
    entry = null;
    render();
    showReceipt(batch, Boolean(draft.correction));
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
    announce('已记住 ' + name.trim() + ' · ' + labelBed(bed));
  },
  async 'remove-alias'(alias) {
    await change(fresh => { fresh.aliases = fresh.aliases.filter(item => item.by !== role(fresh) || item.alias !== alias); });
    render();
    announce('已移除常用称呼');
  },
  generate() {
    const notes = preview?.notes;
    preview = draftHandoff(state);
    if (notes != null) preview.notes = notes;
    render();
  },
  async publish() {
    await change(fresh => publishHandoff(fresh, preview));
    preview = null;
    render();
    announce('交接已发布，等待晚班接收');
  },
  async receive(version) {
    await change(fresh => receiveHandoff(fresh, Number(version)));
    render();
    announce('接班已确认，未办事项继续保留');
  },
  speak() { playSummary(preview || state.handoffs.at(-1)); },
  'pause-speech'() {
    if (!('speechSynthesis' in window)) return;
    if (speechSynthesis.paused) { speechSynthesis.resume(); announce('继续播报'); }
    else if (speechSynthesis.speaking) { speechSynthesis.pause(); announce('已暂停播报'); }
  },
  'stop-speech'() { if ('speechSynthesis' in window) speechSynthesis.cancel(); },
  async font(value) { await change(fresh => { fresh.font = value; }); render(); },
  'add-bed'() { showBedSettings(); },
  'edit-bed'(id) { showBedSettings(id); },
  async 'save-bed'(id) {
    const rawCode = sheet.querySelector('#bed-code').value;
    const level = sheet.querySelector('#level-field').value;
    const active = sheet.querySelector('#bed-active').checked;
    if (!/^\d{1,3}$/.test(rawCode) || Number(rawCode) < 1) throw new Error('请输入 1 至 999 的床号。');
    const code = String(Number(rawCode));
    await change(fresh => {
      const bed = fresh.beds.find(item => item.id === id);
      if (bed) {
        const changes = bed.level !== level || bed.active !== active;
        bed.level = level;
        bed.active = active;
        if (!active) fresh.aliases = fresh.aliases.filter(alias => alias.bed !== bed.id);
        if (changes) fresh.revision++;
      } else {
        if (fresh.beds.some(item => item.code === code)) throw new Error('此床号已存在。');
        fresh.beds.push({ id: unique(), code, level, active });
        fresh.revision++;
      }
    });
    sheet.close();
    render();
    announce('床位已保存');
  },
  reset() {
    displaySheet(frame('重置模拟数据', '<p>将清除本浏览器的演示记录、交接单和称呼记忆，恢复最初的四张床。</p>' +
      '<div class="button-row">' + button('confirm-reset', '确认重置', '', 'danger') + button('close', '取消') + '</div>'));
  },
  async 'confirm-reset'() {
    await change(fresh => Object.assign(fresh, createDemo()));
    preview = null;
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
  if (target.id === 'transcript') { entry.quote = target.value; entry.dirty = true; entry.input = '文字编辑'; }
  const field = entry.entries.find(item => item.kind === target.dataset.kind);
  if (!field) return;
  const key = target.dataset.field;
  const value = target.type === 'number' ? (target.value === '' ? null : Number(target.value)) : target.value;
  if (key === 'source' || key === 'period') field[key] = value;
  else field.value[key] = value;
  if (field.kind === 'event' && entry.reviewed) {
    entry.reviewed = false;
    sheet.querySelector('#entry-reviewed').checked = false;
  }
});

document.addEventListener('change', event => {
  const target = event.target;
  if (target.id === 'history-bed') { historyBed = target.value; render(); }
  if (target.id === 'history-date') { historyDate = target.value; render(); }
  if (!entry || !sheet.contains(target)) return;
  if (target.id === 'entry-bed') { entry.bed = target.value; entry.reviewed = false; entry.replaceConflict = false; drawEntry(); }
  if (target.id === 'entry-date') { entry.date = target.value; entry.replaceConflict = false; drawEntry(); }
  if (target.id === 'entry-source') {
    entry.source = target.value;
    entry.entries.filter(field => field.kind !== 'event').forEach(field => { field.source = target.value; });
  }
  if (target.id === 'entry-add' && target.value) { addField(target.value); drawEntry(); }
  if (target.id === 'entry-reviewed') entry.reviewed = target.checked;
  if (target.id === 'replace-conflict') entry.replaceConflict = target.checked;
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
});

document.querySelector('#start-entry').addEventListener('click', () => openEntry(route.bed, '', '', true));
shiftButton.addEventListener('click', async () => {
  try {
    await change(fresh => { fresh.shift = fresh.shift === '日班' ? '晚班' : '日班'; });
    if (sheet.open) sheet.close();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    preview = null;
    route = { tab: 'board', filter: 'all', bed: '' };
    render();
    window.scrollTo(0, 0);
    announce('已切换至模拟' + state.shift);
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
