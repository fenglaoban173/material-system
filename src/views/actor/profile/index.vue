<template>
  <div class="actor-profile-page">
    <!-- 筛选区 -->
    <div class="filter-card">
      <div class="filter-row">
        <span class="filter-label">演员</span>
        <a-input
          v-model="filters.keyword"
          placeholder="姓名 / 手机号"
          style="width: 200px;"
          allow-clear
        />

        <div class="filter-actions">
          <a-button type="primary" @click="handleSearch">
            <template #icon><IconSearch /></template>
            查询
          </a-button>
          <a-button @click="handleReset">重置</a-button>
          <a-button type="primary" @click="openCreate">
            <template #icon><IconPlus /></template>
            新增演员
          </a-button>
        </div>
      </div>
    </div>

    <!-- 卡片列表 -->
    <div class="data-section">
      <div class="section-toolbar">
        <div class="toolbar-left">
          <span class="section-title">演员档案</span>
          <a-tag color="arcoblue" size="small">共 {{ total }} 条</a-tag>
        </div>
        <div class="toolbar-right">
          <a-button size="small" @click="handleRefresh">
            <template #icon><IconRefresh /></template>
            刷新
          </a-button>
        </div>
      </div>

      <div v-if="pagedProfiles.length" class="profile-grid">
        <div v-for="record in pagedProfiles" :key="record.id" class="profile-card">
          <!-- 封面:大图 + 姓名 -->
          <div class="pc-cover">
            <img
              v-if="record.avatar && !failedAvatars.has(record.id)"
              class="pc-photo"
              :src="record.avatar"
              :alt="record.name"
              @error="markAvatarFailed(record.id)"
            />
            <div v-else class="pc-photo pc-photo-empty">{{ record.name.slice(0, 1) }}</div>
            <div class="pc-cover-mask" />

            <div class="pc-cover-info">
              <div class="pc-name">{{ record.name }}</div>
            </div>
          </div>

          <!-- 卡片主体 -->
          <div class="pc-body">
            <!-- 合约信息 -->
            <div class="pc-stats">
              <div class="pc-stat">
                <div class="pc-stat-label">签约日期</div>
                <div class="pc-stat-value">{{ record.signDate || '-' }}</div>
              </div>
              <div class="pc-stat">
                <div class="pc-stat-label">截止日期</div>
                <div class="pc-stat-value">{{ record.endDate || '-' }}</div>
              </div>
              <div class="pc-stat">
                <div class="pc-stat-label">剩余有效期</div>
                <div class="pc-stat-value" :class="remainClass(record.endDate)">
                  {{ remainText(record.endDate) }}
                </div>
              </div>
            </div>

            <!-- 附件数量 -->
            <div class="pc-attachments">
              <icon-file class="pc-att-icon" />
              <span>附件 {{ record.attachments?.length ?? 0 }} 个</span>
            </div>

            <!-- 操作 -->
            <div class="pc-actions">
              <a-button class="pc-btn" @click="openView(record)">
                <template #icon><IconUser /></template>
                查看档案
              </a-button>
              <a-button type="primary" class="pc-btn" @click="openEdit(record)">
                <template #icon><IconEdit /></template>
                编辑档案
              </a-button>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="empty-state">
        <IconUserGroup />
        <div>暂无演员档案，可点击「新增演员」录入</div>
      </div>

      <!-- 分页 -->
      <div class="pagination-wrap">
        <a-pagination
          :current="pagination.current"
          :page-size="pagination.pageSize"
          :total="total"
          :show-total="true"
          :show-jumper="true"
          :show-page-size="true"
          :page-size-options="[10, 20, 50, 100]"
          @change="handlePageChange"
          @page-size-change="handlePageSizeChange"
        />
      </div>
    </div>

    <!-- 档案抽屉(新增 / 查看 / 编辑) -->
    <a-drawer
      v-model:visible="drawerVisible"
      :title="drawerTitle"
      :width="720"
      unmount-on-close
      @cancel="handleDrawerClose"
    >
      <a-form :model="form" layout="vertical" :disabled="drawerMode === 'view'">
        <div class="form-grid">
          <a-form-item label="姓名" required>
            <a-input v-model="form.name" placeholder="请输入真实姓名" />
          </a-form-item>

          <a-form-item label="性别">
            <a-select v-model="form.gender">
              <a-option value="男">男</a-option>
              <a-option value="女">女</a-option>
            </a-select>
          </a-form-item>
          <a-form-item label="出生日期">
            <a-date-picker v-model="form.birthDate" style="width: 100%;" />
          </a-form-item>

          <a-form-item label="身份证号">
            <a-input v-model="form.idCard" placeholder="请输入身份证号" />
          </a-form-item>

          <a-form-item label="手机号">
            <a-input v-model="form.phone" placeholder="请输入手机号" />
          </a-form-item>
          <a-form-item label="电子邮箱">
            <a-input v-model="form.email" placeholder="请输入电子邮箱" />
          </a-form-item>

          <a-form-item label="签约日期">
            <a-date-picker v-model="form.signDate" style="width: 100%;" />
          </a-form-item>
          <a-form-item label="截止日期">
            <a-date-picker v-model="form.endDate" style="width: 100%;" />
          </a-form-item>
        </div>



        <a-form-item label="备注">
          <a-textarea
            v-model="form.remark"
            placeholder="请输入备注"
            :auto-size="{ minRows: 3, maxRows: 5 }"
            allow-clear
          />
        </a-form-item>

        <a-form-item label="演员照片" required :disabled="false">
          <div class="photo-panel">
            <input
              ref="photoInputRef"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style="display: none;"
              @change="handlePhotoFileChange"
            />
            <div v-if="form.avatar" class="photo-item">
              <img class="photo-thumb" :src="form.avatar" alt="演员照片" />
              <div class="photo-info">
                <div class="photo-title">演员照片</div>
                <div class="photo-meta">已上传 1 张 · 支持 JPG / PNG / WEBP</div>
                <div v-if="drawerMode !== 'view'" class="photo-actions">
                  <a-button size="small" @click="triggerPhotoInput">
                    <template #icon><IconUpload /></template>
                    更换照片
                  </a-button>
                  <a-button size="small" status="danger" @click="removePhoto">删除</a-button>
                </div>
              </div>
            </div>
            <div
              v-else-if="drawerMode !== 'view'"
              class="photo-dropzone"
              :class="{ 'drag-over': isPhotoDragging }"
              @click="triggerPhotoInput"
              @dragenter.prevent="onPhotoDragEnter"
              @dragleave.prevent="onPhotoDragLeave"
              @dragover.prevent="onPhotoDragOver"
              @drop.prevent="handlePhotoDrop"
            >
              <icon-upload class="photo-dz-icon" />
              <div class="photo-dz-text">
                <div class="photo-dz-tip">点击或拖拽上传演员照片</div>
                <div class="photo-dz-meta">支持 JPG / PNG / WEBP，单张不超过 10MB，仅支持上传 1 张</div>
              </div>
            </div>
            <div v-else class="photo-empty">暂无照片</div>
          </div>
        </a-form-item>

        <!-- 附件项不继承表单的只读禁用:查看态下「预览 / 下载」仍需可点击 -->
        <a-form-item label="肖像使用权协议附件" required :disabled="false">
          <div class="att-panel" tabindex="0" @paste="handleAttachmentPaste">
            <!-- 拖拽区(只读态不渲染) -->
            <div
              v-if="drawerMode !== 'view'"
              class="att-dropzone"
              :class="{ 'drag-over': isDragging }"
              @click="triggerAttachmentInput"
              @dragenter.prevent="onDragEnter"
              @dragleave.prevent="onDragLeave"
              @dragover.prevent="onDragOver"
              @drop.prevent="handleAttachmentDrop"
            >
              <input
                ref="attFileInputRef"
                type="file"
                multiple
                :accept="ATTACHMENT_ACCEPT"
                style="display: none;"
                @change="handleAttachmentFileChange"
              />
              <icon-upload class="att-dz-icon" />
              <div class="att-dz-tip">将文件拖到此处,或点击选择文件</div>
              <div class="att-dz-meta">
                支持 {{ ATTACHMENT_EXT_TEXT }},单文件不超过 10MB,最多 10 个
              </div>
            </div>

            <!-- 工具条 -->
            <div class="att-toolbar">
              <span class="att-count">共 {{ form.attachments.length }} 个协议附件</span>
            </div>

            <!-- 附件列表 -->
            <div v-if="form.attachments.length" class="att-list">
              <div v-for="att in form.attachments" :key="att.id" class="att-item">
                <component :is="attachmentIcon(att)" class="att-icon" />
                <div class="att-info">
                  <div class="att-name" :title="att.name">{{ att.name }}</div>
                  <div class="att-meta">
                    <span>{{ att.size ? formatSize(att.size) : '链接' }}</span>
                    <a-tag size="small" :color="attachmentSourceColor(att)">
                      {{ attachmentSourceText(att) }}
                    </a-tag>
                  </div>
                </div>
                <div class="att-actions">
                  <a-button type="text" size="small" @click="previewAttachment(att)">
                    预览
                  </a-button>
                  <a-button type="text" size="small" @click="downloadAttachment(att)">
                    下载
                  </a-button>
                  <a-button
                    v-if="drawerMode !== 'view'"
                    type="text"
                    size="small"
                    status="danger"
                    @click="removeAttachment(att)"
                  >
                    删除
                  </a-button>
                </div>
              </div>
            </div>
            <div v-else class="att-empty">暂无协议附件</div>
          </div>
        </a-form-item>
      </a-form>

      <template #footer>
        <div class="drawer-footer">
          <template v-if="drawerMode === 'view'">
            <a-button @click="handleDrawerClose">关闭</a-button>
            <a-button type="primary" @click="switchToEdit">
              <template #icon><IconEdit /></template>
              编辑
            </a-button>
          </template>
          <template v-else>
            <a-button @click="handleDrawerClose">取消</a-button>
            <a-button type="primary" @click="handleSubmit">保存</a-button>
          </template>
        </div>
      </template>
    </a-drawer>

    <!-- 附件预览 -->
    <a-modal
      v-model:visible="previewVisible"
      :title="previewTarget?.name ?? '附件预览'"
      :width="720"
      :footer="false"
      unmount-on-close
      @close="releasePreviewUrl"
    >
      <div class="att-preview">
        <img v-if="previewKind === 'image'" :src="previewUrl" :alt="previewTarget?.name" />
        <iframe
          v-else-if="previewKind === 'pdf'"
          :src="previewUrl"
          title="PDF 预览"
        />
        <pre v-else-if="previewKind === 'text'" class="att-preview-text">{{ previewText }}</pre>
      </div>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { Message, Modal } from '@arco-design/web-vue'
