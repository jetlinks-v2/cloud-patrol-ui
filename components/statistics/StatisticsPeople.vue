<template>
  <div class="people-summary">
    <div><span>{{ t('Patrol.overview.visual.participants') }}</span><strong>{{ people.length }}</strong><small>{{ t('Patrol.overview.visual.peopleUnit') }}</small></div>
    <div><span>{{ t('Patrol.overview.visual.visits') }}</span><strong>{{ totalVisits }}</strong><small>{{ t('Patrol.overview.visual.visitUnit') }}</small></div>
  </div>
  <a-list class="people-list" :data-source="rows" :split="false">
    <template #renderItem="{item,index}">
      <a-list-item class="person-row">
        <span class="rank" :class="{first:index === 0}">{{ String(index + 1).padStart(2,'0') }}</span>
        <div class="person-info">
          <a-tooltip :title="item.userName"><strong>{{ item.userName }}</strong></a-tooltip>
          <span>{{ t('Patrol.overview.lastTime') }} · {{ dateTime(item.lastTime) }}</span>
        </div>
        <div class="person-count">
          <div><strong>{{ item.executionCount }}</strong><small>{{ t('Patrol.overview.visual.visitUnit') }}</small></div>
          <a-tag v-if="item.abnormalCount" color="error">{{ t('Patrol.overview.visual.abnormalPoints') }} {{ item.abnormalCount }}</a-tag>
        </div>
      </a-list-item>
    </template>
  </a-list>
</template>
<script setup lang="ts">
import { computed, type PropType } from 'vue'
import { useI18n } from 'vue-i18n'
import { List as AList, ListItem as AListItem, Tag as ATag, Tooltip as ATooltip } from 'ant-design-vue'
import type { StatisticsReport } from '../../api/statistics'
import { topStatisticsPeople } from '../../model/statisticsCharts'
import { dateTime } from '../../model/display'
const props = defineProps({people:{type:Array as PropType<StatisticsReport['people']>,required:true}})
const { t } = useI18n()
const rows = computed(() => topStatisticsPeople(props.people))
const totalVisits = computed(() => props.people.reduce((sum,row) => sum + row.executionCount,0))
</script>
<style scoped>
.people-summary {display:grid;grid-template-columns:1fr 1fr;padding:12px 16px;background:var(--ant-color-fill-quaternary,#fafafa);border-radius:8px;margin:0 0 8px}
.people-summary>div+div {border-left:1px solid var(--ant-color-border-secondary,#f0f0f0);padding-left:24px}
.people-summary span {display:block;color:var(--ant-color-text-secondary,#8c8c8c);font-size:12px;margin-bottom:4px}
.people-summary strong {font-size:24px;line-height:32px;font-weight:600;font-variant-numeric:tabular-nums}
small {font-size:12px;color:var(--ant-color-text-tertiary,#999);margin-left:6px}
.people-list {max-height:340px;overflow:auto}
.person-row {display:flex;gap:12px;padding:14px 0!important;border-bottom:1px solid var(--ant-color-border-secondary,#f0f0f0)}
.rank {width:28px;height:28px;border-radius:6px;display:grid;place-items:center;font-size:12px;color:var(--ant-color-text-tertiary,#999);background:var(--ant-color-fill-quaternary,#fafafa);flex:none}
.rank.first {color:var(--ant-color-primary,#1677ff);background:var(--ant-color-primary-bg,#e6f4ff)}
.person-info {flex:1;min-width:0}.person-info strong {display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:13px;font-weight:500}
.person-info span {display:block;font-size:11px;color:var(--ant-color-text-tertiary,#999);margin-top:4px}
.person-count {text-align:right;flex:none}.person-count strong {font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}.person-count .ant-tag {margin:4px 0 0;font-size:11px}
</style>
