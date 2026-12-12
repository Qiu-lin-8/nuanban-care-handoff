/* 负责人端。只渲染 #view，导航和退出都在里面。
   事件只绑在 #view 上一次；重绘会换掉子节点，不会重复绑定。 */
const PAGES = ['today', 'org', 'people', 'plan', 'calls', 'log'];

let db = emptyDb();
let api = null;
let page = 'today';
let peopleTab = 'elder';
let elderScope = 'active';
let staffScope = 'active';
let taskScope = 'today';
let callScope = 'open';
let query = '';
let pending = false;

export function manage(nextDb, nextApi) {
  db = normalize(nextDb);
  api = nextApi;
  const named = String(db.org || '').trim();
  if (!named) page = 'boot';
  else if (page === 'boot' || !PAGES.includes(page)) page = 'today';
  paint(false);
}

function normalize(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    org: src.org || '',
    staff: list(src.staff),
    beds: list(src.beds),
    people: list(src.people),
    tasks: list(src.tasks),
    plans: list(src.plans),
    calls: list(src.calls),
    audit: list(src.audit),
    records: list(src.records),
  };
}

function emptyDb() {
  return normalize({});
}

function paint(toTop) {
  const view = document.querySelector('#view');
  if (!view) return;
  view.innerHTML = shell();
  listen(view);
  if (toTop) window.scrollTo(0, 0);
}

function listen(view) {
  if (view.dataset.manageBound === '1') return;
  view.dataset.manageBound = '1';
  view.addEventListener('click', onClick);
  view.addEventListener('submit', onSubmit);
  view.addEventListener('change', onChange);
  view.addEventListener('input', onInput);
}

function shell() {
  return `<div class="manage">${topbar()}<div class="page">${page === 'boot' ? bootPage() : body()}</div>${page === 'boot' ? '' : nav()}<dialog class="manage-sheet" aria-labelledby="manage-title"></dialog></div>`;
}

function topbar() {
  const title = String(db.org || '').trim() || '暖伴';
  return `<div class="bar"><strong class="logo">${esc(title)}</strong><button type="button" data-act="logout">退出</button></div>`;
}

function body() {
  if (page === 'org') return orgPage();
  if (page === 'people') return peoplePage();
  if (page === 'plan') return planPage();
  if (page === 'calls') return callPage();
  if (page === 'log') return logPage();
  return todayPage();
}

function bootPage() {
  return `<div class="welcome"><small>负责人</small><h1>先写下机构名称</h1><p>命名之后才能添加床位、员工和老人。</p></div>
    <form class="panel field" data-cmd="org" autocomplete="off">
      <label>机构名称<input name="name" required maxlength="40" autocomplete="organization" placeholder="例如 暖伴护理院"></label>
      <p class="form-error" role="alert"></p>
      <button class="primary block" type="submit">开始使用</button>
    </form>`;
}

function todayPage() {
  const day = todayStr();
  const tasks = db.tasks.filter((t) => dayOf(t.date) === day);
  const done = tasks.filter((t) => t.done === true).length;
  const elders = db.people.filter((p) => p.active === true);
  const staffOn = db.staff.filter((s) => s.active === true);
  const used = db.beds.filter((b) => occupant(b.code)).length;
  const helpToday = db.calls.filter((c) => isTodayMs(c.created)).length;
  const logsToday = db.audit.filter((a) => isTodayMs(a.at)).length;
  const plansOn = db.plans.filter((p) => p.active === true).length;
  const rate = tasks.length ? `完成率 ${Math.round((done * 100) / tasks.length)}%` : '今天还没有任务';
  const g0 = elders.filter((p) => Number(p.group) !== 1).length;
  const g1 = elders.filter((p) => Number(p.group) === 1).length;
  const groupLine = (group) => {
    const rows = tasks.filter((t) => Number(person(t.bed)?.group) === group);
    const ok = rows.filter((t) => t.done === true).length;
    return `${ok} / ${rows.length}`;
  };
  return `<button type="button" class="recap" data-act="goto" data-page="plan" data-scope="today"><strong>今日任务</strong><b>${esc(done)} / ${esc(tasks.length)}</b><small>${esc(dateLabel())} · ${esc(rate)}</small></button>
    <div class="metrics">
      ${metric('people', '在院老人', elders.length, 'data-tab="elder"')}
      ${metric('people', '在岗员工', staffOn.length, 'data-tab="staff"')}
      ${metric('org', '床位占用', `${used}/${db.beds.length}`)}
      ${metric('plan', '今日未完成', tasks.length - done, 'data-scope="today"')}
      ${metric('plan', '执行中计划', plansOn)}
      ${metric('calls', '今日求助', helpToday, 'data-scope="all"')}
      ${metric('calls', '待跟进', openCalls().length, 'data-scope="open"')}
      ${metric('log', '今日操作', logsToday)}
    </div>
    <section><div class="heading"><h2>分组</h2></div><div class="panel">
      <div class="kv"><span>一组在院</span><b>${esc(g0)}</b></div>
      <div class="kv"><span>二组在院</span><b>${esc(g1)}</b></div>
      <div class="kv"><span>一组今日任务</span><b>${esc(groupLine(0))}</b></div>
      <div class="kv"><span>二组今日任务</span><b>${esc(groupLine(1))}</b></div>
      ${db.records.length ? `<div class="kv"><span>累计照护记录</span><b>${esc(db.records.length)}</b></div>` : ''}
    </div></section>
    <div class="split">
      <section><div class="heading"><h2>待跟进求助</h2><button type="button" class="muted" data-act="goto" data-page="calls" data-scope="open">全部</button></div>${rows(openCalls().slice(0, 5).map(callRow).join(''), '没有待跟进的求助')}</section>
      <section><div class="heading"><h2>最新操作</h2><button type="button" class="muted" data-act="page" data-page="log">全部</button></div>${rows(audits().slice(0, 5).map(auditRow).join(''), '还没有操作日志')}</section>
    </div>`;
}