import {
  IconEdit,
  IconFile,
  IconFileImage,
  IconFilePdf,
  IconLink,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconUpload,
  IconUser,
  IconUserGroup,
} from '@arco-design/web-vue/es/icon'
import { useActorStore } from '@/stores/actor'
import {
  type ActorAttachment,
  type ActorProfile,
  type ActorProfileQuery,
} from '@/types/actor'
import { downloadBlob } from '@/utils/csv'
import { fileExt, formatSize, isImageFile } from '@/utils/file'
import {
  type AttachmentPreviewKind,
  attachmentPreviewKind,
  buildDemoAttachmentBlob,
} from '@/utils/actor-attachment'

const store = useActorStore()

// ────────────────────────────── 筛选 ──────────────────────────────

const filters = reactive({
  keyword: '',
})

/** 已应用的查询条件(点击「查询」后生效) */
const applied = ref<ActorProfileQuery>({})

const pagination = reactive({
  current: 1,
  pageSize: 12,
})

/** 筛选后的档案列表 */
const filteredProfiles = computed(() => store.filterProfiles(applied.value))

/** 当前页的档案 */
const pagedProfiles = computed(() => {
  const start = (pagination.current - 1) * pagination.pageSize
  return filteredProfiles.value.slice(start, start + pagination.pageSize)
})

