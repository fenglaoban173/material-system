// 演员管理 — Mock 数据
// 生成演员档案与核验记录,使用固定种子的伪随机数,保证每次刷新数据一致。

import dayjs from 'dayjs'
import { FACE_MATCH_ENGINE } from './face-match'
import {
  ACTOR_VERIFY_TARGET_MAP,
  ACTOR_VERIFY_TYPE_LIST,
  type ActorAttachment,
  type ActorProfile,
  type ActorVerifyPriority,
  type ActorVerifyRecord,
  type ActorVerifyStatus,
  type FaceKeyFrame,
  type FaceMatchResult,
} from '@/types/actor'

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

/** 演员基础信息(姓名 / 性别 / 艺名 / 公开人像) */
interface ActorSeed {
  name: string
  stageName: string
  gender: '男' | '女'
  /** Unsplash 公开人像照片 ID(演示用;正式环境应换成自有 CDN / 对象存储) */
  photo: string
}

/**
 * 生成头像地址。
 * Unsplash 允许按宽高裁剪出图,这里要 4:5 竖版,卡片封面再用 object-fit 裁成横幅。
 */
function portraitUrl(photo: string): string {
  return `https://images.unsplash.com/photo-${photo}?w=600&h=750&fit=crop&q=80`
}

const ACTOR_SEEDS: ActorSeed[] = [
  { name: '陈昊然', stageName: '昊然', gender: '男', photo: '1542909168-82c3e7fdca5c' },
  { name: '李牧之', stageName: '牧之', gender: '男', photo: '1600180758890-6b94519a8ba6' },
  { name: '周砚青', stageName: '砚青', gender: '男', photo: '1519085360753-af0119f7cbe7' },
  { name: '王亦辰', stageName: '亦辰', gender: '男', photo: '1500648767791-00dcc994a43e' },
  { name: '张牧野', stageName: '牧野', gender: '男', photo: '1595152772835-219674b2a8a6' },
  { name: '顾北辰', stageName: '北辰', gender: '男', photo: '1607346256330-dee7af15f7c5' },
  { name: '赵屿', stageName: '屿', gender: '男', photo: '1552374196-c4e7ffc6e126' },
  { name: '郑霖', stageName: '霖', gender: '男', photo: '1507003211169-0a1dd7228f2d' },
  { name: '孙博衍', stageName: '博衍', gender: '男', photo: '1618077360395-f3068be8e001' },
  { name: '秦朗', stageName: '朗', gender: '男', photo: '1492562080023-ab3db95bfbce' },
  { name: '何斯年', stageName: '斯年', gender: '男', photo: '1568602471122-7832951cc4c5' },
  { name: '林渡', stageName: '渡', gender: '男', photo: '1610216705422-caa3fcb6d158' },
  { name: '苏晚棠', stageName: '晚棠', gender: '女', photo: '1488426862026-3ee34a7d66df' },
  { name: '林知微', stageName: '知微', gender: '女', photo: '1512316609839-ce289d3eba0a' },
  { name: '沈青禾', stageName: '青禾', gender: '女', photo: '1601412436009-d964bd02edbc' },
  { name: '徐念安', stageName: '念安', gender: '女', photo: '1592621385612-4d7129426394' },
  { name: '江疏影', stageName: '疏影', gender: '女', photo: '1438761681033-6461ffad8d80' },
  { name: '温以宁', stageName: '以宁', gender: '女', photo: '1524504388940-b1c1722653e1' },
  { name: '柳依然', stageName: '依然', gender: '女', photo: '1494790108377-be9c29b29330' },
  { name: '顾南栀', stageName: '南栀', gender: '女', photo: '1573497019940-1c28c88b4f3e' },
  { name: '许清欢', stageName: '清欢', gender: '女', photo: '1546961329-78bef0414d7c' },
  { name: '陆听澜', stageName: '听澜', gender: '女', photo: '1544005313-94ddf0286df2' },
  { name: '宋语汐', stageName: '语汐', gender: '女', photo: '1531123897727-8f129e1688ce' },
]

