<template>
  <div class="actor-verify-page">
    <!-- 顶部:批次 + 操作 -->
    <div class="page-head">
      <div class="head-left">
        <h2 class="page-title">核验队列</h2>
      </div>
          </div>

    <div class="workbench">
      <!-- 左:核验队列 -->
      <aside class="queue-panel">
        <div class="queue-head">
          <span class="queue-title">素材列表</span>
          <a-tag color="arcoblue" size="small">{{ queueTasks.length }} 条</a-tag>
        </div>

        <a-input
          v-model="actorKeyword"
          class="queue-search"
          placeholder="搜索素材名称或者演员名称"
          allow-clear
          size="small"
        >
          <template #prefix><icon-search /></template>
        </a-input>

        <div class="queue-tabs">
          <button
            v-for="tab in TABS"
            :key="tab.key"
            type="button"
            class="qt"
            :class="{ active: activeTab === tab.key }"
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
            <span class="qt-count">{{ tabCount(tab.key) }}</span>
          </button>
        </div>

        <div class="queue-list">
          <button
            v-for="task in queueTasks"
            :key="task.id"
            type="button"
            class="qi"
            :class="{ active: currentTask?.id === task.id }"
            @click="selectTask(task, '', true)"
          >
            <div class="qi-body">
              <div class="qi-name" :title="task.materialName">{{ task.materialName }}</div>
              <div class="qi-created">提交于 {{ createTimeText(task.submitTime) }}</div>
            </div>
            <a-tag
              size="small"
              :color="isTaskRead(task) ? 'gray' : 'arcoblue'"
              class="qi-status"
            >
              {{ isTaskRead(task) ? '已读' : '未读' }}
            </a-tag>
          </button>

          <div v-if="!queueTasks.length" class="queue-empty">
            <IconSafe />
            <div>该批次暂无核验任务</div>
          </div>
        </div>
      </aside>

      <!-- 中:核验详情 -->
      <section class="detail-panel">
        <template v-if="currentRecord">
          <div class="detail-head">
            <div class="dh-title-row">
              <div class="dh-title-left">
                <span class="dh-material-name" :title="materialDisplayName">{{ materialDisplayName }}</span>
                <span class="dh-submit-time">
                  <icon-calendar />
                  提交于 {{ shortTime(currentTask?.submitTime ?? currentRecord.submitTime) }}
                </span>
              </div>
              <div class="dh-actions">
                <a-button size="small" @click="openSourceModal">
                  <template #icon><IconPlayArrow /></template>
                  查看原片
                </a-button>
              </div>
            </div>

            <!-- 同一素材下按绑定演员切换对比详情 -->
            <div v-if="currentTask" class="actor-tabs">
              <button
                v-for="rec in currentTask.records"
                :key="rec.id"
                type="button"
                class="actor-tab"
                :class="{
                  active: currentRecord?.id === rec.id,
                  unbound: rec.unbound,
                  [`is-${rec.status}`]: !rec.unbound,
                }"
                @click="selectActor(rec)"
              >
                <img
                  v-if="rec.photoUrl"
                  class="at-avatar"
                  :src="rec.photoUrl"
                  :alt="rec.actorName"
                />
                <span class="at-main">
                  <span class="at-name">{{ rec.actorName }}</span>
                  <span class="at-status">
                    {{ rec.unbound ? '已解除绑定' : actorVerifyStatusText(rec.status) }}
                  </span>
                </span>
              </button>
            </div>
          </div>

          <!-- 双栏比对 -->
          <div class="compare">
            <div class="cmp-cell">
              <div class="cmp-title">
                报备参考照
                <span class="cmp-tag">已锁定</span>
              </div>
              <div class="cmp-frame cmp-frame-ref">
                <img v-if="currentRecord.photoUrl" :src="currentRecord.photoUrl" alt="报备参考照" />
                <div v-else class="cmp-empty">暂无参考照</div>
              </div>
              <div class="cmp-caption">
                <span>{{ currentRecord.actorName }}</span>
                <span class="cmp-ok">
                  <icon-check-circle />
                  已核验
                </span>
              </div>
            </div>

            <div class="cmp-cell">
              <div class="cmp-title">
                <span class="cmp-name" :title="materialDisplayName">{{ materialDisplayName }}</span>
                <template v-if="!isManualCompare">
                  <span v-if="activeKeyframe" class="cmp-tag">关键帧 {{ formatClock(activeKeyframe.at) }}</span>
                </template>
              </div>
              <div class="cmp-frame cmp-frame-shot" :class="{ 'is-video': isManualCompare }">
                <!-- 人工复核新增演员：无关键帧数据，右侧直接播放原视频（图片素材回退素材原图） -->
                <template v-if="isManualCompare">
                  <video
                    v-if="currentRecord.materialUrl"
                    :src="currentRecord.materialUrl"
                    controls
                    playsinline
                    preload="metadata"
                    class="compare-video"
                  />
                  <img
                    v-else-if="currentRecord.materialThumb"
                    :src="currentRecord.materialThumb"
                    alt="素材画面"
                    class="compare-original-img"
                  />
                  <div v-else class="cmp-empty">暂无素材内容</div>
                </template>
                <template v-else-if="frameImage">
                  <div class="shot-holder">
                    <img :src="frameImage" alt="素材出镜画面" />
                    <!-- 人脸检测框:相对图片本身定位,不受留白影响 -->
                    <div
                      v-if="activeKeyframe?.box"
                      class="face-box"
                      :class="{ matched: isFrameMatched }"
                      :style="faceBoxStyle"
                    >
                      <span class="face-box-label">{{ activeKeyframe.label }}</span>
                    </div>
                  </div>
                </template>
                <div v-else class="cmp-empty">暂无素材画面</div>
              </div>
              <!-- 占位行：与左侧说明文字等高，保证左右两个矩形尺寸完全一致 -->
              <div class="cmp-caption" aria-hidden="true"></div>
            </div>
          </div>

          <!-- 关键帧时间轴 -->
          <div v-if="keyframes.length" class="timeline">
            <div class="tl-head">
              <span class="tl-title">素材关键帧</span>
              <span class="tl-hint">点击时间点切换画面 · 共 {{ keyframes.length }} 个</span>
            </div>
            <div class="tl-track">
              <button
                v-for="(kf, i) in keyframes"
                :key="kf.at"
                type="button"
                class="tl-dot"
                :class="{ active: i === activeKeyframeIndex, matched: kf.score >= FACE_MATCH_PASS_THRESHOLD }"
                :style="{ left: `${keyframeLeft(kf.at)}%` }"
                @click="activeKeyframeIndex = i"
              >
                <span class="tl-time">{{ formatClock(kf.at) }}</span>
              </button>
            </div>
          </div>

          <!-- 对比结果记录：自动比对结果与每次人工复核操作按时间追加，不覆盖 -->
          <section class="result-records">
            <div class="rr-head">
              <span class="rr-title">对比结果记录</span>
              <span class="rr-count">共 {{ resultRecords.length }} 条 · 历史记录不覆盖</span>
            </div>
            <div class="rr-list">
              <article
                v-for="(log, idx) in resultRecords"
                :key="log.id"
                class="rr-item"
                :class="logStatusTone(log.status)"
              >
                <span class="rr-index">{{ String(idx + 1).padStart(2, '0') }}</span>
                <div class="rr-content">
                  <div class="rr-headline">
                    <span class="rr-status-tag">{{ actorVerifyStatusText(log.status) }}</span>
                    <span class="rr-kind">{{ logKindText(log.kind) }}</span>
                  </div>
                  <div class="rr-detail">{{ log.detail }}</div>
                  <div class="rr-meta">
                    <span>用户名称：{{ log.operator }}</span>
                    <span>提交时间：{{ log.time }}</span>
                    <span>提交动作：{{ log.action }}</span>
                  </div>
                  <div v-if="log.updatedActors?.length" class="rr-actors">
                    更新素材对应演员：{{ log.updatedActors.join('、') }}
                  </div>
                </div>
              </article>
            </div>
          </section>
        </template>

        <div v-else class="detail-empty">
          <IconSafe />
          <div>从左侧队列选择一条素材开始核验</div>
        </div>
      </section>

      <!-- 右:人工复核 -->
      <aside class="review-panel">
        <div class="rp-head">
          <span class="rp-title">
            <icon-safe />
            人工复核
            <span v-if="currentRecord" class="rp-actor">· {{ currentRecord.actorName }}</span>
          </span>
          <a-tag v-if="currentRecord?.unbound" color="gray" size="small">已解除绑定</a-tag>
          <a-tag v-else-if="currentRecord?.conclusion === 'MANUAL' && currentRecord?.verifier" color="green" size="small">已留痕</a-tag>
        </div>

        <template v-if="currentRecord">
          <!-- 已解除绑定：保留历史对比详情，不再允许人工复核 -->
          <div v-if="currentRecord.unbound" class="rp-unbound">
            <icon-info-circle />
            <div class="rp-unbound-title">该演员已解除与当前素材的绑定</div>
            <div class="rp-unbound-desc">
              仅保留其历史对比详情与结果记录，不再允许人工复核。
            </div>
            <div v-if="currentRecord.verifyTime" class="rp-unbound-time">
              最近结论时间：{{ shortTime(currentRecord.verifyTime) }}
            </div>
          </div>

          <!-- 已有人工结论 -->
          <div v-else-if="currentRecord.conclusion === 'MANUAL' && currentRecord.verifier" class="rp-result">
            <div class="rp-card" :class="currentRecord.status === 'PASSED' ? 'is-pass' : 'is-reject'">
              <div class="rp-card-title">
                <icon-check-circle v-if="currentRecord.status === 'PASSED'" />
                <icon-close-circle v-else />
                {{ actorVerifyStatusText(currentRecord.status) }}
              </div>
              <div class="rp-card-desc">
                {{ currentRecord.remark || '人工已给出结论' }}
              </div>
            </div>
            <div v-if="currentRecord.updatedActors?.length" class="rp-evidence">
              更新素材对应演员：{{ currentRecord.updatedActors.join('、') }}
            </div>
            <div v-if="currentRecord.match" class="rp-evidence">
              {{ currentRecord.match.faceDetected ? `关键帧最高相似度 ${(currentRecord.match.score * 100).toFixed(1)}%` : '未检出人脸' }}
            </div>
            <div class="rp-meta">
              <icon-user /> {{ currentRecord.verifier }} · {{ shortTime(currentRecord.verifyTime) }}
            </div>
                        <a-button long class="rp-revoke" @click="handleRevoke">
              <template #icon><IconUndo /></template>
              重新审核
            </a-button>
          </div>

          <!-- 需要人工复核:自动核验为不一致/疑似不符,或已撤销自动核验结论 -->
          <div
            v-else-if="currentRecord.reopened || (currentRecord.conclusion === 'AUTO' && ['INCONSISTENT', 'REJECTED'].includes(currentRecord.status))"
            class="rp-form"
          >
            <div class="rp-hint">
              <template v-if="currentRecord.reopened">已撤销自动核验结果，请重新提交人工结论</template>
              <template v-else>自动核验结果为「{{ actorVerifyStatusText(currentRecord.status) }}」，需人工复核</template>
            </div>
            <div class="rp-field">
              <span class="rp-label"><span class="required-mark">*</span>人工结论</span>
              <a-radio-group v-model="reviewForm.status" type="button">
                <a-radio value="PASSED">一致</a-radio>
                <a-radio value="INCONSISTENT">不一致</a-radio>
                <a-radio value="REJECTED">疑似不符</a-radio>
              </a-radio-group>
            </div>
            <div class="rp-field">
              <span class="rp-label"><span class="required-mark">*</span>结论依据</span>
              <a-textarea
                v-model="reviewForm.remark"
                placeholder="请描述判断依据,如画面清晰、关键帧与报备参考照一致"
                :max-length="128"
                :auto-size="{ minRows: 3, maxRows: 5 }"
                show-word-limit
                allow-clear
              />
            </div>
            <div class="rp-field">
              <span class="rp-label">
                更新素材对应演员
                <span class="rp-optional">选填</span>
              </span>
              <a-select
                v-model="reviewForm.updatedActors"
                multiple
                allow-search
                allow-clear
                :max-tag-count="2"
                placeholder="请选择演员（可多选，非必填）"
                :options="actorOptions"
              />
            </div>
            <a-button type="primary" long class="rp-next" @click="handleReview">提交人工结论</a-button>
          </div>

          <!-- 自动核验一致:不需要人工复核 -->
          <div v-else-if="currentRecord.status === 'PASSED'" class="rp-auto-pass">
            <div class="rp-empty">
              {{ currentRecord.compareSource === 'MANUAL' ? '人工比对结果为「一致」，无需人工复核' : '自动核验结果为「一致」，无需人工复核' }}
            </div>
            <a-button long class="rp-revoke" @click="handleRevokeAutoPass">
              <template #icon><IconUndo /></template>
              重新审核
            </a-button>
          </div>

          <!-- 核验中 -->
          <div v-else-if="!currentRecord.unbound" class="rp-empty">核验中，暂未生成核验结果</div>
        </template>

        <div v-else class="rp-empty">选择素材后可在此给出人工结论</div>
      </aside>
    </div>

    <!-- 原片预览 -->
    <a-modal
      v-model:visible="sourceVisible"
      :title="materialDisplayName || '原片'"
      :width="720"
      :footer="false"
      unmount-on-close
    >
      <video
        v-if="currentRecord?.materialUrl"
        :src="currentRecord.materialUrl"
        controls
        playsinline
        class="source-video"
      />
      <div v-else class="cmp-empty">暂无数据</div>
    </a-modal>

    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { Message, Modal } from '@arco-design/web-vue'
