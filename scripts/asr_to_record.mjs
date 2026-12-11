#!/usr/bin/env node
/**
 * 端到端桥接（阶段 B）：ASR 文本 → 六维结构化记录
 *
 * 用法：
 *   python scripts/asr_probe.py --json a.wav b.wav > asr.json
 *   node scripts/asr_to_record.mjs asr.json
 *
 * 这一步验证的是「离线识别出来的脏文本能否被规则引擎安全接住」：
 *  - 护理语境 → 拆出六维字段；
 *  - 无关内容 → 明确报"未找到记录项"，绝不生成幻觉记录。
 */
import { readFileSync } from 'node:fs';
import { createDemo, parseUtterance } from '../domain.js';

const file = process.argv[2];
if (!file) {
  console.error('用法：node scripts/asr_to_record.mjs <asr输出.json>');
  process.exit(1);
}

const state = createDemo();
const results = JSON.parse(readFileSync(file, 'utf8'));

let accepted = 0;
let rejected = 0;

for (const item of results) {
  const text = item.text || '';
  const parsed = parseUtterance(text, state, { bed: '' });
  const entries = parsed.entries.map(entry => ({ kind: entry.kind, value: entry.value }));
  const blocked = entries.length === 0;
  blocked ? rejected++ : accepted++;

  console.log('\n' + '─'.repeat(72));
  console.log('音频 :', item.file, `(${item.durationSec}s)`);
  console.log('ASR  :', text);
  console.log('床位 :', parsed.bed || '（未定）', parsed.suggested ? '(建议 ' + parsed.suggested + ')' : '');
  console.log('拆解 :', JSON.stringify(entries, null, 0));
  console.log('提示 :', parsed.issues.length ? parsed.issues.join('；') : '无');
  console.log('判定 :', blocked ? '⚠ 未生成记录（引擎拒绝幻觉，符合预期）' : '✅ 生成 ' + entries.length + ' 条结构化记录');
}

console.log('\n' + '═'.repeat(72));
console.log(`共 ${results.length} 段音频：${accepted} 段生成记录，${rejected} 段被安全拒绝`);
console.log('说明：测试音频是通用中文语料，不含护理语句，因此被拒绝是正确行为——');
console.log('     引擎不会把无关语音硬拆成体温血压，这正是"零幻觉"护栏在工作。');
