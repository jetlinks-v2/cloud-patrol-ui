import type { EChartsOption } from 'echarts'
import type { StatisticsMetric, StatisticsReport } from '../api/statistics'

export interface StatisticsDrillTarget { metric: StatisticsMetric; projectId?: string; date?: string }
export interface StatisticsChartData { option: EChartsOption; height: number; hasData: boolean }
export interface StatisticsChartPalette { primary: string; success: string; error: string; text: string; muted: string; border: string; soft?: string }
type Translate = (key: string) => string
const label = (t: Translate, key: string) => t(`Patrol.overview.${key}`)

/** 使用宿主主题色与富文本提示，项目名称和人员名称不作为 HTML 插入。 */
function baseOption(palette: StatisticsChartPalette): EChartsOption {
  return {
    textStyle: { color: palette.text, fontFamily: 'inherit' },
    tooltip: { trigger: 'axis', renderMode: 'richText', confine: true, axisPointer: { type: 'shadow' } },
    grid: { left: 16, right: 58, top: 32, bottom: 16, containLabel: true },
    animationDuration: 350,
  }
}

/** 仅有已截止应巡的项目参与前十排序，零完成率保留；不修改报表或完整表格。 */
export function topStatisticsProjects(projects: StatisticsReport['projects']) {
  return projects.filter(row => row.counts.dueExpected > 0 && row.counts.dueFulfillmentRate != null)
    .sort((a, b) => (b.counts.dueFulfillmentRate ?? 0) - (a.counts.dueFulfillmentRate ?? 0)
      || b.counts.expected - a.counts.expected
      || a.projectName.localeCompare(b.projectName, 'zh-CN') || a.projectId.localeCompare(b.projectId))
    .slice(0, 10)
}

/** 百分比直接采用后端值，条形末端与提示保留两位小数；点击进入对应项目的已截止任务。 */
export function buildProjectChart(projects: StatisticsReport['projects'], t: Translate, palette: StatisticsChartPalette): StatisticsChartData {
  const rows = topStatisticsProjects(projects)
  return {
    hasData: rows.length > 0, height: Math.max(155, rows.length * 42 + 30),
    option: {
      ...baseOption(palette),
      grid: {left: 0, right: 64, top: 12, bottom: 8, containLabel: true},
      xAxis: { type: 'value', min: 0, max: 100, show: false },
      yAxis: { type: 'category', inverse: true, data: rows.map(row => row.projectName || label(t, 'unknownProject')), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { width: 150, overflow: 'truncate', color: palette.text, margin: 14, formatter: (value, index) => `${String(index + 1).padStart(2, '0')}  ${value}` } },
      series: [{
        id: 'project-rate', name: label(t, 'dueFulfillmentRate'), type: 'bar', barMaxWidth: 10,
        showBackground: true, backgroundStyle: { color: palette.soft || palette.border, borderRadius: 5 },
        itemStyle: { color: palette.primary, borderRadius: 5 },
        label: { show: true, position: 'right', formatter: params => `${Number(params.value).toFixed(2)}%`, color: palette.primary },
        tooltip: { valueFormatter: value => `${Number(value).toFixed(2)}%` },
        data: rows.map(row => ({ value: row.counts.dueFulfillmentRate!, drill: { metric: 'due', projectId: row.projectId } })),
      }],
    },
  }
}

