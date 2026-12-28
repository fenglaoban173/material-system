// 人像比对 — Mock 引擎
//
// 演示环境没有真实的人脸识别能力,这里用「按 (素材, 演员) 种子化」的算法产出稳定可复现的
// 相似度与关键帧:同一对素材/演员每次结果一致,且能稳定覆盖三段阈值分支,方便演示。
//
// 真实环境由后端完成抽帧 → 人脸检测 → 嵌入比对,前端只拿结论。
// 接后端时替换 src/api/actor-verify.ts 的实现即可,本文件只服务于演示。

import type { FaceKeyFrame, FaceMatchResult } from '@/types/actor'

/** 相似度 ≥ 该值 → 自动通过 */
export const FACE_MATCH_PASS_THRESHOLD = 0.82
/** 相似度 < 该值 → 疑似不符 */
export const FACE_MATCH_REJECT_THRESHOLD = 0.55
/** 比对引擎标识 */
export const FACE_MATCH_ENGINE = 'demo-face-match/1.0'

/** 固定种子伪随机数(mulberry32) */
function mulberry32(seed: number) {
  return function () {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 字符串 → 32 位整数种子(FNV-1a) */
function hashSeed(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** 比对入参 */
export interface FaceMatchInput {
  /** 素材 ID */
  materialId: string
  /** 演员档案 ID */
  actorId: string
  /** 素材时长(秒) */
  duration: number
  /** 素材类型:VIDEO / IMAGE … */
  type: string
}

/**
 * 模拟一次人像比对。
 *
 * 分支分布(按 (素材, 演员) 稳定):
 *   ~10%  整段未检出人脸        → 不一致
 *   ~45%  检出人脸但相似度低    → 疑似不符
 *   ~15%  落在灰区              → 不一致
 *   ~30%  匹配                  → 一致
 */
export function simulateFaceMatch(input: FaceMatchInput): FaceMatchResult {
  const random = mulberry32(hashSeed(`${input.materialId}|${input.actorId}`))

  // 抽帧:视频每 2 秒一帧、上限 30 帧;图片素材整图参与
  const isVideo = input.type === 'VIDEO'
  const sampled = isVideo
    ? Math.min(30, Math.max(1, Math.ceil((input.duration || 15) / 2)))
    : 1

  const roll = random()

  // 未检出人脸
  if (roll < 0.1) {
    return {
      score: 0,
      faceDetected: false,
      sampled,
      faces: 0,
      keyframes: [],
      engine: FACE_MATCH_ENGINE,
      finishedAt: nowText(),
    }
  }

  // 素材级得分(所有帧的最高分)
  let score: number
  if (roll < 0.55) score = 0.15 + random() * (FACE_MATCH_REJECT_THRESHOLD - 0.15)
  else if (roll < 0.7) score = FACE_MATCH_REJECT_THRESHOLD + random() * (FACE_MATCH_PASS_THRESHOLD - FACE_MATCH_REJECT_THRESHOLD)
  else score = FACE_MATCH_PASS_THRESHOLD + random() * (0.99 - FACE_MATCH_PASS_THRESHOLD)

  // 检出人脸的帧数
  const faces = Math.max(1, Math.round(sampled * (0.3 + random() * 0.6)))

  // 关键帧:最多 3 帧,与参考截图的「共 3 个关键帧」一致
  const frameCount = Math.min(3, Math.max(1, faces))
  const keyframes: FaceKeyFrame[] = []
  for (let i = 0; i < frameCount; i++) {
    const at = Math.round(((i + 1) / (frameCount + 1)) * (input.duration || 15))
    // 每帧得分围绕素材级得分波动
    const frameScore = Math.max(
      0,
      Math.min(1, score + (random() - 0.5) * 0.12),
    )
    const matched = frameScore >= FACE_MATCH_PASS_THRESHOLD
    keyframes.push({
      at,
      score: Number(frameScore.toFixed(3)),
      faceDetected: true,
      box: {
        x: 38 + random() * 10,
        y: 24 + random() * 8,
        width: 18 + random() * 8,
        height: 26 + random() * 8,
      },
      label: matched ? '与参考一致' : '未匹配参考照',
    })
  }

  return {
    score: Number(score.toFixed(3)),
    faceDetected: true,
    sampled,
    faces,
    keyframes,
    engine: FACE_MATCH_ENGINE,
    finishedAt: nowText(),
  }
}

/**
 * 生成默认「一致」的演示比对结果。
 * 用于人工复核更新素材绑定演员时新增的演员：默认生成一致的自动比对结果。
 */
export function createPassedFaceMatch(duration = 15): FaceMatchResult {
  const safeDuration = duration || 15
  const sampled = Math.min(30, Math.max(1, Math.ceil(safeDuration / 2)))
  const scores = [0.89, 0.91, 0.88]
  const keyframes: FaceKeyFrame[] = scores.map((score, i) => ({
    at: Math.round(((i + 1) / 4) * safeDuration),
    score,
    faceDetected: true,
    box: {
      x: 42,
      y: 26,
      width: 22,
      height: 32,
    },
    label: '与参考一致',
  }))
  return {
    score: 0.91,
    faceDetected: true,
    sampled,
    faces: 3,
    keyframes,
    engine: FACE_MATCH_ENGINE,
    finishedAt: nowText(),
  }
}

/** 当前时间文本 */
function nowText(): string {
  const d = new Date()
  const pad = (v: number) => String(v).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
