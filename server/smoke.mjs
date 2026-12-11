#!/usr/bin/env node
/**
 * 后端冒烟测试（阶段 F）
 * 覆盖：RBAC 越权、记录幂等、防串层路由、交接双签、哈希链校验、跨实现校验。
 * 用法：node server/smoke.mjs   （需先启动 server/app.py）
 */
import { writeFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8090';
let pass = 0;
let fail = 0;

async function call(method, path, { token = 'tok-nurse', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Token': token },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

function check(name, ok, extra = '') {
  if (ok) { pass++; console.log('  ✔ ' + name); }
  else { fail++; console.log('  ✖ ' + name + (extra ? ' — ' + extra : '')); }
}

const main = async () => {
  console.log('— 重置为演示数据 —');
  const reset = await call('POST', '/api/admin/reset');
  check('重置成功', reset.status === 200);

  console.log('\n— 健康检查与鉴权 —');
  const health = await call('GET', '/api/health');
  check('健康检查 200', health.status === 200 && health.data.ok === true);
  const badToken = await call('GET', '/api/beds', { token: 'tok-fake' });
  check('无效令牌返回 401', badToken.status === 401, 'got ' + badToken.status);

  console.log('\n— RBAC：护工只能看本层 —');
  const beds1F = await call('GET', '/api/beds', { token: 'tok-aide1' });
  check('1F 护工只看到 1F 的 4 张床', beds1F.data.beds.length === 4 && beds1F.data.beds.every(b => b.floor === '1F'));
  const beds2F = await call('GET', '/api/beds', { token: 'tok-aide2' });
  check('2F 护工只看到 2F 的 1 张床', beds2F.data.beds.length === 1 && beds2F.data.beds[0].floor === '2F');
  const bedsNurse = await call('GET', '/api/beds', { token: 'tok-nurse' });
  check('护士长可见全部 5 张床', bedsNurse.data.beds.length === 5);

  console.log('\n— 记录写入：幂等 + 越权拦截 —');
  const rec = await call('POST', '/api/records', {
    token: 'tok-aide1',
    body: {
      batch: 'smoke-b1', bed: '9', date: (await call('GET', '/api/health')).data.today, shift: '日班',
      entries: [{ kind: 'bp', value: { systolic: 130, diastolic: 80 }, period: '早上', source: '护理员观察' }]
    }
  });
  check('本层写记录成功 201', rec.status === 201 && rec.data.created === 1, JSON.stringify(rec.data));
  const recAgain = await call('POST', '/api/records', {
    token: 'tok-aide1',
    body: {
      batch: 'smoke-b1', bed: '9', date: (await call('GET', '/api/health')).data.today, shift: '日班',
      entries: [{ kind: 'bp', value: { systolic: 130, diastolic: 80 } }]
    }
  });
  check('同 batch 重复提交幂等（created=0）', recAgain.data.created === 0 && recAgain.data.idempotent === true);
  const crossBed = await call('POST', '/api/records', {
    token: 'tok-aide1',
    body: { batch: 'smoke-b2', bed: '4', entries: [{ kind: 'temp', value: { celsius: 36.5 } }] }
  });
  check('1F 护工写 2F 床位返回 403', crossBed.status === 403, JSON.stringify(crossBed.data));
  const dean = await call('POST', '/api/records', {
    token: 'tok-head',
    body: { batch: 'smoke-b3', bed: '9', entries: [{ kind: 'temp', value: { celsius: 36.5 } }] }
  });
  check('院长（只读）写入返回 403', dean.status === 403);

  console.log('\n— 防串层：网关与楼层不匹配时拦截 —');
  const routed = await call('POST', '/api/sensors/event', {
    token: 'tok-aide1', body: { gateway: 'GW-1F-01', bed: '9', kind: '存在感知', detail: '静坐 12 分钟' }
  });
  check('同层网关正常路由并给出 topic', routed.data.routed === true && routed.data.topic === 'care/1F/room101/9', JSON.stringify(routed.data));
  const blocked = await call('POST', '/api/sensors/event', {
    token: 'tok-aide1', body: { gateway: 'GW-2F-01', bed: '9', kind: '存在感知' }
  });
  check('跨层网关被拦截', blocked.data.blocked === true && blocked.data.sourceFloor === '2F');

  console.log('\n— 交接单：哈希链 + 双签 —');
  const h1 = await call('POST', '/api/handoff', { token: 'tok-nurse', body: { fromShift: '日班', toShift: '晚班', notes: '1F 首次交接' } });
  check('发布 V1 并生成短码', h1.data.version === 1 && /^NB-[0-9A-F]{8}-V1$/.test(h1.data.hash), JSON.stringify(h1.data && h1.data.hash));
  const h2 = await call('POST', '/api/handoff', { token: 'tok-nurse', body: { fromShift: '晚班', toShift: '日班', notes: '1F 第二次交接' } });
  check('V2 链接 V1 的完整摘要', h2.data.prevHash === h1.data.hashFull);
  const done = await call('POST', '/api/handoff/' + h2.data.version + '/receive', { token: 'tok-nurse' });
  check('签收成功并记录签署人', done.status === 200 && done.data.receiver === '李护士长');
  const deanSign = await call('POST', '/api/handoff/2/receive', { token: 'tok-head' });
  check('院长不能签收（只读）', deanSign.status === 403);

  console.log('\n— 审计链校验 —');
  const verify = await call('GET', '/api/audit/verify');
  check('服务端校验链完整', verify.data.ok === true && verify.data.count === 2, JSON.stringify(verify.data.problems));
  check('跨层拦截已计数', verify.data.crossFloorBlocked === 1);

  console.log('\n— 跨实现校验：服务端导出 → 前端校验器 —');
  const exported = await call('GET', '/api/handoff/export');
  check('导出为交接单数组', Array.isArray(exported.data) && exported.data.length === 2);
  writeFileSync('server/handoffs-export.json', JSON.stringify(exported.data, null, 2), 'utf8');
  console.log('  已写入 server/handoffs-export.json，请执行：node scripts/verify-chain.mjs server/handoffs-export.json');

  console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
};

main().catch(err => { console.error('冒烟测试异常：', err); process.exit(1); });