const total = computed(() => filteredProfiles.value.length)

function handleSearch() {
  applied.value = {
    keyword: filters.keyword || undefined,
  }
  pagination.current = 1
}

function handleReset() {
  filters.keyword = ''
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

// ────────────────────────────── 档案抽屉 ──────────────────────────────

/** 抽屉模式:新增 / 查看 / 编辑 */
const drawerMode = ref<'create' | 'view' | 'edit'>('create')
const drawerVisible = ref(false)

const drawerTitle = computed(() => {
  if (drawerMode.value === 'create') return '新增演员'
  if (drawerMode.value === 'edit') return '编辑演员档案'
  return '演员档案'
})

/** 表单模型 */
const form = reactive({
  id: '',
  name: '',
  gender: '男' as '男' | '女',
  birthDate: '',
  idCard: '',
  phone: '',
  email: '',
  signDate: '',
  endDate: '',
  avatar: '',
  remark: '',
  attachments: [] as ActorAttachment[],
})

function resetForm() {
  form.id = ''
  form.name = ''
  form.gender = '男'
  form.birthDate = ''
  form.idCard = ''
  form.phone = ''
  form.email = ''
  form.signDate = ''
  form.endDate = ''
  form.avatar = ''
  form.remark = ''
  invalidatePhotoRead()
  // 抽屉的 unmount-on-close 只卸载 DOM,组件级 form 不会被重置 —— 必须手动清空,
  // 否则「编辑态关闭后再点新增演员」会把上一个演员的附件一起提交
  form.attachments = []
}

function openCreate() {
  releaseSessionFiles()
  drawerMode.value = 'create'
  resetForm()
  drawerVisible.value = true
}

/** 打开档案(查看模式) */
function openView(record: ActorProfile) {
  releaseSessionFiles()
  fillForm(record)
  drawerMode.value = 'view'
  drawerVisible.value = true
}

/** 打开档案(编辑模式) */
function openEdit(record: ActorProfile) {
  releaseSessionFiles()
  fillForm(record)
  drawerMode.value = 'edit'
  drawerVisible.value = true
}

/** 查看模式切到编辑 */
function switchToEdit() {
  drawerMode.value = 'edit'
}

/** 用档案数据填充表单 */
function fillForm(record: ActorProfile) {
  form.id = record.id
  form.name = record.name
  form.gender = record.gender
  form.birthDate = record.birthDate
  form.idCard = record.idCard
  form.phone = record.phone
  form.email = record.email
  form.signDate = record.signDate
  form.endDate = record.endDate
  form.avatar = record.avatar
  form.remark = record.remark
  // 展开拷贝:草稿期的删除不能直接改到 store 里同一个数组(绕过 saveProfile 的整体替换语义)
  form.attachments = (record.attachments ?? []).map((a) => ({ ...a }))
}

function handleDrawerClose() {
  invalidatePhotoRead()
  releaseSessionFiles()
  drawerVisible.value = false
}

function handleSubmit() {
  if (!form.name.trim()) {
    Message.warning('请填写演员姓名')
    return
  }
  if (!form.avatar) {
    Message.warning('请上传演员照片')
    return
  }
  if (!form.attachments.length) {
    Message.warning('请上传肖像使用权协议附件')
    return
  }

  const profile: ActorProfile = {
    id: form.id || `actor_${Date.now()}`,
    name: form.name.trim(),
    gender: form.gender,
    birthDate: form.birthDate,
    idCard: form.idCard,
    phone: form.phone,
    email: form.email,
    signDate: form.signDate || dayjs().format('YYYY-MM-DD'),
    endDate: form.endDate,
    avatar: form.avatar,
    remark: form.remark,
    attachments: form.attachments.map((a) => ({ ...a })),
    updatedAt: '',
  }

  store.saveProfile(profile)

  // 释放「本次会话新增、但最终没进档案」的原始文件
  const finalIds = new Set(form.attachments.map((a) => a.id))
  for (const id of sessionFileIds) {
    if (!finalIds.has(id)) store.deleteAttachmentFile(id)
  }
  sessionFileIds = []

  Message.success(drawerMode.value === 'edit' ? '档案已保存' : '演员已新增')
  drawerVisible.value = false
  handleSearch()
}

// ────────────────────────────── 演员照片 ──────────────────────────────

/** 演员照片大小上限 */
const MAX_PHOTO_SIZE = 10 * 1024 * 1024
/** 仅允许常见静态照片格式 */
const PHOTO_EXTS = ['.jpg', '.jpeg', '.png', '.webp']

const photoInputRef = ref<HTMLInputElement | null>(null)
const isPhotoDragging = ref(false)
let photoDragDepth = 0
/** 用于取消未完成的 FileReader，避免关闭/重置后回填旧照片 */
let photoReadSeq = 0

function invalidatePhotoRead() {
  photoReadSeq += 1
  photoDragDepth = 0
  isPhotoDragging.value = false
}

function triggerPhotoInput() {
  if (drawerMode.value === 'view') return
  photoInputRef.value?.click()
}

function handlePhotoFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (files.length) addPhotoFile(files[0])
}

