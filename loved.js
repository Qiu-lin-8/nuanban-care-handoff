import { day, pad, describe, kinds, sortRecords } from './care-model.js';

const paths = {
  water: 'M12 2Q5 11 5 14a7 7 0 1 0 14 0Q19 11 12 2M9 14q0 3 3 3',
  toilet: 'M4 4h5v9H4zM9 13h12q-1 6-7 6l1 3H7l1-4q-3-1-4-5M11 10h9',
  bed: 'M3 6v15m18-1v-6q0-3-3-3h-6v5M3 16h18M6 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  bell: 'M18 9a6 6 0 0 0-12 0q0 5-3 8h18q-3-3-3-8M10 20q2 2 4 0M12 2v1',
  help: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 7v6m0 3v.2',
  meal: 'M3 3v5a3 3 0 0 0 6 0V3M6 3v18m13 0V3q-6 0-6 10h6',
  sleep: 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
  walk: 'M15 4a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 1 1 15 4M6 13l1-4 5-2 4 5h4M12 7l-2 7 5 3 1 5M10 14l-2 5-4 2',
  result: 'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h3',
};
function icon(kind, n = 22) {
  return `<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[kind] || paths.result}"/></svg>`;
}
const stamp = (n) =>
  new Date(n).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
const actions = { water: '想喝水', toilet: '如厕协助', bed: '协助翻身', bell: '其他帮助', help: '紧急求助' };
const phase = { pending: '已送达，等待接单', accepted: '已接单', arrived: '已到场', closed: '已完成' };

function elder(db, tab, e) {
  const calls = [...db.calls].sort((a, b) => b.created - a.created);
  const active = calls.filter((c) => c.status !== 'closed');
  const card = (c) => `<article class="lv-call lv-${c.status}">
      <strong>${e(c.kind)} · ${e(c.handler)}${phase[c.status]}</strong>
      <small>${stamp(c.created)} · 已呼叫 ${c.count} 次</small>
      ${c.status === 'closed' ? `<p>${e(c.result)}</p>` : ''}
    </article>`;
  if (tab === 'history')
    return `<h2>我的求助记录</h2>${calls.map(card).join('') || '<p class="empty">暂无求助记录</p>'}`;
  return `<div class="lv-alerts" aria-live="polite">${active.map(card).join('')}</div>
    <h2>您需要什么帮助？</h2>
    <div class="lv-requests">${Object.entries(actions)
      .map(([k, t]) => `<button data-call="${k}">${icon(k, 36)}${t}</button>`)
      .join('')}</div>
    <p class="lv-hint">如未收到回应或情况紧急，请直接呼叫身边人员或使用床头呼叫器。</p>`;
}
const feed = (list, e) =>
  list
    .map(
      (r) => `<div class="row">
       <i class="sym ${e(r.kind)}">${icon(r.kind)}</i>
       <span class="grow"><strong>${e(kinds[r.kind])}</strong><small>${e(describe(r))}</small></span>
       <small>${r.date === day() ? '今天' : e(r.date.slice(5))}<br>${e(r.time)}</small>
    </div>`,
    )
    .join('') || '<p class="empty">暂无已分享的生活记录</p>';
function family(db, tab, e) {
  const rows = [...db.records].sort(sortRecords);
  const daily = rows.filter((r) => r.date === day());
  if (tab === 'messages') {
    return `<div class="lv-columns">
      <section><h2>联系护理团队</h2>
      <form class="panel lv-form">
        <label>沟通类型<select name="type"><option value="note">家属留言</option><option value="visit">探访预约</option></select></label>
        <label hidden>期望来访时间<input name="visit" type="datetime-local" min="${day()}T00:00"></label>
        <label>留言内容<textarea name="body" rows="3" maxlength="200" placeholder="例如，周日想和妈妈视频，麻烦帮忙安排。"></textarea></label>
        <small>预约需等待机构回复确认。紧急情况请直接联系机构值班人员。</small>
        <button class="primary block" type="submit">发送留言</button>
      </form></section>
      <section><h2>往来消息</h2><div class="list">${
        [...db.messages]
          .sort((a, b) => b.created - a.created)
          .map(
            (m) => `
       <div class="row"><div class="grow"><small>${stamp(m.created)} · ${m.reply ? '已回复' : '等待回复'}</small>
       <p>${e(m.text)}</p>${m.reply ? `<p class="lv-response"><b>护理团队</b>　${e(m.reply)}</p>` : ''}</div></div>`,
          )
          .join('') || '<p class="empty">还没有留言</p>'
      }</div></section>
    </div>`;
  }
  if (tab === 'records') {
    const dates = [...new Set(rows.map((r) => r.date))];
    return `<div class="lv-filter"><h2>生活动态</h2><select aria-label="筛选记录日期" data-date>${dates.map((d) => `<option>${e(d)}</option>`).join('')}</select></div>
      <div class="list" id="lv-feed">${feed(
        rows.filter((r) => r.date === dates[0]),
        e,
      )}</div>
      <small>这里仅显示护理团队已授权分享的记录。</small>`;
  }
  const groups = {
    meal: (v) => v.length + ' 餐',
    water: (v) => v.reduce((sum, r) => sum + r.n, 0) + ' ml',
    sleep: (v) => v.reduce((sum, r) => sum + r.n, 0) + ' 分钟',
    walk: (v) => v.reduce((sum, r) => sum + r.n, 0) + ' 分钟',
  };
  const latest = daily[0];
  return `<div class="lv-columns"><section>
      <div class="mini"><strong>今日小结</strong>
      <p>${latest ? `护理团队今天分享了 ${daily.length} 条记录。最近一条是 ${e(latest.time)} 的${e(kinds[latest.kind])}记录。` : '今天还没有分享记录，您可以在生活动态中查看此前的分享。'}</p></div>
      <h2>今日生活</h2>
      <div class="metrics">${Object.entries(groups)
        .map(([k, format]) => {
          const group = daily.filter((r) => r.kind === k);
          return `<div class="metric"><span><i class="sym ${k}">${icon(k, 18)}</i>${kinds[k]}</span><strong>${group.length ? format(group) : '未分享'}</strong></div>`;
        })
        .join('')}</div>
      <small>统计仅包含已分享内容。</small></section>
      <section><h2>最近动态</h2><div class="list">${feed(rows.slice(0, 5), e)}</div>
      <button data-tab="messages" class="soft block">留言或预约探访</button></section></div>`;
}

