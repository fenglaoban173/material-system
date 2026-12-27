import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import dayjs from 'dayjs'
import {
  type ActorProfile,
  type ActorProfileQuery,
  type ActorVerifyConclusion,
  type ActorVerifyLog,
  type ActorVerifyPayload,
  type ActorVerifyQuery,
  type ActorVerifyRecord,
} from '@/types/actor'
import { generateMockActorProfiles, generateMockActorVerifyRecords } from '@/mock/actor'

/**
 * 附件原始文件仓库(按附件 ID 存)。
 * 放在 store 外部:File 不可序列化,{...profile} 浅拷贝 / JSON.stringify 会让它退化成 {},
 * 而 profiles 是要导出 CSV、将来要送后端的业务数据。
 */
const attachmentFiles = new Map<string, File>()

export const useActorStore = defineStore('actor', () => {
  // State
  const profiles = ref<ActorProfile[]>([])
  const verifyRecords = ref<ActorVerifyRecord[]>([])
  const initialized = ref(false)

  // Getters
  /** 核验记录统计(按核验状态) */
  const verifyRecordCount = computed(() => {
    const map = {
      VERIFYING: 0,
      PASSED: 0,
      INCONSISTENT: 0,
      REJECTED: 0,
    } as Record<string, number>
    for (const r of verifyRecords.value) {
      map[r.status] = (map[r.status] ?? 0) + 1
    }
    return map
  })

  /** 待处理(核验中 + 不一致 + 疑似不符，后两者需要人工复核) */
  const pendingVerifyCount = computed(
    () =>
      verifyRecordCount.value.VERIFYING +
      verifyRecordCount.value.INCONSISTENT +
      verifyRecordCount.value.REJECTED,
  )

  /** 核验批次(按批次编号归集) */
  const verifyBatches = computed(() => {
    const map = new Map<string, { code: string; name: string; count: number }>()
    for (const r of verifyRecords.value) {
      if (!r.batchCode) continue
      const cur = map.get(r.batchCode)
      if (cur) cur.count += 1
      else map.set(r.batchCode, { code: r.batchCode, name: r.batchName ?? r.batchCode, count: 1 })
    }
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code))
  })

  /** 载入种子数据 */
  function init() {
    if (initialized.value) return
    const list = generateMockActorProfiles()
    profiles.value = list
    verifyRecords.value = generateMockActorVerifyRecords(list)
    initialized.value = true
  }

  /** 按查询条件过滤演员档案(姓名 / 艺名 / 手机号 模糊匹配) */
  function filterProfiles(query: ActorProfileQuery): ActorProfile[] {
    let list = profiles.value

    if (query.keyword) {
      const kw = query.keyword.trim().toLowerCase()
      if (kw) {
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(kw) ||
            p.stageName.toLowerCase().includes(kw) ||
            p.phone.includes(kw),
        )
      }
    }
    // 签约日期倒序
    return [...list].sort((a, b) => (a.signDate < b.signDate ? 1 : -1))
  }

  /** 按查询条件过滤核验记录 */
  function filterVerifyRecords(query: ActorVerifyQuery): ActorVerifyRecord[] {
    let list = verifyRecords.value

    if (query.keyword) {
      const kw = query.keyword.trim().toLowerCase()
      if (kw) list = list.filter((r) => r.actorName.toLowerCase().includes(kw))
    }
    if (query.verifyType) list = list.filter((r) => r.verifyType === query.verifyType)
    if (query.status) list = list.filter((r) => r.status === query.status)
    if (query.submitter) list = list.filter((r) => r.submitter === query.submitter)
    if (query.priority) list = list.filter((r) => r.priority === query.priority)

    // 提交时间倒序
    return [...list].sort((a, b) => (a.submitTime < b.submitTime ? 1 : -1))
  }

  /**
   * 新增核验记录。
   * 幂等:同一 (素材, 演员) 已存在记录时不再新增,直接返回既有记录。
   */
  function addVerifyRecord(record: ActorVerifyRecord): ActorVerifyRecord {
    if (record.materialId) {
      const exist = verifyRecords.value.find(
        (r) => r.materialId === record.materialId && r.actorId === record.actorId,
      )
      if (exist) return exist
    }
    verifyRecords.value.unshift(record)
    return record
  }

  /**
   * 更新核验记录。
   * 原地改字段而不是替换数组元素 —— 页面持有的记录引用要能跟着一起变,
   * 否则撤销结论后详情面板还显示着旧结论。
   */
  function updateVerifyRecord(id: string, patch: Partial<ActorVerifyRecord>) {
    const record = verifyRecords.value.find((r) => r.id === id)
    if (!record) return
    Object.assign(record, patch)
  }

  /** 人工复核:写入结论并标记结论来源为人工 */
  function reviewVerify(
    id: string,
    status: ActorVerifyPayload['status'],
    remark: string,
    verifier: string,
    conclusion: ActorVerifyConclusion = 'MANUAL',
    updatedActors: string[] = [],
  ) {
    const record = verifyRecords.value.find((r) => r.id === id)
    if (!record) return
    const verifyTime = dayjs().format('YYYY-MM-DD HH:mm:ss')
    const log: ActorVerifyLog = {
      id: `log_${Date.now()}_${(record.resultLogs?.length ?? 0) + 1}`,
      kind: 'MANUAL',
      action: '提交人工复核',
      operator: verifier,
      time: verifyTime,
      status,
      detail: remark,
      updatedActors: updatedActors.length ? [...updatedActors] : undefined,
    }
    updateVerifyRecord(id, {
      status,
      remark,
      verifier,
      conclusion,
      updatedActors,
      verifyTime,
      reopened: false,
      resultLogs: [...(record.resultLogs ?? []), log],
    })
  }

  /** 撤销人工结论:回退到自动核验结果 */
  function revokeVerifyConclusion(id: string) {
    const record = verifyRecords.value.find((r) => r.id === id)
    if (!record) return
    const log: ActorVerifyLog = {
      id: `log_${Date.now()}_${(record.resultLogs?.length ?? 0) + 1}`,
      kind: 'REVOKE',
      action: '撤销人工结论',
      operator: '王春雷',
      time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      status: record.autoStatus ?? record.status,
      detail: '撤销人工复核结论，回退为自动核验结果',
    }
    updateVerifyRecord(id, {
      status: record.autoStatus ?? record.status,
      remark: record.autoRemark ?? '',
      verifier: '',
      verifyTime: '',
      conclusion: 'AUTO',
      updatedActors: [],
      reopened: false,
      resultLogs: [...(record.resultLogs ?? []), log],
    })
  }

  /** 新增 / 编辑演员档案 */
  function saveProfile(profile: ActorProfile) {
    const next = { ...profile, updatedAt: dayjs().format('YYYY-MM-DD HH:mm:ss') }
    const index = profiles.value.findIndex((p) => p.id === next.id)
    if (index >= 0) {
      // 被移除的附件同步释放原始文件
      const prev = profiles.value[index]
      const kept = new Set((next.attachments ?? []).map((a) => a.id))
      for (const a of prev.attachments ?? []) {
        if (!kept.has(a.id)) attachmentFiles.delete(a.id)
      }
      profiles.value.splice(index, 1, next)
    } else {
      profiles.value.unshift(next)
    }
    return next
  }

  /** 登记附件原始文件 */
  function putAttachmentFile(id: string, file: File) {
    attachmentFiles.set(id, file)
  }

  /** 读取附件原始文件(演示数据没有原文件时返回 undefined) */
  function getAttachmentFile(id: string): File | undefined {
    return attachmentFiles.get(id)
  }

  /** 释放附件原始文件(演示数据无原文件时为空操作) */
  function deleteAttachmentFile(id: string) {
    attachmentFiles.delete(id)
  }

  /** 提交核验结论 */
  function submitVerify(payload: ActorVerifyPayload) {
    const record = verifyRecords.value.find((r) => r.id === payload.id)
    if (!record) return

    record.status = payload.status
    record.verifier = payload.verifier
    record.remark = payload.remark
    record.conclusion = 'MANUAL'
    record.verifyTime = dayjs().format('YYYY-MM-DD HH:mm:ss')
  }

  return {
    profiles,
    verifyRecords,
    initialized,
    verifyRecordCount,
    pendingVerifyCount,
    verifyBatches,
    init,
    filterProfiles,
    filterVerifyRecords,
    addVerifyRecord,
    updateVerifyRecord,
    reviewVerify,
    revokeVerifyConclusion,
    saveProfile,
    putAttachmentFile,
    getAttachmentFile,
    deleteAttachmentFile,
    submitVerify,
  }
})
