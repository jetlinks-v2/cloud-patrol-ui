import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const compiled = await build({entryPoints:[fileURLToPath(new URL('../model/statisticsCharts.ts',import.meta.url))],bundle:true,write:false,platform:'node',format:'cjs'})
const module={exports:{}}
new Function('require','module','exports',compiled.outputFiles[0].text)(createRequire(import.meta.url),module,module.exports)
const {topStatisticsProjects,buildProjectChart,buildDayChart,topStatisticsPeople,chartDrillTarget}=module.exports
const t=key=>key.split('.').at(-1)
const palette={primary:'blue',success:'green',error:'red',text:'black',muted:'gray',border:'silver'}
const project=(id,rate,expected=10,dueExpected=10)=>({projectId:id,projectName:id,counts:{dueFulfillmentRate:rate,expected,dueExpected}})

test('project chart selects the best ten without modifying source, excludes no-due and retains zero rates',()=>{
 const rows=[project('no-due',100,100,0),project('unknown',null),...Array.from({length:12},(_,i)=>project(`p${i}`,i*5))]
 const before=structuredClone(rows), top=topStatisticsProjects(rows)
 assert.equal(top.length,10);assert.equal(top[0].projectId,'p11');assert.equal(top[9].projectId,'p2')
 assert.deepEqual(rows,before)
 assert.equal(topStatisticsProjects([project('zero',0)])[0].projectId,'zero')
 const chart=buildProjectChart(rows,t,palette)
 assert.equal(chart.option.xAxis.max,100)
 assert.equal(chart.option.series[0].data[0].value,55)
 assert.deepEqual(chartDrillTarget({data:chart.option.series[0].data[0]}),{metric:'due',projectId:'p11'})
 assert.equal(buildProjectChart([project('none',null)],t,palette).hasData,false)
})

test('daily chart preserves exact count/rate semantics, dates, missing denominators and drill targets',()=>{
 const days=[{date:'2026-11-16',counts:{expected:25,completed:5,overdue:0,dueFulfillmentRate:null}},
 {date:'2026-11-15',counts:{expected:20,completed:6,overdue:14,dueFulfillmentRate:30}}]
 const chart=buildDayChart(days,t,palette), series=chart.option.series
 assert.deepEqual(chart.option.xAxis.data,['2026-11-15','2026-11-16'])
 assert.deepEqual(series[0].data.map(d=>d.value),[20,25])
 assert.deepEqual(series[3].data.map(d=>d.value),[30,null]);assert.equal(chart.option.yAxis[1].max,50)
 assert.equal(series[3].yAxisIndex,1);assert.equal(series[3].type,'line')
 assert(series.slice(0,3).every(s=>s.type==='bar' && s.yAxisIndex===0))
 assert.deepEqual(chartDrillTarget({data:series[2].data[0]}),{metric:'overdue',date:'2026-11-15'})
 assert.deepEqual(chartDrillTarget({data:series[3].data[0]}),{metric:'due',date:'2026-11-15'})
 assert.equal(days[0].date,'2026-11-16')
})

test('people compare actual visits only and empty charts never invent data',()=>{
 const people=topStatisticsPeople([{userId:'a',userName:'A',executionCount:1,abnormalCount:1},
 {userId:'b',userName:'B',executionCount:10,abnormalCount:0}])
 assert.deepEqual(people.map(row=>row.userName),['B','A'])
 assert.deepEqual(people.map(row=>row.executionCount),[10,1])
 assert.equal(chartDrillTarget({data:10}),undefined)
 assert.equal(chartDrillTarget({data:{drill:{metric:'save'}}}),undefined)
 assert.equal(buildDayChart([],t,palette).hasData,false)
 assert.deepEqual(topStatisticsPeople([]),[])
})