/** 次数柱形与完成率折线共用日期轴；左右轴分别表示次数和百分比，空分母不按零完成率展示。 */
export function buildDayChart(days: StatisticsReport['days'], t: Translate, palette: StatisticsChartPalette): StatisticsChartData {
  const rows = [...days].sort((a, b) => a.date.localeCompare(b.date))
  const maximumRate = Math.max(0, ...rows.map(row => row.counts.dueFulfillmentRate ?? 0))
  const rateAxisMaximum = maximumRate <= 10 ? 10 : maximumRate <= 20 ? 20 : maximumRate <= 50 ? 50 : 100
  return {
    hasData: rows.length > 0, height: 280,
    option: {
      ...baseOption(palette),
      tooltip: {trigger:'axis', renderMode:'richText', confine:true, axisPointer:{type:'shadow'}},
      grid: {left:8, right:8, top:64, bottom:rows.length > 14 ? 48 : 8, containLabel:true},
      legend: {top:0, left:0, type:'scroll', itemWidth:12, itemHeight:10, itemGap:24,
        textStyle:{color:palette.muted}, selected:{[label(t,'overdue')]:false}},
      xAxis: {type:'category', boundaryGap:true, data:rows.map(row => row.date),
        axisLabel:{formatter:value => value.slice(5),color:palette.muted,margin:14,hideOverlap:true},
        axisTick:{show:false},axisLine:{show:false}},
      yAxis: [
        {type:'value',name:label(t,'visual.counts'),min:0,minInterval:1,splitNumber:4,
          nameTextStyle:{color:palette.muted},axisLabel:{color:palette.muted,margin:12},
          splitLine:{lineStyle:{color:palette.border,type:'dashed'}}},
        {type:'value',name:label(t,'visual.rate'),min:0,max:rateAxisMaximum,interval:rateAxisMaximum / 5,
          nameTextStyle:{color:palette.muted},axisLabel:{color:palette.muted,formatter:'{value}%',margin:12},splitLine:{show:false}},
      ],
      dataZoom: rows.length > 14 ? [{type:'slider',bottom:0,height:16,start:0,end:100,borderColor:palette.border,
        fillerColor:palette.soft || palette.border,handleSize:0,showDetail:false}] : [],
      series: [
        ...(['expected','completed','overdue'] as const).map((key,index) => ({
          id:key,name:label(t,key),type:'bar' as const,yAxisIndex:0,barMaxWidth:18,barGap:'35%',
          itemStyle:{color:[palette.soft || palette.border,palette.primary,palette.error][index],borderRadius:[4,4,0,0]},
          data:rows.map(row => ({value:row.counts[key],drill:{metric:key === 'expected' ? 'all' : key,date:row.date}})),
        })),
        {id:'day-rate',name:label(t,'dueFulfillmentRate'),type:'line',yAxisIndex:1,smooth:0.2,z:3,
          showSymbol:rows.length < 15,symbol:'circle',symbolSize:7,connectNulls:false,
          itemStyle:{color:palette.success,borderColor:'#fff',borderWidth:2},lineStyle:{width:2.5,color:palette.success},
          tooltip:{valueFormatter:value => value == null ? '—' : `${Number(value).toFixed(2)}%`},
          data:rows.map(row => ({value:row.counts.dueFulfillmentRate,drill:{metric:'due',date:row.date}}))},
      ],
    },
  }
}

/** 人员排行仅反映打卡事实；用紧凑列表展示，避免单个人员的少量次数被夸张成满宽柱形。 */
export function topStatisticsPeople(people: StatisticsReport['people']) {
  return [...people].sort((a,b) => b.executionCount - a.executionCount || a.userId.localeCompare(b.userId)).slice(0,10)
}

/** 图表只透传已知下钻字段；图例、轴或人员图点击不会误触任务查询。 */
export function chartDrillTarget(params: unknown): StatisticsDrillTarget | undefined {
  if (!params || typeof params !== 'object' || !('data' in params)) return
  const data = params.data
  if (!data || typeof data !== 'object' || !('drill' in data)) return
  const drill = data.drill
  if (!drill || typeof drill !== 'object' || !('metric' in drill)) return
  const metric = drill.metric
  if (metric !== 'all' && metric !== 'completed' && metric !== 'overdue' && metric !== 'due') return
  return { metric, ...('projectId' in drill && typeof drill.projectId === 'string' ? { projectId: drill.projectId } : {}),
    ...('date' in drill && typeof drill.date === 'string' ? { date: drill.date } : {}) }
}