function onPhotoDragEnter() {
  photoDragDepth += 1
  isPhotoDragging.value = true
}

function onPhotoDragLeave() {
  photoDragDepth -= 1
  if (photoDragDepth <= 0) {
    photoDragDepth = 0
    isPhotoDragging.value = false
  }
}

function onPhotoDragOver() {
  if (!isPhotoDragging.value) isPhotoDragging.value = true
}

function handlePhotoDrop(e: DragEvent) {
  photoDragDepth = 0
  isPhotoDragging.value = false
  if (drawerMode.value === 'view') return
  const files = Array.from(e.dataTransfer?.files || [])
  if (!files.length) {
    Message.warning('未识别到可上传的照片')
    return
  }
  if (files.length > 1) Message.warning('演员照片仅支持上传 1 张，已使用第一张')
  addPhotoFile(files[0])
}

/** 校验并读取演员照片（单张，转成 DataURL 存入档案头像） */
function addPhotoFile(file: File) {
  const ext = fileExt(file.name)
  if (!PHOTO_EXTS.includes(ext) || (file.type && !file.type.startsWith('image/'))) {
    Message.warning('演员照片仅支持 JPG / PNG / WEBP 格式')
    return
  }
  if (file.size > MAX_PHOTO_SIZE) {
    Message.warning('演员照片大小不能超过 10MB')
    return
  }
  const seq = ++photoReadSeq
  const reader = new FileReader()
  reader.onload = () => {
    if (seq !== photoReadSeq) return
    form.avatar = String(reader.result || '')
    Message.success('演员照片已上传')
  }
  reader.onerror = () => {
    if (seq !== photoReadSeq) return
    Message.error('演员照片读取失败，请重试')
  }
  reader.readAsDataURL(file)
}

