// 演员管理 — 类型定义
// 覆盖「档案管理」(演员基础档案)与「核验管理」(资质 / 身份 / 合约核验)两部分

/** 演员核验状态 */
export type ActorVerifyStatus =
  | 'PENDING' // 待核验
  | 'VERIFYING' // 核验中
  | 'PASSED' // 已通过
  | 'REJECTED' // 已驳回

/** 核验优先级 */
export type ActorVerifyPriority = 'HIGH' | 'NORMAL'

export const ACTOR_VERIFY_STATUS_MAP: Record<
  ActorVerifyStatus,
  { text: string; color: string }
> = {
  PENDING: { text: '待核验', color: 'orange' },
  VERIFYING: { text: '核验中', color: 'arcoblue' },
  PASSED: { text: '已通过', color: 'green' },
  REJECTED: { text: '已驳回', color: 'red' },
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
  /** 艺名 */
  stageName: string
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
}

/** 档案查询条件 */
export interface ActorProfileQuery {
  /** 姓名 / 艺名 / 手机号 模糊匹配 */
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
}
