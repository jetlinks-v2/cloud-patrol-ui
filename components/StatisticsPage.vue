<template>
  <a-space direction="vertical" class="statistics-page" :size="16">
    <ProjectFilterBar>
      <a-range-picker v-model:value="range" value-format="YYYY-MM-DD" :allow-clear="false" />
      <label class="filter"><span>{{ t('Patrol.category') }}</span><RemoteSelect resource="categories" v-model="categoryIds" multiple /></label>
      <label class="filter"><span>{{ t('Patrol.level') }}</span><RemoteSelect resource="levels" v-model="levelIds" multiple /></label>
      <a-button :loading="loading" @click="reload">{{ t('Patrol.refresh') }}</a-button>
      <a-button @click="reset">{{ t('Patrol.statistics.reset') }}</a-button>
    </ProjectFilterBar>
    <div class="heading">
      <div><h2>{{ t('Patrol.overview.title') }}</h2><span class="muted">{{ t('Patrol.overview.scopeHint') }}</span></div>
      <a-space wrap>
<span v-if="report" class="muted">{{ t('Patrol.overview.asOf') }} {{ dateTime(report.generatedAt) }}</span>
        <a-button :loading="exporting" :disabled="loading || !report" @click="exportReport">{{ t('Patrol.statistics.export') }}</a-button></a-space>
    </div>
    <a-alert v-if="failed || exportFailed" type="error" show-icon :message="t(exportFailed ? 'Patrol.statistics.exportFailed' : 'Patrol.loadFailed')" />
    <a-spin :spinning="loading">
      <template v-if="report">
        <div class="metrics">
          <button v-for="item in metrics" :key="item.key" class="metric" :class="item.tone" @click="openDrill(item.metric)">
            <span>{{ t(`Patrol.overview.${item.key}`) }}</span><strong>{{ report.total[item.key] }}</strong>
            <small v-if="item.key === 'completed'">{{ t('Patrol.overview.executed') }} {{ report.total.executed }} · {{ t('Patrol.overview.credited') }} {{ report.total.credited }}</small>
            <small v-else>{{ t(`Patrol.overview.${item.key}Hint`) }}</small>
          </button>
        </div>
        <div class="summary-grid">
        <div class="rate-summary">
          <a-tooltip v-for="rate in rates" :key="rate.key" :title="t(`Patrol.overview.${rate.key}Hint`)">
            <button class="rate-panel" @click="openDrill(rate.metric)">
              <span>{{ t(`Patrol.overview.${rate.key}`) }}</span>
              <strong>{{ percent(report.total[rate.key]) }}</strong>
              <a-progress v-if="report.total[rate.key] != null" :percent="report.total[rate.key] ?? 0" :show-info="false" size="small" />
              <small>{{ rateBase(report.total) }}</small>
            </button>
          </a-tooltip>
        </div>
        <a-card class="state-card" :title="t('Patrol.overview.pointDays')" size="small">
          <div class="states"><a-button @click="openDrill('all')">{{ t('Patrol.overview.all') }} {{ report.total.pointDays }}</a-button>
            <a-button v-for="item in states" :key="item.key" @click="openDrill(item.metric)">{{ t(`Patrol.overview.${item.key}`) }} {{ report.total[item.key] }}</a-button></div>
          <template #extra><a-tooltip :title="t('Patrol.overview.pointHint')"><span class="info-note">{{ t('Patrol.overview.visual.basis') }}</span></a-tooltip></template>
        </a-card>
        </div>
        <div class="analysis-toolbar">
        <a-radio-group v-model:value="viewMode" button-style="solid" class="view-switch" :aria-label="t('Patrol.overview.title')">
          <a-radio-button value="chart"><BarChartOutlined class="view-icon" />{{ t('Patrol.overview.visual.charts') }}</a-radio-button>
          <a-radio-button value="data"><TableOutlined class="view-icon" />{{ t('Patrol.overview.visual.data') }}</a-radio-button>
        </a-radio-group>
        </div>
        <div class="analysis-grid" :class="{'chart-layout':viewMode === 'chart'}">
        <a-card class="section project-section" :title="t('Patrol.overview.projects')" size="small">
          <template #extra><a-button type="link" @click="openDrill()">{{ t('Patrol.overview.taskDetails') }}</a-button></template>
          <template v-if="viewMode === 'chart'">
            <p class="chart-caption">{{ t('Patrol.overview.visual.topProjects') }}</p>
            <StatisticsChart :chart="projectChart" :title="t('Patrol.overview.projects')" @drill="drillChart" />
          </template>
          <a-table v-else class="project-comparison" :data-source="projects" :columns="projectColumns" row-key="projectId" size="small" :pagination="{pageSize:10, showSizeChanger:false}" table-layout="fixed" :scroll="{x:800}">
            <template #headerCell="{column}"><a-tooltip :title="projectColumnHint(column.key)">{{ column.title }}</a-tooltip></template>
            <template #bodyCell="{column, record}">
              <template v-if="column.key === 'projectName'"><a-tooltip :title="record.projectName"><span class="project-name">{{ record.projectName || t('Patrol.overview.unknownProject') }}</span></a-tooltip></template>
              <div v-else-if="column.key === 'pointStates'" class="project-states">
                <a-tooltip v-for="item in projectStates" :key="item.key" :title="t(`Patrol.overview.project.${item.key}`)">
                  <a-button type="link" size="small" :class="item.metric" @click="openDrill(item.metric, record.projectId)">{{ t(`Patrol.overview.visual.${item.key}`) }} <strong>{{ countValue(record.counts, item.key) }}</strong></a-button>
                </a-tooltip>
              </div>
              <template v-else-if="isRate(column.key)">
                <a-tooltip :title="rateBase(record.counts)"><a-button type="link" size="small" @click="openDrill('due', record.projectId)">{{ percent(record.counts[column.key]) }}</a-button></a-tooltip>
                <a-progress v-if="record.counts[column.key] != null" :percent="record.counts[column.key]" :show-info="false" size="small" />
              </template>
              <a-button v-else-if="metricFor(column.key)" type="link" size="small" @click="openDrill(metricFor(column.key), record.projectId)">{{ countValue(record.counts, column.key) }}</a-button>
            </template>
          </a-table>
        </a-card>
        <a-card v-if="report.days.length" class="section daily-section" :title="t('Patrol.overview.days')" size="small">
          <StatisticsChart v-if="viewMode === 'chart'" :key="'combined-daily'" :chart="dayChart" :title="t('Patrol.overview.days')" @drill="drillChart" />
          <a-table v-else :data-source="report.days" :columns="dayColumns" row-key="date" size="small" :pagination="{pageSize:7, showSizeChanger:false}" :scroll="{x:720}">
            <template #headerCell="{column}"><a-tooltip v-if="isRate(column.key)" :title="t(`Patrol.overview.${column.key}Hint`)">{{ column.title }}</a-tooltip><template v-else>{{ column.title }}</template></template>
            <template #bodyCell="{column,record}">
              <a-tooltip v-if="isRate(column.key)" :title="rateBase(record.counts)"><a-button type="link" size="small" @click="openDrill('due', undefined, record.date)">{{ percent(record.counts[column.key]) }}</a-button></a-tooltip>
              <a-button v-else-if="metricFor(column.key)" type="link" size="small" @click="openDrill(metricFor(column.key), undefined, record.date)">{{ countValue(record.counts, column.key) }}</a-button>
            </template>
          </a-table>
        </a-card>
        <a-card class="section people-section" :title="t('Patrol.overview.people')" size="small">
          <template #extra><a-tooltip :title="t('Patrol.overview.peopleHint')"><span class="info-note">{{ t('Patrol.overview.visual.basis') }}</span></a-tooltip></template>
          <template v-if="viewMode === 'chart'">
            <StatisticsPeople :people="report.people" />
          </template>
          <a-table v-else :data-source="report.people" :columns="personColumns" row-key="userId" size="small" :pagination="{pageSize:10}" :scroll="{x:700}">
            <template #bodyCell="{column,record}"><template v-if="column.key === 'lastTime'">{{ dateTime(record.lastTime) }}</template></template>
          </a-table>
        </a-card>
        </div>
      </template>
      <a-empty v-else-if="!loading && !failed" />
    </a-spin>
    <a-drawer v-model:open="drillOpen" :title="t('Patrol.overview.taskDetails')" width="min(1250px, 96vw)">
      <a-alert v-if="drillFailed" type="error" :message="t('Patrol.loadFailed')" />
      <p>{{ drillRange?.from }} ～ {{ drillRange?.to }} · {{ t(`Patrol.overview.metric.${drillMetric}`) }}</p><p class="muted">{{ t('Patrol.overview.drillHint') }}</p>
      <a-table :data-source="drillRows" :columns="detailColumns" row-key="id" :loading="drillLoading" size="small" :scroll="{x:1200}"
        :pagination="{current:drillPage, pageSize:20, total:drillTotal, showSizeChanger:false}" @change="page => loadDrill(page.current)">
        <template #bodyCell="{column,record}">
          <template v-if="column.key === 'state'"><a-tag :color="stateColor(record.state)">{{ t(`Patrol.overview.state.${record.state}`) }}</a-tag></template>
          <template v-else-if="metricFor(column.key)">{{ countValue(record.counts, column.key) }}</template>
          <template v-else-if="column.key === 'categoryNames'">{{ record.categoryNames.join('、') || '—' }}</template>
          <template v-else-if="column.key === 'levelNames'">{{ record.levelNames.join('、') || '—' }}</template>
          <a-button v-else-if="column.key === 'actions'" type="link" @click="openDetail(record as StatisticsPointDay)">{{ t('Patrol.details') }}</a-button>
        </template>
      </a-table>
    </a-drawer>
    <a-drawer v-model:open="detailOpen" :title="`${selectedPoint?.pointName || ''} · ${selectedPoint?.date || ''}`" width="min(1100px, 94vw)">
      <a-alert v-if="detailFailed" type="error" :message="t('Patrol.loadFailed')" />
      <a-spin :spinning="detailLoading"><StatisticsFactDetails v-if="detail" :detail="detail" /></a-spin>
    </a-drawer>
  </a-space>
