// 演员管理 — 类型定义
// 覆盖「档案管理」(演员基础档案)与「核验管理」(资质 / 身份 / 合约核验)两部分

/** 演员核验状态：核验中，以及自动核验/人工复核共用的三种结论 */
export type ActorVerifyStatus =
  | 'VERIFYING' // 核验中
  | 'PASSED' // 一致
  | 'INCONSISTENT' // 不一致
  | 'REJECTED' // 疑似不符

/** 核验优先级 */
export type ActorVerifyPriority = 'HIGH' | 'NORMAL'

/** 核验触发方式 */
export type ActorVerifyTrigger =
  | 'FACE_MATCH' // 自动人像比对
  | 'MANUAL' // 人工发起
  | 'DOCUMENT' // 证件 / 资质核验

/** 结论来源:自动比对辅助线索 / 人工复核 */
export type ActorVerifyConclusion = 'AUTO' | 'MANUAL'

/** 人像比对关键帧 */
export interface FaceKeyFrame {
  /** 时间点(秒) */
  at: number
  /** 该帧的最高相似度 0~1 */
  score: number
  /** 该帧是否检出人脸 */
  faceDetected: boolean
  /** 人脸框(相对画面的百分比,便于前端画框) */
  box?: { x: number; y: number; width: number; height: number }
  /** 画框标注文案,如「与参考一致」 */
  label?: string
}

/** 人像比对结果 */
export interface FaceMatchResult {
  /** 最高相似度 0~1 */
  score: number
  /** 是否检出人脸(未检出 → 无法判断) */
  faceDetected: boolean
  /** 抽帧总数 */
  sampled: number
  /** 检出人脸的帧数 */
  faces: number
  /** 关键帧(可点击切换画面) */
  keyframes: FaceKeyFrame[]
  /** 比对引擎标识 */
  engine: string
  /** 比对完成时间 */
  finishedAt: string
}

export const ACTOR_VERIFY_STATUS_MAP: Record<
  ActorVerifyStatus,
  { text: string; color: string }
> = {
  VERIFYING: { text: '核验中', color: 'arcoblue' },
  PASSED: { text: '一致', color: 'green' },
  INCONSISTENT: { text: '不一致', color: 'orangered' },
  REJECTED: { text: '疑似不符', color: 'red' },
}

/** 触发方式文案 */
export const ACTOR_VERIFY_TRIGGER_MAP: Record<ActorVerifyTrigger, string> = {
  FACE_MATCH: '自动人像比对',
  MANUAL: '人工发起',
  DOCUMENT: '证件核验',
}

/** 结论来源文案 */
export const ACTOR_VERIFY_CONCLUSION_MAP: Record<ActorVerifyConclusion, string> = {
  AUTO: '系统辅助',
  MANUAL: '人工复核',
}

/** 核验状态文案(未知状态回退为原值) */
export function actorVerifyStatusText(status: string): string {
  return ACTOR_VERIFY_STATUS_MAP[status as ActorVerifyStatus]?.text ?? status
}

/** 核验状态配色 */
export function actorVerifyStatusColor(status: string): string {
  return ACTOR_VERIFY_STATUS_MAP[status as ActorVerifyStatus]?.color ?? 'gray'
}

/** 核验类型 */
export const ACTOR_VERIFY_TYPE_LIST = [
  '身份核验',
  '资质核验',
  '合约核验',
  '肖像授权核验',
]

/** 核验对象(按核验类型给出常见的核验材料) */
export const ACTOR_VERIFY_TARGET_MAP: Record<string, string[]> = {
  身份核验: ['居民身份证', '护照 / 港澳通行证'],
  资质核验: ['演员从业资格证', '培训结业证书'],
  合约核验: ['经纪 / 授权合约', '劳务合同'],
  肖像授权核验: ['肖像使用授权书', '广告代言授权书'],
}

/** 附件来源:本地上传 / 链接转存 / 复制已有附件 */
export type ActorAttachmentSource = 'upload' | 'link' | 'copy'

/**
 * 演员档案附件。
 * 只存可序列化的元信息 —— File 本体不进响应式 state(见 stores/actor.ts 的 attachmentFiles)。
 */
export interface ActorAttachment {
  /** 附件 ID(全局唯一,同时用作原始文件仓库的键) */
  id: string
  /** 文件名 */
  name: string
  /** 字节数(链接型为 0) */
  size: number
  /** MIME 类型(链接型为空串) */
  type: string
  /** 扩展名(含点、小写,如 '.pdf';无扩展名为空串) */
  ext: string
  /** 来源 */
  source: ActorAttachmentSource
  /** 外链地址(source==='link' 必有;复制链接型附件得到的副本也携带) */
  link?: string
  /** 复制来源演员 ID(source==='copy' 时有值) */
  originActorId?: string
  /** 复制来源演员姓名(source==='copy' 时有值) */
  originActorName?: string
  /** 添加时间 */
  createdAt: string
}

/** 演员档案 */
export interface ActorProfile {
  id: string
  /** 姓名(真实姓名) */
  name: string
  /** 性别 */
  gender: '男' | '女'
  /** 出生日期 */
  birthDate: string
  /** 身份证号(列表脱敏展示) */
  idCard: string
  /** 手机号 */
  phone: string
  /** 电子邮箱 */
  email: string
  /** 签约日期 */
  signDate: string
  /** 截止日期(有效期至) */
  endDate: string
  /** 头像 */
  avatar: string
  /** 备注 */
  remark: string
  /** 附件 */
  attachments: ActorAttachment[]
  /** 最近更新时间 */
  updatedAt: string
}

/** 核验结果记录类型 */
export type ActorVerifyLogKind = 'AUTO' | 'MANUAL' | 'MANUAL_MATCH' | 'REVOKE'

