<template>
  <div class="actor-verify-page">
    <!-- 指标卡 -->
    <div class="stat-row">
      <StatCard
        icon="clock-circle"
        theme="warning"
        label="待核验"
        :value="store.verifyRecordCount.PENDING ?? 0"
        unit="条"
        subtext="等待核验人处理"
      />
      <StatCard
        icon="file"
        theme="info"
        label="核验中"
        :value="store.verifyRecordCount.VERIFYING ?? 0"
        unit="条"
        subtext="已提交第三方渠道"
      />
      <StatCard
        icon="check-circle"
        theme="success"
        label="已通过"
        :value="store.verifyRecordCount.PASSED ?? 0"
        unit="条"
        subtext="核验材料归档"
      />
      <StatCard
        icon="exclamation-circle"
        theme="error"
        label="已驳回"
        :value="store.verifyRecordCount.REJECTED ?? 0"
        unit="条"
        subtext="需补充材料重新提交"
      />
    </div>

    <!-- 筛选区 -->
    <div class="filter-card">
      <div class="filter-row">
        <span class="filter-label">演员</span>
        <a-input
          v-model="filters.keyword"
          placeholder="请输入演员姓名"
          style="width: 180px;"
          allow-clear
        />

        <span class="filter-label">核验类型</span>
        <a-select v-model="filters.verifyType" placeholder="全部" style="width: 150px;" allow-clear>
          <a-option v-for="item in ACTOR_VERIFY_TYPE_LIST" :key="item" :value="item">
            {{ item }}
          </a-option>
        </a-select>

        <span class="filter-label">核验状态</span>
        <a-select v-model="filters.status" placeholder="全部" style="width: 130px;" allow-clear>
          <a-option value="PENDING">待核验</a-option>
          <a-option value="VERIFYING">核验中</a-option>
          <a-option value="PASSED">已通过</a-option>
          <a-option value="REJECTED">已驳回</a-option>
        </a-select>

        <span class="filter-label">提交人</span>
        <a-select v-model="filters.submitter" placeholder="全部" style="width: 140px;" allow-clear>
          <a-option v-for="item in SUBMITTER_OPTIONS" :key="item" :value="item">
            {{ item }}
          </a-option>
        </a-select>

        <div class="filter-actions">
          <a-button type="primary" @click="handleSearch">
            <template #icon><IconSearch /></template>
            查询
          </a-button>
          <a-button @click="handleReset">重置</a-button>
          <a-button @click="handleExport">
            <template #icon><IconDownload /></template>
            导出
          </a-button>
        </div>
      </div>
    </div>

    <!-- 列表 -->
    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <span class="section-title">核验记录</span>
          <a-tag color="arcoblue" size="small">共 {{ total }} 条</a-tag>
        </div>
        <div class="toolbar-right">
          <a-button size="small" @click="handleRefresh">
            <template #icon><IconRefresh /></template>
            刷新
          </a-button>
        </div>
      </div>

      <a-table
        :data="filteredRecords"
        :pagination="pagination"
        :scroll="{ x: 1545 }"
        row-key="id"
        @page-change="handlePageChange"
        @page-size-change="handlePageSizeChange"
      >
        <template #columns>
          <a-table-column title="演员" data-index="actorName" :width="110" fixed="left" />

          <a-table-column title="核验类型" data-index="verifyType" :width="125">
            <template #cell="{ record }">
              <a-tag color="arcoblue" size="small" effect="plain">{{ record.verifyType }}</a-tag>
            </template>
          </a-table-column>

          <a-table-column title="核验对象" data-index="target" :width="135" />

          <a-table-column title="优先级" :width="90">
            <template #cell="{ record }">
              <a-tag v-if="record.priority === 'HIGH'" color="red" size="small">高</a-tag>
              <span v-else class="muted">普通</span>
            </template>
          </a-table-column>

          <a-table-column title="状态" :width="95">
            <template #cell="{ record }">
              <a-tag :color="actorVerifyStatusColor(record.status)" size="small">
                {{ actorVerifyStatusText(record.status) }}
              </a-tag>
            </template>
          </a-table-column>

          <a-table-column title="提交人" data-index="submitter" :width="100" />
          <a-table-column title="提交时间" data-index="submitTime" :width="160" :sortable="SORTABLE_BY_SUBMIT_TIME" />

          <a-table-column title="核验人" :width="100">
            <template #cell="{ record }">
              <span v-if="record.verifier">{{ record.verifier }}</span>
              <span v-else class="muted">待分配</span>
            </template>
          </a-table-column>

          <a-table-column title="核验时间" :width="160">
            <template #cell="{ record }">
              <span v-if="record.verifyTime">{{ record.verifyTime }}</span>
              <span v-else class="muted">-</span>
            </template>
          </a-table-column>

          <a-table-column title="核验意见" :width="160">
            <template #cell="{ record }">
              <span class="remark-text" :title="record.remark">
                {{ record.remark || '-' }}
              </span>
            </template>
          </a-table-column>

          <a-table-column title="附件" :width="140">
            <template #cell="{ record }">
              <span class="attachment">{{ record.attachment }}</span>
            </template>
          </a-table-column>

          <a-table-column title="操作" :width="120" fixed="right">
            <template #cell="{ record }">
              <a-button
                type="text"
                size="small"
                :disabled="record.status === 'PASSED'"
                @click="openVerify(record)"
              >
                核验
              </a-button>
              <a-button type="text" size="small" @click="openDetail(record)">详情</a-button>
            </template>
          </a-table-column>
        </template>

        <template #empty>
          <div class="empty-state">
            <IconSafe />
            <div>暂无核验记录</div>
          </div>
        </template>
      </a-table>
    </div>

    <!-- 核验弹窗 -->
    <a-modal
      v-model:visible="verifyModalVisible"
      title="核验处理"
      :width="560"
      ok-text="提交核验结果"
      cancel-text="取消"
      :on-before-ok="handleVerifySubmit"
      unmount-on-close
    >
      <div v-if="currentRecord" class="verify-modal">
        <div class="verify-summary">
          <div class="summary-row">
            <span class="summary-label">演员</span>
            <span class="summary-value">{{ currentRecord.actorName }}</span>
          </div>
          <div class="summary-row">
            <span class="summary-label">核验类型</span>
            <span class="summary-value">{{ currentRecord.verifyType }}</span>
          </div>
          <div class="summary-row">
            <span class="summary-label">核验对象</span>
            <span class="summary-value">{{ currentRecord.target }}</span>
          </div>
          <div class="summary-row">
            <span class="summary-label">附件</span>
            <span class="summary-value">{{ currentRecord.attachment }}</span>
          </div>
        </div>

        <div class="verify-field">
          <span class="verify-label"><span class="required-mark">*</span>核验结论</span>
          <a-radio-group v-model="verifyForm.status" type="button">
            <a-radio value="PASSED">通过</a-radio>
            <a-radio value="REJECTED">驳回</a-radio>
          </a-radio-group>
        </div>

        <div class="verify-field">
          <span class="verify-label">
            <span class="required-mark">*</span>核验意见
          </span>
          <a-textarea
            v-model="verifyForm.remark"
            placeholder="请输入核验意见"
            :max-length="128"
            :auto-size="{ minRows: 3, maxRows: 5 }"
            show-word-limit
            allow-clear
          />
        </div>
      </div>
    </a-modal>

    <!-- 核验详情抽屉 -->
    <a-drawer
      v-model:visible="detailVisible"
      title="核验详情"
      :width="560"
      :footer="false"
      unmount-on-close
    >
      <div v-if="currentRecord" class="verify-detail">
        <div class="detail-row">
          <span class="detail-label">演员</span>
          <span class="detail-value">{{ currentRecord.actorName }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">核验类型</span>
          <span class="detail-value">{{ currentRecord.verifyType }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">核验对象</span>
          <span class="detail-value">{{ currentRecord.target }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">优先级</span>
          <span class="detail-value">{{ currentRecord.priority === 'HIGH' ? '高' : '普通' }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">状态</span>
          <span class="detail-value">
            <a-tag :color="ACTOR_VERIFY_STATUS_MAP[currentRecord.status].color" size="small">
              {{ ACTOR_VERIFY_STATUS_MAP[currentRecord.status].text }}
            </a-tag>
          </span>
        </div>
        <div class="detail-row">
          <span class="detail-label">提交人</span>
          <span class="detail-value">{{ currentRecord.submitter }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">提交时间</span>
          <span class="detail-value">{{ currentRecord.submitTime }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">核验人</span>
          <span class="detail-value">{{ currentRecord.verifier || '待分配' }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">核验时间</span>
          <span class="detail-value">{{ currentRecord.verifyTime || '-' }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">核验意见</span>
          <span class="detail-value">{{ currentRecord.remark || '-' }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">附件</span>
          <span class="detail-value">{{ currentRecord.attachment }}</span>
        </div>
      </div>
    </a-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Message } from '@arco-design/web-vue'
import {
  IconDownload,
  IconRefresh,
  IconSafe,
  IconSearch,
} from '@arco-design/web-vue/es/icon'
import StatCard from '@/components/StatCard.vue'
import { useActorStore } from '@/stores/actor'
import {
  ACTOR_VERIFY_STATUS_MAP,
  ACTOR_VERIFY_TYPE_LIST,
  actorVerifyStatusColor,
  actorVerifyStatusText,
  type ActorVerifyQuery,
  type ActorVerifyRecord,
  type ActorVerifyStatus,
} from '@/types/actor'
import { csvCell, downloadCsv } from '@/utils/csv'
import { SORT_DIRECTIONS, sortableBy } from '@/utils/table-sorter'

const store = useActorStore()

/**
 * 排序配置。
 * 必须是稳定的常量引用:表格内部对列做深度监听,配置对象每次渲染都新建的话
 * 会把用户选中的排序状态重置回默认排序。
 */
const SORTABLE_BY_SUBMIT_TIME = {
  sorter: sortableBy('submitTime'),
  sortDirections: SORT_DIRECTIONS,
}

/** 提交人选项 */
const SUBMITTER_OPTIONS = ['王春雷', '李经理', '张经理', '陈经理', '赵总监', '何总监', '梁总']

// ────────────────────────────── 筛选 ──────────────────────────────

const filters = reactive({
  keyword: '',
  verifyType: '',
  status: '' as ActorVerifyStatus | '',
  submitter: '',
})

/** 已应用的查询条件(点击「查询」后生效) */
const applied = ref<ActorVerifyQuery>({})

const pagination = reactive({
  current: 1,
  pageSize: 10,
  showTotal: true,
  showJumper: true,
  showPageSize: true,
  pageSizeOptions: [10, 20, 50, 100],
})

/** 筛选后的核验记录(整表交给 Arco 做排序与分页) */
const filteredRecords = computed(() => store.filterVerifyRecords(applied.value))

const total = computed(() => filteredRecords.value.length)

function handleSearch() {
  applied.value = {
    keyword: filters.keyword || undefined,
    verifyType: filters.verifyType || undefined,
    status: filters.status || undefined,
    submitter: filters.submitter || undefined,
  }
  pagination.current = 1
}

function handleReset() {
  filters.keyword = ''
  filters.verifyType = ''
  filters.status = ''
  filters.submitter = ''
  handleSearch()
}

function handleRefresh() {
  handleSearch()
}

function handlePageChange(page: number) {
  pagination.current = page
}

function handlePageSizeChange(size: number) {
  pagination.pageSize = size
  pagination.current = 1
}

// ────────────────────────────── 导出 ──────────────────────────────

function handleExport() {
  const list = filteredRecords.value
  if (!list.length) {
    Message.warning('暂无可导出的数据')
    return
  }

  const header = [
    '演员',
    '核验类型',
    '核验对象',
    '优先级',
    '状态',
    '提交人',
    '提交时间',
    '核验人',
    '核验时间',
    '核验意见',
    '附件',
  ]

  const rows = list.map((r) => [
    r.actorName,
    r.verifyType,
    r.target,
    r.priority === 'HIGH' ? '高' : '普通',
    ACTOR_VERIFY_STATUS_MAP[r.status].text,
    r.submitter,
    r.submitTime,
    r.verifier,
    r.verifyTime,
    r.remark,
    r.attachment,
  ])

  const content =
    [header, ...rows].map((row) => row.map((cell) => csvCell(cell)).join(',')).join('\n')

  downloadCsv(`核验记录-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`, content)
  Message.success(`已导出 ${list.length} 条记录`)
}

// ────────────────────────────── 核验处理 ──────────────────────────────

const verifyModalVisible = ref(false)
const detailVisible = ref(false)
const currentRecord = ref<ActorVerifyRecord | null>(null)

const verifyForm = reactive({
  status: 'PASSED' as 'PASSED' | 'REJECTED',
  remark: '',
})

/** 当前核验人 */
const CURRENT_VERIFIER = '王春雷'

function openVerify(record: ActorVerifyRecord) {
  currentRecord.value = record
  verifyForm.status = 'PASSED'
  verifyForm.remark = ''
  verifyModalVisible.value = true
}

function openDetail(record: ActorVerifyRecord) {
  currentRecord.value = record
  detailVisible.value = true
}

function handleVerifySubmit() {
  const record = currentRecord.value
  if (!record) return false

  if (!verifyForm.remark.trim()) {
    Message.warning('请填写核验意见')
    return false
  }

  store.submitVerify({
    id: record.id,
    status: verifyForm.status,
    verifier: CURRENT_VERIFIER,
    remark: verifyForm.remark.trim(),
  })

  Message.success(verifyForm.status === 'PASSED' ? '核验已通过' : '核验已驳回')
  verifyModalVisible.value = false
  handleSearch()
  return true
}

onMounted(() => {
  store.init()
  handleSearch()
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

  .stat-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
  }

  .filter-card {
    background: #ffffff;
    border-radius: 8px;
    padding: 16px;

    .filter-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }

    .filter-label {
      color: #4e5969;
      font-size: 14px;
      white-space: nowrap;
    }

    .filter-actions {
      margin-left: auto;
      display: flex;
      gap: 8px;
    }
  }

  .table-card {
    background: #ffffff;
    border-radius: 8px;
    padding: 16px;

    .table-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;

      .toolbar-left {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .section-title {
        font-size: 16px;
        font-weight: 600;
        color: var(--color-text-1);
      }
    }
  }

  .muted {
    color: #86909c;
    font-size: 13px;
  }

  .remark-text {
    display: inline-block;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: bottom;
    font-size: 13px;
    color: #4e5969;
  }

  .attachment {
    font-size: 12px;
    color: #86909c;
  }

  .empty-state {
    padding: 40px 0;
    text-align: center;
    color: #86909c;

    .arco-icon {
      font-size: 48px;
      margin-bottom: 8px;
    }

    div {
      font-size: 13px;
    }
  }
}

// 核验弹窗
.verify-modal {
  .verify-summary {
    padding: 12px 16px;
    margin-bottom: 16px;
    border-radius: 6px;
    background: #f7f8fa;
  }

  .summary-row {
    display: flex;
    align-items: baseline;
    gap: 12px;
    font-size: 13px;
    line-height: 2;
  }

  .summary-label {
    width: 60px;
    flex-shrink: 0;
    color: #86909c;
  }

  .summary-value {
    color: #1d2129;
    font-weight: 500;
  }

  .verify-field {
    margin-bottom: 16px;

    &:last-child {
      margin-bottom: 0;
    }
  }

  .verify-label {
    display: block;
    margin-bottom: 8px;
    font-size: 13px;
    font-weight: 500;
    color: #1d2129;
  }

  .required-mark {
    color: #f53f3f;
    margin-right: 4px;
  }
}

// 核验详情抽屉
.verify-detail {
  .detail-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 16px;
    padding: 12px 0;
    border-bottom: 1px dashed var(--color-neutral-3);

    &:last-child {
      border-bottom: none;
    }
  }

  .detail-label {
    flex-shrink: 0;
    font-size: 13px;
    color: #86909c;
  }

  .detail-value {
    font-size: 13px;
    color: #1d2129;
    text-align: right;
    word-break: break-all;
  }
}

@media (max-width: 1200px) {
  .actor-verify-page .stat-row {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