import {
  IconCalendar,
  IconCheckCircle,
  IconCloseCircle,
  IconInfoCircle,
  IconPlayArrow,
    IconSafe,
  IconSearch,
  IconUndo,
  IconUser,
} from '@arco-design/web-vue/es/icon'
import { useActorStore } from '@/stores/actor'
import {
  actorVerifyStatusText,
  type ActorProfile,
  type ActorVerifyLog,
  type ActorVerifyLogKind,
  type ActorVerifyRecord,
  type ActorVerifyStatus,
  type MaterialVerifyTask,
} from '@/types/actor'
import {
  concludeFaceMatch,
  submitFaceMatchJob,
} from '@/api/actor-verify'
import { FACE_MATCH_PASS_THRESHOLD } from '@/mock/face-match'
import { updateMaterialActors } from '@/mock/material-lib'

const store = useActorStore()

/** 队列分组：全部 / 已读 / 未读 */
type VerifyTabKey = 'ALL' | 'READ' | 'UNREAD'
const TABS: { key: VerifyTabKey; label: string }[] = [
  { key: 'ALL', label: '全部' },
  { key: 'READ', label: '已读' },
  { key: 'UNREAD', label: '未读' },
]

const activeTab = ref<VerifyTabKey>('ALL')
const actorKeyword = ref('')
const batchCode = ref('')
/** 当前选中的素材核验任务 */
const currentTask = ref<MaterialVerifyTask | null>(null)
/** 当前选中的演员对比详情 ID */
const activeResultId = ref('')
const activeKeyframeIndex = ref(0)

