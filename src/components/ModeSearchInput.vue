<template>
  <div class="mode-search-input">
    <div class="search-value">
      <a-input
        v-if="mode === 'single'"
        :model-value="modelValue"
        :input-attrs="{ id: inputId, 'aria-label': label }"
        :placeholder="placeholder"
        allow-clear
        @update:model-value="updateSingle"
        @press-enter="emit('search')"
      />
      <a-popover
        v-else
        :popup-visible="popupVisible"
        trigger="click"
        position="bl"
        @popup-visible-change="onPopupVisibleChange"
      >
        <button
          :id="inputId"
          type="button"
          class="batch-trigger"
          :class="{ 'is-filled': appliedCount }"
          :aria-label="label + '批量输入'"
          :aria-expanded="popupVisible"
        >
          <span class="trigger-text">{{ appliedCount ? '已输入 ' + appliedCount + ' 项' : '请输入（批量）' }}</span>
          <IconDown class="trigger-arrow" :class="{ 'is-open': popupVisible }" />
        </button>
        <template #content>
          <div class="batch-panel">
            <div class="batch-panel-title">{{ label }} · 批量查询</div>
            <div class="batch-panel-hint">每行输入一个，支持从表格直接粘贴</div>
            <a-textarea
              v-model="draft"
              :textarea-attrs="{ 'aria-label': label + '批量查询内容' }"
              :placeholder="batchPlaceholder"
              :auto-size="{ minRows: 5, maxRows: 8 }"
              @keydown.esc.stop="cancelBatch"
            />
            <div class="batch-panel-footer">
              <span class="batch-count">已输入 {{ draftCount }} 项</span>
              <div class="batch-actions">
                <a-button type="text" size="small" @click="draft = ''">清空</a-button>
                <a-button size="small" @click="cancelBatch">取消</a-button>
                <a-button type="primary" size="small" @click="applyBatch">确定</a-button>
              </div>
            </div>
          </div>
        </template>
      </a-popover>
    </div>
    <div class="search-mode-tabs" role="group" :aria-label="label + '查询模式'">
      <button
        type="button"
        :class="{ active: mode === 'single' }"
        :aria-pressed="mode === 'single'"
        @click.stop="selectMode('single')"
      >单个</button>
      <button
        type="button"
        :class="{ active: mode === 'batch' }"
        :aria-pressed="mode === 'batch'"
        @click.stop="selectMode('batch')"
      >批量</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { IconDown } from '@arco-design/web-vue/es/icon'
import { parseBatchSearch } from '@/utils/material-search'

const props = defineProps<{
  modelValue: string
  inputId: string
  label: string
  placeholder: string
  batchPlaceholder: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'search'): void
}>()

type SearchMode = 'single' | 'batch'
const mode = ref<SearchMode>('single')
const popupVisible = ref(false)
const draft = ref('')

const appliedCount = computed(() => parseBatchSearch(props.modelValue).length)
const draftCount = computed(() => parseBatchSearch(draft.value).length)

const updateSingle = (value: string) => emit('update:modelValue', value)

const onPopupVisibleChange = (visible: boolean) => {
  if (visible && !popupVisible.value) draft.value = props.modelValue
  popupVisible.value = visible
}

const selectMode = async (next: SearchMode) => {
  if (next === 'single') {
    if (mode.value === 'single') return
    popupVisible.value = false
    mode.value = 'single'
    // 单个模式只保留当前已生效的首个非空查询词，不隐藏其他查询词。
    emit('update:modelValue', props.modelValue.split(/\r\n|[\r\n]/).map(value => value.trim()).find(Boolean) || '')
    return
  }

  if (mode.value === 'batch' && popupVisible.value) return
  mode.value = 'batch'
  draft.value = props.modelValue
  await nextTick()
  popupVisible.value = true
}

const cancelBatch = () => {
  popupVisible.value = false
  draft.value = props.modelValue
}

const applyBatch = () => {
  emit('update:modelValue', draft.value)
  popupVisible.value = false
  emit('search')
}
</script>

<style scoped lang="scss">
.mode-search-input {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.search-value {
  width: 180px;
  min-width: 100px;
}

.search-mode-tabs {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;
  padding: 3px;
  background: #f2f3f5;
  border-radius: 5px;

  button {
    min-width: 48px;
    padding: 4px 8px;
    border: 1px solid transparent;
    border-radius: 4px;
    background: transparent;
    color: #64748b;
    font: inherit;
    font-size: 12px;
    line-height: 18px;
    white-space: nowrap;
    cursor: pointer;
    transition: background .15s ease, color .15s ease;

    &:hover {
      color: rgb(var(--primary-6));
    }

    &.active {
      border-color: #e2e6eb;
      background: #fff;
      color: rgb(var(--primary-6));
      box-shadow: 0 1px 3px rgba(15, 23, 42, .08);
      font-weight: 500;
    }

    &:focus-visible {
      outline: 2px solid rgb(var(--primary-6));
      outline-offset: 1px;
    }
  }
}

.batch-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 32px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: 2px;
  background: var(--color-fill-2);
  color: var(--color-text-3);
  font: inherit;
  cursor: pointer;
  text-align: left;

  &:hover {
    background: var(--color-fill-3);
  }

  &:focus-visible,
  &[aria-expanded='true'] {
    border-color: rgb(var(--primary-6));
    outline: none;
    background: var(--color-bg-2);
  }

  &.is-filled {
    color: var(--color-text-1);
  }
}

.trigger-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trigger-arrow {
  flex-shrink: 0;
  transition: transform .15s ease;

  &.is-open {
    transform: rotate(180deg);
  }
}

.batch-panel {
  width: 308px;
  max-width: calc(100vw - 64px);
}

.batch-panel-title {
  color: var(--color-text-1);
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 6px;
}

.batch-panel-hint {
  font-size: 12px;
  color: var(--color-text-3);
  margin-bottom: 10px;
}

.batch-panel-footer {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

.batch-count {
  white-space: nowrap;
  color: var(--color-text-3);
  font-size: 12px;
}

.batch-actions {
  display: flex;
  gap: 6px;
  align-items: center;
}
</style>