function metric(target, label, value, extra) {
  return `<button type="button" class="metric" data-act="goto" data-page="${target}"${extra ? ` ${extra}` : ''}><span>${esc(label)}</span><strong>${esc(value)}</strong></button>`;
}

function orgPage() {
  const elders = db.people.filter((p) => p.active === true).length;
  const staffOn = db.staff.filter((s) => s.active === true).length;
  return `<div class="heading"><h2>机构与床位</h2></div>
    <p class="muted">在院 ${esc(elders)} 人 · 床位 ${esc(db.beds.length)} 张 · 在岗 ${esc(staffOn)} 人</p>
    <form class="panel field" data-cmd="org" autocomplete="off">
      <label>机构名称<input name="name" required maxlength="40" autocomplete="organization" value="${esc(db.org || '')}"></label>
      <p class="form-error" role="alert"></p>
      <button class="primary block" type="submit">保存名称</button>
    </form>
    <form class="panel field" data-cmd="bed" autocomplete="off">
      <div class="pair">
        <label>房间<input name="room" required maxlength="20" placeholder="如 3"></label>
        <label>床号<input name="code" required maxlength="20" placeholder="全院唯一"></label>
      </div>
      <p class="form-error" role="alert"></p>
      <button class="primary block" type="submit">添加床位</button>
    </form>
    ${bedList()}`;
}

function bedList() {
  const beds = db.beds.slice().sort((a, b) => cmp(a.room, b.room) || cmp(a.code, b.code));
  if (!beds.length) return '<p class="empty">还没有床位。添加后才能接收老人。</p>';
  return `<div class="list">${beds
    .map((b) => {
      const who = occupant(b.code);
      return `<div class="row"><span class="grow"><b>${esc(b.room || '未填')} 房 · ${esc(b.code)} 床</b><small>${who ? esc(who.name) : '空床'}</small></span><time class="${who ? '' : 'late'}">${who ? '在用' : '空'}</time></div>`;
    })
    .join('')}</div>`;
}

function peoplePage() {
  const staffMode = peopleTab === 'staff';
  return `<div class="heading"><h2>人员</h2><button type="button" data-act="${staffMode ? 'add-staff' : 'add-elder'}">新增</button></div>
    <div class="tabs" role="tablist">
      <button type="button" role="tab" data-act="tab" data-tab="elder" class="${staffMode ? '' : 'selected'}" aria-selected="${!staffMode}">老人</button>
      <button type="button" role="tab" data-act="tab" data-tab="staff" class="${staffMode ? 'selected' : ''}" aria-selected="${staffMode}">员工</button>
    </div>
    <div class="chips">
      ${staffMode ? chip('staffscope', 'active', staffScope, '在岗') + chip('staffscope', 'all', staffScope, '全部') : chip('scope', 'active', elderScope, '在院') + chip('scope', 'all', elderScope, '全部')}
    </div>
    <div class="search"><input id="manage-q" value="${esc(query)}" placeholder="${staffMode ? '姓名或账号' : '姓名、床号或联系人'}" aria-label="搜索人员" autocomplete="off"></div>
    <div id="manage-list" class="cards">${staffMode ? staffCards() : elderCards()}</div>`;
}

function chip(act, scope, current, label) {
  return `<button type="button" data-act="${act}" data-scope="${scope}" class="${current === scope ? 'active' : ''}">${label}</button>`;
}