/** 当前演员对比详情（根据 activeResultId 从任务 records 中取） */
const currentRecord = computed<ActorVerifyRecord | null>(() => {
  const task = currentTask.value
  if (!task) return null
  return (
    task.records.find((r) => r.id === activeResultId.value) ||
    task.records.find((r) => !r.unbound) ||
    task.records[0] ||
    null
  )
})

// ────────────────────────────── 队列 ──────────────────────────────

/** 素材任务列表（一人一详情，素材任务统一展示） */
const batchTasks = computed(() => store.verifyTasks)

/** 素材任务是否已读：当前素材下所有演员 tab 都点击过才算已读 */
function isTaskRead(task: MaterialVerifyTask): boolean {
  return task.records.length > 0 && task.records.every((r) => Boolean(r.read))
}

/** 按素材名称或演员名称搜索 */
const searchTasks = computed(() => {
  const kw = actorKeyword.value.trim().toLowerCase()
  if (!kw) return batchTasks.value
  return batchTasks.value.filter(
    (t) =>
      t.materialName.toLowerCase().includes(kw) ||
      t.records.some((r) => r.actorName.toLowerCase().includes(kw)),
  )
})

/** 队列数据：按已读/未读筛选，默认按提交时间倒序 */
const queueTasks = computed(() => {
  let list = searchTasks.value
  if (activeTab.value === 'READ') list = list.filter((t) => isTaskRead(t))
  if (activeTab.value === 'UNREAD') list = list.filter((t) => !isTaskRead(t))
  return [...list].sort((a, b) =>
    a.submitTime < b.submitTime ? 1 : a.submitTime > b.submitTime ? -1 : 0,
  )
})