/** 提交人(演员经纪 / 商务) */
const SUBMITTERS = ['王春雷', '李经理', '张经理', '陈经理', '赵总监', '何总监', '梁总']


/** 核验批次编号 */
export const BATCH_CODES = [
  'PS-261218-03',
  'PS-261222-01',
  'PS-261225-02',
]

/** 核验批次名称 */
export const BATCH_NAMES = ['冬季上新·口播组', '年货节·场景组', '新春代言·直播组']

/**
 * 生成演员的演示附件。
 * 约 60% 是链接型(网盘链接转存),约 40% 是本地文件型。
 * 本地文件型只带元信息、不放原始文件进仓库 —— 下载/预览时正好演示
 * 「演示数据没有原文件」的兜底分支。
 */
function buildMockAttachments(
  index: number,
  actorName: string,
  attRandom: () => number,
): ActorAttachment[] {
  const count = Math.floor(attRandom() * 3)
  const list: ActorAttachment[] = []

  for (let j = 0; j < count; j++) {
    const isLink = attRandom() > 0.4
    list.push({
      id: `att_mock_${String(index + 1).padStart(4, '0')}_${j}`,
      name: isLink ? `${actorName}-演艺合同.pdf` : `${actorName}-身份证正面.jpg`,
      size: isLink ? 0 : Math.floor(attRandom() * 1_800_000) + 300_000,
      type: isLink ? '' : 'image/jpeg',
      ext: isLink ? '.pdf' : '.jpg',
      source: isLink ? 'link' : 'upload',
      link: isLink
        ? `https://pan.baidu.com/s/actor-${String(index + 1).padStart(4, '0')}-contract.pdf`
        : undefined,
      createdAt: dayjs()
        .subtract(Math.floor(attRandom() * 60), 'day')
        .format('YYYY-MM-DD HH:mm:ss'),
    })
  }

  return list
}

/** 生成演员档案 */
export function generateMockActorProfiles(count = ACTOR_SEEDS.length): ActorProfile[] {
  const random = mulberry32(20261224)
  // 附件用独立种子,避免打乱 birthYear / idCard / phone / signDate 的随机序列
  const attRandom = mulberry32(20261226)

  return ACTOR_SEEDS.slice(0, count).map((seed, index) => {
    const birthYear = 1988 + Math.floor(random() * 16)
    const birthMonth = 1 + Math.floor(random() * 12)
    const birthDay = 1 + Math.floor(random() * 28)
    const idTail = String(Math.floor(random() * 9000) + 1000)

    // 签约日期在过去一年内,截止日期为签约后 1~3 年
    const signDate = dayjs().subtract(Math.floor(random() * 360) + 30, 'day')
    const endDate = signDate.add(Math.floor(random() * 3) + 1, 'year').subtract(1, 'day')

    return {
      id: `actor_${String(index + 1).padStart(4, '0')}`,
      name: seed.name,
      stageName: seed.stageName,
      gender: seed.gender,
      birthDate: `${birthYear}-${String(birthMonth).padStart(2, '0')}-${String(birthDay).padStart(2, '0')}`,
      idCard: `11010119${birthYear}${String(birthMonth).padStart(2, '0')}${String(birthDay).padStart(2, '0')}${idTail}`,
      phone: `13${Math.floor(random() * 9) + 1}${String(Math.floor(random() * 900000000)).padStart(9, '0')}`,
      email: `${seed.stageName}@yg-times.cn`,
      signDate: signDate.format('YYYY-MM-DD'),
      endDate: endDate.format('YYYY-MM-DD'),
      avatar: portraitUrl(seed.photo),
      remark: '',
      attachments: buildMockAttachments(index, seed.name, attRandom),
      updatedAt: dayjs()
        .subtract(Math.floor(random() * 60), 'day')
        .format('YYYY-MM-DD HH:mm:ss'),
    }
  })
}

/** 演示记录的默认素材时长(秒): 224 秒 = 03:44, 关键帧落在 00:56 / 01:52 / 02:48 */
const DEMO_MATCH_DURATION = 224

