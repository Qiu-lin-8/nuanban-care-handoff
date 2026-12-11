/**
 * 阶段 B（下）：ASR 输出鲁棒性测试
 *
 * 离线 ASR 的真正风险不在"能不能识别"，而在"识别出来的脏文本能不能被规则引擎接住"：
 * 同音字、无标点、断句错、数字混写、口语冗余、语气词。
 * 本文件不依赖音频，直接把"ASR 可能吐出来的样子"喂给 parseUtterance ——
 * 这部分是端到端链路里最容易被真实口音击穿的一环。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../domain.js';

const parse = text => d.parseUtterance(text, d.createDemo());

test('纯汉字数字：一百三十六比八十二', () => {
  const result = parse('七床血压一百三十六比八十二');
  assert.equal(result.bed, '7');
  const bp = result.entries.find(entry => entry.kind === 'bp')?.value;
  assert.equal(bp.systolic, 136);
  assert.equal(bp.diastolic, 82);
});

test('ASR 常见断句：无标点连说', () => {
  const result = parse('七床今天大便两次小便正常早上血压136/82体温36.6度早饭吃得正常巡视正常');
  assert.equal(result.entries.length, 6);
});

test('口语冗余与语气词（嗯/那个/啊）', () => {
  const result = parse('嗯那个七床啊，刚才量了血压，一百四十比九十');
  assert.equal(result.bed, '7');
  const bp = result.entries.find(entry => entry.kind === 'bp')?.value;
  assert.equal(bp.systolic, 140);
  assert.equal(bp.diastolic, 90);
});

test('汉字数字与阿拉伯数字混写', () => {
  const result = parse('7床体温三十六点六度');
  assert.equal(result.entries.find(entry => entry.kind === 'temp').value.celsius, 36.6);
});

test('同音字风险：床号用汉字「九床」也能命中', () => {
  const result = parse('九床刚才说头晕');
  assert.equal(result.bed, '9');
  assert.equal(result.needsReview, true);
});

test('二便次数用「两」表示', () => {
  const result = parse('7床今天大便两次');
  assert.equal(result.entries.find(entry => entry.kind === 'stool').value.count, 2);
});

test('ASR 把「度」吞掉时体温仍可解析', () => {
  const result = parse('7床体温36.6');
  assert.equal(result.entries.find(entry => entry.kind === 'temp').value.celsius, 36.6);
});

test('口误自纠正：不是9床是7床', () => {
  const result = parse('刚才是9床说错了，是7床，体温36.5度');
  assert.ok(result.bed === '7' || (result.issues || []).length > 0, '要么纠正到 7 床，要么明确报错，不能静默错床');
  if (result.bed === '7') {
    assert.equal(result.entries.find(entry => entry.kind === 'temp').value.celsius, 36.5);
  }
});

test('脏文本不能产生幻觉记录（无关内容应报未找到记录项）', () => {
  const result = parse('今天天气不错啊呵呵');
  assert.equal(result.entries.length, 0);
  assert.ok(result.issues.some(issue => /未找到记录项/.test(issue)));
});

test('跨楼层床号不串（2F 的 4 床在 1F 语境下应被拒）', () => {
  const state = d.createDemo();
  state.floor = '1F';
  const result = d.parseUtterance('4床血压130/80', state);
  assert.equal(result.bed, '');
  assert.ok(result.issues.some(issue => /不在当前护理区|防串层/.test(issue)));
});
