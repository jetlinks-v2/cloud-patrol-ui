<template>
  <a-tree-select :value="modelValue" :tree-data="options" :placeholder="placeholder || t('Patrol.projects.select')"
    :disabled="disabled" :allow-clear="allowClear" :loading="loading" :status="failed ? 'error' : undefined"
    :dropdown-match-select-width="false"
    :dropdown-style="{width:'min(560px, calc(100vw - 32px))', minWidth:'min(320px, calc(100vw - 32px))', maxWidth:'calc(100vw - 32px)'}"
    dropdown-class-name="patrol-project-tree-popup"
    :list-height="360"
    tree-default-expand-all show-search tree-node-filter-prop="title" style="width:100%"
    @update:value="update" />
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { TreeSelect as ATreeSelect } from 'ant-design-vue'
import { useI18n } from 'vue-i18n'
import { useProjects } from '../composables/useProjects'
import { findOrganization, projectTree } from '../model/projects'
const props = withDefaults(defineProps<{ modelValue?: string; allowClear?: boolean; disabled?: boolean; placeholder?: string }>(), { allowClear: true })
const emit = defineEmits<{ 'update:modelValue': [value: string | undefined] }>()
const { t } = useI18n()
const { tree, loading, failed } = useProjects()
const options = computed(() => projectTree(tree.value))
function update(value: unknown) {
  if (typeof value !== 'string' || !value) { emit('update:modelValue', undefined); return }
  const node = findOrganization(tree.value, value)
  if (node && !projectTree([node])[0].disabled) emit('update:modelValue', value)
}
</script>

<style scoped>

/* 浮层独立于输入框宽度；深层节点使用横向滚动保留完整组织层级。 */
:global(.patrol-project-tree-popup .ant-select-tree-list-holder) { overflow: auto !important; }
:global(.patrol-project-tree-popup .ant-select-tree-list-holder-inner) { min-width: max-content; }
:global(.patrol-project-tree-popup .ant-select-tree-treenode) { white-space: nowrap; }
:global(.patrol-project-tree-popup .ant-select-tree-node-content-wrapper) { flex: none !important; white-space: nowrap; }
:global(.patrol-project-tree-popup .ant-select-tree-title) { white-space: nowrap; }
:global(.patrol-project-tree-popup .ant-select-tree-indent-unit) { width: 18px !important; }
</style>