</template>
<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Space as ASpace, RangePicker as ARangePicker, Button as AButton, Alert as AAlert, Table as ATable,
  RadioGroup as ARadioGroup, RadioButton as ARadioButton, theme,
  Spin as ASpin, Card as ACard, Empty as AEmpty, Drawer as ADrawer, Tag as ATag, Tooltip as ATooltip, Progress as AProgress } from 'ant-design-vue'
import { BarChartOutlined, TableOutlined } from '@ant-design/icons-vue'
import RemoteSelect from './RemoteSelect.vue'
import StatisticsChart from './statistics/StatisticsChart.vue'
import StatisticsPeople from './statistics/StatisticsPeople.vue'
import { buildProjectChart, buildDayChart, type StatisticsDrillTarget } from '../model/statisticsCharts'
import ProjectFilterBar from './ProjectFilterBar.vue'
import { dateTime } from '../model/display'
import { useStatisticsOverview } from '../composables/statistics/useStatisticsOverview'
import type { StatisticsMetric, StatisticsCounts, StatisticsPointDay } from '../api/statistics'
const StatisticsFactDetails = defineAsyncComponent(() => import('./statistics/StatisticsFactDetails.vue'))
const {t} = useI18n()
const viewMode = ref<'chart' | 'data'>('chart')
const { token } = theme.useToken()
const chartPalette = computed(() => ({primary: token.value.colorPrimary, success: token.value.colorSuccess,
  error: token.value.colorError, text: token.value.colorText, muted: token.value.colorTextSecondary, border: token.value.colorBorderSecondary, soft: token.value.colorPrimaryBg}))