/** 核验结果记录：自动比对、人工复核提交、撤销结论均按时间追加，不覆盖历史记录 */
export interface ActorVerifyLog {
  id: string
  kind: ActorVerifyLogKind
  /** 提交动作 */
  action: string
  /** 用户名称 / 操作人 */
  operator: string
  /** 提交时间 */
  time: string
  /** 本次动作对应的结论状态 */
  status: ActorVerifyStatus
  /** 具体内容说明 */
  detail: string
  /** 本次更新素材对应演员 */
  updatedActors?: string[]
}

/** 演员核验记录 */
export interface ActorVerifyRecord {
  id: string
  /** 关联的演员 ID */
  actorId: string
  /** 演员姓名 */
  actorName: string
  /** 核验类型 */
  verifyType: string
  /** 核验对象(具体材料) */
  target: string
  /** 核验状态 */
  status: ActorVerifyStatus
  /** 优先级 */
  priority: ActorVerifyPriority
  /** 提交人 */
  submitter: string
  /** 提交时间 */
  submitTime: string
  /** 核验人 */
  verifier: string
  /** 核验时间 */
  verifyTime: string
  /** 核验意见 */
  remark: string
  /** 附件名称 */
  attachment: string
  /** 触发方式 */
  trigger: ActorVerifyTrigger
  /** 结论来源:自动比对辅助线索 / 人工复核 */
  conclusion: ActorVerifyConclusion
  /** 关联素材 ID */
  materialId?: string
  /** 素材名称 */
  materialName?: string
  /** 素材封面 */
  materialThumb?: string
  /** 素材视频地址 */
  materialUrl?: string
  /** 素材时长(秒) */
  duration?: number
  /** 报备参考照(演员档案主头像) */
  photoUrl?: string
  /** 报备角色,如「主播」 */
  reportRole?: string
  /** 报备关系是否已锁定(锁定后不可改绑定,防止绕过核验) */
  reportLocked?: boolean
  /** 批次编号 */
  batchCode?: string
  /** 批次名称 */
  batchName?: string
  /** 自动人像比对结果 */
  match?: FaceMatchResult
  /** 自动核验结论状态（撤销人工结论后回退用） */
  autoStatus?: ActorVerifyStatus
  /** 自动核验备注 */
  autoRemark?: string
  /** 自动核验一致的记录被撤销后，进入人工复核修改自动结论 */
  reopened?: boolean
  /** 人工复核提交时更新的素材对应演员(可多选，非必填) */
  updatedActors?: string[]
  /** 核验结果记录（追加式，不覆盖自动比对结果） */
  resultLogs?: ActorVerifyLog[]
  /** 对比结果来源（MANUAL：人工复核新增绑定演员时默认生成的人工比对结果） */
  compareSource?: 'AUTO' | 'MANUAL'
  /** 对比结果记录中自动比对结果的提交动作（默认「自动比对」；人工复核新增演员为「人工比对」） */
  compareAction?: string
  /** 对比结果记录中的描述（默认使用 autoRemark；人工比对可自定义） */
  compareDetail?: string
  /** 对比结果记录中的操作人（默认「系统」） */
  compareOperator?: string
  /** 是否已读（点击该演员 tab 后标记；当前素材下所有演员 tab 都已读，素材才算已读） */
  read?: boolean
  /** 是否已解除与当前素材的绑定（保留历史详情，仍参与素材综合状态计算） */
  unbound?: boolean
  /** 解除绑定时间 */
  unboundAt?: string
}

/**
 * 素材核验任务：一个素材一条任务，任务下每个绑定演员各有一份对比详情。
 */
export interface MaterialVerifyTask {
  id: string
  /** 关联素材 ID */
  materialId: string
  /** 素材名称 */
  materialName: string
  /** 素材封面 */
  materialThumb?: string
  /** 素材视频地址 */
  materialUrl?: string
  /** 素材时长(秒) */
  duration?: number
  /** 批次编号 */
  batchCode?: string
  /** 批次名称 */
  batchName?: string
  /** 提交人 */
  submitter: string
  /** 提交时间 */
  submitTime: string
  /** 优先级 */
  priority: ActorVerifyPriority
  /** 任务综合状态（由全部演员详情聚合，已解除绑定的历史详情仍参与计算） */
  status: ActorVerifyStatus
  /** 人员对比详情 */
  records: ActorVerifyRecord[]
}

/** 按优先级聚合素材任务综合状态：核验中 > 不一致 > 疑似不符 > 一致 */
export function aggregateMaterialVerifyStatus(
  records: Pick<ActorVerifyRecord, 'status'>[],
): ActorVerifyStatus {
  if (records.some((r) => r.status === 'VERIFYING')) return 'VERIFYING'
  if (records.some((r) => r.status === 'INCONSISTENT')) return 'INCONSISTENT'
  if (records.some((r) => r.status === 'REJECTED')) return 'REJECTED'
  return 'PASSED'
}

/** 档案查询条件 */
export interface ActorProfileQuery {
  /** 姓名 / 手机号 模糊匹配 */
  keyword?: string
}

/** 核验查询条件 */
export interface ActorVerifyQuery {
  /** 演员姓名 模糊匹配 */
  keyword?: string
  verifyType?: string
  status?: ActorVerifyStatus
  submitter?: string
  priority?: ActorVerifyPriority
}

/** 核验提交参数 */
export interface ActorVerifyPayload {
  id: string
  /** 核验结论 */
  status: ActorVerifyStatus
  /** 核验人 */
  verifier: string
  /** 核验意见 */
  remark: string
  /** 更新素材对应演员(可多选，非必填) */
  updatedActors?: string[]
}