/** 各分组条数（按素材任务计） */
function tabCount(key: VerifyTabKey): number {
  if (key === 'ALL') return searchTasks.value.length
  if (key === 'READ') return searchTasks.value.filter((t) => isTaskRead(t)).length
  return searchTasks.value.filter((t) => !isTaskRead(t)).length
}


// ────────────────────────────── 详情 ──────────────────────────────

/** 右侧比对列标题展示素材名称 */
const materialDisplayName = computed(() => {
  const task = currentTask.value
  if (task) return task.materialName || '素材名称'
  const r = currentRecord.value
  if (!r) return ''
  return r.materialName || r.target || '素材名称'
})

/** 是否为人工复核新增绑定演员生成的人工比对详情（无关键帧，右侧直接展示原视频） */
const isManualCompare = computed(() => currentRecord.value?.compareSource === 'MANUAL')

/** 关键帧 */
const keyframes = computed(() => currentRecord.value?.match?.keyframes ?? [])

/**
 * 出镜画面。
 * 人像比对记录:演示环境没有真实抽帧图,用演员照片代替(画面上有「演示画面」标记);
 * 证件核验等非比对记录:直接用素材封面。
 * 真实环境由后端返回抽帧图片地址。
 */
const frameImage = computed(() => {
  const r = currentRecord.value
  if (!r) return ''
  if (r.match) return r.photoUrl || r.materialThumb
  return r.materialThumb
})

/** 当前关键帧 */
const activeKeyframe = computed(() => keyframes.value[activeKeyframeIndex.value])

/** 当前帧是否匹配 */
const isFrameMatched = computed(
  () => (activeKeyframe.value?.score ?? 0) >= FACE_MATCH_PASS_THRESHOLD,
)

/** 人脸框样式(相对画面的百分比) */
const faceBoxStyle = computed(() => {
  const box = activeKeyframe.value?.box
  if (!box) return {}
  return {
    left: `${box.x}%`,
    top: `${box.y}%`,
    width: `${box.width}%`,
    height: `${box.height}%`,
  }
})

/** 关键帧在时间轴上的位置 */
function keyframeLeft(at: number): number {
  const duration = currentTask.value?.duration ?? currentRecord.value?.duration ?? 0
  if (!duration) return 0
  return Math.min(100, Math.max(0, (at / duration) * 100))
}

/** 对比结果记录：自动比对结果始终保留，人工复核提交与撤销记录按时间追加 */
const resultRecords = computed<ActorVerifyLog[]>(() => {
  const r = currentRecord.value
  if (!r) return []
  const autoStatus = r.autoStatus ?? r.status
  const manualCompare = r.compareSource === 'MANUAL'
  const autoLog: ActorVerifyLog = {
    id: `${r.id}_auto`,
    kind: manualCompare ? 'MANUAL_MATCH' : 'AUTO',
    action: r.compareAction || (manualCompare ? '人工比对' : '自动比对'),
    operator: r.compareOperator || (manualCompare ? '王春雷' : '系统'),
    time: r.match?.finishedAt || r.submitTime,
    status: autoStatus,
    detail: manualCompare
      ? r.compareDetail || '人工复核更新绑定演员，判定与报备参考照一致'
      : r.autoRemark || r.remark || '核验任务处理中',
  }
  const logs = [...(r.resultLogs ?? [])]
  // 兼容没有历史记录数组的旧人工复核记录
  if (r.conclusion === 'MANUAL' && r.verifier && !logs.some((l) => l.kind === 'MANUAL')) {
    logs.unshift({
      id: `${r.id}_manual`,
      kind: 'MANUAL',
      action: '提交人工复核',
      operator: r.verifier,
      time: r.verifyTime,
      status: r.status,
      detail: r.remark,
      updatedActors: r.updatedActors?.length ? [...r.updatedActors] : undefined,
    })
  }
  return [autoLog, ...logs].sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')))
})

/** 记录类型说明 */
function logKindText(kind: ActorVerifyLogKind): string {
  if (kind === 'AUTO') return '系统自动比对结果'
  if (kind === 'MANUAL') return '人工复核结果'
  if (kind === 'MANUAL_MATCH') return '人工比对结果'
  return '结论变更记录'
}

/** 结果记录状态色 */
function logStatusTone(status: ActorVerifyStatus): string {
  if (status === 'PASSED') return 'is-pass'
  if (status === 'INCONSISTENT' || status === 'REJECTED') return 'is-reject'
  return 'is-verifying'
}

/**
 * 切换任务下的演员对比详情，重置关键帧与复核表单。
 * markRead 为 true 时（点击演员 tab / 点击素材列表）标记该演员详情已读。
 */
function selectActor(record: ActorVerifyRecord, markRead = true) {
  if (markRead) store.markVerifyRecordRead(record.id)
  activeResultId.value = record.id
  activeKeyframeIndex.value = 0
  reviewForm.status = record.status === 'VERIFYING' ? 'PASSED' : record.status
  reviewForm.remark = ''
  reviewForm.updatedActors = [...(record.updatedActors ?? [])]
}

/** 选中素材任务，优先展示 preferredActorName 匹配的演员，否则第一条仍绑定的演员 */
function selectTask(
  task: MaterialVerifyTask | null,
  preferredActorName = '',
  markRead = false,
) {
  currentTask.value = task
  if (!task) {
    activeResultId.value = ''
    activeKeyframeIndex.value = 0
    return
  }
  const preferred = preferredActorName
    ? task.records.find((r) => r.actorName.includes(preferredActorName))
    : undefined
  const target =
    preferred || task.records.find((r) => !r.unbound) || task.records[0] || null
  if (target) selectActor(target, markRead)
}