const {range, categoryIds, levelIds, report, projects, loading, failed, exporting, exportFailed, reload, reset, exportReport,
  drillOpen, drillLoading, drillFailed, drillRows, drillTotal, drillPage, drillMetric, drillRange, loadDrill, openDrill,
  detailOpen, detailLoading, detailFailed, detail, selectedPoint, openDetail} = useStatisticsOverview()
const projectChart = computed(() => buildProjectChart(report.value?.projects || [], t, chartPalette.value))
const dayChart = computed(() => buildDayChart(report.value?.days || [], t, chartPalette.value))
const drillChart = ({metric, projectId, date}: StatisticsDrillTarget) => openDrill(metric, projectId, date)
type Metric = {key: keyof StatisticsCounts; metric: StatisticsMetric; tone?: string}
const metrics: Metric[] = [{key:'expected',metric:'all'}, {key:'completed',metric:'completed',tone:'success'},
  {key:'overdue',metric:'overdue',tone:'danger'}, {key:'notDue',metric:'notDue'}]
const states: Metric[] = [{key:'completedPoints',metric:'finished'}, {key:'ongoingPoints',metric:'ongoing'},
  {key:'pendingPoints',metric:'pending'}, {key:'missedPoints',metric:'missed'}, {key:'absentPoints',metric:'absent'}, {key:'abnormalPoints',metric:'anomaly'}]
