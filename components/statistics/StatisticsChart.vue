<template>
  <a-alert v-if="failed" type="warning" show-icon :message="t('Patrol.overview.visual.chartFailed')" />
  <div v-else-if="chart.hasData" class="statistics-chart" :style="{height: `${chart.height}px`}" role="img" :aria-label="title">
    <JEcharts :option="chart.option" :events="events" renderer="svg" defer-offscreen @error="failed = true" />
  </div>
  <a-empty v-else :description="t('Patrol.overview.visual.chartEmpty')" />
</template>
<script setup lang="ts">
import { ref, watch, type PropType } from 'vue'
import { useI18n } from 'vue-i18n'
import { Alert as AAlert, Empty as AEmpty } from 'ant-design-vue'
import { chartDrillTarget, type StatisticsChartData, type StatisticsDrillTarget } from '../../model/statisticsCharts'
const props = defineProps({ chart: { type: Object as PropType<StatisticsChartData>, required: true }, title: { type: String, required: true } })
const emit = defineEmits<{ (event: 'drill', target: StatisticsDrillTarget): void }>()
const { t } = useI18n()
const failed = ref(false)
const events = { click: (params: unknown) => { const target = chartDrillTarget(params); if (target) emit('drill', target) } }
watch(() => props.chart, () => { failed.value = false })
</script>
<style scoped>
.statistics-chart {width:100%;min-width:0}
</style>
