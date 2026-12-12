import {
  kinds,
  metric,
  uid,
  pad,
  clock,
  day,
  describe,
  duration,
  sortRecords,
  values,
  series,
  analyze,
  parseCare,
  queryCare,
} from './care-model.js';
import { numberOf, requiresReview } from './domain.js';
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const e = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
  );
const modal=$('#modal');
let db,who,team={},revisionAtOpen,renderOther,authToken=sessionStorage.getItem('warm.session'),fetching=false,refreshPending=false;
const shift=id=>db.staff.find(s=>s.id===id)?.shift||'';
const staffPhoto=id=>face(12+Math.max(0,db.staff.findIndex(s=>s.id===id))%4);
let   speech,
  timer,
  origin,
  draft,
  category = '',
  dateFilter = '',
  scope = 'mine',
  search = '',
  period = 7;
const paths = {
  home: 'M3 10 12 3l9 7v10h-6v-7H9v7H3Z',
  people:
    'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7M18 14q4 1 4 6',
  insights: 'M5 20v-6m7 6V4m7 16V9',
  handoff: 'M3 7h18l-4-4m4 14H3l4 4',
  add: 'M12 4v16M4 12h16',
  bell: 'M18 9a6 6 0 0 0-12 0q0 5-3 8h18q-3-3-3-8M10 20q2 2 4 0M12 2v1',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M6 18 18 6',
  mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4',
  spark: 'M11 3Q10 12 2 13q8 1 9 9 1-8 9-9-8-1-9-10M19 1q0 4-4 4 4 0 4 4 0-4 4-4-4 0-4-4',
  meal: 'M3 3v5a3 3 0 0 0 6 0V3M6 3v18m13 0V3q-6 0-6 10h6',
  water: 'M12 2Q5 11 5 14a7 7 0 1 0 14 0Q19 11 12 2M9 14q0 3 3 3',
  sleep: 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
  walk: 'M15 4a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 1 1 15 4M6 13l1-4 5-2 4 5h4M12 7l-2 7 5 3 1 5M10 14l-2 5-4 2',
  note: 'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h3',
  ok: 'm4 12 5 5L20 6',
  edit: 'm4 16 13-13 4 4-13 13-5 1zM14 6l4 4',
  mood: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 14q4 5 8 0M9 9h.1M15 9h.1',
  bp: 'M3 12h4l3-7 4 14 3-7h4',
  temp: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 10v7',
  search: 'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  task: 'M8 5H4v16h16V5h-4M8 3h8v4H8Zm0 11 3 3 5-6',
};
const icon = (x, size = 21) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${x === 'spark' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${x === 'insights' ? 3 : 1.85}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[x] || paths.note}"/></svg>`;
const btn = (a, label, cls = '', value = '', aria = '') =>
  `<button type="button" data-a="${a}" data-v="${e(value)}" class="${cls}" ${aria ? 'aria-label="' + e(aria) + '"' : ''}>${label}</button>`;
const face = (p) =>
  p === 16
    ? '<span class="face director">赵</span>'
    : `<span class="face" style="background-position:${((p % 4) * 100) / 3}% ${(Math.floor(p / 4) * 100) / 3}%"></span>`;
const person = (id) => db.people.find((p) => p.id === id),
  name = (id) => person(id)?.name||"已归档",
  mine = () => db.people;
const subtitle = (p) => p.room + ' 房 · ' + pad(p.code) + ' 床';
const records = (id) => db.records.filter((r) => r.bed === id).sort(sortRecords);
const recent = () => db.records.filter((r) => mine().some((p) => p.id === r.bed)).sort(sortRecords);
const tasks = (id = '') =>
  db.tasks
    .filter((t) => !t.done && (id ? t.bed === id : t.owner === who))
    .sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
const incoming = () => db.handoffs.find((h) => !h.receivedAt && h.to === who);
const outgoing = () => db.handoffs.find((h) => !h.receivedAt && h.sender === who);
const locked = (t) => db.handoffs.some((h) => !h.receivedAt && h.items.tasks.some((i) => i.id === t.id));
const stamp = (n) => day(0, new Date(n)).slice(5) + ' ' + clock(new Date(n));
const empty = (text) => `<p class="empty">${text}</p>`;
const heading = (title, link = '') => `<div class="heading"><h2>${title}</h2>${link}</div>`;
const more = (where, text = '全部') => btn('go', text + icon('next', 16), 'muted', where);
const section = (title, body, link = '') => `<section>${heading(title, link)}${body}</section>`;
const list = (items) => `<div class="list">${items}</div>`;
const options = (group, value) =>
  Object.entries(group)
    .map(([k, v]) => `<option value="${e(k)}" ${String(value) === k ? 'selected' : ''}>${e(v)}</option>`)
    .join('');
const chooser = (id, field = 'bed') =>
  `<select aria-label="选择长辈" id="${field}">${options(Object.fromEntries([['', '选择长辈'], ...db.people.map((p) => [p.id, p.name + ' · ' + pad(p.code) + '床'])]), id)}</select>`;
const personLink = (p) =>
  btn('go', face(p.photo) + `<strong>${p.name}</strong>`, 'portrait', 'person/' + p.id);