function removePhoto() {
  invalidatePhotoRead()
  form.avatar = ''
}

// ────────────────────────────── 附件 ──────────────────────────────

/** 单文件大小上限 */
const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024
/** 单档案附件数量上限 */
const MAX_ATTACHMENT_COUNT = 10
/** 允许的扩展名(音视频不在白名单,引导用户把视频放到「素材库」) */
const ATTACHMENT_EXTS = [
  '.jpg', '.jpeg', '.png', '.webp', '.gif',
  '.pdf', '.doc', '.docx', '.txt', '.md', '.zip', '.rar',
]
/** 文件选择器的 accept(只影响系统对话框默认过滤,拖拽路径仍需 JS 二次校验) */
const ATTACHMENT_ACCEPT = ATTACHMENT_EXTS.join(',')
/** 提示文案 */
const ATTACHMENT_EXT_TEXT = '图片 / PDF / Word / TXT / Markdown / 压缩包'

/** 本次抽屉会话新增的附件 ID(取消时释放原始文件) */
let sessionFileIds: string[] = []
/** 附件 ID 计数器 */
let attSeq = 0
/** 拖拽高亮 */
const isDragging = ref(false)
/**
 * 拖拽深度计数器。
 * 指针在拖拽区内部子元素之间移动会触发父级 dragleave,
 * 用计数器抵消,避免高亮闪一下就灭(与 Arco upload-button 同一套做法)。
 */
let dragDepth = 0
/** 附件预览 */
const previewVisible = ref(false)
const previewUrl = ref('')
const previewKind = ref<AttachmentPreviewKind | ''>('')
const previewText = ref('')
const previewTarget = ref<ActorAttachment | null>(null)
/** 隐藏的文件选择器 */
const attFileInputRef = ref<HTMLInputElement | null>(null)

/** 生成附件 ID */
function nextAttachmentId(): string {
  attSeq += 1
  return `att_${Date.now()}_${attSeq}`
}

// ── 拖拽 ──

function onDragEnter() {
  dragDepth += 1
  isDragging.value = true
}

function onDragLeave() {
  dragDepth -= 1
  if (dragDepth <= 0) {
    dragDepth = 0
    isDragging.value = false
  }
}

function onDragOver() {
  if (!isDragging.value) isDragging.value = true
}

/** 打开系统文件选择器 */
function triggerAttachmentInput() {
  if (drawerMode.value === 'view') return
  attFileInputRef.value?.click()
}

function handleAttachmentFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  // 清空,否则再次选择同一个文件不会触发 change
  input.value = ''
  if (files.length) addAttachmentFiles(files)
}

/** 拖拽落点处理:只接纳文件 */
function handleAttachmentDrop(e: DragEvent) {
  dragDepth = 0
  isDragging.value = false
  if (drawerMode.value === 'view') return

  const files = Array.from(e.dataTransfer?.files || [])
  if (files.length) {
    addAttachmentFiles(files)
    return
  }

  const items = Array.from(e.dataTransfer?.items || [])
  if (items.some((it) => it.kind === 'file')) {
    Message.warning('暂不支持文件夹，请拖入单个文件')
    return
  }
  Message.warning('未识别到可添加的文件')
}

// ── 上传通道 ──

/**
 * 附件校验与入库的唯一入口。
 * 点击选择与拖拽两条路径都走这里,规则完全一致。
 * 采用「部分接纳」:不合规的文件被拒,合规的照常入库,拒绝原因一次性汇总提示。
 */
