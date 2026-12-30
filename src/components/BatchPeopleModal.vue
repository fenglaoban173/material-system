<template>
  <a-modal
    v-model:visible="visibleModel"
    title="批量更新业务人员"
    :width="560"
    :mask-closable="false"
  >
    <div class="bulk-people-modal">
      <a-alert type="info">
        已选择 <strong>{{ targetCount }}</strong> 条素材，仅更新填写的字段，未填写字段保持原值。
      </a-alert>
      <a-form :model="form" layout="vertical" class="bulk-people-form">
        <a-row :gutter="20">
          <a-col v-for="field in businessPeopleFields" :key="field.key" :span="12">
            <a-form-item :label="field.label" :field="field.key">
              <a-select
                v-model="form[field.key]"
                :placeholder="'请选择' + field.label"
                :options="personOptions"
                :aria-label="field.label"
                allow-search
                allow-clear
              />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="演员" field="actor">
              <a-select
                v-model="form.actor"
                placeholder="请选择演员（支持多选）"
                :options="actorOptions"
                :trigger-props="{ position: 'tl' }"
                aria-label="演员"
                multiple
                allow-search
                allow-clear
              />
            </a-form-item>
            <div class="bulk-people-note">选择演员后，会以所选演员整体替换原演员；不选择则保持不变。</div>
          </a-col>
        </a-row>
      </a-form>
    </div>
    <template #footer>
      <div class="bulk-people-footer">
        <a-button @click="visibleModel = false">取消</a-button>
        <a-button type="primary" :disabled="!hasChanges || targetCount === 0" @click="confirm">确定</a-button>
      </div>
    </template>
  </a-modal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { businessPeopleFields, createBatchPeopleForm, preparePeoplePatch, type MaterialPeoplePatch } from '@/utils/material-bulk'

const props = defineProps<{
  visible: boolean
  targetCount: number
  personOptions: string[]
  actorOptions: string[]
}>()

const emit = defineEmits<{
  (event: 'update:visible', value: boolean): void
  (event: 'confirm', patch: MaterialPeoplePatch): void
}>()

const visibleModel = computed({
  get: () => props.visible,
  set: (value: boolean) => emit('update:visible', value),
})

const form = ref(createBatchPeopleForm())
watch(() => props.visible, visible => {
  if (visible) form.value = createBatchPeopleForm()
})

const patch = computed(() => preparePeoplePatch(form.value))
const hasChanges = computed(() => Object.keys(patch.value).length > 0)

const confirm = () => {
  if (hasChanges.value && props.targetCount > 0) emit('confirm', patch.value)
}
</script>

<style scoped lang="scss">
.bulk-people-modal {
  .bulk-people-form {
    margin-top: 20px;
  }

  .bulk-people-note {
    margin-top: -4px;
    font-size: 12px;
    line-height: 1.6;
    color: var(--color-text-3);
  }
}
.bulk-people-footer {
  display: flex;
  justify-content: center;
  gap: 16px;
}
</style>