type RateKey = 'dueFulfillmentRate'
const rates: {key: RateKey; metric: StatisticsMetric}[] = [{key:'dueFulfillmentRate',metric:'due'}]
const isRate = (key: unknown): key is RateKey => key === 'dueFulfillmentRate'
const percent = (value?: number | null) => value == null ? '—' : `${value.toFixed(2)}%`
const rateBase = (counts: StatisticsCounts) => counts.dueExpected > 0
  ? `${counts.dueCompleted} / ${counts.dueExpected} · ${t('Patrol.overview.dueBasis')}` : t('Patrol.overview.noDue')
// 百分比由后端完整计数计算。排序只改变项目展示顺序，不将无分母数据当成零履约。
const rateColumns = () => rates.map(rate => ({...column(rate.key), width:150, dataIndex:['counts',rate.key],
  sorter:(a: {counts:StatisticsCounts},b: {counts:StatisticsCounts}) => (a.counts[rate.key] ?? -1) - (b.counts[rate.key] ?? -1)}))
const column = (key: string, metric?: StatisticsMetric) => ({title:t(`Patrol.overview.${key}`), key, dataIndex:key, metric})
const projectStates = states.filter(s => ['finished','missed','absent','anomaly'].includes(s.metric))
// 短标题仅用于列表，悬浮提示保留完整统计含义；状态合并展示但下钻入口各自保留。
const compactColumn = (key: string, width: number) => ({...column(key), width, align:'right' as const,
  title:t(`Patrol.overview.visual.${key}`), hint:t(`Patrol.overview.${key}`), dataIndex:['counts',key]})
const projectColumns = computed(() => [
  {...column('projectName'), title:t('Patrol.overview.visual.project'), hint:t('Patrol.overview.projectName'), width:140, ellipsis:true},
  {...rateColumns()[0], title:t('Patrol.overview.visual.rate'), hint:t('Patrol.overview.dueFulfillmentRateHint'), width:110},
  compactColumn('pointDays',65), compactColumn('expected',65), compactColumn('completed',75),
  compactColumn('overdue',90), compactColumn('notDue',75),
  {key:'pointStates', title:t('Patrol.overview.visual.pointStates'), hint:t('Patrol.overview.pointHint'), width:180},
])
const projectColumnHint = (key: unknown) => projectColumns.value.find(item => item.key === key)?.hint
const dayColumns = computed(() => [column('date'),
  {...rateColumns()[0],title:t('Patrol.overview.visual.rate')},
  ...metrics.map(m => compactColumn(m.key,110))])
const personColumns = computed(() => ['userName','executionCount','abnormalCount','pointCount','lastTime'].map(key => column(key)))
const detailColumns = computed(() => [column('projectName'), column('pointName'),column('date'), column('categoryNames'),column('levelNames'),{...column('pointStateLabel'),key:'state'},
  ...metrics.map(m => ({...column(m.key), count:true})), column('actions')])
const metricFor = (key: unknown): StatisticsMetric | undefined => key === 'pointDays' ? 'all'
  : [...metrics, ...states].find(item => item.key === key)?.metric
const countValue = (counts: StatisticsCounts, key: unknown) =>
  typeof key === 'string' && key in counts ? counts[key as keyof StatisticsCounts] : '—'
