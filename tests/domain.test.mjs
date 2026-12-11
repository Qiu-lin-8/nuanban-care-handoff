import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../domain.js';

const batch = (overrides = {}) => ({
  id: 'test-' + Math.random().toString(36).slice(2),
  bed: '7',
  date: d.BUSINESS_DATE,
  entries: [{ kind: 'temp', value: { celsius: 36.6 }, source: '护理员观察', period: '早上' }],
  quote: '7床体温36.6度',
  input: '手动测试',
  source: '护理员观察',
  reviewed: false,
  ...overrides
});

// ---------------------------------------------------------------------------
// 1. 举证链：SHA-256 实现正确性（已知向量）
// ---------------------------------------------------------------------------
test('sha256 与标准向量一致', () => {
  assert.equal(d.sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(d.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(
    d.sha256Hex('The quick brown fox jumps over the lazy dog'),
    'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592'
  );
  // 跨越 64 字节分块边界
  assert.equal(d.sha256Hex('a'.repeat(1000)).length, 64);
});

test('交接单摘要为 64 位十六进制，短码保持 NB-XXXXXXXX-Vn 格式', () => {
  const state = d.createDemo();
  const draft = d.draftHandoff(state);
  d.publishHandoff(state, draft);
  const handoff = state.handoffs[0];
  assert.equal(handoff.hashAlgo, 'sha256');
  assert.equal(handoff.hashFull.length, 64);
  assert.match(handoff.hash, /^NB-[0-9A-F]{8}-V1$/);
  assert.equal(handoff.hash, 'NB-' + handoff.hashFull.slice(0, 8).toUpperCase() + '-V1');
});

test('交接单构成哈希链，且能校验通过', () => {
  const state = d.createDemo();
  d.publishHandoff(state, d.draftHandoff(state));
  d.publishHandoff(state, d.draftHandoff(state));
  const [first, second] = state.handoffs;
  assert.equal(first.prevHash, '');
  assert.equal(second.prevHash, first.hashFull, '第二张应链接第一张的完整摘要');
  assert.deepEqual(d.verifyChain(state.handoffs), []);
});

test('篡改任意交接单正文会被校验发现', () => {
  const state = d.createDemo();
  d.publishHandoff(state, d.draftHandoff(state));
  d.publishHandoff(state, d.draftHandoff(state));
  state.handoffs[0].sourceRevision = 999;
  const problems = d.verifyChain(state.handoffs);
  assert.ok(problems.length >= 1);
  assert.equal(problems[0].version, 1);
  assert.match(problems[0].reason, /正文摘要不匹配/);
  // 链上游被改，下游的 prevHash 也对不上
  assert.ok(problems.some(p => p.version === 2 && /prevHash/.test(p.reason)));
});

test('改动交接单里的记录内容同样会被发现（items 纳入摘要）', () => {
  const state = d.createDemo();
  d.publishHandoff(state, d.draftHandoff(state));
  const before = d.verifyChain(state.handoffs);
  assert.deepEqual(before, []);
  state.handoffs[0].items = { ...state.handoffs[0].items, tampered: true };
  const after = d.verifyChain(state.handoffs);
  assert.ok(after.length >= 1, 'items 被改动必须被发现');
  assert.match(after[0].reason, /正文摘要不匹配/);
});

test('改动交接备注同样会被发现', () => {
  const state = d.createDemo();
  const draft = d.draftHandoff(state);
  draft.notes = '原始备注';
  d.publishHandoff(state, draft);
  assert.deepEqual(d.verifyChain(state.handoffs), []);
  state.handoffs[0].notes = '被替换的备注';
  assert.ok(d.verifyChain(state.handoffs).length >= 1);
});

// ---------------------------------------------------------------------------
// 2. 业务日期：不再硬编码
// ---------------------------------------------------------------------------
test('业务日期由本机日历推导（今天/昨天/前天）', () => {
  const pad = n => String(n).padStart(2, '0');
  const now = new Date();
  const expect = offset => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  };
  assert.equal(d.BUSINESS_DATE, expect(0));
  assert.equal(d.PREV_DATE, expect(1));
  assert.equal(d.PREV2_DATE, expect(2));
  assert.notEqual(d.BUSINESS_DATE, '2026-12-04', '不得回退到硬编码日期');
});

test('种子数据锚定在"今天"，因此完成率可稳定复现', () => {
  const state = d.createDemo();
  const todayRecords = state.records.filter(record => record.date === d.BUSINESS_DATE);
  assert.ok(todayRecords.length > 0);
  assert.equal(state.records.every(record => record.date <= d.BUSINESS_DATE), true);
});

test('monthDay 渲染为中文月日', () => {
  assert.equal(d.monthDay('2026-03-05'), '3 月 5 日');
});

// ---------------------------------------------------------------------------
// 3. 口语结构化引擎（核心 IP）
// ---------------------------------------------------------------------------
test('一句话拆解六维记录', () => {
  const state = d.createDemo();
  const result = d.parseUtterance('7床今天大便两次，小便正常，早上血压136/82，体温36.6度，早饭吃得正常，巡视正常', state);
  assert.equal(result.bed, '7');
  assert.equal(result.entries.length, 6);
  const byKind = Object.fromEntries(result.entries.map(entry => [entry.kind, entry.value]));
  assert.equal(byKind.stool.count, 2);
  assert.equal(byKind.bp.systolic, 136);
  assert.equal(byKind.bp.diastolic, 82);
  assert.equal(byKind.temp.celsius, 36.6);
  assert.equal(byKind.meal.status, '正常');
  assert.equal(byKind.rounds.status, '正常');
});

test('增量录入做 +1 累计而不是覆盖', () => {
  const state = d.createDemo();
  const result = d.parseUtterance('7床下午又大便了一次', state);
  const stool = result.entries.find(entry => entry.kind === 'stool').value;
  assert.equal(stool.delta, 1);
  assert.equal(stool.count, stool.baseCount + 1);
});

test('否定语境不误报高危（未诉/否认）', () => {
  const state = d.createDemo();
  const result = d.parseUtterance('7床未诉头晕', state);
  assert.equal(result.needsReview, false);
  assert.equal(result.entries.some(entry => entry.kind === 'event'), false);
});

test('肯定语境触发人工复核', () => {
  const state = d.createDemo();
  const result = d.parseUtterance('9床刚才说头晕，情况我还没有核实', state);
  assert.equal(result.needsReview, true);
  const event = result.entries.find(entry => entry.kind === 'event');
  assert.equal(event.value.followUp, '待现场核实');
  assert.equal(event.source, '本人自述');
});

test('一句话出现多个床号被拦截', () => {
  const state = d.createDemo();
  const result = d.parseUtterance('7床和9床血压都正常', state);
  assert.equal(result.bed, '');
  assert.ok(result.issues.some(issue => /多个床号/.test(issue)));
});

test('常用称呼只给建议，不静默绑定床位', () => {
  const state = d.createDemo();
  const result = d.parseUtterance('窗边床巡视正常', state);
  assert.equal(result.bed, '');
  assert.equal(result.suggested, '9');
  assert.ok(result.issues.some(issue => /建议床位/.test(issue)));
});

// ---------------------------------------------------------------------------
// 4. 写入与安全门控
// ---------------------------------------------------------------------------
test('不适记录未人工核对时拒绝写入', () => {
  const state = d.createDemo();
  const draft = batch({
    bed: '9',
    entries: [{ kind: 'event', value: { note: '头晕', followUp: '待现场核实' }, source: '本人自述' }],
    reviewed: false
  });
  assert.throws(() => d.saveBatch(state, draft), /人工核对不适记录/);
});

test('超标体征未人工核对时拒绝写入（新增门控）', () => {
  const state = d.createDemo();
  const draft = batch({
    reviewed: false,
    entries: [{ kind: 'bp', value: { systolic: 152, diastolic: 94 }, source: '护理员观察' }]
  });
  assert.throws(() => d.saveBatch(state, draft), /超标体征/);
});

test('勾选人工核对后超标体征可正常保存', () => {
  const state = d.createDemo();
  const draft = batch({
    reviewed: true,
    entries: [{ kind: 'bp', value: { systolic: 152, diastolic: 94 }, source: '护理员观察' }]
  });
  assert.doesNotThrow(() => d.saveBatch(state, draft));
});

test('同一批 id 幂等，重复提交不产生重复记录', () => {
  const state = d.createDemo();
  const draft = batch({ id: 'idem-1' });
  d.saveBatch(state, draft);
  const count = state.records.length;
  const again = d.saveBatch(state, draft);
  assert.equal(again.autoRound, null);
  assert.equal(state.records.length, count);
});

test('同日同床同项新值会给旧值打 supersededBy，当前值只认最新', () => {
  const state = d.createDemo();
  const seedStool = d.currentRecords(state, '7').get('stool');
  assert.equal(seedStool.value.count, 1);
  d.saveBatch(state, batch({
    bed: '7',
    entries: [{ kind: 'stool', value: { count: 2, status: '正常' }, source: '护理员观察' }]
  }));
  const now = d.currentRecords(state, '7').get('stool');
  assert.equal(now.value.count, 2);
  const superseded = state.records.filter(record => record.supersededBy === now.id);
  assert.ok(superseded.length >= 1, '旧记录应保留并标记');
  assert.equal(superseded.some(record => record.value.count === 1), true);
});

test('照护即打卡按护理等级重置巡视周期', () => {
  const state = d.createDemo();
  const bed9 = state.beds.find(bed => bed.id === '9');
  const bed7 = state.beds.find(bed => bed.id === '7');
  assert.equal(d.checkOffRound(state, '9').interval, 60, '四级 60 分钟');
  assert.equal(d.checkOffRound(state, '7').interval, 45, '三级 45 分钟');
  assert.equal(bed9.roundState.elapsedMin, 0);
  assert.equal(bed7.roundState.elapsedMin, 0);
});

test('非视觉设备离线时巡视周期收紧为 min(30, 等级周期)', () => {
  const state = d.createDemo();
  const bed9 = state.beds.find(bed => bed.id === '9');
  assert.equal(d.roundStatus(state, bed9).interval, 60);
  state.devices.find(device => device.bed === '9').online = false;
  assert.equal(d.roundStatus(state, bed9).interval, 30);
});

// ---------------------------------------------------------------------------
// 5. 审计导出
// ---------------------------------------------------------------------------
test('CSV 带 UTF-8 BOM 且按 RFC 4180 加引号', () => {
  const state = d.createDemo();
  const csv = d.buildAuditCsv(state);
  assert.equal(csv.charCodeAt(0), 0xfeff, '必须带 BOM，否则 Excel 打开中文乱码');
  assert.ok(csv.includes('"' + '楼层' + '"'));
  assert.ok(csv.includes('\r\n'));
});

test('交接单绑定 sourceRevision，源数据变化后禁止签收旧版', () => {
  const state = d.createDemo();
  const draft = d.draftHandoff(state);
  d.publishHandoff(state, draft);
  const targetShift = state.handoffs[0].toShift;
  state.shift = targetShift;
  state.revision++;
  assert.throws(() => d.receiveHandoff(state, 1), /交接内容已变化/);
});