const actions = {};
const path = () => location.hash.slice(1).split('/');
const link = (id) => 'person/' + id;
const go = (to) => {
  if (modal.open) modal.close();
  if (location.hash === '#' + to) render();
  else location.hash = to;
  window.scrollTo(0, 0);
};
function notify(text) {
  $('#toast').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($('#toast').textContent = ''), 2900);
}
function open(title, body) {
  if (!modal.open) origin = db.revision;
  stopVoice();
  modal.innerHTML = `<div class="sheetHead"><h2 id="title">${title}</h2>${btn('close', icon('close'), 'circle', '', '关闭')}</div><div class="content">${body}<p role="alert" id="error"></p></div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function header(title = '', back = '') {
  $('#top').innerHTML =
    `<div class="bar">${title ? btn('go', icon('back', 25), 'circle', back, '返回') + '<strong>' + title + '</strong>' : btn('go', '<img src="assets/heart.svg" alt="">暖伴', 'logo', 'home')}
 <div class="tools">${title ? '' : btn('alerts', icon('bell', 25) + (tasks().length || incoming() ? '<i></i>' : ''), 'bell', '', '消息通知')}${btn('account', staffPhoto(who), 'user', '', '个人中心与切换身份')}</div></div>`;
}
function taskList(items, showName = true) {
  return items.length
    ? list(
        items
          .map((t) =>
            btn(
              'task',
              `<time class="${t.date < day() && !t.done ? 'late' : ''}">${t.date !== day() ? t.date.slice(5) + '<br>' : ''}${e(t.time || '待定')}</time><span class="grow">${showName ? name(t.bed) + ' · ' : ''}${e(t.title)}${t.done ? '<small>' + e(t.result) + '</small>' : locked(t) ? '<small>待签收</small>' : ''}</span><b class="check ${t.done ? 'checked' : ''}">${t.done ? icon('ok', 16) : ''}</b>`,
              'row todo',
              t.id,
            ),
          )
          .join(''),
      )
    : empty('暂无待办事项');
}
function timeline(items, withName = false) {
  return items.length
    ? list(
        items
          .map((r) =>
            btn(
              'record',
              `<small class="when">${r.date === day() ? '今天' : r.date.slice(5)}<br>${e(r.time)}</small><i class="sym ${r.kind}">${icon(r.kind)}</i><span class="grow"><strong>${withName ? name(r.bed) + ' · ' : ''}${kinds[r.kind]}</strong><small>${e(describe(r))}</small></span>${icon('next', 16)}`,
              'row',
              r.id,
            ),
          )
          .join(''),
      )
    : empty('暂无符合条件的记录');
}
function flags() {
  return recent().filter(
    (r) =>
      r.date === day() &&
      (r.kind === 'event' || r.reviewFlag) &&
      !db.tasks.some((t) => t.ref === r.id && t.done),
  );
}
function home() {
  const people = mine(),
    todo = tasks(),
    today = recent().filter((r) => r.date === day());
  const count = people.length;
  const summary = btn(
    'go',
    `<strong>${icon('spark', 23)}今日小结</strong><b>${count} 位长辈 · ${todo.length} 项待办</b>`,
    'recap',
    'insights',
  );
  const alert = incoming()
    ? btn('go', '有一份交接单等待签收 ' + icon('next'), 'warning block', 'handoff')
    : '';
  const avatars = `<div class="faces">${people.map(personLink).join('')}</div>`;
  const roster = section('我的长辈', avatars, more('people'));
  const work = section('今日待办', taskList(todo.slice(0, 4)), more('handoff'));
  const events = flags();
  const warning = events.length
    ? btn(
        'evidence',
        '请核对 ' + events.length + ' 条照护记录 ' + icon('next'),
        'warning block',
        events.map((r) => r.id).join(','),
      )
    : '';
  const urgent=db.calls.filter(c=>c.status!=='closed');
 return `<div class="welcome"><h1>${shift(who)==='日班'?'你好，':'晚上好，'}${e(team[who].slice(1)||team[who])}</h1>${btn('account',e(db.org)+' · '+shift(who)+icon('next',16),'muted')}</div>
 ${urgent.length?section('正在求助',callList(urgent)):''}
 <div class="dashboard"><div class="intro">${summary}${alert}${warning}</div>${roster}${work}
 ${section('照护协作', btn('go',icon('bell')+'求助记录 · '+db.calls.length+' 条','soft block','calls')+section('家属消息',messages())+section('今日计划',list(db.plans.filter(p=>p.active&&p.owner===who).map(p=>kv(p.time,name(p.bed)+' · '+p.title)).join('')||empty('暂无每日计划'))),more('history','记录中心'))}</div>
 <p class="footer">${db.demo?'暖阳颐养中心 · 虚构机构 · ':''}${btn('account','账号与设置')}</p>`;
}
function peopleRows() {
  const visible = (scope === 'mine' ? mine() : db.people.filter(p=>tasks(p.id).length)).filter((p) =>
    (p.name + ' ' + pad(p.code) + '床 ' + p.room).includes(search),
  );
  return visible.length
    ? visible
        .map((p) =>
          btn(
            'go',
            face(p.photo) +
              `<span class="grow"><strong>${p.name}</strong><small>${p.room}房 · ${pad(p.code)}床 · ${p.level}</small></span>${tasks(p.id).length ? '<time>' + tasks(p.id).length + ' 待办</time>' : ''}${icon('next', 17)}`,
            'row resident',
            link(p.id),
          ),
        )
        .join('')
    : empty('暂未找到长辈');
}
function peoplePage() {
  return `<div class="search">${icon('search')}<input id="search" placeholder="姓名、床号或房间" aria-label="搜索长辈" value="${e(search)}"></div><div class="chips">${['mine', 'all'].map((x, i) => btn('scope', i ? '有待办' : '本组长辈', x === scope ? 'active' : '', x)).join('')}</div><div id="roster" class="cards">${peopleRows()}</div>`;
}
function chart(data, kind) {
  const max = Math.max(1, ...data);
  return `<div class="chart ${kind}">${data.map((n, i) => `<i style="height:${Math.max(4, (100 * n) / max)}%;opacity:${n === null ? 0.1 : 0.32 + (0.68 * (i + 1)) / data.length}" title="${day(i + 1 - data.length)} · ${n ?? '无记录'}"></i>`).join('')}</div>`;
}
function metrics(rows, id) {
  return `<div class="metrics">${metric
    .map((k) => {
      const data = series(rows, k),
        n = data.at(-1);
      const v = n === null ? '—' : k === 'water' ? n + ' ml' : k === 'meal' ? n + ' 餐' : duration(n);
      return btn(
        'metric',
        `<span><i class="sym ${k}">${icon(k, 19)}</i>${kinds[k]}</span><strong>${v}</strong>${chart(data, k)}`,
        'metric',
        id + ':' + k,
      );
    })
    .join('')}</div>`;
}
function summaryCard(p, rows) {
  const t = tasks(p.id)[0],
    newest = rows
      .filter((r) => r.date === day())
      .sort((a, b) => (b.revised || b.created) - (a.revised || a.created))[0],
    r = newest?.source === '示例记录' ? rows.find((r) => r.id === t?.ref) || newest : newest;
  const text = r
    ? (r.date !== day() ? r.date.slice(5) + ' ' : '') + (r.quote || describe(r))
    : '今天还没有记录。';
  return `<div class="mini"><div>${icon('spark')}<strong>照护小结</strong>${r ? btn('record', '查看原话' + icon('next', 15), '', r.id) : ''}</div><p>${e(text.slice(0, 70))}${text.length > 70 ? '…' : ''}${t ? ' ' + e([t.date === day() ? '' : t.date.slice(5), t.time, t.title].filter(Boolean).join(' ')) : ''}</p></div>`;
}
function historyPage(rows, global = false) {
  const filtered = rows.filter(
    (r) => (!category || r.kind === category) && (!dateFilter || r.date === dateFilter),
  );
  return `<div class="filters"><select id="category" aria-label="记录类型">${options({ '': '全部记录', ...kinds }, category)}</select><input type="date" aria-label="记录日期" id="dateFilter" value="${dateFilter}">${btn('clear', '重置', 'muted')}</div>${timeline(filtered.slice(0, limit), global)}${filtered.length > limit ? btn('more', '查看更多', 'soft block') : ''}`;
}
let limit = 25;
function profile(id, tab = 'overview') {
  const p = person(id),
    rows = records(id);
  const tabs = Object.entries({ overview: '概览', log: '记录', insight: '洞察', info: '档案' })
    .map(([k, t]) => btn('go', t, k === tab ? 'selected' : '', link(id) + '/' + k))
    .join('');
  const details = `<div class="summaryProfile">${face(p.photo)}<h1>${p.name}</h1><p>${p.age} 岁 · ${subtitle(p)}</p><time>${p.level}护理</time><div class="pair">${btn('add', icon('mic') + '说一条记录', 'primary', id)}${btn('newTask', icon('add') + '添加任务', 'soft', id)}</div></div>`;
  const pane =
    tab === 'log'
      ? historyPage(rows)
      : tab === 'insight'
        ? findings(id)
        : tab === 'info'
          ? section(
              '照护记忆',
              `<div class="panel memory"><b>${e(p.like)}</b><p>${e(p.habit)}</p><small>${e(p.updated || '示例档案')}</small></div>`,
              btn('editProfile', icon('edit', 17) + '编辑', '', id),
            ) +
            section(
              '照护关系',
              list(kv('家属联系', p.contact) + kv('日班', db.staff.filter(s=>s.active&&s.shift==='日班').map(s=>s.name).join('、')) + kv('晚班', db.staff.filter(s=>s.active&&s.shift==='晚班').map(s=>s.name).join('、'))),
            )
          : summaryCard(p, rows) +
            section('今日记录', metrics(rows, id), more(link(id) + '/log', '明细')) +
            (tasks(id).length ? section('待跟进', taskList(tasks(id), false)) : '') +
            section('照护时间线', timeline(rows.slice(0, 4)), more(link(id) + '/log'));
  return `<div class="profile">${details}<div><div class="tabs">${tabs}</div>${pane}</div></div>`;
}
const kv = (k, v) => `<div class="row kv"><small>${e(k)}</small><span>${e(v)}</span></div>`;
const evidence = (rows) =>
  btn('evidence', '查看 ' + rows.length + ' 条依据' + icon('next', 15), '', rows.map((r) => r.id).join(','));
function findings(id) {
  const rows = records(id),
    data = analyze(rows);
  return `<div class="stack">${data.map((f) => `<article class="panel"><b>${f.title}</b><p>${f.text}</p><div class="spread">${evidence(f.rows)}${btn('newTask', '＋ 跟进', '', id + ':' + f.rows[0].id)}</div></article>`).join('') || empty('记录不足，暂时无法比较。')}</div>`;
}
function insights() {
  const rows = recent().filter((r) => r.date === day());
  return `<div class="mini"><div>${icon('spark')}<strong>今日概览</strong>${rows.length ? evidence(rows) : ''}</div><p>今日记录 ${rows.length} 条，还有 ${tasks().length} 项待办。</p></div>
 ${section('查一查', `<div class="search">${icon('search')}<input id="query" placeholder="例如，王玉兰最近的饮水记录" aria-label="查询记录">${btn('ask', '查询')}</div><div class="chips">${['近7天饮食', '今天的任务', '昨天的活动'].map((q) => btn('ask', q, '', q)).join('')}</div>`)}
 ${section(
   '个人洞察',
   `<div class="cards">${mine()
     .map((p) => {
       const f = analyze(records(p.id))[0];
       return btn(
         'go',
         face(p.photo) +
           `<span class="grow"><strong>${p.name} · ${f?.title || '暂无分析'}</strong><small>${f?.text || '查看更多记录'}</small></span>${icon('next', 16)}`,
         'row insight',
         link(p.id) + '/insight',
       );
     })
     .join('')}</div>`,
 )}
 <p class="footer">本地规则分析 · 仅反映已录入的内容 · 不作诊断</p>`;
}

function handoff() {
  const h = incoming(),
    out = outgoing();
  const done = db.tasks.filter((t) => t.done && (t.owner === who));
  const history=db.handoffs.slice().reverse();
 const peers=db.staff.filter(s=>s.active&&s.id!==who).sort((a,b)=>Number(a.shift===shift(who))-Number(b.shift===shift(who)));
 const send=`<div class="panel"><div class="row">${staffPhoto(who)}<strong>${team[who]} · ${shift(who)}</strong></div>${out?btn('snapshot','等待 '+team[out.to]+' 签收','soft block',out.version):peers.length?'<label>接班人<select id="peer">'+options(Object.fromEntries(peers.map(s=>[s.id,s.name+' · '+s.shift])),peers[0].id)+'</select></label>'+btn('publish','生成交接单','primary block'):'请负责人添加同组接班人。'}</div>`;
  return `<div class="columns"><div>${h ? btn('snapshot', h.author + ' 的交接单待签收 ' + icon('next'), 'warning block', h.version) : ''}${send}
 ${section('交接历史', list(history.map((x) => btn('snapshot', `<span class="grow">${x.author} → ${team[x.to]}<small>${stamp(x.publishedAt)} · ${x.items.tasks.length} 项任务</small></span>${x.withdrawn?'已撤回':x.receivedAt ? '已签收' : '待签收'}${icon('next', 16)}`, 'row', x.version)).join('') || empty('暂无交接单')))}</div><div>
 ${section('我的任务', taskList(tasks()), btn('newTask', icon('add', 17) + '任务'))}
 ${done.length ? section('已完成', taskList(done)) : ''}</div></div>`;
}
const pages = { home: '首页', people: '长辈', add: '记录', insights: '洞察', handoff: '交接' };
function render() {
 if(!db)return;
 document.body.dataset.role=db.me.role;
 if(db.me.role!=='care'){
   $('#nav').innerHTML=$('#top').innerHTML='';
   renderOther(db);return;
 }
 
  const [page, id, tab] = path(),
    current = page === 'person' ? 'people' : page || 'home';
  document.body.dataset.page = page || 'home';
  $('#nav').innerHTML = Object.entries(pages)
    .map(([k, t]) =>
      btn(
        k === 'add' ? 'add' : 'go',
        `<span>${icon(k, 24)}</span>${t}`,
        (current === k ? 'on ' : '') + k,
        k === 'add' ? (page === 'person' ? id : '') : k,
      ),
    )
    .join('');
  $('#nav .on')?.setAttribute('aria-current', 'page');
  header(
    page === 'person'
      ? '长辈档案'
      : page === 'history'
        ? '全部记录'
        : page && page !== 'home'
          ? { people: '长辈', insights: '照护洞察', handoff:'任务交接',calls:'求助中心' }[page]
          : '',
    page === 'person' ? 'people' : 'home',
  );
  $('#view').innerHTML =
    page==='calls'?callPage():page === 'people'
      ? peoplePage()
      : page === 'person' && person(id)
        ? profile(id, tab)
        : page === 'history'
          ? historyPage(recent(), true)
          : page === 'insights'
            ? insights()
            : page === 'handoff'
              ? handoff()
              : home();
}
function unit(k) {
  return k === 'water' ? '毫升' : ['walk', 'sleep'].includes(k) ? '分钟' : '';
}
function metricDetail(v) {
  const [id, k] = v.split(':'),
    rows = records(id),
    data = series(rows, k, period),
    source = rows.filter((r) => r.kind === k && r.date >= day(1 - period) && r.date <= day());
  open(
    name(id) + ' · ' + kinds[k],
    `<div class="chips">${[7, 30].map((n) => btn('period', '近 ' + n + ' 天', n === period ? 'active' : '', v + ':' + n)).join('')}</div>
 <div class="panel">${chart(data, k)}<div class="spread"><small>${day(1 - period).slice(5)}</small><small>${unit(k) || '餐'} · 今天</small></div></div>
 ${heading('每日记录')}${list(
   data
     .map((n, i) =>
       btn(
         'evidence',
         day(i - period + 1).slice(5) +
           '<b>' +
           (n === null ? '暂无记录' : n + ' ' + (unit(k) || '餐')) +
           '</b>' +
           icon('next', 16),
         'row spread',
         source
           .filter((r) => r.date === day(i - period + 1))
           .map((r) => r.id)
           .join(','),
       ),
     )
     .reverse()
     .join(''),
 )}`,
  );
}
function handoffBody(h) {
  return `<div class="mini"><strong>${h.author} → ${team[h.to]}</strong><p>本次交接包含 ${h.items.records.length} 条新增或更新记录，${h.items.tasks.length} 项未完成任务。</p></div>
 ${h.items.calls?.length?'<p>进行中求助 · '+h.items.calls.map(c=>e(name(c.bed)+' '+c.kind)).join('、')+'</p>':''}${heading('待跟进')}${list(h.items.tasks.map((t) => kv(name(t.bed) + ' · ' + t.date.slice(5) + ' ' + (t.time || '待定'), t.title)).join('') || empty('无待办'))}
 <details><summary>记录明细（${h.items.records.length}）</summary>${h.items.records.map((r) => btn('record', name(r.bed) + ' · ' + kinds[r.kind] + ' · ' + e(r.text), 'row', r.id + ':' + r.version)).join('')}</details>
 ${h.notes ? '<p>' + e(h.notes) + '</p>' : ''}`;
}
function taskForm(v) {
  const [bed, ref] = v.split(':');
  open(
    '添加任务',
    `<label>长辈${chooser(bed)}</label><label>任务内容<textarea id="taskText" placeholder="需要跟进什么？" maxlength="200"></textarea></label>
 <div class="pair"><label>日期<input type="date" id="dueDate" value="${day()}"></label><label>时间（可选）<input type="time" id="due"></label></div>
 <label>负责人<select id="owner">${options(Object.fromEntries(db.staff.filter(s=>s.active).map(s=>[s.id,s.name])),who)}</select></label>
 ${ref ? '<small>已关联来源记录</small>' : ''}${btn('saveTask', '保存任务', 'primary block', ref)}`,
  );
}
function taskDetail(id) {
  const t = db.tasks.find((t) => t.id === id);
  
  open(
    '任务详情',
    `<div class="mini"><strong>${name(t.bed)} · ${e(t.title)}</strong><p>${e(t.date + ' ' + t.time)} · ${team[t.owner]}负责</p></div>
 ${t.ref ? btn('record', '查看来源记录 ' + icon('next'), 'soft block', t.ref) : ''}
 ${list(kv('创建人', team[t.by]) + t.log.map((x) => kv(stamp(x.at), team[x.by] + ' · ' + x.text)).join(''))}
 ${
   t.done
     ? btn('record', '查看结果记录', 'soft block', t.done)
       : t.owner === who
         ? `<label>跟进结果<textarea id="result" placeholder="请写下实际情况" maxlength="400"></textarea></label>${btn('finish', '完成并写入时间线', 'primary block', id)}`
         : btn('account', '切换至 ' + team[t.owner] + ' 处理', 'soft block')
 }`,
  );
}
function detail(v) {
  const [id, ver] = v.split(':'),
    live = db.records.find((x) => x.id === id);
  const old = live.versions[ver],
    r = old || live;
  const linked = db.tasks.filter((t) => t.ref === id || t.done === id);
  open(
    name(r.bed) + ' · ' + kinds[r.kind],
    `<div class="mini"><strong>${e(describe(r))}</strong><p>${r.date} ${e(r.time)} · ${team[r.by]}</p></div>
 ${!old&&person(r.bed)?.shared&&['meal','water','walk','sleep','clean','mood','result'].includes(r.kind)?btn('shareRecord',r.public?'取消家属分享':'分享本条内容给家属','soft block',id):''}
 ${heading('原始记录')}<blockquote>${e(r.quote)}</blockquote>
 ${list(kv('记录方式', r.source) + kv('录入时间', stamp(r.created)) + (r.revised ? kv('更正', team[r.editor] + ' · ' + stamp(r.revised)) : '') + kv('版本', Number(old ? ver : live.versions.length) + 1))}
 ${old ? btn('record', '查看当前版本', 'soft block', id) : live.versions.map((x, i) => btn('record', '查看第 ' + (i + 1) + ' 版', 'soft block', id + ':' + i)).join('')}
 ${linked.map((t) => btn('task', '关联任务 · ' + e(t.title), 'soft block', t.id)).join('')}
 ${!old ? `<div class="pair">${r.kind !== 'result' ? btn('correct', '更正记录', 'soft', id) : ''}${btn('newTask', '添加跟进', 'primary', r.bed + ':' + id)}</div>` : ''}`,
  );
}
function stopVoice() {
  if (speech) {
    speech.onend = speech.onerror = speech.onresult = null;
    speech.abort();
    speech = null;
  }
}
function startVoice() {
  if (speech) {
    speech.stop();
    return;
  }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) throw Error('此浏览器不支持听写，请使用文字或快捷记录。');
  speech = new Speech();
  speech.lang = 'zh-CN';
  speech.continuous = false;
  const button = $('[data-a="voice"]');
  button.textContent = '正在听，点击结束';
  speech.onresult = (ev) => ($('#quote').value += ev.results[0][0].transcript);
  speech.onerror = () => ($('#error').textContent = '无法听写，请检查麦克风权限或使用文字。');
  speech.onend = () => {
    button.innerHTML = icon('mic') + '点击说一条记录';
    speech = null;
  };
  speech.start();
}
function addRecord(bed) {
  open(
    '添加照护记录',
    `<label>为谁记录${chooser(bed)}</label>
 ${btn('voice', icon('mic', 26) + '点击说一条记录', 'speak block')}
 <textarea id="quote" placeholder="或输入文字，如 7 床喝了 150 毫升水，散步 20 分钟" maxlength="500"></textarea>
 <small>浏览器听写可能使用网络服务，请使用虚构信息。</small>
 ${btn('parse', '整理记录', 'primary block')}
 ${heading('快捷记录', btn('batch', '批量用餐'))}
 <div class="quick">${Object.entries(kinds)
   .filter(([k]) => !['event', 'result'].includes(k))
   .map(([k, t]) => btn('quick', '<i class="sym ' + k + '">' + icon(k) + '</i>' + t, '', k))
   .join('')}</div>`,
  );
}
const presets = {
  water: [50, 100, 150, 200, 250],
  sleep: [30, 60, 420, 480],
  walk: [10, 15, 20, 30],
  meal: ['少量', '一半', '大部分', '全部', '未进食'],
  mood: ['开心', '平静', '低落'],
  rounds: ['已巡视', '需跟进'],
  clean: ['洗漱', '沐浴', '更换衣物'],
  stool: ['1 次', '2 次'],
  urine: ['1 次', '2 次'],
};
const mealTimes = ['早餐', '午餐', '晚餐', '加餐'];
function review() {
  const { entries, bed, quote, date, time, correction, source } = draft;
  const manual = source === '快捷记录';
  open(
    correction ? '更正记录' : manual ? kinds[entries[0].kind] : '确认照护记录',
    `<div class="row">${face(person(bed).photo)}<strong>${name(bed)}</strong>${subtitle(person(bed))}</div>
 ${draft.review ? '<div class="warning block">包含需要核实的表述，请对照原话逐项确认。</div>' : ''}${quote ? '<blockquote>' + e(quote) + '</blockquote>' : ''}
 ${entries
   .map(
     (r, i) => `<div class="field" data-k="${r.kind}">
 <div class="spread"><b>${kinds[r.kind]}</b>${entries.length > 1 && r.kind !== 'event' ? btn('remove', '移除', 'muted') : ''}</div>
 ${manual && r.kind === 'meal' ? '<select id="mealPeriod">' + options(mealTimes, 0) + '</select>' : ''}
 ${manual ? '<div class="chips">' + (presets[r.kind] || []).map((a) => btn('preset', a + unit(r.kind), '', a)).join('') + '</div>' : ''}
 ${unit(r.kind) ? `<label>${unit(r.kind)}<input class="number" type="number" inputmode="numeric" min="1" value="${e(r.n)}"></label>` : ''}
 <input class="description" maxlength="500" aria-label="${kinds[r.kind]}记录" value="${e(r.text)}" placeholder="${unit(r.kind) ? '备注（可选）' : r.kind === 'bp' ? '例如 120/80' : r.kind === 'temp' ? '例如 36.5' : '填写记录内容'}">
 </div>`,
   )
   .join('')}
 <div class="pair"><label>发生日期<input id="date" type="date" max="${day()}" value="${date}"></label><label>时间<input id="at" type="time" value="${time}"></label></div>
 ${correction ? '' : `<label>跟进任务（可选）<input id="follow" maxlength="200" value="${e(draft.task || '')}" placeholder="例如，晚班再问一次"></label><label>约定时间（可选）<input id="due" type="time"></label>`}
 ${!correction&&tasks(bed).some(t=>t.owner===who)?'<label>同时完成一项待办（可选）<select id="also"><option value="">不关联任务</option>'+tasks(bed).filter(t=>t.owner===who).map(t=>'<option value="'+t.id+'">'+e(t.title)+'</option>').join('')+'</select></label>':''}
 <label class="confirm"><input id="reviewed" type="checkbox">我已核对长辈、内容与来源</label>
 ${btn('save', '确认保存', 'primary block')}`,
  );
}
function saveRecords() {
  const { bed, quote, source, correction } = draft,
    time = $('#at').value,
    date = $('#date').value;
  if (!time || !date || date > day()) throw Error('请核对发生时间。');
  const rows = all('.field').map((el) => {
    const kind = el.dataset.k,
      n = Number(el.querySelector('.number')?.value || 0);
    let text = el.querySelector('.description').value.trim();
    if (unit(kind) && (!Number.isInteger(n) || n <= 0 || n > (kind === 'water' ? 10000 : 1440)))
      throw Error('请核对' + kinds[kind] + '数值。');
    if (!text && !unit(kind)) throw Error('请填写' + kinds[kind] + '内容。');
    if (kind === 'bp' && !/\d{2,3}\s*\/\s*\d{2,3}/.test(text)) throw Error('请使用 120/80 格式填写血压。');
    if (kind === 'temp' && !/\d{2}/.test(text)) throw Error('请核对体温。');
    if ($('#mealPeriod')) text = mealTimes[$('#mealPeriod').value] + ' · ' + text;
    const r = {
      id: uid(),
      bed,
      kind,
      text,
      n,
      reviewFlag: kind === 'note' && requiresReview(text),
      source,
      by: who,
      date,
      time,
      created: Date.now(),
      versions: [],
    };
    r.quote = quote || describe(r);
    return r;
  });
  if (!rows.length) throw Error('请保留至少一项记录。');
  if (!$('#reviewed').checked) throw Error('请先勾选人工核对。');
  const follow = $('#follow')?.value.trim(),
    due = $('#due')?.value;
  if (due && !follow) throw Error('请填写跟进任务。');
  return send('save',{rows,correction,version:draft.version,follow,due,task:$('#also')?.value},correction?'已更正，原版本已保留':'已保存 '+rows.length+' 条记录'+(follow?'和一项任务':''));
}
function account(){
 open('我的账号',`<div class="row">${staffPhoto(who)}<strong>${team[who]} · ${shift(who)}</strong></div><small>${e(db.org)} · ${db.me.login}</small>${btn('go','查看全部记录','soft block','history')}${btn('go','求助记录','soft block','calls')}${btn('logout',db.demo?'切换身份 / 退出':'退出登录','primary block')}`);
}
Object.assign(actions, {
  go,
  account,
  close: () => modal.close(),
  add: addRecord,
  voice: startVoice,
  record: detail,
  task: taskDetail,
  newTask: taskForm,
  logout,
  scope(v) {
    scope = v;
    render();
  },
  clear() {
    category = dateFilter = '';
    render();
  },
  more() {
    limit += 25;
    render();
  },
  metric(v) {
    period = 7;
    metricDetail(v);
  },
  period(v) {
    period = Number(v.split(':')[2]);
    metricDetail(v);
  },
  alerts() {
    open(
      '消息与提醒',
      (incoming()
        ? btn('snapshot', '签收 ' + incoming().author + ' 的交接单', 'primary block', incoming().version)
        : '') +
        taskList(tasks()) +
        section('待核实记录', timeline(flags(), true)),
    );
  },
  evidence(ids) {
    open(
      '来源记录',
      timeline(db.records.filter((r) => ids.split(',').includes(r.id)).sort(sortRecords), true),
    );
  },
  ask(v) {
    const q = v || $('#query').value.trim();
    if (!q) return notify('请输入姓名、记录类型或时间');
    const answer = queryCare(
      db,
      mine().map((p) => p.id),
      q,
    );
    open(
      '记录查询',
      `<div class="mini"><strong>${e(answer.label)}</strong><p>${e(answer.text)}</p></div>` +
        (answer.tasks ? taskList(answer.tasks) : heading('记录依据') + timeline(answer.rows, true)),
    );
  },
  editProfile(id) {
    const p = person(id);
    open(
      '编辑照护记忆',
      Object.entries({ like: '生活偏好', habit: '照护提示', contact: '家属联系' })
        .map(([k, t]) => `<label>${t}<textarea id="${k}" maxlength="200">${e(p[k])}</textarea></label>`)
        .join('') + btn('saveProfile', '保存档案', 'primary block', id),
    );
  },
  saveProfile(id) {
    return send('profile',{id,...Object.fromEntries(['like','habit','contact'].map(k=>[k,$('#'+k).value.trim()]))});
  },
  parse() {
    const quote = $('#quote').value.trim();
    if (!quote) throw Error('请先输入或口述内容。');
    const bed =
      $('#bed').value ||
      db.people.find((p) => quote.includes(p.name))?.id ||
      db.people.find(p=>p.code===String(numberOf(quote.match(/([一二三四五六七八九十零两\d]+)号?床/)?.[1]||'0')))?.id;
    if (!person(bed)) throw Error('请选择要记录的长辈。');
    draft = { ...parseCare(db, bed, quote), quote, bed, source: '口述或文字', time: clock() };
    review();
  },
  quick(kind) {
    const bed = $('#bed').value;
    if (!bed) throw Error('请先选择长辈。');
    draft = { bed, entries: [{ kind, text: '' }], date: day(), time: clock(), source: '快捷记录' };
    review();
  },
  preset(v, b) {
    const parent = b.closest('.field');
    (parent.querySelector('.number') || parent.querySelector('.description')).value = v;
    $('#reviewed').checked = false;
    parent.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
  },
  remove(v, b) {
    b.closest('.field').remove();
    $('#reviewed').checked = false;
  },
  correct(id) {
    const r = db.records.find((x) => x.id === id);
    draft = {
      correction: id, version:r.versions.length,
      bed: r.bed,
      entries: [r],
      quote: r.quote,
      date: r.date,
      time: r.time,
      source: '更正',
    };
    review();
  },
  save: saveRecords,
  batch() {
    open(
      '批量用餐记录',
      `<select aria-label="餐次" id="batchMeal">${options(mealTimes, 0)}</select><small>只保存已选择的行，未观察请留空。</small>
 ${mine()
   .map(
     (p) =>
       `<label class="batch">${p.name} · ${pad(p.code)}床<select data-b="${p.id}">${options({ '': '未填写', 少量: '少量', 一半: '一半', 大部分: '大部分', 全部: '全部', 未进食: '未进食' }, '')}</select></label>`,
   )
   .join('')}
 ${btn('batchSave', '确认保存所选记录', 'primary block')}`,
    );
  },
  batchSave() {
    const entries = all('[data-b]')
      .filter((x) => x.value)
      .map((x) => {
        const text = mealTimes[$('#batchMeal').value] + ' · ' + x.value;
        return {
          bed: x.dataset.b,
          kind: 'meal',
          text,
          quote: text,
          id: uid(),
          by: who,
          date: day(),
          time: clock(),
          source: '批量用餐',
          created: Date.now(),
          versions: [],
        };
      });
    if (!entries.length) throw Error('至少选择一位长辈。');
    return send('save',{rows:entries},'已保存 '+entries.length+' 条记录');
  },
  saveTask(ref) {
    const title = $('#taskText').value.trim(),
      bed = $('#bed').value,
      date = $('#dueDate').value;
    if (!title || !bed || !date) throw Error('请填写长辈、任务和日期。');
    if (ref && db.records.find((r) => r.id === ref)?.bed !== bed) throw Error('来源记录属于其他长辈。');
    return send('task',{bed,title,date,time:$('#due').value,owner:$('#owner').value,ref});
  },
  finish(id){return send('finish',{id,text:$('#result').value.trim()},'完成并写回时间线');},
  shareRecord(id){return send('shareRecord',{id},'已更新可见范围');},
  publish(){
   const to=$('#peer').value;
   const end=db.handoffs.filter(h=>h.sender===who&&h.receivedAt&&!h.withdrawn).at(-1)?.publishedAt;
   const records=recent().filter(r=>(r.editor??r.by)===who&&(end?(r.revised||r.created)>end:r.date===day()||r.revised)).map(r=>({...r,version:r.versions.length}));
   const h={to,author:team[who],items:{tasks:tasks(),records,calls:db.calls.filter(c=>c.status!=='closed')}};
   open('交接预览',handoffBody(h)+'<label>交接备注<textarea id="notes" maxlength="400" placeholder="需要提醒下一班的事情"></textarea></label>'+btn('send','发布给'+team[to],'primary block',to));
  },
  send(to){return send('publish',{to,notes:$('#notes').value},'已发布，等待签收');},
  snapshot(v){
   const h=db.handoffs.find(h=>h.version===Number(v));
   open('交接单 · 第 '+v+' 版',handoffBody(h)+list(kv('发布',stamp(h.publishedAt))+kv('状态',h.receivedAt?h.receiver+' · '+stamp(h.receivedAt):'等待 '+team[h.to]))+
   (!h.receivedAt?(h.to===who?btn('accept','确认接班并接手任务','primary block',h.id):btn('withdraw','撤回并核对最新事项','soft block',h.id)):'')+btn('read','语音播报','soft block',v));
  },
  withdraw(id){return send('withdraw',{id},'已撤回，可重新发布');},
  read(v) {
    const h = db.handoffs.find(h=>h.version===Number(v));
    if (!window.speechSynthesis) throw Error('浏览器不支持播报。');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(
      h.author +
        '交给' +
        team[h.to] +
        '，' +
        h.items.tasks.length +
        '项待办。' +
        h.items.tasks.map((t) => name(t.bed) + t.time + t.title).join('。') +
        '。' +
        h.notes,
    );
    u.lang = 'zh-CN';
    speechSynthesis.speak(u);
  },
  accept(id){return send('accept',{id},'交接完成，任务已转入我的待办');},
  callDetail(id){
   const c=db.calls.find(x=>x.id===id);
   const next={pending:['take','我来处理'],accepted:['arrive','确认到场'],arrived:['closeCall','完成协助并归档']}[c.status];
   open(name(c.bed)+' · '+e(c.kind),`<div class="mini">${subtitle(person(c.bed))} · ${c.count} 次呼叫 · ${status[c.status]}<p>${e(c.result)}</p></div>${list(c.log.map(x=>kv(stamp(x.at),x.text)).join(''))}
   ${next&&(!c.owner||c.owner===who)?(c.status==='arrived'?'<label>现场结果<textarea id="callResult" maxlength="400"></textarea></label><label>后续任务（可选）<input id="callFollow" maxlength="200"></label>':'')+btn('advance',next[1],'primary block',id+':'+next[0]):''}`);
  },
  advance(v){const [id,k]=v.split(':');return send(k,{id,result:$('#callResult')?.value,follow:$('#callFollow')?.value},'求助进度已更新');},
  message(id){const m=db.messages.find(m=>m.id===id);open(name(m.bed)+' · 家属消息','<blockquote>'+e(m.text)+'</blockquote><label>回复家属<textarea id="reply" maxlength="300">'+e(m.reply)+'</textarea></label>'+btn('reply','回复家属','primary block',id));},
  reply(id){return send('reply',{id,text:$('#reply').value});}
});
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-a]');
  if (db?.me.role!=='care'|| !b || b.disabled || !actions[b.dataset.a]) return;
  b.disabled = true;
  try {
    await actions[b.dataset.a](b.dataset.v, b);
  } catch (error) {
    if (modal.open) $('#error').textContent = error.message;
    notify(error.message);
  } finally {
    b.disabled = false;
  }
});
document.addEventListener('input', (ev) => {
  if(db?.me.role!=='care')return; if (ev.target.id === 'search') {
    search = ev.target.value.trim();
    $('#roster').innerHTML = peopleRows();
  }
  if (ev.target.closest('dialog') && ev.target.id !== 'reviewed' && $('#reviewed'))
    $('#reviewed').checked = false;
});
document.addEventListener('change', (ev) => {
  if(db?.me.role!=='care')return; if (ev.target.id === 'category' || ev.target.id === 'dateFilter') {
    category = $('#category').value;
    dateFilter = $('#dateFilter').value;
    limit = 25;
    render();
  }
});
document.addEventListener('keydown', (ev) => {
  if (db?.me.role!=='care'||modal.open || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key === 'Enter' && ev.target.id === 'query') actions.ask();
  if (ev.key.toLowerCase() === 'r' && !ev.target.closest('input,textarea,select')) {
    ev.preventDefault();
    addRecord(path()[0] === 'person' ? path()[1] : '');
  }
});
modal.addEventListener('close', () => {
  stopVoice();
  window.speechSynthesis?.cancel();
});
window.addEventListener('hashchange', () => {
  category = dateFilter = '';
  limit = 25;
  modal.close();
  render();
  window.scrollTo(0, 0);
});
const status={pending:'等待接单',accepted:'已接单',arrived:'已到场',closed:'已完成'};
function callList(items){
 return list(items.map(c=>btn('callDetail',face(person(c.bed).photo)+'<span class="grow">'+e(name(c.bed))+' · '+e(c.kind)+'<small>'+stamp(c.created)+' · '+e(c.handler||'待响应')+' · '+c.count+' 次</small></span>'+status[c.status]+icon('next',16),'row',c.id)).join('')||empty('暂无求助'));
}
function callPage(){return section('待处理',callList(db.calls.filter(c=>c.status!=='closed')))+section('已归档',callList(db.calls.filter(c=>c.status==='closed')))}
function messages(){return list(db.messages.map(m=>btn('message','<span class="grow">'+e(name(m.bed))+' · '+(m.reply?'已回复':'待回复')+'<small>'+e(m.text)+'</small></span>'+icon('next',16),'row',m.id)).join('')||empty('暂无家属消息'))}
async function request(path,data){
 const res=await fetch('/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+(authToken||''),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,cache:'no-store'});
 if(res.status===204)return;
 const value=await res.json().catch(()=>({detail:'请启动暖伴服务，或使用离线版'}));
 if(!res.ok){if(path.startsWith('state')&&[401,403].includes(res.status)){sessionStorage.removeItem('warm.session');sessionStorage.setItem('warm.reason',value.detail);location.replace('./')}throw Error(value.detail||'请重新尝试')}
 return value;
}
let seq=0,editing=false;
async function sync(force=false){
 const ticket=++seq;
 const next=await request('state'+(force||!db?'':'?since='+db.revision));
 if(!next||ticket!==seq)return;
 if(!force&&(editing||document.querySelector('dialog[open]')||document.activeElement?.matches('textarea,input,select')))return;
 if(!renderOther){
 const api={send,logout,e,face,notify};
 if(next.me.role==='admin'){const {manage}=await import('./manage.js');renderOther=d=>manage(d,api)}
 else if(next.me.role!=='care'){const {loved}=await import('./loved.js');renderOther=d=>loved(d,d.me.role,api)}
 }
 db=next;who=db.me.id;team=Object.fromEntries((db.staff||[]).map(s=>[s.id,s.name]));render();
}
async function send(action,payload,msg='已保存'){
 await request('action',{action,payload,rid:uid(),rev:modal.open?origin:db.revision});
 modal.close();editing=false;
 try{await sync(true);notify(msg)}catch(err){notify('操作已提交，请刷新查看结果')}
}
async function logout(){
 await request('logout',{}).catch(()=>{});sessionStorage.removeItem('warm.session');location.replace('./');
}
document.addEventListener('input',event=>{if(event.target.closest('#view form,#view textarea')&&!event.target.closest('dialog'))editing=true});
document.addEventListener('click',event=>{if(event.target.closest('#view button')&&!document.querySelector('dialog[open]'))editing=!!document.querySelector('#view textarea:not(:placeholder-shown)')});
function entrance(msg=''){
 document.body.dataset.role='guest';
 const demos=[['day',12,'日班护理员','周晓梅 · 记录与交班'],['night',14,'晚班护理员','陈雨晴 · 签收与跟进'],['elder',0,'长辈','王玉兰 · 床旁求助'],['family',null,'家属','王阿姨的女儿 · 沟通'],['manager',16,'机构负责人','赵敏 · 人员、床位与计划']];
 $('#view').innerHTML=`<div class="gate"><div class="intro"><div class="logo"><img src="assets/heart.svg" alt="">暖伴</div><img class="orb" src="assets/orbit.svg" alt=""><h1>一句话记下，<br>下一班接得住。</h1><p>照护记录、床旁求助与交接跟进</p><a href="road.html">查看路演 ${icon('next',16)}</a></div>
 <div class="entry"><div class="switcher"><button data-mode="demo">体验演示</button><button data-mode="login">账号登录</button><button data-mode="register">创建机构</button></div><div id="choices"></div><p id="authError" role="alert">${e(msg)}</p></div></div>`;
 function show(mode){
 all('[data-mode]').forEach(b=>b.classList.toggle('chosen',b.dataset.mode===mode));
 $('#choices').innerHTML=mode==='demo'?`<h2>选择体验身份</h2><p>12 位长辈 · 30 天模拟记录 · 多端共享修改</p>${demos.map(([id,p,t,s])=>`<button class="row" data-demo="${id}">${p===null?'<span class="face director">家</span>':face(p)}<span class="grow">${t}<small>${s}</small></span>${icon('next',18)}</button>`).join('')}<small>演示区会保留操作，请勿填写真实个人信息。</small>`:
 `<form><h2>${mode==='register'?'从空机构开始':'登录工作台'}</h2>${mode==='register'?'<label>机构名称<input required maxlength="48" name="org"></label>':''}<label>账号<input required name="login" autocomplete="username" placeholder="英文或数字账号"></label><label>密码<input name="password" required type="password" minlength="8" maxlength="128" placeholder="至少 8 位" autocomplete="${mode==='register'?'new':'current'}-password"></label><button class="primary block">${mode==='register'?'创建机构并进入管理端':'登录'}</button></form>`;
 all('[data-demo]').forEach(b=>b.onclick=()=>enter({mode,login:b.dataset.demo}));
 if($('#choices form'))$('#choices form').onsubmit=ev=>{ev.preventDefault();enter({mode,...Object.fromEntries(new FormData(ev.target))})}
 }
 all('[data-mode]').forEach(b=>b.onclick=()=>show(b.dataset.mode));show('demo');
}
let busy=false;
async function enter(data){
 if(busy)return;busy=true;
 try{if(data){authToken=(await request('auth',data)).token;sessionStorage.setItem('warm.session',authToken)}
 await sync(true);
 setInterval(async()=>{if(fetching||!db)return;fetching=true;try{await sync();document.body.classList.remove('disconnected')}catch{document.body.classList.add('disconnected')}finally{fetching=false}},2000);
 }catch(err){console.error(err);if(!$('#authError'))entrance();$('#authError').textContent=err.message;if(err.message.includes('离线'))$('#authError').insertAdjacentHTML('beforeend',' <a href="offline.html">进入单机版</a>')}
 finally{busy=false}
}
const demo=new URLSearchParams(location.search).get('demo');
if(demo){history.replaceState(null,'',location.pathname+location.hash);enter({mode:'demo',login:demo})}
else if(authToken)enter();else{entrance(sessionStorage.getItem('warm.reason'));sessionStorage.removeItem('warm.reason')}