function elderCards() {
  const q = query.trim().toLowerCase();
  const rows = db.people
    .filter((p) => elderScope === 'all' || p.active === true)
    .filter((p) => !q || [p.name, p.code, p.room, p.contact, p.level, p.like].some((v) => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => cmp(a.code, b.code));
  if (!rows.length) return `<p class="empty">${q ? '没有匹配的老人' : '还没有老人'}</p>`;
  return rows.map(elderCard).join('');
}

function elderCard(p) {
  const room = p.room || roomOf(p.code) || '—';
  const live = p.active === true;
  const shared = p.shared === true;
  const tag = live ? (shared ? '家属可见' : '在院') : '已离院';
  const actions = live
    ? `<button type="button" data-act="bind" data-id="${esc(p.id)}">设置账号</button><button type="button" data-act="share" data-id="${esc(p.id)}">${shared ? '关闭家属授权' : '打开家属授权'}</button><button type="button" class="danger" data-act="ask-exit" data-id="${esc(p.id)}">离院</button>`
    : '';
  return `<article class="panel"><div class="spread">${portrait(p.photo)}<span class="grow"><b>${esc(p.name)}</b><small>${esc(p.age)} 岁 · ${esc(groupName(p.group))} · ${esc(p.level || '未分级')}</small><small>${esc(room)} 房 · ${esc(p.code)} 床${p.contact ? ` · ${esc(p.contact)}` : ''}</small></span><time class="${live ? '' : 'late'}">${tag}</time></div><div class="manage-actions"><button type="button" data-act="edit-elder" data-id="${esc(p.id)}">编辑</button>${actions}</div></article>`;
}

function staffCards() {
  const q = query.trim().toLowerCase();
  const rows = db.staff
    .filter((s) => staffScope === 'all' || s.active === true)
    .filter((s) => !q || [s.name, s.login, s.shift].some((v) => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => Number(b.active === true) - Number(a.active === true) || cmp(a.name, b.name));
  if (!rows.length) return `<p class="empty">${q ? '没有匹配的员工' : '还没有员工'}</p>`;
  return rows.map(staffCard).join('');
}

function staffCard(s) {
  const on = s.active === true;
  const initial = String(s.name || '人').trim().slice(0, 1) || '人';
  return `<article class="panel"><div class="spread"><span class="face director">${esc(initial)}</span><span class="grow"><b>${esc(s.name)}</b><small>${esc(s.login)} · ${esc(s.shift || '未排班')} · ${esc(groupName(s.group))}</small></span><time class="${on ? '' : 'late'}">${on ? '在岗' : '停用'}</time></div><div class="manage-actions"><button type="button" data-act="edit-staff" data-id="${esc(s.id)}">编辑</button><button type="button" data-act="staff-active" data-id="${esc(s.id)}">${on ? '停用' : '启用'}</button></div></article>`;
}

function planPage() {
  const plans = db.plans.slice().sort((a, b) => Number(b.active === true) - Number(a.active === true) || cmp(a.time, b.time) || cmp(a.title, b.title));
  return `<div class="heading"><h2>每日计划</h2><button type="button" data-act="add-plan">新增</button></div>
    ${rows(plans.map(planRow).join(''), '还没有每日计划')}
    <div class="heading"><h2>任务转派</h2></div>
    <div class="chips">${chip('taskscope', 'today', taskScope, '今日')}${chip('taskscope', 'open', taskScope, '未完成')}${chip('taskscope', 'all', taskScope, '全部')}</div>
    ${rows(visibleTasks().map(taskRow).join(''), '这个范围里没有任务')}`;
}

function planRow(item) {
  const elder = person(item.bed);
  const owner = staffBy(item.owner);
  const on = item.active === true;
  return `<div class="row"><span class="grow"><b>${esc(item.title || '未命名计划')}</b><small>${esc(item.time || '未设时间')} · ${esc(elder?.name || '未知老人')}${elder ? ` · ${esc(elder.code)} 床` : ''} · ${esc(owner?.name || '未指派')}</small></span><button type="button" class="${on ? 'soft' : 'primary'}" data-act="togglePlan" data-id="${esc(item.id)}">${on ? '停用' : '启用'}</button></div>`;
}

function visibleTasks() {
  const rows = db.tasks.slice();
  const picked =
    taskScope === 'all' ? rows : taskScope === 'open' ? rows.filter((t) => t.done !== true) : rows.filter((t) => dayOf(t.date) === todayStr());
  return picked.sort((a, b) => Number(a.done === true) - Number(b.done === true) || cmp(dayOf(a.date), dayOf(b.date)) || cmp(a.time, b.time));
}

function taskRow(t) {
  const elder = person(t.bed);
  const owner = staffBy(t.owner);
  const who = elder ? `${esc(elder.name)} · ${esc(elder.code)} 床` : '未关联老人';
  const meta = `${who} · ${esc(dayOf(t.date) || '未定期')} ${esc(t.time || '')} · ${esc(owner?.name || '未指派')}`;
  const side = t.done === true ? '<time>完成</time>' : `<select class="reassign" data-act="reassign" data-id="${esc(t.id)}" aria-label="转派${esc(t.title || '任务')}">${staffOptions(t.owner)}</select>`;
  return `<div class="row"><span class="grow"><b>${esc(t.title || '未命名任务')}</b><small>${meta}</small></span>${side}</div>`;
}

function callPage() {
  const all = callsSorted();
  const open = all.filter((c) => isOpen(c.status));
  const rowsShown = callScope === 'open' ? open : all;
  return `<div class="heading"><h2>求助</h2></div><div class="chips">${chip('callscope', 'open', callScope, `待跟进 ${open.length}`)}${chip('callscope', 'all', callScope, `全部 ${all.length}`)}</div>${rows(rowsShown.map(callRow).join(''), callScope === 'open' ? '没有待跟进的求助' : '还没有求助')}`;
}

function logPage() {
  const rowsAll = audits();
  const shown = rowsAll.slice(0, 200);
  const more = rowsAll.length > shown.length ? `<p class="footer">还有 ${esc(rowsAll.length - shown.length)} 条更早的记录</p>` : '';
  return `<div class="heading"><h2>操作日志</h2></div>${rows(shown.map(auditRow).join(''), '还没有操作日志')}${more}`;
}

function callRow(c) {
  const who = person(c.bed);
  const handler = c.handler ? staffBy(c.handler)?.name || c.handler : '未指派';
  const open = isOpen(c.status);
  const place = who ? `${esc(who.room || roomOf(who.code) || '—')} 房 ${esc(who.code)} 床 · ` : '';
  return `<div class="row"><span class="grow"><b>${esc(who?.name || '未知老人')} · ${esc(c.kind || '求助')}</b><small>${place}${esc(handler)} · ${esc(stamp(c.created))}</small>${c.result ? `<small>${esc(c.result)}</small>` : ''}</span><time class="${open ? 'late' : ''}">${esc(c.status || '待处理')}</time></div>`;
}

function auditRow(row) {
  const actor = staffBy(row.actor)?.name || row.actor || '系统';
  return `<div class="row"><span class="grow"><b>${esc(row.text || '')}</b><small>${esc(actor)} · ${esc(stamp(row.at))}</small></span></div>`;
}

function rows(html, emptyText) {
  if (!html) return `<p class="empty">${emptyText}</p>`;
  return `<div class="list">${html}</div>`;
}

function nav() {
  const items = [
    ['today', '今日', 'M5 20v-6m7 6V4m7 16V9', 0],
    ['org', '机构', 'M3 10 12 3l9 7v10h-6v-7H9v7H3Z', 0],
    ['people', '人员', 'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7M18 14q4 1 4 6', 0],
    ['plan', '安排', 'M8 5H4v16h16V5h-4M8 3h8v4H8Zm0 11 3 3 5-6', undoneToday()],
    ['calls', '求助', 'M18 9a6 6 0 0 0-12 0q0 5-3 8h18q-3-3-3-8M10 20q2 2 4 0M12 2v1', openCalls().length],
    ['log', '日志', 'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h3', 0],
  ];
  return `<nav class="manage-nav" aria-label="负责人导航">${items
    .map(([id, label, path, count]) => {
      const on = page === id;
      const badge = count > 0 ? `<i class="count">${count > 99 ? '99+' : count}</i>` : '';
      return `<button type="button" data-act="page" data-page="${id}" class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}><span>${icon(path)}${badge}</span>${label}</button>`;
    })
    .join('')}</nav>`;
}

function icon(path) {
  return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}

function openSheet(title, body, cmd) {
  const dlg = document.querySelector('#view dialog');
  if (!dlg) return;
  dlg.innerHTML = `<form autocomplete="off"${cmd ? ` data-cmd="${esc(cmd)}"` : ''}><div class="sheetHead"><h2 id="manage-title">${esc(title)}</h2><button type="button" class="circle" data-act="close" aria-label="关闭">×</button></div><div class="content">${body}<p class="form-error" role="alert"></p></div></form>`;
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('input:not([type="hidden"]),select,textarea')?.focus();
}

function staffForm(s) {
  const editing = s.id != null && s.id !== '';
  return `<input type="hidden" name="id" value="${esc(s.id || '')}"><label>姓名<input name="name" required maxlength="40" value="${esc(s.name || '')}"></label><label>登录账号<input name="login" required maxlength="40" autocomplete="off" value="${esc(s.login || '')}"></label><label>密码<input name="password" type="password" maxlength="64" autocomplete="new-password" placeholder="${editing ? '不修改请留空' : '初始密码'}" ${editing ? '' : 'required'}></label><div class="pair"><label>班次<select name="shift"><option value="日班" ${s.shift === '晚班' ? '' : 'selected'}>日班</option><option value="晚班" ${s.shift === '晚班' ? 'selected' : ''}>晚班</option></select></label><label>分组<select name="group">${groupOptions(s.group)}</select></label></div><label class="confirm"><input type="checkbox" name="active" ${s.active === true ? 'checked' : ''}>在岗，可被指派</label><button class="primary block" type="submit">保存</button>`;
}

function elderForm(p) {
  return `<input type="hidden" name="id" value="${esc(p.id || '')}"><label>姓名<input name="name" required maxlength="40" value="${esc(p.name || '')}"></label><div class="pair"><label>年龄<input name="age" type="number" inputmode="numeric" min="0" max="130" step="1" required value="${esc(p.age ?? '')}"></label><label>分组<select name="group">${groupOptions(p.group)}</select></label></div><label>床位<select name="code" required>${p.code ? bedChoices(p.code) : `<option value="" disabled selected>选择空床</option>${bedChoices('')}`}</select></label><label>护理等级<input name="level" required maxlength="20" list="manage-levels" value="${esc(p.level || '')}" placeholder="自理、介助、介护或重点"></label><datalist id="manage-levels"><option value="自理"><option value="介助"><option value="介护"><option value="重点"></datalist><label>偏好<input name="like" maxlength="80" value="${esc(p.like || '')}"></label><label>照护习惯<textarea name="habit" maxlength="200">${esc(p.habit || '')}</textarea></label><label>联系人<input name="contact" maxlength="80" value="${esc(p.contact || '')}" placeholder="姓名与电话"></label><button class="primary block" type="submit">保存</button>`;
}

function bindForm(p) {
  return `<p>为 ${esc(p.name)} · ${esc(p.code)} 床设置登录。再次保存会换掉原来的账号。</p><input type="hidden" name="bed" value="${esc(p.id)}"><label>角色<select name="role" required><option value="family">家属</option><option value="elder">老人本人</option></select></label><label>登录账号<input name="login" required maxlength="40" autocomplete="off"></label><label>密码<input name="password" type="password" required maxlength="64" autocomplete="new-password"></label><button class="primary block" type="submit">保存账号</button>`;
}

function planForm() {
  const elders = db.people.filter((p) => p.active === true).sort((a, b) => cmp(a.code, b.code));
  const staff = db.staff.filter((s) => s.active === true).sort((a, b) => cmp(a.name, b.name));
  return `<label>老人<select name="bed" required><option value="" disabled selected>选择老人</option>${elders.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.code)} 床</option>`).join('')}</select></label><label>计划内容<input name="title" required maxlength="80" placeholder="如 晨间血压"></label><label>时间<input name="time" type="time" required></label><label>执行员工<select name="owner" required><option value="" disabled selected>选择员工</option>${staff.map((s) => `<option value="${esc(s.id)}">${esc(s.name)} · ${esc(s.shift || '')}</option>`).join('')}</select></label><button class="primary block" type="submit">添加计划</button>`;
}

function groupOptions(current) {
  const g = Number(current) === 1 ? '1' : '0';
  return `<option value="0" ${g === '0' ? 'selected' : ''}>一组</option><option value="1" ${g === '1' ? 'selected' : ''}>二组</option>`;
}

function bedChoices(current) {
  const rows = freeBeds(current);
  if (current && !rows.some((b) => same(b.code, current))) rows.unshift({ code: current, room: roomOf(current) });
  return rows
    .map((b) => `<option value="${esc(b.code)}" ${same(b.code, current) ? 'selected' : ''}>${esc(b.room || '未填')} 房 · ${esc(b.code)} 床</option>`)
    .join('');
}

function staffOptions(current) {
  const seen = new Set();
  const opts = db.staff
    .filter((s) => s.active === true || same(s.id, current))
    .sort((a, b) => cmp(a.name, b.name))
    .filter((s) => {
      const id = String(s.id);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .map((s) => `<option value="${esc(s.id)}" ${same(s.id, current) ? 'selected' : ''}>${esc(s.name)}${s.active === true ? '' : '（已停用）'}</option>`);
  if (current && !seen.has(String(current))) opts.unshift(`<option value="${esc(current)}" selected>未知员工</option>`);
  if (!opts.length) opts.push('<option value="">暂无员工</option>');
  return opts.join('');
}

async function onClick(ev) {
  if (ev.target instanceof HTMLDialogElement) {
    ev.target.close();
    return;
  }
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const act = el.dataset.act;
  if (act === 'close') {
    el.closest('dialog')?.close();
    return;
  }
  if (act === 'page') return jump(el.dataset.page);
  if (act === 'goto') return jump(el.dataset.page, el.dataset);
  if (act === 'tab') {
    const tab = el.dataset.tab === 'staff' ? 'staff' : 'elder';
    if (tab === peopleTab) return;
    peopleTab = tab;
    query = '';
    paint(false);
    return;
  }
  if (act === 'scope') {
    elderScope = el.dataset.scope === 'all' ? 'all' : 'active';
    paint(false);
    return;
  }
  if (act === 'staffscope') {
    staffScope = el.dataset.scope === 'all' ? 'all' : 'active';
    paint(false);
    return;
  }
  if (act === 'taskscope') {
    taskScope = ['today', 'open', 'all'].includes(el.dataset.scope) ? el.dataset.scope : 'today';
    paint(false);
    return;
  }
  if (act === 'callscope') {
    callScope = el.dataset.scope === 'all' ? 'all' : 'open';
    paint(false);
    return;
  }
  if (act === 'logout') {
    try {
      await api.logout();
    } catch (err) {
      fail(err);
    }
    return;
  }
  if (act === 'add-staff') {
    openSheet('新增员工', staffForm({ active: true }), 'staff');
    return;
  }
  if (act === 'edit-staff') {
    const s = staffBy(el.dataset.id);
    if (!s) return toast('没有找到这位员工');
    openSheet('编辑员工', staffForm(s), 'staff');
    return;
  }
  if (act === 'add-elder') {
    if (!db.beds.length) return toast('请先在机构页添加床位');
    if (!freeBeds('').length) return toast('没有空床，请先加床或办理离院');
    openSheet('新增老人', elderForm({}), 'resident');
    return;
  }
  if (act === 'edit-elder') {
    const p = person(el.dataset.id);
    if (!p) return toast('没有找到这位老人');
    if (!freeBeds(p.code).length) return toast('没有可选床位');
    openSheet('编辑老人', elderForm(p), 'resident');
    return;
  }
  if (act === 'bind') {
    const p = person(el.dataset.id);
    if (!p || p.active !== true) return toast('只有在院老人可以设置账号');
    openSheet('设置登录账号', bindForm(p), 'bind');
    return;
  }
  if (act === 'ask-exit') {
    const p = person(el.dataset.id);
    if (!p) return toast('没有找到这位老人');
    openSheet(
      '确认离院',
      `<p>${esc(p.name)}（${esc(p.code)} 床）离院后不再占用床位。</p><div class="pair"><button type="button" class="soft block" data-act="close">取消</button><button type="button" class="danger block" data-act="exit" data-id="${esc(p.id)}">确认离院</button></div>`,
    );
    return;
  }
  if (act === 'add-plan') {
    if (!db.people.some((p) => p.active === true)) return toast('请先添加入院老人');
    if (!db.staff.some((s) => s.active === true)) return toast('请先添加在岗员工');
    openSheet('新增每日计划', planForm(), 'plan');
    return;
  }
  if (act === 'share') return run(() => toggleShare(el.dataset.id));
  if (act === 'exit') return run(() => leave(el.dataset.id), el.closest('form'), el);
  if (act === 'togglePlan') return run(() => togglePlan(el.dataset.id), null, el);
  if (act === 'staff-active') return run(() => toggleStaff(el.dataset.id), null, el);
}

function jump(next, extra) {
  if (next !== 'boot' && !PAGES.includes(next)) return;
  if (!String(db.org || '').trim()) return;
  page = next;
  query = '';
  if (extra?.tab === 'staff' || extra?.tab === 'elder') peopleTab = extra.tab;
  if (next === 'calls' && extra?.scope) callScope = extra.scope === 'all' ? 'all' : 'open';
  if (next === 'plan' && extra?.scope && ['today', 'open', 'all'].includes(extra.scope)) taskScope = extra.scope;
  paint(true);
}

async function onSubmit(ev) {
  const form = ev.target;
  if (!(form instanceof HTMLFormElement) || !form.closest('#view')) return;
  ev.preventDefault();
  const cmd = form.dataset.cmd;
  if (!cmd) return;
  await run(() => sendForm(form, cmd), form);
}

async function onChange(ev) {
  const el = ev.target;
  if (el.dataset?.act !== 'reassign') return;
  const id = el.dataset.id;
  const owner = el.value;
  const prev = db.tasks.find((t) => same(t.id, id))?.owner ?? '';
  if (!owner || same(owner, prev)) return;
  if (pending) {
    el.value = String(prev);
    return;
  }
  const ok = await run(() => reassign(id, owner), null, el);
  if (!ok && el.isConnected) el.value = String(prev);
}

function onInput(ev) {
  if (ev.target.id !== 'manage-q') return;
  query = ev.target.value;
  const box = document.querySelector('#view #manage-list');
  if (!box) return;
  box.innerHTML = peopleTab === 'staff' ? staffCards() : elderCards();
}

async function run(task, form, button) {
  if (pending) return false;
  pending = true;
  const target = button || form?.querySelector('[type="submit"]');
  if (target) target.disabled = true;
  form?.querySelector('.form-error')?.replaceChildren();
  try {
    await task();
    return true;
  } catch (err) {
    fail(err, form);
    return false;
  } finally {
    pending = false;
    if (target?.isConnected) target.disabled = false;
  }
}

async function sendForm(form, cmd) {
  if (cmd === 'org') return saveOrg(form);
  if (cmd === 'bed') return saveBed(form);
  if (cmd === 'staff') return saveStaff(form);
  if (cmd === 'resident') return saveResident(form);
  if (cmd === 'bind') return saveBind(form);
  if (cmd === 'plan') return savePlan(form);
  throw new Error('不认识的操作');
}

async function saveOrg(form) {
  const name = field(form, 'name');
  if (!name) throw new Error('请填写机构名称');
  await api.send('org', { name });
  toast('机构名称已保存');
}

async function saveBed(form) {
  const room = field(form, 'room');
  const code = field(form, 'code');
  if (!room || !code) throw new Error('请填写房间和床号');
  if (db.beds.some((b) => same(b.code, code))) throw new Error('床号已存在');
  await api.send('bed', { room, code });
  toast('床位已添加');
  if (form.isConnected) form.reset();
}

async function saveStaff(form) {
  const id = field(form, 'id');
  const name = field(form, 'name');
  const login = field(form, 'login');
  const password = field(form, 'password', false);
  const shift = field(form, 'shift');
  const group = Number(field(form, 'group'));
  const active = form.elements.namedItem('active')?.checked === true;
  if (!name || !login) throw new Error('请填写姓名和登录账号');
  if (shift !== '日班' && shift !== '晚班') throw new Error('请选择班次');
  if (group !== 0 && group !== 1) throw new Error('请选择分组');
  if (!id && !password) throw new Error('请填写密码');
  const payload = { name, login, shift, group, active };
  if (id) payload.id = id;
  if (password) payload.password = password;
  await api.send('staff', payload);
  toast(id ? '员工已保存' : '员工已添加');
}

async function saveResident(form) {
  const id = field(form, 'id');
  const name = field(form, 'name');
  const ageRaw = field(form, 'age');
  const code = field(form, 'code');
  const group = Number(field(form, 'group'));
  const level = field(form, 'level');
  const like = field(form, 'like');
  const habit = field(form, 'habit');
  const contact = field(form, 'contact');
  if (!name) throw new Error('请填写姓名');
  if (!/^\d+$/.test(ageRaw) || Number(ageRaw) > 130) throw new Error('请填写 0 到 130 的年龄');
  if (!code) throw new Error('请选择床位');
  if (group !== 0 && group !== 1) throw new Error('请选择分组');
  if (!level) throw new Error('请填写护理等级');
  if (db.people.some((p) => p.active === true && same(p.code, code) && !same(p.id, id))) throw new Error('该床已有在院老人');
  const payload = { name, age: Number(ageRaw), code, group, level, like, habit, contact };
  if (id) payload.id = id;
  await api.send('resident', payload);
  toast(id ? '老人档案已保存' : '老人已入院');
}

async function saveBind(form) {
  const bed = field(form, 'bed');
  const role = field(form, 'role');
  const login = field(form, 'login');
  const password = field(form, 'password', false);
  if (!person(bed)) throw new Error('没有找到这位老人');
  if (role !== 'family' && role !== 'elder') throw new Error('请选择角色');
  if (!login || !password) throw new Error('请填写账号和密码');
  await api.send('bind', { bed, role, login, password });
  toast(role === 'family' ? '家属账号已保存' : '老人账号已保存');
}

async function savePlan(form) {
  const bed = field(form, 'bed');
  const title = field(form, 'title');
  const time = field(form, 'time');
  const owner = field(form, 'owner');
  if (!person(bed) || person(bed).active !== true) throw new Error('请选择在院老人');
  if (!title) throw new Error('请填写计划内容');
  const clock = time.match(/^(\d{2}:\d{2})(?::\d{2})?$/);
  if (!clock) throw new Error('请填写时间');
  if (!staffBy(owner) || staffBy(owner).active !== true) throw new Error('请选择在岗员工');
  await api.send('plan', { bed, title, time: clock[1], owner });
  toast('每日计划已添加');
}

async function toggleShare(id) {
  const p = person(id);
  if (!p || p.active !== true) throw new Error('只有在院老人可以改家属授权');
  const shared = p.shared !== true;
  await api.send('share', { bed: p.id, shared });
  toast(shared ? '已打开家属授权' : '已关闭家属授权');
}

async function leave(id) {
  const p = person(id);
  if (!p) throw new Error('没有找到这位老人');
  await api.send('exit', { id: p.id });
  toast('已办理离院');
}

async function togglePlan(id) {
  const item = db.plans.find((p) => same(p.id, id));
  if (!item) throw new Error('没有找到这条计划');
  await api.send('togglePlan', { id: item.id });
  toast(item.active === true ? '已停用计划' : '已启用计划');
}

async function toggleStaff(id) {
  const s = staffBy(id);
  if (!s) throw new Error('没有找到这位员工');
  const payload = {
    id: s.id,
    name: s.name,
    login: s.login,
    shift: s.shift === '晚班' ? '晚班' : '日班',
    group: Number(s.group) === 1 ? 1 : 0,
    active: s.active !== true,
  };
  await api.send('staff', payload);
  toast(payload.active ? '已启用员工' : '已停用员工');
}

async function reassign(id, owner) {
  const task = db.tasks.find((t) => same(t.id, id));
  if (!task) throw new Error('没有找到这条任务');
  if (task.done === true) throw new Error('已完成的任务不用转派');
  if (!staffBy(owner)) throw new Error('请选择员工');
  await api.send('reassign', { id: task.id, owner });
  toast('任务已转派');
}

function fail(err, form) {
  const msg = err && err.message ? String(err.message) : '操作失败';
  const box = form?.querySelector('.form-error') || document.querySelector('#view dialog[open] .form-error');
  if (box) box.textContent = msg;
  toast(msg);
}

function toast(msg) {
  try {
    api.notify(msg);
  } catch {
    /* 提示失败不影响已经提交的操作 */
  }
}

function field(form, name, trim = true) {
  const el = form.elements.namedItem(name);
  if (!el || typeof el.value !== 'string') return '';
  return trim ? el.value.trim() : el.value;
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

function esc(value) {
  const raw = value == null ? '' : String(value);
  return api.e(raw);
}

function portrait(photo) {
  try {
    return api.face(photo) || '';
  } catch {
    return '';
  }
}

function same(a, b) {
  return String(a ?? '') === String(b ?? '');
}

function cmp(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''), 'zh', { numeric: true });
}

function person(id) {
  return db.people.find((p) => same(p.id, id));
}

function staffBy(id) {
  if (id == null || id === '') return undefined;
  return db.staff.find((s) => same(s.id, id));
}

function roomOf(code) {
  return db.beds.find((b) => same(b.code, code))?.room || '';
}

function occupant(code) {
  return db.people.find((p) => p.active === true && same(p.code, code));
}

function freeBeds(current) {
  const used = new Set(db.people.filter((p) => p.active === true && !same(p.code, current)).map((p) => String(p.code)));
  return db.beds.filter((b) => !used.has(String(b.code)));
}

function groupName(g) {
  return Number(g) === 1 ? '二组' : '一组';
}

function openCalls() {
  return callsSorted().filter((c) => isOpen(c.status));
}

function callsSorted() {
  return db.calls.slice().sort((a, b) => (Number(b.created) || 0) - (Number(a.created) || 0));
}

function audits() {
  return db.audit.slice().sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0));
}

function undoneToday() {
  const day = todayStr();
  return db.tasks.filter((t) => t.done !== true && dayOf(t.date) === day).length;
}

function isOpen(status) {
  const text = String(status || '').trim();
  if (!text) return true;
  if (/已处理|已完成|已关闭|已解决/.test(text)) return false;
  return !/^(done|closed|resolved|finished)$/i.test(text);
}

function todayStr(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function dateLabel(now = new Date()) {
  return `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 周${'日一二三四五六'[now.getDay()]}`;
}

function dayOf(value) {
  if (value == null || value === '') return '';
  if (typeof value === 'number') return todayStr(new Date(value));
  const text = String(value).trim();
  const hit = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (!hit) return text.slice(0, 10);
  return `${hit[1]}-${hit[2].padStart(2, '0')}-${hit[3].padStart(2, '0')}`;
}

function isTodayMs(ms) {
  const n = Number(ms);
  return Number.isFinite(n) && todayStr(new Date(n)) === todayStr();
}

function stamp(ms) {
  const t = new Date(Number(ms));
  if (Number.isNaN(t.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`;
}