/** 首次加载 / 批次变化时选中队列第一条 */
watch(
  () => store.verifyTasks.length,
  () => {
    if (!batchCode.value && store.verifyBatches.length) {
      batchCode.value = store.verifyBatches[0].code
    }
  },
)

watch(batchCode, () => {
  if (currentTask.value && queueTasks.value.some((t) => t.id === currentTask.value?.id)) {
    return
  }
  selectTask(queueTasks.value[0] ?? null)
})

/** 切换筛选 tab / 搜索素材名称或演员名称后，若当前选中任务不在筛选结果中，自动选中第一条 */
watch([activeTab, actorKeyword], () => {
  const current = currentTask.value
  const kw = actorKeyword.value.trim()
  if (current && queueTasks.value.some((t) => t.id === current.id)) {
    // 同一素材下若搜索命中另一个演员，直接切到该演员详情（搜索联动不标记已读）
    if (kw) {
      const hit = current.records.find((r) => r.actorName.includes(kw))
      if (hit && hit.id !== activeResultId.value) selectActor(hit, false)
    }
    return
  }
  const first = queueTasks.value[0] ?? null
  if (first) selectTask(first, kw)
  else selectTask(null)
})

// ────────────────────────────── 人工复核 ──────────────────────────────

const actorOptions = computed(() => store.profiles.map((p) => ({ label: p.name, value: p.name })))

const reviewForm = reactive({
  status: 'PASSED' as ActorVerifyStatus,
  remark: '',
  updatedActors: [] as string[],
})

interface AutoVerifyInput {
  actor: ActorProfile
  reportRole?: string
  materialId: string
  materialName: string
  materialThumb?: string
  materialUrl?: string
  duration?: number
  batchCode?: string
  batchName?: string
  priority: ActorVerifyRecord['priority']
  submitter: string
  submitTime: string
  /** 新增绑定演员时默认生成一致的自动比对结果 */
  defaultPassed?: boolean
  /** 对比结果记录中的提交动作（默认「自动比对」） */
  compareAction?: string
  /** 对比结果来源（MANUAL：人工复核新增绑定演员默认生成的人工比对结果） */
  compareSource?: 'AUTO' | 'MANUAL'
  /** 对比结果记录中的描述 */
  compareDetail?: string
  /** 对比结果记录中的操作人 */
  compareOperator?: string
}

