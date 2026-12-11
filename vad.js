/**
 * 端侧语音活动检测（VAD）· 纯函数实现，无任何依赖
 *
 * 为什么需要它：护理员说一句话，系统要知道"他从哪一秒说到哪一秒"，
 * 才能把音频切成一条一条去识别、去结构化。用"按一下开始、再按一下结束"
 * 让 55 岁的护工自己判断"我说完了"，是产品设计的失败。
 *
 * 算法（经典双门限状态机 + 自适应噪声底）：
 *   1. 分帧：30ms 窗 / 10ms 跳，算短时能量(RMS)与零交叉率(ZCR)
 *   2. 噪声底：静音期用指数滑动更新噪声水平，跟随环境底噪漂移
 *   3. 进入：RMS 连续 N 帧超过 噪声×ratio（且 ZCR 在人声范围）→ 判定说话开始
 *   4. 退出：RMS 连续 M 帧低于 门限×hangoverRatio → 判定说完（迟滞，防抖）
 *   5. 过滤：太短或能量不足的片段直接丢弃（咳嗽、关门声）
 *
 * 全部可离线运行；浏览器里用 Web Audio 取实时数据，Node 里可直接跑测试。
 */

const DEFAULTS = {
  frameMs: 30,
  hopMs: 10,
  ratio: 3.0,            // 进入门限 = 噪声底 × ratio
  hangoverRatio: 0.6,    // 退出门限 = 门限 × hangoverRatio（迟滞）
  absFloor: 0.006,       // 绝对门限下限，防止静音时噪声底过低导致误触发
  enterFrames: 3,        // 连续 3 帧（≈30ms）才认为开口
  holdMs: 300,           // 静音持续 300ms 才认为说完
  zcrMax: 0.45,          // 零交叉率上限：排除高频噪声
  minDurationMs: 300,    // 短于 300ms 的片段丢弃
  minPeakRms: 0.02       // 峰值能量不足的片段丢弃
};

export function frameFeatures(samples, sampleRate, options = {}) {
  const { frameMs, hopMs } = { ...DEFAULTS, ...options };
  const frameLength = Math.max(1, Math.round((sampleRate * frameMs) / 1000));
  const hopLength = Math.max(1, Math.round((sampleRate * hopMs) / 1000));
  const frames = [];
  for (let start = 0; start + frameLength <= samples.length; start += hopLength) {
    let sumSquares = 0;
    let crossings = 0;
    let previous = samples[start];
    for (let index = start; index < start + frameLength; index++) {
      const value = samples[index];
      sumSquares += value * value;
      if ((value >= 0) !== (previous >= 0)) crossings++;
      previous = value;
    }
    const rms = Math.sqrt(sumSquares / frameLength);
    frames.push({
      index: frames.length,
      startSample: start,
      timeSec: start / sampleRate,
      rms,
      zcr: crossings / (frameLength - 1)
    });
  }
  return frames;
}

/**
 * 检测语音片段。
 * @returns {{segments: Array<{startSec:number,endSec:number,durationSec:number,
 *            peakRms:number,avgRms:number,frames:number}>, noiseFloor:number, frames:number}}
 */
export function detectSpeech(samples, sampleRate, options = {}) {
  const config = { ...DEFAULTS, ...options };
  const frames = frameFeatures(samples, sampleRate, config);
  if (!frames.length) return { segments: [], noiseFloor: 0, frames: 0 };

  // 噪声底：取前 0.3s 的中位数作为初值（比均值抗突发噪声）
  const initCount = Math.min(frames.length, Math.floor(300 / config.hopMs));
  const initSamples = frames.slice(0, initCount).map(frame => frame.rms).sort((a, b) => a - b);
  let noiseFloor = initSamples.length ? initSamples[Math.floor(initSamples.length / 2)] : 0;

  const holdFrames = Math.max(1, Math.round(config.holdMs / config.hopMs));
  const segments = [];
  let speaking = false;
  let candidateCount = 0;
  let segmentStart = 0;
  let quietRun = 0;
  let peak = 0;
  let energySum = 0;
  let frameCount = 0;

  const thresholdNow = () => Math.max(noiseFloor * config.ratio, config.absFloor);
  const closeSegment = endFrameIndex => {
    const startSec = frames[segmentStart].timeSec;
    const endSec = frames[endFrameIndex].timeSec + config.frameMs / 1000;
    const durationSec = endSec - startSec;
    if (durationSec * 1000 >= config.minDurationMs && peak >= config.minPeakRms) {
      segments.push({
        startSec: Number(startSec.toFixed(3)),
        endSec: Number(endSec.toFixed(3)),
        durationSec: Number(durationSec.toFixed(3)),
        peakRms: Number(peak.toFixed(4)),
        avgRms: Number((energySum / Math.max(1, frameCount)).toFixed(4)),
        frames: frameCount
      });
    }
    speaking = false;
    candidateCount = 0;
    quietRun = 0;
    peak = 0;
    energySum = 0;
    frameCount = 0;
  };

  for (const frame of frames) {
    const threshold = thresholdNow();
    const voiced = frame.zcr <= config.zcrMax;
    const loud = frame.rms >= threshold && voiced;

    if (!speaking) {
      if (loud) {
        candidateCount++;
        if (candidateCount >= config.enterFrames) {
          speaking = true;
          segmentStart = frame.index - candidateCount + 1;
          peak = frame.rms;
          energySum = frame.rms;
          frameCount = 1;
          quietRun = 0;
        }
      } else {
        candidateCount = 0;
        // 静音期慢速跟随噪声底，避免把风扇/空调的稳定噪声当成门限基准不准
        noiseFloor = noiseFloor * 0.985 + frame.rms * 0.015;
      }
    } else {
      peak = Math.max(peak, frame.rms);
      energySum += frame.rms;
      frameCount++;
      if (frame.rms < threshold * config.hangoverRatio || !voiced) {
        quietRun++;
        if (quietRun >= holdFrames) closeSegment(frame.index - quietRun);
      } else {
        quietRun = 0;
      }
    }
  }
  if (speaking) closeSegment(frames.length - 1);

  return {
    segments,
    noiseFloor: Number(noiseFloor.toFixed(5)),
    frames: frames.length,
    config: { frameMs: config.frameMs, hopMs: config.hopMs, ratio: config.ratio, holdMs: config.holdMs }
  };
}

/** 从分贝/线性振幅生成一个便于绘制波形与门限的采样序列（每 hop 一个点）。 */
export function waveformPeaks(samples, sampleRate, hopMs = 10) {
  const hop = Math.max(1, Math.round((sampleRate * hopMs) / 1000));
  const peaks = [];
  for (let start = 0; start < samples.length; start += hop) {
    let max = 0;
    for (let index = start; index < Math.min(start + hop, samples.length); index++) {
      const abs = Math.abs(samples[index]);
      if (abs > max) max = abs;
    }
    peaks.push(max);
  }
  return peaks;
}

export const VAD_DEFAULTS = DEFAULTS;