function addAttachmentFiles(files: File[]) {
  const rejected: string[] = []
  let added = 0

  for (const file of files) {
    if (form.attachments.length >= MAX_ATTACHMENT_COUNT) {
      rejected.push(`${file.name}(数量已达上限 ${MAX_ATTACHMENT_COUNT} 个)`)
      continue
    }
    const ext = fileExt(file.name)
    if (!ATTACHMENT_EXTS.includes(ext)) {
      rejected.push(`${file.name}(格式不支持)`)
      continue
    }
    if (file.size > MAX_ATTACHMENT_SIZE) {
      rejected.push(`${file.name}(超过 10MB)`)
      continue
    }
    if (form.attachments.some((a) => a.name === file.name && a.size === file.size)) {
      rejected.push(`${file.name}(已存在同名同大小文件)`)
      continue
    }

    const id = nextAttachmentId()
    form.attachments.push({
      id,
      name: file.name,
      size: file.size,
      type: file.type,
      ext,
      source: 'upload',
      createdAt: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    })
    // 元信息进响应式 state,File 本体进 store 的非响应式仓库
    store.putAttachmentFile(id, file)
    sessionFileIds.push(id)
    added += 1
  }

  if (added) Message.success(`已添加 ${added} 个协议附件`)
  if (rejected.length) {
    const shown = rejected.slice(0, 5).join('、')
    const more = rejected.length > 5 ? ` 等 ${rejected.length} 项` : ''
    Message.warning(`以下文件未添加：${shown}${more}`)
  }
}

// ── 粘贴通道 ──

/** 附件面板内粘贴:文件走上传通道,其余保持浏览器默认行为 */
function handleAttachmentPaste(e: ClipboardEvent) {
  // 输入框 / 文本域 / 可编辑元素内的粘贴不拦截
  const target = e.target as HTMLElement | null
  if (
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  ) {
    return
  }
  // 运行时 paste 事件的 dataTransfer 与拖拽共用一份,TS 的 ClipboardEvent 上没有该声明
  const dt = (e as ClipboardEvent & { dataTransfer?: DataTransfer | null }).dataTransfer
  if (!dt) return

  const files = Array.from(dt.files || [])
  if (files.length) {
    e.preventDefault()
    addAttachmentFiles(files)
    return
  }

  // Firefox 不暴露 clipboardData.files,回退遍历 items
  const items = dt.items ? Array.from(dt.items as ArrayLike<DataTransferItem>) : []
  const itemFiles = items
    .filter((it) => it.kind === 'file')
    .map((it) => it.getAsFile())
    .filter((f): f is File => !!f)
  if (itemFiles.length) {
    e.preventDefault()
    addAttachmentFiles(itemFiles)
  }
}

// ── 删除 ──

/**
 * 删除附件。
 * 只从草稿移除,原始文件在保存时才释放 —— 这样「删了又点取消」能正确恢复。
 */
function removeAttachment(att: ActorAttachment) {
  Modal.confirm({
    title: '确认删除协议附件',
    content: `确认从档案中移除「${att.name}」吗？`,
    okText: '确定',
    cancelText: '取消',
    onOk: () => {
      const index = form.attachments.findIndex((a) => a.id === att.id)
      if (index >= 0) form.attachments.splice(index, 1)
    },
  })
}


// ── 预览 / 下载 ──

/** 读取附件文件:优先取本次会话上传的原始文件,演示数据则生成一份示例文件 */
async function resolveAttachmentBlob(att: ActorAttachment): Promise<Blob> {
  return store.getAttachmentFile(att.id) ?? buildDemoAttachmentBlob(att, { actorName: form.name })
}

async function previewAttachment(att: ActorAttachment) {
  const kind = attachmentPreviewKind(att)
  if (kind === 'other') {
    Message.info('该类型不支持在线预览，已转为下载')
    await downloadAttachment(att)
    return
  }

  const blob = await resolveAttachmentBlob(att)
  releasePreviewUrl()
  previewTarget.value = att
  previewKind.value = kind
  if (kind === 'text') {
    previewText.value = await blob.text()
  } else {
    previewUrl.value = URL.createObjectURL(blob)
  }
  previewVisible.value = true
}

/** 释放预览用的 objectURL / 文本 */
function releasePreviewUrl() {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
  }
  previewKind.value = ''
  previewText.value = ''
}

async function downloadAttachment(att: ActorAttachment) {
  const blob = await resolveAttachmentBlob(att)
  downloadBlob(att.name, blob)
  Message.success(`已开始下载：${att.name}`)
}

// ── 展示辅助 ──

function attachmentSourceText(att: ActorAttachment): string {
  if (att.source === 'link') return '链接'
  if (att.source === 'copy') return att.originActorName ? `复制自 ${att.originActorName}` : '复制'
  return '本地文件'
}

function attachmentSourceColor(att: ActorAttachment): string {
  if (att.source === 'link') return 'arcoblue'
  if (att.source === 'copy') return 'purple'
  return 'gray'
}

function attachmentIcon(att: ActorAttachment) {
  if (att.source === 'link') return IconLink
  if (isImageFile(att.type, att.name)) return IconFileImage
  if (att.ext === '.pdf') return IconFilePdf
  return IconFile
}