const stateColor = (state: string) => ({completed:'green',missed:'orange',absent:'red',pending:'default',ongoing:'blue'}[state] || 'default')
</script>
<style scoped>
.statistics-page {width:100%;min-width:0;container-type:inline-size} .statistics-page :deep(.ant-space-item){min-width:0} .filter {display:flex;align-items:center;gap:8px;margin:0} .filter>span {white-space:nowrap} .filter :deep(.ant-select){width:180px!important}
.heading {display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap} h2 {font-size:20px;margin:0 0 4px}
.analysis-toolbar {display:flex;align-items:center;margin-top:20px}
.view-switch :deep(.ant-radio-button-wrapper){height:36px;line-height:34px;min-width:96px;text-align:center;font-size:14px;font-weight:500;padding:0 20px}
.view-icon {font-size:16px;margin-right:8px;vertical-align:-2px}
.muted {color:var(--ant-color-text-secondary,#8c8c8c);font-size:12px}.metrics {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.metric {text-align:left;background:var(--ant-color-bg-container,#fff);border:1px solid var(--ant-color-border-secondary,#f0f0f0);border-radius:8px;padding:20px;cursor:pointer;color:inherit}
.metric:hover {border-color:var(--ant-color-primary,#1677ff)} .metric span,.metric strong,.metric small {display:block}.metric strong {font-size:32px;line-height:1.5;font-weight:600}.metric small {color:#8c8c8c}.success strong {color:#389e0d}.danger strong {color:#cf1322}
.section {margin-top:16px;min-width:0}.section :deep(.ant-card-head){border-bottom:0;padding:0 20px;min-height:56px}.section :deep(.ant-card-body){padding:0 20px 20px}.states {display:flex;flex-wrap:wrap;gap:10px}.explanation {margin:12px 0 0}
.summary-grid {display:grid;grid-template-columns:minmax(260px,0.8fr) minmax(0,1.6fr);gap:16px;margin-top:16px}
.rate-summary {display:grid}
.state-card :deep(.ant-card-head){border-bottom:0}.info-note{color:var(--ant-color-text-tertiary,#999);font-size:12px;cursor:help}
.analysis-grid.chart-layout {display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:0 16px}
.chart-layout .daily-section {grid-column:1/-1;grid-row:1}
.chart-layout .project-section,.chart-layout .people-section {grid-row:2}
.chart-layout .section {border-radius:10px}
.rate-panel {display:grid;grid-template-columns:1fr auto;gap:8px;text-align:left;border:1px solid var(--ant-color-border-secondary,#f0f0f0);border-radius:8px;background:var(--ant-color-bg-container,#fff);padding:16px 20px;color:inherit;cursor:pointer}
.rate-panel:hover {border-color:var(--ant-color-primary,#1677ff)}.rate-panel strong {font-size:24px}.rate-panel :deep(.ant-progress),.rate-panel small {grid-column:1/-1}.rate-panel small {color:var(--ant-color-text-secondary,#8c8c8c)}
.chart-caption {margin:0 0 12px;color:var(--ant-color-text-secondary,#8c8c8c);font-size:12px}
.project-name {display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.project-comparison :deep(.ant-table-thead > tr > th) {white-space:nowrap}
.project-comparison :deep(.ant-progress) {margin:0;line-height:1}
.project-states {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 8px}
.project-states .ant-btn {padding:0;text-align:left;height:24px;font-size:12px}
.project-states strong {margin-left:4px;font-variant-numeric:tabular-nums}
.project-states .finished {color:var(--ant-color-success,#52c41a)}
.project-states .missed {color:var(--ant-color-warning,#faad14)}
.project-states .absent,.project-states .anomaly {color:var(--ant-color-error,#ff4d4f)}
@container(max-width:860px){.analysis-grid.chart-layout{grid-template-columns:1fr}.chart-layout .project-section,.chart-layout .people-section{grid-row:auto}.summary-grid{grid-template-columns:1fr}}
@media(max-width:1000px){.analysis-grid.chart-layout{grid-template-columns:1fr}.chart-layout .project-section,.chart-layout .people-section{grid-row:auto}.summary-grid{grid-template-columns:1fr}}
@media(max-width:900px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
