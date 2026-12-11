/**
 * 端侧 VAD 测试：用合成信号验证算法，不依赖麦克风与模型。
 * 覆盖：单段检测 / 起止精度 / 静音不误报 / 短脉冲过滤 / 自适应噪声底 / 多段切分
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectSpeech, frameFeatures, waveformPeaks, VAD_DEFAULTS } from '../vad.js';

const RATE = 16000;

function silence(seconds) {
  return new Float32Array(Math.round(seconds * RATE));
}

function noise(seconds, amplitude = 0.004) {
  const out = new Float32Array(Math.round(seconds * RATE));
  let seed = 12345;
  for (let i = 0; i < out.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    out[i] = ((seed / 0x7fffffff) * 2 - 1) * amplitude;
  }
  return out;
}

function tone(seconds, frequency = 220, amplitude = 0.25) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.sin((2 * Math.PI * frequency * i) / RATE) * amplitude;
  }
  return out;
}

function concat(...parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

test('分帧特征：帧数、时间戳与 ZCR 合理', () => {
  const frames = frameFeatures(tone(0.5), RATE);
  assert.ok(frames.length > 40);
  assert.equal(frames[0].startSample, 0);
  assert.ok(frames[1].timeSec > 0);
  // 220Hz 正弦的零交叉率 ≈ 2*220/16000 = 0.0275
  assert.ok(frames[5].zcr < 0.05, 'ZCR=' + frames[5].zcr);
  assert.ok(frames[5].rms > 0.1);
});

test('单段语音：起止误差小于 150ms', () => {
  const signal = concat(silence(0.5), tone(1.0), silence(0.5));
  const { segments } = detectSpeech(signal, RATE);
  assert.equal(segments.length, 1, JSON.stringify(segments));
  const [segment] = segments;
  assert.ok(Math.abs(segment.startSec - 0.5) < 0.15, 'start=' + segment.startSec);
  assert.ok(Math.abs(segment.endSec - 1.5) < 0.2, 'end=' + segment.endSec);
  assert.ok(segment.durationSec > 0.9 && segment.durationSec < 1.25);
});

test('纯噪声不误报（含底噪跟随）', () => {
  const signal = noise(2.0, 0.004);
  const { segments, noiseFloor } = detectSpeech(signal, RATE);
  assert.equal(segments.length, 0);
  assert.ok(noiseFloor < 0.01, 'noiseFloor=' + noiseFloor);
});

test('短脉冲（关门声）被过滤', () => {
  const signal = concat(silence(0.4), tone(0.12, 400, 0.3), silence(0.6));
  const { segments } = detectSpeech(signal, RATE);
  assert.equal(segments.length, 0, '0.12s 脉冲应被 minDurationMs 过滤');
});

test('高频噪声（ZCR 过高）不被判为语音', () => {
  // 6kHz 正弦 → ZCR ≈ 0.75，超出人声范围
  const signal = concat(silence(0.4), tone(0.8, 6000, 0.3), silence(0.4));
  const { segments } = detectSpeech(signal, RATE);
  assert.equal(segments.length, 0);
});

test('两句话之间停顿 600ms → 正确切成两段', () => {
  const signal = concat(silence(0.4), tone(0.8), silence(0.6), tone(0.8), silence(0.4));
  const { segments } = detectSpeech(signal, RATE);
  assert.equal(segments.length, 2, JSON.stringify(segments));
  assert.ok(segments[1].startSec > segments[0].endSec);
});

test('停顿仅 150ms → 仍算同一段（迟滞生效，不切碎句子）', () => {
  const signal = concat(silence(0.4), tone(0.6), silence(0.15), tone(0.6), silence(0.4));
  const { segments } = detectSpeech(signal, RATE);
  assert.equal(segments.length, 1, JSON.stringify(segments));
});

test('底噪抬升后仍不误报，且能发现真实语音', () => {
  // 先 1.5s 较大的环境噪声（0.02），再一句语音
  const signal = concat(noise(1.5, 0.02), tone(0.9, 240, 0.3), silence(0.5));
  const { segments } = detectSpeech(signal, RATE);
  assert.equal(segments.length, 1, JSON.stringify(segments));
  assert.ok(segments[0].startSec > 1.4);
});

test('参数可覆盖：低于绝对门限的轻声被默认参数挡掉，放宽后能检出', () => {
  // 轻声：振幅 0.005 → RMS≈0.0035，低于默认 absFloor 0.006 与 minPeakRms 0.02
  const signal = concat(silence(0.4), tone(0.8, 220, 0.005), silence(0.4));
  const strict = detectSpeech(signal, RATE);
  assert.equal(strict.segments.length, 0, '默认参数应忽略过轻的声音');
  const loose = detectSpeech(signal, RATE, { absFloor: 0.001, ratio: 1.5, minPeakRms: 0.002 });
  assert.equal(loose.segments.length, 1, '放宽门限后应能检出，实际 ' + loose.segments.length);
});

test('波形峰值序列长度正确且归一化到 0~1 区间', () => {
  const peaks = waveformPeaks(tone(1.0), RATE, 10);
  assert.ok(peaks.length > 90);
  assert.ok(peaks.every(value => value >= 0 && value <= 1));
  assert.ok(Math.max(...peaks) > 0.2);
});

test('空输入与极短输入不崩', () => {
  assert.deepEqual(detectSpeech(new Float32Array(0), RATE).segments, []);
  assert.deepEqual(detectSpeech(new Float32Array(10), RATE).segments, []);
});

test('默认参数自洽（帧长与跳长都在合理区间）', () => {
  assert.ok(VAD_DEFAULTS.frameMs >= 20 && VAD_DEFAULTS.frameMs <= 40);
  assert.ok(VAD_DEFAULTS.hopMs < VAD_DEFAULTS.frameMs);
  assert.ok(VAD_DEFAULTS.holdMs >= 200);
});