/** 调用人像比对任务并生成一条演员对比详情（自动比对结果） */
async function createAutoVerifyRecord(input: AutoVerifyInput): Promise<ActorVerifyRecord> {
  let matchResult: ActorVerifyRecord['match']
  let conclusion: { status: ActorVerifyStatus; remark: string }
  if (input.defaultPassed) {
    // 人工复核新增绑定演员：未走自动核验，不生成关键帧数据，默认判定一致
    matchResult = undefined
    conclusion = {
      status: 'PASSED',
      remark: input.compareDetail || '人工复核更新绑定演员，判定与报备参考照一致',
    }
  } else {
    const job = await submitFaceMatchJob({
      actorId: input.actor.id,
      actorName: input.actor.name,
      materialId: input.materialId,
      materialName: input.materialName,
      materialThumb: input.materialThumb,
      materialUrl: input.materialUrl,
      duration: input.duration,
      photoUrl: input.actor.avatar,
      reportRole: input.reportRole,
      batchCode: input.batchCode,
      batchName: input.batchName,
    })
    matchResult = job.result
    conclusion = concludeFaceMatch(matchResult)
  }
  return {
    id: `verify_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    actorId: input.actor.id,
    actorName: input.actor.name,
    verifyType: '人像比对',
    target: input.materialName,
    status: conclusion.status,
    priority: input.priority,
    submitter: input.submitter,
    submitTime: input.submitTime,
    verifier: '',
    verifyTime: '',
    remark: conclusion.remark,
    attachment: input.materialName,
    trigger: 'FACE_MATCH',
    conclusion: 'AUTO',
    materialId: input.materialId,
    materialName: input.materialName,
    materialThumb: input.materialThumb,
    materialUrl: input.materialUrl,
    duration: input.duration,
    photoUrl: input.actor.avatar,
    reportRole: input.reportRole,
    reportLocked: true,
    batchCode: input.batchCode,
    batchName: input.batchName,
    autoStatus: conclusion.status,
    autoRemark: conclusion.remark,
    reopened: false,
    compareSource: input.compareSource,
    compareAction: input.compareAction,
    compareDetail: input.compareDetail,
    compareOperator: input.compareOperator,
    read: false,
    match: matchResult,
  }
}

async function handleReview() {
  const record = currentRecord.value
  const task = currentTask.value
  if (!record || !task || record.unbound) return
  if (!reviewForm.remark.trim()) {
    Message.warning('请填写结论依据')
    return
  }
  const updatedActors = [...reviewForm.updatedActors]
  store.reviewVerify(
    record.id,
    reviewForm.status,
    reviewForm.remark.trim(),
    '王春雷',
    'MANUAL',
    updatedActors,
  )
  if (updatedActors.length) {
    updateMaterialActors(task.materialId, updatedActors)
    const newRecords: ActorVerifyRecord[] = []
    for (const name of updatedActors) {
      if (task.records.some((r) => !r.unbound && r.actorName === name)) continue
      const profile = store.profiles.find((p) => p.name === name)
      if (!profile) continue
      newRecords.push(
        await createAutoVerifyRecord({
          actor: profile,
          reportRole: record.reportRole,
          materialId: task.materialId,
          materialName: task.materialName,
          materialThumb: task.materialThumb,
          materialUrl: task.materialUrl,
          duration: task.duration,
          batchCode: task.batchCode,
          batchName: task.batchName,
          priority: task.priority,
          submitter: '人工复核更新绑定',
          submitTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          defaultPassed: true,
          compareSource: 'MANUAL',
          compareAction: '人工比对',
          compareDetail: '人工复核更新绑定演员，判定与报备参考照一致',
          compareOperator: '王春雷',
        }),
      )
    }
    // 不再绑定的演员保留详情并标记已解除绑定；新绑定演员追加对比详情
    store.syncTaskActors(task.id, updatedActors, newRecords)
  }
  reviewForm.remark = ''
  reviewForm.updatedActors = []
  Message.success('已提交人工结论')
  if (currentRecord.value?.unbound) {
    const active = task.records.find((r) => !r.unbound)
    if (active) selectActor(active, false)
  }
}

/** 重新审核人工结论 */
function handleRevoke() {
  const record = currentRecord.value
  if (!record) return
  Modal.confirm({
    title: '重新审核',
    content: '确认重新审核吗?重新审核后可重新提交人工结论。',
    okText: '确定',
    cancelText: '取消',
    onOk: () => {
      store.revokeVerifyConclusion(record.id)
      reviewForm.status = 'PASSED'
      reviewForm.remark = ''
      reviewForm.updatedActors = []
      Message.success('已发起重新审核，请重新提交人工结论')
    },
  })
}

/** 重新审核自动核验一致结论，进入人工复核修改自动结果 */
function handleRevokeAutoPass() {
  const record = currentRecord.value
  if (!record) return
  Modal.confirm({
    title: '重新审核',
    content: '确认重新审核吗?重新审核后可重新选择人工结论。',
    okText: '确定',
    cancelText: '取消',
    onOk: () => {
      const revokeLog: ActorVerifyLog = {
        id: `log_${Date.now()}_${(record.resultLogs?.length ?? 0) + 1}`,
        kind: 'REVOKE',
        action: '重新审核',
        operator: '王春雷',
        time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        status: record.status,
        detail: '重新审核自动核验「一致」结论，待重新提交人工复核',
      }
      store.updateVerifyRecord(record.id, {
        reopened: true,
        updatedActors: [],
        resultLogs: [...(record.resultLogs ?? []), revokeLog],
      })
      reviewForm.status = 'PASSED'
      reviewForm.remark = ''
      reviewForm.updatedActors = []
      Message.success('已发起重新审核，请重新提交人工结论')
    },
  })
}


// ────────────────────────────── 其它 ──────────────────────────────

const sourceVisible = ref(false)

function openSourceModal() {
  sourceVisible.value = true
}

/** 秒 → mm:ss */
function formatDuration(seconds?: number): string {
  if (!seconds) return '--:--'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** 秒 → mm:ss(时间轴刻度) */
function formatClock(seconds: number): string {
  return formatDuration(seconds)
}

/** 时间文本 → MM-DD HH:mm */
function shortTime(text: string): string {
  if (!text) return '-'
  const d = dayjs(text)
  if (!d.isValid()) return text
  return d.format('MM-DD HH:mm')
}

/** 列表创建时间 → YYYY-MM-DD HH:mm */
function createTimeText(text: string): string {
  if (!text) return '-'
  const d = dayjs(text)
  if (!d.isValid()) return text
  return d.format('YYYY-MM-DD HH:mm')
}

onMounted(() => {
  store.init()
  if (store.verifyBatches.length) batchCode.value = store.verifyBatches[0].code
  const first = queueTasks.value[0] ?? null
  if (first) selectTask(first)
})
</script>

<style scoped lang="scss">
.actor-verify-page {
  padding: 16px;
  background: #f7f8fa;
  min-height: calc(100vh - 64px);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

// 顶部
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;

  .head-left {
    display: flex;
    align-items: baseline;
    gap: 12px;
  }

  .page-title {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: var(--color-text-1);
  }

  .head-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

// 三栏工作台:三栏等高,详情区与左侧队列一样高
.workbench {
  display: grid;
  grid-template-columns: 352px minmax(0, 1fr) 320px;
  gap: 12px;
  align-items: stretch;
}

// ── 左:队列 ──
.queue-panel {
  background: #ffffff;
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: calc(100vh - 150px);
  position: sticky;
  top: 76px;

  .queue-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .queue-title {
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text-1);
  }

  .queue-search {
    width: 100%;
  }

  .queue-tabs {
    display: flex;
    gap: 2px;
    flex-wrap: nowrap;
  }

  .qt {
    border: none;
    background: transparent;
    padding: 4px 6px;
    border-radius: 4px;
    font-size: 13px;
    color: var(--color-text-2);
    cursor: pointer;
    white-space: nowrap;

    &:hover {
      background: var(--color-fill-2);
    }

    &.active {
      color: var(--color-primary-6);
      background: var(--color-primary-1);
      font-weight: 500;
    }
  }

  .qt-count {
    margin-left: 4px;
    font-size: 12px;
    color: var(--color-text-4);
  }

  .queue-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow-y: auto;
    flex: 1;
    min-height: 120px;
  }

  .qi {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 8px;
    border: 1px solid var(--color-neutral-3);
    border-radius: 6px;
    background: #ffffff;
    text-align: left;
    cursor: pointer;
    transition: all 0.15s;

    &:hover {
      border-color: var(--color-primary-3);
    }

    &.active {
      border-color: var(--color-primary-6);
      background: var(--color-primary-1);
    }
  }

  .qi-body {
    flex: 1;
    min-width: 0;
  }

  .qi-name {
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-1);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .qi-created {
    margin-top: 4px;
    font-size: 11px;
    color: var(--color-text-4);
    font-family: Monaco, Consolas, monospace;
  }

  .qi-status {
    flex-shrink: 0;
  }

  .queue-empty {
    padding: 30px 0;
    text-align: center;
    color: var(--color-text-4);
    font-size: 13px;

    .arco-icon {
      font-size: 32px;
      margin-bottom: 6px;
    }
  }
}

// ── 中:详情 ──
.detail-panel {
  background: #ffffff;
  border-radius: 8px;
  padding: 16px 20px;
  // 撑满与左侧队列一样的高度,比对图随之放大
  display: flex;
  flex-direction: column;

  .detail-head {
    padding-bottom: 14px;
    border-bottom: 1px solid var(--color-neutral-3);
  }

  .dh-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .dh-title-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .dh-material-name {
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text-1);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dh-actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
  }

  
  .dh-submit-time {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
    font-size: 13px;
    color: var(--color-text-3);
    white-space: nowrap;
  }

  // 演员标签切换栏：每个绑定演员一个标签，带状态色；已解除绑定保留历史标签
  .actor-tabs {
    margin-top: 12px;
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding-bottom: 2px;
  }

  .actor-tab {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 6px 10px;
    border: 1px solid var(--color-neutral-3);
    border-radius: 6px;
    background: #ffffff;
    cursor: pointer;
    flex-shrink: 0;
    transition: all 0.15s;

    &:hover {
      border-color: var(--color-primary-3);
    }

    &.active {
      border-color: var(--color-primary-6);
      background: var(--color-primary-1);
      box-shadow: 0 0 0 1px var(--color-primary-2) inset;
    }

    &.unbound {
      border-style: dashed;
      background: var(--color-neutral-1);
    }

    &.unbound.active {
      border-color: var(--color-neutral-5);
      background: var(--color-neutral-2);
      box-shadow: none;
    }
  }

  .at-avatar {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    object-fit: cover;
    flex-shrink: 0;
    background: var(--color-neutral-2);
  }

  .at-main {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    line-height: 1.25;
  }

  .at-name {
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-1);
    white-space: nowrap;
  }

  .at-status {
    margin-top: 2px;
    font-size: 11px;
    color: var(--color-text-3);
    white-space: nowrap;
  }

  .actor-tab.is-PASSED .at-status { color: #009a29; }
  .actor-tab.is-INCONSISTENT .at-status { color: #ff5722; }
  .actor-tab.is-REJECTED .at-status { color: #f53f3f; }
  .actor-tab.is-VERIFYING .at-status { color: #165dff; }
  .actor-tab.unbound .at-name,
  .actor-tab.unbound .at-status { color: var(--color-text-4); }

  // 双栏比对:两栏等宽,保证两个矩形一样大、照片等比呈现
  .compare {
    margin-top: 16px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    // 吃掉详情区剩余高度,两个矩形随之外扩
    flex: 1;
    min-height: 0;
  }

  .cmp-cell {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .cmp-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--color-text-2);
    margin-bottom: 8px;
    // 固定标题行高,保证左右两个矩形顶端严格对齐
    min-height: 22px;

    .cmp-name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .cmp-tag {
      flex-shrink: 0;
    }
  }

  .cmp-tag {
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--color-fill-2);
    font-size: 12px;
    color: var(--color-text-3);
  }

  .cmp-frame {
    position: relative;
    // 跟随详情区剩余高度放大,保底 380px
    flex: 1;
    min-height: 380px;
    border-radius: 6px;
    overflow: hidden;
    background: var(--color-fill-2);
    // 居中显示,完整露出人脸
    display: flex;
    align-items: center;
    justify-content: center;

    img {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
    }
  }

  // 参考照:收缩到照片本身大小,不再是一块空荡的浅灰底
  .cmp-frame-ref {
    align-self: center;
    width: auto;
    max-width: 100%;

    img {
      height: 100%;
      width: auto;
    }
  }

  // 图片容器:收缩到图片实际大小,检测框才能贴着人脸
  .shot-holder {
    position: relative;
    height: 100%;
    width: auto;
    max-width: 100%;
    display: flex;
    justify-content: center;

    img {
      height: 100%;
      width: auto;
    }
  }

  .cmp-frame-shot {
    background: var(--color-fill-2);
  }

  .cmp-frame-shot.is-video {
    background: #000;

    .compare-video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      display: block;
      background: #000;
    }

    .compare-original-img {
      width: 100%;
      height: 100%;
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      display: block;
    }
  }

  .cmp-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    color: var(--color-text-4);
    font-size: 13px;
  }

  // 人脸检测框
  .face-box {
    position: absolute;
    border: 2px solid #f53f3f;
    border-radius: 2px;

    &.matched {
      border-color: #00b42a;
    }
  }

  .face-box-label {
    position: absolute;
    top: -22px;
    left: -2px;
    padding: 1px 6px;
    border-radius: 3px 3px 0 0;
    background: #f53f3f;
    color: #ffffff;
    font-size: 12px;
    white-space: nowrap;

    .matched & {
      background: #00b42a;
    }
  }

  .cmp-caption {
    margin-top: 6px;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 12px;
    color: var(--color-text-3);
    flex-shrink: 0;
    min-height: 18px;
    line-height: 18px;
    white-space: nowrap;
  }

  .cmp-ok {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: #00b42a;
  }

  .cmp-src {
    color: var(--color-text-4);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  // 关键帧时间轴
  .timeline {
    margin-top: 16px;
  }

  .tl-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }

  .tl-title {
    font-size: 13px;
    color: var(--color-text-2);
  }

  .tl-hint {
    font-size: 12px;
    color: var(--color-text-4);
  }

  .tl-track {
    position: relative;
    height: 36px;
    margin-top: 10px;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      top: 10px;
      height: 2px;
      background: var(--color-neutral-4);
    }
  }

  .tl-dot {
    position: absolute;
    top: 4px;
    transform: translateX(-50%);
    width: 14px;
    height: 14px;
    padding: 0;
    border-radius: 50%;
    border: 2px solid var(--color-neutral-4);
    background: #ffffff;
    cursor: pointer;

    &.matched {
      border-color: #00b42a;
      background: #00b42a;
    }

    &.active {
      box-shadow: 0 0 0 3px rgba(22, 93, 255, 0.25);
      border-color: var(--color-primary-6);
    }
  }

  .tl-time {
    position: absolute;
    top: 18px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 12px;
    color: var(--color-text-4);
    white-space: nowrap;
  }

  // 对比结果记录
  .result-records {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid var(--color-neutral-3);
  }

  .rr-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }

  .rr-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text-2);
  }

  .rr-count {
    font-size: 12px;
    color: var(--color-text-4);
    white-space: nowrap;
  }

  .rr-list {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .rr-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 6px;
    background: var(--color-fill-2);
    border-left: 3px solid var(--color-neutral-4);

    &.is-pass {
      background: #f2fbf4;
      border-left-color: #00b42a;
    }

    &.is-reject {
      background: #fff5f2;
      border-left-color: #ff5722;
    }

    &.is-verifying {
      background: #f2f6ff;
      border-left-color: #165dff;
    }
  }

  .rr-index {
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 600;
    color: var(--color-text-3);
  }

  .rr-content {
    flex: 1;
    min-width: 0;
  }

  .rr-headline {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .rr-status-tag {
    padding: 1px 6px;
    border-radius: 3px;
    font-size: 12px;
    font-weight: 600;
    color: #165dff;
    background: #e8f3ff;

    .is-pass & {
      color: #009a29;
      background: #e8ffea;
    }

    .is-reject & {
      color: #cb2634;
      background: #ffece8;
    }
  }

  .rr-kind {
    font-size: 12px;
    color: var(--color-text-4);
  }

  .rr-detail {
    margin-top: 4px;
    font-size: 13px;
    color: var(--color-text-1);
    line-height: 1.5;
    word-break: break-word;
  }

  .rr-meta {
    margin-top: 6px;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    font-size: 12px;
    color: var(--color-text-3);
  }

  .rr-actors {
    margin-top: 6px;
    padding: 5px 8px;
    border-radius: 4px;
    background: #ffffff;
    font-size: 12px;
    color: var(--color-text-2);
    line-height: 1.5;
  }

  .detail-empty {
    padding: 80px 0;
    text-align: center;
    color: var(--color-text-4);
    font-size: 13px;

    .arco-icon {
      font-size: 40px;
      margin-bottom: 8px;
    }
  }
}

// ── 右:人工复核 ──
.review-panel {
  background: #ffffff;
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;

  .rp-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .rp-title {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text-1);
    min-width: 0;
  }

  .rp-actor {
    font-size: 13px;
    font-weight: 400;
    color: var(--color-text-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .rp-unbound {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 24px 14px;
    border: 1px dashed var(--color-neutral-4);
    border-radius: 8px;
    background: var(--color-neutral-1);
    text-align: center;
    color: var(--color-text-3);

    .arco-icon {
      font-size: 26px;
      color: var(--color-text-4);
    }
  }

  .rp-unbound-title {
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text-2);
  }

  .rp-unbound-desc {
    font-size: 12px;
    line-height: 1.6;
    color: var(--color-text-3);
  }

  .rp-unbound-time {
    font-size: 12px;
    color: var(--color-text-4);
  }

  .rp-card {
    padding: 14px;
    border-radius: 6px;
    background: var(--color-fill-2);

    &.is-pass {
      background: #e8ffea;
    }

    &.is-reject {
      background: #ffece8;
    }
  }

  .rp-card-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 15px;
    font-weight: 600;
    color: #00b42a;

    .is-reject & {
      color: #f53f3f;
    }
  }

  .rp-card-desc {
    margin-top: 6px;
    font-size: 13px;
    color: var(--color-text-2);
    line-height: 1.6;
  }

  .rp-evidence {
    padding: 10px 12px;
    border-radius: 6px;
    background: var(--color-fill-2);
    font-size: 13px;
    color: var(--color-text-2);
  }

  .rp-meta {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: var(--color-text-4);
  }

  .rp-next {
    margin-top: auto;
  }

  .rp-revoke {
    color: var(--color-text-2);
  }

  .rp-hint {
    padding: 8px 10px;
    margin-bottom: 12px;
    border-radius: 6px;
    background: #fff7e8;
    font-size: 12px;
    color: #d25f00;
    line-height: 1.5;
  }

  .rp-auto-pass {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .rp-field {
    margin-bottom: 14px;
  }

  .rp-label {
    display: block;
    margin-bottom: 6px;
    font-size: 13px;
    color: var(--color-text-2);
  }

  .rp-optional {
    margin-left: 4px;
    font-size: 12px;
    color: var(--color-text-4);
  }

  .required-mark {
    color: #f53f3f;
    margin-right: 4px;
  }

  .rp-empty {
    padding: 40px 0;
    text-align: center;
    font-size: 13px;
    color: var(--color-text-4);
  }
}

// 原片
.source-video {
  width: 100%;
  max-height: 60vh;
  background: #000;
}

@media (max-width: 1280px) {
  .workbench {
    grid-template-columns: 310px minmax(0, 1fr);
  }

  .review-panel {
    grid-column: 1 / -1;
  }
}
</style>
