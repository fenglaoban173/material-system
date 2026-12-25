import type {
  ActorVerifyRecord,
  ActorVerifyStatus,
  FaceMatchResult,
} from '@/types/actor'
import {
  FACE_MATCH_PASS_THRESHOLD,
  FACE_MATCH_REJECT_THRESHOLD,
  simulateFaceMatch,
} from '@/mock/face-match'

// 当前为前端 mock; 后续接入后端时替换以下实现即可。
//
// ── 真实后端契约 ────────────────────────────────────────────────
//
// 1) 提交人像比对任务
//    POST /open_api/actor/face_match/jobs/
//    body : { actor_id, material_id, photo_url, material_url }
//    resp : { job_id, status: 'QUEUED' }
//
// 2) 查询比对任务状态(前端轮询)
//    GET /open_api/actor/face_match/jobs/{job_id}
//    resp : { job_id, status: 'QUEUED'|'RUNNING'|'DONE'|'FAILED', progress, result }
//
// 3) 核验记录列表
//    GET /open_api/actor/verify/records?status=&actor_id=&batch_code=
//    resp : { page_info, list: ActorVerifyRecord[] }
//
// 4) 人工复核
//    POST /open_api/actor/verify/records/{id}/review
//    body : { status, remark, verifier }
//
// 注意:「素材审核通过 + 绑定演员」后自动生成核验记录,是由后端事件触发的,
//       前端不负责创建任务,只负责展示与人工复核。

/** 比对任务状态 */
export type FaceMatchJobStatus = 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED'

/** 比对任务 */
export interface FaceMatchJob {
  jobId: string
  status: FaceMatchJobStatus
  /** 0~100 */
  progress: number
  result?: FaceMatchResult
}

/** 提交比对任务的入参 */
export interface SubmitFaceMatchParams {
  actorId: string
  actorName: string
  materialId: string
  materialName: string
  materialThumb?: string
  materialUrl?: string
  /** 素材时长(秒) */
  duration?: number
  /** 报备参考照(演员档案主头像) */
  photoUrl?: string
  /** 报备角色 */
  reportRole?: string
  /** 批次 */
  batchCode?: string
  batchName?: string
}

/** 任务池(演示用;接后端后由服务端持有) */
const jobs = new Map<string, FaceMatchJob>()

let jobSeq = 0

/**
 * 提交人像比对任务。
 * 演示实现:立即建任务并给出结论(不真的排队);
 * 接后端后改为 POST 上面定义的接口,再由 getFaceMatchJob 轮询。
 */
export async function submitFaceMatchJob(
  params: SubmitFaceMatchParams,
): Promise<FaceMatchJob> {
  jobSeq += 1
  const jobId = `fmjob_${Date.now()}_${jobSeq}`

  const result = simulateFaceMatch({
    materialId: params.materialId,
    actorId: params.actorId,
    duration: params.duration ?? 15,
    type: params.materialUrl ? 'VIDEO' : 'IMAGE',
  })

  const job: FaceMatchJob = {
    jobId,
    status: 'DONE',
    progress: 100,
    result,
  }
  jobs.set(jobId, job)
  return job
}

/** 查询比对任务状态 */
export async function getFaceMatchJob(jobId: string): Promise<FaceMatchJob | undefined> {
  return jobs.get(jobId)
}

/**
 * 依据比对结果 + 阈值给出自动核验结论。
 * 自动核验结果只有三种:一致 / 不一致 / 疑似不符。
 * 判定规则:
 *   得分 ≥ 高阈值                     → 一致
 *   得分 < 低阈值                     → 疑似不符
 *   其余(灰区 / 未检出人脸 / 未完成) → 不一致
 */
export function concludeFaceMatch(result?: FaceMatchResult): {
  status: ActorVerifyStatus
  remark: string
} {
  if (!result) {
    return { status: 'INCONSISTENT', remark: '比对未完成,未识别到与报备参考照一致' }
  }
  if (!result.faceDetected) {
    return {
      status: 'INCONSISTENT',
      remark: '整段素材未检出人脸,与报备参考照不一致',
    }
  }
  if (result.score >= FACE_MATCH_PASS_THRESHOLD) {
    return {
      status: 'PASSED',
      remark: `关键帧最高相似度 ${(result.score * 100).toFixed(1)}%,与报备参考照一致`,
    }
  }
  if (result.score < FACE_MATCH_REJECT_THRESHOLD) {
    return {
      status: 'REJECTED',
      remark: `关键帧最高相似度仅 ${(result.score * 100).toFixed(1)}%,与报备参考照疑似不符`,
    }
  }
  return {
    status: 'INCONSISTENT',
    remark: `关键帧最高相似度 ${(result.score * 100).toFixed(1)}%,与报备参考照不一致`,
  }
}

/** 核验记录列表(演示:直接返回 store 中的记录) */
export async function getActorVerifyList(): Promise<ActorVerifyRecord[]> {
  return []
}