/**
 * 为已出结论的演示记录补充稳定的比对关键帧,
 * 避免初始队列里的记录因没有 match 而缺失关键帧时间轴与演示画面。
 * 核验中记录尚未生成结果,保持无关键帧状态。
 */
function buildDemoMatch(
  status: ActorVerifyStatus,
  index: number,
  finishedAt: string,
): FaceMatchResult | undefined {
  if (status === 'VERIFYING') return undefined

  const scores =
    status === 'PASSED'
      ? [0.86, 0.9, 0.88]
      : status === 'INCONSISTENT'
        ? [0.7, 0.66, 0.63]
        : [0.38, 0.42, 0.35]

  const keyframes: FaceKeyFrame[] = scores.map((score, i) => {
    const matched = score >= 0.82
    return {
      at: (DEMO_MATCH_DURATION / 4) * (i + 1),
      score,
      faceDetected: true,
      box: {
        x: 38 + ((index * 3 + i * 5) % 10),
        y: 24 + ((index * 2 + i * 3) % 8),
        width: 22,
        height: 30,
      },
      label: matched ? '与参考一致' : '未匹配参考照',
    }
  })

  return {
    score: Math.max(...scores),
    faceDetected: true,
    sampled: 30,
    faces: 3,
    keyframes,
    engine: FACE_MATCH_ENGINE,
    finishedAt,
  }
}

/** 生成核验记录 */
export function generateMockActorVerifyRecords(
  profiles: ActorProfile[],
  count = 34,
): ActorVerifyRecord[] {
  const random = mulberry32(20261225)
  const records: ActorVerifyRecord[] = []

  for (let i = 0; i < count; i++) {
    const actor = profiles[Math.floor(random() * profiles.length)]
    const verifyType = ACTOR_VERIFY_TYPE_LIST[Math.floor(random() * ACTOR_VERIFY_TYPE_LIST.length)]

    const mod = i % 10
    const status: ActorVerifyStatus =
      mod === 1 || mod === 6
        ? 'VERIFYING'
        : mod === 3 || mod === 8
          ? 'INCONSISTENT'
          : mod === 4 || mod === 9
            ? 'REJECTED'
            : 'PASSED'

    const priority: ActorVerifyPriority = i % 7 === 3 ? 'HIGH' : 'NORMAL'
    const submitTime = dayjs()
      .subtract(Math.floor(random() * 30), 'day')
      .subtract(Math.floor(random() * 24), 'hour')
      .format('YYYY-MM-DD HH:mm:ss')

    const remark =
      status === 'PASSED'
        ? '关键帧画面清晰,与报备参考照一致'
        : status === 'INCONSISTENT'
          ? '关键帧画面与报备参考照不一致,需人工复核'
          : status === 'REJECTED'
            ? '关键帧画面与报备参考照疑似不符,需人工复核'
            : '核验任务处理中'

    records.push({
      id: `verify_${String(i + 1).padStart(4, '0')}`,
      actorId: actor.id,
      actorName: actor.name,
      verifyType,
      target: ACTOR_VERIFY_TARGET_MAP[verifyType][0],
      status,
      priority,
      submitter: SUBMITTERS[Math.floor(random() * SUBMITTERS.length)],
      submitTime,
      verifier: '',
      verifyTime: '',
      remark,
      attachment: `${actor.name}-${verifyType}.pdf`,
      // 老的证件类核验记录:手动发起、无素材关联
      trigger: 'DOCUMENT',
      // 自动核验结果,初始均未经过人工复核
      conclusion: 'AUTO',
      autoStatus: status,
      autoRemark: remark,
      reopened: false,
      photoUrl: actor.avatar,
      reportRole: '素材出镜',
      reportLocked: true,
      batchCode: BATCH_CODES[i % BATCH_CODES.length],
      batchName: BATCH_NAMES[i % BATCH_CODES.length],
      duration: status === 'VERIFYING' ? undefined : DEMO_MATCH_DURATION,
      match: buildDemoMatch(status, i, submitTime),
    })
  }

  return records
}