/** 释放本次会话新增的原始文件(取消 / 卸载时调用) */
function releaseSessionFiles() {
  for (const id of sessionFileIds) {
    store.deleteAttachmentFile(id)
  }
  sessionFileIds = []
}

/**
 * 抽屉打开期间阻止文件被拖到页面其它区域。
 * 抽屉内容 teleport 到 body,事件不会冒泡进抽屉;
 * 不拦住的话浏览器会直接打开该文件并发生页面导航。
 */
function preventWindowDrop(e: DragEvent) {
  e.preventDefault()
}

watch(drawerVisible, (visible) => {
  if (visible) {
    window.addEventListener('dragover', preventWindowDrop)
    window.addEventListener('drop', preventWindowDrop)
  } else {
    window.removeEventListener('dragover', preventWindowDrop)
    window.removeEventListener('drop', preventWindowDrop)
  }
})

onBeforeUnmount(() => {
  releaseSessionFiles()
  releasePreviewUrl()
  window.removeEventListener('dragover', preventWindowDrop)
  window.removeEventListener('drop', preventWindowDrop)
})

// ────────────────────────────── 展示辅助 ──────────────────────────────

/** 头像加载失败的演员 ID(回退为姓名首字) */
const failedAvatars = ref(new Set<string>())

/** 标记头像加载失败,回退到姓名首字 */
function markAvatarFailed(id: string) {
  const next = new Set(failedAvatars.value)
  next.add(id)
  failedAvatars.value = next
}

/** 距截止日期的剩余天数(无截止日期返回 null) */
function remainDays(endDate: string): number | null {
  if (!endDate) return null
  const end = dayjs(endDate)
  if (!end.isValid()) return null
  return end.diff(dayjs().startOf('day'), 'day')
}

/** 剩余有效期文案 */
function remainText(endDate: string): string {
  const days = remainDays(endDate)
  if (days === null) return '-'
  if (days < 0) return `已过期 ${Math.abs(days)} 天`
  return `${days} 天`
}

/** 剩余有效期配色(30 天内标黄,已过期标红) */
function remainClass(endDate: string): string {
  const days = remainDays(endDate)
  if (days === null) return ''
  if (days < 0) return 'is-expired'
  if (days <= 30) return 'is-warning'
  return ''
}

onMounted(() => {
  store.init()
  handleSearch()
})
</script>

<style scoped lang="scss">
.actor-profile-page {
  padding: 16px;
  background: #f7f8fa;
  min-height: calc(100vh - 64px);
  display: flex;
  flex-direction: column;
  gap: 12px;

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

  .data-section {
    background: #ffffff;
    border-radius: 8px;
    padding: 16px 20px;

    .section-toolbar {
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

  // 卡片列表
  .profile-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
  }

  .profile-card {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--color-neutral-3);
    border-radius: 10px;
    background: #ffffff;
    overflow: hidden;
    transition: box-shadow 0.2s, transform 0.2s;

    &:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
    }
  }

  // 封面
  .pc-cover {
    position: relative;
    height: 250px;
    background: linear-gradient(160deg, #eef3f1 0%, #dce6e3 100%);
    overflow: hidden;
  }

  .pc-photo {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 20%;

    &.pc-photo-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 42px;
      color: #86909c;
    }
  }

  .pc-cover-mask {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(0, 0, 0, 0) 55%, rgba(0, 0, 0, 0.55) 100%);
  }

  .pc-cover-info {
    position: absolute;
    left: 14px;
    bottom: 12px;
    z-index: 2;
    color: #ffffff;
  }

  .pc-name {
    font-size: 18px;
    font-weight: 600;
    line-height: 1.3;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  }

  // 卡片主体
  .pc-body {
    padding: 12px 14px 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex: 1;
  }

  // 合约信息
  .pc-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    padding: 10px 6px;
    background: #f5f6f7;
    border-radius: 8px;
    text-align: center;
  }

  .pc-stat-label {
    font-size: 12px;
    color: #86909c;
  }

  .pc-stat-value {
    margin-top: 2px;
    font-size: 14px;
    font-weight: 600;
    color: #1d2129;

    &.is-warning {
      color: #ff7d00;
    }

    &.is-expired {
      color: #f53f3f;
    }
  }

  .pc-actions {
    display: flex;
    gap: 8px;
    margin-top: auto;
  }

  // 附件数量:单独一行,不进 pc-info(2 列)/ pc-stats(3 列)栅格
  .pc-attachments {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--color-text-4);

    .pc-att-icon {
      font-size: 14px;
    }
  }

  .pc-btn {
    flex: 1;
  }

  .pagination-wrap {
    margin-top: 16px;
    display: flex;
    justify-content: flex-end;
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

// 抽屉内容被 teleport 到 body,样式不能嵌套在 .actor-profile-page 下
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0 16px;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

// 演员照片上传:单张，高度与协议附件拖拽区保持相近但更紧凑
.photo-panel {
  width: 100%;
  min-width: 0;
}

.photo-dropzone {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
  border: 2px dashed var(--color-neutral-4);
  border-radius: 8px;
  padding: 18px 20px;
  text-align: left;
  background: var(--color-fill-1);
  transition: all 0.2s;
  cursor: pointer;

  &:hover,
  &.drag-over {
    border-color: var(--color-primary-6);
    background: var(--color-primary-1);
  }

  .photo-dz-icon {
    font-size: 28px;
    color: #8c9bab;
    flex-shrink: 0;
  }

  .photo-dz-tip {
    font-size: 13px;
    color: var(--color-text-2);
    margin-bottom: 4px;
  }

  .photo-dz-meta {
    font-size: 12px;
    color: var(--color-text-4);
  }
}

.photo-item {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  box-sizing: border-box;
  padding: 12px 16px;
  border: 1px solid var(--color-neutral-3);
  border-radius: 8px;
  background: #ffffff;

  .photo-thumb {
    width: 96px;
    height: 120px;
    border-radius: 6px;
    object-fit: cover;
    object-position: center top;
    border: 1px solid var(--color-neutral-3);
    background: var(--color-fill-1);
    flex-shrink: 0;
  }

  .photo-info {
    flex: 1;
    min-width: 0;
  }

  .photo-title {
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text-1);
  }

  .photo-meta {
    margin-top: 4px;
    font-size: 12px;
    color: var(--color-text-4);
  }

  .photo-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
  }
}