// Keep selection and drafts only for this signed-in session and resident.
let state;
export function loved(db, role, api) {
  const { e, face, send, logout, notify } = api;
  const root = document.querySelector('#view');
  const p = db.people[0];
  const isElder = role === 'elder';
  const tabs = isElder
    ? { home: '我要帮助', history: '求助记录' }
    : { home: '今日概览', records: '生活动态', messages: '沟通' };
  const id = [db.me?.id, role, p?.id].join(':');
  if (state?.id !== id) state = { id, tab: 'home', draft: {}, busy: false };
  const local = state;
  const person = p
    ? `<div class="lv-identity">${face(p.photo)}<div><h1>${e(p.name)}${isElder ? '，您好' : ''}</h1>
      <small>${e(db.org)} · ${e(p.room)} 房 ${e(pad(p.code))} 床</small></div></div>`
    : '<p>请联系负责人确认您的绑定与授权。</p>';
  root.innerHTML = `<div class="lv ${isElder ? 'lv-senior' : ''}">
    <div class="lv-bar"><span><img src="assets/heart.svg" alt="">暖伴 · ${isElder ? '长辈端' : '家属端'}</span>
    <button data-exit>退出</button></div>
    ${person}
    <div class="lv-tabs">${Object.entries(tabs)
      .map(
        ([key, label]) => `<button data-tab="${key}" aria-pressed="${key === local.tab}">${label}</button>`,
      )
      .join('')}</div>
    <p role="alert" class="lv-error"></p>
    ${p ? (isElder ? elder(db, local.tab, e) : family(db, local.tab, e)) : ''}
  </div>`;
  const panel = root.querySelector('.lv');
  const form = panel.querySelector('form');
  const selector = panel.querySelector('[data-date]');
  if (selector) {
    if (local.date && [...selector.options].some((o) => o.value === local.date)) selector.value = local.date;
    selector.onchange = () => {
      local.date = selector.value;
      const filtered = db.records.filter((r) => r.date === local.date);
      panel.querySelector('#lv-feed').innerHTML = feed(filtered.sort(sortRecords), e);
    };
    if (local.date) selector.onchange();
  }
  function status() {
    panel.querySelector('.lv-error').textContent = local.error || '';
    panel.querySelectorAll('[data-call],[type=submit]').forEach((b) => (b.disabled = local.busy));
  }
  status();
  async function submit(action, payload) {
    if (local.busy) return;
    local.busy = true;
    local.error = '';
    status();
    try {
      await send(action, payload);
      if (action === 'message') {
        local.draft = {};
        root.querySelector('.lv-form')?.reset();
        root.querySelector('.lv-form')?.dispatchEvent(new Event('input'));
        notify('已发送，请留意护理团队回复');
      }
    } catch (err) {
      local.error =
        action === 'call'
          ? '未能确认送达，请直接呼叫身边人员或使用床头呼叫器。'
          : err.message || '发送失败，请稍后再试。';
      notify(local.error);
    } finally {
      local.busy = false;
      if (state === local) {
        const current = root.querySelector('.lv');
        if (current) {
          current.querySelector('.lv-error').textContent = local.error || '';
          current.querySelectorAll('[data-call],[type=submit]').forEach((b) => (b.disabled = false));
        }
      }
    }
  }
  panel.onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-exit')) {
      state = null;
      logout();
      return;
    }
    if (b.dataset.tab) {
      local.tab = b.dataset.tab;
      loved(db, role, api);
      window.scrollTo(0, 0);
    }
    if (b.dataset.call) submit('call', { kind: actions[b.dataset.call] });
  };
  if (form) {
    const { type, visit, body } = form.elements;
    for (const [k, v] of Object.entries(local.draft)) form.elements[k].value = v;
    function update() {
      const appointment = type.value === 'visit';
      visit.closest('label').hidden = !appointment;
      visit.required = appointment;
      visit.disabled = !appointment;
      body.required = !appointment;
      form.querySelector('[type=submit]').textContent = appointment ? '提交预约申请' : '发送留言';
      local.draft = Object.fromEntries(new FormData(form));
    }
    update();
    form.oninput = update;
    form.onsubmit = (ev) => {
      ev.preventDefault();
      let text = body.value.trim();
      if (type.value === 'visit') {
        if (!(new Date(visit.value).getTime() > Date.now())) return notify('请选择未来的来访时间');
        text = '【探访预约】' + visit.value.replace('T', ' ') + ' ' + text;
      }
      if (!text) return notify('请填写留言');
      submit('message', { text });
    };
  }
}
