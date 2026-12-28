import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import dayjs from 'dayjs'
import {
  aggregateMaterialVerifyStatus,
  type ActorProfile,
  type ActorProfileQuery,
  type ActorVerifyConclusion,
  type ActorVerifyLog,
  type ActorVerifyPayload,
  type ActorVerifyQuery,
  type ActorVerifyRecord,
  type MaterialVerifyTask,
} from '@/types/actor'
import { generateMockActorProfiles, generateMockActorVerifyTasks } from '@/mock/actor'

/**
 * 附件原始文件仓库(按附件 ID 存)。
 * 放在 store 外部:File 不可序列化,{...profile} 浅拷贝 / JSON.stringify 会让它退化成 {},
 * 而 profiles 是要导出 CSV、将来要送后端的业务数据。
 */
const attachmentFiles = new Map<string, File>()

export const useActorStore = defineStore('actor', () => {
  // State
  const profiles = ref<ActorProfile[]>([])
  /** 核验任务：一个素材一条任务，任务下 records 为各绑定演员的对比详情 */
  const verifyTasks = ref<MaterialVerifyTask[]>([])
  const initialized = ref(false)

  // Getters
  /** 核验任务统计(按素材任务综合状态) */
  const verifyRecordCount = computed(() => {
    const map = {
      VERIFYING: 0,
      PASSED: 0,
      INCONSISTENT: 0,
      REJECTED: 0,
    } as Record<string, number>
    for (const t of verifyTasks.value) {
      map[t.status] = (map[t.status] ?? 0) + 1
    }
    return map
  })

  /** 待处理任务(核验中 + 不一致 + 疑似不符) */
  const pendingVerifyCount = computed(
    () =>
      verifyRecordCount.value.VERIFYING +
      verifyRecordCount.value.INCONSISTENT +
      verifyRecordCount.value.REJECTED,
  )

  /** 核验批次(按批次编号归集素材任务) */
  const verifyBatches = computed(() => {
    const map = new Map<string, { code: string; name: string; count: number }>()
    for (const t of verifyTasks.value) {
      if (!t.batchCode) continue
      const cur = map.get(t.batchCode)
      if (cur) cur.count += 1
      else map.set(t.batchCode, { code: t.batchCode, name: t.batchName ?? t.batchCode, count: 1 })
    }
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code))
  })

  /** 载入种子数据 */
  function init() {
    if (initialized.value) return
    const list = generateMockActorProfiles()
    profiles.value = list
    verifyTasks.value = generateMockActorVerifyTasks(list)
    initialized.value = true
  }

  /** 按查询条件过滤演员档案(姓名 / 手机号 模糊匹配) */
  function filterProfiles(query: ActorProfileQuery): ActorProfile[] {
    let list = profiles.value

    if (query.keyword) {
      const kw = query.keyword.trim().toLowerCase()
      if (kw) {
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(kw) ||
            p.phone.includes(kw),
        )
      }
    }
    // 签约日期倒序
    return [...list].sort((a, b) => (a.signDate < b.signDate ? 1 : -1))
  }

  /** 查找演员对比详情所属的素材任务 */
  function findVerifyRecord(id: string): { task: MaterialVerifyTask; record: ActorVerifyRecord } | null {
    for (const task of verifyTasks.value) {
      const record = task.records.find((r) => r.id === id)
      if (record) return { task, record }
    }
    return null
  }

  /** 按全部演员详情重新聚合素材任务综合状态（已解除绑定的历史详情仍参与计算） */
  function refreshTaskStatus(task: MaterialVerifyTask) {
    task.status = aggregateMaterialVerifyStatus(task.records)
  }

  /** 按查询条件过滤核验详情（保留兼容查询） */
  function filterVerifyRecords(query: ActorVerifyQuery): ActorVerifyRecord[] {
    let list = verifyTasks.value.flatMap((t) => t.records)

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
   * 新增素材核验任务。
   * 幂等:同一 materialId 已存在任务时不再新增,直接返回既有任务。
   */
  function addVerifyTask(task: MaterialVerifyTask): MaterialVerifyTask {
    const exist = verifyTasks.value.find((t) => t.materialId === task.materialId)
    if (exist) return exist
    verifyTasks.value.unshift(task)
    return task
  }

  /** 标记演员对比详情已读（点击对应演员 tab 时触发） */
  function markVerifyRecordRead(id: string) {
    const found = findVerifyRecord(id)
    if (!found) return
    if (!found.record.read) found.record.read = true
  }

  /**
   * 更新演员对比详情。
   * 原地改字段而不是替换数组元素 —— 页面持有的记录引用要能跟着一起变。
   */
  function updateVerifyRecord(id: string, patch: Partial<ActorVerifyRecord>) {
    const found = findVerifyRecord(id)
    if (!found) return
    Object.assign(found.record, patch)
    refreshTaskStatus(found.task)
  }

  /** 人工复核:写入当前演员的结论并标记结论来源为人工 */
  function reviewVerify(
    id: string,
    status: ActorVerifyPayload['status'],
    remark: string,
    verifier: string,
    conclusion: ActorVerifyConclusion = 'MANUAL',
    updatedActors: string[] = [],
  ) {
    const found = findVerifyRecord(id)
    if (!found) return
    const { record } = found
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
    const found = findVerifyRecord(id)
    if (!found) return
    const { record } = found
    const log: ActorVerifyLog = {
      id: `log_${Date.now()}_${(record.resultLogs?.length ?? 0) + 1}`,
      kind: 'REVOKE',
      action: '重新审核',
      operator: '王春雷',
      time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      status: record.autoStatus ?? record.status,
      detail: '重新审核人工结论，待重新提交人工复核',
    }
    updateVerifyRecord(id, {
      status: record.autoStatus ?? record.status,
      remark: record.autoRemark ?? '',
      verifier: '',
      verifyTime: '',
      conclusion: 'AUTO',
      updatedActors: [],
      reopened: true,
      resultLogs: [...(record.resultLogs ?? []), log],
    })
  }

  /**
   * 同步素材任务的绑定演员：
   * - 不再绑定的演员保留其对比详情，仅标记 unbound；
   * - 新绑定演员由调用方生成对比详情后传入 newRecords 追加；
   * - 任务综合状态按全部演员详情重新聚合（已解除绑定的历史详情仍参与）
   */
  function syncTaskActors(
    taskId: string,
    actorNames: string[],
    newRecords: ActorVerifyRecord[] = [],
  ) {
    const task = verifyTasks.value.find((t) => t.id === taskId)
    if (!task) return
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss')
    const keep = new Set(actorNames)
    for (const record of task.records) {
      if (!record.unbound && !keep.has(record.actorName)) {
        record.unbound = true
        record.unboundAt = now
      }
    }
    for (const record of newRecords) {
      if (!task.records.some((r) => !r.unbound && r.actorName === record.actorName)) {
        task.records.push(record)
      }
    }
    refreshTaskStatus(task)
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
    const found = findVerifyRecord(payload.id)
    if (!found) return
    const { record } = found

    record.status = payload.status
    record.verifier = payload.verifier
    record.remark = payload.remark
    record.conclusion = 'MANUAL'
    record.verifyTime = dayjs().format('YYYY-MM-DD HH:mm:ss')
    refreshTaskStatus(found.task)
  }

  return {
    profiles,
    verifyTasks,
    initialized,
    verifyRecordCount,
    pendingVerifyCount,
    verifyBatches,
    init,
    filterProfiles,
    filterVerifyRecords,
    addVerifyTask,
    markVerifyRecordRead,
    updateVerifyRecord,
    reviewVerify,
    revokeVerifyConclusion,
    syncTaskActors,
    saveProfile,
    putAttachmentFile,
    getAttachmentFile,
    deleteAttachmentFile,
    submitVerify,
  }
})