.photo-empty {
  padding: 20px 0;
  text-align: center;
  font-size: 13px;
  color: var(--color-text-4);
}

// 附件区:占满表单项宽度,拖拽区随抽屉宽度自适应
.att-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  min-width: 0;
  outline: none;

  &:focus-visible {
    box-shadow: 0 0 0 2px rgba(22, 93, 255, 0.15);
  }
}

// 拖拽区:与 ImportDrawer / material/upload 的 .upload-zone + .drag-over 同款
.att-dropzone {
  width: 100%;
  box-sizing: border-box;
  border: 2px dashed var(--color-neutral-4);
  border-radius: 8px;
  padding: 20px;
  text-align: center;
  background: var(--color-fill-1);
  transition: all 0.2s;
  cursor: pointer;

  &:hover,
  &.drag-over {
    border-color: var(--color-primary-6);
    background: var(--color-primary-1);
  }

  .att-dz-icon {
    font-size: 30px;
    color: #8c9bab;
    margin-bottom: 6px;
  }

  .att-dz-tip {
    font-size: 13px;
    color: var(--color-text-2);
    margin-bottom: 4px;
  }

  .att-dz-meta {
    font-size: 12px;
    color: var(--color-text-4);
  }
}

// 工具条
.att-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;

  .att-count {
    font-size: 13px;
    color: var(--color-text-2);
    font-weight: 500;
  }

  
  .att-toolbar-actions {
    margin-left: auto;
    display: flex;
    gap: 8px;
  }
}

// 附件列表
.att-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.att-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 1px solid var(--color-neutral-3);
  border-radius: 6px;
  background: #ffffff;

  .att-icon {
    font-size: 18px;
    color: var(--color-text-3);
    flex-shrink: 0;
  }

  .att-info {
    flex: 1;
    min-width: 0;
  }

  .att-name {
    font-size: 13px;
    color: var(--color-text-1);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .att-meta {
    margin-top: 2px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: var(--color-text-4);
  }

  .att-actions {
    flex-shrink: 0;
    display: flex;
    align-items: center;
  }
}

.att-empty {
  padding: 20px 0;
  text-align: center;
  font-size: 13px;
  color: var(--color-text-4);
}

// 预览
.att-preview {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 240px;

  img {
    max-width: 100%;
    max-height: 60vh;
    object-fit: contain;
  }

  iframe {
    width: 100%;
    height: 60vh;
    border: none;
  }

  .att-preview-text {
    width: 100%;
    max-height: 60vh;
    overflow: auto;
    margin: 0;
    padding: 16px 20px;
    box-sizing: border-box;
    background: var(--color-fill-1);
    border-radius: 6px;
    font-family: inherit;
    font-size: 13px;
    line-height: 1.7;
    color: var(--color-text-1);
    white-space: pre-wrap;
    word-break: break-word;
  }
}
</style>
